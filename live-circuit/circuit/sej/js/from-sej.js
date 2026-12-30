// @ts-check
/**
 * The circuit a capability's SEJ creates. A capability is written as its expressions first: each step's request (an expression handed
 * to the provider the step calls), each value worked out (an expression with no provider), and what selects each outcome. Its circuit is
 * drawn from them, in that order, never the other way round (the owner, 2026-12-10: “the scenes must illustrate that SEJ creates the circuits (in that order). Not circuits create the SEJ”):
 *
 *   - a step for every named expression: an invocation when it names a provider, a transformation when it doesn't;
 *   - a wire for every answer an expression reads: `{"op":"path","path":"<step>.<member>"}` reads that step's answer, and a path to one of
 *     the given fields reads the boundary's input; `let` and `map` names are the expression's own and draw nothing;
 *   - an outcome for every selection, wired from each step its expression reads;
 *   - nothing else: a step, a wire or an outcome exists only because an expression says so.
 *
 * Pure: the same source gives the same circuit, so a scene can show the circuit growing as each expression is written, by calling it on
 * the source as it stands after each step.
 *
 *   circuitOfSej(source)   source: { id, given: [{ name }], steps: [{ name, provider?, expression }], outcomes: [{ id, when }] }
 *                          → { steps: [{ name, kind, provider, reads }], wires: [{ from, to }], outcomes: [{ id, reads }] }
 *   readsOf(x, own, names) every answer an expression reads (each path's longest prefix that is one of names, else its first segment), less the names it binds itself
 */

/** @param {any} x @param {Set<string>} [own] the names the expression binds (let, map, filter …), which read nothing outside it @returns {string[]} */
/**
 * The step (or input) a path starts at: the longest dotted prefix that is one of `names` (a step the estate names operation.7 is read whole),
 * else the path's first segment. @param {any} path @param {Set<string> | null} [names]
 */
export function stepOfPath(path, names = null) {
  const segs = String(path ?? '').split('.');
  if (names) for (let i = segs.length; i > 1; i--) { const n = segs.slice(0, i).join('.'); if (names.has(n)) return n; }
  return segs[0] ?? '';
}
export function readsOf(x, own = new Set(), names = null) {
  if (x === null || typeof x !== 'object') return [];
  if (Array.isArray(x)) return [...new Set(x.flatMap((y) => readsOf(y, own, names)))];
  if (x.op === 'path') {
    if (x.from && x.from !== 'input') return own.has(x.from) ? [] : [x.from];
    const first = stepOfPath(x.path, names);
    return first ? [first] : [];
  }
  const bound = new Set(own);
  if (x.op === 'let') for (const n of Object.keys(x.bindings ?? {})) bound.add(n);
  if (typeof x.as === 'string') {
    bound.add(x.as);
    bound.add(x.as + 'Index');
  }
  return [...new Set(Object.entries(x).flatMap(([k, v]) => (k === 'op' || k === 'as' ? [] : readsOf(v, bound, names))))];
}

/** @param {{ id?: string, given?: {name: string}[], steps?: {name: string, provider?: string|null, expression: any}[], outcomes?: {id: string, when: any}[] }} source */
export function circuitOfSej(source) {
  const given = new Set((source.given ?? []).map((f) => f.name)),
    names = new Set((source.steps ?? []).map((s) => s.name));
  const known = (/** @type {string[]} */ reads) => reads.filter((r) => names.has(r) || given.has(r));
  const all = new Set([...names, ...given]);
  const steps = (source.steps ?? []).map((s) => ({
    name: s.name,
    kind: s.provider ? 'invocation' : s.runs ? 'invoke-scenario' : s.statement ? 'statement' : 'transformation',
    provider: s.provider ?? null,
    ...(s.runs ? { runs: s.runs } : {}),
    reads: known([...readsOf(s.expression, undefined, all), ...readsOf(s.when ?? null, undefined, all)]),
  }));
  const wire = (/** @type {string} */ from, /** @type {string} */ to) => ({ from: given.has(from) ? 'given:' + from : 'operation:' + from, to });
  const wires = steps.flatMap((s) => s.reads.map((r) => wire(r, 'operation:' + s.name)));
  const outcomes = (source.outcomes ?? []).map((o) => ({ id: o.id, reads: known(readsOf(o.when, undefined, all)) }));
  for (const o of outcomes) for (const r of o.reads) wires.push(wire(r, 'variant:' + o.id));
  return { steps, wires, outcomes };
}

/**
 * The whole circuit document a capability's SEJ creates, under circuit maintenance's own circuit contract
 * (the circuit Maintenance draws, workbench/contracts), so the circuit engine draws it as it draws every circuit: the given fields its expressions read,
 * the event that starts it, and for every step the parts the estate's own circuits have for it:
 *
 *   - a step that calls a provider is two operations, as every call is: the request composed by its expression on a slot of the
 *     authority transformation port (sda-authority-transformation-port.v1), and the invocation that sends it from a slot on the generic
 *     capability invocation platform (generic-capability-invocation.v1) to the provider capability bound there;
 *   - a value worked out is one operation on the transformation port;
 *   - each outcome, selected by its expression over the step it reads.
 *
 * Expressions are kept whole in each operation's `configuration` (the binding is the slot's short configuration, as the estate's are).
 *
 *   circuitDocOfSej(source, o)   source: { id, intent?, given: [{ name, type?, schema? }], steps: [{ name, provider?, expression }],
 *                                outcomes: [{ id, when, classification? }] }; o: { namespace?, file?, read? (when it was written, an ISO time; a fixed default keeps the same source giving the same circuit) } → a circuit document
 *   bindAsProvider(doc, step, provider)   the same circuit with `provider` (another capability's circuit document) bound into the slot
 *                                of `step`: the invocation's provider is that capability, its port is that capability's given contract,
 *                                and the provider list holds it as a capability. → { doc, binding: { slot, platform, port, provider } }
 */
import { canonical, sha256 } from './declaration.js';
import { preview, skippedInvocation } from './sej.js';
import { callsOf, endReached, passedOf } from './published.js';
// The engine's declared operators (redact), so every preview and fixture run meets them.
import './operators.js';
import { validate } from './schema.js';
import { applyFeatureRules, matchesResult } from './feature-rules.js';
import { scaffoldOfFeature, undecidedOf, featureOfSource, conditionOf, WORKED_OUT } from './feature.js';

/**
 * Where an expression's step, call and value land: the ports and slots, as data/sej.json derives holds them. Every caller hands the document's
 * (D.sej.derives); the one here is only what a caller that reads no data gets (a script or a test), and sej/sej.test.mjs holds it equal.
 */
export const DERIVES = {
  ports: { transform: WORKED_OUT, invoke: 'generic-capability-invocation.v1', statement: 'sda-declared-read-graph-provider.v1' },
  slots: { request: '{cap}-{step}-request', call: '{cap}-{step}', value: '{cap}-{step}' },
  fromTemplate: [{ id: '{cap}-{step}-request-port', slot: 'request' }, { id: '{cap}-dispatch-port', slot: 'call' }, { id: '{cap}-{step}-port', slot: 'call' }],
  requestSuffix: '-request',
  composes: { target: 'executionTarget', request: 'dispatchRequest', result: 'result' },
};
/** @param {string} t @param {Record<string, string>} v */
export const slotId = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

/** @param {any} x */
const firstRead = (x, names = null) => {
  if (x === null || typeof x !== 'object') return null;
  if (Array.isArray(x)) {
    for (const y of x) {
      const r = firstRead(y, names);
      if (r) return r;
    }
    return null;
  }
  if (x.op === 'path' && (!x.from || x.from === 'input')) {
    const step = stepOfPath(x.path, names), rest = String(x.path ?? '').slice(step.length + 1);
    return step ? { step, path: rest || 'answer' } : null;
  }
  for (const v of Object.values(x)) {
    const r = firstRead(v, names);
    if (r) return r;
  }
  return null;
};

/** @param {any} source @param {{ namespace?: string, file?: string, read?: string, derives?: typeof DERIVES }} [o] */
/** A shape's values filled for one call: every "{provider}" in it becomes the call's provider. @param {any} v @param {string} provider @returns {any} */
const filled = (v, provider) => JSON.parse(JSON.stringify(v).replace(/\{provider\}/g, provider));
export function circuitDocOfSej(source, o = {}) {
  const base = o.derives ?? DERIVES,
    drawnAs = source.shape ? base.shapes?.[source.shape] : null;
  if (source.shape && !drawnAs) throw Error('No shape ' + source.shape + ' in data/sej.json derives.shapes');
  const V = { ...base, ...(drawnAs ?? {}), slots: { ...base.slots, ...(drawnAs?.slots ?? {}) } },
    TRANSFORM = V.ports.transform,
    INVOKE = V.ports.invoke;
  // A request step's name: a template over {step}, or one name per call with "*" for the rest.
  const requestName = (/** @type {string} */ step) => {
    const r = V.names?.request;
    if (!r) return step + V.requestSuffix;
    return typeof r === 'string' ? slotId(r, { step }) : (r[step] ?? slotId(r['*'] ?? '{step}' + V.requestSuffix, { step }));
  };
  const id = source.id,
    shape = circuitOfSej(source),
    digest = (/** @type {any} */ v) => {
      const h = sha256(canonical(v));
      return h.startsWith('sha256:') ? h : 'sha256:' + h;
    };
  const operations = [],
    slots = [],
    providers = [];
  for (const s of source.steps ?? []) {
    if (s.provider && o.estate) {
      // As the estate keeps it (o.estate, a scenario read from the estate's graph): one operation per declared operation, the call and the request
      // it hands its provider (or each item of its list) on that one operation; a call that writes no request of its own holds none.
      const call = { providerId: s.provider, ...(s.expression ? { request: s.expression } : {}), ...(s.each ? { each: s.each, as: s.as ?? 'item', limit: s.limit } : {}) };
      operations.push({ name: s.name, kind: 'invocation', slot: slotId(V.slots.call, { cap: id, step: s.name }), provider: s.provider, calls: null, dispatch: false, language: 'plain', binding: JSON.stringify(call), configuration: call, ...(s.each ? { each: { items: s.each, as: s.as ?? 'item', limit: s.limit } } : {}), digest: digest(call) });
      slots.push({ id: slotId(V.slots.call, { cap: id, step: s.name }), platform: INVOKE });
      if (!providers.some((x) => x.id === s.provider)) providers.push({ id: s.provider, name: s.provider, role: 'platform', declared: true, fixture: false, via: null, emblem: null });
    } else if (s.provider) {
      const compose = {
        expression: {
          op: 'object',
          fields: {
            ...(V.compose ? filled(V.compose, s.provider) : { [V.composes.target]: { op: 'literal', value: s.provider } }),
            ...(s.expression ? { [V.composes.request]: s.expression } : {}),
          },
        },
      };
      operations.push({
        name: requestName(s.name),
        kind: 'transformation',
        slot: slotId(V.slots.request, { cap: id, step: s.name, request: requestName(s.name) }),
        provider: null,
        calls: s.provider,
        dispatch: false,
        language: 'plain',
        binding: JSON.stringify({ port: TRANSFORM, composes: V.composes.request, for: s.name }),
        configuration: compose,
        digest: digest(compose),
      });
      slots.push({ id: slotId(V.slots.request, { cap: id, step: s.name, request: requestName(s.name) }), platform: TRANSFORM });
      const binding = V.binding ? filled(V.binding, s.provider) : { providerId: s.provider, capabilityIdPath: V.composes.target, requestPath: V.composes.request, resultPath: V.composes.result };
      const through = V.invoke?.provider ?? s.provider;
      operations.push({
        name: V.names?.call ? slotId(V.names.call, { step: s.name }) : s.name,
        kind: 'invocation',
        slot: slotId(V.slots.call, { cap: id, step: s.name }),
        provider: through,
        calls: s.provider,
        dispatch: V.invoke?.dispatch ?? false,
        language: 'plain',
        binding: JSON.stringify(binding),
        request: requestName(s.name),
        ...(s.each ? { each: { items: s.each, as: s.as ?? 'item', limit: s.limit } } : {}),
        ...(s.role ? { role: s.role } : {}),
        ...(s.when ? { when: s.when } : {}),
        digest: digest(s.each || s.role || s.when ? { binding, each: s.each ?? null, as: s.as ?? null, limit: s.limit ?? null, role: s.role ?? null, ...(s.when ? { when: s.when } : {}) } : binding),
      });
      slots.push({ id: slotId(V.slots.call, { cap: id, step: s.name }), platform: INVOKE });
      for (const p of [...new Set([through, s.provider])])
        if (!providers.some((x) => x.id === p))
          providers.push({ id: p, name: p, role: p === V.invoke?.provider && V.invoke?.role ? V.invoke.role : 'capability', declared: true, fixture: false, via: null, emblem: null });
    } else if (s.runs) {
      // Another scenario of its own capability, entered by the kernel (invoke-scenario): one operation on no port, calling that scenario's circuit.
      const enter = { targetScenarioId: s.runs, ...(s.when !== undefined ? { when: s.when } : {}), ...(s.expression ? { request: s.expression } : s.carrier ? { carrier: s.carrier } : {}) };
      operations.push({ name: s.name, kind: 'invoke-scenario', slot: null, provider: null, calls: s.runs, dispatch: false, language: 'plain', binding: JSON.stringify(enter), configuration: enter, digest: digest(enter) });
    } else if (s.statement) {
      // A statement the estate keeps, run by its provider: its binding is its opening, as estate circuits are read; its digest is over the whole text.
      // One whose text no read carried is drawn as its absence: no binding and no digest, never an empty statement.
      const text = s.statement.text ?? null, P = V.ports.statement ?? TRANSFORM;
      operations.push({ name: s.name, kind: 'statement', slot: slotId(V.slots.value, { cap: id, step: s.name }), provider: P, calls: null, dispatch: false, language: s.statement.language, binding: text === null ? null : text.length > 420 ? text.slice(0, 419) + '…' : text, digest: text === null ? null : digest(text) });
      slots.push({ id: slotId(V.slots.value, { cap: id, step: s.name }), platform: P });
      if (!providers.some((x) => x.id === P)) providers.push({ id: P, name: P, role: 'statement', declared: true, fixture: false, via: null, emblem: null });
    } else {
      const compute = { expression: s.expression };
      operations.push({
        name: s.name,
        kind: 'transformation',
        slot: slotId(V.slots.value, { cap: id, step: s.name }),
        provider: null,
        calls: null,
        dispatch: false,
        language: 'plain',
        binding: JSON.stringify({ port: TRANSFORM, computes: s.name }),
        configuration: compute,
        digest: digest(compute),
      });
      slots.push({ id: slotId(V.slots.value, { cap: id, step: s.name }), platform: TRANSFORM });
    }
  }
  const variants = (source.outcomes ?? []).map((x) => {
    const read = firstRead(x.when, new Set((source.steps ?? []).map((/** @type {any} */ s) => s.name))) ?? { step: shape.steps.at(-1)?.name ?? 'input', path: 'answer' };
    return { id: x.id, classification: x.classification ?? null, when: { step: read.step, path: read.path, expression: x.when } };
  });
  const body = {
    id,
    name: id,
    namespace: o.namespace ?? 'design:catalogue',
    emblem: null,
    words: { actor: 'caller', intent: source.intent ?? id, outcome: variants.map((v) => v.id).join(' / ') || null, promise: null, columns: 'filled' },
    label: 'current',
    identity: { family: id, siblings: [], callers: [], product: false, domain: null, proposed: null, disposition: null },
    experience: null,
    given: {
      contract: id + '-request.v1',
      fields: (source.given ?? []).map((f) => ({ name: f.name, type: f.type ?? 'string', required: true, ...(f.schema ? { schema: f.schema } : {}) })),
    },
    event: { id: id + '-requested', state: null },
    providers,
    slots,
    operations,
    then: { contract: id + '-result.v1', variants, named: [] },
    ...bundleOf(source, id),
  };
  const definition = digest(body);
  const doc = {
    // The circuit contract as Maintenance's circuits name it (workbench/contracts/circuit.schema.json, by its own place).
    $schema: 'contracts/circuit.schema.json',
    source: { file: o.file ?? 'written as its expressions', read: o.read ?? '2026-12-10T00:00:00.000Z', model: 0, definition, authority: { id: id + '.v1', version: 0, digest: definition } },
    ...body,
  };
  originals.set(doc, source);
  return doc;
}

// Preserve the writing behind a drawing without putting fixtures or source in the declaration or its digest.
const originals = new WeakMap();
/** @param {any} doc */
export const writingOfCircuit = (doc) => originals.get(doc);

/**
 * What a source holds beyond its lane, in the kernels' own shape: its named transformations, and each outcome it continues into a later
 * scenario as a selection transition, the transitions out of one outcome's group in one edge group. Nothing when it holds neither.
 * @param {any} source @param {string} id
 */
function bundleOf(source, id) {
  const named = (source.named ?? []).map((/** @type {any} */ t) => ({ id: t.id, expression: t.expression }));
  const transitions = (source.continues ?? []).map((/** @type {any} */ c) => ({
    transitionId: c.scenario + '-after-' + c.outcome.toLowerCase().replace(/_/g, '-'),
    topologyKind: 'selection',
    edgeGroupId: c.group ?? id + '-continues',
    from: { scenarioId: id, outcomeId: id + '-outcome', contractId: id + '-result.v1' },
    to: { scenarioId: c.scenario, inputId: c.scenario + '-request', contractId: c.scenario + '-request.v1' },
    selectsVariant: c.outcome,
    semanticProgress: 'preserving',
  }));
  const groups = [...new Set(transitions.map((/** @type {any} */ t) => t.edgeGroupId))].map((g) => ({
    groupId: g,
    kind: 'selection',
    edgeIds: transitions.filter((/** @type {any} */ t) => t.edgeGroupId === g).map((/** @type {any} */ t) => 'edge:' + t.transitionId),
    policy: (source.continues ?? []).find((/** @type {any} */ c) => (c.group ?? id + '-continues') === g)?.policy ?? 'first-match',
    exhaustive: false,
  }));
  if (!named.length && !transitions.length) return {};
  return { bundle: { ...(named.length ? { semanticTransformations: named } : {}), ...(transitions.length ? { transitions, edgeGroups: groups } : {}) } };
}

/** @param {any} doc @param {string} step @param {any} provider */
export function bindAsProvider(doc, step, provider, V = DERIVES) {
  const next = structuredClone(doc),
    op = next.operations.find((/** @type {any} */ x) => x.name === step && x.kind === 'invocation');
  if (!op) throw Error('No call step ' + step);
  // A call made through an invocation of its own (a shape's `invoke`, the catalogue's generic capability invocation) keeps that provider and
  // binding and changes only what it calls; a direct call is bound to the new provider itself.
  const was = op.calls, through = op.provider && op.provider !== op.calls;
  if (!through) {
    op.provider = provider.id;
    op.binding = JSON.stringify({ ...JSON.parse(op.binding), providerId: provider.id });
  }
  op.calls = provider.id;
  const compose = next.operations.find((/** @type {any} */ x) => x.name === op.request);
  const fields = compose?.configuration?.expression?.fields;
  if (fields)
    for (const [k, v] of Object.entries(fields))
      if (k === V.composes.target || (v?.op === 'literal' && was && v.value === was)) fields[k] = { op: 'literal', value: provider.id };
  if (compose) compose.calls = provider.id;
  if (!next.providers.some((/** @type {any} */ p) => p.id === provider.id))
    next.providers.push({ id: provider.id, name: provider.name ?? provider.id, role: 'capability', declared: false, fixture: false, via: null, emblem: null });
  next.providers = next.providers.filter((/** @type {any} */ p) => next.operations.some((/** @type {any} */ x) => x.provider === p.id));
  const slot = next.slots.find((/** @type {any} */ x) => x.id === op.slot);
  return { doc: next, binding: { slot: op.slot, platform: slot?.platform ?? V.ports.invoke, port: provider.given?.contract ?? provider.id + '-request.v1', provider: provider.id } };
}

/**
 * A new capability's initial body of SEJ, scaffolded so most of its first expressions are written for it: each call step's request is
 * composed field by field (every field the provider's port takes, read from the given field of the same name, or left null for the person
 * to complete), and each outcome's selection is the answer that decides it (the step, the member, the value). The scaffold is SEJ first:
 * the circuit is resolved from what it writes (circuitDocOfSej), never drawn before it.
 *
 *   scaffoldSej(spec)   spec: { id, intent?, given: [{ name, type?, schema? }], calls: [{ name, provider, takes: [field names] }],
 *                       outcomes: [{ id, step, path, is, classification? }] } → a source circuitDocOfSej takes, with `open`: the
 *                       pointers the person still has to complete (each field no given field fills)
 *
 * A call may carry what it is asked for (`says`). Where that names an address (GET https://host/{input}/{step.path}) and the step takes a
 * method and a url, both are written from it by rule (addressOf); where it begins with “Only when”, the call is made only on that answer of an
 * earlier step (conditionOf). A call to the transformation port asks for no provider: the step is the capability's own rule, left open whole.
 */
/** @param {any} spec */
export function scaffoldSej(spec) {
  const given = new Set((spec.given ?? []).map((/** @type {any} */ f) => f.name)),
    open = /** @type {string[]} */ ([]);
  const steps = (spec.calls ?? []).map((/** @type {any} */ c, /** @type {number} */ i) => {
    if (c.provider === WORKED_OUT) {
      open.push('/steps/' + c.name + '/expression');
      return { name: c.name, expression: { op: 'literal', value: null } };
    }
    const earlier = (spec.calls ?? []).slice(0, i).map((/** @type {any} */ x) => x.name), only = conditionOf(c.says);
    const asked = ['method', 'url'].every((f) => (c.takes ?? []).includes(f)) ? addressOf(c.says, spec.given ?? [], earlier) : null;
    return {
    name: c.name,
    provider: c.provider,
    ...(only && earlier.includes(only.step) ? { when: { op: 'equals', left: { op: 'path', path: only.step + '.' + only.path }, right: { op: 'literal', value: only.is } } } : {}),
    expression: {
      op: 'object',
      fields: Object.fromEntries(
        (c.takes ?? []).map((/** @type {string} */ f) => {
          if (given.has(f)) return [f, { op: 'path', path: f }];
          if (asked && f === 'method') return [f, { op: 'literal', value: asked.method }];
          if (asked?.url && f === 'url') return [f, asked.url];
          open.push('/steps/' + c.name + '/expression/fields/' + f);
          return [f, { op: 'literal', value: null }];
        }),
      ),
    },
    };
  });
  const outcomes = (spec.outcomes ?? []).map((/** @type {any} */ o) => ({
    id: o.id,
    classification: o.classification ?? null,
    when: { op: 'equals', left: { op: 'path', path: o.step + '.' + o.path }, right: { op: 'literal', value: o.is } },
  }));
  return { id: spec.id, ...(spec.intent ? { intent: spec.intent } : {}), given: spec.given ?? [], steps, outcomes, open };
}

/**
 * The address a request's row gives, and what it reads: each name in braces an input, or an earlier step's answer by its path. A name
 * nothing supplies, or an input whose contract could change the address (no pattern, or one admitting more than one path segment), leaves
 * the url open and is named in `why`. @param {string | undefined} says @param {any[]} given @param {string[]} earlier the steps before it
 * @returns {{ method: string, url: any, why: { code: 'unknown' | 'unbounded', name: string } | null } | null}
 */
export function addressOf(says, given, earlier) {
  const m = /\b(GET|HEAD|POST|PUT|PATCH|DELETE) (https:\/\/[^\s{}/?#@]+(?:[/?#][^\s]*)?)/.exec(says ?? '');
  if (!m) return null;
  const method = m[1], template = m[2].replace(/[.,;:]+$/, ''), values = /** @type {Record<string, any>} */ ({});
  for (const [, name] of template.matchAll(/\{([^{}]*)\}/g)) {
    const field = given.find((f) => f.name === name), [step, ...path] = name.split('.');
    if (!field && !(path.length && earlier.includes(step))) return { method, url: null, why: { code: 'unknown', name } };
    if (field && !oneSegment(field.schema)) return { method, url: null, why: { code: 'unbounded', name } };
    values[name] = { op: 'path', path: name };
  }
  return { method, url: Object.keys(values).length ? { op: 'format', template, values } : { op: 'literal', value: template }, why: null };
}
/** Characters that would leave the segment a value stands in. */
const LEAVES = ['/', '\\', '?', '#', '%', '&', ' ', '@', ':'];
/** The two names that move up or stay, instead of naming a segment. */
const DOTS = ['.', '..'];
/** Whether every value a contract admits stays one segment of an address: fixed values, whole numbers, or an anchored pattern that refuses
 * each character that would leave it. @param {any} schema */
function oneSegment(schema) {
  if (!schema) return false;
  const fixed = 'const' in schema ? [schema.const] : schema.enum;
  if (fixed) return fixed.every((/** @type {any} */ v) => ['string', 'number'].includes(typeof v) && !DOTS.includes(String(v)) && !LEAVES.some((c) => String(v).includes(c)));
  if (schema.type === 'integer') return true;
  if (schema.type !== 'string' || !/^\^.*\$$/.test(schema.pattern ?? '')) return false;
  let admits;
  try { admits = new RegExp(schema.pattern, 'u'); } catch { return false; }
  // Each leaving character alone, and inside, before and after what a name or a digest is made of.
  const body = ['a', '0', 'a0', 'a'.repeat(40), '0'.repeat(40), 'a'.repeat(64), 'aa'];
  return !['', ...DOTS].some((x) => admits.test(x)) && !LEAVES.some((c) => admits.test(c) || body.some((b) => [c + b, b + c, b + c + b, b.slice(0, -1) + c, c + b.slice(1)].some((x) => admits.test(x))));
}

/**
 * A step's edits applied to the SEJ sources on the screen (sej/contracts/sej-edit.schema.json): the world is the sources by key, and
 * each edit creates, scaffolds, writes, changes, removes, binds or drops one of them. Pure: the same world and edits give the same world,
 * so a scene's state at any step is its first world with every earlier step's edits applied, and what a step did is the world before
 * against the world after (js/sej-strip.js stripOfWorld).
 *
 *   applySejEdits(world, edits)   world: { [key]: source }; edits: an SEJ edit list → the next world
 */
const KEY = { steps: 'name', outcomes: 'id', given: 'name', named: 'id', continues: 'outcome', providers: 'id', examples: 'label' };
/** @param {any} list @param {string} by @param {any} item */
const upsert = (list, by, item) => {
  const i = list.findIndex((/** @type {any} */ x) => x[by] === item[by]);
  if (i < 0) list.push(structuredClone(item));
  else list[i] = structuredClone(item);
};
/** A pointer by names (/steps/<name>/…, /outcomes/<id>/…, /given/<name>/…) to its list, the item's index and what's below it. @param {any} s @param {string} p */
const byNames = (s, p) => {
  const [, list, name, ...rest] = p.split('/').map((x) => x.replace(/~1/g, '/').replace(/~0/g, '~'));
  const items = s[list] ?? [],
    i = items.findIndex((/** @type {any} */ x) => x[/** @type {keyof typeof KEY} */ (list) in KEY ? KEY[/** @type {keyof typeof KEY} */ (list)] : 'name'] === name);
  if (i < 0) throw Error('Nothing at ' + p);
  return { items, i, rest };
};
/** @param {any} world @param {any[]} edits */
export function applySejEdits(world, edits = []) {
  const next = structuredClone(world ?? {});
  for (const e of edits) {
    const k = e.source;
    if (e.create) next[k] = structuredClone(e.create);
    else if (e.feature && !next[k]) {
      // A capability begins with its feature spec: its first SEJ is scaffolded from it, the outcomes the spec leaves undecided left open.
      const { open, ...s } = scaffoldSej(scaffoldOfFeature(e.feature, { world: next }));
      next[k] = { ...applyFeatureRules(e.feature, undecidedOf(e.feature, s).source, WORKED_OUT), feature: structuredClone(e.feature) };
    } else if (e.scaffold) {
      const { open, ...s } = scaffoldSej(e.scaffold);
      next[k] = s;
    } else if (e.drop) delete next[k];
    else {
      const s = next[k];
      if (!s) throw Error('No source ' + k);
      if (e.given) upsert((s.given ??= []), 'name', e.given);
      else if (e.step) {
        // A step added before another (`before`, by its name) stands there, so it runs before the step that reads it; else it is added last.
        const steps = (s.steps ??= []), at = e.before ? steps.findIndex((/** @type {any} */ x) => x.name === e.before) : -1;
        if (at >= 0 && !steps.some((/** @type {any} */ x) => x.name === e.step.name)) steps.splice(at, 0, structuredClone(e.step));
        else upsert(steps, 'name', e.step);
      }
      else if (e.outcome) upsert((s.outcomes ??= []), 'id', e.outcome);
      else if (e.named) upsert((s.named ??= []), 'id', e.named);
      else if (e.continues) upsert((s.continues ??= []), 'outcome', e.continues);
      else if (e.provider) upsert((s.providers ??= []), 'id', e.provider);
      else if (e.example) upsert((s.examples ??= []), 'label', e.example);
      else if (e.answer) s.answer = structuredClone(e.answer);
      else if (e.feature) s.feature = structuredClone(e.feature);
      else if (e.bind) {
        const st = (s.steps ?? []).find((/** @type {any} */ x) => x.name === e.bind.step);
        if (!st) throw Error('No step ' + e.bind.step + ' in ' + k);
        st.provider = e.bind.provider;
      } else if (e.remove) {
        const { items, i } = byNames(s, e.remove);
        items.splice(i, 1);
      } else if (e.change && e.change.startsWith('/feature/')) {
        // The spec is one document: a pointer into it is a plain JSON pointer.
        const path = e.change.split('/').slice(2).map((x) => x.replace(/~1/g, '/').replace(/~0/g, '~'));
        let v = s.feature;
        for (const part of path.slice(0, -1)) v = v[part];
        v[/** @type {string} */ (path.at(-1))] = structuredClone(e.to);
      } else if (e.change) {
        const { items, i, rest } = byNames(s, e.change);
        if (!rest.length) items[i] = structuredClone(e.to);
        else {
          let v = items[i];
          for (const part of rest.slice(0, -1)) v = v[part];
          v[/** @type {string} */ (rest.at(-1))] = structuredClone(e.to);
        }
      } else throw Error('Unknown edit ' + JSON.stringify(e));
    }
    // A change to the SEJ brings the spec it carries back in step: its inputs, providers, outcomes and the fixtures each scenario names.
    if (next[k]?.feature) next[k].feature = featureOfSource(next[k].feature, next[k]);
  }
  return next;
}

/**
 * A capability tested on one of its fixtures, virtually: the circuit runs on the fixture's inputs with every provider mocked by the answer
 * the fixture gives for its call, so the data contracts are tested without calling anything. Each request a step composes is held to the
 * contract of what its provider takes, and the run stops there when it breaks it: the provider is never called. Each mocked answer is held
 * to the contract of what that provider answers. A call made for each item of a list composes one request per item (no more than its limit)
 * and takes one mocked answer per call. Then the outcome its selections pick, against the one the fixture expects (or the step and side it
 * expects to be caught at). The owner, 2026-12-11: "Fixtures are powerful because it enables virtualized testing of the data contracts,
 * even for mocking external providers to ensure the circuit executes on the write contract and payloads."
 *
 *   fixtureRunOf(source, fixture, o)   o: { world?: { [key]: source } } (a provider that is a source on the screen takes its inputs and
 *                                      answers its `answer`; any other provider's contracts are the source's `providers`)
 *   → { label, given, steps: [{ name, kind: 'value'|'call', provider?, each?, contracts?: { request, answer }, value?, refused?,
 *       calls?: [{ item?, request?, refused?, holds: [errors], mocked?: true, answer?, unmocked?: true, answerHolds?: [errors] }] }],
 *       caught: { step, side: 'request'|'answer'|'refused'|'unmocked'|'limit', errors } | null, outcome, expect, holds }
 */
/**
 * The same for a published circuit, which passes one value along from step to step (published.js). Each call's contracts, its answer and its
 * kernel are held exactly as a written circuit's are.
 * @param {any} source @param {any} fixture @param {any} o @param {string[]} path @returns {Generator<{path:string[],index:number,provider?:string},any,void>}
 */
function* publishedSteps(source, fixture, o, path) {
  const runKernel = o.kernel ?? o.kernels?.kernels?.[0]?.id ?? null, root = structuredClone(fixture.given ?? {});
  const steps = /** @type {any[]} */ ([]);
  let value = structuredClone(root), caught = /** @type {any} */ (null);
  const stop = (/** @type {string} */ step, /** @type {string} */ side, /** @type {string} */ message = '') => { caught = { step, side, errors: [{ at: '', message }] }; };
  for (const st of source.steps) {
    // A conditional pass or empty collection visits the operation without
    // sending a request. Give playback the same decision the kernel uses.
    const sent = st.unread || st.runs || st.expression ? null : callsOf(st, value);
    const skipChild = st.runs && skippedInvocation(st, { input: value, root });
    const skipped = st.unread || skipChild || (sent && !sent.calls?.some(c => !c.refused));
    yield { path: [...path, st.name], index: steps.length, provider: st.provider, ...(skipped ? { skipped: true } : {}) };
    if (st.unread) { steps.push({ name: st.name, kind: 'value', unread: true }); stop(st.name, 'unread'); break; }
    if (skipChild) { steps.push(skipChild); continue; }
    if (st.runs) {
      // A scenario of its own capability is executed, never mocked: it takes the value and its answer is the value after it.
      const inner = o.world?.[st.runs], nf = fixture.answers?.[st.name] ?? {};
      if (!inner) { steps.push({ name: st.name, kind: 'scenario', scenario: st.runs, unread: true }); stop(st.name, 'unread', 'no source of scenario ' + st.runs); break; }
      const run = yield* fixtureSteps(inner, { label: fixture.label + ' / ' + st.runs, given: value, answers: nf.answers ?? {}, expect: nf.expect ?? null }, o, [...path, st.name]);
      steps.push({ name: st.name, kind: 'scenario', scenario: st.runs, run });
      if (run.caught || run.outcome === null || (nf.expect && run.outcome !== nf.expect.outcome)) { stop(st.name, 'scenario', run.caught ? run.caught.errors.map((/** @type {any} */ e) => e.message).join('; ') : st.runs + ' ended at ' + (run.outcome ?? 'no outcome')); break; }
      value = run.result;
      continue;
    }
    if (st.expression) {
      const r = preview(st.expression, { input: value, root });
      steps.push({ name: st.name, kind: 'value', ...('refused' in r ? { refused: r.refused } : { value: r.value }) });
      if ('refused' in r) { stop(st.name, 'refused', String(r.refused)); break; }
      value = r.value;
      continue;
    }
    if (!sent) throw Error();
    const own = (source.providers ?? []).find((/** @type {any} */ x) => x.id === st.provider);
    // A captured invocation is an executable dependency. Run it on what
    // this step actually sent before binding its return into the caller.
    const nested = o.invoke && !sent.refused && !sent.limit
      ? yield* o.invoke(st, value, sent.calls ?? [], [...path, st.name]) : null;
    if (nested?.reason) {
      steps.push({ name: st.name, kind: 'call', provider: st.provider, runs: nested.runs });
      stop(st.name, 'invocation', nested.reason);
      break;
    }
    const mock = nested ? nested.answer : fixture.answers?.[st.name];
    if (sent.passes) { steps.push({ name: st.name, kind: 'call', provider: st.provider, skipped: true, calls: [] }); continue; }
    const contracts = { request: own?.request ?? null, answer: own?.answer ?? null }, each = !!st.bound.each;
    const calls = (sent.calls ?? []).map((/** @type {any} */ c, /** @type {number} */ i) => {
      if (c.refused) return { ...c, holds: [] };
      const answer = each ? (Array.isArray(mock) ? mock[i] : undefined) : mock, holds = contracts.request ? validate(contracts.request, c.request) : [];
      return holds.length ? { ...c, holds } : answer === undefined ? { ...c, holds, unmocked: true } :
        { ...c, holds, ...(nested ? { executed: true } : { mocked: true }), answer, answerHolds: contracts.answer ? validate(contracts.answer, answer) : [] };
    });
    steps.push({ name: st.name, kind: 'call', provider: st.provider, ...(each ? { each: true, limit: st.bound.limit } : {}), contracts, calls, ...(nested ? { runs: nested.runs } : {}), ...(runKernel ? { resolution: resolutionOf(st.provider, o.kernels ?? {}, runKernel) } : {}) });
    if (sent.refused) { stop(st.name, 'refused', sent.refused); break; }
    if (sent.limit) { stop(st.name, 'limit', sent.limit); break; }
    const bad = calls.find((/** @type {any} */ c) => c.refused || c.holds.length || c.unmocked || c.answerHolds?.length);
    if (bad) { caught = { step: st.name, side: bad.refused ? 'refused' : bad.holds.length ? 'request' : bad.unmocked ? 'unmocked' : 'answer', errors: bad.holds.length ? bad.holds : bad.answerHolds?.length ? bad.answerHolds : [{ at: '', message: String(bad.refused ?? '') }] }; break; }
    value = passedOf(st, value, each ? calls.map((/** @type {any} */ c) => c.answer) : calls[0].answer);
    if (o.matchesCall && !o.matchesCall(st.name, value)) { stop(st.name, 'response'); break; }
  }
  // An end a selection names is reached where it holds; any other, by the answer, as the kernel reads it.
  let outcome = caught ? null : (source.outcomes.find((/** @type {any} */ x) => x.when && preview(x.when, { input: value, root }).value === true)?.id ?? (source.outcomes.some((/** @type {any} */ x) => x.when) ? null : endReached(value, source.outcomes)));
  // Where the circuit goes on to another scenario of its own, the run does: its answer is the last one's. A board that draws only this one
  // has no part for those steps, so they are run and told, not lit. A scenario is entered once: one that comes back is not followed round.
  const next = outcome && (source.goesOn ?? []).find((/** @type {any} */ t) => t.outcome === null || t.outcome === outcome)?.scenario, entered = fixture.entered ?? [source.id];
  if (!fixture.intermediate && next && o.world?.[next] && !entered.includes(next)) {
    const run = fixtureRunOf(o.world[next], { label: fixture.label + ' / ' + next, given: value, answers: fixture.answers?.[next]?.answers ?? {}, expect: null, entered: [...entered, next] }, o);
    steps.push({ name: next, kind: 'scenario', scenario: next, run });
    if (run.caught) { stop(next, 'scenario', run.caught.errors.map((/** @type {any} */ e) => e.message).join('; ')); outcome = null; } else { value = run.result; outcome = run.outcome; }
  }
  const expect = fixture.expect ?? null;
  return { label: fixture.label, given: fixture.given ?? {}, kernel: runKernel, steps, caught, outcome, expect, holds: !caught && outcome !== null && (expect ? outcome === expect.outcome : true), result: caught ? null : value };
}

/** What a source on the screen takes, as a JSON Schema: an object of its inputs, each by its schema. @param {any} src */
export const takesOf = (src) => ({
  type: 'object',
  required: (src.given ?? []).filter((/** @type {any} */ f) => f.required !== false).map((/** @type {any} */ f) => f.name),
  properties: Object.fromEntries((src.given ?? []).map((/** @type {any} */ f) => [f.name, f.schema ?? (['string', 'number', 'integer', 'boolean', 'array', 'object'].includes(f.type) ? { type: f.type } : {})])),
});
/**
 * How a call is resolved through a kernel, as a real run resolves it: a provider whose profile names a kernel (data/kernels.json profiles) is
 * resolved by that kernel, its entry and its code by digest, and only its answer is the fixture's; any other provider is a capability the run's
 * own kernel invokes through the generic capability invocation. The run is the kernel's, so its integrity is the kernel's.
 * @param {string} provider @param {{ kernels?: any[], profiles?: Record<string, any> }} k @param {string} run the run's own kernel
 */
const resolutionOf = (provider, k, run) => {
  const p = k.profiles?.[provider];
  // A host provider of the frontend kernel names its profile (node-page/<host>); the estate's names its provider profile.
  return p ? { kernel: p.kernel, profile: typeof p.profile === 'string' ? p.profile : p.host?.providerProfileId ?? null, entry: p.entry ?? null, digest: p.digest ?? null } : { kernel: run, through: 'generic-capability-invocation' };
};
/**
 * What a step gave the steps after it: every answer in order where it ran over a list, else its one answer, its scenario's result or the value it
 * worked out. Whatever shows, checks or pauses on a run reads a step by this, so none of them differs from what the run itself passed on.
 * @capability:view-project-file.v1 @scenario:map-each-request
 * @param {any} step
 */
export const stepAnswer = (step) => step.skipped ? null : step.run ? step.run.result ?? null
  : step.each ? step.calls.map((/** @type {any} */ c) => c.answer ?? null) : step.calls?.[0]?.answer ?? step.value ?? null;

/** @param {any} source @param {any} fixture @param {{ world?: Record<string, any>, kernels?: { kernels?: any[], profiles?: Record<string, any> }, kernel?: string }} [o] */
export function fixtureRunOf(source, fixture, o = {}) {
  const execution = fixtureSteps(source, fixture, o);
  let next = execution.next();
  while (!next.done) next = execution.next();
  return next.value;
}

// One execution for both the synchronous checks and the visible board. Suspend
// immediately before each operation that actually runs, including nested runs.
// The observer receives names only, never a carrier or a provider's payload.
/** @param {any} source @param {any} fixture @param {{ world?: Record<string, any>, kernels?: { kernels?: any[], profiles?: Record<string, any> }, kernel?: string }} [o]
 * @param {string[]} [path] @returns {Generator<{path:string[],index:number,provider?:string},any,void>} */
export function* fixtureSteps(source, fixture, o = {}, path = []) {
  if (source.carries) return yield* publishedSteps(source, fixture, o, path);
  // The run is resolved through a kernel (the one the capability's profile selects, o.kernel, else the first the host keeps), as a real run is.
  const runKernel = o.kernel ?? o.kernels?.kernels?.[0]?.id ?? null;
  const named = Object.fromEntries((source.named ?? []).map((/** @type {any} */ t) => [t.id, t]));
  const contractsOf = (/** @type {string} */ p) => {
    const own = (source.providers ?? []).find((/** @type {any} */ x) => x.id === p);
    if (own) return { request: own.request ?? null, answer: own.answer ?? null };
    const src = o.world?.[p];
    return src ? { request: takesOf(src), answer: src.answer ?? null } : { request: null, answer: null };
  };
  /** @type {Record<string, any>} */
  const input = { ...(fixture.given ?? {}) };
  // The run's carrier, as the estate passes it: the input at first, then what a carrier-passing call answers (a step's `carrier`).
  /** @type {any} */
  let carrier = structuredClone(fixture.given ?? {});
  const carried = (/** @type {any} */ v, /** @type {string} */ path) => String(path ?? '').split('.').filter(Boolean).reduce((x, s) => x?.[s], v) ?? null;
  const carry = (/** @type {any} */ v, /** @type {string} */ path, /** @type {any} */ answer) => {
    const keys = String(path ?? '').split('.').filter(Boolean);
    if (!keys.length) return structuredClone(answer);
    const out = v && typeof v === 'object' && !Array.isArray(v) ? structuredClone(v) : {};
    keys.reduce((o, k, i) => (i === keys.length - 1 ? (o[k] = structuredClone(answer)) : (o[k] = o[k] && typeof o[k] === 'object' ? o[k] : {})), out);
    return out;
  };
  // A step's answer, by its name; a name the estate writes with dots (operation.7) is kept nested too, so a path reads it as it reads any other.
  const put = (/** @type {string} */ name, /** @type {any} */ v) => {
    input[name] = v;
    const keys = name.split('.');
    if (keys.length < 2) return;
    let at = input;
    for (const k of keys.slice(0, -1)) { if (at[k] === undefined || at[k] === null) at[k] = {}; else if (typeof at[k] !== 'object') return; at = at[k]; }
    at[keys[keys.length - 1]] = v;
  };
  /** @type {any[]} */
  const steps = [];
  /** @type {any} */
  let caught = null;
  for (const st of source.steps ?? []) {
    const skipped = !st.statement && skippedInvocation(st, { input }, named);
    if (skipped) {
      steps.push(skipped);
      put(st.name, null);
      continue;
    }
    const here = [...path, st.name];
    yield { path: here, index: steps.length, provider: st.provider };
    // A statement can't run in the design: the fixture answers in its place, as it does for a call.
    if (st.statement) {
      const answer = fixture.answers?.[st.name];
      steps.push({ name: st.name, kind: 'statement', language: st.statement.language, ...(answer === undefined ? { unmocked: true } : { mocked: true, answer }) });
      if (answer === undefined) { caught = { step: st.name, side: 'unmocked', errors: [] }; break; }
      put(st.name, answer);
      // A statement that passes the run's carrier hands the next call what it answered, as the estate's binding says.
      if (st.carrier) carrier = carry(carrier, st.carrier.result, answer);
      continue;
    }
    if (st.runs) {
      // A scenario of its own capability: executed through the same kernel, never mocked; only that scenario's own providers answer from the fixture.
      const r = st.expression ? preview(st.expression, { input }, named) : st.carrier ? { value: carried(carrier, st.carrier.request) } : { value: { ...input } };
      const inner = o.world?.[st.runs], nf = fixture.answers?.[st.name] ?? {};
      if ('refused' in r || !inner) {
        steps.push({ name: st.name, kind: 'scenario', scenario: st.runs, ...('refused' in r ? { refused: r.refused } : { unread: true }) });
        caught = { step: st.name, side: 'refused' in r ? 'refused' : 'unread', errors: [{ at: '', message: 'refused' in r ? String(r.refused) : 'no source of scenario ' + st.runs }] };
        break;
      }
      const run = yield* fixtureSteps(inner, { label: fixture.label + ' / ' + st.runs, given: r.value && typeof r.value === 'object' && !Array.isArray(r.value) ? r.value : {}, answers: nf.answers ?? {}, expect: nf.expect ?? null }, { ...o, kernel: runKernel ?? undefined }, here);
      steps.push({ name: st.name, kind: 'scenario', scenario: st.runs, run });
      if (run.caught || run.outcome === null || (nf.expect && run.outcome !== nf.expect.outcome)) {
        caught = { step: st.name, side: 'scenario', errors: run.caught ? run.caught.errors : [{ at: '', message: st.runs + ' ended at ' + (run.outcome ?? 'no outcome') }] };
        break;
      }
      put(st.name, run.result);
      if (st.carrier) carrier = carry(carrier, st.carrier.result, run.result);
      continue;
    }
    if (!st.provider) {
      const r = preview(st.expression, { input }, named);
      steps.push({ name: st.name, kind: 'value', ...('refused' in r ? { refused: r.refused } : { value: r.value }) });
      if ('refused' in r) { caught = { step: st.name, side: 'refused', errors: [{ at: '', message: String(r.refused) }] }; break; }
      put(st.name, r.value);
      continue;
    }
    const c = contractsOf(st.provider), mock = fixture.answers?.[st.name];
    const call = (/** @type {any} */ scope, /** @type {any} */ answer, /** @type {any} */ item) => {
      const r = st.expression ? preview(st.expression, scope, named) : st.carrier ? { value: carried(carrier, st.carrier.request) } : { value: null };
      if ('refused' in r) return { ...(item !== undefined ? { item } : {}), refused: r.refused, holds: [] };
      const holds = c.request ? validate(c.request, r.value) : [];
      const one = { ...(item !== undefined ? { item } : {}), request: r.value, holds };
      if (holds.length) return one;
      if (answer === undefined) return { ...one, unmocked: true };
      return { ...one, mocked: true, answer, answerHolds: c.answer ? validate(c.answer, answer) : [] };
    };
    /** @type {any[]} */
    let calls = [];
    if (st.each) {
      const items = preview(st.each, { input }, named);
      const list = Array.isArray(items.value) ? items.value : [];
      if (list.length > st.limit) {
        steps.push({ name: st.name, kind: 'call', provider: st.provider, each: true, limit: st.limit, contracts: c, calls: [] });
        caught = { step: st.name, side: 'limit', errors: [{ at: '', message: list.length + ' > ' + st.limit }] };
        break;
      }
      calls = list.map((item, i) => call({ input, [st.as ?? 'item']: item }, Array.isArray(mock) ? mock[i] : undefined, item));
    } else calls = [call({ input }, mock, undefined)];
    steps.push({ name: st.name, kind: 'call', provider: st.provider, ...(st.each ? { each: true, limit: st.limit } : {}), contracts: c, calls, ...(runKernel ? { resolution: resolutionOf(st.provider, o.kernels ?? {}, runKernel) } : {}) });
    const bad = calls.find((x) => x.refused !== undefined || x.holds.length || x.unmocked || x.answerHolds?.length);
    if (bad) {
      const side = bad.refused !== undefined ? 'refused' : bad.holds.length ? 'request' : bad.unmocked ? 'unmocked' : 'answer';
      caught = { step: st.name, side, errors: side === 'request' ? bad.holds : side === 'answer' ? bad.answerHolds : [{ at: '', message: String(bad.refused ?? '') }] };
      break;
    }
    put(st.name, stepAnswer(steps.at(-1)));
    if (st.carrier && !st.each) carrier = carry(carrier, st.carrier.result, calls[0]?.answer ?? null);
  }
  const outcome = caught ? null : ((source.outcomes ?? []).find((/** @type {any} */ x) => preview(x.when, { input }, named).value === true)?.id ?? null);
  const expect = fixture.expect ?? null;
  // It holds only when it reaches the outcome it expects: a caught run, or one that ends at no outcome, never holds. Testing takes no refusal as a pass.
  const last = steps.filter((x) => !x.skipped).at(-1);
  const result = last ? input[last.name] ?? null : null;
  const holds = !caught && outcome !== null && (!expect || (outcome === expect.outcome && matchesResult(result, expect.check)));
  return { label: fixture.label, given: fixture.given ?? {}, kernel: runKernel, steps, caught, outcome, expect, holds, result };
}
