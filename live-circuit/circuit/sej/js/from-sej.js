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
 *   readsOf(x, own)        every answer an expression reads, as the first segment of each path, less the names it binds itself
 */

/** @param {any} x @param {Set<string>} [own] the names the expression binds (let, map, filter …), which read nothing outside it @returns {string[]} */
export function readsOf(x, own = new Set()) {
  if (x === null || typeof x !== 'object') return [];
  if (Array.isArray(x)) return [...new Set(x.flatMap((y) => readsOf(y, own)))];
  if (x.op === 'path') {
    if (x.from && x.from !== 'input') return own.has(x.from) ? [] : [x.from];
    const first = String(x.path ?? '').split('.')[0];
    return first ? [first] : [];
  }
  const bound = new Set(own);
  if (x.op === 'let') for (const n of Object.keys(x.bindings ?? {})) bound.add(n);
  if (typeof x.as === 'string') {
    bound.add(x.as);
    bound.add(x.as + 'Index');
  }
  return [...new Set(Object.entries(x).flatMap(([k, v]) => (k === 'op' || k === 'as' ? [] : readsOf(v, bound))))];
}

/** @param {{ id?: string, given?: {name: string}[], steps?: {name: string, provider?: string|null, expression: any}[], outcomes?: {id: string, when: any}[] }} source */
export function circuitOfSej(source) {
  const given = new Set((source.given ?? []).map((f) => f.name)),
    names = new Set((source.steps ?? []).map((s) => s.name));
  const known = (/** @type {string[]} */ reads) => reads.filter((r) => names.has(r) || given.has(r));
  const steps = (source.steps ?? []).map((s) => ({
    name: s.name,
    kind: s.provider ? 'invocation' : 'transformation',
    provider: s.provider ?? null,
    reads: known(readsOf(s.expression)),
  }));
  const wire = (/** @type {string} */ from, /** @type {string} */ to) => ({ from: given.has(from) ? 'given:' + from : 'operation:' + from, to });
  const wires = steps.flatMap((s) => s.reads.map((r) => wire(r, 'operation:' + s.name)));
  const outcomes = (source.outcomes ?? []).map((o) => ({ id: o.id, reads: known(readsOf(o.when)) }));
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
import { canonical, sha256 } from './digest.js';

/**
 * Where an expression's step, call and value land: the ports and slots, as data/sej.json derives holds them. Every caller hands the document's
 * (D.sej.derives); the one here is only what a caller that reads no data gets (a script or a test), and sej/sej.test.mjs holds it equal.
 */
export const DERIVES = {
  ports: { transform: 'sda-authority-transformation-port.v1', invoke: 'generic-capability-invocation.v1' },
  slots: { request: '{cap}-{step}-request', call: '{cap}-{step}', value: '{cap}-{step}' },
  fromTemplate: [{ id: '{cap}-{step}-request-port', slot: 'request' }, { id: '{cap}-dispatch-port', slot: 'call' }, { id: '{cap}-{step}-port', slot: 'call' }],
  requestSuffix: '-request',
  composes: { target: 'executionTarget', request: 'dispatchRequest', result: 'result' },
};
/** @param {string} t @param {Record<string, string>} v */
export const slotId = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

/** @param {any} x */
const firstRead = (x) => {
  if (x === null || typeof x !== 'object') return null;
  if (Array.isArray(x)) {
    for (const y of x) {
      const r = firstRead(y);
      if (r) return r;
    }
    return null;
  }
  if (x.op === 'path' && (!x.from || x.from === 'input')) {
    const [step, ...rest] = String(x.path ?? '').split('.');
    return step ? { step, path: rest.join('.') || 'answer' } : null;
  }
  for (const v of Object.values(x)) {
    const r = firstRead(v);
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
    if (s.provider) {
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
        digest: digest(binding),
      });
      slots.push({ id: slotId(V.slots.call, { cap: id, step: s.name }), platform: INVOKE });
      for (const p of [...new Set([through, s.provider])])
        if (!providers.some((x) => x.id === p))
          providers.push({ id: p, name: p, role: p === V.invoke?.provider && V.invoke?.role ? V.invoke.role : 'capability', declared: true, fixture: false, via: null, emblem: null });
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
    const read = firstRead(x.when) ?? { step: shape.steps.at(-1)?.name ?? 'input', path: 'answer' };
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
  };
  const definition = digest(body);
  return {
    $schema: 'workbench/contracts/circuit.schema.json',
    source: { file: o.file ?? 'written as its expressions', read: o.read ?? '2026-12-10T00:00:00.000Z', model: 0, definition, authority: { id: id + '.v1', version: 0, digest: definition } },
    ...body,
  };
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
 */
/** @param {any} spec */
export function scaffoldSej(spec) {
  const given = new Set((spec.given ?? []).map((/** @type {any} */ f) => f.name)),
    open = /** @type {string[]} */ ([]);
  const steps = (spec.calls ?? []).map((/** @type {any} */ c) => ({
    name: c.name,
    provider: c.provider,
    expression: {
      op: 'object',
      fields: Object.fromEntries(
        (c.takes ?? []).map((/** @type {string} */ f) => {
          if (given.has(f)) return [f, { op: 'path', path: f }];
          open.push('/steps/' + c.name + '/expression/fields/' + f);
          return [f, { op: 'literal', value: null }];
        }),
      ),
    },
  }));
  const outcomes = (spec.outcomes ?? []).map((/** @type {any} */ o) => ({
    id: o.id,
    classification: o.classification ?? null,
    when: { op: 'equals', left: { op: 'path', path: o.step + '.' + o.path }, right: { op: 'literal', value: o.is } },
  }));
  return { id: spec.id, ...(spec.intent ? { intent: spec.intent } : {}), given: spec.given ?? [], steps, outcomes, open };
}

/**
 * A step's edits applied to the SEJ sources on the screen (sej/contracts/sej-edit.schema.json): the world is the sources by key, and
 * each edit creates, scaffolds, writes, changes, removes, binds or drops one of them. Pure: the same world and edits give the same world,
 * so a scene's state at any step is its first world with every earlier step's edits applied, and what a step did is the world before
 * against the world after (js/sej-strip.js stripOfWorld).
 *
 *   applySejEdits(world, edits)   world: { [key]: source }; edits: an SEJ edit list → the next world
 */
const KEY = { steps: 'name', outcomes: 'id', given: 'name' };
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
    else if (e.scaffold) {
      const { open, ...s } = scaffoldSej(e.scaffold);
      next[k] = s;
    } else if (e.drop) delete next[k];
    else {
      const s = next[k];
      if (!s) throw Error('No source ' + k);
      if (e.given) upsert((s.given ??= []), 'name', e.given);
      else if (e.step) upsert((s.steps ??= []), 'name', e.step);
      else if (e.outcome) upsert((s.outcomes ??= []), 'id', e.outcome);
      else if (e.bind) {
        const st = (s.steps ?? []).find((/** @type {any} */ x) => x.name === e.bind.step);
        if (!st) throw Error('No step ' + e.bind.step + ' in ' + k);
        st.provider = e.bind.provider;
      } else if (e.remove) {
        const { items, i } = byNames(s, e.remove);
        items.splice(i, 1);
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
  }
  return next;
}
