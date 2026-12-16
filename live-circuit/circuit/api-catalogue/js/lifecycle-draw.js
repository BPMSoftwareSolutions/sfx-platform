// @ts-check
/**
 * The Lifecycle view drawn (the capability foundation design's js/mount.js at sfx-website 5bc7d284, on the page's surface): its canvas (the
 * circuit open, folded to its width, or the run's invocations; the request it was given and the outcomes it can end in), and beneath it the
 * strip of what the step did, readiness, the lens on what is open and the rows of lanes, use cases and components; over it, the dialog open
 * and a beat that happened in a sibling design, opened where that design is in the shell. Every press is a part's data-cmd, read by the page
 * and by the tests alike ({lc}: js/lifecycle.js lcAct). Agent is the page's top bar's, and the dock is the shell's (js/dock.js): this view
 * draws neither. Pure.
 */
import { layoutCircuit } from '../../workbench/js/layout.js';
import { drawCircuit, inspectionControl } from '../../workbench/js/draw.js';
import { btn, icon } from '../../workbench/js/lens.js';
import { esc } from '../../sej/js/draw.js';
import { fill } from '../../sej/js/model.js';
import { stripHtmlOf, fixtureHtmlOf, linkedRevealHtmlOf } from '../../sej/js/sej-strip.js';
import { specOfPart } from '../../sej/js/feature.js';
import { circuitDocOfSej } from '../../sej/js/from-sej.js';
import { codeOf, editOf, paintOf } from '../../agent/js/syntax.js';
import { blueprintOf, inspectBlueprint, drawnCircuit, endedRun, main, numbered, openWord, placeOf, providersOf, runOf, standingOf, useOf, visible } from './lifecycle.js';
import { publishedOf } from './engineering-runs.js';
import { fold } from './lifecycle-fold.js';
import { kernelOfProvider } from '../../sej/js/kernels.js';

/** A part the person presses, with what it says on hover. @param {string} t @param {any} c @param {string} inner @param {string} cls @param {string} [said] @param {boolean} [off] */
const press = (t, c, inner, cls, said, off) => {
  const b = btn(t, c, inner, cls, off);
  return said ? b.replace('<button ', `<button title="${esc(said)}" aria-label="${esc(said)}" `) : b;
};
/** A part of the Lifecycle: its press is the view's own. @param {string} t @param {string | null} g @param {string} said @param {string} [cls] @param {string} [inner] */
const part = (t, g, said, cls = '', inner = '') => press(t, { lc: t }, `${g ? icon(g) : ''}${inner || `<span>${esc(said)}</span>`}`, cls, said);
/** A tool: its glyph alone, its words on hover. @param {string} t @param {string} g @param {string} said */
const tool = (t, g, said) => part(t, g, said, 'tb icon-only', ' ');
/** @param {any} p */
const said = (p) => p.title + '\n' + p.facts.map((/** @type {any} */ x) => x.word + ' · ' + x.value).join('\n');
/** @param {any[]} xs */
const facts = (xs) => xs.map((x) => `<div class="lc-fact">${icon(x.glyph)}<div><small>${esc(x.word)}</small>${esc(x.value)}</div></div>`).join('');

const layouts = new WeakMap(), minis = new WeakMap();
/** A circuit laid out by the engine, once. @param {any} D @param {any} c */
const laid = (D, c) => { if (!layouts.has(c)) layouts.set(c, layoutCircuit(c, [], D.engine.look.layout, { edit: false, kernels: D.engine.kernels })); return layouts.get(c); };
/** The outcome the run ended at, where it has ended. @param {any} D @param {any} S */
const outcomeOf = (D, S) => (endedRun(D, S.L) ? runOf(D, S.L).end.outcome : null);
/** The width the Lifecycle's circuit folds to: the canvas the page measured, else its columns. @param {any} D @param {any} S */
const widthOf = (D, S) => { const F = D.lifecycle.look.fold; return S.L.width ?? F.columns * F.width + (F.columns - 1) * F.gap + 2 * F.pad; };

/**
 * A circuit drawn by the engine: the Lifecycle's own folded and lit with the run as far as it has gone, any other whole; small, a chip's
 * picture of it. @param {any} D @param {any} S @param {string} id @param {boolean} [small]
 */
function blueprint(D, S, id, small = false) {
  const d = D.lifecycle, s = S.L, c = drawnCircuit(D, s.kept?.[id] ?? blueprintOf(D, s, id)), root = main(D);
  const control = () => inspectionControl({ D: D.engine, c, cap: id, inspect: () => inspectBlueprint(D, s, id) });
  const withControl = (/** @type {string} */ svg) => svg.replace(/<\/svg>$/, () => control() + '</svg>');
  if (small && minis.has(c)) return withControl(minis.get(c));
  const lights = new Map(), steps = visible(D, s), last = steps.at(-1);
  if (!small && id === root && last) {
    lights.set('given', 'lt-in');
    for (const f of c.given.fields) lights.set('field:' + f.name, 'lt-in-field');
    lights.set('event', 'lt-busy');
    for (const x of steps) {
      const op = c.operations.find((/** @type {any} */ o) => o.name === x.stage);
      lights.set('operation:' + x.stage, /** @type {any} */ ({ held: 'lt-fail', busy: 'lt-current', prior: 'lt-via' })[x.light] || 'lt-ok');
      if (x.light !== 'prior') {
        lights.set('slot:' + op.slot, 'lt-via');
        for (const p of x.calls) {
          lights.set('provider:' + p, 'lt-via');
          // The call goes on into the kernel that runs the provider, busy while the step is, then lit with what it did.
          const k = kernelOfProvider(D.engine.kernels, p, null)?.kernel;
          if (k) lights.set('kernel:' + k, /** @type {any} */ ({ held: 'lt-fail', busy: 'lt-busy' })[x.light] || 'lt-ok');
        }
      }
    }
    if (endedRun(D, s)) {
      const outcome = runOf(D, s).end.outcome, failed = c.then.variants.find((/** @type {any} */ v) => v.id === outcome)?.classification === 'failure', cls = failed ? 'lt-out-fail' : 'lt-out-ok';
      lights.set('then', cls);
      lights.set('variant:' + outcome, cls);
      lights.set('event', failed ? 'lt-fail' : 'lt-ok');
    }
  }
  const focus = s.open.startsWith('stage:') ? s.open.slice(6) : last?.stage ?? null, chosen = steps.find((x) => x.stage === focus)?.calls[0] ?? null;
  // A retained run can name a call from the old outline. Fold only on a
  // wire of this writing. Keep the full blueprint when that call changed.
  const layout = laid(D, c), operation = c.operations.find((/** @type {any} */ op) => op.name === focus);
  const linked = !chosen || layout.wires.some((/** @type {any} */ w) =>
    w.from === 'slot:' + operation?.slot && w.to === 'provider:' + chosen);
  const placement = !small && id === root && !s.full && linked && (!operation || operation.slot)
    ? fold(layout, c, focus, chosen, widthOf(D, S), d.look.fold) : layout;
  const observed = small ? undefined : id === root ? last?.observed || (s.run ? d.surface.empty.ready : D.surface.lifecycle.noRun) : providersOf(D).find((p) => p.capability === id)?.does?.slice(0, 85);
  const svg = drawCircuit(placement, { D: D.engine, c, cap: id, mini: small, inspect: false, lights, models: [], observed });
  if (small) minis.set(c, svg);
  return withControl(svg);
}

/** The run's invocations, each beneath the one that called it, each with its own circuit's picture. @param {any} D @param {any} S @param {any} v */
function tree(D, S, v) {
  const d = D.lifecycle, K = d.kinds, s = S.L, u = useOf(D, s), chips = v.estate?.chips ?? [], ordered = /** @type {any[]} */ ([]);
  if (!chips.length) return `<p class="lc-none">${icon('gap')}<span>${esc(D.surface.lifecycle.noRun)}</span></p>`;
  const visit = (/** @type {string | null} */ parent) => { for (const x of chips.filter((/** @type {any} */ y) => y.parent === parent)) { ordered.push(x); visit(x.key); } };
  visit(null);
  const work = (/** @type {any} */ x, /** @type {boolean} */ current) => {
    const w = x.work, r = runOf(D, s), cp = w?.checkpoint || (w?.resume && d.runs[w.resume.run]?.work.find((/** @type {any} */ y) => y.checkpoint?.digest === w.resume.digest)?.checkpoint);
    if (cp) return `<small class="lc-turn">${icon('pin')}${esc(cp.conversation + ' · ' + d.surface.lens.turn + ' ' + cp.turn + ' · ' + cp.id + ' · ' + cp.operation)}</small>`;
    if (w?.resolution) return `<small class="lc-turn">${icon('key')}${esc(w.resolution.actor + ' · ' + w.resolution.command + ' → ' + w.resolution.target)}</small>`;
    const a = current && r.answer && [r.answer.producer, r.answer.observer].includes(x.key) ? d.answers[r.id] : null;
    return a ? `<span class="lc-answer">${a.paragraphs.map((/** @type {any} */ p) => `<span>${esc(p.text)}</span>${p.citations.map((/** @type {any} */ c) => `<small>${icon('link')}${esc(c.word)}</small>`).join('')}`).join('')}</span>` : '';
  };
  return `<div class="lc-tree"><svg class="lc-links" aria-hidden="true"><defs><marker id="lc-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0L7 3.5L0 7Z"/></marker></defs></svg>${ordered.map((x) => {
    const p = providersOf(D).find((y) => y.capability === x.capability), current = x.key === s.through, label = x.work?.word || x.capability, detail = x.work?.observed || u.request.promise;
    const standing = K.standings[p ? standingOf(D, S, p).standing : 'add'].word;
    const pic = d.circuits[x.capability] ? blueprint(D, S, x.capability, true) : `<span class="lc-need">${icon(K.kinds.capability.glyph)}</span>`;
    return `<div data-key="${esc(x.key)}" data-parent="${esc(x.parent || '')}" style="--depth:${Number(x.depth) || 0}">${part('execution:' + x.key, null, label + ' · ' + detail, 'lc-branch ' + x.light + (current ? ' selected' : ''), `${pic}<span><small>${esc(x.capability)} · ${esc(standing)}</small><b>${esc(label)}</b><span>${esc(detail)}</span>${work(x, current)}</span>`)}</div>`;
  }).join('')}</div>`;
}

/** The request the circuit is given and the outcomes it can end in, and what the run last observed. @param {any} D @param {any} S @param {any} v */
function boundary(D, S, v) {
  const d = D.lifecycle, F = d.surface.lens, c = d.circuits[main(D)], s = S.L, last = visible(D, s).at(-1), outcome = outcomeOf(D, S);
  const point = (v.estate?.chips ?? []).map((/** @type {any} */ x) => x.work?.checkpoint || x.work?.resume).find(Boolean);
  const result = c.then.variants.map((/** @type {any} */ x) => part('part:variant:' + x.id, x.classification === 'failure' ? 'alert' : 'check-circle', x.id, x.id === outcome ? 'reached ' + (x.classification === 'failure' ? 'held' : 'done') : 'off')).join('');
  return `<div class="lc-boundary">${part('part:given', 'input-mark', F.retained)}${part('part:event', 'bolt', c.event.id)}<div>${result}</div></div><div class="lc-observation">${icon('eye')}<span>${esc(last?.observed || (s.run ? d.surface.empty.ready : D.surface.lifecycle.noRun))}</span>${point ? part('checkpoint', 'pin', point.id || point.checkpoint) : ''}</div>`;
}

/** One row of chips; the lanes lit open beneath theirs, with their providers and what they relate to. @param {any} D @param {any} S @param {any} r */
function row(D, S, r) {
  const d = D.lifecycle, L = d.lifecycle, K = d.kinds, F = d.surface.lens, s = S.L;
  const cards = r.chips.map((/** @type {any} */ x) => {
    const badge = r.id === 'states' && x.light === 'prior' ? `<small>${icon(K.lights.prior.glyph)}${esc(K.lights.prior.word)}</small>` : '';
    const inner = r.id === 'components' ? ' ' : `<span>${esc(x.word)}</span>${badge}${x.count ? `<small>${x.count}</small>` : ''}`;
    return part(x.target, x.glyph, said(x.popup), 'lc-guide ' + x.light + (s.open === x.target ? ' selected' : ''), inner);
  }).join('');
  const more = r.id !== 'foundations' ? '' : r.chips.filter((/** @type {any} */ x) => x.light !== 'off').map((/** @type {any} */ x) => {
    const f = L.foundations.find((/** @type {any} */ y) => y.id === x.id);
    const chips = f.providers.map((/** @type {any} */ p) => {
      const st = standingOf(D, S, p), m = K.standings[st.standing], word = m.word + (st.unread ? ' · ' + D.surface.lifecycle.unreadShort : '');
      return part('capability:' + p.capability, m.glyph, p.capability + ' · ' + word + ' · ' + p.does, 'lc-provider tone-' + m.tone + (s.open === 'capability:' + p.capability ? ' selected' : ''), `<b>${esc(p.capability)}</b>${p.circuit && d.circuits[p.capability] ? blueprint(D, S, p.capability, true) : `<div class="lc-need">${icon(f.glyph)}</div>`}<small>${esc(word)}</small>`);
    }).join('');
    const context = f.context.map((/** @type {any} */ item, /** @type {number} */ i) => part('context:' + f.id + ':' + i, item.glyph, item.word + ' · ' + (item.ref || item.detail), 'lc-context', `<span>${esc(item.word)}<small>${esc(item.ref || F.host)}</small></span>`)).join('');
    return `<section class="lc-lane" data-lane="${esc(f.id)}"><h4>${icon(f.glyph)}${esc(f.brief)}</h4><div class="lc-providers">${chips}</div>${context ? `<div class="lc-related">${context}</div>` : ''}</section>`;
  }).join('');
  return `<section class="lc-row" data-row="${esc(r.id)}"><h3 title="${esc(d.surface.rows[r.id].sub)}">${icon(r.glyph)}${esc(r.word)}</h3><div class="lc-guides">${cards}</div>${more}</section>`;
}

/** The lens on what is open: its words, its actions (Run it among them) and its tiles. @param {any} D @param {any} S @param {any} v */
function lens(D, S, v) {
  const x = v.lens, u = useOf(D, S.L);
  const acts = x.actions.map((/** @type {any} */ a) => press(a.target, a.target === 'lc-run' ? { lcRun: u.id } : { lc: a.target }, `${icon(a.glyph)}<span>${esc(a.word)}</span>`, a.primary ? 'act primary' : 'act', a.word, !!a.disabled)).join('');
  const tiles = x.tiles.map((/** @type {any} */ t) => part(t.target, t.glyph, said(t.popup), 'lc-guide tone-' + t.tone, `<span>${esc(t.word)}</span>`)).join('');
  return `<aside class="lc-lens"><header>${icon(x.glyph)}<strong>${esc(x.word)}</strong>${acts}</header><p>${esc(x.about)}</p><div class="lc-tiles">${tiles}</div></aside>`;
}

/** What the engine draws its SEJ with. @param {any} D */
const ink = (D) => ({ D: D.engine, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D.languages, l, t), icon });
/** The strip of a step's change. @param {any} D @param {any} view */
const stripOf = (D, view) => stripHtmlOf(view, { ...ink(D), W: D.engine.surface.panels.strip });
/** A part's piece of its capability's feature spec, revealed beside its SEJ and linked to it. @param {any} D @param {string} cap @param {string} p @param {string} html */
const linked = (D, cap, p, html) => linkedRevealHtmlOf(D.lifecycle.specs[cap] ? specOfPart(D.lifecycle.specs[cap], p) : null, html, { ...ink(D), W: D.engine.surface.panels.feature });

/** The dialog open over the view, with its own close. @param {any} D @param {any} S @param {any} v */
function dialog(D, S, v) {
  const d = D.lifecycle, W = d.surface, F = W.lens, A = W.verbs, z = v.dialog, s = S.L;
  const frame = (/** @type {string} */ x) => part('frame:' + x, 'external', openWord(W, x));
  const shell = (/** @type {string} */ title, /** @type {string} */ body, editor = false) => `<section class="lc-dialog${editor ? ' is-editor' : ''}" role="dialog" aria-label="${esc(title)}" data-t="lc-dialog"><header><strong>${esc(title)}</strong>${tool('dismiss', 'x', A.close)}</header><div class="lc-dialog-body">${body}</div></section>`;
  // The page's own: a lens tile's facts, a part of a circuit, and a revision tried, as the design's mount drew them.
  const m = s.modal ?? '';
  if (m.startsWith('detail:')) { const t = v.lens.tiles.find((/** @type {any} */ x) => x.target === m); return t ? shell(t.word, facts(t.popup.facts)) : ''; }
  if (m === 'part' && s.part) return shell(s.part.title, /^(operation|variant|provider|field):|^event$/.test(s.part.title) ? linked(D, s.cap, s.part.title, codeOf(D.languages, s.part.value)) : codeOf(D.languages, s.part.value));
  if (m === 'trial' && s.trial) {
    const t = s.trial, note = t.said === 'stored' ? W.toasts.stored + ' ' + t.why : t.said === 'invalid' ? W.toasts.invalid + ' ' + t.why : t.said === 'draft' ? W.empty.draft : W.empty.original;
    return shell(A.trial + ' · ' + t.id, `${editOf(D.languages, 'json', S.form?.['lc-trial'] ?? t.text, `data-form="lc-trial" data-t="input:lc-trial" aria-label="${esc(A.trial)}"`)}<p role="status">${esc(note)}</p>${part('store', 'check', A.store, 'act primary')}${part('reset', 'undo', A.reset, 'act')}`, true);
  }
  if (!z) return '';
  if (z.is === 'sej') return shell(F.sej + ' · ' + z.word, z.sources.map(frame).join('') + linked(D, z.reveal.cap, z.reveal.part, stripOf(D, z.view)));
  // The spec authoring begins from: its Gherkin in colour beside its outline, then the SEJ scaffolded from it and the circuit that SEJ draws.
  if (z.is === 'spec') {
    const doc = circuitDocOfSej(z.scaffold, { derives: D.engine.sej.derives });
    return shell(F.spec + ' · ' + z.cap, `<div class="lc-spec"><ol class="lc-outline" aria-label="${esc(F.outline)}">${z.outline.map((/** @type {any} */ x) => `<li style="margin-left:${Number(x.depth) || 0}em">${esc(x.title)}</li>`).join('')}</ol>${codeOf(D.languages, z.gherkin, 'gherkin')}</div><h3>${esc(F.scaffold)}</h3>${drawCircuit(layoutCircuit(doc, [], D.engine.look.layout, { edit: false }), { D: D.engine, c: doc, cap: z.cap, mini: false, lights: new Map(), models: [] })}${codeOf(D.languages, z.scaffold)}`);
  }
  if (z.is === 'fixtures') {
    const Wf = D.engine.surface.panels.fixture;
    return shell(F.fixtures + ' · ' + z.word, `<p>${esc(Wf.about)}</p><p class="fx-synthetic">${icon(D.engine.sej.fixture.glyphs.fixture)}${esc(F.fixturesSynthetic)}</p>${z.runs.map((/** @type {any} */ x) => fixtureHtmlOf(x.run, { ...ink(D), W: Wf, kernels: D.engine.kernels.kernels })).join('')}`);
  }
  if (z.is === 'decision') return shell(z.question, `${part('act:wrong', 'revision', z.wrong)}${part('act:right', 'resume', z.right)}${z.reason ? `<p>${esc(s.choice === 'right' ? W.toasts.right : W.toasts.refused)} ${esc(z.reason)}</p>${s.choice === 'right' ? part('act:resume', 'resume', A.resume, 'primary') : ''}` : ''}`);
  if (z.is === 'receipt') {
    const run = d.runs[z.run], step = visible(D, s).find((x) => x.receipt?.id === z.id);
    const resolution = run?.work.find((/** @type {any} */ w) => w.resolution && run.stages.find((/** @type {any} */ y) => y.receipt?.id === z.id)?.invoked.includes(w.key))?.resolution ?? {};
    const rows = [['run', z.run], ['stage', z.stage], ['basis', z.basis.source], ['observed', step?.observed ?? ''], ...Object.entries(resolution), ['digest', z.digest]];
    return shell(z.receipt, facts(rows.map(([k, value]) => ({ word: F[k] ?? k, value, glyph: 'receipt' }))) + (z.previous ? part('receipt:' + z.previous, 'history', F.previous + ' · ' + z.previous) : `<p>${esc(W.empty.previous)}</p>`));
  }
  return '';
}

/** A beat that happened in a sibling design, opened where that design is in the shell: never framed here. @param {any} D @param {any} S */
function frame(D, S) {
  const ref = S.L.frame, W = D.lifecycle.surface, P = D.surface.lifecycle;
  if (!ref) return '';
  const at = placeOf(D, ref);
  return `<section class="lc-frame" data-t="lc-frame"><header>${icon('external')}<strong>${esc(openWord(W, ref))}</strong>${tool('closeFrame', 'x', W.verbs.close)}</header><p>${esc(fill(P.happened, { ref }))}</p>${at ? `<a class="act primary" href="${esc(at)}">${icon('external')}<span>${esc(openWord(W, ref))}</span></a>` : `<p>${esc(fill(P.noPlace, { ref }))}</p>`}</section>`;
}

/**
 * The Lifecycle's screen for one state: its canvas, what is beneath it, and what is over it. @param {any} S @param {any} D @param {any} v
 * js/lifecycle.js viewOf's answer @returns {{ canvas: string, below: string, over: string }}
 */
export function drawLifecycle(S, D, v) {
  const d = D.lifecycle, W = d.surface, A = W.verbs, s = S.L, root = main(D), u = useOf(D, s), [, states, ...rows] = v.canvas.rows;
  const status = outcomeOf(D, S) ?? (s.run ? D.surface.lifecycle.running : D.surface.lifecycle.noRunShort);
  // Until capability-lifecycle is served, its circuit is drawn marked as the backend must add it.
  const add = publishedOf(S, D, root) ? '' : `<span class="lc-mark tone-${esc(d.kinds.standings.add.tone)}">${icon(d.kinds.standings.add.glyph)}<span>${esc(d.kinds.standings.add.word)}</span></span>`;
  // The Lifecycle's own circuit, its operations lit with how far the run went (data-light, the chip's light).
  const lightOf = Object.fromEntries(v.canvas.rows[0].chips.map((/** @type {any} */ x) => [x.id, x.light]));
  const svg = s.estate ? '' : blueprint(D, S, s.cap).replace(/data-t="operation:([^"]+)" data-cmd="([^"]*)"/g, (m, id) => (s.cap === root && !s.full && lightOf[id] ? `${m} data-light="${esc(lightOf[id])}"` : m));
  const head = `<header class="lc-head"><b>${esc(s.cap)}</b>${s.cap === root ? add : ''}<em>${esc(status)}</em><small>${esc(numbered(W, u.subject))}</small>${part('home', d.kinds.kinds.stage.glyph, A.back, 'act')}${part('estate', 'network', A.estate, 'act' + (s.estate ? ' on' : ''))}${d.circuits[s.cap] ? tool('trial:' + s.cap, 'flask', A.trial) : ''}${tool('minus', 'zoom-out', A.zoomOut)}${tool('plus', 'zoom-in', A.zoomIn)}${tool('fit', 'fit', A.fit)}${s.cap === root && !s.estate ? part('full', 'expand', s.full ? A.overview : A.full, 'act') : ''}${runOf(D, s) ? part('save', 'download', A.save, 'act') : ''}</header>`;
  const drawing = `<div class="lc-drawing${s.estate ? ' is-invocations' : s.cap === root ? (s.full ? ' is-expanded' : ' is-folded') : ''}" style="--lc-zoom:${Math.round(s.zoom * 100)}%"${s.cap === root && !s.estate ? ' data-row="circuit"' : ''}>${s.estate ? tree(D, S, v) : svg}</div>`;
  const canvas = `<div class="lc-canvas">${head}${s.cap === root ? boundary(D, S, v) : ''}${drawing}</div>`;
  const strip = v.strip ? `<section class="strip lc-strip">${stripOf(D, v.strip.view)}${part('sej:' + v.strip.work, 'expand', d.surface.lens.stripAll, 'act')}</section>` : '';
  const below = `${strip}${row(D, S, states)}${lens(D, S, v)}${rows.map((/** @type {any} */ r) => row(D, S, r)).join('')}`;
  return { canvas, below, over: dialog(D, S, v) + frame(D, S) };
}

/** What the Lifecycle's trail says is open. @param {any} v */
export const lcCrumbOf = (v) => v.lens.word;

/** The popup a part of the Lifecycle's circuit opens on hover: a stage's, as its chip says it; a provider's, with its standing. @param {any} S @param {any} D @param {any} v @param {string} t */
export function lcPopupOf(S, D, v, t) {
  const at = t.indexOf(':'), kind = t.slice(0, at), id = t.slice(at + 1), d = D.lifecycle, K = d.kinds;
  const chip = kind === 'operation' && S.L.cap === main(D) ? v.canvas.rows[0].chips.find((/** @type {any} */ x) => x.id === id) : null;
  const p = kind === 'provider' ? providersOf(D).find((x) => x.capability === id) : null;
  if (!chip && !p) return '';
  const title = chip ? chip.word : id, g = chip ? chip.glyph : K.standings[standingOf(D, S, p).standing].glyph;
  const rows = chip ? chip.popup.facts.map((/** @type {any} */ f) => [f.word, f.value]) : [[d.surface.lens.standing, K.standings[standingOf(D, S, p).standing].word], [d.surface.lens.result, p.does]];
  return `<b>${icon(g)}${esc(title)}</b><dl>${rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>`;
}
