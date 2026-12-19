// @ts-check
// The read is the basis of a publication. Neither the drawing, tab storage nor a
// publisher receipt can supply a missing member of the active catalogue.
import { sha256 } from './sha256.js';
import { canonical } from '../../sej/js/declaration.js';
import { checkedDocument, documentOf, operationOf, domainOf, storedText, revisedOf, stepsOf, invokedOf } from './declaration.js';
import { activeOf, edit, findingsOf, genId } from './model.js';

export const ACTIVE = '/workspace/host-catalog/active';
export const INDEX = '/workspace/host-catalog/index';
const object = (/** @type {any} */ v) => v && typeof v === 'object' && !Array.isArray(v);
const valid = (/** @type {any} */ ok) => { if (!ok) throw Error('HOST_CATALOG_INCOMPLETE'); };

/** A listing can never be a publication basis. Only public route metadata and identifiers
 * are projected here. The digest identifies the selected manifest, not this projection.
 * @param {any} body */
export function catalogueIndex(body) {
  const { operations, revision } = body ?? {};
  const selected = typeof revision === 'string' && /^([1-9]\d*)@(sha256:[a-f0-9]{64})$/.exec(revision);
  valid(revision === undefined || (selected && !('generation' in body) && !('catalogDigest' in body) && !('previousCatalogDigest' in body)));
  const catalogDigest = selected ? selected[2] : body?.catalogDigest;
  const generation = selected ? Number(selected[1]) : body?.generation;
  const previousCatalogDigest = selected ? null : body?.previousCatalogDigest;
  const capabilities = selected && Array.isArray(body.capabilities)
    ? [...body.capabilities].sort().map(capabilityId => ({ namespaceId: 'sidefx:capabilities', capabilityId }))
    : body?.capabilities;
  const digest = /^sha256:[0-9a-f]{64}$/;
  valid(body?.contractId === 'host-catalog-list.v1' && digest.test(catalogDigest)
    && Number.isSafeInteger(generation) && generation > 0 && (previousCatalogDigest === null || digest.test(previousCatalogDigest))
    && Array.isArray(capabilities) && capabilities.length && Array.isArray(operations) && !('documents' in body));
  const routes = new Map(), ids = new Set();
  for (const op of operations) {
    valid(typeof op?.path === 'string' && op.path.startsWith('/') && ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(op.method)
      && Array.isArray(op.callers) && op.callers.every((/** @type {any} */ v) => typeof v === 'string'));
    if (!routes.has(op.capabilityId)) routes.set(op.capabilityId, op);
  }
  const commands = capabilities.map((/** @type {any} */ e) => {
    const id = e?.capabilityId;
    valid(typeof id === 'string' && /^[a-z][a-z0-9-]{0,119}$/.test(id) && !ids.has(id) && e.namespaceId === 'sidefx:capabilities'
      && (selected || digest.test(e.documentDigest)) && !('document' in e) && !('fixtures' in e));
    ids.add(id);
    const op = routes.get(id);
    return { id, listed: true, domain: domainOf(id, op?.path), route: routeOfOperation(op), callers: op?.callers ?? [],
      document: { digest: e.documentDigest ?? null }, fixtures: [], calls: [], revised: [] };
  });
  for (const id of routes.keys()) valid(ids.has(id));
  return { listed: true, catalogDigest, commands, manifest: { generation, previousCatalogDigest, capabilities, operations },
    bytes: new TextEncoder().encode(JSON.stringify(body)).length };
}

/** Project a document's root scenario for the circuit engine. Retain the complete graph separately.
 * @param {any} doc @param {string} digest @param {any} operation @param {string} at */
function circuitOf(doc, digest, operation, at) {
  const id = doc.capabilityId, graph = doc.graphSource;
  const root = graph.scenarios.find((/** @type {any} */ s) => s.scenarioId === doc.rootScenarioId);
  const authority = graph.executionAuthorities.find((/** @type {any} */ a) => a.id === root.event.executionAuthorityId);
  const variants = graph.scenarioOutcomes.find((/** @type {any} */ s) => s.scenarioId === root.scenarioId)?.variants ?? [];
  const bindings = graph.interfaceAuthority.portBindings;
  const slots = bindings.map((/** @type {any} */ b) => ({ id: b.portId, platform: b.platformCapabilityId }));
  const providers = new Map();
  /** @type {string | null} */
  let target = null;
  const operations = authority.operations.map((/** @type {any} */ op) => {
    const port = bindings.find((/** @type {any} */ b) => b.portId === op.portId);
    const config = port?.configuration, provider = port?.platformCapabilityId ?? null;
    const prepares = config?.expression?.fields?.executionTarget;
    const calls = provider === 'generic-capability-invocation.v1' ? target : null;
    target = prepares?.op === 'literal' && typeof prepares.value === 'string' ? prepares.value : null;
    for (const pid of [provider, calls]) if (pid) providers.set(pid, { id: pid, name: pid, role: pid === provider ? 'platform' : 'capability', declared: true, fixture: false, via: null, emblem: null });
    return { name: op.operationId.replace(root.scenarioId + '.', ''), kind: calls ? 'invocation' : config?.expression ? 'transformation' : 'other',
      provider, calls, dispatch: !!calls, slot: op.portId ?? null, language: 'plain', binding: JSON.stringify(config ?? op), digest: null };
  });
  const intent = doc.closure?.find((/** @type {any} */ c) => c.downstream_scenario_id === root.scenarioId)?.responsibility ?? operation?.meaning ?? id;
  return {
    id, name: id, namespace: doc.namespaceId, source: { file: ACTIVE, read: at, model: null, definition: digest, authority: { id: authority.id, version: null, digest: null } },
    emblem: null, words: { actor: null, intent, outcome: null, promise: null, columns: 'definition-only' }, label: null,
    identity: { family: id, siblings: [], callers: [], product: true, domain: null, proposed: null, disposition: null }, experience: null,
    given: { contract: root.input.contract.contractId, fields: [] }, event: { id: root.event.eventId, state: null },
    providers: [...providers.values()], slots, operations,
    then: { contract: root.outcome.contract.contractId, variants: variants.map((/** @type {any} */ v) => ({ id: v.variantId, classification: v.classification })), named: [] },
  };
}

/** Keep a stream on the route through every projection. Older manifests give just a method and path.
 * @param {any} op */
export function routeOfOperation(op) {
  if (!op) return null;
  const result = op.operation?.result ?? op.characteristics?.result ?? op.result;
  return { method: op.method, path: op.path, ...(result === 'stream' ? { result } : {}) };
}

/** @param {any} answer @param {string} at */
export function activeRead(answer, at) {
  return projectActive(answer, at, (text, digest) => valid(digest === 'sha256:' + sha256(text)));
}

/** Verify the exact stored bytes off the UI thread. No projection leaves this function until
 * every digest matches. The synchronous reader remains available to offline tools.
 * @param {any} answer @param {string} at */
export async function verifiedActiveRead(answer, at) {
  const encoder = new TextEncoder();
  /** @type {Promise<boolean>[]} */
  const checks = [];
  const source = projectActive(answer, at, (text, digest) => {
    checks.push(crypto.subtle.digest('SHA-256', encoder.encode(text)).then(hash =>
      digest === 'sha256:' + [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('')));
  });
  valid((await Promise.all(checks)).every(Boolean));
  return source;
}

/** @param {any} answer @param {string} at @param {(text:string, digest:string) => void} verify */
function projectActive(answer, at, verify) {
  const { manifest, documents, catalogDigest } = answer ?? {};
  valid(answer?.contractId === 'active-host-catalog.v1' && manifest?.contractId === 'host-catalog.v1'
    && Number.isSafeInteger(manifest.generation) && manifest.generation > 0 && Array.isArray(manifest.capabilities)
    && Array.isArray(manifest.operations) && Array.isArray(documents) && documents.length === manifest.capabilities.length
    && typeof catalogDigest === 'string');
  const manifestText = storedText(manifest);
  verify(manifestText, catalogDigest);
  const routes = new Map();
  for (const op of manifest.operations) {
    const id = op?.resolves?.capabilityId;
    if (!routes.has(id)) routes.set(id, op);
  }
  const originals = new Map(), circuits = Object.create(null), commands = [];
  for (const [i, entry] of manifest.capabilities.entries()) {
    const item = documents[i], doc = item?.document, id = entry.capabilityId;
    valid(!item?.failure && doc?.contractId === 'sfx-api-host-capability.v1' && /^[a-z][a-z0-9-]*$/.test(id)
      && !originals.has(id) && doc.capabilityId === id && doc.graphSource?.capabilityId === id && doc.rootScenarioId === doc.graphSource.rootScenarioId
      && entry.namespaceId === 'sidefx:capabilities' && doc.namespaceId === entry.namespaceId && Array.isArray(entry.fixtures)
      && entry.fixtures.every((/** @type {any} */ f) => object(f) && Object.hasOwn(f, 'expected')) && item.digest === entry.documentDigest);
    const text = storedText(doc);
    verify(text, item.digest);
    originals.set(id, { document: doc, fixtures: entry.fixtures });
    const op = routes.get(id);
    const c = circuits[id] = circuitOf(doc, item.digest, op, at);
    commands.push(recordOf(c, item.digest, text.length, entry.fixtures, op, !!doc.cliConfiguration));
  }
  for (const op of manifest.operations) valid(op?.resolves?.kind === 'capability' && originals.has(op.resolves.capabilityId)
    && typeof op.operationId === 'string' && typeof op.path === 'string' && Array.isArray(op.callers) && object(op.segments));
  // storedText escapes every non-ASCII code unit, so its length is also its UTF-8 byte count.
  return { manifest, manifestBytes: manifestText.length, catalogDigest, originals, circuits, commands };
}

/** @param {any} c @param {string} digest @param {number} bytes @param {any[]} fixtures @param {any} op @param {boolean} cli */
function recordOf(c, digest, bytes, fixtures, op, cli) {
  const id = c.id;
  return {
    id, domain: domainOf(id, op?.path),
    route: routeOfOperation(op), callers: op?.callers ?? [],
    meaning: op?.meaning ?? c.words.intent, telemetry: op?.telemetry ?? null, timeout: op?.resolves.timeoutMilliseconds ?? null,
    input: c.given.contract, output: op?.resolves.outputContractId ?? c.then.contract,
    document: { file: 'documents/sha256/' + digest.slice(7) + '.json', digest, bytes },
    fixtures: fixtures.map((/** @type {any} */ f) => ({ ...f, outcome: JSON.stringify(f.expected) })),
    since: null, revised: [], calls: [...new Set(c.operations.map((/** @type {any} */ p) => p.calls).filter(Boolean))], cli, governed: null,
  };
}

/** A complete new command can carry joins and dispatch authorities the one-scenario form cannot express.
 * It grants no route and never loads an operation or another command from the file.
 * @param {any} file @param {any} S @param {any} D */
export function commandFile(file, S, D) {
  const { basis, document, digest, fixtures } = file ?? {}, id = document?.capabilityId;
  valid(D.liveCatalogue && !D.readingActive && basis && basis === D.active?.catalogDigest &&
    basis === activeOf(S)?.digest && (!S.basis || S.basis === basis) &&
    Object.keys(file).every(k => ['basis', 'document', 'digest', 'fixtures'].includes(k)) &&
    typeof id === 'string' && !S.E.circuits[id] && !S.E.commands.some((/** @type {any} */ c) => c.id === id) &&
    Array.isArray(fixtures) && fixtures.length && fixtures.every((/** @type {any} */ f) =>
      object(f) && object(f.input) && object(f.expected) && Object.keys(f).length === 2));
  checkedDocument(document, digest, id);
  const c = circuitOf(document, digest, null, '');
  const record = recordOf(c, digest, storedText(document).length, fixtures, null, !!document.cliConfiguration);
  const circuit = { ...c, source: { ...c.source, file: record.document.file }, authored: { document } };
  return { record, circuit, source: null };
}

/** JSON object order is immaterial to a fixture. Array order and value types are significant.
 * @param {any} a @param {any} b @returns {boolean} */
export function sameValue(a, b) {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((v, i) => sameValue(v, b[i]));
  return object(a) && object(b) && Object.keys(a).length === Object.keys(b).length
    && Object.keys(a).every(k => Object.hasOwn(b, k) && sameValue(a[k], b[k]));
}

/** A completed publisher can also have refused a move. The retained receipt and
 * independently verified active read must both identify the requested candidate.
 * @param {any} request @param {string} runId @param {any} r @param {any} active */
export function confirmedMove(request, runId, r, active) {
  return !!active && moveReceipt(runId,r) && r.operation === request.operation &&
    r.candidateDigest === request.candidateDigest && r.candidateDigest === active.catalogDigest && r.generation === active.manifest.generation;
}

/** Check a historical pointer write separately from the currently served catalogue.
 * @param {string} runId @param {any} r */
function moveReceipt(runId, r) {
  return r?.contractId === 'host-catalog-receipt.v1' && ['activate','rollback'].includes(r.operation)
    && r.status === 'ACTIVATED' && typeof runId === 'string' && !!runId && r.runId === runId
    && Array.isArray(r.failures) && !r.failures.length && Array.isArray(r.fixtures)
    && Number.isSafeInteger(r.pointerGenerationAfter) && r.pointerGenerationAfter > 0
    && Number.isSafeInteger(r.pointerGenerationBefore) && r.pointerGenerationBefore >= 0
    && r.pointerGenerationAfter !== r.pointerGenerationBefore
    && Array.isArray(r.writes) && r.writes.some((/** @type {any} */ w) => w?.operation === 'write-pointer'
      && w.digest === r.candidateDigest && w.expectedGeneration === r.pointerGenerationBefore && w.objectGeneration === r.pointerGenerationAfter);
}


/** Join the active declaration's inputs to observed answers by the publisher's one-based
 * ordinal across the generation. Never infer a pass from publication or an expected answer.
 * @param {any} source @param {any[]} receipts */
export function activationEvidence(source, receipts) {
  const { manifest, catalogDigest } = source;
  const request = { operation: 'activate', candidateDigest: catalogDigest };
  const record = receipts.find(({ runId, output }) => confirmedMove(request, runId, output, source));
  if (!record) return null;
  const { runId, output } = record, revision = `${manifest.generation}@${catalogDigest}`;
  const byOrdinal = new Map();
  for (const f of output.fixtures) {
    if (!Number.isSafeInteger(f?.fixtureOrdinal) || f.fixtureOrdinal < 1 || byOrdinal.has(f.fixtureOrdinal)) return null;
    byOrdinal.set(f.fixtureOrdinal, f);
  }
  let ordinal = 0;
  const passed = [], mismatched = [];
  for (const c of manifest.capabilities) for (const fixture of c.fixtures) {
    const f = byOrdinal.get(++ordinal);
    if (f?.runId !== runId || f.authorityRevision !== revision || f.capabilityId !== c.capabilityId
        || f.failure !== null || typeof f.passed !== 'boolean' || !Object.hasOwn(f, 'outcome')) continue;
    const match = { command: c.capabilityId, input: fixture.input, ordinal };
    if (!sameValue(f.outcome, fixture.expected)) mismatched.push({ ...match, outcomeDigest: 'sha256:' + sha256(canonical(f.outcome)) });
    else if (f.passed) passed.push({ ...match, outcome: f.outcome });
  }
  return { catalogDigest, runId, passed, mismatched };
}

/** The active read can name a generation before its publication receipt has loaded.
 * @param {any} catalogue @param {any} source @param {any[]} receipts */
export function withActive(catalogue, source, receipts = []) {
  if (!source) return catalogue;
  const { catalogDigest, manifest, commands } = source;
  const generations = catalogue.generations.map((/** @type {any} */ g) => g.state === 'active' ? { ...g, state: 'past' } : { ...g });
  let g = generations.find((/** @type {any} */ row) => row.digest === catalogDigest);
  if (!g) {
    g = { id: genId(manifest.generation, catalogDigest), generation: manifest.generation, digest: catalogDigest, follows: manifest.previousCatalogDigest,
      publish: null, read: null, activate: null, pointer: null, rolledBack: null, revision: null, added: null, revised: null, retired: null, change: null, note: null, withdrawn: false };
    generations.push(g);
  }
  g.state = 'active';
  g.commands = commands.map((/** @type {any} */ c) => c.id);
  const unread = { ...catalogue.unread };
  delete unread['/commands'];
  delete unread['/generations'];
  unread['/commands/since'] = 'not-read-yet';
  if (!catalogue.governed) unread['/commands/governed'] = 'not-read-yet';
  return { ...catalogue, generations, unread, activation: source.listed ? null : activationEvidence(source, receipts), commands: commands.map((/** @type {any} */ c) => ({ ...c, governed: catalogue.governed?.capabilities.includes(c.id) ?? null })) };
}

/** Only staged edits belong in tab storage. The active documents stay in memory.
 * @param {any} S */
export function savedChanges(S) {
  if (!S.changes.length) return null;
  const changed = new Set(S.changes.map((/** @type {any} */ ch) => ch.cap));
  const commands = S.E.commands.filter((/** @type {any} */ c) => changed.has(c.id));
  const circuits = Object.fromEntries(commands.filter((/** @type {any} */ c) => c._state === 'added').map((/** @type {any} */ c) => [c.id, S.E.circuits[c.id]]));
  // Keep the fixture bytes once. The staged command already has the complete list.
  const changes = S.changes.map((/** @type {any} */ ch) => ch.kind === 'command' && ch.field === 'fixtures' && ch.verb === 'set'
    ? { ...ch, after: undefined } : ch);
  return { changes, commands, circuits, basis: S.basis };
}

/** @param {any} S @param {any} saved */
export function restoreChanges(S, saved) {
  if (!saved?.changes?.length) return S;
  const changed = new Set(saved.changes.map((/** @type {any} */ ch) => ch.cap));
  const staged = new Map(saved.commands.filter((/** @type {any} */ c) => changed.has(c.id)).map((/** @type {any} */ c) => [c.id, c]));
  const commands = S.E.commands.map((/** @type {any} */ c) => {
    const replacement = staged.get(c.id);
    staged.delete(c.id);
    return replacement ?? c;
  });
  const changes = saved.changes.map((/** @type {any} */ ch) => ch.kind === 'command' && ch.field === 'fixtures' && ch.verb === 'set'
    ? { ...ch, after: commands.find((/** @type {any} */ c) => c.id === ch.cap)?.fixtures } : ch);
  return { ...S, changes, basis: saved.basis ?? null, found: [],
    E: { ...S.E, commands: [...commands, ...staged.values()], circuits: { ...S.E.circuits, ...saved.circuits } } };
}

/** An operator can add a query parameter to a single existing GET during a
 * revision. Never overwrite or shadow a caller, path or other binding.
 * @param {any} active @param {string} id @param {string} name */
export function queryInputOf(active, id, name) {
  const routes = active.manifest.operations.filter((/** @type {any} */ op) => op.resolves.capabilityId === id);
  const [route] = routes;
  if (typeof name !== 'string' || !/^[a-z][a-zA-Z0-9]{0,63}$/.test(name) || name in Object.prototype ||
      routes.length !== 1 || route.method !== 'GET' || !object(route.input) || Object.hasOwn(route.input, name)) throw Error('HOST_CATALOG_INPUT_INVALID');
  return { ...route.input, [name]: '$query.' + name };
}

/** @param {any} S @param {any} D */
export function publicationOf(S, D) {
  const source = D.active;
  if (!source || !S.changes.length) throw Error(D.readFailure ?? 'HOST_CATALOG_INCOMPLETE');
  if (source.catalogDigest !== activeOf(S)?.digest || (S.basis && S.basis !== source.catalogDigest)) throw Error('HOST_CATALOG_CHANGED');
  const changed = new Set(S.changes.map((/** @type {any} */ ch) => ch.cap));
  const refusal = findingsOf(S.E, D).find(f => f.rule.refuses && changed.has(f.key));
  if (refusal) throw Error(refusal.rule.refuses);
  const capabilities = new Map(source.originals);
  const operations = [...source.manifest.operations];
  for (const id of changed) {
    const cmd = S.E.commands.find((/** @type {any} */ c) => c.id === id);
    const prior = capabilities.get(id);
    const edits = S.changes.filter((/** @type {any} */ e) => e.cap === id);
    const adding = edits.some((/** @type {any} */ e) => e.verb === 'add');
    if (!cmd || adding === !!prior || edits.some((/** @type {any} */ e) => e.kind !== 'command')) throw Error('HOST_CATALOG_CHANGED');
    const index = operations.findIndex(o => o.resolves.capabilityId === id);
    if (cmd._state === 'removed') {
      capabilities.delete(id);
      for (let i = operations.length - 1; i >= 0; --i) if (operations[i].resolves.capabilityId === id) operations.splice(i, 1);
      continue;
    }
    const circuit = S.E.circuits[id];
    if (adding && !circuit?.authored) throw Error('HOST_CATALOG_DECLARATION_INVALID');
    // A revision that answers differently brings the fixtures that replace the published ones. Otherwise they stand, and only new ones are added.
    const replaced = Array.isArray(cmd.cases), fixtures = replaced ? [] : prior?.fixtures ?? [];
    const appended = [...(replaced ? cmd.cases : []), ...cmd.fixtures.slice(prior?.fixtures?.length ?? 0)].map((/** @type {any} */ f) => {
      if (!object(f.input) || !object(f.expected)) throw Error('HOST_CATALOG_FIXTURE_INVALID');
      return { input: f.input, expected: f.expected };
    });
    // Steps or what it invokes revised: the published document with only those replaced, everything else of it as it stands.
    const revising = edits.some((/** @type {any} */ e) => e.field === 'steps' || e.field === 'invokes');
    const steps = cmd.steps ?? (revising && !adding ? stepsOf(prior.document) : null);
    if (revising && (adding || !Array.isArray(steps))) throw Error('HOST_CATALOG_DECLARATION_INVALID');
    const invokes = Array.isArray(cmd.invokes) ? invokedOf(cmd.invokes, (x) => D.active?.originals.get(x)?.document, id) : undefined;
    capabilities.set(id, { document: revising ? revisedOf(prior.document, steps, invokes) : prior?.document ?? documentOf(circuit), fixtures: [...fixtures, ...appended] });
    if (adding || edits.some((/** @type {any} */ e) => ['route', 'callers', 'query'].includes(e.field))) {
      const query = edits.find((/** @type {any} */ e) => e.field === 'query');
      if (query && (cmd.route?.method !== 'GET' || cmd.query !== query.after)) throw Error('HOST_CATALOG_INPUT_INVALID');
      const input = adding ? circuit.authored.routeInput : query ? queryInputOf(source, id, cmd.query) : undefined;
      const op = operationOf(cmd, operations[index], input);
      if (index >= 0) operations.splice(index, 1, ...(op ? [op] : []));
      else if (op) operations.push(op);
    }
  }
  for (const [i, op] of operations.entries()) {
    const parts = Object.values(op.segments);
    if (operations.slice(0, i).some(other => other.operationId === op.operationId || (other.method === op.method
      && Object.keys(other.segments).length === parts.length && parts.every((p, j) => object(p) || object(other.segments[j]) || p === other.segments[j])))) throw Error('HOST_CATALOG_ROUTE_CONFLICT');
  }
  return { operation: 'publish', previousCatalogDigest: source.catalogDigest, capabilities: [...capabilities.values()], operations };
}

const CHANGE = 'host-catalog-change.v1';
/** Any number of changes as one generation (contracts/change-request.schema.json). */
const CHANGE_SET = 'host-catalog-change.v2';
/** How a publication ends well: its candidate made, or found already made by the same request. */
export const PUBLISHED = Object.freeze(['PUBLISHED', 'ALREADY_PUBLISHED']);
/** A fixture's identity: the digest of its canonical JSON. @param {any} f */
export const fixtureDigest = (f) => 'sha256:' + sha256(canonical(f));
const different = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) !== JSON.stringify(b);

/** The receipt a publication stands on: the newest one read. A run with no receipt is passed over (CAT-STATE): it advertises no
 * wire contract and withholds nothing. Whatever that receipt says, publicationRequest decides the form from it.
 * @param {{ runId: string, output: any }[]} receipts newest first */
export function publicationBasis(receipts) {
  return receipts.find((r) => typeof r?.output?.contractId === 'string') ?? null;
}

/** The forms the publisher takes beside the whole catalogue, as its newest receipt advertises them for this basis: none unless it ended
 * well on the catalogue that is active. @param {any} latest @param {{ catalogDigest: string, previousCatalogDigest: string | null }} basis @returns {string[]} */
export function formsTaken(latest, basis) {
  const r = latest?.output;
  if (r?.contractId !== 'host-catalog-receipt.v1' || !r.runId || r.runId !== latest.runId ||
      !Array.isArray(r.failures) || r.failures.length || !Array.isArray(r.publicationContracts)) return [];
  const moved = ['activate', 'rollback'].includes(r.operation) && r.status === 'ACTIVATED';
  const read = r.operation === 'read' && r.status === 'READ';
  const published = r.operation === 'publish' && PUBLISHED.includes(r.status);
  // A lost activation receipt does not invalidate a verified, selected candidate.
  const selected = published && r.candidateDigest === basis.catalogDigest && r.previousCatalogDigest === basis.previousCatalogDigest;
  return selected || ((moved || read || published) && (moved ? r.candidateDigest : r.previousCatalogDigest) === basis.catalogDigest) ? r.publicationContracts : [];
}
/** Whether the publisher takes any number of changes at once. @param {any} latest @param {{ catalogDigest: string, previousCatalogDigest: string | null }} basis */
export const takesSets = (latest, basis) => formsTaken(latest, basis).includes(CHANGE_SET);
/** Whether a request carries the whole catalogue, whose delivery grows with it and not with the change. @param {any} request */
export const isWhole = (request) => Array.isArray(request?.capabilities);
/** The capabilities a request changes. @param {any} request @returns {string[]} */
export const changedBy = (request) => request.changes?.map((/** @type {any} */ c) => c.capability) ?? (request.capabilityId ? [request.capabilityId] : []);

/** The full projection stays local for independent receipt verification. Only a
 * successful publisher receipt for this basis can opt the page into the new wire form: one addition or revision goes as
 * host-catalog-change.v1, anything more as host-catalog-change.v2.
 * @param {any} full @param {any} active @param {any[]} changes @param {any} latest */
export function publicationRequest(full, active, changes, latest) {
  if (full.operation !== 'publish' || !active || active.catalogDigest !== full.previousCatalogDigest)
    throw Error('HOST_CATALOG_CHANGED');
  const forms = formsTaken(latest, { catalogDigest: active.catalogDigest, previousCatalogDigest: active.manifest.previousCatalogDigest });
  const ids = [...new Set(changes.map(c => c.cap))];
  const single = ids.length === 1 && full.capabilities.some((/** @type {any} */ c) => c.document.capabilityId === ids[0]);
  if (!single || !forms.includes(CHANGE)) return (ids.length && forms.includes(CHANGE_SET) && changeSetOf(full, active, ids, latest.output)) || full;
  const [id] = ids;
  const prior = active.originals.get(id);
  const next = full.capabilities.find((/** @type {any} */ c) => c.document.capabilityId === id);
  const oldRoutes = active.manifest.operations.filter((/** @type {any} */ o) => o.resolves.capabilityId === id);
  const byId = new Map(oldRoutes.map((/** @type {any} */ o) => [o.operationId, o]));
  const current = full.operations.filter((/** @type {any} */ o) => o.resolves.capabilityId === id);
  if (oldRoutes.some((/** @type {any} */ o) => !current.some((/** @type {any} */ n) => n.operationId === o.operationId))) return full;
  const routes = current.filter((/** @type {any} */ o) => different(o, byId.get(o.operationId)));
  /** @type {any} */
  const request = { operation: 'publish', contractId: CHANGE, previousCatalogDigest: active.catalogDigest,
    action: prior ? 'revise' : 'add', capabilityId: id };
  if (!prior || (prior.document !== next.document && different(prior.document, next.document))) request.document = next.document;
  if (!prior || prior.fixtures.length !== next.fixtures.length) request.fixtures = next.fixtures;
  else {
    const edits = [];
    for (const [i, fixture] of next.fixtures.entries()) {
      const old = prior.fixtures[i];
      if (old === fixture) continue;
      // A fixture may carry other members or a different stored member order.
      // Use the complete replacement list when a field edit cannot preserve it.
      const input = different(fixture.input, old.input), expected = different(fixture.expected, old.expected);
      const fields = { ...(input ? { input: fixture.input } : {}), ...(expected ? { expected: fixture.expected } : {}) };
      if (different({ ...old, ...fields }, fixture)) { request.fixtures = next.fixtures; break; }
      if (input || expected) edits.push({ ordinal: i + 1, ...fields });
    }
    if (!request.fixtures && edits.length) request.edits = edits;
  }
  if (routes.length) request.routes = routes;
  if (!request.document && !request.fixtures && !request.edits && !request.routes) throw Error('HOST_CATALOG_UNCHANGED');
  return request;
}

/** The fixtures a change leaves: those kept in their order around the ones added, each in the place it names or after the rest.
 * @param {any[]} held @param {{ add: any[], drop: string[] }} change */
function placedFixtures(held, change) {
  const kept = held.filter(f => !change.drop.includes(fixtureDigest(f))), all = Array(kept.length + change.add.length);
  change.add.forEach((f, i) => { all[(f.ordinal ?? kept.length + i + 1) - 1] = f.body; });
  for (let i = 0; i < all.length; ++i) all[i] ??= kept.shift();
  return all;
}

/** What a capability's fixtures become, as the ones to add and to drop. One whose order moves is dropped and added where it goes.
 * @param {any[]} held @param {any[]} next */
function fixtureChange(held, next) {
  const bytes = (/** @type {any} */ f) => new TextEncoder().encode(JSON.stringify(f)).length;
  const was = held.map(fixtureDigest), now = next.map(fixtureDigest);
  const times = (/** @type {string[]} */ list, /** @type {string} */ d) => list.filter(x => x === d).length;
  let kept = was.filter(d => times(was, d) === 1 && times(now, d) === 1 && !different(held[was.indexOf(d)], next[now.indexOf(d)]));
  // Those that stay must stand in the same order in both.
  let at = -1;
  kept = kept.filter(d => { const i = now.indexOf(d); if (i < at) return false; at = i; return true; });
  const drop = [...new Set(was.filter(d => !kept.includes(d)))];
  const add = next.map((body, i) => ({ digest: now[i], bytes: bytes(body), body, ordinal: i + 1 })).filter(f => !kept.includes(f.digest));
  // At the end, in order, is where a fixture goes without being told.
  const last = add.every((f, i) => f.ordinal === kept.length + i + 1);
  return { add: last ? add.map(({ ordinal: _, ...f }) => f) : add, drop };
}

/** Every change of the set by its digests, never a body: what its key is the digest of, and what the receipt keeps. @param {any} c */
const namedChange = (c) => ({ action: c.action, capability: c.capability,
  ...(c.document ? { document: c.document.digest } : {}),
  ...(c.fixtures ? { fixtures: { drop: c.fixtures.drop, add: c.fixtures.add.map((/** @type {any} */ f) => ({ digest: f.digest, ...(f.ordinal ? { ordinal: f.ordinal } : {}) })) } } : {}),
  ...(Object.hasOwn(c, 'route') ? { route: c.route } : {}) });

/** The idempotency key of a basis and its changes (contracts/change-request.schema.json `key`). @param {any} basis @param {any[]} changes */
export const keyOfChanges = (basis, changes) => 'sha256:' + sha256(canonical({ basis, changes: changes.map(namedChange).sort((a, b) => (a.capability < b.capability ? -1 : 1)) }));

/**
 * The person's changes as one host-catalog-change.v2 request: each whole, and nothing of a capability none of them changes. Null when the
 * set cannot say exactly what the reviewed candidate holds (a capability of several routes whose routes change), since what is published
 * must be what was reviewed. @param {any} full @param {any} active @param {string[]} ids @param {any} receipt the one that names the pointer
 */
function changeSetOf(full, active, ids, receipt) {
  if (!Number.isSafeInteger(receipt.pointerGenerationAfter)) return null;
  const routesOf = (/** @type {any[]} */ list, /** @type {string} */ id) => list.filter((/** @type {any} */ o) => o.resolves.capabilityId === id);
  const next = new Map(full.capabilities.map((/** @type {any} */ c) => [c.document.capabilityId, c]));
  const changes = [];
  for (const id of ids) {
    const prior = active.originals.get(id), now = next.get(id);
    if (!now) { changes.push({ action: 'retire', capability: id }); continue; }
    const was = routesOf(active.manifest.operations, id), routes = routesOf(full.operations, id);
    const rerouted = different(was, routes), refixed = !prior || different(prior.fixtures, now.fixtures);
    if (rerouted && (was.length > 1 || routes.length > 1)) return null;
    const text = storedText(now.document), redrawn = !prior || (prior.document !== now.document && storedText(prior.document) !== text);
    if (!redrawn && !refixed && !rerouted) continue;
    changes.push({ action: !prior ? 'add' : redrawn ? 'revise' : refixed ? 'fixtures' : 'route', capability: id,
      ...(redrawn ? { document: { digest: 'sha256:' + sha256(text), bytes: text.length, body: now.document } } : {}),
      ...(refixed ? { fixtures: fixtureChange(prior?.fixtures ?? [], now.fixtures) } : {}),
      ...(rerouted ? { route: routes[0] ?? null } : {}) });
  }
  if (!changes.length) throw Error('HOST_CATALOG_UNCHANGED');
  const basis = { generation: active.manifest.generation, catalog: active.catalogDigest, pointer: String(receipt.pointerGenerationAfter) };
  const request = { contract: CHANGE_SET, basis, by: receipt.operatorPrincipalId, changes, key: keyOfChanges(basis, changes) };
  const made = appliedSet(active, request);
  return different(made.capabilities, full.capabilities) || different(made.operations, full.operations) ? null : request;
}

/** The candidate a change set makes of its basis, by the publisher's rules: what stays keeps its place, what is new goes last in the order
 * sent. @param {any} active @param {any} request */
function appliedSet(active, request) {
  const by = new Map(request.changes.map((/** @type {any} */ c) => [c.capability, c]));
  const made = (/** @type {any} */ c, /** @type {any} */ was) => ({ document: c.document?.body ?? was.document, fixtures: c.fixtures ? placedFixtures(was?.fixtures ?? [], c.fixtures) : was.fixtures });
  const capabilities = [...active.originals].flatMap(([id, was]) => { const c = by.get(id); return !c ? [was] : c.action === 'retire' ? [] : [{ ...was, ...made(c, was) }]; });
  for (const c of request.changes) if (c.action === 'add') capabilities.push(made(c, null));
  const placed = new Set(), operations = active.manifest.operations.flatMap((/** @type {any} */ o) => {
    const id = o.resolves.capabilityId, c = by.get(id);
    if (!c || (c.action !== 'retire' && !Object.hasOwn(c, 'route'))) return [o];
    if (c.action === 'retire' || !c.route || placed.has(id)) return [];
    placed.add(id);
    return [c.route];
  });
  for (const c of request.changes) if (c.route && !placed.has(c.capability)) operations.push(c.route);
  return { capabilities, operations };
}

/**
 * The page's change set as what is picked in Publishing makes it: only the picked capabilities' edits, with a retirement or a route staged
 * there taken as the edit it is. Nothing the person left out is touched. @param {any} S @param {any} D @param {any[]} picked
 */
export function stateOfPicks(S, D, picked) {
  const caps = new Set(picked.map(x => x.capability)), edited = (/** @type {string} */ cap, /** @type {(c: any) => boolean} */ is) => S.changes.some((/** @type {any} */ c) => c.cap === cap && is(c));
  const edits = picked.flatMap(x => x.action === 'retire' && !edited(x.capability, c => c.verb === 'remove') ? [{ verb: 'remove', cap: x.capability, kind: 'command', key: x.capability }]
    : x.action === 'route' && !edited(x.capability, c => c.field === 'route') ? [{ verb: 'set', cap: x.capability, kind: 'command', key: x.capability, field: 'route', value: x.route }] : []);
  const T = edits.length ? edit(S, edits, D) : S;
  return { ...T, changes: T.changes.filter((/** @type {any} */ c) => caps.has(c.cap)) };
}

/** @param {any} request */
function changeDescriptor(request) {
  if (request.contract === CHANGE_SET) {
    const { basis, by, key, changes } = request;
    return { contractId: CHANGE_SET, basis, by, key, changes: changes.map(namedChange) };
  }
  return { contractId: CHANGE, action: request.action, capabilityId: request.capabilityId,
    document: !!request.document, fixtures: !!request.fixtures,
    edits: (request.edits ?? []).map((/** @type {any} */ e) => ({ ordinal: e.ordinal,
      input: Object.hasOwn(e, 'input'), expected: Object.hasOwn(e, 'expected') })),
    routes: (request.routes ?? []).map((/** @type {any} */ r) => r.operationId),
    inputDigest: 'sha256:' + sha256(canonical(request)) };
}

/** Recover a compact request from the digest-verified child. The descriptor carries
 * only field membership. The digest check below covers all recovered values.
 * @param {any} active @param {any} d */
function recoveredChange(active, d) {
  if (d.contractId === CHANGE_SET) return recoveredSet(active, d);
  const entry = active.originals.get(d.capabilityId);
  if (!entry || d.contractId !== CHANGE || !['add', 'revise'].includes(d.action) ||
      !Array.isArray(d.routes) || !Array.isArray(d.edits) || (d.fixtures && d.edits.length)) return;
  /** @type {any} */
  const request = { operation: 'publish', contractId: CHANGE, previousCatalogDigest: active.manifest.previousCatalogDigest,
    action: d.action, capabilityId: d.capabilityId };
  if (d.document) request.document = entry.document;
  if (d.fixtures) request.fixtures = entry.fixtures;
  if (d.edits.length) {
    request.edits = [];
    for (const e of d.edits) {
      if (!Number.isSafeInteger(e?.ordinal) || !entry.fixtures[e.ordinal - 1]) return;
      const { input, expected } = entry.fixtures[e.ordinal - 1];
      request.edits.push({ ordinal: e.ordinal, ...(e.input ? { input } : {}), ...(e.expected ? { expected } : {}) });
    }
  }
  if (d.routes.length) {
    request.routes = [];
    for (const id of d.routes) {
      const route = active.manifest.operations.find((/** @type {any} */ o) => o.operationId === id && o.resolves.capabilityId === d.capabilityId);
      if (!route) return;
      request.routes.push(route);
    }
  }
  return request;
}

/** A change set again from the child it made: every body from the verified declarations, each under the digest the receipt names.
 * @param {any} active @param {any} d */
function recoveredSet(active, d) {
  if (!object(d.basis) || !Array.isArray(d.changes) || typeof d.by !== 'string') return;
  const size = (/** @type {string} */ t) => new TextEncoder().encode(t).length, changes = [];
  for (const c of d.changes) {
    if (c.action === 'retire') { changes.push({ action: c.action, capability: c.capability }); continue; }
    const entry = active.originals.get(c.capability);
    if (!entry || (c.fixtures && (!Array.isArray(c.fixtures.add) || !Array.isArray(c.fixtures.drop)))) return;
    const bodies = new Map((c.fixtures ? entry.fixtures : []).map((/** @type {any} */ f) => [fixtureDigest(f), f]));
    if (c.fixtures?.add.some((/** @type {any} */ f) => !bodies.has(f.digest))) return;
    const text = c.document ? storedText(entry.document) : '';
    changes.push({ action: c.action, capability: c.capability,
      ...(c.document ? { document: { digest: c.document, bytes: text.length, body: entry.document } } : {}),
      ...(c.fixtures ? { fixtures: { add: c.fixtures.add.map((/** @type {any} */ f) => { const body = bodies.get(f.digest);
        return { digest: f.digest, bytes: size(JSON.stringify(body)), body, ...(f.ordinal ? { ordinal: f.ordinal } : {}) }; }), drop: c.fixtures.drop } } : {}),
      ...(Object.hasOwn(c, 'route') ? { route: c.route } : {}) });
  }
  return { contract: CHANGE_SET, basis: d.basis, by: d.by, changes, key: keyOfChanges(d.basis, changes) };
}

/** Match the submitted commands, routes, document writes and pointer.
 * @param {any} receipt @param {any} payload @param {string} runId @param {any} [wire]
 */
export function published(receipt, payload, runId, wire = payload) {
  if (!Array.isArray(receipt?.writes) || !Array.isArray(payload?.capabilities)) return false;
  const set = wire?.contract === CHANGE_SET, incremental = set || wire?.contractId === CHANGE;
  if (incremental ? (set ? wire.basis.catalog : wire.previousCatalogDigest) !== payload.previousCatalogDigest ||
      !sameValue(receipt.change, changeDescriptor(wire)) : receipt.change != null) return false;
  const digest = (/** @type {any} */ value) => 'sha256:' + sha256(storedText(value));
  const capabilities = payload.capabilities.map((/** @type {any} */ item) => ({
    capabilityId: item.document.capabilityId, namespaceId: item.document.namespaceId, documentDigest: digest(item.document), fixtures: item.fixtures,
  }));
  const expected = digest({ contractId: 'host-catalog.v1', generation: receipt.generation, previousCatalogDigest: payload.previousCatalogDigest, capabilities, operations: payload.operations });
  const writes = set ? [...wire.changes.flatMap((/** @type {any} */ c) => (c.document?.body ? [digest(c.document.body)] : [])), expected] : incremental ? (wire.document ? [digest(wire.document), expected] : [expected])
    : [...capabilities.map((/** @type {any} */ e) => e.documentDigest), expected];
  return receipt.candidateDigest === expected && receipt.writes.length === writes.length
    && receipt.writes.every((/** @type {any} */ w, /** @type {number} */ i) => w?.operation === 'write-document' && ['WRITTEN', 'EXISTING'].includes(w.status) && w.digest === writes[i])
    && Number.isSafeInteger(receipt.pointerGenerationBefore) && receipt.pointerGenerationBefore === receipt.pointerGenerationAfter && receipt?.contractId === 'host-catalog-receipt.v1' && receipt.operation === 'publish' && (set ? PUBLISHED.includes(receipt.status) : receipt.status === 'PUBLISHED')
    && receipt.runId === runId && Array.isArray(receipt.failures) && !receipt.failures.length && receipt.previousCatalogDigest === payload.previousCatalogDigest
    && Number.isSafeInteger(receipt.generation) && receipt.generation > 0 && /^sha256:[a-f0-9]{64}$/.test(receipt.candidateDigest);
}

/** Recover the submitted catalogue only when the active read still identifies
 * this exact publication and every write agrees. The fixture board must also
 * check the request against the admission digest before using it.
 * @param {any} receipt @param {string} runId @param {(path:string)=>Promise<any>} read */
export async function publicationInput(receipt, runId, read) {
  if (receipt?.contractId !== 'host-catalog-receipt.v1' || receipt.runId !== runId ||
      !Array.isArray(receipt.failures) || receipt.failures.length) return;
  const { operation, candidateDigest, previousCatalogDigest } = receipt;
  if (operation === 'activate' || operation === 'rollback') return { operation, candidateDigest };
  if (operation !== 'publish' || !PUBLISHED.includes(receipt.status)) return;
  const answer = await read(ACTIVE);
  if (answer?.catalogDigest !== candidateDigest) return;
  const active = activeRead(answer, new Date().toISOString());
  if (active.manifest.generation !== receipt.generation || active.manifest.previousCatalogDigest !== previousCatalogDigest) return;
  const input = { operation, previousCatalogDigest, capabilities: [...active.originals.values()], operations: active.manifest.operations };
  const wire = receipt.change == null ? input : recoveredChange(active, receipt.change);
  if (wire && published(receipt, input, runId, wire)) return wire;
}
