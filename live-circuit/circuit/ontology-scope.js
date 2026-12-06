// The scope an ontology maintenance screen is drawn in: its page document (ontology/data/pages/<screen>.json), the
// surface's own files, the review's projections and the screen's address, named as the workspace grammar the pages are
// written in names them (console/contracts/workspace.schema.json). Environment-neutral: the page and the Node tests
// build the same scope.
//   @<read>          a file the page reads, as it is, or an index over another read: { item, ...carried } by key
//   @<projection>    what the controller projects: review, vocabulary, classification, subjects, graphs, changes, open,
//                    history (the reviews kept for the person a trend draws), listed (whether their change sets are read)
//   @inputs/<name>   the address as set; @control/<name> each input's control; @controls those not placed inline
//   @select/<a>/<b>  true where a is b, so a page lights what is current
//   @<var>           the page's own vars
// An input is set from the address only to a value it takes: a choice to one of its options, a switch to on or off, a
// number within its range, a subject (text) to a key. Anything else leaves it at its default.
//   projectionsOf(reads, { checks, surface, changes, listed, history, measures }) → { K, P, R, ids, projections }: what the screens draw of the reads
//   scopeOf(page, { files, projections, query }) → { scope, found }: found says what an index could not place
//   lazy(make) → an object whose members are made on first read (a subject, a graph), so an index over it holds those made
import { resolve } from './console-blocks.js';
import { readsOf, reviewOf, idsOf, openOf, familiesOf, keyOf, linker, declarationOf, familyOf, providerOf, explorerOf, relationshipsOf, chartOf } from './ontology-review.js';

const KEY = /^[a-z0-9][a-z0-9-]*$/;
const reference = v => typeof v === 'string' && v.startsWith('@');

// true where a is b, read as @select/<a>/<b>: a member for every a, holding only b === a.
const only = a => new Proxy({}, {
  get: (t, b) => (b === a ? true : undefined),
  has: (t, b) => b === a,
  getOwnPropertyDescriptor: (t, b) => (b === a ? { value: true, writable: false, enumerable: true, configurable: true } : undefined),
});
export const SELECT = new Proxy({}, {
  get: (t, a) => (typeof a === 'string' ? only(a) : undefined),
  has: (t, a) => typeof a === 'string',
  getOwnPropertyDescriptor: (t, a) => (typeof a === 'string' ? { value: only(a), writable: false, enumerable: true, configurable: true } : undefined),
});

export function lazy(make) {
  return new Proxy({}, {
    get(t, k) {
      if (typeof k !== 'string') return undefined;
      if (!Object.hasOwn(t, k)) { const v = make(k); if (v === undefined) return undefined; t[k] = v; }
      return t[k];
    },
    has(t, k) { return this.get(t, k) !== undefined; },
    getOwnPropertyDescriptor(t, k) { return this.get(t, k) === undefined ? undefined : Object.getOwnPropertyDescriptor(t, k); },
  });
}

/**
 * What the screens draw of the reads: the review, its vocabulary and classification, what each screen offers to open, and
 * every subject and graph a screen's address names (subjects: declaration-, family-, provider-<key>; graphs: explorer-<key>-
 * hops-<n>-<true|false>, provider-<key>, relationships-<key>, chart-<check>-last-<n>), each made when first read. reads: as
 * readsOf takes them; changes: the change sets the person holds, by ID; measures: the checks a trend draws, as { id, label }.
 * A node of a graph opens where a thing of its kind is worked on: a provider on the providers screen, anything else in the explorer.
 */
export function projectionsOf(reads, { checks, surface, changes = {}, listed = null, history = null, measures = [] }) {
  const K = readsOf(reads), P = reviewOf(K, checks, surface, { environment: surface.bar.environment }), R = P.R;
  const ids = idsOf(R), families = new Map(familiesOf(R).map(f => [keyOf(f.id), f.id]));
  const linkOf = linker((screen, id, kind) => (screen === 'providers') === (kind === 'provider'));
  const made = new Map(), provider = k => (made.has(k) ? made.get(k) : made.set(k, ids.has(k) ? providerOf(ids.get(k), R, checks, linkOf) : undefined).get(k));
  const subjects = lazy(name => {
    const [, kind, k] = /^(declaration|family|provider)-(.+)$/.exec(name) ?? [];
    if (kind === 'declaration') return ids.has(k) ? declarationOf(ids.get(k), K, R, checks, P.findings) : undefined;
    if (kind === 'family') return families.has(k) ? familyOf(families.get(k), K, R, checks) : undefined;
    if (kind === 'provider') return provider(k)?.subject;
    return undefined;
  });
  const graphs = lazy(name => {
    let m;
    if ((m = /^explorer-(.+)-hops-(\d)-(true|false)$/.exec(name))) return ids.has(m[1]) ? explorerOf(ids.get(m[1]), Number(m[2]), m[3] === 'true', K, R, checks, linkOf) : undefined;
    if ((m = /^provider-(.+)$/.exec(name))) return provider(m[1])?.graph;
    if ((m = /^relationships-(.+)$/.exec(name))) return ids.has(m[1]) ? relationshipsOf(ids.get(m[1]), R, checks, linkOf) : undefined;
    if ((m = /^chart-(.+)-last-(\d+)$/.exec(name))) {
      // The reviews kept for the person, oldest first, then this one, each measured; this one once, if it is kept.
      const measure = measures.find(x => x.id === m[1]), f = P.review.findings.find(x => x.id === m[1]);
      if (!measure || !f || f.read === false || !P.review.read.day) return undefined;
      const earlier = (history?.reviews ?? []).map(k => k.review).filter(r => r.read.at !== P.review.read.at);
      const points = [...earlier, P.review].flatMap(r => {
        const n = r.findings.find(x => x.id === m[1]);
        return n && n.read !== false ? [{ at: r.read.at, day: r.read.day, value: n.n, basis: 'measured' }] : [];
      });
      return chartOf(measure, labelled(points), Number(m[2]));
    }
    return undefined;
  });
  return {
    K, P, R, ids,
    projections: {
      review: P.review, vocabulary: P.vocabulary, classification: P.classification, subjects, graphs, changes, open: openOf(P, R, checks, changes, listed),
      // What is kept for the person: their reviews a trend draws and those it leaves out, and whether their change sets are read and none.
      history: { read: Boolean(history), kept: history?.reviews.length ?? 0, departed: history?.departed.length ?? 0, departs: Boolean(history?.departed.length) },
      listed: { read: Boolean(listed), none: Array.isArray(listed) && listed.length === 0 },
    },
  };
}

// Each point labelled by its day; points that share a day by their time as well, to the second where the minute is shared.
function labelled(points) {
  const shared = (key, p) => points.filter(q => key(q) === key(p)).length > 1;
  const day = p => p.day, minute = p => p.day + p.at.slice(11, 16);
  return points.map(p => ({ label: !shared(day, p) ? p.day : `${p.day} ${p.at.slice(11, shared(minute, p) ? 19 : 16)}`, value: p.value, basis: p.basis }));
}

// An index: every value at the read's path (a * for each member of a list or object), keyed by one of its members,
// each entry { item, ...carried }, carrying the holders on its path it names.
export function indexOf(sources, name, r, found) {
  const [src, ...segs] = r.index.slice(1).split('/');
  const out = {}, root = sources[src];
  if (root === undefined || root === null) return out;
  const carries = Object.entries(r.carry ?? {}).map(([k, v]) => [k, v.slice(1).split('/').length - 1]);
  const walk = (value, i, holders) => {
    if (value === undefined || value === null) return;
    if (i === segs.length) {
      const key = typeof value === 'object' ? value[r.key] : undefined;
      if (key === undefined) return void found.push(`reads ${name}: a value at ${r.index} has no ${r.key}`);
      if (Object.hasOwn(out, key)) return void found.push(`reads ${name}: ${r.key} ${key} is found twice at ${r.index}`);
      const entry = { item: value };
      for (const [k, depth] of carries) entry[k] = holders[depth];
      out[key] = entry;
      return;
    }
    const seg = segs[i];
    if (seg === '*') for (const m of Array.isArray(value) ? value : typeof value === 'object' ? Object.values(value) : []) walk(m, i + 1, [...holders, m]);
    else if (typeof value === 'object') walk(value[seg], i + 1, [...holders, value[seg]]);
  };
  walk(root, 0, [root]);
  return out;
}

// The value the address sets an input to, or undefined where it sets none it takes.
function given(d, raw) {
  if (raw === null || raw === undefined || raw === '') return undefined;
  if (d.kind === 'choice') return d.options.some(o => o.id === raw) ? raw : undefined;
  if (d.kind === 'switch') return raw === 'on' ? true : raw === 'off' ? false : undefined;
  if (d.kind === 'number') { const n = Number(raw); return Number.isInteger(n) && n >= d.min && (d.max === undefined || n <= d.max) ? n : undefined; }
  return KEY.test(raw) ? raw : undefined;
}

// The subjects a text input offers (its from), with the one it is set to first where the list does not name it.
function offered(d, s, value) {
  const list = resolve(d.from, s);
  const options = (Array.isArray(list) ? list : []).filter(o => o && KEY.test(String(o.id))).map(o => ({ id: String(o.id), label: String(o.label ?? o.id) }));
  return value && !options.some(o => o.id === value) ? [{ id: value, label: value }, ...options] : options;
}

export function scopeOf(page, { files = {}, projections = {}, query = new URLSearchParams() }) {
  const found = [], sources = {};
  for (const [name, r] of Object.entries(page.reads ?? {})) if (r.file) sources[name] = files[r.file];
  Object.assign(sources, projections);
  for (const [name, r] of Object.entries(page.reads ?? {})) if (r.index) sources[name] = indexOf(sources, name, r, found);
  const s = { ...sources, ...(page.vars ?? {}), select: SELECT };
  const inputs = Object.entries(page.inputs ?? {}), values = {}, later = [];
  for (const [name, d] of inputs) {
    const v = given(d, query.get(name));
    if (v !== undefined) values[name] = v;
    else if (d.kind === 'text' && (reference(d.default) || (d.from && !d.default))) later.push(name);
    else values[name] = d.default;
  }
  s.inputs = values;
  // An input whose default is a reference, or a subject with none, is set once every other input is.
  for (const name of later) {
    const d = page.inputs[name], v = reference(d.default) ? resolve(d.default, s) : offered(d, s)[0]?.id;
    values[name] = typeof v === 'string' && KEY.test(v) ? v : '';
  }
  const control = {};
  for (const [name, d] of inputs) {
    const v = values[name], options = d.kind === 'choice' ? d.options : d.from ? offered(d, s, v) : undefined;
    control[name] = {
      name, label: d.label, kind: d.kind, value: v, about: d.about, glyph: d.glyph,
      choice: d.kind === 'choice' || Boolean(d.from), switch: d.kind === 'switch', number: d.kind === 'number', text: d.kind === 'text' && !d.from,
      on: d.on, off: d.off, state: d.kind === 'switch' ? (v ? d.on : d.off) : undefined,
      min: d.min, max: d.max ?? d.reach, step: d.step ?? 1, unit: d.unit,
      options: options?.map(o => ({ id: o.id, label: o.label, selected: o.id === v })),
    };
  }
  s.control = control;
  s.controls = inputs.filter(([, d]) => d.placement !== 'inline').map(([name]) => control[name]);
  return { scope: s, found };
}
