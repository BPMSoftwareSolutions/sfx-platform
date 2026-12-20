// The verifier tested on its own (the audit of December 20, item 15): seeded faults in the SEJ the API catalogue keeps, and the rate
// at which Verify's derived obligations catch each kind before a person reads an example. The rate is a baseline: the owner sets the
// target. Printed per operator and per obligation kind that caught it.
//   node --import ./tools/frontend-kernel/register.mjs tools/verification/mutants.mjs
import { readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { inspectionOf } from '../../live-circuit/circuit/sej/js/inspection.js';
import { verificationOf, obligationStandingOf } from '../../live-circuit/circuit/sej/js/verify-circuit.js';

const D = JSON.parse(readFileSync(new URL('../../live-circuit/circuit/sej/data/dispositions.json', import.meta.url), 'utf8'));

/** Every obligation of a circuit, each run, as where it stands: its kind, the step it is about by position, its disposition or why it
 * claims nothing, and whether it carries a witness. @param {any} source */
export function standingOf(source) {
  const v = verificationOf(inspectionOf({ source }));
  if (!v) return [];
  const ran = new Set(v.obligations.map((/** @type {any} */ o) => o.id));
  const at = (/** @type {any} */ ob) => (ob.step ? String(source.steps.findIndex((/** @type {any} */ s) => s.name === ob.step)) : '');
  return obligationStandingOf(v, ran).map((x) => ({ kind: x.ob.kind, at: at(x.ob), disposition: x.disposition ?? null,
    reason: x.disposition ? null : /** @type {any} */ (x.result)?.reason ?? null, witness: !!(/** @type {any} */ (x.result)?.witness) }))
    .sort((a, b) => (a.kind + '|' + a.at).localeCompare(b.kind + '|' + b.at));
}

/**
 * A circuit with every step renamed, and every read of a step and every example's answer for one renamed with it. A read names a step
 * only once that step has run: before it, the same name is the input's (a step's value shadows an input of its name for the steps
 * after it, and for the outcomes). @param {any} source @param {(name: string) => string} f
 */
export function renamed(source, f) {
  const names = source.steps.map((/** @type {any} */ s) => s.name), head = (/** @type {string} */ p) => p.split('.')[0];
  /** @param {Set<string>} ran @returns {(x: any) => any} */
  const within = (ran) => {
    /** @param {any} x @returns {any} */
    const walk = (x) => {
      if (Array.isArray(x)) return x.map(walk);
      if (!x || typeof x !== 'object') return x;
      if (x.op === 'path' && !x.from && typeof x.path === 'string' && ran.has(head(x.path))) return { ...x, path: [f(head(x.path)), ...x.path.split('.').slice(1)].join('.') };
      return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, walk(v)]));
    };
    return walk;
  };
  const s = structuredClone(source), all = new Set(names);
  return { ...s, steps: s.steps.map((/** @type {any} */ st, /** @type {number} */ i) => ({ ...within(new Set(names.slice(0, i)))(st), name: f(st.name) })), outcomes: within(all)(s.outcomes),
    examples: (s.examples ?? []).map((/** @type {any} */ e) => ({ ...e, answers: Object.fromEntries(Object.entries(e.answers ?? {}).map(([k, v]) => [all.has(k) ? f(k) : k, v])) })) };
}

/** Each seeded fault of a circuit: the operator, where, and the circuit with it. @param {any} source */
export function* mutantsOf(source) {
  const copy = () => structuredClone(source);
  // Two outcomes' guards exchanged.
  for (let i = 0; i + 1 < source.outcomes.length; i++) {
    const s = copy();
    [s.outcomes[i].when, s.outcomes[i + 1].when] = [s.outcomes[i + 1].when, s.outcomes[i].when];
    yield { operator: 'outcome-guards-exchanged', at: `${source.outcomes[i].id}/${source.outcomes[i + 1].id}`, source: s };
  }
  // A literal an outcome's guard compares with, changed.
  for (const [i, o] of source.outcomes.entries()) {
    const json = JSON.stringify(o.when ?? null), m = json.match(/"op":"literal","value":"([^"]*)"/);
    if (!m) continue;
    const s = copy();
    s.outcomes[i].when = JSON.parse(json.replace(m[0], `"op":"literal","value":"${m[1]}-seeded"`));
    yield { operator: 'guard-literal-changed', at: o.id, source: s };
  }
  // A step's guard taken away.
  for (const [i, st] of source.steps.entries()) {
    if (!st.when) continue;
    const s = copy();
    delete s.steps[i].when;
    yield { operator: 'step-guard-removed', at: st.name, source: s };
  }
  // A field a provider's request passes, renamed.
  for (const [i, st] of source.steps.entries()) {
    const k = st.provider && st.expression?.op === 'object' ? Object.keys(st.expression.fields ?? {})[0] : null;
    if (!k) continue;
    const s = copy(), f = s.steps[i].expression.fields;
    s.steps[i].expression.fields = Object.fromEntries(Object.entries(f).map(([x, v]) => [x === k ? `${k}Seeded` : x, v]));
    yield { operator: 'request-field-renamed', at: `${st.name}.${k}`, source: s };
  }
  // A comparison's sides exchanged.
  for (const [i, st] of source.steps.entries()) {
    const json = JSON.stringify(st.expression ?? null);
    if (!json.includes('"op":"greater-than"')) continue;
    const s = copy();
    /** @param {any} x @returns {any} */
    const flip = (x) => (Array.isArray(x) ? x.map(flip) : x && typeof x === 'object' ? (x.op === 'greater-than' ? { ...x, left: flip(x.right), right: flip(x.left) } : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, flip(v)]))) : x);
    s.steps[i].expression = flip(s.steps[i].expression);
    yield { operator: 'comparison-flipped', at: st.name, source: s };
  }
}

/** The baseline over the kept SEJ: per operator, how many were seeded and how many some obligation caught, and by which kind. */
export function baseline() {
  const dir = new URL('../../live-circuit/circuit/api-catalogue/data/sej/', import.meta.url), failing = new Set(D.failing);
  const kept = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')));
  /** @type {Record<string, { seeded: number, caught: number, by: Record<string, number>, missed: string[] }>} */ const rows = {};
  for (const source of kept) {
    const before = new Map(standingOf(source).map((x) => [x.kind + '|' + x.at, x.disposition]));
    for (const m of mutantsOf(source)) {
      const r = (rows[m.operator] ??= { seeded: 0, caught: 0, by: {}, missed: [] });
      r.seeded++;
      const kinds = [...new Set(standingOf(m.source).filter((x) => failing.has(x.disposition) && !failing.has(before.get(x.kind + '|' + x.at) ?? '')).map((x) => x.kind))];
      if (kinds.length) { r.caught++; for (const k of kinds) r.by[k] = (r.by[k] ?? 0) + 1; } else r.missed.push(`${source.id} ${m.at}`);
    }
  }
  return rows;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const rows = baseline();
  for (const [op, r] of Object.entries(rows)) console.log(`${op}: ${r.caught} of ${r.seeded} caught${Object.keys(r.by).length ? ' (' + Object.entries(r.by).map(([k, n]) => `${k} ${n}`).join(', ') + ')' : ''}${r.missed.length ? `; missed: ${r.missed.join('; ')}` : ''}`);
}
