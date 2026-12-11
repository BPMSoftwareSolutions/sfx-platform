// @ts-check
/**
 * The repair agent's engine. A finding (js/feature.js featureFindingsOf) becomes a repair by its recipe (data/repairs.json, contract
 * sej/contracts/repairs.schema.json): SEJ and spec edits (sej/contracts/sej-edit.schema.json), the same edits a person's screens make.
 * Before it is offered, a repair is proved: its edits applied to a copy of the world, the finding cleared, nothing new raised, and the
 * capability's fixtures still ending as they did. A recipe marked auto may then be approved for every capability at once; one that needs
 * words or a choice only a person can give is held for that person. Pure; the same in the browser and in Node. The owner, 2026-12-11: “the
 * agent can make repairs in a way that can look like RPA (robotic process automation) that the user can observe and approve (and
 * auto-approve mass changes).”
 *
 *   repairOf(finding, src, o)        the repair a finding's recipe makes → { rule, recipe, edits, held } (held: why a person must act, or null)
 *   proveRepair(world, key, edits, o) its edits tried on a copy → { world, before, after, cleared, raised, fixtures: { before, after }, holds }
 *   repairPlanOf(world, o)           every capability in the world: its findings, each finding's repair and proof → { items, byRule }
 *
 *   o: { recipes (data/repairs.json recipes), specs?: { [id]: spec } (the providers' own) }
 */
import { applySejEdits, fixtureRunOf } from './from-sej.js';
import { featureFindingsOf, featureOfSource } from './feature.js';

const P = (/** @type {string} */ path) => ({ op: 'path', path });
const L = (/** @type {any} */ value) => ({ op: 'literal', value });

/**
 * The edits each kind of recipe makes, from the finding and the source alone: a generic grammar, so a new rule needs a recipe in data, not
 * code. A kind that can't make its edits from what the data says answers `held` with why.
 */
const KINDS = {
  /** An outcome selected by the status its last call answers, as the estate picks it. */
  'select-by-status': (/** @type {any} */ f, /** @type {any} */ src) => {
    const call = [...(src.steps ?? [])].reverse().find((/** @type {any} */ s) => s.provider);
    return call ? { edits: [{ source: src.id, outcome: { id: f.vars.outcome, classification: (src.outcomes ?? []).find((/** @type {any} */ x) => x.id === f.vars.outcome)?.classification ?? null, when: { op: 'equals', left: P(call.name + '.status'), right: L(f.vars.outcome) } } }] } : { held: 'no-call' };
  },
  /** An outcome selected as its spec says decides it. */
  'select-from-spec': (/** @type {any} */ f, /** @type {any} */ src) => {
    const x = (src.feature?.outcomes ?? []).find((/** @type {any} */ y) => y.id === f.vars.outcome);
    return x?.decidedBy ? { edits: [{ source: src.id, outcome: { id: x.id, classification: x.classification ?? null, when: { op: 'equals', left: P(x.decidedBy.step + '.' + x.decidedBy.path), right: L(x.decidedBy.is) } } }] } : { held: 'undecided' };
  },
  /** Each field the spec says a call passes, sent from the input of the same name. */
  'send-field': (/** @type {any} */ f, /** @type {any} */ src) => {
    const st = (src.steps ?? []).find((/** @type {any} */ s) => s.name === f.vars.step);
    const fields = String(f.vars.fields).split(',').map((x) => x.trim()).filter(Boolean);
    const given = new Set((src.given ?? []).map((/** @type {any} */ g) => g.name));
    if (!st || st.expression?.op !== 'object' || fields.some((x) => !given.has(x))) return { held: 'no-input' };
    return { edits: fields.map((x) => ({ source: src.id, change: '/steps/' + st.name + '/expression/fields/' + x, to: P(x) })) };
  },
  /** An input the spec takes, added to the SEJ as the spec declares it. */
  'add-input': (/** @type {any} */ f, /** @type {any} */ src) => {
    const g = (src.feature?.input?.fields ?? []).find((/** @type {any} */ x) => x.name === f.vars.field);
    return g ? { edits: [{ source: src.id, given: { name: g.name, ...(g.type ? { type: g.type } : {}), ...(g.schema ? { schema: g.schema } : {}) } }] } : { held: 'no-field' };
  },
  /** A scenario named by the fixtures that end where it says, run virtually to know which. */
  'prove-scenario': (/** @type {any} */ f, /** @type {any} */ src, /** @type {any} */ o) => {
    const i = (src.feature?.scenarios ?? []).findIndex((/** @type {any} */ s) => s.title === f.vars.scenario);
    const sc = src.feature?.scenarios?.[i];
    const ends = (src.feature?.outcomes ?? []).map((/** @type {any} */ x) => x.id).filter((/** @type {string} */ id) => sc?.then.some((/** @type {string} */ t) => t.includes(id)));
    const labels = (src.examples ?? []).filter((/** @type {any} */ ex) => ends.includes(fixtureRunOf(src, ex, { world: o.world }).outcome)).map((/** @type {any} */ ex) => ex.label);
    return labels.length ? { edits: [{ source: src.id, change: '/feature/scenarios/' + i + '/fixtures', to: labels }] } : { held: 'no-fixture' };
  },
  /** A provider's own spec, scaffolded from the source it is kept as: what the SEJ settles, the rest left for its owner to say. */
  'spec-provider': (/** @type {any} */ f, /** @type {any} */ src, /** @type {any} */ o) => {
    const p = o.world?.[f.vars.provider];
    if (!p) return { held: 'no-source' };
    const blank = { id: p.id, title: p.intent ?? p.id, story: { as: '', want: '', soThat: '' }, input: { contract: p.id + '-request.v1', fields: [] }, event: { id: p.id + '-requested', responsibility: p.intent ?? p.id }, outcomes: [], providers: [], scenarios: [], levels: [] };
    return { edits: [{ source: p.id, feature: featureOfSource(blank, p) }], held: blank.story.as ? null : 'needs-story' };
  },
  /** A personal or health value sent to a model, redacted: each unredacted read of the field in the step's request becomes its digest. */
  'redact': (/** @type {any} */ f, /** @type {any} */ src) => {
    const st = (src.steps ?? []).find((/** @type {any} */ s) => s.name === f.vars.step);
    if (!st?.expression) return { held: 'no-input' };
    // An identifier is digested (it still joins, and says nothing); free text has only its personal details masked, so a model can still read
    // it: the field's schema says which (`x-redact`: digest, the default, or mask with the classes it masks, `x-redact-classes`).
    const schema = (src.given ?? []).find((/** @type {any} */ g) => g.name === f.vars.field)?.schema ?? {};
    const hide = (/** @type {any} */ x) => (schema['x-redact'] === 'mask' ? { op: 'redact', value: x, classes: schema['x-redact-classes'] ?? ['email', 'phone', 'name'] } : { op: 'sha256', value: x });
    const wrap = (/** @type {any} */ x, /** @type {boolean} */ under) => (x === null || typeof x !== 'object' ? x : Array.isArray(x) ? x.map((y) => wrap(y, under)) : x.op === 'path' && !under && (!x.from || x.from === 'input') && String(x.path ?? '').split('.')[0] === f.vars.field ? hide(x) : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === 'op' ? v : wrap(v, under || x.op === 'sha256' || x.op === 'redact')])));
    return { edits: [{ source: src.id, change: '/steps/' + st.name + '/expression', to: wrap(st.expression, false) }] };
  },
  /** Words only a person can give: what an outcome means, what a field is. The agent drafts them from the data; a person approves. */
  'say': () => ({ held: 'needs-words' }),
  /** A choice between the spec and the SEJ only a person can make: which one is right. The agent lays both out; a person decides. */
  'decide': () => ({ held: 'needs-decision' }),
};

/** @param {any} finding @param {any} src @param {{ recipes: any[], world?: any }} o */
export function repairOf(finding, src, o) {
  const recipe = o.recipes.find((r) => r.rule === finding.rule) ?? null;
  if (!recipe) return { rule: finding.rule, recipe: null, edits: [], held: 'no-recipe' };
  // A recipe may try several kinds in order: the first that makes its edits repairs it, else the last one's reason holds it.
  /** @type {any} */ let made = { held: 'no-kind' };
  for (const k of [].concat(recipe.kind)) { made = /** @type {any} */ (KINDS)[k]?.(finding, src, o) ?? { held: 'no-kind' }; if (made.edits?.length) break; }
  return { rule: finding.rule, recipe, edits: made.edits ?? [], held: made.held ?? null };
}

/** The findings of every capability that carries a spec, by its key. @param {any} world @param {{ specs?: any }} o */
const findingsIn = (world, o) => Object.fromEntries(Object.entries(world ?? {}).filter(([, s]) => s?.feature).map(([k, s]) => [k, featureFindingsOf(s.feature, s, { specs: o.specs })]));
/** Where each fixture of a source ends. @param {any} src @param {any} world */
const endsOf = (src, world) => Object.fromEntries((src?.examples ?? []).map((/** @type {any} */ ex) => [ex.label, fixtureRunOf(src, ex, { world }).outcome]));

/** @param {any} world @param {string} key @param {any[]} edits @param {{ specs?: any }} [o] */
export function proveRepair(world, key, edits, o = {}) {
  const next = applySejEdits(world, edits);
  const id = (/** @type {any} */ f) => f.rule + '|' + f.at;
  const before = findingsIn(world, o)[key] ?? [], after = findingsIn(next, o)[key] ?? [];
  const cleared = before.filter((f) => !after.some((g) => id(g) === id(f)));
  const raised = after.filter((f) => !before.some((g) => id(g) === id(f)));
  const fb = endsOf(world[key], world), fa = endsOf(next[key], next);
  const changed = Object.keys(fb).filter((l) => fb[l] !== fa[l]);
  return { world: next, before, after, cleared, raised, fixtures: { before: fb, after: fa, changed }, holds: cleared.length > 0 && !raised.length && !changed.length };
}

/**
 * Every capability's findings, each with its repair and the proof of it, and the totals by rule the batch view draws: how many were found,
 * how many a repair proves, how many of those its recipe lets be approved all at once, and how many wait for a person.
 * @param {any} world @param {{ recipes: any[], specs?: any }} o
 */
export function repairPlanOf(world, o) {
  const all = findingsIn(world, o);
  /** @type {any[]} */
  const items = [];
  for (const [key, found] of Object.entries(all)) {
    for (const f of found) {
      const r = repairOf(f, world[key], { ...o, world });
      const proof = r.edits.length ? proveRepair(world, key, r.edits, o) : null;
      items.push({ key, finding: f, repair: r, proof: proof ? { cleared: proof.cleared.length, raised: proof.raised.length, changed: proof.fixtures.changed, holds: proof.holds } : null, auto: !!(r.recipe?.auto && !r.held && proof?.holds) });
    }
  }
  /** @type {Record<string, { found: number, proved: number, auto: number, held: number }>} */
  const byRule = {};
  for (const it of items) {
    const b = (byRule[it.finding.rule] ??= { found: 0, proved: 0, auto: 0, held: 0 });
    b.found++;
    if (it.proof?.holds) b.proved++;
    if (it.auto) b.auto++;
    if (it.repair.held || !it.proof?.holds) b.held++;
  }
  return { items, byRule };
}
