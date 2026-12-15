// @ts-check
// The read is the basis of a publication. Neither the drawing, tab storage nor a
// publisher receipt can supply a missing member of the active catalogue.
import { sha256 } from './sha256.js';
import { canonical } from '../../sej/js/declaration.js';
import { checkedDocument, documentOf, operationOf, domainOf, storedText, revisedOf, stepsOf, invokedOf } from './declaration.js';
import { activeOf, findingsOf, genId } from './model.js';

export const ACTIVE = '/workspace/host-catalog/active';
const object = (/** @type {any} */ v) => v && typeof v === 'object' && !Array.isArray(v);
const valid = (/** @type {any} */ ok) => { if (!ok) throw Error('HOST_CATALOG_INCOMPLETE'); };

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

/** @param {any} answer @param {string} at */
export function activeRead(answer, at) {
  const { manifest, documents, catalogDigest } = answer ?? {};
  valid(answer?.contractId === 'active-host-catalog.v1' && manifest?.contractId === 'host-catalog.v1'
    && Number.isSafeInteger(manifest.generation) && manifest.generation > 0 && Array.isArray(manifest.capabilities)
    && Array.isArray(manifest.operations) && Array.isArray(documents) && documents.length === manifest.capabilities.length
    && catalogDigest === 'sha256:' + sha256(storedText(manifest)));
  const originals = new Map(), circuits = Object.create(null), commands = [];
  for (const [i, entry] of manifest.capabilities.entries()) {
    const item = documents[i], doc = item?.document, id = entry.capabilityId;
    valid(!item?.failure && doc?.contractId === 'sfx-api-host-capability.v1' && /^[a-z][a-z0-9-]*$/.test(id)
      && !originals.has(id) && doc.capabilityId === id && doc.graphSource?.capabilityId === id && doc.rootScenarioId === doc.graphSource.rootScenarioId
      && entry.namespaceId === 'sidefx:capabilities' && doc.namespaceId === entry.namespaceId && Array.isArray(entry.fixtures)
      && entry.fixtures.every((/** @type {any} */ f) => object(f) && Object.hasOwn(f, 'expected')) && item.digest === entry.documentDigest);
    const text = storedText(doc);
    valid(item.digest === 'sha256:' + sha256(text));
    originals.set(id, { document: doc, fixtures: entry.fixtures });
    const op = manifest.operations.find((/** @type {any} */ o) => o.resolves.capabilityId === id);
    const c = circuits[id] = circuitOf(doc, item.digest, op, at);
    commands.push(recordOf(c, item.digest, text.length, entry.fixtures, op, !!doc.cliConfiguration));
  }
  for (const op of manifest.operations) valid(op?.resolves?.kind === 'capability' && originals.has(op.resolves.capabilityId)
    && typeof op.operationId === 'string' && typeof op.path === 'string' && Array.isArray(op.callers) && object(op.segments));
  return { manifest, catalogDigest, originals, circuits, commands };
}

/** @param {any} c @param {string} digest @param {number} bytes @param {any[]} fixtures @param {any} op @param {boolean} cli */
function recordOf(c, digest, bytes, fixtures, op, cli) {
  const id = c.id;
  return {
    id, domain: domainOf(id, op?.path),
    route: op ? { method: op.method, path: op.path } : null, callers: op?.callers ?? [],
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

/** A missing completion stays missing. Derive supersession from retained evidence,
 * never from elapsed time, a local dismissal, or an absent response. Read directly
 * again on a move. Only the publication bracketed by these receipts can advance.
 * @param {any[]} rows @param {any} active @param {(path:string)=>Promise<any>} read
 * @returns {Promise<{pendingRun:string|null,recovery:any}>} */
export async function publisherGuard(rows, active, read) {
  const history = [...rows].sort((a,b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  const pending = history.filter(r => !r.endedAt && r.captureStatus === 'capturing');
  const lost = pending[0], blocked = { pendingRun: lost?.runId ?? null, recovery: null };
  if (!active || !lost || new Set(history.map(r => r.runId)).size !== history.length) return blocked;
  // Each older gap needs its own completed pointer move. Only the latest
  // gap can permit a move that has yet to happen. Never reuse a prior read.
  let newest;
  for (const row of pending) {
    const result = await registrationProof(history, row, active, read);
    if (!result.recovery || (row !== lost && !result.recovery.move)) return blocked;
    if (row === lost) newest = result;
  }
  return newest ?? blocked;
}

/** @param {any[]} history @param {any} lost @param {any} active @param {(path:string)=>Promise<any>} read */
async function registrationProof(history, lost, active, read) {
  const blocked = { pendingRun: lost.runId, recovery: null };
  if (lost.state !== 'not completed' || lost.exitCode != null) return blocked;
  const i = history.indexOf(lost), older = history[i+1], newer = history[i-1], moved = history[i-2];
  const publisher = (/** @type {any} */ r) => r?.capabilityId === 'publish-host-capabilities' &&
    r.namespaceId === 'sidefx:capabilities' && !!r.runId;
  const complete = (/** @type {any} */ r) => publisher(r) && r.state === 'completed' &&
    r.captureStatus === 'complete' && r.exitCode === 0 && Date.parse(r.endedAt) >= Date.parse(r.startedAt);
  if (!publisher(lost) || !complete(older) || !complete(newer) ||
      !(Date.parse(older.endedAt) < Date.parse(lost.startedAt) && Date.parse(lost.startedAt) < Date.parse(newer.startedAt)) ||
      (moved && (!complete(moved) || !(Date.parse(newer.endedAt) < Date.parse(moved.startedAt))))) return blocked;
  const path = (/** @type {any} */ r) => '/workspace/runs/' + encodeURIComponent(r.runId);
  async function output(/** @type {any} */ r) {
    const body = await read(path(r) + '/output');
    return body?.output ?? body;
  }
  try {
    // A move receipt may include every command's observed fixtures.
    const a = await output(older), b = await output(newer), c = moved ? await output(moved) : null;
    const sha = (/** @type {any} */ v) => /^sha256:[0-9a-f]{64}$/.test(v);
    const verified = (/** @type {any} */ receipt, /** @type {any} */ row) => receipt &&
      sha(receipt.candidateDigest) && Number.isSafeInteger(receipt.generation) && receipt.generation > 0 &&
      moveReceipt(row.runId,receipt) &&
      receipt.fixtures.length && receipt.fixtures.every((/** @type {any} */ f) => f?.passed === true);
    if (!verified(a,older) || b?.contractId !== 'host-catalog-receipt.v1' || b.runId !== newer.runId ||
        b.operation !== 'publish' || b.status !== 'PUBLISHED' || !b.operatorPrincipalId ||
        !Array.isArray(b.failures) || b.failures.length || b.previousCatalogDigest !== a.candidateDigest ||
        b.generation !== a.generation + 1 || !sha(b.candidateDigest) || b.candidateDigest === a.candidateDigest ||
        b.pointerGenerationBefore !== a.pointerGenerationAfter || b.pointerGenerationAfter !== a.pointerGenerationAfter ||
        !Array.isArray(b.writes) || b.writes.at(-1)?.digest !== b.candidateDigest ||
        !b.writes.every((/** @type {any} */ w) => w?.operation === 'write-document' && sha(w.digest) &&
          ['EXISTING','WRITTEN'].includes(w.status))) return blocked;
    if (moved) {
      // Once a full verification has moved that exact pointer, the older
      // registration is historical, including when reopening for rollback.
      if (!verified(c,moved) || c.operation !== 'activate' || c.candidateDigest !== b.candidateDigest ||
          c.generation !== b.generation || c.previousCatalogDigest !== a.candidateDigest ||
          c.pointerGenerationBefore !== b.pointerGenerationAfter ||
          (i === 2 && (active.catalogDigest !== c.candidateDigest || active.manifest.generation !== c.generation))) return blocked;
    } else if (active.catalogDigest !== a.candidateDigest || active.manifest.generation !== a.generation) return blocked;
    const [registration, trace] = await Promise.all([read(path(lost)),read(path(lost) + '/events?after=0')]);
    if (registration?.runId !== lost.runId || Object.keys(registration).length !== 1 ||
        trace?.runId !== lost.runId || !Array.isArray(trace.events) || trace.events.length ||
        trace.hasMore !== false || trace.nextCursor !== 0 || trace.latestCursor !== 0) return blocked;
    return { pendingRun:moved ? null : lost.runId, recovery:{ run:lost.runId, publication:b.runId,
      candidate:b.candidateDigest, parent:a.candidateDigest, pointer:b.pointerGenerationAfter, move:c?.runId ?? null } };
  } catch { return blocked; }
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
  return { ...catalogue, generations, unread, activation: activationEvidence(source, receipts), commands: commands.map((/** @type {any} */ c) => ({ ...c, governed: catalogue.governed?.capabilities.includes(c.id) ?? null })) };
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
    if (adding || edits.some((/** @type {any} */ e) => ['route', 'callers'].includes(e.field))) {
      const op = operationOf(cmd, operations[index], adding ? circuit.authored.routeInput : undefined);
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
const different = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) !== JSON.stringify(b);

/** A registration without output cannot advertise the wire contract. Use the
 * immediately preceding verified move only for choosing the publication format.
 * The unfinished run still blocks pointer movement until independently proved.
 * @param {any[]} receipts @param {string|null} pending @param {any} active */
export function publicationBasis(receipts, pending, active) {
  const [head, prior] = receipts;
  if (!pending || head?.runId !== pending || !prior ||
      (head.output != null && (head.output.runId !== pending || Object.keys(head.output).length !== 1))) return head;
  const r = prior.output;
  return confirmedMove({ operation:r?.operation, candidateDigest:active?.catalogDigest },prior.runId,r,active) &&
    r.fixtures.length && r.fixtures.every((/** @type {any} */ f) => f?.passed === true) ? prior : head;
}

/** The full projection stays local for independent receipt verification. Only a
 * successful publisher receipt for this basis can opt the page into the new wire form.
 * @param {any} full @param {any} active @param {any[]} changes @param {any} latest */
export function publicationRequest(full, active, changes, latest) {
  const r = latest?.output;
  if (full.operation !== 'publish' || !active || active.catalogDigest !== full.previousCatalogDigest)
    throw Error('HOST_CATALOG_CHANGED');
  if (r?.contractId !== 'host-catalog-receipt.v1' || !r.runId || r.runId !== latest.runId ||
      !Array.isArray(r.failures) || r.failures.length || !Array.isArray(r.publicationContracts) ||
      !r.publicationContracts.includes(CHANGE)) return full;
  const moved = ['activate', 'rollback'].includes(r.operation) && r.status === 'ACTIVATED';
  const read = r.operation === 'read' && r.status === 'READ';
  const published = r.operation === 'publish' && r.status === 'PUBLISHED';
  if (!(moved || read || published) || (moved ? r.candidateDigest : r.previousCatalogDigest) !== active.catalogDigest) return full;

  const ids = new Set(changes.map(c => c.cap));
  if (ids.size !== 1) return full;
  const [id] = ids;
  const prior = active.originals.get(id);
  const next = full.capabilities.find((/** @type {any} */ c) => c.document.capabilityId === id);
  if (!next) return full; // Explicit retirement uses the complete replacement contract.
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

/** @param {any} request */
function changeDescriptor(request) {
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

/** Match the submitted commands, routes, document writes and pointer.
 * @param {any} receipt @param {any} payload @param {string} runId @param {any} [wire]
 */
export function published(receipt, payload, runId, wire = payload) {
  if (!Array.isArray(receipt?.writes) || !Array.isArray(payload?.capabilities)) return false;
  const incremental = wire?.contractId === CHANGE;
  if (incremental ? wire.previousCatalogDigest !== payload.previousCatalogDigest ||
      !sameValue(receipt.change, changeDescriptor(wire)) : receipt.change != null) return false;
  const digest = (/** @type {any} */ value) => 'sha256:' + sha256(storedText(value));
  const capabilities = payload.capabilities.map((/** @type {any} */ item) => ({
    capabilityId: item.document.capabilityId, namespaceId: item.document.namespaceId, documentDigest: digest(item.document), fixtures: item.fixtures,
  }));
  const expected = digest({ contractId: 'host-catalog.v1', generation: receipt.generation, previousCatalogDigest: payload.previousCatalogDigest, capabilities, operations: payload.operations });
  const writes = incremental ? (wire.document ? [digest(wire.document), expected] : [expected])
    : [...capabilities.map((/** @type {any} */ e) => e.documentDigest), expected];
  return receipt.candidateDigest === expected && receipt.writes.length === writes.length
    && receipt.writes.every((/** @type {any} */ w, /** @type {number} */ i) => w?.operation === 'write-document' && ['WRITTEN', 'EXISTING'].includes(w.status) && w.digest === writes[i])
    && Number.isSafeInteger(receipt.pointerGenerationBefore) && receipt.pointerGenerationBefore === receipt.pointerGenerationAfter && receipt?.contractId === 'host-catalog-receipt.v1' && receipt.operation === 'publish' && receipt.status === 'PUBLISHED'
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
  if (operation !== 'publish' || receipt.status !== 'PUBLISHED') return;
  const answer = await read(ACTIVE);
  if (answer?.catalogDigest !== candidateDigest) return;
  const active = activeRead(answer, new Date().toISOString());
  if (active.manifest.generation !== receipt.generation || active.manifest.previousCatalogDigest !== previousCatalogDigest) return;
  const input = { operation, previousCatalogDigest, capabilities: [...active.originals.values()], operations: active.manifest.operations };
  const wire = receipt.change == null ? input : recoveredChange(active, receipt.change);
  if (wire && published(receipt, input, runId, wire)) return wire;
}
