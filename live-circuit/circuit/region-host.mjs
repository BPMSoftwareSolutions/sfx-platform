// Server side of the declared-region mount. The slot-to-provider binding is
// selection data, never host code: SFX_UI_PROVIDER_SELECTION names a
// ui-provider-selection.v1 document whose slots each select a provider package,
// identity and version. Until the admitted binding is readable from the estate,
// the release supplies that document as configuration
// (deploy/staging/ui-provider-selection.json). Selecting another provider
// version changes that data and the packages in SFX_UI_PROVIDER_DIR only; this
// host, its routes and the browser runtime stay unchanged.
//
// The host loads the selected package server-side, refuses it by name unless it
// declares exactly the selected identity and version and the ui.region.load
// READ_ONLY contract, performs the operation on the browser's behalf, and
// returns the provider's response with the binding that produced it. No
// fallback: an unconfigured selection, an unselected region, a missing,
// mismatched or incompatible provider, or a refused load is a named finding the
// region runtime renders; another version is never substituted and provider
// code never reaches the browser. The directory may be the providers root (each
// package in its own <package>/<package>.mjs directory) or hold flat
// <package>.mjs modules.
import path from 'node:path';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const REGION_ROUTE = '/api/circuit/v1/region';
export const REGION_OPERATION = 'ui.region.load';
export const REGION_REQUEST_CONTRACT = 'ui-region-request.v1';
export const REGION_CONTENT_CONTRACT = 'ui-region-content.v1';
export const SELECTION_CONTRACT = 'ui-provider-selection.v1';

const SLOT_ID = /^[a-z][a-z0-9-]{0,63}$/, PACKAGE = /^[a-z][a-z0-9-]{0,127}$/, VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const named = (code, message) => Object.assign(new Error(message), { code });

// A selection document names each slot once, with the package, provider
// identity and version selected for it. Anything else refuses the whole
// selection; a partially valid selection is never applied.
export function parseSelection(document) {
  const invalid = message => named('UI_PROVIDER_SELECTION_INVALID', message);
  if (document?.contractId !== SELECTION_CONTRACT) throw invalid(`The selection contract must be ${SELECTION_CONTRACT}.`);
  if (!Array.isArray(document.slots) || !document.slots.length) throw invalid('The selection must name at least one slot.');
  const slots = new Map();
  for (const entry of document.slots) {
    if (!SLOT_ID.test(entry?.slotId ?? '') || !PACKAGE.test(entry?.package ?? '') || typeof entry?.providerId !== 'string' || !entry.providerId
      || !VERSION.test(entry?.version ?? '')) throw invalid('Every slot needs a slotId, package, providerId and semantic version.');
    if (slots.has(entry.slotId)) throw invalid(`The slot ${entry.slotId} is selected twice.`);
    slots.set(entry.slotId, { slotId: entry.slotId, package: entry.package, providerId: entry.providerId, version: entry.version });
  }
  return { slots };
}

let selectionCache = null;
export function readSelection(file = process.env.SFX_UI_PROVIDER_SELECTION) {
  if (!file) throw named('UI_PROVIDER_SELECTION_UNCONFIGURED', 'SFX_UI_PROVIDER_SELECTION is not configured on this host.');
  const resolved = path.resolve(file);
  let modified;
  try { modified = statSync(resolved).mtimeMs; } catch { throw named('UI_PROVIDER_SELECTION_INVALID', `The provider selection ${resolved} is unreadable.`); }
  if (selectionCache?.file === resolved && selectionCache.modified === modified) return selectionCache.selection;
  let document;
  try { document = JSON.parse(readFileSync(resolved, 'utf8')); } catch { throw named('UI_PROVIDER_SELECTION_INVALID', `The provider selection ${resolved} is not JSON.`); }
  const selection = parseSelection(document);
  selectionCache = { file: resolved, modified, selection };
  return selection;
}
export function selectedSlots() { return [...readSelection().slots.keys()]; }

// Identity and contract are checked against the selection on every load, so
// a package that is not exactly the selected version is refused, not served.
export function providerConformance(module, slot) {
  const descriptor = module?.descriptor;
  if (descriptor?.providerId !== slot.providerId || descriptor?.version !== slot.version)
    return named('UI_PROVIDER_VERSION_MISMATCH', `The ${slot.slotId} slot selects ${slot.providerId}@${slot.version}; the installed package declares ${descriptor?.providerId ?? '(none)'}@${descriptor?.version ?? '(none)'}.`);
  const operation = (descriptor.operations ?? []).find(entry => entry?.operationId === REGION_OPERATION);
  if (typeof module.invoke !== 'function' || !operation || operation.effect !== 'READ_ONLY'
    || operation.inputContractId !== REGION_REQUEST_CONTRACT || operation.outputContractId !== REGION_CONTENT_CONTRACT)
    return named('UI_PROVIDER_CONTRACT_INCOMPATIBLE', `${slot.providerId}@${slot.version} does not declare the ${REGION_OPERATION} READ_ONLY ${REGION_REQUEST_CONTRACT} -> ${REGION_CONTENT_CONTRACT} operation.`);
  return null;
}

export function packageModulePath(directory, packageName) {
  const rooted = path.join(directory, packageName, `${packageName}.mjs`);
  if (existsSync(rooted)) return rooted;
  const flat = path.join(directory, `${packageName}.mjs`);
  if (existsSync(flat)) return flat;
  throw named('UI_REGION_PROVIDER_UNREADABLE', `The provider package ${packageName} is not present in ${directory}.`);
}

const modules = new Map();
async function loadProvider(slot) {
  const directory = process.env.SFX_UI_PROVIDER_DIR ? path.resolve(process.env.SFX_UI_PROVIDER_DIR) : null;
  if (!directory) throw named('UI_REGION_PROVIDER_UNREADABLE', 'SFX_UI_PROVIDER_DIR is not configured on this host.');
  const modulePath = packageModulePath(directory, slot.package);
  if (!modules.has(modulePath)) {
    try { modules.set(modulePath, await import(pathToFileURL(modulePath).href)); }
    catch (error) { throw named('UI_REGION_PROVIDER_UNREADABLE', `The provider package ${slot.package} could not be loaded: ${error?.message ?? error}`); }
  }
  const module = modules.get(modulePath), refusal = providerConformance(module, slot);
  if (refusal) throw refusal;
  return module;
}

function held(code, message, binding = null) {
  return { providerId: binding?.providerId ?? null, toolId: REGION_OPERATION, providerExecution: 'unavailable', elapsedMs: 0, requestBytes: 0,
    disposition: 'HELD', candidate: null, shapeConforms: false, binding, findings: [{ code, path: '$', message }] };
}

// Resolve the region's slot from the selection and run the selected provider's
// operation. The provider owns request validation, digests and its refusals.
export async function readRegion(selection = {}) {
  const regionId = typeof selection.regionId === 'string' && selection.regionId ? selection.regionId : null;
  let slot;
  try { slot = regionId === null ? null : readSelection().slots.get(regionId); }
  catch (error) { return held(error.code ?? 'UI_PROVIDER_SELECTION_INVALID', error.message); }
  if (regionId === null) return held('UI_REGION_REQUEST_INVALID', 'The region request must name a regionId.');
  if (!slot) return held('UI_REGION_UNKNOWN', `No provider is selected for the region ${regionId}.`);
  let provider;
  try { provider = await loadProvider(slot); }
  catch (error) { return held(error.code ?? 'UI_REGION_PROVIDER_UNREADABLE', error.message, slot); }
  const request = { contractId: typeof selection.contractId === 'string' && selection.contractId ? selection.contractId : REGION_REQUEST_CONTRACT, regionId };
  try { return { ...(await provider.invoke(request)), binding: slot }; }
  catch (error) { return held('UI_REGION_PROVIDER_UNREADABLE', error?.message ?? 'The region provider refused to run its operation.', slot); }
}

export async function serveRegionApi(req, res, url) {
  if (url.pathname !== REGION_ROUTE) return false;
  if (req.method !== 'GET') {
    res.writeHead(405, { 'content-type': 'application/json; charset=utf-8', allow: 'GET', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ error: 'CIRCUIT_METHOD_NOT_ALLOWED' }));
    return true;
  }
  const body = await readRegion({ contractId: url.searchParams.get('contractId'), regionId: url.searchParams.get('regionId') });
  const code = Array.isArray(body.findings) && typeof body.findings[0]?.code === 'string' ? body.findings[0].code : null;
  const status = body.disposition === 'AUTHORED' ? 200
    : code === 'UI_REGION_REQUEST_INVALID' ? 400
      : code === 'UI_REGION_REQUEST_OVERSIZED' ? 413
        : code === 'UI_REGION_UNKNOWN' ? 404 : 503;
  const text = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(text), 'cache-control': 'no-store' });
  res.end(text);
  return true;
}
