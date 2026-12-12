// @ts-check
/**
 * The transformation strip: what one step did to the SEJ of the capabilities it touched, computed from each capability's whole declaration
 * before and after the step (js/declaration.js declarationOf), never written per scene. Each change is the smallest SEJ node that differs, at its
 * JSON pointer, before beside after; a new expression has no before and a removed one no after. Each expression it sits in is previewed on the
 * example the capability keeps (a trial in data/trials, or an authoring agent's session), before and after, by js/sej.js, the kernels' evaluator.
 * A step that changes a declaration but no expression says so. Pure: app.js keeps the strip on the state, the lens draws it, scripts/check.mjs
 * recomputes it at every beat of every scene.
 */
import { engineOf } from './engine.js';
import { J } from '../../sej/js/data.js';
import { answered, answerOf, isSej, linkedRevealHtmlOf, sejChanges, sejView, stripHtmlOf, stripOfSources, stripViewOf } from '../../sej/js/sej-strip.js';
import { declarationOf } from './declaration.js';
import { fill, live } from '../../sej/js/model.js';
import { paintOf } from '../../agent/js/syntax.js';
import { esc } from '../../sej/js/draw.js';
import { specOfPart } from '../../sej/js/feature.js';
import { sourceOfWritten } from './app.js';
import { icon } from './lens.js';
export { isSej, sejView, sejChanges };

/** @param {any} a @param {any} b */
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** A declaration with the named transformations its circuit keeps (its bundle), which the bindings call. @param {any} d @param {any} c */
export const withNamed = (d, c) => ((c.bundle?.semanticTransformations ?? []).length ? { ...d, semanticTransformations: JSON.parse(JSON.stringify(c.bundle.semanticTransformations)) } : d);

/**
 * The example a capability keeps: a trial, or an authoring agent's session, each run with its given and each answering step's answer.
 * @param {any} D @param {string} cap @returns {{ label: string, runs: { given: Record<string, any>, answers: Record<string, any> }[] } | null}
 */
export function exampleOf(D, cap) {
  for (const t of Object.values(D.trials ?? {})) { const x = /** @type {any} */ (t); if (x.capability === cap && x.runs?.length) return { label: x.id, runs: x.runs }; }
  for (const s of Object.values(D.sessions ?? {})) { const x = /** @type {any} */ (s); if (x.drafts?.some((/** @type {any} */ d) => d.specification.capability.id === cap) && x.runs?.length) return { label: x.id ?? cap, runs: x.runs }; }
  return null;
}


/**
 * The strip a step leaves: for each capability it changed, the SEJ changes, and what each expression answers on the example before and after.
 * @param {any} E0 the estate before @param {any} E1 the estate after @param {any} D
 * @returns {{ items: any[] } | null} null when the step changed no declaration
 */
/**
 * What a step added to a circuit, as the circuit draws it: each new step on its slot (and the port that slot is on), each new provider, each new
 * outcome, and each call bound to the capability it calls through that capability's request contract, the port. The same words bindAsProvider
 * (js/from-sej.js) gives a binding.
 * @param {any} E0 @param {any} E1 @param {any} D @param {string} cap
 */
export function drawnOf(E0, E1, D, cap) {
  const was = E0.circuits[cap], now = E1.circuits[cap];
  const ids = (/** @type {any[] | undefined} */ l, /** @type {string} */ k) => new Set((l ?? []).filter(live).map((/** @type {any} */ x) => x[k]));
  const w = { ops: ids(was?.operations, 'name'), slots: ids(was?.slots, 'id'), providers: ids(was?.providers, 'id'), variants: ids(was?.then?.variants, 'id') };
  const slots = (now.slots ?? []).filter(live);
  const ops = (now.operations ?? []).filter(live).filter((/** @type {any} */ o) => !w.ops.has(o.name));
  return {
    steps: ops.map((/** @type {any} */ o) => ({ name: o.name, slot: o.slot, platform: slots.find((/** @type {any} */ s) => s.id === o.slot)?.platform ?? null })),
    providers: (now.providers ?? []).filter(live).filter((/** @type {any} */ p) => !w.providers.has(p.id)).map((/** @type {any} */ p) => p.id),
    outcomes: (now.then?.variants ?? []).filter(live).filter((/** @type {any} */ v) => !w.variants.has(v.id)).map((/** @type {any} */ v) => v.id),
    bindings: ops.filter((/** @type {any} */ o) => o.dispatch && o.calls).map((/** @type {any} */ o) => ({ step: o.name, slot: o.slot, platform: slots.find((/** @type {any} */ s) => s.id === o.slot)?.platform ?? null, port: E1.circuits[o.calls]?.given?.contract ?? `${o.calls}-request.v1`, provider: o.calls })),
  };
}

export function stripOf(E0, E1, D) {
  const items = [];
  // A capability's declaration is also read from the model roles the estate keeps for it.
  const viaRoles = E0.roles === E1.roles ? new Set() : new Set([...(E0.roles ?? []), ...(E1.roles ?? [])].map((/** @type {any} */ r) => r.capability));
  for (const [cap, c] of Object.entries(E1.circuits)) {
    if ((E0.circuits[cap] === c && !viaRoles.has(cap)) || !live(c)) continue;
    /** @type {any} */ let was = null, now = null;
    try { was = E0.circuits[cap] && live(E0.circuits[cap]) ? withNamed(declarationOf(E0, D, cap), E0.circuits[cap]) : null; } catch { was = null; }
    try { now = withNamed(declarationOf(E1, D, cap), c); } catch { now = null; }
    if (!now || same(was, now)) continue;
    items.push({ ...stripViewOf(was, now, { D: engineOf(D), cap, example: exampleOf(D, cap) }), drawn: drawnOf(E0, E1, D, cap) });
  }
  // What the source keeps beside its declaration (its providers' contracts and its fixtures) is shown as the source data it is.
  for (const [cap, c] of Object.entries(E1.circuits)) {
    const f0 = E0.circuits[cap]?.fixtures, f1 = /** @type {any} */ (c).fixtures, of = (/** @type {any} */ f) => ({ id: cap, steps: [], outcomes: [], providers: f?.providers ?? [], examples: f?.examples ?? [] });
    if (f0 !== f1 && !same(f0, f1) && !items.some((x) => x.cap === cap)) items.push({ ...stripOfSources(of(f0), of(f1), { D: engineOf(D) }), drawn: null, fixtures: true });
  }
  return items.length ? { items } : null;
}

/**
 * The strip, drawn under the circuit (js/sej-strip.js stripHtmlOf for each capability the step changed).
 * @param {any} S @param {any} D @returns {string}
 */
export function stripPanelOf(S, D) {
  const W = D.surface.panels.strip;
  // Off a capability's own views (providers, the catalogues, the review, the agent) every capability the step changed is shown; on them, that
  // capability's and its later scenarios'.
  const own = (/** @type {any} */ i) => i.cap === S.cap || S.E.circuits[i.cap]?.scenarioOf === S.cap;
  const items = (S.strip?.items ?? []).filter((/** @type {any} */ i) => !['circuit', 'around', 'versions'].includes(S.view) || S.panel === 'repairs' || own(i));
  if (!items.length) return '';
  // A capability that keeps a spec says so when the step left its spec or its telemetry as they were.
  const same = (/** @type {any} */ it, /** @type {string} */ k) => ('spec' in it && !it[k] ? `<p class="ed-note" data-t="strip-${k}-same">${esc(W[`${k}Same`])}</p>` : '');
  const body = items.map((/** @type {any} */ it) => stripHtmlOf(it, { D: engineOf(D), W, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D.languages, l, t) }) + same(it, 'spec') + same(it, 'telemetry')).join('');
  return `<section class="lens panel sej-strip" aria-label="${esc(W.title)}" data-t="strip"><header class="lens-head tone-violet"><div class="lens-title"><h2>${esc(W.title)}</h2></div></header>${body}</section>`;
}


/**
 * Click a component of a circuit and it reveals what it holds as SEJ, in colour, previewed on the example the capability keeps: a step's
 * expression, what selects an outcome, what the result carries. A component that holds no expression says so and why.
 * @param {any} S @param {any} D @returns {string}
 */
export function revealOf(S, D) {
  const html = sejRevealOf(S, D);
  return html && linkedOf(S, D, S.sel, html);
}

/**
 * A part's SEJ beside the piece of the capability's feature spec it comes from, linked (js/sej-strip.js linkedRevealHtmlOf of js/feature.js
 * specOfPart), its own-spec button opening that provider's spec. @param {any} S @param {any} D @param {string} part @param {string} html
 */
export function linkedOf(S, D, part, html) {
  const spec = sourceOfWritten(S.E, D, S.cap).feature ?? null;
  return linkedRevealHtmlOf(specOfPart(spec, part, { requestSuffix: J.sej.derives.requestSuffix }), html, { D: engineOf(D), W: D.surface.panels.feature, paint: (l, t) => paintOf(D.languages, l, t), icon, cmd: (id) => JSON.stringify({ open: id, panel: 'feature' }) });
}

/** @param {any} S @param {any} D */
function sejRevealOf(S, D) {
  const W = D.surface.panels.reveal;
  if (!S.sel || !S.cap || !S.E.circuits[S.cap]) return '';
  const i0 = S.sel.indexOf(':');
  const kind = i0 < 0 ? S.sel : S.sel.slice(0, i0), key = i0 < 0 ? '' : S.sel.slice(i0 + 1);
  const part = D.kinds.kinds[['named', 'unmatched'].includes(kind) ? 'then' : kind];
  if (!part) return '';
  const word = `${part.label}${key ? ` ${key}` : ''}`;
  /** @type {any} */ let decl = null;
  try { decl = sejView(withNamed(declarationOf(S.E, D, S.cap), S.E.circuits[S.cap]), D); } catch { return ''; }
  const sc = decl.scenarios[0];
  // Where the part keeps its expression is data (data/sej.json reveals, holders).
  /** @type {string | null} */ let at = null;
  /** @type {any} */ let expr = null;
  const h = J.sej.holders[J.sej.reveals[kind]];
  if (h) {
    const list = h.binding ?? h.list;
    const i = h.last ? sc[list].length - 1 : sc[h.list].findIndex((/** @type {any} */ x) => x[h.by] === fill(h.is, { cap: S.cap, key }));
    if (i >= 0) { at = `/scenarios/0/${list}/${i}/${h.at}`; expr = h.at.split('/').reduce((/** @type {any} */ x, /** @type {string} */ k) => x?.[k], sc[list][i]) ?? null; }
  }
  const head = `<h3>${esc(fill(expr ? W.title : W.none, { part: word }))}</h3>`;
  if (!at || !expr) return `<section class="lens reveal" data-t="reveal" data-reveal="none">${head}<p class="ed-note">${esc(W.why[kind] ?? W.why.other)}</p></section>`;
  const ex = exampleOf(D, S.cap);
  const answers = ex ? `<div class="strip-answers"><small>${esc(W.on)} ${esc(ex.label)}</small><ul>${ex.runs.map((/** @type {any} */ run) => `<li><span>${esc(Object.entries(run.given).map(([k, v]) => `${k} ${v}`).join(', '))}</span>${answered((/** @type {string} */ l, /** @type {string} */ t) => paintOf(D.languages, l, t), answerOf(decl, S.cap, run, { at, node: expr }, D), D.surface.panels.strip)}</li>`).join('')}</ul></div>` : `<p class="ed-note">${esc(W.noExample)}</p>`;
  return `<section class="lens reveal" data-t="reveal" data-reveal="${esc(at)}">${head}<div data-t="reveal-sej">${paintOf(D.languages, 'json', JSON.stringify(expr, null, 2))}</div>${answers}</section>`;
}