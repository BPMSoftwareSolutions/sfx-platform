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
export function captionOf(D, src) {
  const c = D.meaning.captions[src.id];
  if (!c) return null;
  // A changed draft creates a new source. Painting each step of the same revision reuses its digest.
  if (!found.has(src)) found.set(src, sourceKey(src));
  return c.versions.includes(found.get(src)) ? c : null;
}

/** A drawing projection. Never put the presentation strings into an operation, port, SEJ path or digest used for execution.
 * @param {any} D @param {any} src @param {any} lay @param {any} [reading] */
export function namedLayout(D, src, lay, reading) {
  const C = reading ?? captionOf(D, src), W = D.meaning.words;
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

/** @type {Map<string, any>} */
const readings = new Map();
/**
 * What a reviewer reads for one circuit of an inspection: the interpretation where one is current; each step it doesn't name described
 * by what it does, read off its SEJ (data/inspect.json known), its purpose left unknown; an interpretation reviewed on another writing kept
 * with its earlier wording and marked stale (Needs review). Nothing here infers: a missing name is never guessed.
 * @param {any} D @param {any} I an inspection @param {string} id a circuit of it
 * Its purpose groups too: each a run of steps in the circuit's order (from, to), with the label and the sentence a reviewer reads for it.
 * Whether it is current is worked out against the writing shown (a newer pair writes some circuits differently).
 * @returns {{ title: string, purpose: string, steps: Record<string, [string, string]>, forms: Record<string, string[]>, requests?: Record<string, string>, unknown: Set<string>, stale: boolean, interpreted: boolean, groups: { id: string, label: string, says: string, steps: string[] }[] }}
 */
export function interpretationOf(D, I, id) {
  const key = `${I.key ?? I.id}|${id}`;
  if (readings.has(key)) return readings.get(key);
  const x = D.meaning.inspections[I.id]?.circuits[id] ?? null, c = I.circuits.find((/** @type {any} */ y) => y.id === id), K = D.inspect.known;
  /** @type {Record<string, [string, string]>} */ const steps = Object.create(null);
  /** @type {Record<string, string[]>} */ const forms = Object.create(null);
  const unknown = new Set();
  for (const s of c.source.steps) {
    const p = x?.steps[s.name];
    if (p) steps[s.name] = p;
    else { const f = knownOf(D, I, c, s); steps[s.name] = [f[0], K.says]; forms[s.name] = f; unknown.add(s.name); }
  }
  const current = !!x && x.basis === sha256(canonical(c.source)), names = c.source.steps.map((/** @type {any} */ s) => s.name);
  const groups = (x?.groups ?? []).map((/** @type {any} */ g) => ({ id: g.id, label: g.label, says: g.says, steps: names.slice(names.indexOf(g.from), names.indexOf(g.to) + 1) })).filter((/** @type {any} */ g) => g.steps.length);
  const out = { title: x?.title ?? c.says, purpose: x?.purpose ?? K.says, steps, forms, ...(current && x.requests ? { requests: x.requests } : {}), unknown, stale: !!x && !current, interpreted: !!x, groups };
  readings.set(key, out);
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
