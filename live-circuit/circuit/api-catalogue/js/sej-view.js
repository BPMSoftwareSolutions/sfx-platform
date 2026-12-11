// @ts-check
/**
 * The SEJ a capability is written in, on the screen (the API catalogue maintenance design's js/sej-view.js, adopted at sfx-website 8befee1d).
 * A capability's logic is SEJ: how each step's request is composed, every value worked out, and what selects each outcome. Wherever a command or
 * a capability is made, this draws that SEJ as written (in colour, by the coding agent's code renderer, agent/js/syntax.js), worked out on an
 * example the way the kernels evaluate it (the one SEJ engine's evaluator, sej/js/sej.js, held to theirs by sej/sej.test.mjs), and, when a
 * step changed it, what it did, before and after, by the one engine's strip (sej/js/sej-strip.js). Everything it draws is data: a circuit's
 * operations and outcomes, a capability's source (data/sej, data/kinds.json templates), the example from the template's `trial`, and its
 * words from `surface.editors.sej` and `surface.strip`. Nothing here names a command or a template. Pure: the same in the browser and in Node.
 */
import { cut } from '../../workbench/js/draw.js';
import { icon } from '../../workbench/js/lens.js';
import { clone, fillAll } from '../../workbench/js/model.js';
import { preview } from '../../sej/js/sej.js';
import { circuitDocOfSej } from '../../sej/js/from-sej.js';
import { stripHtmlOf, stripOfWorld } from '../../sej/js/sej-strip.js';
import { codeOf, inlineOf, paintOf, valuesOf } from '../../agent/js/syntax.js';
import { fill } from '../../sql/sql.js';
import { esc } from '../../sej/js/draw.js';

/** @typedef {{ name: string, kind: string, expr: any, calls: string | null, raw: string | null }} Step */
/** @typedef {{ id: string, classification: string | null, expr: any }} Outcome */

/** The truth the kernels give a value. @param {any} v */
const truthy = (v) => !(v === null || v === undefined || v === false || v === 0 || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length));

/** A circuit's SEJ as steps and outcomes: each transformation's expression, each invocation, each outcome's selecting expression. @param {any} c */
export function programOfCircuit(c) {
  /** @type {Step[]} */
  const steps = (c?.operations ?? []).map((/** @type {any} */ o) => {
    let b = null;
    try { b = JSON.parse(o.binding); } catch { /* cut by the estate's reading: shown as written */ }
    return { name: o.name, kind: o.kind, expr: o.kind === 'transformation' ? b?.expression ?? o.configuration?.expression ?? null : null, calls: o.kind === 'invocation' ? o.calls ?? null : null, raw: o.kind === 'transformation' && !b?.expression && !o.configuration?.expression ? String(o.binding ?? '') : null };
  });
  /** @type {Outcome[]} */
  const outcomes = (c?.then?.variants ?? []).map((/** @type {any} */ v) => ({ id: v.id, classification: v.classification ?? null, expr: v.when?.expression ?? null }));
  return { steps, outcomes };
}

/** A declaration's SEJ (its `sej`), or a source's (data/sej: a step that names a provider calls it), as steps and outcomes. @param {any} d */
export function programOfDeclaration(d) {
  const x = d?.sej?.steps ? d.sej : d;
  /** @type {Step[]} */
  const steps = (x?.steps ?? []).map((/** @type {any} */ s) => ({ name: s.name, kind: s.kind ?? (s.provider ? 'invocation' : 'transformation'), expr: s.expression ?? null, calls: s.calls ?? s.provider ?? null, raw: null }));
  /** @type {Outcome[]} */
  const outcomes = (x?.outcomes ?? []).map((/** @type {any} */ o) => ({ id: o.id, classification: o.classification, expr: o.when ?? null }));
  return { steps, outcomes };
}

/** The template a circuit stands on: the one whose steps carry its step names, in order. @param {any} D @param {any} c */
export const templateOf = (D, c) => D.kinds.templates.find((/** @type {any} */ t) => circuitDocOfSej(t.source, { derives: D.engine.sej.derives }).operations.map((/** @type {any} */ o) => o.name).join() === (c?.operations ?? []).map((/** @type {any} */ o) => o.name).join()) ?? null;

/** A template's trial with the circuit's own id and target filled. @param {any} D @param {any} c */
export function trialOfCircuit(D, c) {
  const t = templateOf(D, c);
  if (!t) return null;
  const call = (c.operations ?? []).find((/** @type {any} */ o) => o.kind === 'invocation');
  return fillAll(clone(t.trial), { id: c.id, target: call?.calls ?? '' });
}

/**
 * Work a program out on an example, step by step, the way a run holds what it has so far: each step's answer joins the request, under the step's name, for the steps
 * after it, an invocation's answer is the trial's (itself SEJ over what the run holds), and the first outcome whose expression holds is
 * selected. A refusal stops it where it was met.
 * @param {{ steps: Step[], outcomes: Outcome[] }} P @param {any} input @param {any} answers
 */
export function worked(P, input, answers) {
  /** @type {any} */
  let held = { ...(input && typeof input === 'object' ? input : {}) };
  /** @type {any[]} */
  const steps = [];
  let stopped = false;
  for (const s of P.steps) {
    if (stopped) { steps.push({ ...s, skipped: true }); continue; }
    const x = s.kind === 'transformation' ? s.expr : answers?.[s.name] ?? null;
    // An invocation written with its request: the request is worked out first, and a refusal in it stops the run there.
    const q = s.kind === 'invocation' && s.expr ? preview(s.expr, { input: held }) : null;
    const r = q?.refused ? q : x ? preview(x, { input: held }) : { value: {} };
    steps.push({ ...s, answerExpr: s.kind === 'invocation' ? x : null, request: q && !q.refused ? q.value : undefined, ...r });
    if (r.refused) { stopped = true; continue; }
    held = { ...held, [s.name]: r.value ?? null };
  }
  let selected = null;
  const outcomes = P.outcomes.map((o) => {
    const r = o.expr && !stopped ? preview(o.expr, { input: held }) : { value: null, refused: undefined };
    const holds = !!o.expr && !r.refused && truthy(r.value);
    if (holds && selected === null) selected = o.id;
    return { ...o, ...r, holds };
  });
  return { steps, outcomes, selected, held, stopped };
}

// ------------------------------------------------------------------ the form's edits

/** The form's values that change a new command's SEJ. */
const SEJ_FIELDS = ['template', 'id', 'target'];

/**
 * The form after a change, remembering what the SEJ was before the last edit of what it is written from: a typed field is one edit however many
 * characters it takes, and a choice is an edit of its own. The editor draws the change between that and now.
 * @param {Record<string, any>} before @param {Record<string, any>} change @param {boolean} chosen the change is a choice, not typing
 */
export function trackOf(before, change, chosen) {
  const next = { ...before, ...change }, name = Object.keys(change).find((k) => SEJ_FIELDS.includes(k));
  if (!name) return next;
  const run = chosen ? `${name}*${Object.keys(next).length}${JSON.stringify(change)}` : name;
  if (before['#run'] === run && !chosen) return next;
  return { ...next, '#was': JSON.stringify({ template: before.template, id: before.id, target: before.target }), '#run': run };
}

// ------------------------------------------------------------------ drawing

/** @param {any} D @param {any} v */
const shown = (D, v) => (v === undefined ? '' : inlineOf(D.languages, v));

/**
 * The SEJ block: each step's expression in colour with what it answers on the example, what selects each outcome and which one the example
 * selects, and what the SEJ is handed to.
 * @param {any} D @param {{ program: { steps: Step[], outcomes: Outcome[] }, input: any, answers: any, handed: string, title?: string }} o
 */
export function sejOf(D, o) {
  const W = D.surface.editors.sej, R = worked(o.program, o.input, o.answers), L = D.languages;
  const steps = R.steps.map((/** @type {any} */ s) => {
    const head = `<h5>${icon(s.kind === 'invocation' ? 'connect' : 'braces')}<b>${esc(s.name)}</b><i>${esc(s.kind === 'invocation' ? fill(W.invocation, { calls: s.calls ?? '' }) : W.transformation)}</i></h5>`;
    const sent = s.kind === 'invocation' && s.expr ? `<p class="sej-k">${esc(W.sends)}</p>${codeOf(L, s.expr)}<p class="sej-ans">${icon('arrow-right')}<span>${esc(W.request)}</span>${shown(D, s.request)}</p>` : '';
    const src = s.kind === 'invocation' ? sent + (s.answerExpr ? `<p class="sej-k">${esc(W.simulated)}</p>${codeOf(L, s.answerExpr)}` : '') : s.expr ? codeOf(L, s.expr) : `<p>${paintOf(L, valuesOf(L), cut(s.raw ?? '', 600, 1))}</p>`;
    const ans = s.skipped ? `<p class="sej-ans">${esc(W.notRun)}</p>` : s.refused ? `<p class="sej-ans sej-refused">${icon('alert')}<span>${esc(fill(W.refused, { code: s.refused }))}</span></p>` : s.expr || s.answerExpr ? `<p class="sej-ans">${icon('arrow-right')}<span>${esc(W.answers)}</span>${shown(D, s.value)}</p>` : '';
    return `<li class="sej-step" data-step="${esc(s.name)}">${head}${src}${ans}</li>`;
  }).join('');
  const outs = R.outcomes.length ? `<div class="sej-outs"><p class="sej-k">${esc(W.selects)}</p><ol>${R.outcomes.map((/** @type {any} */ x) => `<li class="sej-out${x.id === R.selected ? ' is-selected' : ''}${x.holds ? ' holds' : ''}" data-outcome="${esc(x.id)}">${icon(x.id === R.selected ? 'check-circle' : x.holds ? 'check' : 'minus', x.id === R.selected ? 'tone-ok' : '')}<b>${esc(x.id)}</b>${x.expr ? `<span class="sej-x">${shown(D, x.expr)}</span><em>${esc(x.refused ? fill(W.refused, { code: x.refused }) : x.holds ? W.holds : W.fails)}${x.id === R.selected ? ` · ${esc(W.selected)}` : ''}</em>` : `<em>${esc(W.unselected)}</em>`}</li>`).join('')}</ol></div>` : '';
  const input = `<p class="sej-k">${esc(W.on)}</p><div class="sej-in">${shown(D, o.input ?? null)}</div>`;
  return `<div class="fld sej" data-sej><span>${esc(o.title ?? W.title)}</span><p class="ed-note">${icon('braces')}${esc(W.note)}</p>${input}<ol class="sej-steps">${steps}</ol>${outs}<p class="ed-note sej-handed">${icon('arrow-right')}${esc(W.handed[o.handed] ?? o.handed)}</p></div>`;
}

// ------------------------------------------------------------------ what a step did to the SEJ

/**
 * What a step did to the SEJ sources on the screen, drawn by the one engine's strip (sej/js/sej-strip.js stripOfWorld, stripHtmlOf) in the
 * page's colours: each source's changes, what they put on the circuit and every changed expression worked out on its examples.
 * @param {any} D @param {Record<string, any>} before @param {Record<string, any>} after
 */
export function stripsOf(D, before, after) {
  const paint = (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D.languages, l, t);
  return stripOfWorld(before, after, { D: D.engine }).map((v) => stripHtmlOf(v, { D: D.engine, W: D.surface.strip, paint })).join('');
}
