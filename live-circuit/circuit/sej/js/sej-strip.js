// @ts-check
/**
 * The SEJ transformation strip, shared: what one step did to the expressions of a circuit or declaration, and how it is drawn. Pure; no
 * design's state is inside it. The owner, 2026-12-10: “every step in each of the scenes shows the SEJ transformation as the circuit is being
 * built or updated, period. There are no exceptions to this.”
 *
 *   import { stripViewOf, stripHtmlOf } from '../../sej/js/sej-strip.js';
 *
 *   stripViewOf(before, after, o)   before: a declaration (the shape js/declaration.js declarationOf gives, or null when the capability is new),
 *       after: the declaration after the step; o: { D, cap, example? } where D holds the engine's data: `kernel.sej.operators` (data/kernel.json,
 *       the operators an expression may use) and `sej` (data/sej.json: identity, where), and example is { label, runs: [{ given, answers }] }
 *       the capability keeps, or null.
 *       → { cap, changes: [{ at, via, before, after, root, has: {before, after}, where: {word, id}|null }], roots: [{ at, runs: [{ given, before, after }] }],
 *           example: label|null, others: [names of the parts that changed and are not expressions], isNew }
 *       Each change is the smallest expression node that differs, at its JSON pointer; each root (the whole expression a change sits in) is
 *       previewed on the example, before and after, by js/sej.js.
 *   stripHtmlOf(item, o)            item: what stripViewOf returned (a caller may add `drawn`: what the step put on the circuit, { steps, bindings,
 *       providers, outcomes }); o: { D, W, paint } where W is the strip's words (data/surface.json panels.strip) and paint(language, text) → HTML
 *       in colour (agent/js/syntax.js paintOf, with the page's profiles). → the strip's HTML for the capability: the blocks
 *       data/sej.json strip.blocks names, in that order.
 */
import { selectsOf } from './digest.js';
import { preview } from './sej.js';
import { circuitDocOfSej } from './from-sej.js';
import { fill } from '../../workbench/js/model.js';

/** @param {any} s */
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** @param {any} x */
const node = (x) => x !== null && typeof x === 'object';
/** @param {any} x @param {any} D */
export const isSej = (x, D) => node(x) && !Array.isArray(x) && typeof x.op === 'string' && D.kernel.sej.operators.some((/** @type {any} */ o) => o.op === x.op);
/** @param {any} a @param {any} b */
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * A declaration with every selection written as the expression it is (a step answer compared with a value is `greater-than` and the like), so the
 * whole of it that is SEJ can be compared. @param {any} d @param {any} D
 */
export function sejView(d, D) {
  const out = JSON.parse(JSON.stringify(d));
  for (const s of out.scenarios ?? []) for (const v of s.variants ?? []) if (v.when) v.when = selectsOf(v.when);
  return out;
}



/** The key an array's items are told apart by, when each carries a distinct one (data/sej.json identity). @param {any[]} a @param {any[]} b @param {any} D */
function keyOf(a, b, D) {
  for (const k of D.sej.identity) {
    const all = [...a, ...b];
    if (all.length && all.every((x) => node(x) && typeof x[k] === 'string') && new Set(a.map((x) => x[k])).size === a.length && new Set(b.map((x) => x[k])).size === b.length) return k;
  }
  return null;
}

/** The topmost SEJ nodes inside a value, each by its pointer and by the path that tells list items apart by identity. @param {any} x @param {string} at @param {string} via @param {any} D @param {Record<string, {via: string, node: any}>} [out] */
function nodesIn(x, at, via, D, out = {}) {
  if (isSej(x, D)) out[at] = { via, node: x };
  else if (Array.isArray(x)) { const k = D.sej.identity.find((/** @type {string} */ n) => x.length && x.every((y) => node(y) && typeof y[n] === 'string')); x.forEach((v, i) => nodesIn(v, `${at}/${i}`, k ? `${via}[${v[k]}]` : `${via}/${i}`, D, out)); }
  else if (node(x)) for (const [k, v] of Object.entries(x)) nodesIn(v, `${at}/${k}`, `${via}/${k}`, D, out);
  return out;
}

/**
 * @typedef {{ at: string, via: string, before: any, after: any, root: { at: string, before: any, after: any } }} Change
 */

/**
 * The SEJ differences between two declarations (as sejView reads them): the smallest nodes that differ. Items of a list that carry an id are
 * told apart by it; the same operator with the same members is walked into; anything else is one change at its pointer.
 * @param {any} before @param {any} after @param {any} D @returns {Change[]}
 */
export function sejChanges(before, after, D) {
  /** @type {Change[]} */
  const out = [];
  /** @param {any} b @param {any} a @param {string} at @param {string} via @param {boolean} inSej @param {any} root */
  const walk = (b, a, at, via, inSej, root) => {
    if (same(b, a) && (b === undefined) === (a === undefined)) return;
    const bs = isSej(b, D), as = isSej(a, D);
    const r = root ?? (bs || as ? { at, before: b, after: a } : null);
    if (bs && as && b.op === a.op && same(Object.keys(b).sort(), Object.keys(a).sort())) {
      let lifted = false;
      for (const k of Object.keys(b)) {
        if (same(b[k], a[k])) continue;
        if (!node(b[k]) && !node(a[k])) { lifted = true; continue; }
        walk(b[k], a[k], `${at}/${k}`, `${via}/${k}`, true, r);
      }
      if (lifted) out.push({ at, via, before: b, after: a, root: r });
      return;
    }
    if (bs || as || (inSej && !(node(b) && node(a)))) { out.push({ at, via, before: b, after: a, root: r ?? { at, before: b, after: a } }); return; }
    if (Array.isArray(b) && Array.isArray(a)) {
      const k = keyOf(b, a, D);
      if (k) {
        for (const [i, y] of a.entries()) { const j = b.findIndex((x) => x[k] === y[k]); walk(j < 0 ? undefined : b[j], y, `${at}/${i}`, `${via}[${y[k]}]`, inSej, r); }
        for (const [j, x] of b.entries()) if (!a.some((y) => y[k] === x[k])) walk(x, undefined, `${at}/${j}`, `${via}[${x[k]}]`, inSej, r);
      } else for (let i = 0; i < Math.max(a.length, b.length); i += 1) walk(b[i], a[i], `${at}/${i}`, `${via}/${i}`, inSej, r);
      return;
    }
    if (node(b) && node(a) && !Array.isArray(b) && !Array.isArray(a)) {
      for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) walk(b[k], a[k], `${at}/${k}`, `${via}/${k}`, inSej, r);
      return;
    }
    // A value or a container that came or went, or changed its kind: the SEJ nodes in it are the change.
    const nb = nodesIn(b, at, via, D), na = nodesIn(a, at, via, D);
    for (const p of new Set([...Object.keys(nb), ...Object.keys(na)])) {
      if (same(nb[p]?.node, na[p]?.node)) continue;
      out.push({ at: p, via: (na[p] ?? nb[p]).via, before: nb[p]?.node, after: na[p]?.node, root: { at: p, before: nb[p]?.node, after: na[p]?.node } });
    }
  };
  walk(sejView(before, D), sejView(after, D), '', '', false, null);
  return out;
}

/** The parts of a declaration that changed, other than SEJ: each first two members' names. @param {any} before @param {any} after @param {any} D */
function otherParts(before, after, D) {
  const names = new Set();
  const a = sejView(after, D), b = sejView(before, D);
  /** @param {any} x @param {any} y @param {string} at */
  const walk = (x, y, at) => {
    if (same(x, y)) return;
    if (isSej(x, D) || isSej(y, D)) return;
    if (node(x) && node(y) && Array.isArray(x) === Array.isArray(y) && at.split('/').length < 5) { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], `${at}/${k}`); return; }
    names.add(at.replace(/\/\d+/g, '').replace(/^\//, '') || 'declaration');
  };
  walk(b, a, '');
  return [...names];
}

/**
 * What the expression a change sits in answers on the example, in a declaration: the step's own scope (the given and each step before it) for a
 * step's binding, everything for a selection or the result.
 * @param {any} decl a declaration (sejView) @param {string} cap @param {any} ex @param {any} root {at, node} @param {any} D
 */
export function answerOf(decl, cap, ex, root, D) {
  const r = answerRaw(decl, cap, ex, root, D);
  return r && r.value !== undefined ? { value: JSON.parse(JSON.stringify(r.value ?? null)) } : r;
}

/** @param {any} decl @param {string} cap @param {any} ex one run @param {any} root @param {any} D */
function answerRaw(decl, cap, ex, root, D) {
  const sc = decl.scenarios?.[0];
  if (!sc || !root) return null;
  const named = Object.fromEntries((decl.semanticTransformations ?? []).map((/** @type {any} */ t) => [t.id, t]));
  /** @type {Record<string, any>} */
  const state = { ...ex.given };
  const m = /^\/scenarios\/0\/portBindings\/(\d+)\//.exec(root.at);
  const upTo = m ? Number(m[1]) : Infinity;
  for (const [i, pb] of (sc.portBindings ?? []).entries()) {
    if (i >= upTo) break;
    const name = String(sc.operations?.[i]?.operationId ?? '').replace(`${cap}.`, '');
    if (name && name in ex.answers) { state[name] = ex.answers[name]; continue; }
    const e = pb.configuration?.expression;
    if (!e) continue;
    const r = preview(e, { input: state }, named);
    if (r.refused !== undefined) return { refused: r.refused };
    if (name) state[name] = JSON.parse(JSON.stringify(r.value ?? null));
  }
  // A named transformation is previewed on what the first call to it hands it.
  const tx = /^\/semanticTransformations\/(\d+)\//.exec(root.at);
  if (tx) {
    const id = decl.semanticTransformations?.[Number(tx[1])]?.id;
    /** @type {any} */ let call = null;
    const find = (/** @type {any} */ x) => { if (call || !node(x)) return; if (x.op === 'call' && x.target === id) { call = x; return; } for (const v of Object.values(x)) find(v); };
    find((sc.portBindings ?? []).map((/** @type {any} */ p) => p.configuration));
    if (!call) return { none: true };
    const handed = preview(call.value, { input: state }, named);
    if (handed.refused !== undefined) return { refused: handed.refused };
    return preview(root.node, { input: handed.value }, named);
  }
  return preview(root.node, { input: state }, named);
}

/** A pointer in words (data/sej.json where): the kind of part it is in and which, or null. @param {any} decl @param {string} cap @param {string} at @param {any} D */
function whereOf(decl, cap, at, D) {
  const sc = decl?.scenarios?.[0];
  for (const w of D.sej.where) {
    const m = new RegExp('^' + w.pointer.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace('{i}', '(\\d+)')).exec(at);
    if (!m) continue;
    const id = String(sc?.[w.list]?.[Number(m[1])]?.[w.by] ?? '');
    if (w.whole && id === fill(w.whole.is, { cap })) return { word: w.whole.word, id: null };
    return { word: w.word, id: w.strip ? id.replace(fill(w.strip, { cap }), '') : id };
  }
  return null;
}

/**
 * What a step did to one capability's expressions: the changes, and what each expression it sits in answers on the example before and after.
 * @param {any} before a declaration or null @param {any} after a declaration @param {{ D: any, cap: string, example?: any }} o
 */
export function stripViewOf(before, after, o) {
  const { D, cap } = o, ex = o.example ?? null;
  const changes = sejChanges(before ?? {}, after, D);
  const sv0 = before ? sejView(before, D) : null, sv1 = sejView(after, D);
  // Each expression a change sits in is previewed once, whole.
  const roots = [...new Map(changes.map((ch) => [ch.root.at, ch.root])).values()].map((r) => ({
    at: r.at,
    runs: (ex?.runs ?? []).map((/** @type {any} */ run) => ({
      given: run.given,
      before: r.before === undefined || !sv0 ? null : answerOf(sv0, cap, run, { at: r.at, node: r.before }, D),
      after: r.after === undefined ? null : answerOf(sv1, cap, run, { at: r.at, node: r.after }, D),
    })),
  }));
  return {
    cap,
    changes: changes.map((ch) => ({ at: ch.at, via: ch.via, before: ch.before ?? null, after: ch.after ?? null, root: ch.root.at, has: { before: ch.before !== undefined, after: ch.after !== undefined }, where: whereOf(after, cap, ch.at, D) })),
    roots,
    example: ex?.label ?? null,
    others: otherParts(before ?? {}, after, D),
    isNew: !before,
  };
}

/** What an expression answered, as a word and its value. @param {any} paint @param {any} a @param {any} W */
export const answered = (paint, a, W) => (!a ? `<em>${esc(W.noAnswer)}</em>` : a.none ? `<em>${esc(W.uncalled)}</em>` : a.refused !== undefined ? `<span class="sev-need">${esc(W.refused)} ${esc(a.refused)}</span>` : `<code class="strip-val">${paint('json', JSON.stringify(a.value))}</code>`);

/** @param {any} item what stripViewOf returned, with `drawn` when the step put parts on the circuit @param {{ D: any, W: any, paint: (language: string, text: string) => string }} o @returns {string} */
export function stripHtmlOf(item, o) {
  const { D, W, paint } = o;
  const json = (/** @type {any} */ v) => paint('json', JSON.stringify(v, null, 2));
  const head = `<h3 data-t="strip-cap">${esc(W.of)} <b>${esc(item.cap)}</b></h3>`;
  // A step that changes no expression still says what it changed and draws what it put on the circuit (a capability created, a provider bound).
  const none = `<p class="ed-note" data-t="strip-none">${esc(W.none)}${item.others.length ? ` ${esc(W.changed)} ${esc(item.others.slice(0, 4).join(', '))}.` : ''}</p>`;
  const rows = item.changes.map((/** @type {any} */ ch) => {
    const where = ch.where ? (ch.where.text ?? (ch.where.id === null ? W[ch.where.word] : `${W[ch.where.word]} ${ch.where.id}`)) : '';
    const kind = !ch.has.before || ch.before === null ? W.added : !ch.has.after || ch.after === null ? W.removed : W.changedWord;
    return `<li class="strip-ch" data-at="${esc(ch.at)}"><div class="strip-head"><span class="strip-kind">${esc(kind)}</span>${where ? `<b>${esc(where)}</b>` : ''}<code class="strip-at" data-t="strip-at">${esc(ch.at)}</code></div><div class="strip-cols">${ch.has.before && ch.before !== null ? `<div class="strip-b"><small>${esc(W.before)}</small>${json(ch.before)}</div>` : ''}${ch.has.after && ch.after !== null ? `<div class="strip-a"><small>${esc(W.after)}</small>${json(ch.after)}</div>` : ''}</div></li>`;
  }).join('');
  const answers = item.example ? `<div class="strip-answers"><small>${esc(W.on)} ${esc(item.example)}</small><ul>${item.roots.map((/** @type {any} */ r) => `<li data-root="${esc(r.at)}"><code class="strip-at">${esc(r.at)}</code><ul>${r.runs.map((/** @type {any} */ x) => `<li><span>${esc(Object.entries(x.given).map(([k, v]) => `${k} ${v !== null && typeof v === 'object' ? JSON.stringify(v) : v}`).join(', '))}</span>${x.before !== null ? `<span>${esc(W.before)}</span>${answered(paint, x.before, W)}` : ''}<span>${esc(W.after)}</span>${answered(paint, x.after, W)}</li>`).join('')}</ul></li>`).join('')}</ul></div>` : `<p class="ed-note">${esc(W.noExample)}</p>`;
  const d = item.drawn;
  const line = (/** @type {any[]} */ parts, /** @type {any} */ x) => parts.map((p) => (p.w ? esc(W[p.w]) : p.b ? `<b>${esc(p.b === '.' ? x : x[p.b])}</b>` : `<code>${esc(x[p.code] ?? '')}</code>`)).join(' ');
  const drawn = d && (d.steps.length || d.providers.length || d.outcomes.length || d.inputs?.length || d.bindings?.length) ? `<div class="strip-drawn" data-t="strip-drawn"><small>${esc(W.drawn)}</small><ul>${D.sej.strip.drawn.map((/** @type {any} */ g) => (d[g.of] ?? []).map((/** @type {any} */ x) => `<li${g.t ? ` data-t="${g.t}"` : ''}>${line(g.line, x)}</li>`).join('')).join('')}</ul></div>` : '';
  // A source that left the screen whole (a command retired, a draft discarded) says so, whatever expressions it held.
  const gone = item.removed ? `<p class="ed-note" data-t="strip-gone">${esc(W.gone)}</p>` : '';
  if (!item.changes.length) return `<section class="strip-item" data-strip="${esc(item.cap)}">${head}${gone || none}${drawn}</section>`;
  const blocks = { changes: `<ul class="strip-list" data-t="strip-changes">${rows}</ul>`, drawn, answers };
  return `<section class="strip-item" data-strip="${esc(item.cap)}">${head}${gone}${D.sej.strip.blocks.map((/** @type {string} */ k) => /** @type {any} */ (blocks)[k]).join('')}</section>`;
}

/**
 * What a step did to the SEJ sources on the screen (sej/contracts/sej-source.schema.json), the world before against the world after
 * (js/from-sej.js applySejEdits): one strip view per source that changed, new or removed, in the same shape stripViewOf gives, so
 * stripHtmlOf draws it. Each change is the smallest expression node that differs, at its pointer in the source; each expression a change
 * sits in is previewed on the source's own examples, before and after; `drawn` is what the step put on the circuit, from the circuits the
 * sources resolve to (circuitDocOfSej), the fractal's bindings among them.
 *
 *   stripOfWorld(before, after, o)   before, after: { [key]: source }; o: { D } (D.sej for the slot naming) → [view]
 *   stripOfSources(before, after, o) one source before (or null when new) and after (or null when removed) → its view
 *   workedOf(source, example)        the scope an expression is previewed in: given, each call's answer, each value step worked out in order
 *   stripOfPairs(cap, pairs, o)      the same view from expressions named one by one (each at its pointer, before and after, with its runs)
 */

/** Where two expressions part, as the smallest nodes that differ, each at its pointer. @param {any} b @param {any} a @param {string} at @returns {{at: string, before: any, after: any}[]} */
function partsOf(b, a, at) {
  if (JSON.stringify(b) === JSON.stringify(a)) return [];
  if (!node(b) || !node(a) || Array.isArray(b) !== Array.isArray(a) || b.op !== a.op) return [{ at, before: b, after: a }];
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])];
  if (keys.some((k) => !(k in b) || !(k in a))) return [{ at, before: b, after: a }];
  return keys.flatMap((k) => partsOf(b[k], a[k], at + '/' + k));
}
/** @param {any} x @param {any} scope */
const tried = (x, scope) => (x === undefined ? null : preview(x, scope));
/**
 * A source worked out on one example as the kernels would run it: the given fields, each call's answer as the example keeps it, and each
 * value step evaluated in order on everything before it, so an outcome's selection sees every step's answer.
 * @param {any} src @param {any} ex
 */
export function workedOf(src, ex) {
  const input = { ...(ex?.given ?? {}) };
  for (const st of src?.steps ?? []) {
    if (st.provider) input[st.name] = ex?.answers?.[st.name] ?? null;
    else {
      const got = preview(st.expression, { input });
      input[st.name] = got.refused === undefined ? got.value : null;
    }
  }
  return { input };
}

/** @param {any} b @param {any} a @param {{ D?: any }} [o] */
export function stripOfSources(b, a, o = {}) {
  const s = a ?? b,
    examples = (a ?? b)?.examples ?? [];
  const pairs = [
    ...[...new Set([...(b?.steps ?? []), ...(a?.steps ?? [])].map((x) => x.name))].map((n) => ({
      root: '/steps/' + n + '/expression',
      where: { word: 'step', id: n },
      before: b?.steps?.find((/** @type {any} */ x) => x.name === n)?.expression,
      after: a?.steps?.find((/** @type {any} */ x) => x.name === n)?.expression,
    })),
    ...[...new Set([...(b?.outcomes ?? []), ...(a?.outcomes ?? [])].map((x) => x.id))].map((n) => ({
      root: '/outcomes/' + n + '/when',
      where: { word: 'selects', id: n },
      before: b?.outcomes?.find((/** @type {any} */ x) => x.id === n)?.when,
      after: a?.outcomes?.find((/** @type {any} */ x) => x.id === n)?.when,
    })),
  ];
  const changed = pairs.filter((p) => JSON.stringify(p.before) !== JSON.stringify(p.after));
  const changes = changed.flatMap((p) =>
    (p.before === undefined || p.after === undefined ? [{ at: p.root, before: p.before, after: p.after }] : partsOf(p.before, p.after, p.root)).map((c) => ({
      at: c.at,
      via: null,
      before: c.before ?? null,
      after: c.after ?? null,
      root: p.root,
      has: { before: c.before !== undefined, after: c.after !== undefined },
      where: p.where,
    })),
  );
  const roots = changed.map((p) => ({
    at: p.root,
    runs: examples.map((/** @type {any} */ ex) => ({
      given: ex.given ?? {},
      before: tried(p.before, workedOf(b, ex)),
      after: tried(p.after, workedOf(a, ex)),
    })),
  }));
  const others = [];
  for (const st of a?.steps ?? []) {
    const was = b?.steps?.find((/** @type {any} */ x) => x.name === st.name);
    if (was && (was.provider ?? null) !== (st.provider ?? null)) others.push('provider of ' + st.name);
  }
  if (JSON.stringify(b?.given ?? []) !== JSON.stringify(a?.given ?? [])) others.push('inputs');
  const doc = (/** @type {any} */ x) => (x ? circuitDocOfSej(x, o.D?.sej?.derives ? { derives: o.D.sej.derives } : {}) : null);
  const d0 = doc(b),
    d1 = doc(a);
  const has = (/** @type {any} */ d, /** @type {string} */ k, /** @type {string} */ id) => !!d && d[k].some((/** @type {any} */ x) => (x.name ?? x.id) === id);
  const drawn = d1
    ? {
        steps: d1.operations.filter((/** @type {any} */ x) => !has(d0, 'operations', x.name)).map((/** @type {any} */ x) => ({ name: x.name, slot: x.slot, platform: d1.slots.find((/** @type {any} */ y) => y.id === x.slot)?.platform ?? '' })),
        bindings: (a?.steps ?? [])
          .filter((/** @type {any} */ st) => st.provider && b?.steps?.find((/** @type {any} */ x) => x.name === st.name) && (b.steps.find((/** @type {any} */ x) => x.name === st.name).provider ?? null) !== st.provider)
          .map((/** @type {any} */ st) => ({ provider: st.provider, port: st.provider + '-request.v1', slot: d1.operations.find((/** @type {any} */ x) => x.name === st.name)?.slot ?? '' })),
        providers: d1.providers.filter((/** @type {any} */ x) => !has(d0, 'providers', x.id)).map((/** @type {any} */ x) => x.id),
        outcomes: d1.then.variants.filter((/** @type {any} */ x) => !d0?.then.variants.some((/** @type {any} */ y) => y.id === x.id)).map((/** @type {any} */ x) => x.id),
        inputs: (a?.given ?? []).filter((/** @type {any} */ f) => !(b?.given ?? []).some((/** @type {any} */ g) => g.name === f.name)).map((/** @type {any} */ f) => f.name),
      }
    : null;
  return {
    cap: s?.id ?? '',
    changes,
    roots,
    example: examples.length ? examples.map((/** @type {any} */ x) => x.label).join(' · ') : null,
    others,
    isNew: !b,
    removed: !a,
    drawn,
  };
}

/**
 * The strip of expressions named one by one rather than read from sources: each pair is an expression at its pointer, before (null when
 * written) and after (null when removed), with what it answered on the examples it was previewed on. For a view that shows the expressions a
 * step wrote or changed where they are kept elsewhere (the capability foundation's runs). The same view stripOfSources gives, so
 * stripHtmlOf draws it.
 *
 *   stripOfPairs(cap, pairs, o)   pairs: [{ at, label?, before, after, runs?: [{ given, before?: {value}|{refused}, after: {value}|{refused} }] }];
 *                                 o: { example? } the examples' label → a view
 */
export function stripOfPairs(cap, pairs, o = {}) {
  const changes = pairs.flatMap((p) =>
    (p.before === null || p.after === null ? [{ at: p.at, before: p.before, after: p.after }] : partsOf(p.before, p.after, p.at)).map((c) => ({
      at: c.at,
      via: null,
      before: c.before ?? null,
      after: c.after ?? null,
      root: p.at,
      has: { before: c.before !== null && c.before !== undefined, after: c.after !== null && c.after !== undefined },
      where: p.label ? { text: p.label } : null,
    })),
  );
  return {
    cap,
    changes,
    roots: pairs.filter((p) => p.runs?.length).map((p) => ({ at: p.at, runs: p.runs ?? [] })),
    example: o.example ?? null,
    others: [],
    isNew: false,
    removed: false,
    drawn: null,
  };
}

/** @param {any} before @param {any} after @param {{ D?: any }} [o] */
export function stripOfWorld(before, after, o = {}) {
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])];
  return keys
    .filter((k) => JSON.stringify(before?.[k] ?? null) !== JSON.stringify(after?.[k] ?? null))
    .map((k) => stripOfSources(before?.[k] ?? null, after?.[k] ?? null, o));
}

/**
 * What one part of a circuit document holds, read from the document itself (a circuit with or without a source): an operation's
 * expression (its configuration, else the expression its binding carries), an outcome's selection, or none. For the click that reveals a
 * component's SEJ in any design, on any circuit the engine draws.
 *
 *   revealOfDoc(doc, part)   part: "operation:<name>" | "variant:<id>" → { kind, id, expression: an SEJ node or null, binding: the parsed
 *                            binding or null }
 */
export function revealOfDoc(doc, part) {
  const [kind, ...rest] = String(part).split(':'),
    id = rest.join(':');
  if (kind === 'variant') {
    const v = (doc?.then?.variants ?? []).find((/** @type {any} */ x) => x.id === id);
    return { kind, id, expression: v?.when?.expression ?? null, binding: null };
  }
  const op = (doc?.operations ?? []).find((/** @type {any} */ x) => x.name === id || x.slot === id);
  let binding = null;
  try {
    binding = op?.binding ? JSON.parse(op.binding) : null;
  } catch {
    binding = null;
  }
  const expression = op?.configuration?.expression ?? (binding && node(binding.expression) ? binding.expression : null);
  return { kind: 'operation', id, expression: expression ?? null, binding };
}
