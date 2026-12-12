// @ts-check
/**
 * A capability's scenarios (shared decision 9), from the reads Maintenance makes of its circuit and nothing else.
 * The scenario read lists every scenario the capability's current version holds and every scenario one of their steps runs (`scenarios`,
 * `owned` false for one another capability declares), each with its definition digest, and names the scenario each step runs
 * (`operationBindings[].targetScenarioId`). The details read gives each scenario the capability declares: its contracts, event, execution
 * authority, operations by kind (`execution_operations`, with `target_scenario_id`), outcomes, and the capability's transitions
 * (`capability_routing`).
 *
 * The operations read (GET /workspace/circuits/{id}/operations, the API catalogue's read-capability-operations), where it answered, gives each
 * scenario's operations exactly as its execution authority declares them: a for-each's collection, element paths, body, provider and bound,
 * the scenario each call runs (`scenarioId`), and the outcome variants a call declares with their classifications.
 *
 * Nothing a read does not carry is made up:
 *   - a for-each's collection, element, body and bound are only in its execution authority: null until the operations read answers;
 *   - a call whose target neither the details read, the scenario read nor the operations read gives runs a scenario not read (null);
 *   - an outcome's classification is published for the root scenario's variants, and for a scenario a call names with its variants;
 *   - a scenario another capability declares is that capability's to read: it is listed (listed false) but not in this graph;
 *   - no read serves a scenario's SEJ, so the graph carries none, and the engine's whole graph (sej/js/model.js scenarioOf `whole`) stays
 *     closed. What can't be read is drawn as its absence.
 *
 *   graphOfReads({ deck, details, catalogue, operations }) → the graph (sej/contracts/graph.schema.json, in memory: no $schema), or null
 *                                                where the details read did not answer; operations: the operations read's answer, or null
 *   scenariosOf({ deck, details, event, passed }) → what the capability lists, as the engine's scenarioOf reads it
 *                                                (D['capability-scenarios'].capabilities[id]): the scenario the circuit draws (by its event),
 *                                                every scenario, whether its whole graph opens, and the scenarios the kept run passed through
 */

const rowsOf = (/** @type {any} */ details, /** @type {string} */ set) => (details?.sets?.[set] ?? []).filter((/** @type {any} */ r) => r.row_state == null || r.row_state === 'ROW');
const sha = (/** @type {any} */ x) => (typeof x === 'string' && /^(sha256:)?[0-9a-f]{64}$/i.test(x) ? `sha256:${x.replace(/^sha256:/, '').toLowerCase()}` : null);
const listOf = (/** @type {any} */ s) => String(s ?? '').split(',').map((x) => x.trim()).filter(Boolean);
/** An operation's name within its capability: its ID past the capability's. @param {string} op @param {string} cap */
const localOf = (op, cap) => (String(op).startsWith(`${cap}.`) ? String(op).slice(cap.length + 1) : String(op));
const KINDS = new Set(['invoke-port', 'invoke-scenario', 'for-each', 'project-state']);
const DECLARED_FIRST = new Set(['for-each', 'project-state']);

/** A for-each as its execution authority declares it, or its members null where no read gave them. @param {any} a */
const forEachOf = (a) => {
  if (!a) return { collection: null, element: {}, body: null, provider: null, bound: null };
  const element = Object.fromEntries(/** @type {[string, string][]} */ ([['capability', 'capabilityIdPath'], ['namespace', 'namespacePath'], ['scenario', 'scenarioPath'], ['request', 'requestPath'], ['result', 'resultPath'], ['item', 'itemPath']])
    .filter(([, k]) => typeof a[k] === 'string').map(([n, k]) => [n, a[k]]));
  return { collection: a.collectionValuePath ?? a.collectionPath ?? null, element, body: a.bodyCapabilityId ?? a.bodyScenarioId ?? null, provider: a.providerId ?? null,
    bound: Number.isInteger(a.maximumIterations) ? a.maximumIterations : null, ...(typeof a.lineageMode === 'string' ? { lineage: a.lineageMode } : {}) };
};

/** @param {{ deck: any, details: any, catalogue?: any[] | null, operations?: any }} r */
export function graphOfReads({ deck, details, catalogue = null, operations = null }) {
  if (!details?.sets) return null;
  const cap = details.capabilityId ?? deck?.capabilityId;
  const scenarios = rowsOf(details, 'scenarios');
  if (!cap || !scenarios.length) return null;
  const listed = new Map((deck?.scenarios ?? []).map((/** @type {any} */ s) => [s.id, s]));
  const bound = new Map((deck?.operationBindings ?? []).filter((/** @type {any} */ b) => b.targetScenarioId).map((/** @type {any} */ b) => [b.nodeId, b.targetScenarioId]));
  const of = (/** @type {string} */ set, /** @type {string} */ id) => rowsOf(details, set).filter((/** @type {any} */ r) => r.scenario_id === id);
  // The root scenario's variants carry their classification (capability_intent, scope ROOT_SCENARIO); no read publishes the others'.
  const classified = new Map(rowsOf(details, 'capability_intent').filter((/** @type {any} */ r) => r.scope === 'ROOT_SCENARIO' && r.field === 'variant').map((/** @type {any} */ r) => [r.value, r.classification ?? null]));
  const root = scenarios.find((/** @type {any} */ s) => s.is_root)?.scenario_id ?? deck?.rootScenarioId ?? cap;
  const entry = (Array.isArray(catalogue) ? catalogue : []).find((/** @type {any} */ c) => (c.capabilityId ?? c.id) === cap);
  const order = [...scenarios].sort((a, b) => Number(b.scenario_id === root) - Number(a.scenario_id === root));
  // The operations read: each operation as its authority declares it, by its ID; each scenario a call names, with the variants it declares.
  const declared = new Map((operations?.scenarios ?? []).flatMap((/** @type {any} */ s) => (s.authority?.operations ?? []).map((/** @type {any} */ a) => [a.operationId, a])));
  for (const a of declared.values()) for (const v of a.kind === 'invoke-scenario' && a.scenarioId ? a.outcomeVariants ?? [] : []) if (v?.variantId && v.classification) classified.set(`${a.scenarioId}|${v.variantId}`, v.classification);
  return {
    capability: { id: cap, digest: sha(entry?.definitionDigest) ?? sha(details.readingDefinitionSha256) },
    read: { at: details.readAt, model: Number(details.estateModelPk), version: Number(details.capabilityVersionPk) },
    root,
    scenarios: order.map((/** @type {any} */ s) => {
      const id = s.scenario_id, ev = of('scenario_events', id)[0], cover = of('execution_graph_coverage', id).find((/** @type {any} */ c) => c.authority_digest);
      return {
        id, listed: true, declaredBy: cap, digest: sha(listed.get(id)?.definitionDigest),
        input: listOf(s.input_contract_ids)[0] ?? null, ends: listOf(s.outcome_ids)[0] ?? null, outcome: listOf(s.outcome_contract_ids)[0] ?? null,
        terminal: of('scenario_outputs', id).some((/** @type {any} */ o) => o.terminal === true),
        says: /** @type {[string, any][]} */ ([['Given', s.given], ['When', s.when], ['Then', s.then]]).filter(([, t]) => t).map(([k, t]) => `${k} ${t}`),
        authority: { id: ev?.execution_authority_id ?? null, digest: sha(cover?.authority_digest) },
        operations: of('execution_operations', id).filter((/** @type {any} */ o) => KINDS.has(o.operation_kind)).sort((a, b) => a.ordinal - b.ordinal).map((/** @type {any} */ o) => {
          // The scenario read names a step by its authority and its place from one (operation:<authority>:<n>).
          const a = declared.get(o.operation_id) ?? null;
          const target = o.target_scenario_id ?? bound.get(`operation:${ev?.execution_authority_id}:${Number(o.ordinal) + 1}`) ?? a?.scenarioId ?? a?.targetScenarioId ?? null;
          return {
            id: localOf(o.operation_id, cap), operationId: o.operation_id, kind: o.operation_kind, port: o.port_id ?? null,
            read: DECLARED_FIRST.has(o.operation_kind) ? 'declared-first' : 'scenario-read',
            // A call whose target no read gave runs a scenario not read: null, drawn as its absence.
            ...(o.operation_kind === 'invoke-scenario' ? { targetScenarioId: target } : {}),
            // Only its execution authority declares a for-each's collection, element, body and bound: the operations read gives them.
            ...(o.operation_kind === 'for-each' ? { forEach: forEachOf(a) } : {}),
          };
        }),
        outcomes: listOf(s.variants).map((v) => ({ id: v, classification: (id === root ? classified.get(v) : null) ?? classified.get(`${id}|${v}`) ?? null })),
      };
    }),
    transitions: [...new Map(rowsOf(details, 'capability_routing').filter((/** @type {any} */ r) => r.row_kind === 'ROUTING' && r.value).map((/** @type {any} */ r) => {
      const t = JSON.parse(r.value);
      return [t.transitionId, { id: t.transitionId, from: t.fromScenario, variant: t.variant, to: t.toScenario, kind: t.topologyKind, ...(t.groupId ? { group: t.groupId } : {}) }];
    })).values()],
  };
}

/**
 * @param {{ deck: any, details?: any, event?: string | null, passed?: string[] }} r
 *   deck: the scenario read the circuit was read from; event: the event the drawn circuit holds; passed: the scenarios the kept run executed
 */
export function scenariosOf({ deck, details = null, event = null, passed = [] }) {
  const root = deck?.rootScenarioId ?? null;
  const all = (deck?.scenarios ?? []).map((/** @type {any} */ s) => ({ id: s.id, listed: s.owned !== false }))
    .sort((/** @type {any} */ a, /** @type {any} */ b) => Number(b.id === root) - Number(a.id === root) || Number(b.listed) - Number(a.listed));
  const drawn = rowsOf(details, 'scenario_events').find((/** @type {any} */ e) => event && e.event_id === event)?.scenario_id ?? deck?.scenarioId ?? root;
  // `whole` is the engine's: a graph laid out from each scenario's SEJ, which no read serves.
  return { draws: drawn, whole: false, scenarios: all.length ? all : [{ id: drawn, listed: true }], passed: passed.filter((id) => all.some((/** @type {any} */ s) => s.id === id)) };
}
