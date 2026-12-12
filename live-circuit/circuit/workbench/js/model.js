// @ts-check
/**
 * The estate as the workbench maintains it: its circuits and its model roles, the edits made to them (each a datum: add, set, remove, create),
 * the change set those edits stage, the checks that find what to clean up, and the run the design simulates through a circuit. Pure functions of
 * the design's data: the pages and scripts/check.mjs run the same code. Nothing here names a capability; every kind, path, rule and word is data.
 */
import { get, live, fill } from '../../sej/js/model.js';
import { sourceOfCircuit } from '../../sej/js/dock.js';
import { featureFindingsOf } from '../../sej/js/feature.js';
import { fixtureRunOf } from '../../sej/js/from-sej.js';
import { KERNELS } from '../../sej/js/kernels.js';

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

/** Every finding the checks make on one circuit, each on the part it is repaired at. @param {any} E @param {string} cap @param {any} D */
export function findingsOf(E, cap, D) {
  /** @type {any[]} */
  const out = [];
  const c = E.circuits[cap];
  if (!c) return out;
  for (const r of D.checks.rules) {
    const k = D.kinds.kinds[r.kind];
    if (outside(k) && !k.scope) continue;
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

/** Every finding the checks make on the parts the estate keeps outside any capability (the MCP catalogue's servers, tools and entries), each on its part. @param {any} E @param {any} D */
export function estateFindingsOf(E, D) {
  /** @type {any[]} */
  const out = [];
  for (const r of D.checks.rules) {
    const k = D.kinds.kinds[r.kind];
    if (!outside(k) || k.scope) continue;
    const reads = fieldsOf(r.test);
    for (const item of itemsOf(E, null, r.kind, D).filter(live)) if (!reads.some((f) => unreadIn(E, null, r.kind, item, f, D)) && holds(r.test, item, E, '', D)) out.push({ rule: r, kind: r.kind, key: item[k.key], t: targetOf(r.kind, item[k.key]) });
  }
  return out;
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
  const v = (c?.then?.variants ?? []).filter(live).find((/** @type {any} */ x) => x.classification === cls);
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
      const roleBlock = role ? findingsOf(E, cap, D).find((f) => f.kind === 'model' && f.key === role.id && f.rule.blocks) : null;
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

/** Every execution a run reached, flat, in the order the run reached them. @param {any} run @returns {any[]} */
export function flatten(run) {
  /** @type {any[]} */
  const out = [];
  /** @param {any} r @param {any} parent @param {string | null} by */
  const walk = (r, parent, by) => { out.push({ cap: r.cap, key: r.key, parent: parent?.key ?? null, parentCap: parent?.cap ?? null, by, outcome: r.outcome, failedAt: r.failedAt, r }); for (const s of r.steps) for (const ch of s.children) walk(ch, r, s.op); };
  walk(run, null, null);
  return out;
}
