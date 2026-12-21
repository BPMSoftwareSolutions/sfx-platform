// @ts-check
/**
 * One of the API catalogue's own circuits (publish-host-capabilities, verify-capability-evolution, run-host-catalog-fixture), as the
 * workbench draws and maintains a circuit (workbench/contracts/circuit.schema.json), from a run's events (GET /sfx/v1/runs/{runId}/events).
 * The estate's reads do not list these capabilities, so their declarations are not read; a completed run of each carries what it ran:
 *   - the graph the run captured for a capability (execution-graph-captured.v1), where it is captured whole: its scenario's request and
 *     outcome (each variant classified), its steps in the sequence its edges run them, and the platform each step's port runs on;
 *   - otherwise the run's testimony under the capability's root execution (cell-execution-testimony.v1): each step once, in the order the
 *     run testified it, the provider that served it, the first request it was given, and what the run returned (execution-outcome-returned.v1);
 *   - in both, the capabilities a step called: those a nested invocation names it as invoking (nested-capability-invocation.v1), and a
 *     contained capability the run crossed into (crossing-started) while that step ran, before it was testified. A step that called one
 *     calls it; a step that called several dispatches, each a provider of the circuit.
 * What no run carries (the words, the label, the callers, the event, the request's fields, the slots, each step's language, binding and
 * digest, the definition and the authority's version and digest, the variants a run did not return and their classifications, what kind of
 * port a testified step is) is null or empty, named in `unread` with its reason. Nothing is made up.
 *
 *   runCircuitOf(id, events, { runId, at, catalogue, emblems, checks, platforms }) → circuit, or null where the run carries none of it
 *     events     the run's events (the events read's `events`)
 *     runId      the run they are of
 *     at         when they were read (ISO 8601)
 *     catalogue  the capability IDs the estate lists, or null where it was not read
 *     emblems    the console's emblems, by subject ID (console/registry.json emblems)
 *     checks     the ontology review's checks (workbench data/review-checks.json): its domains and the names it reads as a fixture's
 *     platforms  the console's platforms, each with the platform IDs it binds (console/data/console.json platforms): a step's kind
 */
import { familyOf } from '../../workbench/js/circuit-of.js';

const TESTIMONY = 'cell-execution-testimony.v1';
const VALUE = 'semantic-value.v1';
const VARIANT = /^[A-Za-z][A-Za-z0-9_]*$/;
const UNPUBLISHED = 'unpublished';

/** A step's name within its capability: its cell's ID without the mechanic prefix and the capability's own. @param {string} cellId @param {string} cap */
const localName = (cellId, cap) => { const id = String(cellId).replace(/^cell:mechanic:/, ''); return id.startsWith(`${cap}.`) ? id.slice(cap.length + 1) : id; };
/** A step of the capability, not an expression inside one. @param {any} cellId */
const isStep = (cellId) => /^cell:mechanic:[^:]+$/.test(String(cellId ?? ''));
const str = (/** @type {any} */ v) => (typeof v === 'string' && v ? v : null);

/** The graph the run captured for the capability, where it captured it whole (a truncated capture keeps no cells). @param {string} id @param {any[]} events */
function graphOf(id, events, root = '') {
  const g = events.find((e) => e?.kind === 'execution-graph-captured.v1' && e.payload?.graphId === `graph:${id}` && (!root || e.payload.rootExecutionId === root) && Array.isArray(e.payload.cells))?.payload;
  const scenario = g?.cells.find((/** @type {any} */ c) => c?.altitude === 'scenario' && !c.parentCellId);
  return g && scenario ? { g, scenario } : null;
}

/** The capabilities each step called: by its cell, those nested invocations name it as invoking. @param {any[]} events @param {string} root */
function invokedOf(events, root) {
  /** @type {Map<string, string[]>} */
  const by = new Map();
  for (const e of events) {
    const p = e?.kind === 'nested-capability-invocation.v1' ? e.payload : null;
    if (!p || p.parentRootExecutionId !== root || !str(p.invokingCellId) || !str(p.capabilityId)) continue;
    by.set(p.invokingCellId, [...new Set([...(by.get(p.invokingCellId) ?? []), p.capabilityId])]);
  }
  return by;
}

/** A step's call: the one capability it called, or a dispatch where it called several. @param {string[]} callees */
const callOf = (callees) => ({ calls: callees.length === 1 ? callees[0] : null, dispatch: callees.length > 1 });

/** @param {string} id @param {any[]} events @param {{ runId?: string, at?: string, catalogue?: string[] | null, emblems?: Record<string, string>, checks?: any, platforms?: Record<string, any> }} [options] */
export function runCircuitOf(id, events, options = {}) {
  return runCircuitSource(id, events, options)?.circuit ?? null;
}

/**
 * A capability the estate's reads do not list, drawn wherever a run that reached it is drawn (Maintenance, the run drawn in place, Run
 * analysis): the circuit of the first of its executions in that run, each named by its root execution, whose events carry it; null where
 * none does. The estate's own circuits are never drawn this way: only a read the estate answered 404 falls back to it.
 * @param {string} id @param {any[]} events the run's events, its admission included @param {string[]} roots
 * @param {{ runId?: string, at?: string, catalogue?: string[] | null, emblems?: Record<string, string>, checks?: any, platforms?: Record<string, any> }} [options]
 */
export function carriedCircuitOf(id, events, roots, options = {}) {
  for (const root of roots ?? []) {
    const c = root ? runCircuitSource(id, events, { ...options, rootExecutionId: root })?.circuit : null;
    if (c) return c;
  }
  return null;
}

/** Keep the cell identities beside the circuit so Explorer can join the exact invocation and its testimony.
 * @param {string} id @param {any[]} events @param {{ runId?: string, rootExecutionId?: string, at?: string, catalogue?: string[] | null, emblems?: Record<string, string>, checks?: any, platforms?: Record<string, any> }} [options] */
export function runCircuitSource(id, events, { runId = '', rootExecutionId = '', at = new Date().toISOString(), catalogue = null, emblems = {}, checks = null, platforms = {} } = {}) {
  const ev = (Array.isArray(events) ? events : []).filter((e) => e && typeof e === 'object');
  /** @type {Record<string, string>} */
  const unread = {};
  const not = (/** @type {string} */ at_, /** @type {string} */ why = UNPUBLISHED) => { unread[at_] = why; return null; };
  const kindOf = (/** @type {string | null} */ platform) => Object.entries(platforms).find(([, p]) => p?.binds?.includes(platform))?.[0] ?? 'other';

  const captured = graphOf(id, ev, rootExecutionId);
  const root = rootExecutionId || str(captured?.g.rootExecutionId) || `execution:graph:${id}`;
  const testimony = ev.filter((e) => e.payload?.testimonyType === TESTIMONY && e.payload.rootExecutionId === root && e.payload.cellAltitude === 'mechanic' && isStep(e.payload.cellId));
  if (!captured && !testimony.length) return null;

  // The namespace the capability ran in: as a nested invocation names it, else the run's own (a capability the run crossed into, contained,
  // runs in the host the run runs in).
  const admitted = ev.find((e) => e.kind === 'run.admitted')?.payload?.capability;
  const namespace = str(ev.find((e) => e.kind === 'nested-capability-invocation.v1' && e.payload?.capabilityId === id && (!rootExecutionId || e.payload.rootExecutionId === root))?.payload?.namespaceId) ?? str(admitted?.namespace);
  if (!namespace) return null;

  const invoked = invokedOf(ev, root);
  /** The contained capabilities the run crossed into while each step ran: by its cell, the step testified next after the crossing began. */
  /** @type {Map<string, string[]>} */
  const crossed = new Map();
  for (const e of ev.filter((x) => x.kind === 'crossing-started' && str(x.payload?.subject))) {
    const next = testimony.find((t) => t.cursor > e.cursor)?.payload.cellId;
    if (next) crossed.set(next, [...new Set([...(crossed.get(next) ?? []), e.payload.subject])]);
  }
  const calleesOf = (/** @type {string} */ cellId) => [...new Set([...(invoked.get(cellId) ?? []), ...(crossed.get(cellId) ?? [])])];
  const testifiedBy = (/** @type {string} */ cellId) => str(testimony.find((t) => t.payload.cellId === cellId)?.payload.providerProfileId);

  /** @type {any[]} */
  const operations = [];
  /** @type {string[]} */
  const cellIds = [];
  let given = null, then = null, authority = null;
  /** @type {{ id: string, classification: string | null }[]} */
  let variants = [];
  if (captured) {
    // The graph whole: its steps in the sequence its edges run them, each the kind of port its platform is.
    const { g, scenario } = captured;
    const steps = g.cells.filter((/** @type {any} */ c) => c?.altitude === 'mechanic' && c.parentCellId === scenario.cellId && isStep(c.cellId));
    const seq = (g.edges ?? []).filter((/** @type {any} */ e) => e?.kind === 'sequence');
    const after = (/** @type {any} */ c) => steps.find((/** @type {any} */ x) => seq.some((/** @type {any} */ e) => e.from?.cellId === c.cellId && e.to?.cellId === x.cellId));
    const order = [];
    for (let c = steps.find((/** @type {any} */ x) => !seq.some((/** @type {any} */ e) => e.to?.cellId === x.cellId)); c && !order.includes(c); c = after(c)) order.push(c);
    for (const c of steps) if (!order.includes(c)) order.push(c);
    order.forEach((c, i) => {
      const callees = calleesOf(c.cellId), provider = callees.length ? null : testifiedBy(c.cellId);
      const platform = String(c.authorityId ?? '').replace(/^operation:/, '') || null;
      cellIds.push(c.cellId);
      operations.push({ name: localName(c.cellId, id), kind: callees.length ? 'invocation' : kindOf(platform), provider, ...callOf(callees), callees });
      if (!callees.length && !provider) { not(`/operations/${i}/provider`); not(`/operations/${i}/calls`); }
    });
    given = str(scenario.ports?.input?.contractId);
    then = str(scenario.ports?.outcome?.contractId);
    const cls = scenario.ports?.outcome?.variantClassifications ?? {};
    variants = (scenario.ports?.outcome?.variants ?? []).filter((/** @type {any} */ v) => VARIANT.test(String(v))).map((/** @type {string} */ v) => ({ id: v, classification: cls[v] === 'success' || cls[v] === 'failure' ? cls[v] : null }));
    if (variants.some((v) => v.classification === null)) not('/then/variants/classification');
    authority = str(scenario.authorityId);
  } else {
    // The testimony: each step once, in the order the run testified it; a step that called nothing is served by the provider that testified.
    for (const t of testimony) {
      const name = localName(t.payload.cellId, id);
      if (operations.some((o) => o.name === name)) continue;
      cellIds.push(t.payload.cellId);
      const callees = calleesOf(t.payload.cellId);
      operations.push({ name, kind: callees.length ? 'invocation' : 'other', provider: callees.length ? null : str(t.payload.providerProfileId), ...callOf(callees), callees });
      if (!callees.length) not(`/operations/${operations.length - 1}/kind`);
      if (!callees.length && !str(t.payload.providerProfileId)) { not(`/operations/${operations.length - 1}/provider`); not(`/operations/${operations.length - 1}/calls`); }
    }
    given = testimony.map((t) => str(t.payload.inputShape?.contractId)).find((c) => c && c !== VALUE) ?? null;
    const returned = ev.find((e) => e.kind === 'execution-outcome-returned.v1' && e.payload?.rootExecutionId === root)?.payload;
    then = str(returned?.outcomeContractId);
    variants = returned && VARIANT.test(String(returned.outcomeVariant)) ? [{ id: returned.outcomeVariant, classification: null }] : [];
    // One run returns one variant: the others, and how each is classified, no run carries.
    not('/then/variants');
    not('/then/variants/classification');
  }
  if (!given) not('/given/contract');
  if (!then) not('/then/contract');

  const emblem = (/** @type {string | null | undefined} */ k) => (k && emblems[k] ? { id: k, href: emblems[k] } : null);
  const fixture = checks?.fixtures ? new RegExp(checks.fixtures) : null;
  /** @type {any[]} */
  const providers = [];
  const provide = (/** @type {string} */ pid, /** @type {string} */ role) => { if (!providers.some((p) => p.id === pid)) providers.push({ id: pid, name: null, role, declared: true, fixture: !!fixture?.test(pid), via: null, emblem: emblem(pid) }); };
  for (const o of operations) { for (const c of o.callees) provide(c, 'capability'); if (o.provider) provide(o.provider, 'platform'); }

  const held = catalogue ? new Set(catalogue) : null;
  const family = familyOf(id);
  const product = namespace === 'sidefx:capabilities';
  const domains = (checks?.domains ?? []).map((/** @type {any} */ d) => ({ id: d.id, re: new RegExp(d.matches) }));
  const circuit = {
    $schema: 'contracts/circuit.schema.json',
    id,
    name: id,
    namespace,
    source: {
      file: `GET /sfx/v1/runs/${runId}/events`,
      read: at,
      model: not('/source/model'),
      definition: not('/source/definition'),
      authority: { id: authority ?? not('/source/authority/id'), version: not('/source/authority/version'), digest: not('/source/authority/digest') },
    },
    emblem: emblem(id),
    words: { actor: not('/words/actor'), intent: not('/words/intent'), outcome: not('/words/outcome'), promise: not('/words/promise'), columns: 'definition-only' },
    label: not('/label'),
    identity: { family, siblings: held ? [...held].filter((x) => x !== id && familyOf(x) === family).sort() : not('/identity/siblings', 'catalogue-unread'), callers: not('/identity/callers'), product, domain: null,
      proposed: product ? domains.find((/** @type {any} */ d) => d.re.test(id))?.id ?? null : null, disposition: null },
    experience: not('/experience'),
    given: { contract: given, fields: [] },
    event: { id: null, state: null },
    providers,
    slots: [],
    operations: operations.map(({ callees, ...o }) => ({ name: o.name, kind: o.kind, slot: null, provider: o.provider, calls: o.calls, dispatch: o.dispatch, language: null, binding: null, digest: null })),
    then: { contract: then, variants, named: [] },
    unread,
  };
  not('/given/fields', 'contract-unread');
  not('/event');
  not('/slots');
  for (const k of ['slot', 'language', 'binding', 'digest']) not(`/operations/${k}`);
  // Whether a step calls a capability it names or one its request names at run time, a run does not say: a step that called one calls it.
  if (operations.some((o) => o.calls)) not('/operations/dispatch');
  return { circuit, root, cellIds, testimony };
}
