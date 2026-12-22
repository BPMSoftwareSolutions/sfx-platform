// @ts-check
// A review name belongs to one writing. The engine still selects, lights and follows the original part keys.
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { opFits } from '../../workbench/js/draw.js';

/** @param {any} source */
export const sourceKey = (source) => sha256(canonical(source));

/** @type {WeakMap<object, string>} */
const found = new WeakMap();

/** Only retained model answers are used. An edit without a matching answer gets no old interpretation.
 * @param {any} D @param {any} src */
export function retainedCaptionOf(D, src) {
  const c = D.meaning.captions[src.id];
  if (!c) return null;
  // A changed draft creates a new source. Painting each step of the same revision reuses its digest.
  if (!found.has(src)) found.set(src, sourceKey(src));
  return c.versions.includes(found.get(src)) ? c : null;
}

/** A drawing projection. Never put the presentation strings into an operation, port, SEJ path or digest used for execution.
 * @param {any} D @param {any} src @param {any} lay @param {any} [reading] */
export function namedLayout(D, src, lay, reading) {
  const C = reading ?? retainedCaptionOf(D, src), W = D.meaning.words;
  const labels = C?.labels ?? Object.fromEntries(Object.entries(C?.steps ?? {}).map(([id, pair]) => [id, /** @type {any} */ (pair)[0]]));
  const suffix = D.X.D.sej.derives.requestSuffix;
  const names = new Set(src.steps.map((/** @type {any} */ s) => s.name));
  const bySlot = new Map();
  const operations = new Map();
  for (const p of lay.parts) if (p.kind === 'operation') {
    const request = !names.has(p.key) && p.key.endsWith(suffix);
    const id = request ? p.key.slice(0, -suffix.length) : p.key;
    const label = C?.forms?.[id]?.find((/** @type {string} */ x) => opFits(x, p.w)) ?? C?.forms?.[id]?.at(-1) ?? labels[id] ?? W.unresolved;
    const hint = request ? C?.requests?.[id] ?? label : label;
    operations.set(p.t, { ...p, item: { ...p.item, name: hint, ...(request && !C?.requests?.[id] ? { calls: null, slot: W.request } : { slot: null }) } });
    if (p.item.slot) bySlot.set(p.item.slot, hint);
  }
  return { ...lay, parts: lay.parts.map((/** @type {any} */ p) => operations.get(p.t) ??
    (p.kind === 'slot' && bySlot.has(p.key) ? { ...p, item: { ...p.item, id: bySlot.get(p.key) } } : p)) };
}

/** @type {WeakMap<object, any>} */
const readings = new WeakMap();
/**
 * What a reviewer reads for one circuit of an inspection: the interpretation where one is current; each step it doesn't name described
 * by what it does, read off its SEJ (data/inspect.json known), its purpose left unknown; an interpretation reviewed on another writing kept
 * with its earlier wording and marked stale (Needs review). Nothing here infers: a missing name is never guessed.
 * @param {any} D @param {any} I an inspection @param {string} id a circuit of it
 * Its purpose groups too: each a run of steps in the circuit's order (from, to), with the label and the sentence a reviewer reads for it.
 * Whether it is current is worked out against the writing shown (a newer pair writes some circuits differently).
 * @returns {{ title: string, purpose: string, steps: Record<string, [string, string]>, forms: Record<string, string[]>, requests?: Record<string, string>, unknown: Set<string>, stale: boolean, interpreted: boolean, bound: boolean, groups: { id: string, label: string, says: string, steps: string[] }[] }}
 */
export function interpretationOf(D, I, id) {
  // A pair's own interpretation of a circuit: of a circuit only that writing has (a boundary's new circuit), whole; of one it writes
  // differently, the names of its own steps and the digest it was inferred on, so it reads as current there.
  const px = I.pair ? D.meaning.inspections[I.id]?.pairs?.[I.pair]?.circuits[id] ?? null : null;
  const x = (px?.title ? px : D.meaning.inspections[I.id]?.circuits[id]) ?? null, c = I.circuits.find((/** @type {any} */ y) => y.id === id), K = D.inspect.known;
  const cached = readings.get(c);
  if (cached && cached.inspection === D.meaning.inspections[I.id] && cached.x === x && cached.key === I.key) return cached.out;
  /** @type {Record<string, [string, string]>} */ const steps = Object.create(null);
  /** @type {Record<string, string[]>} */ const forms = Object.create(null);
  const unknown = new Set();
  // An interpretation names code: in another writing of the same code (a design case, a newer pair) a step takes the name of the step
  // read from the same range by the same form; a step only that writing has takes its pair's own interpretation, where one names it.
  const base = I.base?.circuits.find((/** @type {any} */ y) => y.id === id), byCode = new Map((base?.trace ?? []).map((/** @type {any} */ t) => [`${t.span}|${t.form}`, t.at]));
  const own = { ...(I.pair ? D.meaning.inspections[I.id]?.pairs?.[I.pair]?.circuits[id]?.steps ?? {} : {}), ...(I.variant ? D.meaning.inspections[I.id]?.variants?.[I.variant]?.circuits[id]?.steps ?? {} : {}) };
  const spanOf = (/** @type {number[]} */ sp) => (I.toBase ? sp.map((/** @type {number} */ o, /** @type {number} */ i) => (i ? (I.toBase(o - 1) ?? NaN) + 1 : I.toBase(o))) : sp);
  const nameOf = (/** @type {any} */ s) => { if (!base) return s.name; const t = c.trace.find((/** @type {any} */ y) => y.at === s.name); return (t?.span && byCode.get(`${spanOf(t.span)}|${t.form}`)) ?? (s.name === 'answer' ? 'answer' : null); };
  for (const s of c.source.steps) {
    const was = nameOf(s), p = own[s.name] ?? (was ? x?.steps[was] : null);
    if (p) steps[s.name] = p;
    else { const f = knownOf(D, I, c, s); steps[s.name] = [f[0], K.says]; forms[s.name] = f; unknown.add(s.name); }
  }
  const digest = sha256(canonical(c.source)), current = !!x && (x.basis === digest || px?.basis === digest), names = c.source.steps.map((/** @type {any} */ s) => s.name);
  const back = new Map(c.source.steps.map((/** @type {any} */ s) => [nameOf(s), s.name]));
  // A purpose's end the writing no longer has (its code now run from a call, at a boundary) is the step whose code holds the end's code.
  const covering = (/** @type {string} */ n) => {
    const t = base?.trace.find((/** @type {any} */ y) => y.at === n); if (!t?.span) return -1;
    const sp = spanOf(t.span), h = c.trace.filter((/** @type {any} */ y) => y.span && y.span[0] <= sp[0] && sp[1] <= y.span[1]).sort((/** @type {any} */ a, /** @type {any} */ b) => (a.span[1] - a.span[0]) - (b.span[1] - b.span[0]))[0];
    return h ? names.indexOf(h.at) : -1;
  };
  const at = (/** @type {string} */ n) => { const i = names.indexOf(back.get(n) ?? n); return i >= 0 ? i : covering(n); };
  const groups = (x?.groups ?? []).map((/** @type {any} */ g) => ({ id: g.id, label: g.label, ...(g.short ? { short: g.short } : {}), says: g.says, steps: at(g.from) >= 0 ? names.slice(at(g.from), at(g.to) + 1) : [] })).filter((/** @type {any} */ g) => g.steps.length);
  const out = { title: x?.title ?? c.says, purpose: x?.purpose ?? K.says, steps, forms, ...(current && x.requests ? { requests: x.requests } : {}), unknown, stale: !!x && !current, interpreted: !!x, bound: current || (!!base && !!x && x.basis === sha256(canonical(base.source))), groups };
  readings.set(c, { inspection: D.meaning.inspections[I.id], x, key: I.key, out });
  return out;
}
/**
 * A step described by what it does: its kind, or the page action it calls, and what it names, in each form from the longest (data/inspect.json
 * known: steps, then short, then the name alone); a part of the circuit draws the first it holds whole. @param {any} D @param {any} I @param {any} c @param {any} s
 */
export function knownOf(D, I, c, s) {
  const K = D.inspect.known, stem = s.name.replace(/-\d+$/, '');
  const action = Object.entries(D.reader.host).find(([, v]) => v === stem)?.[0], kind = action ?? Object.entries(D.reader.stems).find(([, v]) => v === stem)?.[0] ?? stem;
  const f = s.expression?.fields ?? {}, t = c.trace.find((/** @type {any} */ x) => x.at === s.name);
  const target = I.circuits.find((/** @type {any} */ y) => y.id === (s.runs ?? f.circuit));
  if (kind === 'bind' && !target && typeof f.port === 'string') return [K.steps.port.replace('{name}', f.port), f.port];
  const name = kind === 'let' ? boundName(I, t) ?? K.item : typeof f.name === 'string' ? f.name : K.item;
  return [...new Set([K.steps[kind] ?? kind, K.short[kind], '{name}'].filter(Boolean).map((x) => x.replace('{name}', name).replace('{circuit}', target?.says ?? '').replace('{line}', String(target?.line ?? ''))))];
}
/** The name a binding step keeps, read off the code it was written from, where that code names one. @param {any} I @param {any} t */
function boundName(I, t) {
  if (!t?.span) return null;
  const x = I.code.slice(t.span[0], t.span[1]);
  const m = t.node === 'VariableDeclarator' || t.node === 'AssignmentExpression' || t.node === 'AssignmentPattern' ? /^\s*([A-Za-z_$][\w$]*)\s*[-+*/%&|^]?=/.exec(x) : t.node === 'UpdateExpression' ? /([A-Za-z_$][\w$]*)/.exec(x) : t.node === 'Identifier' ? /^([A-Za-z_$][\w$]*)$/.exec(x) : null;
  return m?.[1] ?? null;
}
