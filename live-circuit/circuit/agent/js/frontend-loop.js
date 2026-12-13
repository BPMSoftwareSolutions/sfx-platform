// @ts-check
// The conversation owns admission and persistence. The reader supplies executable forms. The harness projects the checked model share.
// It never sends code, examples, a rejected value or a model-supplied expression back in a question.
import { problems } from '../../contract-check.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { contracts as sejContracts } from '../../sej/js/data.js';
import { featureFindingsOf, featureOfSource } from '../../sej/js/feature.js';
import { contracts, W } from './data.js';

/** @param {any} record @param {(v: any, k: string) => any} fn */
const map = (record, fn) => Object.fromEntries(Object.entries(record).map(([key, v]) => [key, fn(v, key)]));
/** @param {any} a @param {any} b */
const same = (a, b) => canonical(a) === canonical(b);
/** @param {any} a @param {any} b */
const keysMatch = (a, b) => same(Object.keys(a).sort(), Object.keys(b).sort());

/** Split the module's accepted answers into the turn contract. @param {any} model */
export function turnOf(model) {
  const { names, providers, status, baseline, specs, failures, holes = [] } = model;
  const types = map(specs, (s) => map(s.input, (x) => x.type));
  const sentences = map(specs, (s) => ({ ...s, input: map(s.input, (x) => x.says) }));
  return { names, types, feature: { status, baseline, providers, specs: sentences }, failures, holes };
}

/** @param {any} v @param {(x: any) => boolean} bad @returns {boolean} */
function contains(v, bad) {
  if (bad(v)) return true;
  return !!v && typeof v === 'object' && Object.entries(v).some(([key, x]) => bad(key) || contains(x, bad));
}

/** The permitted expressions come from the mapping authority. A directive is not an operator.
 * @param {any} mechanics */
function operators(mechanics) {
  const ops = new Set(mechanics.reads.flatMap((/** @type {any} */ r) => r.op));
  contains(mechanics.writes.rules, (x) => { if (typeof x?.op === 'string') ops.add(x.op); return false; });
  return ops;
}

/** @param {any} x */
const sensitive = (x) => !!x && typeof x === 'object' && (
  !!x['x-classification'] || !!x.schema?.['x-classification'] ||
  Object.keys(x).some((key) => /^(secret|credential|password|token|classified)(value)?$/i.test(key))
);

/** The host request and the spec it links to come from the writing, never the reply.
 * @param {any} step @param {any} mechanics */
function providerOf(step, mechanics) {
  const id = step.provider, takes = Object.keys(step.expression?.fields ?? {});
  const key = takes.length === 1 ? id + '.' + takes[0] : id;
  const draw = mechanics.writes.boundary.view?.draw?.provider;
  return { key, id, step: step.name, takes, ...(id === draw ? { kind: 'capability', spec: id } : { kind: 'platform' }) };
}

/** Project a new spec from the rule-written source, including when no scene exists.
 * A title can distinguish multiple recorded scenarios reaching the same outcome.
 * @param {any} src @param {any} feature @param {any} context */
function specOf(src, feature, context) {
  const { id } = src, s = feature.specs[id];
  const examples = (context.fixtures ?? []).filter((/** @type {any} */ f) => f.source === id);
  const outcomes = src.outcomes.map((/** @type {any} */ o) => ({ id: o.id, says: s.outcomes[o.id] }));
  if (!same(outcomes.map((/** @type {any} */ o) => o.id).sort(), Object.keys(s.outcomes).sort())) return null;
  const scenarios = s.scenarios.map((/** @type {any} */ sc) => {
    const { ends, then, ...words } = sc;
    const multiple = s.scenarios.some((/** @type {any} */ other) => other !== sc && other.ends === ends);
    const fixtures = examples.filter((/** @type {any} */ f) => f.expect.outcome === ends && (!multiple || f.label === sc.title))
      .map((/** @type {any} */ f) => f.label);
    return { ...words, then: ['it ends ' + ends, ...(then ?? [])], fixtures };
  });
  if (src.feature && !same(src.feature.scenarios.map((/** @type {any} */ x) => [x.id, x.fixtures]),
      scenarios.map((/** @type {any} */ x) => [x.id, x.fixtures]))) return null;
  if (new Set(scenarios.map((/** @type {any} */ sc) => sc.id)).size !== scenarios.length ||
      !same([...new Set(s.scenarios.map((/** @type {any} */ sc) => sc.ends))].sort(), Object.keys(s.outcomes).sort())) return null;
  const providers = src.steps.filter((/** @type {any} */ st) => st.provider).map((/** @type {any} */ st) => {
    const { key, ...provider } = providerOf(st, context.mechanics);
    return { ...provider, says: feature.providers[key].says };
  });
  const spec = featureOfSource({
    id, title: s.title, purpose: s.purpose, story: s.story, status: feature.status, scenarios, providers, outcomes,
    event: { id: id + '-requested', responsibility: s.responsibility },
    input: { contract: id + '-request.v1', fields: Object.entries(s.input).map(([name, says]) => ({ name, says })) },
    outcomeContract: id + '-result.v1',
    levels: s.levels.map((/** @type {any} */ x) => ({ ...x, baseline: feature.baseline })),
  }, src);
  if (problems(sejContracts.get('contracts/feature-spec.schema.json'), spec).length ||
      featureFindingsOf(spec, { ...src, examples }).length) return null;
  return spec;
}

/** Validate against the bare writing before passing even the restricted model share to the reader.
 * @param {any} turn @param {any} o */
function preflight(turn, o) {
  const schema = contracts.get('frontend/contracts/frontend-turn.schema.json');
  if (problems(schema, turn).length) return 'contract';
  const { names, types, feature, failures, holes } = turn;
  const allowed = operators(o.mechanics);
  const forbidden = (/** @type {any} */ x) => x && typeof x === 'object' &&
    (['provider', 'steps', 'views', 'bindings', 'target'].some(k => Object.hasOwn(x, k)) ||
     (Object.hasOwn(x, 'op') && !allowed.has(x.op)));
  if (contains([names, types, feature], (x) => typeof x?.op === 'string') ||
      contains([failures, holes], forbidden)) return 'form';
  const writing = o.sources, calls = new Set(), slots = new Set();
  if (!keysMatch(types, writing) || !keysMatch(feature.specs, writing)) return 'part';
  for (const [id, src] of Object.entries(writing)) {
    const fields = Object.fromEntries(src.given.map((/** @type {any} */ g) => [g.name, g.type]));
    if (!keysMatch(types[id], fields) || !keysMatch(feature.specs[id].input, fields)) return 'part';
    for (const x of src.outcomes) {
      if (x.classification === 'success') {
        slots.add(id + '#done');
        if (!Object.hasOwn(names, id + '#done')) return 'part';
      }
      for (const [message, name] of Object.entries(o.original.throws ?? {}))
        if (x.classification === 'failure' && x.id === name) slots.add(id + '#' + message);
    }
    for (const step of src.steps) if (step.provider) {
      const { key, kind, spec } = providerOf(step, o.mechanics);
      const proposed = Object.hasOwn(feature.providers, key) && feature.providers[key];
      if (!proposed || proposed.kind !== kind || proposed.spec !== spec) return 'part';
      if (src.feature && !src.feature.providers.some((/** @type {any} */ p) =>
        p.id === step.provider && p.step === step.name && p.kind === kind && p.spec === spec)) return 'part';
      calls.add(key);
    }
  }
  if (Object.keys(names).some(k => !slots.has(k)) || !same(Object.keys(feature.providers).sort(), [...calls].sort())) return 'part';
  const at = (/** @type {any} */ x) => [x.line, x.kind ?? x.node];
  if (!same(holes.map(at), o.holes.map(at))) return 'part';
  const declared = new Set();
  for (const f of failures) {
    const key = f.source + '#' + f.id;
    if (!Object.hasOwn(writing, f.source) || declared.has(key) || Object.values(o.original.throws ?? {}).includes(f.id) ||
        names[f.source + '#done'] === f.id) return 'part';
    declared.add(key);
  }
  return null;
}

/** @param {any} turn @param {any} o */
function project(turn, o) {
  const { names, types, feature, failures } = turn;
  const sources = /** @type {Record<string, any>} */ ({});
  for (const [id, src] of Object.entries(o.sources)) {
    const fields = Object.fromEntries(src.given.map((/** @type {any} */ g) => [g.name, g.type]));
    if (!same(types[id], fields)) return { failed: 'part' };
    for (const x of src.outcomes)
      if (x.classification === 'success' && names[id + '#done'] !== x.id) return { failed: 'part' };
    for (const [message, name] of Object.entries(o.original.throws ?? {})) {
      const key = id + '#' + message;
      if (Object.hasOwn(names, key) && names[key] !== name) return { failed: 'part' };
    }
  }
  const crashes = Object.values(o.sources).flatMap((src) => src.outcomes
    .filter((/** @type {any} */ x) => x.classification === 'failure' && !Object.values(o.original.throws ?? {}).includes(x.id))
    .map((/** @type {any} */ x) => ({ source: src.id, id: x.id, when: x.when })));
  const sort = (/** @type {any[]} */ list) => list.map((x) => canonical({ source: x.source, id: x.id, when: x.when })).sort();
  if (!same(sort(crashes), sort(failures))) return { failed: 'part' };
  for (const [id, src] of Object.entries(o.sources)) {
    const spec = specOf(src, feature, o);
    if (!spec) return { failed: 'spec' };
    const { feature: previous, examples, ...executable } = src;
    sources[id] = { ...executable, feature: spec };
  }
  return { sources };
}

/** @param {any} v @param {any} context */
const classified = (v, context) => contains(v, sensitive) || (context.privateValue && contains(v, context.privateValue));

/** The first failed check is the only feedback. @param {any} turn @param {any} o */
export function checkTurn(turn, o) {
  return preflight(turn, o) ?? project(turn, o).failed ?? (classified(turn, o) ? 'classified' : null);
}

/** One admitted conversation, no automatic runs on open. Only a changed answer needs checking.
 * @param {any} context @param {(given: any) => Promise<any>} ask @param {(turn: any) => Promise<any>} review */
async function converse(context, ask, review) {
  const { reading, sources, holes, mechanics } = context;
  if (!Number.isSafeInteger(reading.plain) || holes.some((/** @type {any} */ x) =>
    !Number.isSafeInteger(x.line) || typeof (x.kind ?? x.node) !== 'string' ||
    !/^[A-Za-z][A-Za-z0-9]*$/.test(x.kind ?? x.node))) return { failed: 'reading' };
  const given = {
    counts: { detections: reading.found.length, plain: reading.plain, model: reading.model.length },
    holes: holes.map((/** @type {any} */ x) => ({ line: x.line, kind: x.kind ?? x.node })),
    outline: map(sources, (s) => ({ inputs: s.given.map((/** @type {any} */ x) => x.name),
      success: s.outcomes.find((/** @type {any} */ x) => x.classification === 'success')?.id,
      outcomes: s.outcomes.map((/** @type {any} */ x) => x.id),
      providers: s.steps.filter((/** @type {any} */ step) => step.provider)
        .map((/** @type {any} */ step) => providerOf(step, mechanics)) })),
  };
  if (classified(given, context)) return { failed: 'classified' };
  let previous, result;
  for (;;) {
    const turn = await ask({ ...structuredClone(given), failed: result?.failed ?? null });
    if (turn === undefined) return { failed: 'unavailable' };
    const signature = sha256(canonical(turn));
    if (signature === previous) return result;
    previous = signature;
    result = await review(turn);
    if (result.failed === 'reading') return result;
  }
}

/** @param {any} context @param {(given: any) => Promise<any>} ask */
export async function rounds(context, ask) {
  return converse(context, ask, async (turn) => {
    const failed = checkTurn(turn, context);
    return failed ? { failed } : { turn };
  });
}

/** The caller owns admission. Bind every writing to one selected authority, file and revision.
 * Only the rule reader sees the file. The model receives the outline through converse.
 * @param {any} selection @param {(request: any) => Promise<any>} read @param {(given: any) => Promise<any>} ask */
export async function generate(selection, read, ask) {
  const { file, digest, revision, authority, mechanics, fixtures, privateValue } = selection;
  const command = W.commands.commands.find((/** @type {any} */ c) => c.reads?.includes('.js')).id;
  /** @param {any} model */
  async function write(model) {
    const answer = await read({ file, digest, frontend: { revision, includeSource: false, model } });
    const w = answer?.written;
    if (answer?.status === 'REFUSED' && answer.code === 'INVALID_MODEL_SHARE') return { failed: 'form' };
    if (answer?.contractId !== 'agent-occurrence.v1' || answer.command !== command || answer.status !== 'WRITTEN' ||
        answer.code !== null || answer.file !== file || !digest || answer.reading?.digest !== digest ||
        !authority?.canonical || !same(answer.authority, authority) || !w || w.n !== revision || Object.hasOwn(answer, 'source') ||
        !Array.isArray(answer.reading.found) || !Array.isArray(answer.reading.model) ||
        !w.sources || !w.trace || !keysMatch(w.sources, w.trace) || !Array.isArray(w.holes) ||
        (!Object.keys(w.sources).length && !w.holes.length) || !w.original || !w.app) return { failed: 'reading' };
    for (const [id, src] of Object.entries(/** @type {Record<string, any>} */ (w.sources))) {
      if (src?.id !== id || Object.hasOwn(src, 'feature') || Object.hasOwn(src, 'examples') ||
          !Array.isArray(w.trace[id]) || (!w.trace[id].length && Object.hasOwn(model.types, id)) ||
          !w.trace[id].every((/** @type {any} */ t) => ['rule', 'read', 'plain', 'model'].includes(t?.by)) ||
          problems(sejContracts.get('contracts/sej-source.schema.json'), src).length) return { failed: 'reading' };
    }
    return answer;
  }
  const first = await write({ names: {}, types: {}, failures: [] });
  if (first.failed) return first;
  const context = { ...first.written, reading: first.reading, mechanics, fixtures, privateValue };
  /** @type {any} */
  let answer;
  let last = '';
  return converse(context, ask, async (turn) => {
    const failed = preflight(turn, context);
    if (failed) return { failed };
    if (classified(turn, context)) return { failed: 'classified' };
    if (context.holes.length) return { failed: 'holes', holes: turn.holes };
    const { names, types, failures } = turn;
    const share = { names, types, failures }, key = sha256(canonical(share));
    if (last !== key) {
      answer = await write(share);
      last = key;
      if (!answer.failed) {
        if (!same(answer.reading, first.reading) || !keysMatch(answer.written.sources, context.sources) || answer.written.holes.length)
          return { failed: 'reading' };
        if (typeof fixtures === 'function') context.fixtures = await fixtures(answer);
      }
    }
    if (answer.failed) return answer;
    const { written, reading } = answer;
    const result = project(turn, { ...context, ...written });
    if (result.failed) return result;
    return { turn, reading, written: { ...written, sources: result.sources } };
  });
}
