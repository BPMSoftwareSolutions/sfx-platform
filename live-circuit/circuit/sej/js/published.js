// @ts-check
/**
 * A published circuit as a fixture runs it. A circuit being written names its steps, and each step reads the others by name. A published one
 * passes one value along, as the SDA kernel does (scenario-driven-architecture languages/typescript/runtimes/node: the transformation and
 * effects ports of node-mechanic-registry-loader.mjs, the named call of request-named-capability-invocation-provider.mjs, the for-each of
 * semantic-execution-graph/scheduler.js):
 *
 *   a transformation   its expression reads the value (input) and what the run was given (root), and its answer replaces the value;
 *   a named call       sends what is at its requestPath, else the whole value, and answers an envelope: the capability named, that it ended,
 *                      and what the capability answered at its resultPath. Nothing else of the value stands after it;
 *   a bound call       sends what is at its requestPath and puts the answer at its resultPath; with neither, the answer replaces the value;
 *   a for-each         makes its call once for each item of the list it names, and the list of those answers replaces the value.
 *
 * Only what a call answers is the fixture's. What the last step leaves is the circuit's answer, or what the scenario it goes on to starts from.
 * Which of its declared ends it reached is read off that answer as the kernel reads it (semantic-execution-graph/scheduler.js inferVariant):
 * its outcomeVariant, variant, route, disposition, status or kind, the first that is text; its only end where it declares one.
 *
 *   publishedSource({ id, given, operations, outcomes })   a circuit's declaration → a source a fixture runs by this law (carries: true)
 *     operations  in order: { name, kind, platform, configuration, calls?, runs? }
 *   publishedSourceOf(doc, configurationOf)   the same from a circuit document whose steps keep their binding
 *   publishedWorldOf(graph)                   every scenario of a capability's whole declaration, each with the one it goes on to
 *   wholeGraph(graph)                         a stored declaration read on its own: each rule beside the port that names it, each step named
 *   declaredWith(graph)                       what it says beyond the scenario a board draws, for that board
 *   stepsOf(source, world)                    every step that can run, by the name an answer is given under
 *   endReached(value, ends)                        the end a circuit reached, by its answer
 *   callsOf(step, value) and passedOf(step, value, answer)   what a call sends, and the value after it
 */
import { bindPath, valueAt } from './sej.js';

const object = (/** @type {any} */ v) => !!v && typeof v === 'object' && !Array.isArray(v);
/** A path as a binding writes one: dotted, or a pointer. @param {any} v @param {string} path */
const at = (v, path) => valueAt(v, path.replace(/^\//, '').replace(/\//g, '.'));
/** The destination selected by the declaration, from the computed value.
 * @param {any} step @param {any} value */
export function targetOf(step, value) {
  const b = step.bound;
  return { capability: b.names ? at(value, b.names) : step.calls ?? (b.each ? step.provider : undefined),
    namespace: b.space ? at(value, b.space) : undefined, scenario: b.scenario ? at(value, b.scenario) : undefined };
}
const text = (/** @type {any} */ v) => (typeof v === 'string' && v ? v : null);
/** What a binding says of where its value goes, and of who resolves it: the rest of it says what the call does. */
const PATHS = new Set(['capabilityIdPath', 'namespacePath', 'scenarioPath', 'requestPath', 'resultPath', 'resultMode', 'collectionValuePath', 'maximumIterations', 'invocationCondition', 'lineageMode', 'authoritySource',
  'providerId', 'dependency', 'kind', 'operationId', 'portId', 'bodyCapabilityId', 'collectionContractId', 'elementContractId', 'commandTimeout', 'resultColumn']);

/** @param {{ id: string, given?: any[], operations: any[], outcomes: any[] }} c */
export function publishedSource({ id, given = [], operations, outcomes }) {
  const unread = /** @type {string[]} */ ([]);
  const steps = operations.map((op) => {
    const conf = op.configuration ?? {}, each = op.kind === 'for-each';
    if (op.runs) return { name: op.name, runs: op.runs };
    if (conf.expression) return { name: op.name, expression: conf.expression };
    // A step whose rule is kept elsewhere and wasn't read: no fixture may answer for it.
    if (!op.platform || conf.transformationAuthorityRef) { unread.push(op.name); return { name: op.name, unread: true }; }
    const { capabilityIdPath, namespacePath, scenarioPath, requestPath, resultPath, resultMode, invocationCondition: when } = conf;
    const about = Object.fromEntries(Object.entries(conf).filter(([k, v]) => !PATHS.has(k) && ['string', 'number', 'boolean'].includes(typeof v)));
    return { name: op.name, provider: op.platform, ...(op.calls ? { calls: op.calls } : {}), bound: {
      ...(text(capabilityIdPath) ? { names: capabilityIdPath, ...(text(namespacePath) ? { space: namespacePath } : {}), ...(text(scenarioPath) ? { scenario: scenarioPath } : {}) } : {}), ...(text(requestPath) ? { request: requestPath } : {}),
      ...(text(resultPath) && resultMode !== 'replace-carrier' ? { result: resultPath } : {}),
      ...(when ? { when: { path: when.path, equals: when.equals } } : {}),
      ...(each ? { each: conf.collectionValuePath, limit: conf.maximumIterations } : {}),
    }, ...(Object.keys(about).length ? { about } : {}) };
  });
  return { id, carries: true, given, steps, outcomes, ...(unread.length ? { unread } : {}) };
}

/** @param {any} doc @param {(op: any) => any} configurationOf */
export function publishedSourceOf(doc, configurationOf) {
  const operations = (doc.operations ?? []).filter((/** @type {any} */ o) => o.state !== 'removed').map((/** @type {any} */ o) => {
    const conf = configurationOf(o);
    return { name: o.name, kind: conf?.kind ?? o.kind, platform: doc.slots?.find((/** @type {any} */ s) => s.id === o.slot)?.platform ?? o.provider ?? conf?.bodyCapabilityId ?? null, calls: o.calls ?? undefined, configuration: conf };
  });
  const ends = doc.then?.variants ?? [];
  // A single end is reached by finishing. Which of several is, the steps alone don't say.
  return publishedSource({ id: doc.id, operations, outcomes: ends.map((/** @type {any} */ v) => ({ ...v, when: ends.length === 1 ? { op: 'literal', value: true } : null })) });
}

/** What a whole declaration says beyond the scenario a board draws: itself, and the contracts it takes and returns. @param {any} graph */
export function declaredWith(graph) {
  const root = graph.scenarios.find((/** @type {any} */ s) => s.scenarioId === graph.rootScenarioId), contracts = graph.contractAuthorities?.contracts ?? {};
  return { graph, inputSchema: contracts[root?.input.contract.contractId]?.schema, outputSchema: contracts[root?.outcome.contract.contractId]?.schema };
}

/**
 * A stored declaration read on its own, with no other read beside it: a port that names one of the declaration's own transformations gets
 * its expression, a step the declaration doesn't name takes the name of what it calls, and outcomes it doesn't declare are none. Nothing
 * else changes, and the graph given is left as it is. @param {any} graph
 */
export function wholeGraph(graph) {
  const rules = new Map((graph.semanticTransformations ?? []).map((/** @type {any} */ t) => [t.id, t.expression]));
  const portBindings = graph.interfaceAuthority.portBindings.map((/** @type {any} */ b) => {
    const c = b.configuration, expression = c && !c.expression ? rules.get(c.transformationId) : null;
    return expression ? { ...b, configuration: { ...c, expression } } : b;
  });
  const executionAuthorities = graph.executionAuthorities.map((/** @type {any} */ a) => {
    const names = new Set(a.operations.map((/** @type {any} */ op) => op.operationId).filter(Boolean));
    return { ...a, operations: a.operations.map((/** @type {any} */ op) => {
      if (op.operationId) return op;
      const name = a.owningScenarioId + '.' + (op.scenarioId ?? op.portId ?? op.bodyCapabilityId);
      let operationId = name;
      for (let n = 2; names.has(operationId); n++) operationId = name + '-' + n;
      names.add(operationId);
      return { ...op, operationId };
    }) };
  });
  return { ...graph, scenarioOutcomes: graph.scenarioOutcomes ?? [], executionAuthorities, interfaceAuthority: { ...graph.interfaceAuthority, portBindings } };
}

/** @param {any} graph a declaration's graphSource @returns {Record<string, any>} */
export function publishedWorldOf(graph) {
  const ports = new Map(graph.interfaceAuthority.portBindings.map((/** @type {any} */ b) => [b.portId, b]));
  const ends = (/** @type {string} */ id) => graph.scenarioOutcomes.find((/** @type {any} */ s) => s.scenarioId === id)?.variants ?? [];
  const world = Object.fromEntries(graph.scenarios.map((/** @type {any} */ s) => {
    const operations = (graph.executionAuthorities.find((/** @type {any} */ a) => a.id === s.event.executionAuthorityId)?.operations ?? []).map((/** @type {any} */ op) => {
      const port = ports.get(op.portId), each = op.kind === 'for-each';
      return { name: op.operationId.replace(s.scenarioId + '.', ''), kind: op.kind, platform: each ? op.bodyCapabilityId : port?.platformCapabilityId ?? null, configuration: each ? op : port?.configuration, ...(op.kind === 'invoke-scenario' ? { runs: op.scenarioId } : {}) };
    });
    const variants = ends(s.scenarioId);
    return [s.scenarioId, publishedSource({ id: s.scenarioId, operations, outcomes: variants.map((/** @type {any} */ v) => ({ id: v.variantId, classification: v.classification, when: variants.length === 1 ? { op: 'literal', value: true } : null })) })];
  }));
  for (const t of graph.transitions ?? []) {
    const from = world[t.from.scenarioId];
    if (from && world[t.to.scenarioId]) (from.goesOn ??= []).push({ outcome: t.selectsVariant ?? null, scenario: t.to.scenarioId });
  }
  return world;
}

/**
 * Every step that can run, by the name an answer is given under: a scenario a step runs, or the circuit goes on to, has its steps under its
 * own name. @param {any} source @param {Record<string, any>} world @param {string} [under] @param {string[]} [entered] @returns {{ name: string, step: any }[]}
 */
export function stepsOf(source, world, under = '', entered = [source.id]) {
  const inside = (/** @type {string} */ name, /** @type {string} */ id) => (world[id] && !entered.includes(id) ? stepsOf(world[id], world, under + name + '/', [...entered, id]) : []);
  return [...source.steps.flatMap((/** @type {any} */ step) => [{ name: under + step.name, step }, ...(step.runs ? inside(step.name, step.runs) : [])]),
    ...(source.goesOn ?? []).flatMap((/** @type {any} */ t) => inside(t.scenario, t.scenario))];
}

/** @param {any} value @param {{ id: string }[]} ends @returns {string | null} */
export function endReached(value, ends) {
  const ids = ends.map((e) => e.id);
  if (typeof value === 'boolean') return pick(value ? 'TRUE' : 'FALSE', ids);
  if (typeof value === 'string' && ids.includes(value)) return value;
  if (object(value)) for (const key of ['outcomeVariant', 'variant', 'route', 'disposition', 'status', 'kind']) {
    if (typeof value[key] !== 'string') continue;
    // A completed transport may carry a separate declared business status.
    // Never skip an explicit outcome, a refusal or a declared disposition.
    if (key === 'disposition' && value[key] === 'completed' && !ids.includes(value[key]) && typeof value.status === 'string')
      return pick(value.status, ids);
    return pick(value[key], ids);
  }
  return ids.length === 1 ? ids[0] : pick('SUCCESS', ids);
}
/** A variant the kernel names, where the circuit declares it. @param {string} id @param {string[]} ids */
const pick = (id, ids) => (ids.includes(id) ? id : null);

/** What a value is, in a person's words. @param {any} v */
const kindOf = (v) => (v == null ? 'missing' : Array.isArray(v) ? 'a list' : object(v) ? `an object (${Object.keys(v).slice(0, 4).join(', ')})` : typeof v === 'string' ? 'empty text' : `a ${typeof v}`);

/** What a call sends of the value: one request, one for each item, or why it can't be made. @param {any} step @param {any} value */
export function callsOf({ bound: b }, value) {
  if (b.when && at(value, b.when.path) !== b.when.equals) return { passes: true };
  const one = (/** @type {any} */ v) => {
    // What it found, said plainly: the capability is named by its id, as text.
    if (b.names && !text(at(v, b.names))) return { refused: `REQUEST_NAMED_INVOCATION_CAPABILITY_ID_MISSING: value.${b.names} is ${kindOf(at(v, b.names))}, but must be the id of the capability it calls, as text` };
    const request = b.request ? at(v, b.request) : v;
    if (request == null && b.request && !b.names) return b.result ? { refused: `DIRECT_PROVIDER_REQUEST_PATH_MISSING: value.${b.request} is empty` } : { request: v };
    return { request: request ?? v };
  };
  if (!b.each) return { calls: [one(value)] };
  const items = at(value, b.each);
  if (!Array.isArray(items)) return { refused: `FOR_EACH_COLLECTION_REJECTED: value.${String(b.each).replace(/^\//, '')} is not a list` };
  if (items.length > b.limit) return { limit: items.length + ' > ' + b.limit };
  return { calls: items.map((/** @type {any} */ item) => ({ item, ...one(item) })) };
}

/** The value after a call is answered. @param {any} step @param {any} value @param {any} answer for a for-each, one for each item */
export function passedOf({ bound: b }, value, answer) {
  const one = (/** @type {any} */ v, /** @type {any} */ a) => {
    if (b.names) return bindPath({ ...bindPath({}, b.names, at(v, b.names)), disposition: 'terminated' }, b.result ?? 'result', a);
    return b.result ? bindPath(object(v) ? v : {}, b.result, a) : a;
  };
  return b.each ? at(value, b.each).map((/** @type {any} */ item, /** @type {number} */ i) => one(item, answer[i])) : one(value, answer);
}
