// @ts-check
/**
 * A capability's UI/UX contract, composed from its circuit: the microfrontend the platform projects for the microservice the circuit is. Its form
 * asks for the inputs (Given), a view for each event the run sends shows what the person reads while it works (When: the request, then each step
 * as it starts, is done or fails, what it reveals), and a view for each outcome says how it ended and what the person can do next (Then). The
 * form sends the run request through sfx-api's own run operations, the events stream back, and the outcome is read (data/experience.json
 * wires). Beats, kinds of value, tones and components are the capability experience's vocabulary (D.vocab), and its stylesheet gives the
 * preview its look (the cx- classes); the controls, offers and derive rules are data/experience.json. The card stands in stages, and under them
 * the panels its steps show and the sources it consulted, drawn by the capability experience's own engines with the kept run's figures
 * (js/panels.js). Pure: returns markup and edits.
 */
import { cut } from './draw.js';
import { findingsOf, roleAt, roleOf } from './model.js';
import { componentOf } from './components.js';
import { esc } from '../../sej/js/draw.js';
import { fill, live } from '../../sej/js/model.js';
import { btn, choices, foot, icon, input, partOf } from './lens.js';
import { gathered, isPanel, panelOf, readOf, reusable, valueOf } from './panels.js';
/** A name as the person says it: its first letter upper case, hyphens and underscores as spaces. @param {string} name */
export const spoken = (name) => { const s = String(name ?? '').replace(/[-_]+/g, ' ').trim(); return s.charAt(0).toUpperCase() + s.slice(1); };

/** A value of a result the run worked out itself (an authoring agent's simulated run), at a pointer, as words; null when it holds none there. @param {any} own @param {string} p */
const ownValueOf = (own, p) => { const v = String(p ?? '').split('/').slice(1).reduce((/** @type {any} */ o, k) => (o == null ? undefined : o[k]), own); return v == null ? null : typeof v === 'object' ? JSON.stringify(v) : String(v); };

/** Is the experience composed (derived or authored), not only declared by id? @param {any} x */
export const composed = (x) => !!x && live(x) && x.source !== 'declared' && Array.isArray(x.inputs);

/**
 * Derive a UI/UX contract from the circuit: an input for every field (its control from the field's type), a view for the request and for every
 * step (its beat by the capability experience's derive rules, a step that dispatches a model asking it, the role's other steps folded into
 * that one), and a view for every declared outcome and for the end none names (toned by classification, offering what its tone offers).
 * @param {any} E @param {any} D @param {string} cap
 */
export function deriveOf(E, D, cap) {
  const c = E.circuits[cap], K = D.kinds, V = D.vocab, X = D.experience;
  const fields = (c.given?.fields ?? []).filter(live);
  const inputs = fields.map((/** @type {any} */ f) => ({ field: f.name, label: spoken(f.name), glyph: K.types[f.type]?.glyph ?? K.types.string.glyph, control: K.types[f.type]?.control ?? K.types.string.control, hint: null, help: null }));
  /** @type {any[]} */
  const events = [];
  if (c.event?.id) events.push({ on: c.event.id, say: { doing: spoken(c.name && c.name !== c.id ? c.name : c.id) }, echo: fields.filter((/** @type {any} */ f) => f.required).map((/** @type {any} */ f) => f.name) });
  const ops = (c.operations ?? []).filter(live);
  // Each step's beat; a model role's other steps fold into the step that asks it, and a step whose beat folds (a statement) into the next that stands.
  const beatOf = (/** @type {any} */ op) => { const platform = (c.slots ?? []).find((/** @type {any} */ s) => s.id === op.slot)?.platform; return roleAt(E, cap, op.name) ? X.derive.model : X.derive.targets?.[op.calls] ?? (op.calls && op.kind === 'invocation' ? V.derive.call : V.derive.platforms[platform] ?? V.derive.kinds[op.kind] ?? V.derive.call); };
  // A step that composes another's request folds into that step, as a role's other steps fold into the step that asks it.
  const role = (/** @type {any} */ op) => { if (op.for && ops.some((/** @type {any} */ o) => o.name === op.for)) return op.for; const part = roleOf(E, cap, op.name); return part && !roleAt(E, cap, op.name) ? part.ops[part.ops.length - 1] : null; };
  const stands = ops.filter((/** @type {any} */ op) => !role(op) && !X.derive.folds.includes(beatOf(op)));
  const next = (/** @type {number} */ i) => stands.find((/** @type {any} */ o) => ops.indexOf(o) > i)?.name ?? null;
  /** @type {any[]} */
  const stages = [];
  ops.forEach((/** @type {any} */ op, /** @type {number} */ i) => {
    const into = role(op) ?? (X.derive.folds.includes(beatOf(op)) ? next(i) : null);
    if (into) { events.push({ on: op.name, say: { doing: spoken(op.name), done: spoken(op.name) }, presents: 'folded', into, stage: into }); return; }
    const beat = beatOf(op);
    stages.push({ id: op.name, label: spoken(op.name), glyph: V.beats.find((/** @type {any} */ b) => b.id === beat)?.glyph ?? V.derive.glyph });
    events.push({ on: op.name, beat, say: { doing: spoken(op.name), done: spoken(op.name) }, presents: 'beat', stage: op.name, ...(op.calls && !roleAt(E, cap, op.name) ? { child: { as: V.derive.child } } : {}) });
  });
  const toneOf = (/** @type {string | null} */ cls) => V.tones[cls === 'success' ? 'success' : cls === 'failure' ? 'failure' : 'unmatched'];
  const end = (/** @type {string} */ variant, /** @type {string} */ tone) => ({ variant, tone, say: spoken(variant.toLowerCase()), glyph: V.derive.ends[tone], offers: X.derive.offers[tone] });
  const outcomes = [...(c.then?.variants ?? []).filter(live).map((/** @type {any} */ v) => end(v.id, toneOf(v.classification))), end(X.derive.unmatched, V.tones.unmatched)];
  return { id: c.experience?.id ?? `${cap}.v1`, source: 'derived', component: { kind: V.derive.component, title: spoken(c.name && c.name !== c.id ? c.name : c.id), promise: c.words?.promise ?? null, glyph: V.derive.glyph, ...(stages.length ? { stages } : {}) }, inputs, events, outcomes };
}

/** Words with {field} filled from the values the form holds (or each input's example), else the field's name marked as unset. @param {string} s @param {Record<string, string>} vals */
const voice = (s, vals) => String(s ?? '').replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g, (_, f) => (vals[f] ? vals[f] : `‹${f}›`));
/** Words as drawn outside the page: each {field} they name reads ‹field›. @param {string} s */
export const named = (s) => voice(s, {});
/** The {field} names words use. @param {string} s */
const namesIn = (s) => [...String(s ?? '').matchAll(/\{([A-Za-z][A-Za-z0-9_]*)\}/g)].map((m) => m[1]);

/** A beat's disc, in the capability experience's own classes: its halo, disc and glyph, moving as its kind acts while it is doing. @param {any} D @param {string} beat @param {string} state */
function disc(D, beat, state) {
  const b = D.vocab.beats.find((/** @type {any} */ x) => x.id === beat) ?? { id: beat, glyph: 'stages' };
  const L = D.look.xp, m = L.disc / 2, g = L.glyph;
  return `<svg class="xp-disc" viewBox="0 0 ${L.disc} ${L.disc}" aria-hidden="true" focusable="false"><g class="cx-beat cx-k-${esc(b.id)} is-${state}"><circle class="cx-halo" cx="${m}" cy="${m}" r="${L.r}"/><circle class="cx-disc" cx="${m}" cy="${m}" r="${L.r}"/><g class="cx-act"><use class="cx-glyph" href="#i-${esc(b.glyph)}" x="${m - g / 2}" y="${m - g / 2}" width="${g}" height="${g}"/></g></g></svg>`;
}

/** A value from the output, in the capability experience's value box; it says the pointer it is read from. @param {any} D @param {any} sh */
const valueBox = (D, sh, read = true, own = null) => { const v = read ? (own ? ownValueOf(own, sh.value) : valueOf(D, sh)) : null; return `<div class="cx-val cx-as-${esc(sh.as ?? 'words')} xp-val${v != null ? ' is-read' : ''}"><span class="cx-val-label">${icon(sh.glyph)}<span>${esc(sh.label)}</span>${sh.unit ? `<span class="cx-unit">${esc(sh.unit)}</span>` : ''}</span><span class="cx-val-v${v != null ? '' : ' xp-ptr'}" title="${esc(fill(D.surface.xp.reads, { pointer: sh.value }))}">${v != null ? esc(v) : esc(sh.value).split('/').join('<wbr>/')}</span></div>`; };

/** A popup for a part of the preview: what it is, at full fidelity. @param {string} head @param {string} body @param {string} [foot] */
const popOf = (head, body, foot) => `<span class="pop" role="tooltip"><b>${esc(head)}</b><span>${esc(body)}</span>${foot ? `<em>${esc(foot)}</em>` : ''}</span>`;

/**
 * The microfrontend the contract projects, in three parts joined by the run calls that connect it to the capability: the form (its inputs), the
 * card while it runs (the request, then a beat for each step), and a view for each outcome. In design mode every part is a link to the editor
 * that composes it, and the part being composed is lit; in run mode the form takes the run's input and the card and ends show the run.
 * @param {any} S @param {any} D @param {string} cap
 * @param {{ mode: 'design' | 'run', x?: any, lit?: string | null, only?: string | null }} o
 */
export function previewOf(S, D, cap, o) {
  const c = S.E.circuits[cap], W = D.surface.xp, X = D.experience, K = D.kinds;
  const x = o.x ?? c.experience;
  if (!composed(x)) return '';
  const design = o.mode === 'design';
  const fields = (c.given?.fields ?? []).filter(live);
  const inputs = (x.inputs ?? []).filter(live).filter((/** @type {any} */ a) => fields.some((/** @type {any} */ f) => f.name === a.field));
  /** @type {Record<string, string>} */
  const vals = {};
  for (const a of inputs) vals[a.field] = design ? a.hint ?? '' : String(S.form[`in-${a.field}`] ?? '').trim() || a.hint || '';
  const r = !design && S.run?.result?.cap === cap ? S.run.result : null;
  // A capability an authoring agent built shows the figures its run worked out (js/agentview.js simulatedRunOf).
  const own = r ? S.run?.own ?? null : null;
  const lit = o.lit ?? null;
  const on = (/** @type {string} */ t) => (lit === t ? ' is-lit' : '');
  const part = (/** @type {string} */ t, /** @type {string} */ ed, /** @type {string} */ inner, /** @type {string} */ cls) => (design ? btn(`xp:${t}`, { edit: { sel: t, ed } }, inner, `${cls}${on(t)}`) : `<div class="${cls}${on(t)}" data-xp="${esc(t)}">${inner}</div>`);
  const head = (/** @type {string} */ id) => `<h5 class="xp-h">${icon(W.colGlyphs[id])}<span>${esc(W.cols[id])}</span></h5>`;

  // Given: the form.
  const formRows = inputs.map((/** @type {any} */ a) => {
    const f = fields.find((/** @type {any} */ y) => y.name === a.field);
    const ctl = X.controls[a.control] ?? X.controls.text;
    const label = `<span class="xp-in-l">${icon(a.glyph)}<span>${esc(a.label)}</span>${f.required ? `<i class="xp-req" title="${esc(W.required)}">*</i>` : ''}</span>`;
    if (!design) {
      const field = a.control === 'toggle' ? choices(S, `in-${a.field}`, [{ value: 'true', word: D.surface.editor.yes }, { value: 'false', word: D.surface.editor.no }]) : input(S, `in-${a.field}`, '', { hint: a.hint ?? '', mono: a.control === 'json', area: a.control === 'area' });
      return `<div class="xp-in xp-ctl-${esc(a.control)}" data-xp="field:${esc(a.field)}">${label}${field}${a.help ? `<small class="xp-help">${esc(a.help)}</small>` : ''}</div>`;
    }
    const shown = a.hint ? `<span class="xp-ctl xp-ctl-${esc(a.control)}">${esc(a.hint)}</span>` : `<span class="xp-ctl xp-ctl-${esc(a.control)} is-empty">${icon(ctl.glyph)}${esc(ctl.word)}</span>`;
    return part(`field:${a.field}`, 'exp-ask', `${label}${shown}${a.help ? `<small class="xp-help">${esc(a.help)}</small>` : ''}${popOf(fill(W.pop.input, { label: a.label }), fill(W.pop.inputBody, { field: a.field, type: f.type, control: ctl.word, req: f.required ? W.required : W.optional }), a.hint ? fill(W.pop.hint, { hint: a.hint }) : undefined)}`, 'xp-in');
  });
  const go = design ? `<span class="xp-go">${icon('play')}<span>${esc(W.submit)}</span></span>` : btn('run:go', { run: true }, `${icon('play')}<span>${esc(r ? W.again : W.submit)}</span>`, 'act primary xp-go', fields.some((/** @type {any} */ f) => f.required && !String(S.form[`in-${f.name}`] ?? '').trim()));
  const title = `<header class="xp-head"><span class="xp-glyph">${icon(x.component.glyph)}</span><span class="xp-titles"><b class="xp-title">${esc(x.component.title)}</b>${x.component.promise ? `<small class="xp-promise">${esc(x.component.promise)}</small>` : ''}</span></header>`;
  const form = `<div class="xp-col xp-col-inputs">${head('inputs')}<div class="xp-card xp-form">${title}${formRows.join('') || `<p class="xp-none">${esc(W.noInputs)}</p>`}${go}</div></div>`;

  // When: the request, then each step's beat.
  const ops = (c.operations ?? []).filter(live);
  const evOf = (/** @type {string} */ on) => (x.events ?? []).filter(live).find((/** @type {any} */ e) => e.on === on) ?? null;
  const req = c.event?.id ? evOf(c.event.id) : null;
  const stepOf = (/** @type {string} */ name) => r?.steps.find((/** @type {any} */ s) => s.op === name) ?? null;
  const stateOf = (/** @type {string} */ name) => { if (design) return lit === `operation:${name}` ? 'doing' : 'wait'; const s = stepOf(name); return !s || s.result === 'skip' ? 'wait' : s.result === 'ok' ? 'done' : 'failed'; };
  const cardState = design ? (lit === 'event' ? 'doing' : 'wait') : !r ? 'wait' : r.outcome.classification === 'success' ? 'done' : 'failed';
  const echo = (req?.echo ?? []).filter((/** @type {string} */ n) => inputs.some((/** @type {any} */ a) => a.field === n)).map((/** @type {string} */ n) => { const a = inputs.find((/** @type {any} */ y) => y.field === n); return `<div class="cx-val cx-as-words xp-val xp-echo"><span class="cx-val-label">${icon(a.glyph)}<span>${esc(a.label)}</span></span><span class="cx-val-v">${esc(vals[n] || `‹${n}›`)}</span></div>`; }).join('');
  const reqInner = `${title}${req ? `<p class="xp-doing">${esc(voice(req.say.doing, vals))}</p>${echo ? `<div class="xp-echoes">${echo}</div>` : ''}` : `<p class="xp-none warn">${icon('finding')}${esc(W.noRequest)}</p>`}${design ? popOf(W.pop.request, req ? fill(W.pop.requestBody, { event: c.event.id, doing: voice(req.say.doing, {}), echo: (req.echo ?? []).join(', ') || '—' }) : W.noRequest) : ''}`;
  const reqPart = design ? btn('xp:event', { edit: { sel: 'event', ed: 'exp-event' } }, reqInner, `xp-req-h${on('event')}`) : `<div class="xp-req-h" data-xp="event">${reqInner}</div>`;
  const beats = ops.map((/** @type {any} */ op) => {
    const ev = evOf(op.name);
    if (ev?.presents === 'folded') return '';
    const st = stateOf(op.name);
    const folded = (x.events ?? []).filter(live).filter((/** @type {any} */ e) => e.presents === 'folded' && e.into === op.name).map((/** @type {any} */ e) => e.on);
    const b = ev ? D.vocab.beats.find((/** @type {any} */ y) => y.id === ev.beat) : null;
    const says = ev ? `<b class="xp-say xp-say-doing">${esc(voice(ev.say.doing, vals))}</b><b class="xp-say xp-say-done">${esc(voice(ev.say.done ?? ev.say.doing, vals))}</b><b class="xp-say xp-say-failed">${esc(voice(ev.say.failed ?? W.failedSay, vals))}</b>` : `<b class="xp-say warn">${icon('finding')}${esc(W.noEvent)}</b>`;
    const sub = [ev?.child && op.calls ? fill(W.invokes, { id: op.calls }) : '', folded.length ? fill(W.folds, { ops: folded.join(', ') }) : ''].filter(Boolean).join(' · ');
    const reveals = (ev?.shows ?? []).filter((/** @type {any} */ sh) => !isPanel(D, sh)).map((/** @type {any} */ sh) => valueBox(D, sh, design || st === 'done', own)).join('');
    const inner = `${disc(D, ev?.beat ?? 'statement', ev ? st : 'wait')}<span class="xp-says">${says}${sub ? `<small class="xp-sub">${esc(sub)}</small>` : ''}</span>${reveals ? `<span class="xp-reveals">${reveals}</span>` : ''}${design ? popOf(ev ? fill(W.pop.beat, { label: b?.label ?? ev.beat, name: op.name }) : fill(W.pop.noBeat, { name: op.name }), ev ? fill(W.pop.beatBody, { acts: b?.acts ?? '', doing: voice(ev.say.doing, {}), done: voice(ev.say.done ?? ev.say.doing, {}), failed: voice(ev.say.failed ?? W.failedSay, {}) }) : W.noEvent) : ''}`;
    return `<li class="xp-step is-${ev ? st : 'wait'}${ev ? '' : ' is-missing'}" data-state="${ev ? st : 'wait'}"${ev?.stage ? ` data-stage="${esc(ev.stage)}"` : ''}>${part(`operation:${op.name}`, 'exp-event', inner, 'xp-beat')}</li>`;
  }).join('');
  // The card's stages: each a column of the steps that stand in it, lit as they run (or as the part composed is lit).
  const evs = (x.events ?? []).filter(live);
  const stageState = (/** @type {string} */ id) => {
    const sts = ops.filter((/** @type {any} */ op) => { const e = evOf(op.name); return e && e.presents !== 'folded' && (e.stage ?? op.name) === id; }).map((/** @type {any} */ op) => stateOf(op.name));
    return sts.includes('failed') ? 'failed' : sts.includes('doing') ? 'doing' : sts.length && sts.every((/** @type {string} */ t) => t === 'done') ? 'done' : 'wait';
  };
  const stages = (x.component.stages ?? []).map((/** @type {any} */ g) => `<li class="xp-stage is-${stageState(g.id)}" data-xp="stage:${esc(g.id)}">${icon(g.glyph)}<span>${esc(g.label)}</span></li>`).join('');
  const headline = x.component.headline ? valueBox(D, x.component.headline, design || !!r) : '';
  const card = `<div class="xp-col xp-col-events">${head('events')}<div class="xp-card xp-run-card is-${cardState}">${reqPart}${headline ? `<div class="xp-headline">${headline}</div>` : ''}${stages ? `<ol class="xp-stages" aria-label="${esc(W.stagesHead)}">${stages}</ol>` : ''}<ol class="xp-track">${beats || `<li class="xp-none">${esc(W.noEvents)}</li>`}</ol></div></div>`;

  // Under the card: the panels each stage's steps show, there from when the step starts and filled once it is done, then the sources the run
  // consulted beneath the capabilities it invoked, each a tile with its time and its end, and the panels that read what they answered.
  const stageOf = (/** @type {string} */ id) => (x.component.stages ?? []).find((/** @type {any} */ g) => g.id === id) ?? null;
  const panelPart = (/** @type {string} */ t, /** @type {string} */ sel, /** @type {string} */ inner, /** @type {boolean} */ isLit, /** @type {boolean} */ wide) => (design ? btn(`xp:${t}`, { edit: { sel, ed: 'exp-panel' } }, inner, `xp-panel-part${wide ? ' is-wide' : ''}${isLit ? ' is-lit' : ''}`) : `<div class="xp-panel-part${wide ? ' is-wide' : ''}" data-t="xp:${esc(t)}" data-xp="${esc(t)}">${inner}</div>`);
  const invoked = ops.filter((/** @type {any} */ op) => op.calls && evOf(op.name)?.child);
  // Each region stands right after the stage of the step whose capability it gathers beneath.
  const regions = (x.component.regions ?? []).map((/** @type {any} */ g) => {
    const by = invoked.find((/** @type {any} */ op) => gathered(D, op.calls, g.gathers).length) ?? invoked[0] ?? null;
    const st = design ? 'done' : by ? stateOf(by.name) : 'wait';
    const calls = by ? gathered(D, by.calls, g.gathers) : [];
    const tile = (/** @type {any} */ k) => { const em = D.circuits[k.capability]?.emblem; return `<div class="xp-src is-${st === 'done' ? 'done' : 'wait'}" tabindex="0">${em ? `<img alt="" src="${esc(fill(D.look.art, em))}">` : icon(D.kinds.kinds.capability.glyph)}<span class="xp-src-t"><b>${esc(k.capability)}</b><small>${esc(k.by ?? '')}</small>${k.ms != null ? `<small>${esc(fill(D.vocab.words.seconds, { n: (k.ms / 1000).toFixed(1) }))}</small>` : ''}</span>${k.variant && st === 'done' ? `<span class="xp-src-end">${esc(k.variant)}</span>` : ''}${popOf(k.capability, fill(D.vocab.words.invoked, { capability: k.capability, took: k.ms != null ? fill(D.vocab.words.seconds, { n: (k.ms / 1000).toFixed(1) }) : '—', variant: k.variant ?? D.vocab.words.noOutcome }), k.by ? fill(D.vocab.words.tileSays, { by: k.by, steps: (D.circuits[k.capability]?.operations ?? []).length }) : undefined)}</div>`; };
    const panels = (g.shows ?? []).map((/** @type {any} */ sh, /** @type {number} */ i) => panelPart(`region:${g.id}:${i}`, 'experience', panelOf(D, sh, { from: fill(D.vocab.words.regionRead, { capability: sh.after ?? g.label }), state: st }), lit === `region:${g.id}`, !!sh.wide)).join('');
    const headInner = `<h6 class="xp-board-h">${icon(g.glyph)}<span>${esc(g.label)}</span><small>${esc(fill(D.surface.xp.panel.sources, { n: calls.length }))} · ${esc(fill(D.surface.xp.panel.gathers, { caps: g.gathers.join(', ') }))}</small></h6>`;
    const html = `<section class="xp-board-stage xp-region${lit === `region:${g.id}` ? ' is-lit' : ''}" data-xp="region:${esc(g.id)}"${by ? ` data-by="${esc(by.name)}"` : ''}>${design ? btn(`xp:region:${g.id}`, { edit: { sel: 'experience', ed: 'exp-region' } }, headInner, 'xp-region-h') : `<div class="xp-region-h is-run" data-t="xp:region:${esc(g.id)}">${headInner}</div>`}<div class="xp-srcs">${calls.map(tile).join('')}</div>${panels ? `<div class="xp-panels">${panels}</div>` : ''}</section>`;
    return { stage: by ? evOf(by.name)?.stage ?? by.name : null, html };
  });
  const boardStages = [];
  for (const g of [...(x.component.stages ?? []), { id: null, label: '', glyph: '' }]) {
    const list = evs.filter((/** @type {any} */ e) => e.presents !== 'folded' && (g.id ? (e.stage ?? e.on) === g.id : !stageOf(e.stage ?? e.on)) && (e.shows ?? []).some((/** @type {any} */ sh) => isPanel(D, sh)));
    const panels = list.flatMap((/** @type {any} */ e) => (e.shows ?? []).map((/** @type {any} */ sh, /** @type {number} */ i) => ({ e, sh, i })).filter((/** @type {any} */ p) => isPanel(D, p.sh))).map((/** @type {any} */ p) => {
      const st = design ? 'done' : stateOf(p.e.on);
      return panelPart(`panel:${p.e.on}:${p.i}`, `operation:${p.e.on}`, panelOf(D, p.sh, { from: fill(D.vocab.words.panelFrom, { stage: stageOf(p.e.stage ?? p.e.on)?.label ?? spoken(p.e.on), say: voice(p.e.say.doing, vals) }), state: st }), lit === `operation:${p.e.on}`, !!p.sh.wide);
    });
    if (panels.length) boardStages.push(`<section class="xp-board-stage">${g.id ? `<h6 class="xp-board-h">${icon(g.glyph)}<span>${esc(g.label)}</span></h6>` : ''}<div class="xp-panels">${panels.join('')}</div></section>`);
    for (const r of regions.filter((r) => (g.id ? r.stage === g.id : !stageOf(r.stage ?? '')))) boardStages.push(r.html);
  }
  const board = boardStages.length ? `<div class="xp-board">${readOf(D)}${boardStages.join('')}</div>` : '';

  // Then: a view for each outcome, and for the end none names.
  const variants = (c.then?.variants ?? []).filter(live).map((/** @type {any} */ v) => v.id);
  const keys = [...variants, X.derive.unmatched];
  const reached = r ? (r.outcome.classification === 'unmatched' ? X.derive.unmatched : r.outcome.id) : null;
  const ends = keys.map((/** @type {string} */ id) => {
    const e = (x.outcomes ?? []).filter(live).find((/** @type {any} */ y) => y.variant === id);
    const t = id === X.derive.unmatched ? 'unmatched' : `variant:${id}`;
    if (!e) return part(t, 'exp-end', `<header class="xp-end-h">${icon('finding')}<b>${esc(W.noOutcome)}</b><small>${esc(id)}</small></header>`, 'xp-end is-missing');
    const offers = (e.offers ?? []).map((/** @type {string} */ k) => X.offers[k]).filter(Boolean).map((/** @type {any} */ of) => `<span class="xp-offer">${icon(of.glyph)}<span>${esc(of.word)}</span></span>`).join('');
    const inner = `<header class="xp-end-h">${icon(e.glyph, 'cx-end-glyph')}<b class="xp-end-say">${esc(voice(e.say, vals))}</b><small>${esc(id)}</small></header>${(e.shows ?? []).map((/** @type {any} */ sh) => (sh.as === 'component' ? componentOf(D, (x.components ?? []).find((/** @type {any} */ k) => k.id === sh.component), own, !design && reached === id) : isPanel(D, sh) ? `<div class="xp-end-panel">${panelOf(D, sh, { state: design || reached === id ? 'done' : 'wait' })}</div>` : valueBox(D, sh, design || reached === id, own))).join('')}${offers ? `<div class="xp-offers">${offers}</div>` : ''}${design ? popOf(fill(W.pop.end, { id }), fill(W.pop.endBody, { tone: W.tones[e.tone], say: voice(e.say, {}), shows: (e.shows ?? []).map((/** @type {any} */ s) => `${s.label} ← ${s.value}`).join(', ') || '—', offers: (e.offers ?? []).map((/** @type {string} */ k) => X.offers[k]?.word ?? k).join(', ') || '—' })) : ''}`;
    return part(t, 'exp-end', inner, `xp-end cx-tone-${esc(e.tone)}${reached === id ? ' is-reached' : ''}`);
  }).join('');
  const outs = `<div class="xp-col xp-col-outcomes">${head('outcomes')}<div class="xp-ends${reached ? ' has-reached' : ''}">${ends}</div></div>`;

  // The run calls between them, each saying what it carries.
  const envelope = JSON.stringify({ ...X.request, subject: cap, namespace: c.namespace ?? null, input: Object.fromEntries(inputs.map((/** @type {any} */ a) => [a.field, vals[a.field] || `‹${a.field}›`])) }, null, 1);
  const path = (/** @type {any} */ w) => w.path.replace(/\{(\w+)\}/g, '‹$1›');
  const wire = (/** @type {any} */ w) => `<div class="xp-wire" tabindex="0" data-t="wire:${esc(w.id)}" data-xp="wire:${esc(w.id)}">${icon(w.glyph)}<code>${esc(w.method)}</code><small>${esc(path(w))}</small>${popOf(W.wires[w.id].word, w.id === 'admit' ? `${W.wires[w.id].about}\n${envelope}` : W.wires[w.id].about, `${w.method} ${path(w)}`)}</div>`;
  const between = (/** @type {string} */ a, /** @type {string} */ b) => `<div class="xp-wires">${X.wires.filter((/** @type {any} */ w) => w.from === a && w.to === b || (a === 'events' && b === 'outcomes' && w.from === 'events' && w.to === 'events')).map(wire).join('')}</div>`;
  const cols = { inputs: form, events: card, outcomes: outs };
  if (o.only) return `<div class="xp xp-only ${design ? 'xp-design' : 'xp-run'}${lit ? ' has-lit' : ''}">${o.only === 'board' ? board : cols[/** @type {'inputs' | 'events' | 'outcomes'} */ (o.only)]}</div>`;
  return `<div class="xp ${design ? 'xp-design' : 'xp-run'}${lit ? ' has-lit' : ''}${board ? ' has-board' : ''}">${form}${between('inputs', 'events')}${card}${between('events', 'outcomes')}${outs}${board}</div>`;
}

// ------------------------------------------------------------------ lens tiles

/**
 * The tiles a part shows for its counterpart in the UI/UX contract (a field's input, the event's and a step's view, an outcome's view), and
 * the UI/UX contract's own. Each is [tile id, value], drawn by the lens like the rest.
 * @param {any} S @param {any} D @param {string} kind @param {string | null} key
 * @returns {[string, any][]}
 */
export function xpTilesOf(S, D, kind, key) {
  const E = S.E, cap = S.cap, c = E.circuits[cap], x = c.experience, W = D.surface.xp, X = D.experience;
  /** @type {[string, any][]} */
  const t = [];
  const has = composed(x);
  if (kind === 'experience') {
    if (!has) return t;
    const fields = (c.given?.fields ?? []).filter(live), ops = (c.operations ?? []).filter(live), vs = (c.then?.variants ?? []).filter(live);
    const ins = x.inputs.filter(live), evs = x.events.filter(live), outs = x.outcomes.filter(live);
    const found = findingsOf(E, cap, D).filter((f) => ['ux-input-missing', 'ux-event-missing', 'ux-request-missing', 'ux-outcome-missing'].includes(f.rule.id));
    t.push(['exp-inputs', { value: fill(W.tiles.of, { n: ins.length, of: fields.length }), sub: ins.map((/** @type {any} */ a) => a.label).join(', ') || undefined, tone: ins.length < fields.length ? 'warn' : 'ok', pop: ins.map((/** @type {any} */ a) => `${a.label} · ${X.controls[a.control]?.word ?? a.control}${a.hint ? ` · ${a.hint}` : ''}`).join('\n') || W.noInputs, go: { sel: 'given' } }]);
    t.push(['exp-events', { value: fill(W.tiles.of, { n: evs.length, of: ops.length + (c.event ? 1 : 0) }), sub: evs.filter((/** @type {any} */ e) => e.beat).map((/** @type {any} */ e) => D.vocab.beats.find((/** @type {any} */ b) => b.id === e.beat)?.label ?? e.beat).join(', ') || undefined, tone: evs.length < ops.length + (c.event ? 1 : 0) ? 'warn' : 'ok', pop: evs.map((/** @type {any} */ e) => `${e.on} · ${e.presents === 'folded' ? fill(W.folds, { ops: e.into }) : voice(e.say.doing, {})}`).join('\n'), go: { sel: 'event' } }]);
    t.push(['exp-outcomes', { value: fill(W.tiles.of, { n: outs.length, of: vs.length + 1 }), sub: outs.map((/** @type {any} */ e) => voice(e.say, {})).join(', '), tone: outs.length < vs.length + 1 ? 'warn' : 'ok', pop: outs.map((/** @type {any} */ e) => `${e.variant} · ${voice(e.say, {})} · ${(e.offers ?? []).map((/** @type {string} */ k) => X.offers[k]?.word ?? k).join(', ') || '—'}`).join('\n'), go: { sel: 'then' } }]);
    const beats = new Set(evs.map((/** @type {any} */ e) => e.beat).filter(Boolean)), ctls = new Set(ins.map((/** @type {any} */ a) => a.control)), shows = new Set([...evs.flatMap((/** @type {any} */ e) => e.shows ?? []), ...outs.flatMap((/** @type {any} */ e) => e.shows ?? [])].map((s) => s.as));
    t.push(['exp-projected', { value: W.tiles.projected, sub: fill(W.tiles.projectedSub, { b: beats.size, c: ctls.size, v: shows.size }), tone: 'ok', pop: fill(W.tiles.projectedPop, { beats: [...beats].join(', ') || '—', controls: [...ctls].join(', ') || '—', values: [...shows].join(', ') || '—' }) }]);
    t.push(['exp-published', { value: W.tiles.published, sub: fill(W.tiles.publishedSub, { n: found.length }), tone: found.length ? 'warn' : 'ok', pop: W.surfaces.api.how }]);
    return t;
  }
  if (!has) return t;
  if (kind === 'field') {
    const a = x.inputs.filter(live).find((/** @type {any} */ y) => y.field === key);
    t.push(['field-ask', { value: a ? a.label : W.tiles.notAsked, sub: a ? `${X.controls[a.control]?.word ?? a.control}${a.hint ? ` · ${a.hint}` : ''}` : undefined, glyph: a ? X.controls[a.control]?.glyph : undefined, tone: a ? 'ok' : 'warn', go: { act: 'exp-ask' } }]);
  }
  if (kind === 'event' || kind === 'operation') {
    const on = kind === 'event' ? c.event?.id : key;
    const e = x.events.filter(live).find((/** @type {any} */ y) => y.on === on);
    const b = e?.beat ? D.vocab.beats.find((/** @type {any} */ y) => y.id === e.beat) : null;
    t.push([kind === 'event' ? 'event-view' : 'op-view', { value: e ? (e.presents === 'folded' ? fill(W.folds, { ops: e.into }) : voice(e.say.doing, {})) : W.tiles.notShown, sub: b ? `${b.label} · ${b.acts}` : e?.echo ? fill(W.tiles.echoes, { fields: e.echo.join(', ') || '—' }) : undefined, glyph: b?.glyph, tone: e ? 'ok' : 'warn', go: { act: 'exp-event' } }]);
  }
  if (kind === 'variant' || (kind === 'then' && S.sel === 'unmatched')) {
    const id = kind === 'variant' ? key : X.derive.unmatched;
    const e = x.outcomes.filter(live).find((/** @type {any} */ y) => y.variant === id);
    t.push(['variant-view', { value: e ? voice(e.say, {}) : W.tiles.noView, sub: e ? (e.offers ?? []).map((/** @type {string} */ k) => X.offers[k]?.word ?? k).join(', ') || undefined : undefined, glyph: e?.glyph, tone: e ? (e.tone === 'good' ? 'ok' : e.tone === 'bad' ? 'danger' : 'warn') : 'warn', go: { act: 'exp-end' } }]);
  }
  return t;
}

/** The preview a lens shows under its tiles: the whole microfrontend for the UI/UX contract, lit at the part selected for its counterparts. @param {any} S @param {any} D @param {string} kind @param {string | null} key */
export function xpLensPreviewOf(S, D, kind, key) {
  const c = S.E.circuits[S.cap];
  if (!composed(c.experience)) return kind === 'experience' && c.experience ? `<p class="ed-note xp-declared">${icon('info')}${esc(D.surface.xp.declaredOnly)}</p>` : '';
  if (kind === 'experience') return `<div class="xp-lens xp-page">${previewOf(S, D, S.cap, { mode: 'design' })}</div>`;
  const lit = kind === 'field' ? `field:${key}` : kind === 'event' ? 'event' : kind === 'operation' ? `operation:${key}` : kind === 'variant' ? `variant:${key}` : null;
  return lit ? `<div class="xp-lens">${previewOf(S, D, S.cap, { mode: 'design', lit })}</div>` : '';
}

// ------------------------------------------------------------------ editors

/** A label as an id: lower case, words joined by hyphens. @param {string} s */
const slug = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

/** The steps that invoke a capability as their own (not a model role's call), each with the capability it invokes. @param {any} S */
const invokers = (S) => { const c = S.E.circuits[S.cap]; return (c.operations ?? []).filter(live).filter((/** @type {any} */ o) => o.calls && o.kind === 'invocation' && !roleAt(S.E, S.cap, o.name) && !roleOf(S.E, S.cap, o.name)); };

/** The capabilities the run reached beneath the ones this capability invokes, once each, in the order they ran: what a region can gather. @param {any} S @param {any} D */
function candidatesOf(S, D) { return [...new Set(invokers(S).flatMap((/** @type {any} */ o) => gathered(D, o.calls, null).map((k) => k.capability)))]; }

/** Does a chart form fit a chart's figures: it reads them the same way, and they give it every column it needs, its roles or its steps? @param {any} form @param {any} spec */
function fits(form, spec) {
  const reads = spec.items ? 'items' : spec.count ? 'count' : 'rows';
  if (form.reads !== reads) return false;
  if (reads === 'rows') return (form.needs ?? []).every((/** @type {string} */ n) => spec.rows?.[n]);
  if (reads === 'items') return !!form.roles === spec.items.some((/** @type {any} */ i) => i.role) && !!form.steps === spec.items.some((/** @type {any} */ i) => i.step);
  return true;
}

/**
 * The panels a step, an end or a region can show, each with a key the person picks it by: the kept UI/UX contracts' own (js/panels.js reusable),
 * marked when it already shows. @param {any} S @param {any} D @param {any} en
 */
function galleryOf(S, D, en) {
  const items = en.kind === 'region' ? reusable(D, { gathers: en.entry?.gathers ?? [] }) : reusable(D, { by: en.kind === 'beat' ? en.key : null });
  const seen = new Set();
  const had = en.entry?.shows ?? [];
  return items.map((it) => {
    let key = slug(it.show.label);
    if (seen.has(key)) key = `${key}-${slug(it.show.chart?.form ?? it.show.as ?? 'words')}`;
    seen.add(key);
    return { ...it, key, shown: had.some((/** @type {any} */ h) => h.label === it.show.label && (h.chart?.form ?? h.as) === (it.show.chart?.form ?? it.show.as)) };
  });
}

/** The panel the open panel editor has picked, with the form, label and width chosen for it; null when none is picked. @param {any} S @param {any} D */
function pickedOf(S, D) {
  const f = S.form, it = galleryOf(S, D, entryOf(S, D)).find((g) => g.key === f.pick);
  if (!it) return null;
  const sh = JSON.parse(JSON.stringify(it.show));
  const form = D.vocab.charts.find((/** @type {any} */ c) => c.id === f.form);
  if (sh.chart && form && fits(form, sh.chart)) sh.chart.form = form.id;
  if (String(f.label ?? '').trim()) sh.label = String(f.label).trim();
  if (f.wide === 'yes') sh.wide = true; else if (f.wide === 'no') delete sh.wide;
  return sh;
}

/** Which entry of the UI/UX contract an editor composes, by the part it is opened on. @param {any} S @param {any} D */
function entryOf(S, D) {
  const ed = S.editor, c = S.E.circuits[S.cap], x = c.experience, X = D.experience;
  if (ed.id === 'exp-ask') return { kind: 'ask', key: ed.key, t: `field:${ed.key}`, entry: x?.inputs?.filter(live).find((/** @type {any} */ a) => a.field === ed.key) ?? null };
  if (ed.id === 'exp-event') { const on = ed.kind === 'event' || ed.key == null ? c.event?.id : ed.key; return { kind: 'beat', key: on, t: ed.kind === 'event' || ed.key == null ? 'event' : `operation:${on}`, entry: x?.events?.filter(live).find((/** @type {any} */ e) => e.on === on) ?? null, request: ed.kind === 'event' || ed.key == null }; }
  if (ed.id === 'exp-end') { const id = ed.kind === 'variant' ? ed.key : X.derive.unmatched; return { kind: 'end', key: id, t: id === X.derive.unmatched ? 'unmatched' : `variant:${id}`, entry: x?.outcomes?.filter(live).find((/** @type {any} */ e) => e.variant === id) ?? null }; }
  if (ed.id === 'exp-panel') {
    // Panels of a step, of an end, or (opened on the UI/UX contract) of its region of sources.
    if (ed.kind === 'operation') return { kind: 'beat', key: ed.key, t: `operation:${ed.key}`, entry: x?.events?.filter(live).find((/** @type {any} */ e) => e.on === ed.key) ?? null, panels: true };
    if (ed.kind === 'variant' || ed.kind === 'then' || ed.kind === 'unmatched') { const id = ed.kind === 'variant' ? ed.key : X.derive.unmatched; return { kind: 'end', key: id, t: id === X.derive.unmatched ? 'unmatched' : `variant:${id}`, entry: x?.outcomes?.filter(live).find((/** @type {any} */ e) => e.variant === id) ?? null, panels: true }; }
    const g = x?.component?.regions?.[0] ?? null;
    return { kind: 'region', key: g?.id ?? null, t: g ? `region:${g.id}` : 'experience', entry: g, panels: true };
  }
  if (ed.id === 'exp-region') { const g = x?.component?.regions?.[0] ?? null; return { kind: 'region', key: g?.id ?? null, t: g ? `region:${g.id}` : 'experience', entry: g }; }
  return { kind: 'experience', key: null, t: 'experience', entry: x };
}

/** The values an experience editor opens with. @param {any} S @param {any} D @param {string} id @param {string | null} kind @param {string | null} key @returns {Record<string, string>} */
export function xpFormOf(S, D, id, kind, key) {
  const E = S.E, cap = S.cap, c = E.circuits[cap], X = D.experience;
  const d = composed(c.experience) ? null : deriveOf(E, D, cap);
  const x = d ?? c.experience;
  const en = entryOf({ ...S, editor: { id, kind, key } }, D);
  const dx = deriveOf(E, D, cap);
  /** @type {Record<string, string>} */
  const f = {};
  const showForm = (/** @type {any} */ sh) => { f['show-label'] = sh?.label ?? ''; f['show-value'] = sh?.value ?? ''; f['show-as'] = sh?.as ?? X.values[0]; f['show-unit'] = sh?.unit ?? ''; };
  if (id === 'exp-ask') {
    const a = en.entry ?? (x?.inputs ?? []).find((/** @type {any} */ y) => y.field === key) ?? dx.inputs.find((/** @type {any} */ y) => y.field === key);
    return { label: a?.label ?? '', hint: a?.hint ?? '', help: a?.help ?? '', control: a?.control ?? '' };
  }
  if (id === 'exp-event') {
    const e = en.entry ?? dx.events.find((/** @type {any} */ y) => y.on === en.key);
    f.doing = e?.say?.doing ?? ''; f.done = e?.say?.done ?? ''; f.failed = e?.say?.failed ?? ''; f.beat = e?.beat ?? '';
    for (const a of dx.inputs) f[`echo-${a.field}`] = (e?.echo ?? []).includes(a.field) ? 'yes' : 'no';
    showForm((e?.shows ?? []).find((/** @type {any} */ sh) => !isPanel(D, sh)));
    return f;
  }
  if (id === 'exp-end') {
    const e = en.entry ?? dx.outcomes.find((/** @type {any} */ y) => y.variant === en.key);
    f.say = e?.say ?? ''; f.tone = e?.tone ?? '';
    for (const k of Object.keys(X.offers)) f[`offer-${k}`] = (e?.offers ?? []).includes(k) ? 'yes' : 'no';
    showForm((e?.shows ?? []).find((/** @type {any} */ sh) => !isPanel(D, sh)));
    return f;
  }
  if (id === 'exp-panel') return { pick: '', form: '', label: '', wide: '' };
  if (id === 'exp-region') {
    const g = en.entry;
    for (const k of candidatesOf(S, D)) f[`g-${k}`] = g?.gathers?.includes(k) ? 'yes' : 'no';
    f.label = g?.label ?? '';
    return f;
  }
  if (id === 'exp-component') { const m = c.experience?.component ?? dx.component; return { kind: m.kind, title: m.title, promise: m.promise ?? '' }; }
  return f;
}

/** The entry the open editor's form describes, as it would be committed. @param {any} S @param {any} D */
function draftOf(S, D) {
  const f = S.form, en = entryOf(S, D), X = D.experience, K = D.kinds, c = S.E.circuits[S.cap];
  const show = () => (String(f['show-label'] ?? '').trim() && /^(\/[A-Za-z0-9_]+)+$/.test(String(f['show-value'] ?? '').trim()) ? [{ label: f['show-label'].trim(), value: f['show-value'].trim(), as: f['show-as'] || X.values[0], glyph: D.vocab.shows.find((/** @type {any} */ s) => s.id === (f['show-as'] || X.values[0]))?.glyph ?? 'pilcrow', ...(String(f['show-unit'] ?? '').trim() ? { unit: f['show-unit'].trim() } : {}) }] : []);
  if (S.editor.id === 'exp-ask') {
    const fld = (c.given?.fields ?? []).find((/** @type {any} */ y) => y.name === en.key);
    return { field: en.key, label: String(f.label ?? '').trim(), glyph: en.entry?.glyph ?? K.types[fld?.type]?.glyph ?? K.types.string.glyph, control: f.control || K.types[fld?.type]?.control || K.types.string.control, hint: String(f.hint ?? '').trim() || null, help: String(f.help ?? '').trim() || null };
  }
  if (S.editor.id === 'exp-event') {
    const say = { doing: String(f.doing ?? '').trim(), ...(String(f.done ?? '').trim() ? { done: f.done.trim() } : {}), ...(String(f.failed ?? '').trim() ? { failed: f.failed.trim() } : {}) };
    if (en.request) return { ...(en.entry ?? {}), on: en.key, say, echo: (c.given?.fields ?? []).filter(live).map((/** @type {any} */ y) => y.name).filter((/** @type {string} */ n) => f[`echo-${n}`] === 'yes') };
    const had = en.entry?.shows ?? [];
    const first = f['show-at'] === 'new' ? -1 : had.findIndex((/** @type {any} */ sh) => !isPanel(D, sh));
    const shows = f['show-at'] === 'new' ? [...had, ...show()] : [...show(), ...had.filter((/** @type {any} */ _, /** @type {number} */ i) => i !== first)];
    const base = en.entry ?? deriveOf(S.E, D, S.cap).events.find((/** @type {any} */ y) => y.on === en.key) ?? { on: en.key, presents: 'beat' };
    const { shows: _s, ...keep } = base;
    return { ...keep, beat: f.beat || base.beat, say, ...(shows.length ? { shows } : {}) };
  }
  if (S.editor.id === 'exp-end') {
    const tone = f.tone || en.entry?.tone || 'partial';
    const had = en.entry?.shows ?? [];
    const first = f['show-at'] === 'new' ? -1 : had.findIndex((/** @type {any} */ sh) => !isPanel(D, sh));
    const shows = f['show-at'] === 'new' ? [...had, ...show()] : [...show(), ...had.filter((/** @type {any} */ _, /** @type {number} */ i) => i !== first)];
    return { variant: en.key, tone, say: String(f.say ?? '').trim(), glyph: D.vocab.derive.ends[tone], ...(shows.length ? { shows } : {}), offers: Object.keys(X.offers).filter((k) => f[`offer-${k}`] === 'yes') };
  }
  if (S.editor.id === 'exp-panel') {
    const sh = pickedOf(S, D);
    if (!sh) return null;
    const base = en.entry ?? (en.kind === 'beat' ? deriveOf(S.E, D, S.cap).events.find((/** @type {any} */ y) => y.on === en.key) : en.kind === 'end' ? deriveOf(S.E, D, S.cap).outcomes.find((/** @type {any} */ y) => y.variant === en.key) : null);
    return { ...(base ?? {}), shows: [...(base?.shows ?? []), sh] };
  }
  if (S.editor.id === 'exp-region') {
    const label = String(f.label ?? '').trim();
    const gathers = candidatesOf(S, D).filter((k) => f[`g-${k}`] === 'yes');
    return { id: en.entry?.id ?? (slug(label) || 'sources'), label, glyph: en.entry?.glyph ?? 'globe', gathers, shows: (en.entry?.shows ?? []).filter((/** @type {any} */ sh) => !sh.after || gathers.includes(sh.after)) };
  }
  if (S.editor.id === 'exp-component') return { kind: f.kind, title: String(f.title ?? '').trim(), promise: String(f.promise ?? '').trim() || null, glyph: D.vocab.components.find((/** @type {any} */ m) => m.id === f.kind)?.glyph ?? D.vocab.derive.glyph };
  return null;
}

/** The contract with the open editor's draft in it, for its preview. @param {any} S @param {any} D */
function draftedOf(S, D) {
  const c = S.E.circuits[S.cap];
  const x = composed(c.experience) ? c.experience : deriveOf(S.E, D, S.cap);
  const en = entryOf(S, D), d = draftOf(S, D);
  if (!d) return x;
  const swap = (/** @type {any[]} */ list, /** @type {string} */ k) => { const i = list.findIndex((y) => y[k] === en.key && live(y)); return i >= 0 ? list.map((y, j) => (j === i ? d : y)) : [...list, d]; };
  if (en.kind === 'ask') return { ...x, inputs: swap(x.inputs, 'field') };
  if (en.kind === 'beat') return { ...x, events: swap(x.events, 'on') };
  if (en.kind === 'end') return { ...x, outcomes: swap(x.outcomes, 'variant') };
  if (en.kind === 'region') { const regions = x.component.regions ?? []; return { ...x, component: { ...x.component, regions: regions.length ? regions.map((/** @type {any} */ g, /** @type {number} */ i) => (i === 0 ? d : g)) : [d] } }; }
  return { ...x, component: d };
}

/** The open editor's words that name an input field the circuit has not. @param {any} S @param {any} D */
function strays(S, D) {
  const names = new Set((S.E.circuits[S.cap].given?.fields ?? []).filter(live).map((/** @type {any} */ f) => f.name));
  const words = ['doing', 'done', 'failed', 'say'].map((k) => S.form[k] ?? '').join(' ');
  void D;
  return namesIn(words).filter((n) => !names.has(n));
}

/**
 * An experience editor: the form that composes one part of the UI/UX contract, beside the part of the microfrontend it composes, lit and
 * changing as it is typed. Returns null for an editor that is not the experience's.
 * @param {any} S @param {any} D
 */
export function xpEditorOf(S, D) {
  const ed = S.editor, W = D.surface.xp.editors, X = D.experience, V = D.vocab, c = S.E.circuits[S.cap];
  if (!isXpEditor(ed.id)) return null;
  const head = (/** @type {string} */ word, /** @type {string} */ g) => `<h3>${icon(g)}${esc(word)}</h3>`;
  const body = [];
  const en = entryOf(S, D);
  const stray = strays(S, D);
  const strayNote = stray.length ? `<p class="ed-note warn">${icon('finding')}${esc(fill(W.stray, { names: stray.map((n) => `‹${n}›`).join(', ') }))}</p>` : '';
  const valued = (en.entry?.shows ?? []).filter((/** @type {any} */ sh) => !isPanel(D, sh));
  const valueFields = () => `<div class="xp-show-ed"><span class="xp-ed-h">${esc(W.value.head)}</span>${valued.length ? `<div class="fld"><span>${esc(W.value.which)}</span>${choices(S, 'show-at', [{ value: 'first', word: valued[0].label, glyph: 'pencil' }, { value: 'new', word: fill(W.value.another, { n: valued.length }), glyph: 'plus' }])}</div>` : ''}${input(S, 'show-label', W.value.label, { hint: W.value.labelHint })}${input(S, 'show-value', W.value.pointer, { mono: true, hint: W.value.pointerHint })}<div class="fld"><span>${esc(W.value.as)}</span>${choices(S, 'show-as', X.values.map((/** @type {string} */ v) => ({ value: v, word: D.surface.xp.values[v] ?? v, glyph: V.shows.find((/** @type {any} */ s) => s.id === v)?.glyph })))}</div>${input(S, 'show-unit', W.value.unit, { hint: W.value.unitHint })}</div>`;
  const badValue = () => { const l = String(S.form['show-label'] ?? '').trim(), p = String(S.form['show-value'] ?? '').trim(); return (!!l || !!p) && !(l && /^(\/[A-Za-z0-9_]+)+$/.test(p)); };
  let preview = '', off = false, ok = W.ok;
  switch (ed.id) {
    case 'derive': {
      const x = deriveOf(S.E, D, S.cap);
      body.push(head(W.derive.title, D.kinds.kinds.experience.glyph));
      body.push(`<p class="ed-note">${esc(fill(W.derive.note, { id: x.id, i: x.inputs.length, e: x.events.length, o: x.outcomes.length }))}</p>`);
      preview = previewOf(S, D, S.cap, { mode: 'design', x });
      ok = W.derive.ok;
      break;
    }
    case 'exp-ask': {
      const fld = (c.given?.fields ?? []).find((/** @type {any} */ y) => y.name === en.key);
      body.push(head(fill(W.ask.title, { name: en.key }), D.kinds.kinds.ask.glyph));
      body.push(`<p class="ed-note">${esc(fill(W.ask.note, { name: en.key, type: fld?.type ?? 'string' }))}</p>`);
      body.push(input(S, 'label', W.ask.label, { hint: spoken(en.key) }));
      body.push(`<div class="fld"><span>${esc(W.ask.control)}</span>${choices(S, 'control', Object.entries(X.controls).filter(([, v]) => /** @type {any} */ (v).types.includes(fld?.type ?? 'string')).map(([k, v]) => ({ value: k, word: /** @type {any} */ (v).word, glyph: /** @type {any} */ (v).glyph })))}</div>`);
      body.push(input(S, 'hint', W.ask.hint, { hint: W.ask.hintHint }));
      body.push(input(S, 'help', W.ask.help, { hint: W.ask.helpHint }));
      off = !String(S.form.label ?? '').trim();
      preview = previewOf(S, D, S.cap, { mode: 'design', x: draftedOf(S, D), lit: en.t, only: 'inputs' });
      break;
    }
    case 'exp-event': {
      if (en.request) {
        body.push(head(W.request.title, D.kinds.kinds.event.glyph));
        body.push(`<p class="ed-note">${esc(fill(W.request.note, { event: en.key }))}</p>`);
        body.push(input(S, 'doing', W.request.doing, { hint: W.request.doingHint }));
        const fields = (c.given?.fields ?? []).filter(live);
        if (fields.length) body.push(`<div class="fld"><span>${esc(W.request.echo)}</span><div class="opts">${fields.map((/** @type {any} */ f) => btn(`echo:${f.name}`, { opt: { name: `echo-${f.name}`, value: S.form[`echo-${f.name}`] === 'yes' ? 'no' : 'yes' } }, `${icon(S.form[`echo-${f.name}`] === 'yes' ? 'check' : 'plus')}<span>${esc(f.name)}</span>`, `opt${S.form[`echo-${f.name}`] === 'yes' ? ' on' : ''}`)).join('')}</div></div>`);
      } else {
        const op = (c.operations ?? []).find((/** @type {any} */ o) => o.name === en.key);
        body.push(head(fill(W.event.title, { name: en.key }), D.kinds.kinds.beat.glyph));
        body.push(`<p class="ed-note">${esc(fill(en.entry?.presents === 'folded' ? W.event.foldedNote : W.event.note, { name: en.key, into: en.entry?.into ?? '', kind: op?.kind ?? '' }))}</p>`);
        if (en.entry?.presents !== 'folded') body.push(`<div class="fld"><span>${esc(W.event.beat)}</span><div class="opts xp-beats">${V.beats.map((/** @type {any} */ b) => btn(`opt:beat:${b.id}`, { opt: { name: 'beat', value: b.id } }, `${icon(b.glyph)}<span>${esc(b.label)}</span><span class="pop" role="tooltip"><b>${esc(b.label)}</b><span>${esc(b.acts)}</span></span>`, `opt${S.form.beat === b.id ? ' on' : ''}`)).join('')}</div></div>`);
        body.push(input(S, 'doing', W.event.doing, { hint: W.event.doingHint }));
        body.push(input(S, 'done', W.event.done, { hint: W.event.doneHint }));
        body.push(input(S, 'failed', W.event.failed, { hint: W.event.failedHint }));
        body.push(valueFields());
        off = badValue();
      }
      off = off || !String(S.form.doing ?? '').trim() || stray.length > 0;
      body.push(strayNote);
      preview = previewOf(S, D, S.cap, { mode: 'design', x: draftedOf(S, D), lit: en.t, only: 'events' });
      break;
    }
    case 'exp-end': {
      body.push(head(fill(W.end.title, { id: en.key }), D.kinds.kinds.end.glyph));
      body.push(`<p class="ed-note">${esc(W.end.note)}</p>`);
      body.push(`<div class="fld"><span>${esc(W.end.tone)}</span>${choices(S, 'tone', ['good', 'partial', 'bad'].map((v) => ({ value: v, word: D.surface.xp.tones[v], glyph: V.derive.ends[v] })))}</div>`);
      body.push(input(S, 'say', W.end.say, { hint: W.end.sayHint }));
      body.push(valueFields());
      body.push(`<div class="fld"><span>${esc(W.end.offers)}</span><div class="opts">${Object.entries(X.offers).map(([k, v]) => btn(`offer:${k}`, { opt: { name: `offer-${k}`, value: S.form[`offer-${k}`] === 'yes' ? 'no' : 'yes' } }, `${icon(/** @type {any} */ (v).glyph)}<span>${esc(/** @type {any} */ (v).word)}</span><span class="pop" role="tooltip"><b>${esc(/** @type {any} */ (v).word)}</b><span>${esc(/** @type {any} */ (v).about)}</span></span>`, `opt${S.form[`offer-${k}`] === 'yes' ? ' on' : ''}`)).join('')}</div></div>`);
      body.push(strayNote);
      off = !String(S.form.say ?? '').trim() || !S.form.tone || badValue() || stray.length > 0;
      preview = previewOf(S, D, S.cap, { mode: 'design', x: draftedOf(S, D), lit: en.t, only: 'outcomes' });
      break;
    }
    case 'exp-panel': {
      const P = W.panel;
      const name = en.kind === 'region' ? en.entry?.label ?? W.region.title : en.key;
      body.push(head(fill(en.kind === 'end' ? P.endTitle : en.kind === 'region' ? P.regionTitle : P.title, { name }), 'trend'));
      body.push(`<p class="ed-note">${esc(P.note)}</p>`);
      const has = en.entry?.shows ?? [];
      body.push(`<div class="fld"><span>${esc(P.has)}</span><div class="xp-has">${has.map((/** @type {any} */ sh) => `<span class="xp-has-i">${icon(sh.chart ? V.charts.find((/** @type {any} */ c) => c.id === sh.chart.form)?.glyph ?? sh.glyph : sh.glyph)}<span>${esc(sh.label)}</span></span>`).join('') || `<small>${esc(P.none)}</small>`}</div></div>`);
      const items = galleryOf(S, D, en);
      const meaning = (/** @type {any} */ sh) => (sh.chart ? V.charts.find((/** @type {any} */ c) => c.id === sh.chart.form)?.meaning : V.shows.find((/** @type {any} */ v) => v.id === (sh.as ?? 'words'))?.meaning) ?? '';
      body.push(`<div class="fld"><span>${esc(P.reuse)}</span><div class="opts xp-gallery">${items.map((it) => btn(`pick:${it.key}`, { opt: { name: 'pick', value: it.key } }, `${icon(it.show.chart ? V.charts.find((/** @type {any} */ c) => c.id === it.show.chart.form)?.glyph ?? it.show.glyph : it.show.glyph)}<span>${esc(it.show.label)}</span><span class="pop" role="tooltip"><b>${esc(it.show.label)}</b><span>${esc(meaning(it.show))}</span><em>${esc(fill(P.reuseFrom, { cap: it.from, where: it.where }))}</em></span>`, `opt${S.form.pick === it.key ? ' on' : ''}${it.shown ? ' is-shown' : ''}`, it.shown)).join('')}</div></div>`);
      const sh = pickedOf(S, D);
      if (sh?.chart) body.push(`<div class="fld"><span>${esc(P.form)}</span><div class="opts">${V.charts.filter((/** @type {any} */ c) => fits(c, sh.chart)).map((/** @type {any} */ c) => btn(`opt:form:${c.id}`, { opt: { name: 'form', value: c.id } }, `${icon(c.glyph)}<span>${esc(c.id)}</span><span class="pop" role="tooltip"><b>${esc(c.id)}</b><span>${esc(c.meaning)}</span></span>`, `opt${sh.chart.form === c.id ? ' on' : ''}`)).join('')}</div></div>`);
      if (sh) {
        body.push(input(S, 'label', P.label, { hint: sh.label }));
        if (isPanel(D, sh)) body.push(`<div class="fld"><span>${esc(P.wide)}</span>${choices({ form: { wide: sh.wide ? 'yes' : 'no' } }, 'wide', [{ value: 'yes', word: D.surface.editor.yes }, { value: 'no', word: D.surface.editor.no }])}</div>`);
      }
      off = !sh;
      ok = P.ok;
      preview = sh ? `<div class="xp xp-only xp-design xp-pick"><div class="xp-board"><div class="xp-panels">${isPanel(D, sh) ? `<div class="xp-panel-part is-lit${sh.wide ? ' is-wide' : ''}">${panelOf(D, sh, { state: 'done' })}</div>` : `<div class="xp-panel-part is-lit">${valueBox(D, sh)}</div>`}</div></div></div>` : previewOf(S, D, S.cap, { mode: 'design', x: draftedOf(S, D), lit: en.t, only: en.kind === 'end' ? 'outcomes' : 'board' });
      break;
    }
    case 'exp-region': {
      const R = W.region;
      body.push(head(R.title, 'globe'));
      body.push(`<p class="ed-note">${esc(fill(R.note, { cap: invokers(S).map((/** @type {any} */ o) => o.calls).join(', ') || '—' }))}</p>`);
      body.push(input(S, 'label', R.label, { hint: R.labelHint }));
      const counts = new Map();
      for (const o of invokers(S)) for (const k of gathered(D, o.calls, null)) counts.set(k.capability, (counts.get(k.capability) ?? 0) + 1);
      body.push(`<div class="fld"><span>${esc(R.gathers)}</span><div class="picks xp-gathers">${candidatesOf(S, D).map((k) => { const on = S.form[`g-${k}`] === 'yes', em = D.circuits[k]?.emblem; return btn(`gather:${k}`, { opt: { name: `g-${k}`, value: on ? 'no' : 'yes' } }, `${em ? `<img alt="" src="${esc(fill(D.look.art, em))}">` : icon(D.kinds.kinds.capability.glyph)}<b>${esc(k)}</b><small>${esc(fill(D.surface.xp.panel.calls, { n: counts.get(k) ?? 0 }))}</small>`, `pick${on ? ' on' : ''}`); }).join('')}</div></div>`);
      off = !String(S.form.label ?? '').trim() || !candidatesOf(S, D).some((k) => S.form[`g-${k}`] === 'yes');
      ok = R.ok;
      preview = previewOf(S, D, S.cap, { mode: 'design', x: draftedOf(S, D), lit: en.t, only: 'board' });
      break;
    }
    case 'exp-component': {
      body.push(head(W.component.title, D.kinds.kinds.experience.glyph));
      body.push(`<div class="fld"><span>${esc(W.component.kind)}</span>${choices(S, 'kind', V.components.map((/** @type {any} */ m) => ({ value: m.id, word: m.label, glyph: m.glyph })))}</div>`);
      body.push(input(S, 'title', W.component.titleField, { hint: c.name }));
      body.push(input(S, 'promise', W.component.promise, { area: true, hint: c.words?.promise ?? '' }));
      off = !String(S.form.title ?? '').trim();
      preview = previewOf(S, D, S.cap, { mode: 'design', x: draftedOf(S, D) });
      break;
    }
    default:
  }
  return `<div class="editor xp-editor"><div class="xp-ed-form">${body.join('')}${foot(D, ok, off)}</div><div class="xp-ed-preview">${preview}</div></div>`;
}

/** The edits an experience editor's commit makes: the parts of the UI/UX contract it changes, each its own change. @param {any} S @param {any} D @returns {{ edits: any[], sel: string | null }} */
export function xpCommit(S, D) {
  const ed = S.editor, cap = S.cap, c = S.E.circuits[cap];
  /** @type {any[]} */
  const edits = [];
  if (ed.id === 'derive') return { edits: [{ verb: 'set', cap, kind: 'experience', value: deriveOf(S.E, D, cap) }], sel: 'experience' };
  // An editor on a part whose UI/UX contract is not composed yet composes it first, so its own part lands in a whole contract.
  if (!composed(c.experience)) edits.push({ verb: 'set', cap, kind: 'experience', value: deriveOf(S.E, D, cap) });
  const en = entryOf(S, D), d = draftOf(S, D);
  const sel = ed.id === 'exp-component' ? 'experience' : en.t;
  const had = composed(c.experience) ? en.entry : null;
  if (ed.id === 'exp-region' || (ed.id === 'exp-panel' && en.kind === 'region')) { edits.push({ verb: 'set', cap, kind: 'experience', field: 'component', value: draftedOf(S, D).component }, { verb: 'set', cap, kind: 'experience', field: 'source', value: 'authored' }); return { edits, sel: 'experience' }; }
  if (ed.id === 'exp-component') { edits.push({ verb: 'set', cap, kind: 'experience', field: 'component', value: d }, { verb: 'set', cap, kind: 'experience', field: 'source', value: 'authored' }); return { edits, sel }; }
  const kind = en.kind;
  const derived = !had && edits.length ? (kind === 'ask' ? deriveOf(S.E, D, cap).inputs : kind === 'beat' ? deriveOf(S.E, D, cap).events : deriveOf(S.E, D, cap).outcomes).find((/** @type {any} */ y) => y[kind === 'ask' ? 'field' : kind === 'beat' ? 'on' : 'variant'] === en.key) : null;
  const was = had ?? derived;
  if (!was) edits.push({ verb: 'add', cap, kind, value: d });
  else for (const [k, v] of Object.entries(/** @type {any} */ (d))) if (JSON.stringify(v ?? null) !== JSON.stringify(was[k] ?? null)) edits.push({ verb: 'set', cap, kind, key: en.key, field: k, value: v });
  if (edits.some((e) => e.kind !== 'experience' || e.field)) edits.push({ verb: 'set', cap, kind: 'experience', field: 'source', value: 'authored' });
  return { edits, sel };
}

/** Is this an experience editor? @param {string} id */
export const isXpEditor = (id) => ['exp-ask', 'exp-event', 'exp-end', 'exp-component', 'exp-panel', 'exp-region', 'derive'].includes(id);

export { partOf, cut };
