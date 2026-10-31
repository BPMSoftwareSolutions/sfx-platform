// Adapt the packaged Explorer's reads to the standalone SideFX API. The circuit
// projections follow the platform's declared circuit reader (45e3ca0).
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { platformRoot } from './paths.mjs';

class CircuitReadError extends Error {
  constructor(code, status = 502) { super(code); this.code = code; this.status = status; }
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
// One declared read. A frontdoor refusal keeps its code; an output without the
// declared contract (422 with the output itself) is the reader's contract mismatch.
async function declared(path, query, get) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value != null && value !== '') params.set(key, value);
  const response = await get('/sfx/v1' + path + (params.size ? '?' + params : ''));
  let body = null;
  try { body = await response.json(); } catch (error) { if (!(error instanceof SyntaxError)) throw error; }
  if (response.status === 422 && typeof body?.code === 'string' && !body.contractId) throw readerRefusal(body);
  if (!response.ok && typeof body?.error?.code === 'string') throw new CircuitReadError(body.error.code, response.status);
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

async function catalog(params, get) {
  const data = await declared('/circuits', refreshOf(params), get);
  if (!Array.isArray(data)) throw new CircuitReadError('CIRCUIT_CATALOG_CONTRACT_MISMATCH');
  return { contractId: 'circuit-catalog.v1', count: data.length, readAt: new Date().toISOString(), capabilities: data };
}

async function scenario(params, get) {
  const payload = selected(params, ['capabilityId', 'namespaceId', 'scenarioId', 'detailId', 'detailPointer', 'expectedSnapshotDigest'],
    { detailPointer: 4000, detailId: 1000 });
  if (payload.expectedSnapshotDigest && !/^[a-f0-9]{64}$/.test(payload.expectedSnapshotDigest)) throw new CircuitReadError('INVALID_CIRCUIT_SNAPSHOT', 400);
  if (!payload.capabilityId) throw new CircuitReadError('CAPABILITY_REQUIRED', 400);
  const { capabilityId, ...query } = payload;
  const data = await declared(`/circuits/${encodeURIComponent(capabilityId)}/scenario`, { ...query, ...refreshOf(params) }, get);
  if (data.capabilityId !== payload.capabilityId || payload.namespaceId && data.namespaceId !== payload.namespaceId ||
      payload.scenarioId && data.scenarioId !== payload.scenarioId || data.observationMap?.snapshotDigest !== data.snapshotDigest ||
      payload.detailId && data.detail?.id !== payload.detailId)
    throw new CircuitReadError('CIRCUIT_SELECTION_MISMATCH');
  if (!Array.isArray(data.slides) || ![...data.slides, ...(data.detailSlides ?? [])].every(slide => typeof slide?.svg === 'string'))
    throw new CircuitReadError('CIRCUIT_READER_CONTRACT_MISMATCH');
  const scene = slide => ({ ...slide, svgDigest: createHash('sha256').update(slide.svg).digest('hex'),
    imageUrl: 'data:image/svg+xml;base64,' + Buffer.from(slide.svg).toString('base64') });
  return { ...data, source: 'database', slides: data.slides.map(scene), detailSlides: (data.detailSlides ?? []).map(scene) };
}

// Statuses other than READ carry no sets and are refused, never shown as an
// empty workspace.
const detailsRefusals = { NOT_FOUND: ['CAPABILITY_NOT_FOUND', 404], NOT_SELECTED: ['CAPABILITY_NOT_SELECTED', 404],
  NAMESPACE_MISMATCH: ['CAPABILITY_NAMESPACE_MISMATCH', 409] };
async function details(params, get) {
  const payload = selected(params, ['capabilityId', 'namespaceId']);
  if (!payload.capabilityId) throw new CircuitReadError('CAPABILITY_REQUIRED', 400);
  const data = await declared(`/circuits/${encodeURIComponent(payload.capabilityId)}/details`, { namespaceId: payload.namespaceId, ...refreshOf(params) }, get);
  if (data.capabilityId !== payload.capabilityId) throw new CircuitReadError('CIRCUIT_SELECTION_MISMATCH');
  if (detailsRefusals[data.status]) throw new CircuitReadError(...detailsRefusals[data.status]);
  if (data.status !== 'READ' || payload.namespaceId && data.namespaceId !== payload.namespaceId ||
      !data.sets || !Array.isArray(data.sets.capability_navigation))
    throw new CircuitReadError('CAPABILITY_DETAILS_CONTRACT_MISMATCH');
  return { ...data, source: 'database' };
}

const pageRefusals = { NOT_FOUND: ['PAGE_NOT_FOUND', 404], NOT_DECLARED: ['PAGE_NOT_DECLARED', 404], SNAPSHOT_CHANGED: ['PAGE_SNAPSHOT_CHANGED', 409] };
async function page(params, get) {
  const payload = selected(params, ['path', 'expectedPageDigest', 'revision'], {}, key => key === 'path' ? 'PAGE_REQUIRED' : 'INVALID_CIRCUIT_SELECTION');
  if (!payload.path) throw new CircuitReadError('PAGE_REQUIRED', 400);
  if (payload.expectedPageDigest && !/^[a-f0-9]{64}$/.test(payload.expectedPageDigest)) throw new CircuitReadError('INVALID_CIRCUIT_SELECTION', 400);
  if (payload.revision && !/^[0-9]+$/.test(payload.revision)) throw new CircuitReadError('INVALID_CIRCUIT_SELECTION', 400);
  const data = await declared('/pages', { ...payload, ...refreshOf(params) }, get);
  if (data.path !== payload.path) throw new CircuitReadError('CIRCUIT_SELECTION_MISMATCH');
  if (pageRefusals[data.status]) throw new CircuitReadError(...pageRefusals[data.status]);
  if (data.status !== 'READ' && data.status !== 'DEGRADED') throw new CircuitReadError('UI_DECLARATION_INVALID', 422);
  if (payload.expectedPageDigest && String(data.pageDigest ?? '').replace(/^sha256:/, '') !== payload.expectedPageDigest)
    throw new CircuitReadError('PAGE_SNAPSHOT_CHANGED', 409);
  return { ...data, source: 'database' };
}

// A refusal is named and never served as an empty document.
const crosswalkRefusals = { NOT_FOUND: ['CROSSWALK_NOT_FOUND', 404], NOT_DECLARED: ['CROSSWALK_NOT_FOUND', 404] };
async function crosswalk(params, get) {
  const payload = selected(params, ['crosswalkId']);
  if (!payload.crosswalkId) throw new CircuitReadError('CROSSWALK_REQUIRED', 400);
  const data = await declared(`/crosswalks/${encodeURIComponent(payload.crosswalkId)}`, refreshOf(params), get);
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
async function inspection(params, get) {
  if (!params.get('detailId') || !params.get('expectedSnapshotDigest')) throw new CircuitReadError('CIRCUIT_SELECTION_REQUIRED', 400);
  const fresh = new URLSearchParams(params); fresh.set('refresh', '1');
  const scene = await scenario(fresh, get);
  const providerId = scene.detail?.kind === 'provider' && scene.detail.status === 'DECLARED' ? scene.detail.body?.providerId : null;
  const identity = scene.navigation?.items?.find(item => item.id === params.get('detailId'));
  if (!providerId || !identity?.definitionDigest) throw new CircuitReadError('DECLARED_PROVIDER_REQUIRED', 422);
  const data = await declared(`/providers/${encodeURIComponent(providerId)}/inspection`, {}, get);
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


export async function declaredWorkspaceResponse(url, method, forward, identity) {
  const path = url.pathname;
  if (method === 'GET') {
    if (path === '/api/circuit/v1/session') {
      const { principalId, sessionId, expiresAt } = identity;
      return Response.json({ authenticated: true, principalId, sessionId, expiresAt, observeRequiresSession: true });
    }
    if (path === '/api/circuit/v1/execution') return Response.json({ configured: true, globalObserver: false });
    if (Object.hasOwn(reads, path)) {
      try { return Response.json(await reads[path](url.searchParams, forward)); }
      catch (error) {
        if (!(error instanceof CircuitReadError)) throw error;
        return Response.json({ error: error.code }, { status: error.status });
      }
    }
  }
  // Only operations with a declared path may leave the desktop.
  const prefix = '/api/circuit/v1';
  const suffix = path.startsWith(prefix + '/') ? path.slice(prefix.length) : '';
  const runRead = /^\/runs\/[A-Za-z0-9-]+(?:\/(?:events(?:\/stream)?|output|delivery|graph))?$/;
  const retainedRead = /^\/retained-runs\/[A-Za-z0-9-]+(?:\/events)?$/;
  const graphRead = /^\/capabilities\/[^/]+\/graph$/;
  if ((method === 'POST' && suffix === '/runs') || (method === 'GET' && (runRead.test(suffix) || retainedRead.test(suffix) || graphRead.test(suffix)))) {
    const target = new URL('/sfx/v1' + suffix + url.search, url);
    // The declared trace reader returns all retained chunks. Apply the UI's
    // event cursor after decoding, rather than passing an event offset as a chunk offset.
    const route = suffix.endsWith('/events') ? target.pathname : target.pathname + target.search;
    const response = await forward(route);
    if (method !== 'GET' || !response.ok || !/^\/runs\/[A-Za-z0-9-]+(?:\/(?:events|output))?$/.test(suffix)) return response;
    const { declaredRunBody } = await import(pathToFileURL(join(platformRoot(), 'tools/sfx-api/run-response.mjs')));
    return Response.json(declaredRunBody(target, await response.json()));
  }
  return Response.json({ error: 'OPERATION_NOT_DECLARED' }, { status: 501 });
}
