// @ts-check
/**
 * The estate as the workbench maintains it: its circuits and its model roles, the edits made to them (each a datum: add, set, remove, create),
 * the change set those edits stage, the checks that find what to clean up, and the run the design simulates through a circuit. Pure functions of
 * the design's data: the pages and scripts/check.mjs run the same code. Nothing here names a capability; every kind, path, rule and word is data.
 */
import { fill, get, live } from '../../sej/js/model.js';
import { sourceOfCircuit } from '../../sej/js/dock.js';
import { featureFindingsOf } from '../../sej/js/feature.js';
import { circuitDocOfSej, fixtureRunOf } from '../../sej/js/from-sej.js';
import { KERNELS, kernelsOf } from '../../sej/js/kernels.js';
import { kernelFindingsOf } from './source.js';
import { entryFindingsOf } from './providers.js';
/**
 * A capability laid out as its whole scenario graph (the edit verb `graph`): every scenario a circuit of its own keyed by its id, created from its
 * SEJ as the estate keeps it (one operation per declared operation), the root as the capability's own; each model role moved onto the scenario
 * that holds its steps. @param {any} E the estate, changed in place @param {string} cap @param {any} D
 */
function graphInto(E, cap, D) {
  const g = D.graphs?.[cap];
  if (!g?.sej) throw new Error(`no graph with SEJ for ${cap}`);
  for (const sc of g.scenarios) {
    const src = g.sej[sc.id];
    if (!src) continue;
    const doc = circuitDocOfSej(src, { estate: true, derives: D.sej?.derives, namespace: `sidefx:capability:${cap}`, file: `data/graphs/${cap}.json` });
    const { $schema, ...body } = doc;
    E.circuits[sc.id] = { ...body, name: sc.id, words: { ...body.words, intent: sc.says.join(' ') }, given: { ...body.given, contract: sc.input ?? body.given.contract }, then: { ...body.then, contract: sc.outcome ?? body.then.contract }, event: { id: `${sc.id}-requested`, state: 'resolved' }, graph: cap, ...(sc.id === cap ? {} : { scenarioOf: cap }) };
  }
  for (const r of E.roles ?? []) if (r.capability === cap) { const to = g.scenarios.find((/** @type {any} */ sc) => r.ops.every((/** @type {string} */ n) => (E.circuits[sc.id]?.operations ?? []).some((/** @type {any} */ o) => o.name === n))); if (to) r.capability = to.id; }
}

/** A port's entries against what its provider's kind runs in: none yet, or one a resolver would refuse. @param {any} p @param {any} E @param {any} D @param {string} is */
function entriesTest(p, E, D, is) {
  const d = (E.providers?.list ?? []).find((/** @type {any} */ x) => x.id === p.dependency);
  const langs = D.providers.kinds[d?.kind]?.languages ?? [];
  if (!langs.length) return false;
  if (is === 'missing') return !(p.entries ?? []).length;
  return (p.entries ?? []).some((/** @type {any} */ e) => entryFindingsOf(e, D).some((x) => x.severity === 'danger'));
}

/** @param {any} v */
export const clone = (v) => (v === undefined || v === null ? v : JSON.parse(JSON.stringify(v)));
/** @param {any} o @param {string} p @param {any} v */
export function put(o, p, v) {
  const ks = p.split('.'), last = /** @type {string} */ (ks.pop());
  let a = o;
  for (const k of ks) a = a[k] ?? (a[k] = {});
  a[last] = v;
}
/** Fill every string inside a value. @param {any} x @param {Record<string, any>} v @returns {any} */
export const fillAll = (x, v) => (typeof x === 'string' ? fill(x, v) : Array.isArray(x) ? x.map((y) => fillAll(y, v)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, fillAll(y, v)])) : x);

/** The estate a scene starts from: every circuit as read, and each of the estate's own collections (kinds.json `estate`), nothing staged. @param {any} D */
export function estateOf(D) {
  /** @type {any} */
  const E = { circuits: clone(D.circuits) };
  for (const [at, from] of Object.entries(D.kinds.estate)) put(E, at, clone(get(D, /** @type {string} */ (from)) ?? []));
  return E;
}

/**
 * The kernels and each provider's profile, as Maintenance holds them: the kernels the estate keeps (D.kernels.kernels), else the engine's, the
 * runtime kernel's Node, Python and C# (sej/data/kernels.json); each profile the estate keeps (D.kernels.profiles); and, for any other provider,
 * one from its port's entry in a kernel's language (sej/js/kernels.js kernelsOf). A provider with none is run by the run's kernel. The live page
 * reads neither yet, so it holds the engine's kernels and no profile. @param {any} E the estate, or null @param {any} D
 */
export const kernelsHeld = (E, D) => kernelsOf(E?.providers?.ports, D.kernels ? { ...KERNELS, kernels: D.kernels.kernels ?? KERNELS.kernels, profiles: { ...KERNELS.profiles, ...(D.kernels.profiles ?? {}) } } : KERNELS);

/** The kinds of part, as data. @param {any} D */
const kindsOf = (D) => D.kinds.kinds;
/** A kind that lives in one of the estate's own collections (`@path`), not in a circuit. @param {any} k */
export const outside = (k) => typeof k?.where === 'string' && k.where.startsWith('@');
/** The collection of an outside kind: the runtime kernels (`@kernels`) are the engine's (sej/data/kernels.json) where the estate keeps none. @param {any} E @param {any} k @returns {any[]} */
const collectionOf = (E, k) => get(E, k.where.slice(1)) ?? (k.where === '@kernels' ? E.kernels?.kernels ?? KERNELS.kernels : []);
/** Is an item of an outside kind in a capability's scope? One with no scope belongs to the estate, not to any capability. @param {any} k @param {any} i @param {string | null} cap */
const inScope = (k, i, cap) => !k.scope || i[k.scope] === cap;

/** Every item of a many-kind in one capability (in the whole collection, for a kind the estate keeps outside any capability). @param {any} E @param {string | null} cap @param {string} kind @param {any} D @returns {any[]} */
export function itemsOf(E, cap, kind, D) {
  const k = kindsOf(D)[kind];
  if (!k?.many) return [];
  if (outside(k)) return collectionOf(E, k).filter((/** @type {any} */ i) => inScope(k, i, cap));
  return get(E.circuits[cap ?? ''], k.where) ?? [];
}

/** Copy a path of the estate for an edit: each level above shallow, the collection itself whole. @param {any} next @param {any} E @param {string} path */
function forkAt(next, E, path) {
  const ks = path.split('.');
  let to = next, from = E;
  ks.forEach((k, i) => {
    if (i === ks.length - 1) to[k] = clone(from?.[k] ?? []);
    else { to[k] = { ...(from?.[k] ?? {}) }; to = to[k]; from = from?.[k]; }
  });
}

/** One part: a many-kind by its key, else the object the kind lives at. @param {any} E @param {string | null} cap @param {string} kind @param {string | null} key @param {any} D */
export function itemOf(E, cap, kind, key, D) {
  const k = kindsOf(D)[kind];
  if (!k) return null;
  if (k.many) return itemsOf(E, cap, kind, D).find((i) => i[k.key] === key) ?? null;
  return k.where === '' ? E.circuits[cap ?? ''] : get(E.circuits[cap ?? ''], k.where) ?? null;
}

/** A new circuit from the design's blank, every name filled from its id. @param {string} id @param {any} D */
export function blankOf(id, D) {
  const c = fillAll(clone(D.kinds.blank), { id });
  return { ...c, id, _state: 'added' };
}

/**
 * Apply one edit. Returns the estate after it (the edited circuit or the collection copied, the rest shared) and the change it stages.
 * @param {any} E @param {any} e @param {any} D
 * @returns {{ estate: any, changes: any[] }}
 */
export function apply(E, e, D) {
  const K = kindsOf(D);
  const next = { ...E, circuits: { ...E.circuits } };
  if (e.verb === 'graph') { next.roles = clone(E.roles); graphInto(next, e.cap, D); return { estate: next, changes: [] }; }
  if (e.verb === 'create') {
    next.circuits[e.cap] = blankOf(e.cap, D);
    return { estate: next, changes: [{ cap: e.cap, kind: 'capability', key: e.cap, verb: 'create', field: null, before: null, after: e.cap }] };
  }
  const k = K[e.kind];
  if (!k) throw new Error(`no kind ${e.kind}`);
  const out = outside(k);
  if (out) forkAt(next, E, k.where.slice(1));
  else next.circuits[e.cap] = clone(E.circuits[e.cap]);
  const c = next.circuits[e.cap];
  const list = k.many ? (out ? collectionOf(next, k) : get(c, k.where)) : null;
  const find = () => (list ? list.find((/** @type {any} */ i) => i[k.key] === e.key && (!out || inScope(k, i, e.cap))) : k.where === '' ? c : get(c, k.where));
  /** @type {any[]} */
  const changes = [];
  if (e.verb === 'add') {
    const v = { ...clone(e.value), _state: 'added' };
    if (out && k.scope) v[k.scope] = e.cap;
    if (!list) { put(c, k.where, v); changes.push({ cap: e.cap, kind: e.kind, key: null, verb: 'add', field: null, before: null, after: v }); return { estate: next, changes }; }
    const scoped = out ? list.filter((/** @type {any} */ i) => inScope(k, i, e.cap)) : list;
    let at = list.length;
    if (e.after === '^') at = scoped.length ? list.indexOf(scoped[0]) : list.length;
    else if (e.after) { const i = list.findIndex((/** @type {any} */ x) => x[k.key] === e.after); if (i >= 0) at = i + 1; }
    list.splice(at, 0, v);
    changes.push({ cap: e.cap, kind: e.kind, key: v[k.key], verb: 'add', field: null, before: null, after: v });
    return { estate: next, changes };
  }
  const item = find();
  if (e.verb === 'set') {
    if (!item) {
      if (k.many) throw new Error(`no ${e.kind} ${e.key} in ${e.cap}`);
      put(c, k.where, { ...clone(e.value), _state: 'added' });
      changes.push({ cap: e.cap, kind: e.kind, key: null, verb: 'add', field: null, before: null, after: e.value });
      return { estate: next, changes };
    }
    const before = clone(e.field ? get(item, e.field) : item);
    if (e.field) put(item, e.field, clone(e.value));
    else Object.assign(item, clone(e.value));
    if (item._state !== 'added') item._state = 'edited';
    item._edits = [...new Set([...(item._edits ?? []), e.field ?? '*'])];
    changes.push({ cap: e.cap, kind: e.kind, key: e.key ?? null, verb: 'set', field: e.field ?? null, before, after: clone(e.value) });
    return { estate: next, changes };
  }
  if (e.verb === 'move') {
    // A step moves with the steps that compose its request: they are one block, swapped with the block before or after it.
    if (!item || !list) throw new Error(`no ${e.kind} ${e.key} in ${e.cap}`);
    const blockOf = (/** @type {any} */ x) => [...list.filter((/** @type {any} */ y) => y.for === x[k.key] && live(y)), x];
    const heads = list.filter((/** @type {any} */ x) => live(x) && !(x.for && list.some((/** @type {any} */ y) => y[k.key] === x.for && live(y))));
    const at = heads.indexOf(item), to = at + (e.by < 0 ? -1 : 1);
    if (at < 0 || to < 0 || to >= heads.length) return { estate: next, changes };
    const order = heads.flatMap((/** @type {any} */ h, /** @type {number} */ i) => blockOf(i === at ? heads[to] : i === to ? heads[at] : h));
    const rest = list.filter((/** @type {any} */ x) => !order.includes(x));
    list.splice(0, list.length, ...order, ...rest);
    if (item._state !== 'added') item._state = 'edited';
    changes.push({ cap: e.cap, kind: e.kind, key: e.key, verb: 'move', field: 'order', before: at + 1, after: to + 1 });
    return { estate: next, changes };
  }
  if (e.verb === 'remove') {
    if (!item) throw new Error(`no ${e.kind} ${e.key} in ${e.cap}`);
    if (list && item._state === 'added') list.splice(list.indexOf(item), 1);
    else if (!list && item._state === 'added') put(c, k.where, null);
    else item._state = 'removed';
    changes.push({ cap: e.cap, kind: e.kind, key: e.key ?? null, verb: 'remove', field: null, before: clone(item), after: null });
    // What goes with it, as its kind declares (an operation's model role goes with the last operation that dispatches it).
    let out = { estate: next, changes };
    for (const cas of k.cascade ?? []) {
      for (const other of itemsOf(out.estate, e.cap, cas.kind, D).filter(live)) {
        const v = other[cas.field];
        const holds = Array.isArray(v) ? v.includes(e.key) : v === e.key;
        if (!holds) continue;
        if (Array.isArray(v) && cas.last && v.some((/** @type {string} */ n) => n !== e.key && live(itemOf(out.estate, e.cap, e.kind, n, D)))) continue;
        const r = apply(out.estate, { verb: 'remove', cap: e.cap, kind: cas.kind, key: other[K[cas.kind].key] }, D);
        out = { estate: r.estate, changes: [...out.changes, ...r.changes] };
      }
    }
    return out;
  }
  throw new Error(`no verb ${e.verb}`);
}

/** Stage changes into the change set: one row per thing changed, its first before and its last after; an add then a remove leaves nothing. @param {any[]} set @param {any[]} changes */
export function stage(set, changes) {
  const out = [...set];
  for (const ch of changes) {
    const id = [ch.cap, ch.kind, ch.key ?? '', ch.field ?? ''].join('|');
    const at = out.findIndex((x) => x.id === id);
    const added = out.findIndex((x) => x.cap === ch.cap && x.kind === ch.kind && x.key === ch.key && x.verb === 'add');
    if (ch.verb === 'remove' && added >= 0) { const key = [ch.cap, ch.kind, ch.key ?? ''].join('|'); for (let i = out.length - 1; i >= 0; i -= 1) if (out[i].id.startsWith(`${key}|`) || out[i].id === `${key}|`) out.splice(i, 1); continue; }
    if (ch.verb === 'set' && added >= 0) { out[added] = { ...out[added], after: { ...out[added].after, ...(ch.field ? {} : ch.after) } }; continue; }
    if (at >= 0) out[at] = { ...out[at], after: ch.after, verb: out[at].verb === 'add' ? 'add' : ch.verb };
    else out.push({ ...ch, id });
  }
  return out;
}

/** Submit: the staged estate becomes the estate as read, removed parts gone and every mark cleared. @param {any} E */
export function settle(E) {
  /** @param {any} x @returns {any} */
  const clean = (x) => {
    if (Array.isArray(x)) return x.filter((i) => !(i && typeof i === 'object' && i._state === 'removed')).map(clean);
    if (x && typeof x === 'object') { const o = /** @type {Record<string, any>} */ ({}); for (const [k, v] of Object.entries(x)) if (k !== '_state' && k !== '_edits') o[k] = clean(v); return o; }
    return x;
  };
  return clean(E);
}

// --------------------------------------------------------------------- checks

/** Does one rule's test hold for an item? @param {any} t @param {any} item @param {any} E @param {string} cap @param {any} D @returns {boolean} */
function holds(t, item, E, cap, D) {
  if (t.all) return t.all.every((/** @type {any} */ x) => holds(x, item, E, cap, D));
  if (t.any) return t.any.some((/** @type {any} */ x) => holds(x, item, E, cap, D));
  if (t.not) return !holds(t.not, item, E, cap, D);
  if (t.matches) { const v = get(item, t.matches.field); return typeof v === 'string' && new RegExp(t.matches.pattern).test(v); }
  if (t.is) return get(item, t.is.field) === t.is.value;
  if (t.empty) { const v = get(item, t.empty); return v == null || v === '' || (Array.isArray(v) && v.length === 0); }
  if (t.part) { const p = itemOf(E, cap, t.part.kind, null, D); return !!p && live(p) && holds(t.part.test, p, E, cap, D); }
  if (t.unreferenced) {
    const key = item[D.kinds.kinds[t.unreferenced.kind]?.key ?? 'id'];
    return !t.unreferenced.by.some((/** @type {any} */ by) => itemsOf(E, cap, by.kind, D).filter(live).some((o) => [].concat(o[by.field] ?? []).includes(key)));
  }
  if (t.count) { const v = get(item, t.count.of); const n = Array.isArray(v) ? v.filter(live).length : 0; return n === t.count.is; }
  if (t.same) return get(item, t.same.field) === get(item, t.same.as);
  if (t.below) { const a = get(item, t.below.field), b = get(item, t.below.than); return a != null && b != null && a !== '' && Number(a) < Number(b); }
  if (t.covers) { const by = get(item, t.covers.by); if (!by || typeof by !== 'object') return true; const has = get(item, t.covers.field) ?? {}; return Object.entries(by).every(([k, v]) => has[k] === v); }
  if (t.in) { const list = get(item, t.in.list); return Array.isArray(list) && list.includes(get(item, t.in.field)); }
  if (t.gone) { const v = get(item, t.gone.field); if (v == null || v === '') return false; return [].concat(v).some((k) => { const p = itemOf(E, cap, t.gone.kind, k, D); return !p || !live(p); }); }
  if (t.fewer) { const v = get(item, t.fewer.of); return (Array.isArray(v) ? v.filter(live).length : 0) < t.fewer.than; }
  if (t.unsupplied) {
    const target = E.circuits[get(item, t.unsupplied.target) ?? ''];
    if (!target) return false;
    const has = Object.keys(get(item, t.unsupplied.has) ?? {});
    return (target.given?.fields ?? []).filter(live).some((/** @type {any} */ x) => x.required && !has.includes(x.name));
  }
  if (t.dangling) {
    const names = (E.circuits[cap]?.given?.fields ?? []).filter(live).map((/** @type {any} */ x) => x.name);
    return Object.values(get(item, t.dangling.map) ?? {}).some((v) => v && typeof v === 'object' && t.dangling.from in v && v[t.dangling.from] !== '' && !names.includes(String(v[t.dangling.from]).split('.')[0]));
  }
  if (t.entries) return entriesTest(item, E, D, t.entries);
  if (t.kernel) return kernelFindingsOf(E, D, cap).some((f) => t.kernel.kinds.includes(f.kind));
  if (t.carries) {
    // Paths of the capability's own circuit: what its page reads, against what its result carries.
    const c = E.circuits[cap], page = c?.experience;
    if (!page || typeof page !== 'object' || page.source === 'declared' || !live(page)) return false;
    const names = new Set([...(get(c, t.carries.members) ?? []).filter(live).map((/** @type {any} */ m) => m.name), ...t.carries.base]);
    // An outcome of a later scenario (one its source declares) reads that scenario's own result: its result contract's members.
    /** @type {{ result: any, variants: string[] }[]} */
    const later = (c.bundle?.scenarios ?? []).map((/** @type {any} */ s) => ({ result: c.bundle?.contracts?.[s.outcome?.contract?.contractId], variants: ((c.bundle?.scenarioOutcomes ?? []).find((/** @type {any} */ o) => o.scenarioId === s.scenarioId)?.variants ?? []).map((/** @type {any} */ v) => v.variantId) }));
    const own = (/** @type {any} */ x) => { const l = x?.variant ? later.find((y) => y.variants.includes(x.variant)) : null; return l ? new Set([...Object.keys(l.result?.properties ?? {}), ...t.carries.base]) : names; };
    return t.carries.pointers.flatMap((/** @type {string} */ p) => [].concat(get(c, p) ?? [])).filter(live).some((/** @type {any} */ x) => pointersIn(x).some((p) => !own(x).has(p.split('/')[1])));
  }
  throw new Error(`no test ${Object.keys(t)}`);
}

/** The fields of an item a rule's test reads (a part's test reads another part, and is not counted). @param {any} t @returns {string[]} */
const fieldsOf = (t) => (t.all ?? t.any ? (t.all ?? t.any).flatMap(fieldsOf) : t.not ? fieldsOf(t.not) : t.is ? [t.is.field] : t.matches ? [t.matches.field] : t.empty ? [t.empty] : t.count ? [t.count.of] : []);

/**
 * Whether a field of an item went unread: the document that keeps the item (a circuit, or the collection the estate keeps outside any
 * capability) names it in its `unread`, by its pointer, for the whole collection or for this item. A check never holds on what no read
 * carried: an unread member is not an empty one. Nothing the design's own data holds is unread, so its checks run as they always did.
 * @param {any} E @param {string | null} cap @param {string} kind @param {any} item @param {string} field @param {any} D
 */
function unreadIn(E, cap, kind, item, field, D) {
  const k = kindsOf(D)[kind];
  const src = outside(k) ? String(D.kinds.estate?.[k.where.slice(1)] ?? '').split('.') : null;
  const doc = src ? D[src[0]] : E.circuits[cap ?? ''];
  const U = doc?.unread;
  if (!U) return false;
  const path = src ? src.slice(1) : k.where ? k.where.split('.') : [];
  const base = path.length ? `/${path.join('/')}` : '';
  const f = field.replace(/\./g, '/');
  if (U[`${base}/${f}`] || U[base || '/']) return true;
  if (!k.many) return false;
  const at = /** @type {any[]} */ (src ? collectionOf(E, k) : get(doc, k.where) ?? []).indexOf(item);
  return at >= 0 && !!(U[`${base}/${at}/${f}`] || U[`${base}/${at}`]);
}

/** Every pointer a page reads (a value or pointer that starts at the result's root), in the order it reads them. @param {any} x @returns {string[]} */
export function pointersIn(x) {
  /** @type {string[]} */
  const out = [];
  /** @param {any} v @param {string} k */
  const walk = (v, k) => {
    if (typeof v === 'string') { if ((k === 'value' || k === 'pointer') && /^\/[A-Za-z]/.test(v) && !out.includes(v)) out.push(v); return; }
    if (Array.isArray(v)) { for (const y of v) if (live(y)) walk(y, k); return; }
    if (v && typeof v === 'object') for (const [kk, y] of Object.entries(v)) walk(y, kk);
  };
  walk(x, '');
  return out;
}

/** Every finding the checks make on one circuit, each on the part it is repaired at. @param {any} E @param {string} cap @param {any} D */
export function findingsOf(E, cap, D) {
  /** @type {any[]} */
  const out = [];
  const c = E.circuits[cap];
  if (!c) return out;
  for (const r of D.checks.rules) {
    const k = D.kinds.kinds[r.kind];
    if (outside(k) && !k.scope) continue;
    // A scenario circuit is part of the capability that declares it: only the capability's checks its kind lists hold for it.
    if (r.kind === 'capability' && c.scenarioOf && !(D.kinds.kinds.scenario?.rules ?? []).includes(r.id)) continue;
    // Where its feature spec and its SEJ disagree: each such finding on the part it sits on, or on the capability when that part is gone.
    if (r.test.spec) {
      for (const f of specFindingsOf(E, D, cap).filter((/** @type {any} */ x) => x.rule === r.test.spec)) { const [kind, ...key] = f.part.split(':'), rule = { ...r, about: fill(r.about, f.vars) }; out.push(kind === r.kind ? { rule, kind, key: key.length ? key.join(':') : null, t: f.part, vars: f.vars } : { rule, kind: r.kind, key: null, t: r.kind, vars: f.vars }); }
      continue;
    }
    const items = k.many ? itemsOf(E, cap, r.kind, D).filter(live) : [itemOf(E, cap, r.kind, null, D)].filter((i) => i && live(i));
    const reads = fieldsOf(r.test);
    for (const item of items) if (!reads.some((f) => unreadIn(E, cap, r.kind, item, f, D)) && holds(r.test, item, E, cap, D)) out.push({ rule: r, kind: r.kind, key: k.many ? item[k.key] : null, t: targetOf(r.kind, k.many ? item[k.key] : null) });
  }
  return out;
}

/** @type {WeakMap<any, any[]>} */
const specFound = new WeakMap();
/**
 * Where a circuit's feature spec and its SEJ disagree (sej/js/feature.js featureFindingsOf), for findingsOf to raise through the spec rules of
 * data/checks.json: its fixtures run with every provider mocked. Only a spec the circuit holds is read. One no read carried raises nothing, as an
 * unread member is not an empty one, and no provider's own spec is asked for, so one not read is never said to be missing. Once for each
 * circuit as it stands. @param {any} E @param {any} D @param {string} cap
 */
export function specFindingsOf(E, D, cap) {
  const c = E.circuits[cap];
  if (!c?.feature) return [];
  if (!specFound.has(c)) {
    const src = sourceOfCircuit(E, D, cap), runs = Object.fromEntries((src.examples ?? []).map((/** @type {any} */ x) => [x.label, fixtureRunOf(src, x)]));
    specFound.set(c, featureFindingsOf(src.feature, src, { runs }));
  }
  return /** @type {any[]} */ (specFound.get(c));
}

/** Every finding the checks make on the parts the estate keeps outside any capability (the MCP catalogue's, the providers'), each on its part; only one view's kinds when it is named. @param {any} E @param {any} D @param {string | null} [view] */
export function estateFindingsOf(E, D, view = null) {
  /** @type {any[]} */
  const out = [];
  for (const r of D.checks.rules) {
    const k = D.kinds.kinds[r.kind];
    if (!outside(k) || k.scope || (view && k.view !== view)) continue;
    const reads = fieldsOf(r.test);
    for (const item of itemsOf(E, null, r.kind, D).filter(live)) if (!reads.some((f) => unreadIn(E, null, r.kind, item, f, D)) && holds(r.test, item, E, '', D)) out.push({ rule: r, kind: r.kind, key: item[k.key], t: targetOf(r.kind, item[k.key]) });
  }
  return out;
}

/**
 * The model providers a role can be answered by: the ones data/models.json names, and every live provider of the estate the Providers view keeps
 * whose kind is asked through a capability (data/providers.json kinds `via`) once its source names the model it answers with.
 * @param {any} E @param {any} D @returns {any[]}
 */
export function modelsOf(E, D) {
  const known = new Set(D.models.providers.map((/** @type {any} */ m) => m.id));
  const made = (E?.providers?.list ?? []).filter((/** @type {any} */ p) => live(p) && !known.has(p.id) && D.providers.kinds[p.kind]?.via && p.source?.model).map((/** @type {any} */ p) => {
    const k = D.providers.kinds[p.kind];
    return { id: p.id, name: p.name, model: p.source.model, via: k.via, dialect: p.source.dialect ?? '', glyph: k.glyph, tone: k.tone };
  });
  return [...D.models.providers, ...made];
}

/** The target a part is addressed by on the page. @param {string} kind @param {string | null} key */
export const targetOf = (kind, key) => (key == null ? kind : `${kind}:${key}`);

/** What a removal takes or leaves, by the references each kind declares: the parts that name it, and the parts left unreferenced after it. @param {any} E @param {string} cap @param {string} kind @param {string} key @param {any} D */
export function impactOf(E, cap, kind, key, D) {
  const K = D.kinds.kinds;
  /** @type {{kind: string, key: string | null, how: string}[]} */
  const out = [];
  for (const [other, k] of Object.entries(K)) {
    for (const ref of /** @type {any} */ (k).refs ?? []) {
      if (ref.kind !== kind) continue;
      for (const i of itemsOf(E, cap, other, D).filter(live)) if ([].concat(i[ref.field] ?? []).includes(key)) out.push({ kind: other, key: i[/** @type {any} */ (k).key], how: ref.how });
    }
  }
  for (const u of K[kind]?.usedBy ?? []) if (itemOf(E, cap, u.kind, null, D)) out.push({ kind: u.kind, key: null, how: u.how });
  // What it alone referenced: those are left unreferenced, for the clean-up to find.
  const item = itemOf(E, cap, kind, key, D);
  for (const ref of K[kind]?.refs ?? []) {
    const v = item?.[ref.field];
    for (const target of [].concat(v ?? [])) {
      const others = itemsOf(E, cap, kind, D).filter(live).filter((i) => i[K[kind].key] !== key && [].concat(i[ref.field] ?? []).includes(target));
      if (!others.length && itemOf(E, cap, ref.kind, target, D)) out.push({ kind: ref.kind, key: target, how: 'left' });
    }
  }
  for (const cas of K[kind]?.cascade ?? []) for (const i of itemsOf(E, cap, cas.kind, D).filter(live)) if ([].concat(i[cas.field] ?? []).includes(key)) out.push({ kind: cas.kind, key: i[K[cas.kind].key], how: 'goes' });
  return out;
}

// ------------------------------------------------------------------------ run

/** The role a step dispatches, if any (its role's last step is the one that dispatches). @param {any} E @param {string} cap @param {string} op */
export const roleAt = (E, cap, op) => E.roles.find((/** @type {any} */ r) => r.capability === cap && live(r) && r.ops[r.ops.length - 1] === op) ?? null;
/** The role a step takes part in. @param {any} E @param {string} cap @param {string} op */
export const roleOf = (E, cap, op) => E.roles.find((/** @type {any} */ r) => r.capability === cap && live(r) && r.ops.includes(op)) ?? null;

/** The outcome a circuit ends at: its first declared variant of that classification, else unmatched with the code. @param {any} c @param {string} cls @param {string} code */
function endOf(c, cls, code) {
  // An outcome declared on the workbench is reached only when something selects it; one read from the estate is selected as its declaration says.
  const v = (c?.then?.variants ?? []).filter(live).find((/** @type {any} */ x) => x.classification === cls && (x._state !== 'added' || !!x.when));
  return v ? { id: v.id, classification: cls } : { id: code, classification: 'unmatched' };
}

/**
 * The design's run of one execution, by the rules in checks.json `run`: a step fails where a blocking finding sits on it or where what it
 * invoked came back failed or unmatched; a model role with a blocking finding answers its dispatch with that finding's code; the run ends at
 * the circuit's first variant of its classification, or unmatched where none is declared. Children are the run's own executions where the
 * kept run has them, else each step's declared call.
 * @param {any} E @param {any} D @param {string} cap @param {string | null} key the kept execution, or null
 * @param {{ returns?: string | null }} [given] what the caller's role makes this execution answer
 * @returns {any}
 */
export function runOf(E, D, cap, key, given = {}) {
  const c = E.circuits[cap];
  const R = D.checks.run;
  const found = findingsOf(E, cap, D);
  const ms = D.run.ms[cap] ?? {};
  /** @type {any[]} */
  const steps = [];
  let failedAt = null, code = null;
  const ops = (c?.operations ?? []).filter(live);
  for (const op of ops) {
    if (failedAt) { steps.push({ op: op.name, result: 'skip', children: [] }); continue; }
    const block = found.find((f) => f.rule.blocks && ((f.kind === 'operation' && f.key === op.name) || (f.kind === 'slot' && f.key === op.slot) || (f.kind === 'provider' && (f.key === op.provider || f.key === op.calls))));
    /** @type {any[]} */
    const children = [];
    let result = block ? 'fail' : 'ok', why = block?.rule.code ?? null;
    if (!block) {
      const role = roleAt(E, cap, op.name);
      const kids = key != null ? D.run.executions.filter((/** @type {any} */ x) => x.parent === key && x.by === op.name) : [];
      const calls = kids.length ? kids.map((/** @type {any} */ x) => ({ cap: x.capability, key: x.key })) : role ? [{ cap: role.via, key: null }] : op.calls && op.kind !== 'transformation' && !roleOf(E, cap, op.name) ? [{ cap: op.calls, key: null }] : [];
      // A role's block is its own finding, else one on the provider it selects where the estate keeps it (a refused credential): either answers its call.
      const roleBlock = role ? findingsOf(E, cap, D).find((f) => f.kind === 'model' && f.key === role.id && f.rule.blocks) ?? estateFindingsOf(E, D, 'providers').find((f) => f.kind === 'dependency' && f.key === role.selection && f.rule.blocks?.returns) ?? null : null;
      for (const k of calls) {
        const child = E.circuits[k.cap] ? runOf(E, D, k.cap, k.key, { returns: roleBlock?.rule.blocks.returns ?? null }) : { cap: k.cap, key: k.key, outcome: { id: R.declaredElsewhere, classification: 'success' }, steps: [], failedAt: null };
        children.push(child);
        if (child.outcome.classification !== 'success') { result = 'fail'; why = child.outcome.id; break; }
      }
    }
    steps.push({ op: op.name, result, code: why, children, ms: ms[op.name] ?? null });
    if (result === 'fail') { failedAt = op.name; code = why; }
  }
  let outcome;
  if (failedAt) outcome = endOf(c, 'failure', R.unmatchedCode);
  else if (given.returns) { const v = (c?.then?.variants ?? []).filter(live).find((/** @type {any} */ x) => x.id === given.returns); outcome = v ? { id: v.id, classification: v.classification } : { id: given.returns, classification: 'unmatched' }; }
  else outcome = endOf(c, 'success', R.unmatchedCode);
  return { cap, key, steps, failedAt, code, outcome };
}

/**
 * The capabilities whose approved repairs are still to be authored: approved in the repair agent's dock (S.repair.sources), not yet answered as
 * authored, and not yet sent with a change set. Submit sends them with the change set; Author them sends them alone. @param {any} S @returns {string[]}
 */
export const toAuthorOf = (S) => Object.keys(S.repair?.sources ?? {}).filter((cap) => !S.repair?.answers?.[cap]?.ok && S.repair?.sent?.[cap] == null);

/** Every execution a run reached, flat, in the order the run reached them. @param {any} run @returns {any[]} */
export function flatten(run) {
  /** @type {any[]} */
  const out = [];
  /** @param {any} r @param {any} parent @param {string | null} by */
  const walk = (r, parent, by) => { out.push({ cap: r.cap, key: r.key, parent: parent?.key ?? null, parentCap: parent?.cap ?? null, by, outcome: r.outcome, failedAt: r.failedAt, r }); for (const s of r.steps) for (const ch of s.children) walk(ch, r, s.op); };
  walk(run, null, null);
  return out;
}
