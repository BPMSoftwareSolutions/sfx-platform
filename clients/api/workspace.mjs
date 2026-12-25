// Adapt same-origin workspace views to the standalone SideFX API. The circuit
// projections follow the platform's declared circuit reader (45e3ca0).
import { createHash } from 'node:crypto';
import { declaredRunBody } from './run-response.mjs';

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
async function declared(path, query, get, refusal) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value != null && value !== '') params.set(key, value);
  const response = await get('/sfx/v1' + path + (params.size ? '?' + params : ''));
  let body = null;
  try { body = await response.json(); } catch (error) { if (!(error instanceof SyntaxError)) throw error; }
  if (response.status === 422 && typeof body?.code === 'string' && !body.contractId) throw readerRefusal(body);
  if (!response.ok && typeof body?.error?.code === 'string') throw new CircuitReadError(body.error.code, response.status);
  // Some readers return their typed refusal with its HTTP status instead of 200.
  // Only the reader that owns the contract can recognise that response.
  if (!response.ok && refusal?.(body, response.status)) return body;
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

async function catalog(params, get, path = '/circuits') {
  const data = await declared(path, refreshOf(params), get);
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
  const scene = ({ imageUrl, ...slide }) => ({ ...slide, svgDigest: createHash('sha256').update(slide.svg).digest('hex') });
  return { ...data, source: 'database', slides: data.slides.map(scene), detailSlides: (data.detailSlides ?? []).map(scene) };
}

// Statuses other than READ carry no sets and are refused, never shown as an
// empty workspace.
const detailsRefusals = { NOT_FOUND: ['CAPABILITY_NOT_FOUND', 404], NOT_SELECTED: ['CAPABILITY_NOT_SELECTED', 404],
  NAMESPACE_MISMATCH: ['CAPABILITY_NAMESPACE_MISMATCH', 409] };
async function details(params, get, at = id => `/circuits/${id}/details`) {
  const payload = selected(params, ['capabilityId', 'namespaceId']);
  if (!payload.capabilityId) throw new CircuitReadError('CAPABILITY_REQUIRED', 400);
  const data = await declared(at(encodeURIComponent(payload.capabilityId)), { namespaceId: payload.namespaceId, ...refreshOf(params) }, get,
    (body, status) => body?.contractId === 'capability-details.v1' && detailsRefusals[body.status]?.[1] === status);
  if (data.capabilityId !== payload.capabilityId) throw new CircuitReadError('CIRCUIT_SELECTION_MISMATCH');
  if (detailsRefusals[data.status]) throw new CircuitReadError(...detailsRefusals[data.status]);
  if (data.status !== 'READ' || payload.namespaceId && data.namespaceId !== payload.namespaceId ||
      !data.sets || !Array.isArray(data.sets.capability_navigation))
    throw new CircuitReadError('CAPABILITY_DETAILS_CONTRACT_MISMATCH');
  return { ...data, source: 'database' };
}

const pageRefusals = { NOT_FOUND: ['PAGE_NOT_FOUND', 404], NOT_DECLARED: ['PAGE_NOT_DECLARED', 404], SNAPSHOT_CHANGED: ['PAGE_SNAPSHOT_CHANGED', 409] };
async function projection(kind, params, get) {
  const version = kind === 'version';
  const { capabilityId, ...query } = selected(params, ['capabilityId','namespaceId','scenarioId','addresses'], { addresses: 4000 });
  if (!version && !capabilityId) throw new CircuitReadError('CAPABILITY_REQUIRED', 400);
  const path = version ? '/circuit-drawing-version' : '/circuits/' + encodeURIComponent(capabilityId) + '/' + kind;
  const body = await declared(path, version ? {} : query, get);
  const id = version ? 'read-circuit-drawing-version' : kind === 'drawing' ? 'read-circuit-drawing' : 'read-kept-circuit-details';
  const invalid = () => { throw new CircuitReadError('CIRCUIT_PROJECTION_CONTRACT_MISMATCH'); };
  if (body.contractId !== id + '-result.v1' || !/^[a-f0-9]{64}$/.test(body.stamp) || body.estateModelPk == null) invalid();
  if (version) return body;
  const ns = query.namespaceId ?? body.scenarios?.[0]?.namespaceId ?? body.details?.namespaceId;
  const matches = part => part?.capabilityId === capabilityId && part.namespaceId === ns;
  if (kind === 'drawing') {
    if (!Array.isArray(body.scenarios) || !body.scenarios.length ||
        query.scenarioId && body.scenarios[0].scenarioId !== query.scenarioId) invalid();
    for (const deck of body.scenarios) if (!matches(deck) || !deck.scenarioId || !deck.snapshotDigest ||
      !(deck.presentationDigest || deck.providerPortsDigest) || !Array.isArray(deck.observationMap?.boundaries) ||
      !Array.isArray(deck.nodes) || !Array.isArray(deck.slides)) invalid();
  }
  const d = body.details;
  if (kind === 'kept-details' || d != null) {
    if (!matches(d) || d.status !== 'READ' || d.estateModelPk !== body.estateModelPk ||
        d.capabilityVersionPk == null || !d.readingDefinitionSha256 || !Array.isArray(d.sets?.capability_summary)) invalid();
  }
  return body;
}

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

// The ontology maintenance screens' backends, host capabilities sfx-api publishes for them: the estate's declarations
// and one declaration in full, passed through, held to the same contracts as the estate's own reads.
const ontologyDeclarations = (params, get) => catalog(params, get, '/ontology/declarations');
const ontologyDeclaration = (params, get) => details(params, get, id => `/ontology/declarations/${id}`);

function workspaceRead(path, params) {
  if (path === '/workspace/circuits') return catalog;
  if (path === '/workspace/circuit-drawing-version') return (params, get) => projection('version', params, get);
  if (path === '/workspace/ontology/declarations') return ontologyDeclarations;
  const declaration = /^\/workspace\/ontology\/declarations\/([^/]+)$/.exec(path);
  if (declaration) {
    params.set('capabilityId', decodeURIComponent(declaration[1]));
    return ontologyDeclaration;
  }
  if (path === '/workspace/pages') return page;
  const circuit = /^\/workspace\/circuits\/([^/]+)\/(details|scenario|drawing|kept-details)$/.exec(path);
  if (circuit) {
    params.set('capabilityId', decodeURIComponent(circuit[1]));
    if (['drawing','kept-details'].includes(circuit[2])) return (params, get) => projection(circuit[2], params, get);
    return circuit[2] === 'details' ? details : scenario;
  }
  const selected = /^\/workspace\/crosswalks\/([^/]+)$/.exec(path);
  if (selected) {
    params.set('crosswalkId', decodeURIComponent(selected[1]));
    return crosswalk;
  }
}

// The host route a read of the API catalogue's engineering is forwarded to; null where its path is the engineering's but a
// parameter is not one the read takes; undefined where the path is not the engineering's:
//   /workspace/engineering/sql/{estate|identity}/objects            a database's objects (read-estate-sql-inventory)
//   /workspace/engineering/sql/{estate|identity}/objects/{s.name}   one object whole (read-estate-sql-object)
//   /workspace/engineering/sql/estate/changes[?after=cursor]        the estate's record of SQL changes (read-engineering-change-record)
//   /workspace/engineering/sql-sources/{sha256}                     a source the record retained (read-retained-sql-source)
//   /workspace/engineering/infrastructure/{configuration|state}     the configuration's files, what the cloud holds
//   /workspace/engineering/credentials                              the credential references, never a value
//   /workspace/engineering/releases                                 sfx-api's revisions and the commits since
//   /workspace/engineering/gcp/{platform|cost|service-levels}       what Google Cloud runs for sfx-api, what each tier costs, each class
//                                                                   of service over its window (read-gcp-platform, read-gcp-cost, read-service-levels)
//   /workspace/gcp/prices?region=&currency=&services=…              the Cloud Billing Catalog's prices for a region, in a currency, for
//                                                                   each service named, one services parameter each (read-gcp-sku-prices)
export function engineeringRoute(path, search = '') {
  if (path === '/workspace/gcp/prices') return pricesRoute(new URLSearchParams(search));
  if (!path.startsWith('/workspace/engineering/')) return undefined;
  const rest = path.slice('/workspace'.length);
  const given = new URLSearchParams(search);
  if (rest === '/engineering/sql/estate/changes') {
    const after = given.get('after');
    if ([...given.keys()].some(k => k !== 'after') || (after != null && !/^[A-Za-z0-9:._-]{1,200}$/.test(after))) return null;
    return '/sfx/v1' + rest + (after ? '?' + new URLSearchParams({ after }) : '');
  }
  if ([...given.keys()].length) return null;
  if (['/engineering/infrastructure/configuration', '/engineering/infrastructure/state', '/engineering/credentials',
    '/engineering/releases', '/engineering/gcp/platform', '/engineering/gcp/cost', '/engineering/gcp/service-levels'].includes(rest)) return '/sfx/v1' + rest;
  if (/^\/engineering\/sql\/(estate|identity)\/objects$/.test(rest)) return '/sfx/v1' + rest;
  if (/^\/engineering\/sql\/(estate|identity)\/objects\/[A-Za-z_][A-Za-z0-9_]{0,127}\.[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(rest)) return '/sfx/v1' + rest;
  if (/^\/engineering\/sql-sources\/[0-9a-f]{64}$/.test(rest)) return '/sfx/v1' + rest;
  return null;
}

// The host route a read of Run analysis is forwarded to, as the API capability catalogue's commands answer them by their routes
// (run-analysis/data/commands.json); null where its path is Run analysis's but a parameter is not one the read takes; undefined
// where the path is not Run analysis's. The routes are never runs/..., which a run's address would also match:
//   /workspace/run-grains/{grain}?query=<json>                 one page of a grain, its exact count and its statement (read-run-grain)
//   /workspace/run-requests?correlation=&idempotencyKey=       a submission found by its correlation (find-run-request)
//   /workspace/run-diagnostics/{lease|waits|capture}?from=&to= a lease's observations, waits, capture intervals (read-run-diagnostics)
//   /workspace/run-claims/{id}                                 a claim with its findings (read-run-claim)
//   /workspace/authoring-sessions/{id}                         an authoring session (read-authoring-session)
//   /workspace/run-investigations/{id}[?version=n]             an investigation, at a version (read-run-investigation)
//   /workspace/evidence-packages/{digest}                      an evidence package (read-evidence-package)
// The grain's query is data the command parses and binds; it leaves as the JSON object it is, and nothing is added to it.
export function runAnalysisRoute(path, search = '') {
  const given = new URLSearchParams(search);
  const only = (...keys) => [...given.keys()].every(k => keys.includes(k)) && keys.every(k => given.getAll(k).length <= 1);
  const instant = v => /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,7})?(Z|[+-]\d\d:\d\d)$/.test(v);
  const grain = /^\/workspace\/run-grains\/([a-z]{1,32})$/.exec(path);
  if (grain) {
    const query = given.get('query');
    if (!only('query') || query == null || query.length > 65536) return null;
    let value;
    try { value = JSON.parse(query); } catch { return null; }
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    return `/sfx/v1/run-grains/${grain[1]}?${new URLSearchParams({ query })}`;
  }
  if (path === '/workspace/run-requests') {
    const kept = ['correlation', 'idempotencyKey'].filter(k => given.get(k));
    if (!only('correlation', 'idempotencyKey') || !kept.length || kept.some(k => !/^[A-Za-z0-9:._-]{1,200}$/.test(given.get(k)))) return null;
    return '/sfx/v1/run-requests?' + new URLSearchParams(kept.map(k => [k, given.get(k)]));
  }
  const diagnostics = /^\/workspace\/run-diagnostics\/(lease|waits|capture)$/.exec(path);
  if (diagnostics) {
    const kept = ['from', 'to'].filter(k => given.get(k));
    if (!only('from', 'to') || kept.some(k => !instant(given.get(k)))) return null;
    return `/sfx/v1/run-diagnostics/${diagnostics[1]}` + (kept.length ? '?' + new URLSearchParams(kept.map(k => [k, given.get(k)])) : '');
  }
  const claim = /^\/workspace\/run-claims\/([A-Za-z0-9-]{1,80})$/.exec(path);
  if (claim) return [...given.keys()].length ? null : '/sfx/v1/run-claims/' + claim[1];
  const session = /^\/workspace\/authoring-sessions\/([A-Za-z0-9._-]{1,120})$/.exec(path);
  if (session) return [...given.keys()].length ? null : '/sfx/v1/authoring-sessions/' + session[1];
  const investigation = /^\/workspace\/run-investigations\/([A-Za-z0-9-]{1,80})$/.exec(path);
  if (investigation) {
    const version = given.get('version');
    if (!only('version') || (version != null && !/^[1-9][0-9]{0,5}$/.test(version))) return null;
    return '/sfx/v1/run-investigations/' + investigation[1] + (version ? '?' + new URLSearchParams({ version }) : '');
  }
  const pkg = /^\/workspace\/evidence-packages\/((?:sha256:)?[0-9a-f]{64})$/.exec(path);
  if (pkg) return [...given.keys()].length ? null : '/sfx/v1/evidence-packages/' + pkg[1];
  if (/^\/workspace\/(run-grains|run-requests|run-diagnostics|run-claims|authoring-sessions|run-investigations|evidence-packages)(\/|$)/.test(path)) return null;
  return undefined;
}

/** A file's path in the platform's tree, as keep-sej-conversion and read-sej-conversion hold it: at most 400 characters, segments of
 * [A-Za-z0-9._@-], none of them . or .. */
export const sejConversionPath = (file) => typeof file === 'string' && file.length >= 1 && file.length <= 400
  && file.split('/').every(s => /^[A-Za-z0-9._@-]+$/.test(s) && s !== '.' && s !== '..');

// The price read's parameters, each validated: one region, one currency and at least one service, nothing else.
function pricesRoute(given) {
  const region = given.getAll('region'), currency = given.getAll('currency'), services = given.getAll('services');
  if ([...given.keys()].some(k => !['region', 'currency', 'services'].includes(k))) return null;
  if (region.length !== 1 || !/^[a-z]+-[a-z]+[0-9]+$/.test(region[0])) return null;
  if (currency.length !== 1 || !/^[A-Z]{3}$/.test(currency[0])) return null;
  if (!services.length || services.length > 40 || new Set(services).size !== services.length || services.some(x => !/^[A-Za-z0-9][A-Za-z0-9 ()&,./-]{0,79}$/.test(x))) return null;
  const p = new URLSearchParams({ region: region[0], currency: currency[0] });
  for (const x of services) p.append('services', x);
  return '/sfx/v1/gcp/prices?' + p;
}

export async function declaredWorkspaceResponse(url, method, forward, identity, body) {
  const path = url.pathname;
  if (method === 'GET') {
    if (path === '/workspace/session') {
      const { principalId, sessionId, expiresAt } = identity;
      return Response.json({ authenticated: true, principalId, sessionId, expiresAt, observeRequiresSession: true,
        sessionApi: 'declared' });
    }
    if (path === '/workspace/execution') return Response.json({ configured: true, globalObserver: true });
    if (path === '/events') return forward(path + url.search);
    // An ID lookup is a report only. It cannot supply a selection for a circuit
    // detail or snapshot. Discard all result sets except the named identity.
    const provider = /^\/workspace\/providers\/([a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,127})\/inspection$/.exec(path);
    if (provider && !url.search) {
      const id = provider[1];
      const response = await forward('/sfx/v1/providers/' + id + '/inspection');
      const body = response.ok ? await response.json().catch(() => null) : null;
      const sets = Array.isArray(body?.resultSets) ? body.resultSets.filter(s => s?.name === body.identityResultSet) : [];
      const rows = sets.length === 1 && Array.isArray(sets[0].rows) ? sets[0].rows : [];
      const row = rows[0], state = row?.provider_state;
      const digest = typeof row?.definition_digest === 'string' ? row.definition_digest.replace(/^sha256:/, '').toLowerCase() : '';
      if (body?.contractId !== 'provider-inspection.v1' || body.status !== 'READ' || body.providerId !== id
          || body.identityResultSet !== 'provider_identity' || rows.length !== 1 || row?.provider_id !== id
          || !(state === 'ABSENT' ? row.definition_digest == null : state === 'DECLARED' && /^[a-f0-9]{64}$/.test(digest)))
        return Response.json({ error: 'PROVIDER_IDENTITY_UNVERIFIED' }, { status: response.ok ? 502 : response.status });
      return Response.json({ providerId: id, status: body.status, reported: state,
        definitionDigest: digest ? 'sha256:' + digest : null });
    }
    // The existing detail lookup needs independent selection evidence.
    if (path === '/workspace/provider-inspection')
      return Response.json({ error: 'PROVIDER_SELECTION_READ_NOT_DECLARED' }, { status: 501 });
    // The caller's runs the identity database retains, newest first, of every
    // capability or one. Only the declared query members leave the client.
    if (path === '/workspace/retained-runs') {
      const given = new URLSearchParams(url.search), query = new URLSearchParams();
      const valid = { capabilityId: v => v.length <= 512 && !/[\u0000-\u001f]/.test(v),
        before: v => /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,7})?(Z|[+-]\d\d:\d\d)$/.test(v),
        limit: v => /^[1-9][0-9]{0,2}$/.test(v) };
      for (const [key, check] of Object.entries(valid)) {
        const value = given.get(key);
        if (value == null || value === '') continue;
        if (!check(value)) return Response.json({ error: 'RUN_LIST_QUERY_INVALID' }, { status: 400 });
        query.set(key, value);
      }
      return forward('/sfx/v1/retained-runs' + (query.size ? '?' + query : ''));
    }
    // The estate topology the ontology screens' backend publishes: its capabilities, as far as its bound, and the
    // relationships it declares between them. The ontology review reads it once; nothing of the client's query leaves.
    if (path === '/workspace/ontology/topology') return forward('/sfx/v1/ontology/topology');
    // What the person kept, as the screens' backends answer it: their reviews, their change sets, and one change set by the
    // run that kept it (a run that kept none answers 404 with its code). Only a run's ID leaves in its place.
    if (path === '/workspace/ontology/reviews') return forward('/sfx/v1/ontology/reviews');
    if (path === '/workspace/ontology/change-sets') return forward('/sfx/v1/ontology/change-sets');
    const changeSet = /^\/workspace\/ontology\/change-sets\/([A-Za-z0-9-]+)$/.exec(path);
    if (changeSet) return forward('/sfx/v1/ontology/change-sets/' + changeSet[1]);
    // The host's hosted-execution profile, as the host publishes it: the API catalogue reads the host it is served by from
    // it. Nothing of the client's query leaves.
    if (path === '/workspace/hosted-execution/profile') return forward('/sfx/v1/hosted-execution/profile');
    // Both operator reads select the current pointer. Never forward a supplied digest or principal.
    if (path === '/workspace/host-catalog/index') return forward('/sfx/v1/host-catalog/index?view=list');
    if (path === '/workspace/host-catalog/active') return forward('/sfx/v1/host-catalog/active');
    // A bounded selection of published drawings and their replay declarations.
    // The estate selects the model. Run IDs and account data never go here.
    if (path === '/workspace/fixture-circuits') {
      const raw = url.searchParams.get('selections');
      let pairs;
      try { pairs = raw?.length <= 4000 && JSON.parse(raw); } catch {}
      if (url.searchParams.size !== 1 || !Array.isArray(pairs) || !pairs.length || pairs.length > 24 ||
          !pairs.every(pair => Array.isArray(pair) && pair.length === 2 &&
            typeof pair[0] === 'string' && /^[a-z0-9][a-z0-9.:_-]{0,199}$/.test(pair[0]) &&
            typeof pair[1] === 'string' && /^[A-Za-z0-9.:_-]{1,400}$/.test(pair[1])))
        return Response.json({ error: 'FIXTURE_SELECTION_INVALID' }, { status: 400 });
      return forward('/sfx/v1/fixture-circuits?' + new URLSearchParams({ selections: JSON.stringify(pairs) }));
    }
    // A capability as the estate declares it, as the API capability catalogue's commands answer them by their routes: its feature spec
    // (read-capability-feature), its operations whole with each port's configuration and each input's schema (read-capability-operations),
    // and its fixtures (read-capability-fixtures). Only the capability's ID leaves in its place, and nothing of the client's query.
    const declared = /^\/workspace\/circuits\/([a-z0-9][a-z0-9.:_-]{0,199})\/(feature|operations|fixtures)$/.exec(path);
    if (declared) {
      if (url.search) return Response.json({ error: 'CAPABILITY_DECLARATION_QUERY_INVALID' }, { status: 400 });
      return forward(`/sfx/v1/circuits/${declared[1]}/${declared[2]}`);
    }
    // The estate's scenario graphs, a page of capabilities at a time, as the API capability catalogue's command answers them by its
    // route (read-estate-scenario-graphs): every capability of the current model with its scenarios and their operations by kind. Only
    // the cursor, the last capability's ID, leaves in its place.
    if (path === '/workspace/estate-model/scenario-graphs') {
      const given = new URLSearchParams(url.search), after = given.get('after');
      if ([...given.keys()].some(k => k !== 'after') || given.getAll('after').length > 1 || (after != null && !/^[a-z0-9][a-z0-9.:_-]{0,199}$/.test(after)))
        return Response.json({ error: 'ESTATE_SCENARIO_GRAPHS_QUERY_INVALID' }, { status: 400 });
      return forward('/sfx/v1/estate-model/scenario-graphs' + (after ? '?' + new URLSearchParams({ after }) : ''));
    }
    // The person's conversations with the coding agent, as the API capability catalogue's commands answer them by their
    // routes: every one of the person's conversations (list-agent-conversations), one whole (read-agent-conversation),
    // and the one live stream (follow-agent-conversations), which carries every occurrence of the open conversation and
    // each change to the others, picked up after the last ID the screen had. Only a conversation's ID and the stream's
    // cursor leave in their place. The stream has a route of its own, because the host's catalogue refuses a route that
    // a conversation's address would also match.
    if (path === '/workspace/conversations') return forward('/sfx/v1/conversations');
    if (path === '/workspace/conversations/events') {
      const given = new URLSearchParams(url.search), query = new URLSearchParams();
      const valid = { conversation: v => /^[A-Za-z0-9-]{1,80}$/.test(v), after: v => /^[A-Za-z0-9:._-]{1,200}$/.test(v) };
      for (const [key, check] of Object.entries(valid)) {
        const value = given.get(key);
        if (value == null || value === '') continue;
        if (!check(value)) return Response.json({ error: 'CONVERSATION_STREAM_QUERY_INVALID' }, { status: 400 });
        query.set(key, value);
      }
      return forward('/sfx/v1/conversation-events' + (query.size ? '?' + query : ''));
    }
    // One of the person's projects: its code as it stands (read-agent-project), never an earlier version of a file. Only its ID leaves.
    const project = /^\/workspace\/agent-projects\/([A-Za-z0-9-]{1,80})$/.exec(path);
    if (project) return forward('/sfx/v1/agent-projects/' + project[1]);
    const conversation = /^\/workspace\/conversations\/([A-Za-z0-9-]{1,80})$/.exec(path);
    if (conversation) return forward('/sfx/v1/conversations/' + conversation[1]);
    // The Foundry snapshot is a GET at one full commit. A public read never
    // forwards a credential reference, client URL, extra field or duplicate key.
    if (path === '/workspace/public-source-files') {
      const given = url.searchParams, keys = ['organization', 'repository', 'commit', 'path'];
      const { organization, repository, commit, path: file } = Object.fromEntries(given);
      if (given.size !== keys.length || keys.some(key => given.getAll(key).length !== 1) ||
          !/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(organization) ||
          !/^(?!\.\.?$)[a-zA-Z0-9_.-]+$/.test(repository) || !/^[a-f0-9]{40}$/.test(commit) ||
          file.split('/').some(part => !/^(?!\.\.?$)[a-zA-Z0-9_.@+-]+$/.test(part)))
        return Response.json({ error: 'PUBLIC_SOURCE_FILE_QUERY_INVALID' }, { status: 400 });
      return forward('/sfx/v1/public-source-files?' + new URLSearchParams({ organization, repository, commit, path:file }));
    }
    // The conversion to SEJ the person kept of a file (read-sej-conversion). Only the file's path leaves in its place: the host gives
    // the read its caller's principal.
    if (path === '/workspace/sej-conversions') {
      const given = new URLSearchParams(url.search), file = given.get('path');
      if ([...given.keys()].some(k => k !== 'path') || given.getAll('path').length !== 1 || !sejConversionPath(file))
        return Response.json({ error: 'SEJ_CONVERSION_QUERY_INVALID' }, { status: 400 });
      return forward('/sfx/v1/sej-conversions?' + new URLSearchParams({ path: file }));
    }
    // A declaration at a revision, by the digest a line of a conversation pins (read-declaration): only a SHA-256 digest,
    // as it is written, leaves in its place.
    const declaration = /^\/workspace\/declarations\/(sha256:[0-9a-f]{64})$/.exec(path);
    if (declaration) return forward('/sfx/v1/declarations/' + declaration[1]);
    if (path === '/workspace/catalogue/search') {
      const given = new URLSearchParams(url.search);
      const text = given.get('text')?.trim(), offset = given.get('offset') ?? '0';
      const kinds = given.getAll('kinds').flatMap(value => value.split(',')).map(value => value.trim());
      if (!text || text.length > 200 || given.getAll('text').length !== 1 || given.getAll('offset').length > 1
          || !/^\d{1,10}$/.test(offset) || Number(offset) > 2147483647
          || kinds.some(kind => !['capability', 'provider', 'port', 'mechanic', 'contract'].includes(kind)))
        return Response.json({ error: 'CATALOGUE_SEARCH_INVALID' }, { status: 400 });
      const query = new URLSearchParams({ text, kinds: [...new Set(kinds)].join(','), offset });
      return forward('/sfx/v1/catalogue/search?' + query);
    }
    // The engineering the API catalogue's areas draw, as the catalogue's commands answer it by their routes (its
    // data/commands.json). Only a database, an object's name, a digest and the record's cursor leave in their place.
    const engineering = engineeringRoute(path, url.search);
    if (engineering === null) return Response.json({ error: 'ENGINEERING_READ_INVALID' }, { status: 400 });
    if (engineering) return forward(engineering);
    // What Run analysis reads, as the catalogue's commands answer it by their routes (run-analysis/data/commands.json). Only a
    // grain and its query, a correlation, a source and its interval, an ID, a version and a digest leave in their place.
    const analysis = runAnalysisRoute(path, url.search);
    if (analysis === null) return Response.json({ error: 'RUN_ANALYSIS_READ_INVALID' }, { status: 400 });
    if (analysis) return forward(analysis);
    const params = new URLSearchParams(url.search);
    const read = workspaceRead(path, params);
    if (read) {
      try { return Response.json(await read(params, forward)); }
      catch (error) {
        if (!(error instanceof CircuitReadError)) throw error;
        return Response.json({ error: error.code }, { status: error.status });
      }
    }
  }
  // The project-store command uses POST even for a digest read. Never proxy a
  // write, a principal, extra fields or ambiguous JSON through this adapter.
  if (method === 'POST' && path === '/workspace/project-documents') {
    let query;
    try { query = JSON.parse(String(body)); } catch { /* refused below */ }
    if (url.search || query?.operation !== 'read' || Object.keys(query).length !== 4 ||
        ![query.project, query.kind, query.digest].every(x => typeof x === 'string') ||
        !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(query.project) ||
        !/^[a-z][a-z0-9-]{0,99}$/.test(query.kind) || !/^sha256:[0-9a-f]{64}$/.test(query.digest) ||
        JSON.stringify(query) !== String(body)) return Response.json({ error: 'PROJECT_DOCUMENT_READ_INVALID' }, { status: 400 });
    return forward('/sfx/v1/project-documents');
  }
  // One private collection. The catalogue binds its owner from the session.
  if (path === '/workspace/fixture-drafts' && (method === 'GET' || method === 'POST')) {
    if (url.search) return Response.json({ error: 'FIXTURE_DRAFT_QUERY_INVALID' }, { status: 400 });
    return forward('/sfx/v1/fixture-drafts' + (method === 'GET' ? '?path=explorer-v1' : ''));
  }
  // A file's conversion to SEJ, kept for the person who converted it (keep-sej-conversion): the body the page sends, {path, content},
  // goes as it is; the command holds it to its form and keeps it under the caller's principal, which the host gives it.
  if (method === 'POST' && path === '/workspace/sej-conversions') {
    if (url.search) return Response.json({ error: 'SEJ_CONVERSION_QUERY_INVALID' }, { status: 400 });
    return forward('/sfx/v1/sej-conversions');
  }
  // A window layout the engineer names, kept (keep-workspace-layout, docs/coding-agent/keep-workspace-layout/): the bare
  // workspace-arrangement.v1 the page sends goes as it is; the command takes the principal from the caller, never from the body.
  if (method === 'POST' && path === '/workspace/workspace-layouts') {
    if (url.search) return Response.json({ error: 'WORKSPACE_LAYOUT_QUERY_INVALID' }, { status: 400 });
    return forward('/sfx/v1/workspace-layouts');
  }
  // Only operations with a declared path may leave the desktop.
  const prefix = '/workspace';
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
    return Response.json(declaredRunBody(target, await response.json()));
  }
  return Response.json({ error: 'OPERATION_NOT_DECLARED' }, { status: 501 });
}
