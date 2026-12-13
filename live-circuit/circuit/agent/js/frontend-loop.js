// @ts-check
// The conversation owns admission and persistence. This harness only prepares questions and checks replies.
// It never sends code, examples, a rejected value or a model-supplied expression back in a question.
import { problems } from '../../contract-check.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { featureFindingsOf } from '../../sej/js/feature.js';
import { contracts } from './data.js';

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

/** Project only sentences onto the writer's feature structure. Keep the actual fixture links and provider steps.
 * @param {any} src @param {any} feature @param {any[]} examples */
function agrees(src, feature, examples) {
  const s = feature.specs[src.id], base = src.feature;
  if (!base || !keysMatch(s.outcomes, Object.fromEntries(src.outcomes.map((/** @type {any} */ o) => [o.id, true])))) return false;
  const scenarios = s.scenarios.map((/** @type {any} */ sc) => {
    const { ends, then, ...words } = sc;
    const original = base.scenarios.find((/** @type {any} */ x) => x.id === sc.id);
    if (!original || !original.fixtures.every((/** @type {string} */ label) => examples.some((f) => f.label === label && f.expect.outcome === ends))) return null;
    return { ...words, then: [original.then[0], ...(then ?? [])], fixtures: original.fixtures };
  });
  if (scenarios.includes(null) || !same(scenarios.map((/** @type {any} */ x) => x.id), base.scenarios.map((/** @type {any} */ x) => x.id))) return false;
  const spec = {
    ...base, title: s.title, purpose: s.purpose, story: s.story, status: feature.status, scenarios,
    event: { ...base.event, responsibility: s.responsibility },
    input: { ...base.input, fields: base.input.fields.map((/** @type {any} */ x) => ({ ...x, says: s.input[x.name] })) },
    outcomes: base.outcomes.map((/** @type {any} */ x) => ({ ...x, says: s.outcomes[x.id] })),
    levels: s.levels.map((/** @type {any} */ x) => ({ ...x, baseline: feature.baseline })),
  };
  return !featureFindingsOf(spec, { ...src, examples }).length;
}

/** The first failed check is the only feedback. The original reading and writing stay immutable.
 * @param {any} turn @param {{sources: Record<string, any>, holes: any[], original: any, mechanics: any, fixtures: any[], privateValue?: (x: any) => boolean}} o
 */
export function checkTurn(turn, o) {
  const schema = contracts.get('frontend/contracts/frontend-turn.schema.json');
  if (problems(schema, turn).length) return 'contract';
  const { names, types, feature, failures, holes } = turn;
  const allowed = operators(o.mechanics);
  const forbidden = (/** @type {any} */ x) => x && typeof x === 'object' &&
    (Object.hasOwn(x, 'provider') || Object.hasOwn(x, 'steps') || Object.hasOwn(x, 'views') ||
     (Object.hasOwn(x, 'op') && !allowed.has(x.op)));
  if (contains([names, types, feature], (x) => typeof x?.op === 'string') ||
      contains([failures, holes], forbidden)) return 'form';
  const writing = o.sources, expected = /** @type {Record<string, string>} */ ({}), calls = new Set();
  if (!keysMatch(types, writing) || !keysMatch(feature.specs, writing)) return 'part';
  for (const [id, src] of Object.entries(writing)) {
    const fields = Object.fromEntries(src.given.map((/** @type {any} */ g) => [g.name, g.type]));
    if (!same(types[id], fields) || !keysMatch(feature.specs[id].input, fields)) return 'part';
    for (const x of src.outcomes) if (x.classification === 'success') expected[id + '#done'] = x.id;
    for (const step of src.steps) if (step.provider) {
      const request = Object.keys(step.expression?.fields ?? {});
      const key = request.length === 1 ? step.provider + '.' + request[0] : step.provider;
      const descriptor = src.feature.providers.find((/** @type {any} */ p) => p.step === step.name && p.id === step.provider);
      const proposed = Object.hasOwn(feature.providers, key) && feature.providers[key];
      if (!descriptor || !proposed || proposed.kind !== descriptor.kind || proposed.spec !== descriptor.spec) return 'part';
      calls.add(key);
    }
  }
  if (!same(names, expected) || !same(Object.keys(feature.providers).sort(), [...calls].sort())) return 'part';
  const at = (/** @type {any} */ x) => [x.line, x.kind];
  if (!same(holes.map(at), o.holes.map(at))) return 'part';
  const crashes = Object.values(writing).flatMap((src) => src.outcomes
    .filter((/** @type {any} */ x) => x.classification === 'failure' && !Object.values(o.original.throws ?? {}).includes(x.id))
    .map((/** @type {any} */ x) => ({ source: src.id, id: x.id, when: x.when })));
  const sort = (/** @type {any[]} */ list) => list.map((x) => canonical({ source: x.source, id: x.id, when: x.when })).sort();
  if (!same(sort(crashes), sort(failures))) return 'part';
  for (const src of Object.values(writing)) {
    if (!agrees(src, feature, o.fixtures.filter((f) => f.source === src.id))) return 'spec';
  }
  if (contains(turn, sensitive) || (o.privateValue && contains(turn, o.privateValue))) return 'classified';
  return null;
}

/** One admitted conversation, no automatic runs on open. A repeated reply stops even when rejected.
 * @param {any} context @param {(given: any) => Promise<any>} ask
 */
export async function rounds(context, ask) {
  const { reading, sources, holes } = context;
  const given = {
    counts: { detections: reading.found.length, plain: reading.plain, model: reading.model.length },
    holes: holes.map((/** @type {any} */ x) => ({ line: x.line, kind: x.kind })),
    outline: map(sources, (s) => ({ inputs: s.given.map((/** @type {any} */ x) => x.name),
      outcomes: s.outcomes.map((/** @type {any} */ x) => x.id) })),
  };
  if (contains(given, sensitive) || (context.privateValue && contains(given, context.privateValue))) return { failed: 'classified' };
  let previous, failed = null;
  for (;;) {
    const turn = await ask({ ...structuredClone(given), failed });
    failed = checkTurn(turn, context);
    const signature = sha256(canonical(turn));
    if (signature === previous) return failed ? { failed } : { turn };
    previous = signature;
  }
}
