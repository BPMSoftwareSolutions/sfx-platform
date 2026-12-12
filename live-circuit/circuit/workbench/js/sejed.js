// @ts-check
/**
 * The guided SEJ editor: an expression as a tree of operators, each node picked from the 48 the kernels evaluate (grouped by what they do, the
 * pure profile's marked), each member edited by the shape the kernels' evaluator reads it in (data/kernel.json `sej.operators[].reads`): an
 * expression is a child node, a list or a map holds child nodes, and anything read as written is typed. Beside it, the expression previewed
 * against a sample input by the kernels' own semantics (js/sej.js), what it would be refused for, the named transformations a `call` reaches, and
 * the JSON whole, which can be typed too. It edits a step's expression, a named transformation, or what selects an outcome. Pure; every word is
 * data (surface.json `sej`).
 */
import { esc } from '../../sej/js/draw.js';
import { cut } from './draw.js';
import { fill, live } from '../../sej/js/model.js';
import { itemOf } from './model.js';
import { answerPathOf, btn, foot, icon } from './lens.js';
import { configurationOf, selectsOf } from '../../sej/js/declaration.js';
import { preview } from '../../sej/js/sej.js';
import { editOf, paintOf } from '../../agent/js/syntax.js';
// ------------------------------------------------------------------ the tree

/** The segments of a node's address: '' is the root, members and indexes joined by '/'. @param {string} at */
const segs = (at) => (at ? at.split('/') : []);
/** The node at an address. @param {any} tree @param {string} at */
export const nodeAt = (tree, at) => segs(at).reduce((n, s) => (n == null ? n : n[s]), tree);
/** A copy of the tree with the node at an address replaced. @param {any} tree @param {string} at @param {any} node @returns {any} */
export function setAt(tree, at, node) {
  const ss = segs(at);
  if (!ss.length) return node;
  const copy = structuredClone(tree);
  let cur = copy;
  for (const s of ss.slice(0, -1)) cur = cur[s];
  cur[ss[ss.length - 1]] = node;
  return copy;
}
/** The node above one: the nearest address above it that holds an operator. @param {any} tree @param {string} at */
export function parentOf(tree, at) {
  const ss = segs(at);
  for (let k = ss.length - 1; k >= 0; k -= 1) { const up = ss.slice(0, k).join('/'); const n = nodeAt(tree, up); if (n && typeof n === 'object' && !Array.isArray(n) && typeof n.op === 'string') return up; }
  return '';
}
/**
 * An operator's shape: its members by how the evaluator reads them, and which it can't do without.
 * @param {any} D @param {string} op
 * @returns {{ expressions: string[], lists: string[], maps: string[], raw: string[], required: string[], pure: boolean } | null}
 */
export function shapeOf(D, op) {
  const o = D.kernel.sej.operators.find((/** @type {any} */ x) => x.op === op);
  if (!o) return null;
  const r = o.reads ?? { expressions: [], lists: [], maps: [], raw: [] };
  const optional = D.surface.sej.optional;
  const required = o.shape?.required ?? [...r.expressions, ...r.lists, ...r.maps, ...r.raw.filter((/** @type {string} */ m) => !optional.includes(m))];
  return { ...r, required, pure: o.pure };
}
/** A new node of an operator, keeping what the node it replaces has in the same members. @param {any} D @param {string} op @param {any} was */
export function skeletonOf(D, op, was) {
  const sh = shapeOf(D, op);
  /** @type {Record<string, any>} */
  const n = { op };
  if (!sh) return n;
  for (const m of sh.expressions) n[m] = was?.[m] ?? (sh.required.includes(m) ? { op: 'literal', value: null } : undefined);
  for (const m of sh.lists) n[m] = Array.isArray(was?.[m]) ? was[m] : [];
  for (const m of sh.maps) n[m] = was?.[m] && typeof was[m] === 'object' && !Array.isArray(was[m]) ? was[m] : {};
  for (const m of sh.raw) if (sh.required.includes(m) || was?.[m] !== undefined) n[m] = was?.[m] ?? (m === 'value' ? null : '');
  return Object.fromEntries(Object.entries(n).filter(([, v]) => v !== undefined));
}
/** A member typed as written: JSON where it reads as JSON (a literal's value), a flag, else the text. @param {string} member @param {string} text */
const asWritten = (member, text) => {
  if (member === 'value' || member === 'stripBom') { try { return JSON.parse(text); } catch { return text; } }
  return text;
};

/**
 * Apply one command of the editor to its form: pick an operator for a node, give a node a member, add or remove a list item or a map entry, set a
 * member as written, or select a node.
 * @param {any} form @param {any} D @param {any} c @returns {any}
 */
export function sejStep(form, D, c) {
  let tree; try { tree = JSON.parse(form.sej ?? 'null'); } catch { return form; }
  const at = c.at ?? form.sejAt ?? '';
  const node = nodeAt(tree, at);
  const put = (/** @type {any} */ t, /** @type {string} */ sel = at) => ({ ...form, sej: JSON.stringify(t, null, 2), sejAt: sel });
  if (c.select !== undefined) return { ...form, sejAt: c.select };
  if (c.op) return put(setAt(tree, at, skeletonOf(D, c.op, node)));
  if (c.make) return put(setAt(tree, at, { ...node, [c.make]: { op: 'literal', value: null } }), at ? `${at}/${c.make}` : c.make);
  if (c.add) {
    const sh = shapeOf(D, node?.op);
    if (sh?.lists.includes(c.add)) { const list = [...(node[c.add] ?? []), { op: 'literal', value: null }]; return put(setAt(tree, at, { ...node, [c.add]: list }), `${at ? `${at}/` : ''}${c.add}/${list.length - 1}`); }
    const key = String(form.sejKey ?? '').trim();
    if (!key || (node[c.add] ?? {})[key] !== undefined) return form;
    return { ...put(setAt(tree, at, { ...node, [c.add]: { ...(node[c.add] ?? {}), [key]: { op: 'literal', value: null } } }), `${at ? `${at}/` : ''}${c.add}/${key}`), sejKey: '' };
  }
  if (c.remove) {
    const v = node[c.remove];
    const next = Array.isArray(v) ? v.filter((/** @type {any} */ _x, /** @type {number} */ i) => String(i) !== String(c.key)) : Object.fromEntries(Object.entries(v ?? {}).filter(([k]) => k !== c.key));
    return put(setAt(tree, at, { ...node, [c.remove]: next }));
  }
  if (c.set) return put(setAt(tree, at, { ...node, [c.set]: c.value }));
  return form;
}

/** A form after typing: a member typed into a node (a field named sej@<address>@<member>) is written into the tree. @param {any} form @param {any} D */
export function sejTyped(form, D) {
  const keys = Object.keys(form).filter((k) => k.startsWith('sej@'));
  if (!keys.length) return form;
  let next = { ...form };
  for (const k of keys) {
    const [, at, member] = k.split('@');
    let tree; try { tree = JSON.parse(next.sej ?? 'null'); } catch { break; }
    const node = nodeAt(tree, at);
    if (node && typeof node === 'object') next = { ...next, sej: JSON.stringify(setAt(tree, at, { ...node, [member]: asWritten(member, String(form[k])) }), null, 2) };
    delete next[k];
  }
  return next;
}

// ------------------------------------------------------------------ what it finds

/**
 * What the kernels would refuse in an expression, and what they bound: an operator they don't evaluate, a member it can't do without, a call to
 * no named transformation; an operator outside the pure profile, and the pure profile's limits on depth and size, noted.
 * @param {any} tree @param {any} D @param {Record<string, any>} named @returns {{severity: string, at: string, message: string}[]}
 */
export function sejFindingsOf(tree, D, named) {
  const W = D.surface.sej.found, lim = D.kernel.sej.limits;
  /** @type {{severity: string, at: string, message: string}[]} */
  const out = [];
  let nodes = 0, deepest = 0;
  /** @param {any} n @param {string} at @param {number} depth */
  const walk = (n, at, depth) => {
    if (!n || typeof n !== 'object' || Array.isArray(n)) return;
    nodes += 1; deepest = Math.max(deepest, depth);
    const sh = shapeOf(D, n.op);
    if (!sh) { out.push({ severity: 'danger', at: at || '/', message: fill(W.unknown, { op: String(n.op) }) }); return; }
    for (const m of sh.required) if (n[m] === undefined) out.push({ severity: 'danger', at: at || '/', message: fill(W.lacks, { op: n.op, member: m }) });
    if (!sh.pure) out.push({ severity: 'info', at: at || '/', message: fill(W.impure, { op: n.op }) });
    if (n.op === 'call' && !named[n.target]) out.push({ severity: 'danger', at: at || '/', message: fill(W.call, { target: String(n.target ?? '') }) });
    const sub = (/** @type {string} */ m) => (at ? `${at}/${m}` : m);
    for (const m of sh.expressions) walk(n[m], sub(m), depth + 1);
    for (const m of sh.lists) (n[m] ?? []).forEach((/** @type {any} */ x, /** @type {number} */ i) => walk(x, sub(`${m}/${i}`), depth + 1));
    for (const m of sh.maps) for (const [k, x] of Object.entries(n[m] ?? {})) walk(x, sub(`${m}/${k}`), depth + 1);
  };
  walk(tree, '', 1);
  if (deepest > lim.depth) out.push({ severity: 'info', at: '/', message: fill(W.depth, { n: deepest, of: lim.depth }) });
  if (nodes > lim.nodes) out.push({ severity: 'info', at: '/', message: fill(W.nodes, { n: nodes, of: lim.nodes }) });
  return out;
}

/** The named transformations an expression's calls reach, through the ones they call. @param {any} tree @param {Record<string, any>} named */
export function callsOf(tree, named) {
  const reached = new Set();
  /** @param {any} n */
  const walk = (n) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach(walk); return; }
    if (n.op === 'call' && typeof n.target === 'string' && !reached.has(n.target)) { reached.add(n.target); if (named[n.target]) walk(named[n.target].expression); }
    for (const v of Object.values(n)) if (v && typeof v === 'object') walk(v);
  };
  walk(tree);
  return [...reached];
}

// ------------------------------------------------------------------ what it edits

/** The named transformations of a capability's source, by id. @param {any} S */
export const namedOf = (S) => Object.fromEntries((S.E.circuits[S.cap]?.bundle?.semanticTransformations ?? []).map((/** @type {any} */ t) => [t.id, t]));

/** A sample input from a capability's request: each field with a value of its type. @param {any} S @param {any} D */
function sampleOf(S, D) {
  const ex = D.surface.sej.samples;
  return Object.fromEntries((S.E.circuits[S.cap]?.given?.fields ?? []).filter(live).map((/** @type {any} */ f) => [f.name, f.schema?.enum?.[0] ?? ex[f.type] ?? null]));
}

/** The expression a target holds now: a step's, an outcome's selection, a named transformation's, or a new one's. @param {any} S @param {any} D @param {string} target */
function expressionOf(S, D, target) {
  const [kind, ...rest] = target.split(':'), key = rest.join(':');
  if (kind === 'op') { const op = itemOf(S.E, S.cap, 'operation', key, D); return op ? configurationOf(S.E, D, S.cap, op)?.expression ?? { op: 'object', fields: {} } : null; }
  if (kind === 'when') { const w = itemOf(S.E, S.cap, 'variant', key, D)?.when; return w && (w.expression || w.step) ? selectsOf(w) : { op: 'equals', left: { op: 'path', from: 'input', path: '' }, right: { op: 'literal', value: true } }; }
  if (kind === 'tx') return (S.E.circuits[S.cap]?.bundle?.semanticTransformations ?? [])[Number(key)]?.expression ?? { op: 'object', fields: {} };
  return { op: 'object', fields: {} };
}

/** The values the editor opens with. @param {any} S @param {any} D @param {string} target */
export function sejFormOf(S, D, target) {
  const [kind, key] = target.split(':');
  const tx = kind === 'tx' ? (S.E.circuits[S.cap]?.bundle?.semanticTransformations ?? [])[Number(key)] : null;
  const was = JSON.stringify(expressionOf(S, D, target), null, 2);
  // A step or an outcome written as its expression starts from nothing: the circuit is drawn from the expression when it is saved.
  const fresh = kind === 'new-step' ? { stepName: '', stepCall: '' } : kind === 'new-outcome' ? { outcomeId: '', classification: 'success' } : {};
  return { sej: was, sejWas: kind.startsWith('new-') ? '' : was, sejAt: '', sejInput: JSON.stringify(sampleOf(S, D), null, 2), sejKey: '', txId: tx?.id ?? '', ...fresh };
}

/** The edits a save makes, by what the editor holds. @param {any} S @param {any} D @returns {{ edits: any[], sel: string | null }} */
export function sejCommit(S, D) {
  const ed = S.editor, cap = S.cap, tree = JSON.parse(S.form.sej);
  const [kind, ...rest] = String(ed.key).split(':'), key = rest.join(':');
  if (kind === 'op') {
    const op = itemOf(S.E, cap, 'operation', key, D);
    const configuration = { ...(op.configuration ?? {}), expression: tree };
    return { edits: [{ verb: 'set', cap, kind: 'operation', key, field: 'configuration', value: configuration }, { verb: 'set', cap, kind: 'operation', key, field: 'compose', value: null }, { verb: 'set', cap, kind: 'operation', key, field: 'binding', value: JSON.stringify(configuration) }], sel: `operation:${key}` };
  }
  if (kind === 'when') {
    // What it selects on: the step whose answer the expression reads (its first path into a step), else the circuit's last step and where its answer is.
    const v = itemOf(S.E, cap, 'variant', key, D);
    const steps = (S.E.circuits[cap].operations ?? []).filter(live).filter((/** @type {any} */ o) => !o.for).map((/** @type {any} */ o) => o.name);
    /** @type {any} */
    let found = null;
    /** @param {any} n */
    const walk = (n) => { if (!n || typeof n !== 'object' || found) return; if (Array.isArray(n)) { n.forEach(walk); return; } if (n.op === 'path' && typeof n.path === 'string' && (n.from ?? 'input') === 'input') { const [head, ...tail] = n.path.split('.'); if (steps.includes(head)) { found = { step: head, path: tail.join('.') || answerPathOf(S, D, head) }; return; } } Object.values(n).forEach(walk); };
    walk(tree);
    const base = v.when?.step ? { step: v.when.step, path: v.when.path } : found ?? { step: steps[steps.length - 1] ?? '', path: answerPathOf(S, D, steps[steps.length - 1] ?? '') };
    return { edits: [{ verb: 'set', cap, kind: 'variant', key, field: 'when', value: { ...base, expression: tree } }], sel: `variant:${key}` };
  }
  const list = [...(S.E.circuits[cap].bundle?.semanticTransformations ?? [])];
  const entry = { id: String(S.form.txId).trim(), expression: tree };
  if (kind === 'tx') list[Number(key)] = entry; else list.push(entry);
  return { edits: [{ verb: 'set', cap, kind: 'capability', field: 'bundle.semanticTransformations', value: list }], sel: null };
}

// ------------------------------------------------------------------ the editor

/** What keeps a step or an outcome written as its expression from being saved: its name, and that nothing of that name is there. @param {any} S @param {any} D @param {string} kind @returns {string} */
export function newProblemOf(S, D, kind) {
  const W = D.surface.sej, c = S.E.circuits[S.cap];
  if (kind === 'new-step') {
    const n = String(S.form.stepName ?? '').trim();
    if (!/^[a-z][a-z0-9-]*$/.test(n)) return W.badStep;
    if ((c.operations ?? []).some((/** @type {any} */ o) => live(o) && (o.name === n || o.name === `${n}-request`))) return W.dupStep;
  }
  if (kind === 'new-outcome') {
    const n = String(S.form.outcomeId ?? '').trim();
    if (!/^[A-Z][A-Z0-9_]*$/.test(n)) return W.badOutcome;
    if ((c.then?.variants ?? []).some((/** @type {any} */ v) => live(v) && v.id === n)) return W.dupOutcome;
  }
  return '';
}

/** One node of the tree, and its children under the members that hold them. @param {any} D @param {any} n @param {string} at @param {string} sel @param {string} label @returns {string} */
function treeOf(D, n, at, sel, label) {
  const W = D.surface.sej, G = W.groups;
  if (!n || typeof n !== 'object' || Array.isArray(n)) return `<li class="sej-n bare">${btn(`sej-node:${at || '/'}`, { sej: { select: at } }, `<small>${esc(label)}</small>${paintOf(D.languages, 'json', cut(JSON.stringify(n), 60, 8))}`, `sej-at${sel === at ? ' on' : ''}`)}</li>`;
  const group = G.find((/** @type {any} */ g) => g.ops.includes(n.op));
  const sh = shapeOf(D, n.op);
  const brief = n.op === 'literal' ? cut(JSON.stringify(n.value), 48, 8) : n.op === 'path' ? `${n.from ?? 'input'}.${n.path ?? ''}` : ['as', 'target', 'code', 'pattern', 'template', 'separator', 'document'].map((m) => n[m]).filter((v) => typeof v === 'string' && v).join(' · ');
  const sub = (/** @type {string} */ m) => (at ? `${at}/${m}` : m);
  const kids = !sh ? [] : [
    ...sh.expressions.filter((m) => n[m] !== undefined).map((m) => treeOf(D, n[m], sub(m), sel, m)),
    ...sh.lists.flatMap((m) => (n[m] ?? []).map((/** @type {any} */ x, /** @type {number} */ i) => treeOf(D, x, sub(`${m}/${i}`), sel, `${m} ${i + 1}`))),
    ...sh.maps.flatMap((m) => Object.entries(n[m] ?? {}).map(([k, x]) => treeOf(D, x, sub(`${m}/${k}`), sel, `${m} · ${k}`))),
  ];
  return `<li class="sej-n g-${esc(group?.id ?? 'other')}">${btn(`sej-node:${at || '/'}`, { sej: { select: at } }, `<small>${esc(label)}</small>${icon(group?.glyph ?? 'braces')}<b>${esc(n.op)}</b>${sh && !sh.pure ? `<i class="impure">${esc(W.impureMark)}</i>` : ''}${brief ? (n.op === 'literal' ? paintOf(D.languages, 'json', brief) : `<code>${esc(brief)}</code>`) : ''}`, `sej-at${sel === at ? ' on' : ''}`)}${kids.length ? `<ul>${kids.join('')}</ul>` : ''}</li>`;
}

/** The open node: its operator, picked from the 48 by group, and its members by their shape. @param {any} S @param {any} D @param {any} tree */
function nodePanelOf(S, D, tree) {
  const W = D.surface.sej, at = S.form.sejAt ?? '', n = nodeAt(tree, at), sh = n && typeof n === 'object' ? shapeOf(D, n.op) : null;
  const sub = (/** @type {string} */ m) => (at ? `${at}/${m}` : m);
  const picker = W.groups.map((/** @type {any} */ g) => `<div class="sej-g g-${esc(g.id)}"><span>${icon(g.glyph)}${esc(g.word)}</span><div>${g.ops.map((/** @type {string} */ op) => btn(`sej-op:${op}`, { sej: { at, op } }, `${esc(op)}${shapeOf(D, op)?.pure ? '' : `<i class="impure">${esc(W.impureMark)}</i>`}<span class="pop" role="tooltip"><b>${esc(op)}</b><span>${esc(W.ops[op] ?? '')}</span></span>`, `opt sej-pick${n?.op === op ? ' on' : ''}`)).join('')}</div></div>`).join('');
  const members = !sh ? '' : [
    // A member read as JSON (asWritten) is typed in JSON's colours, as every field that takes JSON is.
    ...sh.raw.map((m) => `<label class="fld"><span>${esc(fill(W.member, { member: m }))}</span>${m === 'value'
      ? editOf(D.languages, 'json', n[m] === undefined ? '' : JSON.stringify(n[m]), `data-t="input:sej@${esc(at)}@${esc(m)}" data-form="sej@${esc(at)}@${esc(m)}" rows="1" placeholder="${esc(W.hints[m] ?? '')}"`)
      : `<input data-t="input:sej@${esc(at)}@${esc(m)}" data-form="sej@${esc(at)}@${esc(m)}" class="mono" value="${esc(n[m] === undefined ? '' : typeof n[m] === 'string' ? n[m] : JSON.stringify(n[m]))}" placeholder="${esc(W.hints[m] ?? '')}" autocomplete="off" spellcheck="false">`}</label>`),
    ...sh.expressions.map((m) => `<div class="sej-m"><span>${esc(m)}</span>${n[m] === undefined ? btn(`sej-make:${m}`, { sej: { at, make: m } }, `${icon('plus')}<span>${esc(W.give)}</span>`, 'act ghost') : btn(`sej-go:${sub(m)}`, { sej: { select: sub(m) } }, `${icon('chev-right')}<span>${esc(n[m]?.op ?? JSON.stringify(n[m]))}</span>`, 'act ghost')}</div>`),
    ...sh.lists.map((m) => `<div class="sej-m"><span>${esc(m)}</span>${(n[m] ?? []).map((/** @type {any} */ x, /** @type {number} */ i) => `${btn(`sej-go:${sub(`${m}/${i}`)}`, { sej: { select: sub(`${m}/${i}`) } }, `<span>${i + 1} · ${esc(x?.op ?? JSON.stringify(x))}</span>`, 'act ghost')}${btn(`sej-remove:${m}/${i}`, { sej: { at, remove: m, key: String(i) } }, `${icon('trash')}<span class="sr">${esc(W.remove)}</span>`, 'act ghost icon-only')}`).join('')}${btn(`sej-add:${m}`, { sej: { at, add: m } }, `${icon('plus')}<span>${esc(W.addItem)}</span>`, 'act ghost')}</div>`),
    ...sh.maps.map((m) => `<div class="sej-m"><span>${esc(m)}</span>${Object.entries(n[m] ?? {}).map(([k, x]) => `${btn(`sej-go:${sub(`${m}/${k}`)}`, { sej: { select: sub(`${m}/${k}`) } }, `<span>${esc(k)} · ${esc(/** @type {any} */ (x)?.op ?? JSON.stringify(x))}</span>`, 'act ghost')}${btn(`sej-remove:${m}/${k}`, { sej: { at, remove: m, key: k } }, `${icon('trash')}<span class="sr">${esc(W.remove)}</span>`, 'act ghost icon-only')}`).join('')}<input data-t="input:sejKey" data-form="sejKey" class="mono" value="${esc(S.form.sejKey ?? '')}" placeholder="${esc(W.keyHint)}" autocomplete="off" spellcheck="false">${btn(`sej-add:${m}`, { sej: { at, add: m } }, `${icon('plus')}<span>${esc(W.addEntry)}</span>`, 'act ghost')}</div>`),
  ].join('');
  const up = at ? btn('sej-up', { sej: { select: parentOf(tree, at) } }, `${icon('arrow-up')}<span>${esc(W.up)}</span>`, 'act ghost') : '';
  return `<div class="sej-node-panel"><p class="ed-note">${esc(fill(W.at, { at: at || W.root }))}${up}</p><div class="sej-picker">${picker}</div>${members}</div>`;
}

/** The guided editor. @param {any} S @param {any} D @returns {string} */
export function sejEditorOf(S, D) {
  const W = D.surface.sej, ed = S.editor;
  let tree, bad = '';
  try { tree = JSON.parse(S.form.sej ?? 'null'); } catch (e) { bad = /** @type {Error} */ (e).message; }
  const named = namedOf(S);
  const [kind] = String(ed.key).split(':');
  let input = null, inputBad = false; try { input = JSON.parse(S.form.sejInput ?? 'null'); } catch { inputBad = true; }
  const found = bad ? [{ severity: 'danger', at: '/', message: fill(W.found.unreadable, { why: bad }) }] : sejFindingsOf(tree, D, named);
  if (kind === 'tx' || kind === 'tx-new') { const id = String(S.form.txId ?? '').trim(); if (!/^[a-z0-9][a-z0-9._:-]*$/.test(id)) found.push({ severity: 'danger', at: '/', message: W.found.txId }); }
  const result = bad || inputBad ? null : preview(tree, { input }, named);
  const reached = bad ? [] : callsOf(tree, named);
  const head = `<h3>${icon('derive')}${esc(fill(W.titles[kind] ?? W.titles.tx, { key: String(ed.key).split(':').slice(1).join(':') }))}</h3><p class="ed-note">${esc(kind.startsWith('new-') ? W.noteNew : W.note)}</p>`;
  const bad_ = newProblemOf(S, D, kind);
  const fresh = kind === 'new-step' ? `<label class="fld"><span>${esc(W.stepName)}</span><input data-t="input:stepName" data-form="stepName" class="mono" value="${esc(S.form.stepName ?? '')}" placeholder="${esc(W.stepNameHint)}" autocomplete="off" spellcheck="false"></label><label class="fld"><span>${esc(W.stepCall)}</span><input data-t="input:stepCall" data-form="stepCall" class="mono" value="${esc(S.form.stepCall ?? '')}" placeholder="${esc(W.stepCallHint)}" autocomplete="off" spellcheck="false"></label>` : kind === 'new-outcome' ? `<label class="fld"><span>${esc(W.outcomeId)}</span><input data-t="input:outcomeId" data-form="outcomeId" class="mono" value="${esc(S.form.outcomeId ?? '')}" placeholder="${esc(W.outcomeIdHint)}" autocomplete="off" spellcheck="false"></label><div class="fld"><span>${esc(W.classification)}</span><div class="opts" role="radiogroup">${['success', 'failure'].map((v) => btn(`opt:classification:${v}`, { opt: { name: 'classification', value: v } }, `<span>${esc(W.classes[v])}</span>`, `opt${S.form.classification === v ? ' on' : ''}`)).join('')}</div></div>` : '';
  const txId = kind === 'tx' || kind === 'tx-new' ? `<label class="fld"><span>${esc(W.txId)}</span><input data-t="input:txId" data-form="txId" class="mono" value="${esc(S.form.txId ?? '')}" placeholder="${esc(W.txHint)}" autocomplete="off" spellcheck="false"></label>` : '';
  const tree_ = bad ? `<p class="ed-note warn">${icon('alert')}${esc(fill(W.found.unreadable, { why: bad }))}</p>` : `<ul class="sej-tree">${treeOf(D, tree, '', S.form.sejAt ?? '', W.root)}</ul>`;
  const out = result ? (result.refused !== undefined ? `<p class="sej-out refused">${icon('alert')}<span>${esc(fill(W.refused, { code: result.refused }))}</span></p>` : `<pre class="sej-out" data-t="sej-result">${paintOf(D.languages, 'json', JSON.stringify(result.value, null, 2))}</pre>`) : `<p class="ed-note">${esc(W.noPreview)}</p>`;
  const finds = found.length ? `<ul class="raw-errors">${found.slice(0, 12).map((x) => `<li class="sev-${x.severity === 'danger' ? 'danger' : 'need'}">${icon(x.severity === 'danger' ? 'alert' : 'info')}<code>${esc(x.at)}</code><span>${esc(x.message)}</span></li>`).join('')}</ul>` : `<p class="ed-note ok">${icon('check-circle')}${esc(W.holds)}</p>`;
  const calls = reached.length ? `<p class="ed-note">${icon('connect')}${esc(fill(W.calls, { list: reached.join(', ') }))}</p>` : '';
  return `<div class="editor sej" data-editor="sej">${head}${fresh}${bad_ ? `<p class="ed-note warn">${icon('alert')}${esc(bad_)}</p>` : ''}${txId}<div class="sej-cols"><div>${tree_}${bad ? '' : nodePanelOf(S, D, tree)}</div><div><label class="fld"><span>${esc(W.input)}</span>${editOf(D.languages, 'json', S.form.sejInput ?? '', 'data-t="input:sejInput" data-form="sejInput" rows="5"')}</label><div class="fld"><span>${esc(W.result)}</span>${out}</div>${finds}${calls}${S.form.sejWas && S.form.sejWas !== S.form.sej ? `<div class="fld"><span>${esc(W.before)}</span><pre class="sej-out sej-was" data-t="sej-before">${paintOf(D.languages, 'json', S.form.sejWas)}</pre></div>` : ''}<label class="fld"><span>${esc(W.json)}</span>${editOf(D.languages, 'json', S.form.sej ?? '', 'data-t="input:sej" data-form="sej" rows="8"')}</label></div></div>${foot(D, W.ok, found.some((x) => x.severity === 'danger') || !!bad_)}</div>`;
}
