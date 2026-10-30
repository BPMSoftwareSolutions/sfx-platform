// The circuit reads of the platform pages, served by the declared API at /sfx/v1
// (sidefx:authorities/sidefx-api-interface.v1). What the circuit host once did to
// these reads in code is done here in the browser: selection checks, scene
// digests and image URLs, refusals by reading status, the page gate against the
// deployed UI registry, and the provider inspection's identity check against
// the scene that names the provider.
//
// circuitFetch keeps the pages' read routes as names. A GET of one of them is
// answered here exactly as the circuit host answered it; every other request
// passes to fetch unchanged.

export class CircuitReadError extends Error {
  constructor(code, status = 502) { super(code); this.code = code; this.status = status; }
}

const hex = bytes => [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, '0')).join('');
const sha256 = async text => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
function base64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let at = 0; at < bytes.length; at += 0x8000) binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return btoa(binary);
}

// A reader that refuses returns { code, message } without a contract, which the
// frontdoor answers with 422 and that output. It is named as the circuit host
// named it: by the code it reports, 404 for one not found, 409 for a changed
// snapshot or a missing namespace, and 422 otherwise.
const UPPER = /^[A-Z0-9_]+$/;
function readerRefusal(body) {
  const reported = UPPER.test(body.message ?? '') ? body.message : body.code;
  const status = reported.endsWith('_NOT_FOUND') ? 404 : /_(NAMESPACE_REQUIRED|SNAPSHOT_CHANGED)$/.test(reported) ? 409 : 422;
  return new CircuitReadError(UPPER.test(reported) ? reported : 'CIRCUIT_DECLARATION_UNAVAILABLE', status);
}
// The frontdoor's own delivery failures keep 502. Any other failure code is the
// kernel's report of a reading that failed in the estate, which the circuit host
// answered with 422 and that code.
const deliveryFailures = new Set(['RUN_TIMEOUT', 'RUN_FAILED', 'KERNEL_START_FAILED', 'KERNEL_OUTPUT_UNAVAILABLE', 'KERNEL_OUTPUT_INVALID',
  'DELIVERY_PROTOCOL_REJECTED', 'OUTPUT_TOO_LARGE']);

// One declared read. A frontdoor refusal keeps its code; an output without the
// declared contract (422 with the output itself) is the reader's contract mismatch.
async function declared(path, query, signal) {
  const url = new URL('/sfx/v1' + path, location.origin);
  for (const [key, value] of Object.entries(query)) if (value != null && value !== '') url.searchParams.set(key, value);
  const response = await fetch(url, { signal, credentials: 'same-origin', cache: 'no-store', redirect: 'error', headers: { accept: 'application/json' } });
  let body = null;
  try { body = await response.json(); } catch { /* refused below */ }
  if (response.status === 422 && typeof body?.code === 'string' && !body.contractId) throw readerRefusal(body);
  if (!response.ok && typeof body?.error?.code === 'string') {
    const code = body.error.code, estate = response.status === 502 && !deliveryFailures.has(code);
    throw new CircuitReadError(estate && !UPPER.test(code) ? 'CIRCUIT_DECLARATION_UNAVAILABLE' : code, estate ? 422 : response.status);
  }
  if (response.status === 422) throw new CircuitReadError('CIRCUIT_READER_CONTRACT_MISMATCH');
  if (!response.ok) throw new CircuitReadError('CIRCUIT_READER_UNAVAILABLE', response.status);
  if (body === null) throw new CircuitReadError('CIRCUIT_READER_INVALID_JSON');
  return body;
}
const refreshOf = params => params.get('refresh') === '1' ? { refresh: '1' } : {};
function selected(params, keys, limits = {}, invalid = () => 'INVALID_CIRCUIT_SELECTION') {
  const payload = {};
  for (const key of keys) {
    const value = params.get(key);
    if (value == null || value === '') continue;
    if (value.length > (limits[key] ?? 400) || /[\u0000-\u001f]/.test(value)) throw new CircuitReadError(invalid(key), 400);
    payload[key] = value;
  }
  return payload;
}

async function catalog(params, signal) {
  const data = await declared('/circuits', refreshOf(params), signal);
  if (!Array.isArray(data)) throw new CircuitReadError('CIRCUIT_CATALOG_CONTRACT_MISMATCH');
  return { contractId: 'circuit-catalog.v1', count: data.length, readAt: new Date().toISOString(), capabilities: data };
}

async function scenario(params, signal) {
  const payload = selected(params, ['capabilityId', 'namespaceId', 'scenarioId', 'detailId', 'detailPointer', 'expectedSnapshotDigest'],
    { detailPointer: 4000, detailId: 1000 });
  if (payload.expectedSnapshotDigest && !/^[a-f0-9]{64}$/.test(payload.expectedSnapshotDigest)) throw new CircuitReadError('INVALID_CIRCUIT_SNAPSHOT', 400);
  if (!payload.capabilityId) throw new CircuitReadError('CAPABILITY_REQUIRED', 400);
  const { capabilityId, ...query } = payload;
  const data = await declared(`/circuits/${encodeURIComponent(capabilityId)}/scenario`, { ...query, ...refreshOf(params) }, signal);
  if (data.capabilityId !== payload.capabilityId || payload.namespaceId && data.namespaceId !== payload.namespaceId ||
      payload.scenarioId && data.scenarioId !== payload.scenarioId || data.observationMap?.snapshotDigest !== data.snapshotDigest ||
      payload.detailId && data.detail?.id !== payload.detailId)
    throw new CircuitReadError('CIRCUIT_SELECTION_MISMATCH');
  const scene = async slide => ({ ...slide, svgDigest: await sha256(slide.svg), imageUrl: `data:image/svg+xml;base64,${base64(slide.svg)}` });
  return { ...data, source: 'database', slides: await Promise.all(data.slides.map(scene)), detailSlides: await Promise.all((data.detailSlides ?? []).map(scene)) };
}

// Statuses other than READ carry no sets and are refused, never shown as an
// empty workspace.
const detailsRefusals = { NOT_FOUND: ['CAPABILITY_NOT_FOUND', 404], NOT_SELECTED: ['CAPABILITY_NOT_SELECTED', 404],
  NAMESPACE_MISMATCH: ['CAPABILITY_NAMESPACE_MISMATCH', 409] };
async function details(params, signal) {
  const payload = selected(params, ['capabilityId', 'namespaceId']);
  if (!payload.capabilityId) throw new CircuitReadError('CAPABILITY_REQUIRED', 400);
  const data = await declared(`/circuits/${encodeURIComponent(payload.capabilityId)}/details`, { namespaceId: payload.namespaceId, ...refreshOf(params) }, signal);
  if (data.capabilityId !== payload.capabilityId) throw new CircuitReadError('CIRCUIT_SELECTION_MISMATCH');
  if (detailsRefusals[data.status]) throw new CircuitReadError(...detailsRefusals[data.status]);
  if (data.status !== 'READ' || payload.namespaceId && data.namespaceId !== payload.namespaceId ||
      !data.sets || !Array.isArray(data.sets.capability_navigation))
    throw new CircuitReadError('CAPABILITY_DETAILS_CONTRACT_MISMATCH');
  return { ...data, source: 'database' };
}

// The page gate the deployed registry declares: an unknown component kind,
// action kind or source is a named refusal, and a READ page with no sections is
// never served as an empty shell.
let registryRead = null;
function registry(signal) {
  registryRead ??= fetch('/api/circuit/v1/ui-registry', { signal, credentials: 'same-origin', redirect: 'error' })
    .then(response => response.ok ? response.json() : Promise.reject(new CircuitReadError('UI_REGISTRY_UNAVAILABLE', 503)));
  registryRead.catch(() => { registryRead = null; });
  return registryRead;
}
const sourceNamed = value => !value || typeof value !== 'object' || Array.isArray(value) ? null
  : typeof value.reader === 'string' ? value.reader : typeof value.source === 'string' ? value.source : null;
function gatePage(data, shell) {
  if (data.status === 'READ' && (!Array.isArray(data.sections) || data.sections.length === 0)) throw new CircuitReadError('UI_DECLARATION_INVALID', 422);
  const components = new Map((shell.components ?? []).map(component => [component.kind, component.version]));
  const actions = new Set((shell.actions ?? []).map(action => action.kind)), sources = new Set((shell.sources ?? []).map(source => source.sourceId));
  for (const section of data.sections ?? []) {
    if (components.get(section?.component?.kind) !== section?.component?.version) throw new CircuitReadError('UI_DECLARATION_INVALID', 422);
    for (const binding of Object.values(section.bindings ?? {})) {
      const source = sourceNamed(binding);
      if (source && !sources.has(source)) throw new CircuitReadError('UI_DECLARATION_INVALID', 422);
    }
    for (const action of section.actions ?? []) {
      if (!actions.has(action?.kind)) throw new CircuitReadError('UI_DECLARATION_INVALID', 422);
      for (const binding of Object.values(action.input ?? {})) {
        const source = sourceNamed(binding);
        if (source && !sources.has(source)) throw new CircuitReadError('UI_DECLARATION_INVALID', 422);
      }
    }
  }
}
const pageRefusals = { NOT_FOUND: ['PAGE_NOT_FOUND', 404], NOT_DECLARED: ['PAGE_NOT_DECLARED', 404], SNAPSHOT_CHANGED: ['PAGE_SNAPSHOT_CHANGED', 409] };
async function page(params, signal) {
  const payload = selected(params, ['path', 'expectedPageDigest', 'revision'], {}, key => key === 'path' ? 'PAGE_REQUIRED' : 'INVALID_CIRCUIT_SELECTION');
  if (!payload.path) throw new CircuitReadError('PAGE_REQUIRED', 400);
  if (payload.expectedPageDigest && !/^[a-f0-9]{64}$/.test(payload.expectedPageDigest)) throw new CircuitReadError('INVALID_CIRCUIT_SELECTION', 400);
  if (payload.revision && !/^[0-9]+$/.test(payload.revision)) throw new CircuitReadError('INVALID_CIRCUIT_SELECTION', 400);
  const data = await declared('/pages', { ...payload, ...refreshOf(params) }, signal);
  if (data.path !== payload.path) throw new CircuitReadError('CIRCUIT_SELECTION_MISMATCH');
  if (pageRefusals[data.status]) throw new CircuitReadError(...pageRefusals[data.status]);
  if (data.status !== 'READ' && data.status !== 'DEGRADED') throw new CircuitReadError('UI_DECLARATION_INVALID', 422);
  if (payload.expectedPageDigest && String(data.pageDigest ?? '').replace(/^sha256:/, '') !== payload.expectedPageDigest)
    throw new CircuitReadError('PAGE_SNAPSHOT_CHANGED', 409);
  gatePage(data, await registry(signal));
  return { ...data, source: 'database' };
}

// A refusal is named and never served as an empty document.
const crosswalkRefusals = { NOT_FOUND: ['CROSSWALK_NOT_FOUND', 404], NOT_DECLARED: ['CROSSWALK_NOT_FOUND', 404] };
async function crosswalk(params, signal) {
  const payload = selected(params, ['crosswalkId']);
  if (!payload.crosswalkId) throw new CircuitReadError('CROSSWALK_REQUIRED', 400);
  const data = await declared(`/crosswalks/${encodeURIComponent(payload.crosswalkId)}`, refreshOf(params), signal);
  if (data.crosswalkId !== payload.crosswalkId) throw new CircuitReadError('CIRCUIT_SELECTION_MISMATCH');
  if (crosswalkRefusals[data.status]) throw new CircuitReadError(...crosswalkRefusals[data.status]);
  if (typeof data.status === 'string' && data.status.endsWith('_NOT_FOUND')) throw new CircuitReadError('CROSSWALK_NOT_FOUND', 404);
  if (data.status !== 'READ') throw new CircuitReadError('CROSSWALK_READING_INVALID', 422);
  if (data.contractId !== 'standards-crosswalk.v1') throw new CircuitReadError('CIRCUIT_READER_CONTRACT_MISMATCH');
  return { ...data, source: 'database' };
}

// The inspection of the provider a fresh read of the scene names, checked
// against that scene's declared definition digest. The reader names the result
// set that holds the identity; there is no reader fallback.
async function inspection(params, signal) {
  if (!params.get('detailId') || !params.get('expectedSnapshotDigest')) throw new CircuitReadError('CIRCUIT_SELECTION_REQUIRED', 400);
  const fresh = new URLSearchParams(params); fresh.set('refresh', '1');
  const scene = await scenario(fresh, signal);
  const providerId = scene.detail?.kind === 'provider' && scene.detail.status === 'DECLARED' ? scene.detail.body?.providerId : null;
  const identity = scene.navigation?.items?.find(item => item.id === params.get('detailId'));
  if (!providerId || !identity?.definitionDigest) throw new CircuitReadError('DECLARED_PROVIDER_REQUIRED', 422);
  const data = await declared(`/providers/${encodeURIComponent(providerId)}/inspection`, {}, signal);
  if (data.status !== 'READ' || !Array.isArray(data.resultSets) || data.resultSets.some(set => !Array.isArray(set.columns) || !Array.isArray(set.rows)))
    throw new CircuitReadError('PROCEDURE_RESULT_CONTRACT_MISMATCH');
  const declaredRows = data.resultSets.find(set => set.name === data.identityResultSet)?.rows;
  if (declaredRows?.length !== 1 || declaredRows[0].provider_id !== providerId || declaredRows[0].definition_digest !== identity.definitionDigest)
    throw new CircuitReadError('PROVIDER_DEFINITION_CHANGED', 409);
  return { providerId, definitionDigest: identity.definitionDigest, snapshotDigest: scene.snapshotDigest, reader: data.reader,
    readAt: new Date().toISOString(), resultSets: data.resultSets };
}

const reads = { '/api/circuit/v1/capabilities': catalog, '/api/circuit/v1/scenario': scenario, '/api/circuit/v1/capability-details': details,
  '/api/circuit/v1/page': page, '/api/circuit/v1/crosswalk': crosswalk, '/api/circuit/v1/provider-inspection': inspection };

export async function circuitFetch(resource, init = {}) {
  // Only a page has same-origin read routes; a module used outside one fetches as asked.
  if (typeof location === 'undefined') return fetch(resource, init);
  const url = new URL(resource instanceof Request ? resource.url : String(resource), location.href);
  const read = url.origin === location.origin && (init.method ?? 'GET').toUpperCase() === 'GET' ? reads[url.pathname] : null;
  if (!read) return fetch(resource, init);
  let status = 200, body;
  try { body = await read(url.searchParams, init.signal); }
  catch (error) {
    if (error?.name === 'AbortError') throw error;
    status = error instanceof CircuitReadError ? error.status : 502;
    body = { error: error instanceof CircuitReadError ? error.code : 'CIRCUIT_READER_UNAVAILABLE' };
  }
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
}
