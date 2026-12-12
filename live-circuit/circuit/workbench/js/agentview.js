// @ts-check
/**
 * The authoring agent, as a person works with it. The person does four things: asks, gives a description, approves the blueprint and runs what
 * was built. The agent does the rest. Asked, it searches the catalogue and shows the closest three, none doing it, and asks for a description.
 * Given one, it takes its own turns: it reads the description (every passage it took something from marked), settles what the description left
 * open, chooses what to reuse, and writes the blueprint (its specification: the feature in Gherkin, its provider bindings, its scenarios and
 * outcomes, its experience), drawn by the workbench's own drawing. Each turn adds a card of its work, which the person can open but needn't.
 * Approving hands the build to the agent, which works the workbench with the workbench's own operations; while it builds, its panel is the
 * shell's dock (panel `agent`, js/page.js drawDock): what it says, the checks its loop answers and its plan, each part ticked as it lands, and
 * at the end, Run it.
 *
 * Adopted with the circuit maintenance design at sfx-website 5172b181. The session it plays is one an estate keeps (D.sessions): the design's
 * estate keeps one, which the scenes replay. The live page keeps none and calls no model from here: its agent view says so, and leads to the
 * person's own conversations in the coding agent (/circuit/agent), whose commands hold them.
 *
 *   import { agentCanvasOf, agentLensOf, agentDockOf, agentDrawingOf, agentStep } from './agentview.js';
 */
import { esc } from '../../sej/js/draw.js';
import { cut } from './draw.js';
import { fill, live } from '../../sej/js/model.js';
import { itemOf, findingsOf, blankOf, apply, stage } from './model.js';
import { btn, gherkinFileOf, icon } from './lens.js';
import { configurationOf } from '../../sej/js/declaration.js';
import { preview } from '../../sej/js/sej.js';
import { codeOf } from '../../agent/js/syntax.js';
import { layoutOf, buildEditsOf } from './blueprint.js';
import { circuitOf, step, laterSync } from './app.js';
import { sejFormOf } from './sejed.js';
import { offerOf } from './mcp.js';
import { previewOf, named } from './experience.js';

/** The stages of a conversation, in order, and the stage each point of it stands on. */
const STAGES = ['ask', 'describe', 'read', 'settle', 'reuse', 'blueprint', 'build'];
/** @type {Record<string, string>} */
const STAGE_AT = { ready: 'ask', searched: 'describe', read: 'read', settled: 'settle', reuse: 'reuse', blueprint: 'blueprint', building: 'build' };
const ORDER = ['ready', 'searched', 'read', 'settled', 'reuse', 'blueprint', 'building'];
/** The agent's turns between the description and the blueprint, each a card of its work. */
const WORK = [['read', 'read'], ['settled', 'settled'], ['reuse', 'reuse'], ['blueprint', 'spec']];

/** The session the view plays: the one named, else the first kept. @param {any} S @param {any} D */
export const sessionOf = (S, D) => D.sessions?.[S.agent?.session ?? ''] ?? Object.values(D.sessions ?? {})[0] ?? null;
/** Where the conversation is. @param {any} S */
const atOf = (S) => S.agent?.at ?? 'ready';
/** Whether the conversation has reached a point. @param {any} S @param {string} at */
const reached = (S, at) => ORDER.indexOf(atOf(S)) >= ORDER.indexOf(at);
/** The specification the agent wrote: its last draft. @param {any} S @param {any} s */
export const approvedOf = (S, s) => s?.drafts[s.drafts.length - 1]?.specification ?? null;
/** A step's operation on the lane: a model or System One step by its role, any other by its name. @param {any} st */
const opOf = (st) => st.role ?? st.name;
/** Every step of a specification, in its scenarios' order. @param {any} spec */
const stepsOf = (spec) => spec.scenarios.flatMap((/** @type {any} */ sc) => sc.event.steps.map((/** @type {any} */ st) => ({ ...st, scenario: sc.id })));

/** The specification's first scenario alone, its continuations dropped: the lane the workbench draws. Later scenarios live in its source. @param {any} spec */
function laneOnly(spec) {
  const root = spec.scenarios[0], names = root.event.steps.map((/** @type {any} */ st) => st.name), ids = root.then.outcomes.map((/** @type {any} */ o) => o.id);
  return { ...spec, scenarios: [{ ...root, then: { ...root.then, outcomes: root.then.outcomes.map((/** @type {any} */ o) => { const { continues, ...x } = o; return x; }) } }], experience: { ...spec.experience, steps: spec.experience.steps.filter((/** @type {any} */ b) => names.includes(b.step)), outcomes: spec.experience.outcomes.filter((/** @type {any} */ o) => ids.includes(o.outcome)) } };
}

/** @type {WeakMap<object, Map<string, any>>} */
const laidCache = new WeakMap();
/**
 * The blueprint laid out on the state's estate, as the workbench would draw it (js/agent.js layoutOf), worked out once for each estate.
 * @param {any} S @param {any} D @returns {{ S: any, findings: string[], spec: any } | null}
 */
export function laidOf(S, D) {
  const s = sessionOf(S, D), spec = approvedOf(S, s);
  if (!spec) return null;
  let m = laidCache.get(S.E);
  if (!m) { m = new Map(); laidCache.set(S.E, m); }
  if (!m.has(s.id)) { const L = layoutOf({ ...S, changes: [], last: {} }, D, laneOnly(spec)); m.set(s.id, { ...L, spec }); }
  return m.get(s.id);
}

/** A blank blueprint, before anything is specified. @param {any} S @param {any} D */
function blankCanvas(S, D) {
  const id = D.surface.agent.untitled;
  return circuitOf({ ...S, E: { ...S.E, circuits: { ...S.E.circuits, [id]: blankOf(id, D) } }, cap: id, sel: null, editor: null, panel: null, last: {} }, D).svg;
}

/** What the canvas shows at each point, so the camera frames it again when it changes. @param {any} S @param {any} D */
export function agentDrawingOf(S, D) {
  const at = atOf(S), s = sessionOf(S, D);
  if (at === 'searched') return `agent:near:${S.agent?.near ?? s?.search.nearest[0]?.capability}`;
  return reached(S, 'read') ? 'agent:blueprint' : `agent:${at}`;
}

/** The canvas: the closest capability's blueprint once searched, the agent's blueprint from its reading on, else a blank one. @param {any} S @param {any} D */
export function agentCanvasOf(S, D) {
  const s = sessionOf(S, D), at = atOf(S);
  if (!s) return blankCanvas(S, D);
  if (at === 'searched') {
    const near = S.agent?.near ?? s.search.nearest[0]?.capability;
    return S.E.circuits[near] ? circuitOf({ ...S, cap: near, sel: null, editor: null, panel: null, last: {} }, D).svg : blankCanvas(S, D);
  }
  if (reached(S, 'read')) {
    const L = laidOf(S, D);
    if (L && !L.findings.length) return circuitOf({ ...L.S, sel: S.sel, editor: null, panel: null, last: {} }, D).svg;
  }
  return blankCanvas(S, D);
}

/** A tile, as the lens draws one. @param {string} t @param {{ word: string, glyph: string, value: string, sub?: string, tone?: string, go?: any, pop?: string, on?: boolean, cls?: string }} v */
function tile(t, v) {
  const inner = `${icon(v.glyph, `tone-${v.tone ?? 'plain'}`)}<span class="tile-l">${esc(v.word)}</span><b class="tile-v">${esc(cut(v.value, 220, 13))}</b>${v.sub ? `<small class="tile-s">${esc(cut(v.sub, 220, 10))}</small>` : ''}<span class="pop" role="tooltip"><b>${esc(v.word)}</b><span>${esc(v.pop ?? v.value)}</span></span>`;
  const cls = `tile tone-${v.tone ?? 'plain'}${v.on ? ' on' : ''}${v.cls ? ` ${v.cls}` : ''}`;
  return v.go ? btn(`tile:${t}`, v.go, inner, cls) : `<div class="${cls}" tabindex="0" data-t="tile:${esc(t)}">${inner}</div>`;
}

/** One message of the conversation. @param {any} D @param {'agent' | 'you'} who @param {string} body the message's markup */
const msg = (D, who, body) => `<div class="ag-msg ag-${who}"><span class="ag-who">${who === 'agent' ? icon('sparkle') : esc(D.surface.agent.youMark)}</span><div class="ag-text">${body}</div></div>`;

/** The description, as the conversation holds it: a card naming it, where it came from and how long it is. @param {any} D @param {any} s */
function pastedCard(D, s) {
  const W = D.surface.agent, title = (s.description.text.match(/^#\s+(.+)$/m)?.[1] ?? '').replace(/^Capability:\s*/, '');
  return btn('agent:open-description', { agent: { doc: true } }, `${icon('file')}<span><b>${esc(title)}</b><small>${esc(fill(W.pasted, { from: s.description.from, n: s.description.text.length.toLocaleString('en-US') }))}</small></span>`, 'ag-card');
}

/** The conversation so far, in order, from the session's own words. @param {any} S @param {any} D @param {any} s */
function threadOf(S, D, s) {
  const out = [msg(D, 'agent', esc(s.says.ready))];
  if (reached(S, 'searched')) out.push(msg(D, 'you', esc(S.agent?.asked ?? s.request)), msg(D, 'agent', esc(s.says.searched)));
  if (reached(S, 'read')) out.push(msg(D, 'you', pastedCard(D, s)), msg(D, 'agent', esc(s.says.read)));
  if (reached(S, 'settled')) out.push(msg(D, 'agent', esc(s.says.settled)));
  if (reached(S, 'reuse')) out.push(msg(D, 'agent', esc(s.says.reuse)));
  if (reached(S, 'blueprint')) out.push(msg(D, 'agent', esc(s.says.blueprint)));
  if (reached(S, 'building')) out.push(msg(D, 'agent', esc(s.says.approved)));
  return out;
}

/** The box the person writes in: the request, then the description (with the paste from where it was written); quiet while the agent works. @param {any} S @param {any} D @param {any} s */
function composerOf(S, D, s) {
  const W = D.surface.agent, at = atOf(S), text = String(S.form?.['agent-say'] ?? '');
  const open = at === 'ready' || at === 'searched';
  const paste = at === 'searched' ? btn('agent:paste', { agent: { paste: true } }, `${icon('file')}<span>${esc(fill(W.paste, { from: s.description.from }))}</span>`, 'chip') : '';
  const hint = at === 'searched' ? W.describeHint : open ? W.say : reached(S, 'blueprint') ? W.approveHint : W.working;
  return `<div class="ag-compose${at === 'searched' ? ' is-long' : ''}"><textarea data-t="input:agent-say" data-form="agent-say" rows="${at === 'searched' ? 7 : 2}" placeholder="${esc(hint)}" spellcheck="false"${open ? '' : ' disabled'}>${esc(text)}</textarea><div class="ag-compose-foot">${paste}<small>${esc(W.simulated)}</small>${btn('agent:send', { agent: { send: true } }, `${icon('arrow-right')}<span>${esc(W.send)}</span>`, 'act primary', !open || !text.trim())}</div></div>`;
}

/** The rail of stages, the reached ones ticked. @param {any} S @param {any} D */
function railOf(S, D) {
  const W = D.surface.agent, here = STAGE_AT[atOf(S)] ?? 'ask', i = STAGES.indexOf(here);
  return `<nav class="ag-rail">${STAGES.map((st, k) => { const w = W.stages[st]; const state = k < i ? 'done' : k === i ? 'here' : 'later'; return `<span class="ag-stage is-${state}">${icon(k < i ? 'check' : w.glyph)}<span>${esc(w.word)}</span></span>`; }).join(`<span class="ag-rail-line"></span>`)}</nav>`;
}

/** The description, each passage the agent took something from marked, the open one lit. @param {any} S @param {any} D @param {any} s */
function markedOf(S, D, s) {
  const W = D.surface.agent, on = S.agent?.take ?? null;
  const inline = (/** @type {string} */ t) => esc(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
  const lines = s.description.text.split('\n').map((/** @type {string} */ line) => {
    const hits = s.reading.takes.map((/** @type {any} */ t) => ({ t, at: line.indexOf(t.quote) })).filter((/** @type {any} */ h) => h.at >= 0).sort((/** @type {any} */ a, /** @type {any} */ b) => a.at - b.at);
    let out = '', from = 0;
    for (const h of hits) {
      if (h.at < from) continue;
      out += inline(line.slice(from, h.at));
      out += btn(`mark:${h.t.id}`, { agent: { take: on === h.t.id ? null : h.t.id, sel: on === h.t.id ? null : h.t.part } }, `${inline(h.t.quote)}<span class="pop" role="tooltip"><b>${esc(W.kinds[h.t.kind].word)}</b><span>${esc(h.t.becomes)}</span></span>`, `ag-mark k-${h.t.kind}${on === h.t.id ? ' on' : ''}`);
      from = h.at + h.t.quote.length;
    }
    out += inline(line.slice(from));
    const head = line.match(/^(#+)\s+(.*)$/);
    if (head) return `<p class="ag-h${head[1].length}">${inline(head[2])}</p>`;
    return line.trim() ? `<p${/^\s*([-*]|\d+\.)\s/.test(line) ? ` class="ag-li${/^\s{2,}/.test(line) ? ' ag-li2' : ''}"` : ''}>${out.replace(/^\s*([-*]|\d+\.)\s/, '')}</p>` : '';
  });
  return `<div class="ag-doc">${lines.join('')}</div>`;
}

/** What the agent took, grouped by kind. @param {any} S @param {any} D @param {any} s */
function takesOf(S, D, s) {
  const W = D.surface.agent, on = S.agent?.take ?? null;
  return `<div class="ag-takes">${Object.entries(W.kinds).map(([kind, w]) => {
    const ts = s.reading.takes.filter((/** @type {any} */ t) => t.kind === kind);
    if (!ts.length) return '';
    return `<div class="ag-group"><span class="ag-group-h">${icon(/** @type {any} */ (w).glyph)}${esc(/** @type {any} */ (w).word)}</span><div class="ag-chips">${ts.map((/** @type {any} */ t) => btn(`take:${t.id}`, { agent: { take: on === t.id ? null : t.id, sel: on === t.id ? null : t.part } }, `<span>${esc(t.id)}</span><span class="pop" role="tooltip"><b>${esc(t.quote.replace(/\*\*|`/g, ''))}</b><span>${esc(t.becomes)}</span></span>`, `chip k-${kind}${on === t.id ? ' on' : ''}`)).join('')}</div></div>`;
  }).join('')}</div>`;
}

/** What the description left open, each with the agent's answer and why; the person can pick another. @param {any} S @param {any} D @param {any} s */
function settledOf(S, D, s) {
  const W = D.surface.agent;
  return `<div class="ag-settled">${s.reading.questions.map((/** @type {any} */ q) => {
    const chosen = S.agent?.q?.[q.id] ?? q.chosen;
    return `<div class="ag-q" data-t="q:${esc(q.id)}" tabindex="0"><p>${icon('question')}<span>${esc(q.asks)}</span></p><div class="opts">${q.options.map((/** @type {any} */ o) => btn(`q:${q.id}:${o.id}`, { agent: { q: { [q.id]: o.id } } }, `${chosen === o.id ? icon('check') : ''}<span>${esc(o.word)}</span>`, `opt${chosen === o.id ? ' on' : ''}`)).join('')}</div><small>${esc(chosen === q.chosen ? q.because : W.changedAnswer)}</small></div>`;
  }).join('')}</div>`;
}


/**
 * A step's request as the build writes it in SEJ (what it passes, each from the input), in colour, and what it comes to on the example the
 * session kept: the given and each step's kept answer.
 * @param {any} S @param {any} D @param {any} s @param {any} st
 */
function requestSejOf(S, D, s, st) {
  const W = D.surface.agent.request, spec = approvedOf(S, s);
  const compose = { target: st.provider, fields: Object.fromEntries((st.passes ?? []).map((/** @type {any} */ p) => [p.to, { input: p.from }])) };
  const expression = configurationOf(S.E, D, spec.capability.id, { name: st.name, compose }).expression;
  const run = s.runs[0], r = preview(expression, { input: { ...run.given, ...run.answers } }, {});
  return `<div class="ag-sej" data-t="ag-sej:${esc(st.name)}"><div class="fld"><span>${esc(fill(W.written, { step: st.name }))}</span>${codeOf(D.languages, expression)}</div><div class="fld"><span>${esc(fill(W.previewed, { given: JSON.stringify(run.given) }))}</span><div data-t="ag-sej-result:${esc(st.name)}">${r.refused !== undefined ? esc(r.refused) : codeOf(D.languages, r.value)}</div></div></div>`;
}

/** How each step is done: a capability from the catalogue (the others that could, in its popup), an expression, or a model. @param {any} S @param {any} D @param {any} s */
function reuseOf(S, D, s) {
  const W = D.surface.agent, steps = stepsOf(approvedOf(S, s));
  return `<div class="ag-binds">${s.binding.map((/** @type {any} */ b) => {
    const st = steps.find((/** @type {any} */ x) => x.name === b.step), k = D.kinds.steps.find((/** @type {any} */ x) => x.id === st?.kind);
    const how = !b.provider ? { word: W.worked, glyph: 'derive', tone: 'blue' } : st?.kind === 'invocation' || st?.kind === 'for-each' ? { word: W.reused, glyph: D.kinds.kinds.capability.glyph, tone: 'green' } : { word: W.modelled, glyph: 'sparkle', tone: 'violet' };
    const others = (b.others ?? []).map((/** @type {any} */ o) => `${o.capability}: ${o.why}`).join('\n');
    const part = st?.scenario === approvedOf(S, s).scenarios[0].id ? `operation:${opOf(st ?? { name: b.step })}` : null;
    const on = !!part && S.sel === part;
    const sej = on && st?.passes?.length ? requestSejOf(S, D, s, st) : '';
    return `${btn(`bind:${b.step}`, { agent: { sel: on ? null : part } }, `<span class="ag-bind-step">${icon(k?.glyph ?? (st?.kind === 'for-each' ? 'rows' : 'stages'))}<b>${esc(b.step)}</b><small>${esc(k?.word ?? W.forEachWord)}</small></span><span class="ag-bind-arrow">${icon('arrow-right')}</span><span class="ag-bind-to tone-${how.tone}">${icon(how.glyph)}<b>${esc(b.provider ?? how.word)}</b><small>${esc(b.provider ? how.word : W.noProvider)}</small></span><span class="ag-bind-why">${esc(b.why)}</span>${others ? `<span class="ag-bind-others">${icon('cluster')}<span>${esc(fill(W.others, { n: b.others.length }))}</span></span>` : ''}<span class="pop" role="tooltip"><b>${esc(b.step)}</b><span>${esc(b.why)}${others ? `\n\n${W.othersHead}\n${others}` : ''}</span></span>`, `ag-bind${on ? ' on' : ''}`)}${sej}`;
  }).join('')}</div>`;
}

/** The feature the agent writes first, in Gherkin: the capability's canonical spec (data/features), in colour beside its outline. @param {any} D @param {any} spec */
const featureOf = (D, spec) => `<div class="ag-feature">${gherkinFileOf(D, D.features?.[spec.capability.id] ?? '')}</div>`;

/** Each step's provider binding: what it calls, through which kind, with what its request is composed from. @param {any} D @param {any} spec */
function bindingsOf(S, D, s, spec) {
  const W = D.surface.agent;
  return `<table class="ag-bindings"><thead><tr><th>${esc(W.cols.step)}</th><th>${esc(W.cols.kind)}</th><th>${esc(W.cols.provider)}</th><th>${esc(W.cols.request)}</th></tr></thead><tbody>${stepsOf(spec).map((/** @type {any} */ st) => {
    const k = D.kinds.steps.find((/** @type {any} */ x) => x.id === st.kind);
    const req = st.kind === 'for-each' ? fill(W.forEachReq, { over: st.over, bound: st.bound }) : st.passes ? st.passes.map((/** @type {any} */ p) => `${p.to} ← ${p.from ?? JSON.stringify(p.value)}`).join(', ') : st.uses ? fill(W.uses, { list: st.uses.join(', ') }) : '—';
    return `<tr><td><code>${esc(opOf(st))}</code>${st.scenario !== spec.scenarios[0].id ? `<small>${esc(st.scenario)}</small>` : ''}</td><td>${esc(k?.word ?? W.forEachWord)}</td><td>${st.provider ? `<code>${esc(st.provider)}</code>` : esc(W.noProvider)}</td><td>${esc(req)}</td></tr>`;
  }).join('')}</tbody></table>${stepsOf(spec).filter((/** @type {any} */ st) => st.passes?.length).map((/** @type {any} */ st) => requestSejOf(S, D, s, st)).join('')}`;
}

/** Where a part came from: the passages of the description it was taken from, else that the agent added it. @param {any} D @param {any} s @param {string | null} part */
function traceOf(D, s, part) {
  const W = D.surface.agent;
  if (!part) return `<p class="ag-trace is-none">${icon('info')}<span>${esc(W.traceHint)}</span></p>`;
  const ts = s.reading.takes.filter((/** @type {any} */ t) => t.part === part);
  return `<div class="ag-trace">${icon(ts.length ? 'file' : 'sparkle')}<div><b>${esc(part)}</b>${ts.length ? ts.map((/** @type {any} */ t) => `<q>${esc(t.quote.replace(/\*\*|`/g, ''))}</q>`).join('') : `<span>${esc(W.added)}</span>`}</div></div>`;
}

/** The blueprint: what it holds as tiles, what the agent settled, the feature, the provider bindings, where a part came from, and approving. @param {any} S @param {any} D @param {any} s */
function blueprintOf(S, D, s) {
  const W = D.surface.agent, T = W.tiles, spec = approvedOf(S, s), root = spec.scenarios[0], open = S.agent?.look ?? null;
  const steps = stepsOf(spec), outs = spec.scenarios.flatMap((/** @type {any} */ sc) => sc.then.outcomes), later = spec.scenarios.slice(1);
  const calls = root.event.steps.filter((/** @type {any} */ st) => st.provider).length;
  const tiles = [
    tile('spec:given', { word: T.given, glyph: D.kinds.kinds.field.glyph, value: root.given.fields.map((/** @type {any} */ f) => f.name).join(', '), sub: fill(T.fields, { n: root.given.fields.length, r: root.given.fields.filter((/** @type {any} */ f) => f.required).length }), pop: root.given.fields.map((/** @type {any} */ f) => `${f.name} · ${f.type}${f.required ? ` · ${W.required}` : ''}\n${f.description}`).join('\n\n'), go: { agent: { sel: 'given' } }, on: S.sel === 'given' }),
    tile('spec:event', { word: T.event, glyph: 'stages', value: fill(T.steps, { n: steps.length }), sub: root.event.steps.map((/** @type {any} */ st) => st.name).join(' → '), pop: steps.map((/** @type {any} */ st) => `${st.name} · ${D.kinds.steps.find((/** @type {any} */ k) => k.id === st.kind)?.word ?? W.forEachWord}${st.provider ? ` · ${st.provider}` : ''}\n${st.does}`).join('\n\n'), go: { agent: { sel: 'event' } }, on: S.sel === 'event' }),
    tile('spec:then', { word: T.then, glyph: 'check-circle', value: fill(T.outcomes, { n: outs.length }), sub: outs.map((/** @type {any} */ o) => o.id).join(', '), pop: outs.map((/** @type {any} */ o) => `${o.id} · ${o.classification}${o.continues ? ` → ${o.continues}` : ''}\n${o.when}`).join('\n\n'), go: { agent: { sel: 'then' } }, on: S.sel === 'then' }),
    tile('spec:experience', { word: T.experience, glyph: 'eye', value: fill(T.beats, { n: spec.experience.steps.length, e: spec.experience.outcomes.length }), sub: W.previewIt, pop: spec.experience.outcomes.map((/** @type {any} */ o) => `${o.outcome}: ${named(o.say)}`).join('\n'), go: { agent: { look: open === 'experience' ? null : 'experience' } }, on: open === 'experience' }),
    ...(later.length ? [tile('spec:source', { word: T.source, glyph: 'layers', value: later.map((/** @type {any} */ x) => x.id).join(', '), sub: later.flatMap((/** @type {any} */ x) => x.event.steps).map((/** @type {any} */ st) => st.kind === 'for-each' ? fill(T.forEach, { over: st.over, bound: st.bound }) : st.name).join(', '), pop: later.map((/** @type {any} */ x) => `${x.id}: ${x.event.steps.map((/** @type {any} */ st) => st.does).join(' ')}\n${fill(T.from, { list: spec.scenarios.flatMap((/** @type {any} */ sc) => sc.then.outcomes.filter((/** @type {any} */ o) => o.continues === x.id).map((/** @type {any} */ o) => o.id)).join(', ') })}`).join('\n\n'), tone: 'blue' })] : []),
    tile('spec:cost', { word: T.cost, glyph: 'gauge', value: fill(T.calls, { n: calls }), sub: fill(T.reused, { n: spec.providers.filter((/** @type {any} */ p) => p.use === 'existing').length }), pop: spec.providers.map((/** @type {any} */ p) => `${p.id} · ${p.use === 'existing' ? T.existing : T.newOne}\n${p.for}`).join('\n\n') }),
  ];
  // The rest of the blueprint is there to open, never in the way: the feature, the provider bindings, what was settled, the experience.
  const looks = ['feature', 'bindings', 'settled', 'experience'].map((k) => btn(`look:${k}`, { agent: { look: open === k ? null : k } }, `${icon(W.looks[k].glyph)}<span>${esc(W.looks[k].word)}</span>`, `chip${open === k ? ' on' : ''}`)).join('');
  const L = laidOf(S, D);
  const body = open === 'feature' ? featureOf(D, spec) : open === 'bindings' ? bindingsOf(S, D, s, spec) : open === 'settled' ? settledOf(S, D, s) : open === 'experience' && L ? `<div class="ag-xp">${previewOf(L.S, D, spec.capability.id, { mode: 'design' })}</div>` : '';
  const acts = `<div class="acts">${btn('agent:approve', { agent: { approve: true } }, `${icon('check')}<span>${esc(W.approve)}</span>`, 'act primary', !!L?.findings.length || reached(S, 'building'))}<p class="ed-note">${esc(W.approveNote)}</p></div>`;
  return `<div class="ag-looks">${looks}</div>${body}<div class="tiles">${tiles.join('')}</div>${traceOf(D, s, S.sel)}${acts}`;
}

/** One card of the agent's work: its header always, its body when open. @param {any} S @param {any} D @param {string} id @param {string} summary @param {string} body @param {boolean} open */
function workCard(S, D, id, summary, body, open) {
  const w = D.surface.agent.work[id];
  return `<section class="ag-work-card${open ? ' is-open' : ''}">${btn(`work:${id}`, { agent: { open: open ? 'none' : id } }, `${icon(w.glyph)}<span><b>${esc(w.word)}</b><small>${esc(summary)}</small></span>${icon(open ? 'chev-down' : 'chev-right')}`, 'ag-work-h')}${open ? `<div class="ag-work-b">${body}</div>` : ''}</section>`;
}

/** The screen of the point the conversation is at. @param {any} S @param {any} D @param {any} s */
function workOf(S, D, s) {
  const W = D.surface.agent, at = atOf(S);
  if (S.agent?.doc) return `<div class="ag-work-h0">${btn('agent:close-description', { agent: { doc: false } }, `${icon('undo')}<span>${esc(W.back)}</span>`, 'act ghost')}</div><pre class="agent-desc">${esc(s.description.text)}</pre>`;
  if (at === 'ready') return `<div class="tiles">${STAGES.map((st) => tile(`how:${st}`, { word: W.stages[st].word, glyph: W.stages[st].glyph, value: W.how[st] })).join('')}</div>`;
  if (at === 'searched') {
    const near = S.agent?.near ?? s.search.nearest[0]?.capability;
    const words = `<p class="ag-searched">${icon('search')}<span>${esc(fill(W.searchedFor, { n: s.search.looked }))}</span>${s.search.words.map((/** @type {string} */ w) => `<span class="chip">${esc(w)}</span>`).join('')}</p>`;
    const tiles = s.search.nearest.map((/** @type {any} */ n) => tile(`near:${n.capability}`, { word: fill(W.match, { n: n.match }), glyph: D.kinds.kinds.capability.glyph, value: n.capability, sub: n.lacks, pop: `${W.gives}: ${n.gives}\n${W.lacks}: ${n.lacks}`, tone: 'warn', go: { agent: { near: n.capability } }, on: near === n.capability, cls: 'ag-near' }));
    return `${words}<div class="tiles">${tiles.join('')}</div><div class="ag-how">${icon('file')}<div><b>${esc(W.describeTitle)}</b><p>${esc(W.describeWhat)}</p></div></div>`;
  }
  // From the description on, the agent's work: a card for each turn it has taken, the newest open unless the person opened another.
  const spec = approvedOf(S, s), n = (/** @type {string} */ k) => s.reading.takes.filter((/** @type {any} */ t) => t.kind === k).length;
  const taken = Object.keys(W.kinds).filter((k) => n(k)).map((k) => `${n(k)} ${W.kinds[k].word.toLowerCase()}`).join(', ');
  const kinds = stepsOf(spec).map((/** @type {any} */ st) => (st.kind === 'transform' ? 'worked' : ['model', 'system-one'].includes(st.kind) ? 'modelled' : 'reused'));
  const summary = {
    read: fill(W.work.read.sum, { n: s.reading.takes.length, kinds: taken }),
    settled: fill(W.work.settled.sum, { n: s.reading.questions.length, left: s.reading.questions.filter((/** @type {any} */ q) => q.about && (S.agent?.q?.[q.id] ?? q.chosen) !== 'keep').map((/** @type {any} */ q) => q.about.split(':').pop()).join(', ') || '—' }),
    reuse: fill(W.work.reuse.sum, { reused: kinds.filter((/** @type {string} */ k) => k === 'reused').length, worked: kinds.filter((/** @type {string} */ k) => k === 'worked').length, modelled: kinds.filter((/** @type {string} */ k) => k === 'modelled').length }),
    spec: fill(W.work.spec.sum, { sc: spec.scenarios.length, steps: stepsOf(spec).length, outs: spec.scenarios.flatMap((/** @type {any} */ sc) => sc.then.outcomes).length, gk: spec.feature.scenarios.length }),
  };
  const done = WORK.filter(([point]) => reached(S, point)).map(([, id]) => id);
  const newest = done[done.length - 1];
  const openId = S.agent?.open === 'none' ? null : S.agent?.open ?? newest;
  /** @type {Record<string, () => string>} */
  const bodies = { read: () => `<div class="ag-read">${markedOf(S, D, s)}${takesOf(S, D, s)}</div>`, settled: () => settledOf(S, D, s), reuse: () => reuseOf(S, D, s), spec: () => blueprintOf(S, D, s) };
  const working = WORK.find(([point]) => !reached(S, point));
  const next = working && !reached(S, 'building') ? `<p class="ag-working">${icon('sparkle')}<span>${esc(W.work[working[1]].doing)}</span></p>` : '';
  return `${done.map((id) => workCard(S, D, id, summary[/** @type {keyof typeof summary} */ (id)], openId === id ? bodies[id]() : '', openId === id)).join('')}${next}`;
}

/** The lens beneath: the conversation beside the screen of the point it is at. @param {any} S @param {any} D */
export function agentLensOf(S, D) {
  const W = D.surface.agent, s = sessionOf(S, D);
  // The live page keeps no session: the person's conversations are the coding agent's, which its commands keep (/circuit/agent).
  if (!s) return `<section class="lens" data-t="agent-none"><header class="lens-head tone-blue"><span class="medal">${icon('sparkle')}</span><div class="lens-title"><h2>${esc(W.view)}</h2><p>${esc(W.none)}</p></div><div class="chips"><a class="act" data-t="agent:conversations" href="/circuit/agent">${icon('sparkle')}<span>${esc(W.conversations)}</span></a></div></header></section>`;
  const title = reached(S, 'searched') ? S.agent?.asked ?? s.request : W.view;
  const head = `<header class="lens-head tone-violet"><span class="medal">${icon('sparkle')}</span><div class="lens-title"><h2>${esc(title)}</h2><p>${esc(W.stages[STAGE_AT[atOf(S)] ?? 'ask'].doing)}</p></div>${railOf(S, D)}</header>`;
  return `<section class="lens ag">${head}<div class="ag-body"><div class="ag-talk"><div class="ag-thread">${threadOf(S, D, s).reverse().join('')}</div>${composerOf(S, D, s)}</div><div class="ag-work">${workOf(S, D, s)}</div></div></section>`;
}

// ------------------------------------------------------------------ the agent at work, beside the workbench

/** @type {WeakMap<object, { where: string, edits: any[] }[]>} */
const groupsCache = new WeakMap();
/** The blueprint's layout, by the part each group of edits lays out, worked out once from the estate the person approved it on. @param {any} S @param {any} D @param {any} s */
function groupsOf(S, D, s) {
  const base = S.agent?.base ?? S.E;
  if (!groupsCache.has(base)) groupsCache.set(base, layoutOf({ ...S, E: base, changes: [], last: {} }, D, laneOnly(approvedOf(S, s))).groups);
  return /** @type {{ where: string, edits: any[] }[]} */ (groupsCache.get(base));
}
/** The task a group of the layout belongs to. @param {string} where */
const taskOfGroup = (where) => (where === 'the capability' ? 'capability' : where.startsWith('field ') ? 'fields' : where.startsWith('step ') ? 'operations' : where.startsWith('outcome ') ? 'outcomes' : where === 'what the result carries' ? 'carries' : where === 'its words' ? 'words' : where === 'the experience' ? 'experience' : 'other');

/** The requests the person has made and the agent has done, in order. @param {any} S @param {any} s */
const doneRequests = (S, s) => (s.requests ?? []).filter((/** @type {any} */ r) => (S.agent?.applied ?? []).includes(r.id));

/**
 * The agent's tasks for the blueprint the person approved, in order, as a coding harness lists its todos: each with how far it has got and
 * what it says it is doing or has done. Laying out the capability, its input fields, its operations and their provider bindings, writing the SEJ
 * of each step it works out (each try checked on the example), its outcomes, what its result carries, its words, its input and outcome
 * experience, a run on the description's example, the person's approval of the experience, the source of its later scenario, its offer to
 * models and its authoring through the catalogue. Worked out from the state; a task is done only once the one before it is.
 * @param {any} S @param {any} D @param {any} s @returns {{ id: string, glyph: string, done: boolean, k: number, n: number, text: string }[]}
 */
export function tasksOf(S, D, s) {
  const W = D.surface.agent.tasks, A = S.agent ?? {}, spec = approvedOf(S, s), cap = spec.capability.id, c = S.E.circuits[cap], root = spec.scenarios[0], B = s.build;
  const has = (/** @type {string} */ kind, /** @type {string} */ key) => !!c && live(itemOf(S.E, cap, kind, key, D));
  const count = (/** @type {string[]} */ keys, /** @type {(k: string) => boolean} */ ok) => ({ k: keys.filter(ok).length, n: keys.length, list: keys.join(', ') });
  const fields = root.given.fields.map((/** @type {any} */ f) => f.name), ops = root.event.steps.map(opOf);
  const bound = root.event.steps.filter((/** @type {any} */ st) => st.provider);
  const tries = B.expressions.flatMap((/** @type {any} */ e) => e.tries.map((/** @type {any} */ _, /** @type {number} */ i) => `${e.step}:${i}`));
  const outs = root.then.outcomes.map((/** @type {any} */ o) => o.id), carries = root.then.carries.map((/** @type {any} */ m) => m.name);
  const members = new Set((c?.then?.members ?? []).filter(live).map((/** @type {any} */ m) => m.name));
  const x = c?.experience && live(c.experience) && c.experience.source === 'authored' ? c.experience : null;
  const ex = Object.entries(B.example).map(([k, v]) => `${k} ${v}`).join(', ');
  /** @type {[string, string, { k: number, n: number, list: string }, Record<string, unknown>][]} */
  const steps = [
    ['capability', 'route', count([cap], () => !!c), { id: cap }],
    ['fields', D.kinds.kinds.field.glyph, count(fields, (f) => has('field', f)), {}],
    ['operations', 'stages', count(ops, (o) => has('operation', o)), {}],
    ['bindings', 'connect', count(bound.map((/** @type {any} */ st) => st.provider), (p) => bound.some((/** @type {any} */ st) => st.provider === p && has('operation', opOf(st)))), {}],
    ['expressions', 'derive', count(tries, (t) => { const [step, i] = t.split(':'); return (A.tries?.[step] ?? 0) > Number(i); }), { steps: B.expressions.map((/** @type {any} */ e) => e.step).join(', ') }],
    ['outcomes', 'check-circle', count(outs, (o) => has('variant', o)), {}],
    ['carries', D.kinds.kinds.then.glyph, count(carries, (m) => members.has(m)), {}],
    ['words', 'pencil', count(['words'], () => !!c && !!c.words?.promise && !!c.identity?.domain && (c.inquiries ?? []).length > 0), {}],
    ['experience', 'card', count(['experience'], () => !!x), { inputs: x ? (x.inputs ?? []).length : fields.length, views: x ? (x.outcomes ?? []).filter((/** @type {any} */ e) => (e.shows ?? []).length).length : 0 }],
    ['tried', 'play', count(['run'], () => !!S.last?.[cap]), { example: ex, outcome: S.last?.[cap]?.outcome?.id ?? '' }],
    ['approval', 'eye', count(['xp'], () => !!A.xpApproved), {}],
    ['source', 'layers', count(B.source.map((/** @type {any} */ m, /** @type {number} */ i) => `${m.member}:${i}`), (m) => (A.source ?? 0) > Number(m.split(':')[1])), { id: spec.scenarios.slice(1).map((/** @type {any} */ sc) => sc.id).join(', ') }],
    ['offered', D.kinds.kinds.entry.glyph, count(['offer'], () => !!c && c.mcp === true && A.offered != null), { at: A.offered != null ? A.offered + 1 : '' }],
    ['authored', 'proposal', count(['authored'], () => !!c && !!S.receipt && !S.changes.some((/** @type {any} */ ch) => ch.cap === cap)), {}],
  ];
  let before = true;
  return steps.map(([id, glyph, k, v]) => {
    const done = before && k.k === k.n;
    const now = before && !done;
    before = done;
    return { id, glyph, done, k: k.k, n: k.n, text: fill(done ? W[id].done : now ? W[id].doing : W[id].todo, { ...v, n: k.n, k: k.k, list: k.list }) };
  });
}

/** A call the agent made, as its panel lists it: an edit of the engine's, or one of its own (a run, a check, the catalogue). @param {any} D @param {any} e */
function callOf(D, e) {
  const C = D.surface.agent.calls;
  const what = e.key ?? e.value?.name ?? e.value?.id ?? (e.kind === 'experience' || e.verb === 'create' ? e.cap : '');
  return fill(C.edit, { verb: C.verbs[e.verb] ?? e.verb, kind: D.kinds.kinds[e.kind ?? 'capability']?.label?.toLowerCase() ?? e.kind, what, field: e.field ? `${e.field.split('.').pop()}` : '' }).replace(/\s+/g, ' ').trim();
}

/** The agent's panel beside the workbench while it builds: what it says, its tasks, what it is working on now and the calls it made, its checks, the chat. @param {any} S @param {any} D */
export function agentDockOf(S, D) {
  if (!S.agent?.building || S.view === 'agent') return '';
  const W = D.surface.agent, s = sessionOf(S, D);
  if (!s) return '';
  const A = S.agent, spec = approvedOf(S, s), cap = spec.capability.id, rows = tasksOf(S, D, s), done = rows.filter((r) => r.done).length, built = done === rows.length;
  const now = rows.find((r) => !r.done);
  const found = S.E.circuits[cap] ? findingsOf(S.E, cap, D) : [];
  const tasks = `<ol class="ag-tasks">${rows.map((r) => `<li class="${r.done ? 'is-done' : r === now ? 'is-now' : 'is-later'}">${icon(r.done ? 'check' : r === now ? r.glyph : 'dots')}<span>${esc(r.text)}</span>${r.n > 1 && !r.done && r === now ? `<small>${r.k}/${r.n}</small>` : ''}</li>`).join('')}</ol>`;
  const working = (A.calls ?? []).length || A.finds ? `<div class="ag-working-box">${A.finds ? `<p class="ag-finds">${icon('finding')}<span>${esc(A.finds)}</span></p>` : ''}<ul class="ag-calls">${(A.calls ?? []).slice(-D.look.agent.calls).map((/** @type {string} */ k) => `<li><code>${esc(k)}</code></li>`).join('')}</ul></div>` : '';
  // What it says: approved; the experience to approve; each request and its answer; approved; built, with Run it.
  const talk = [msg(D, 'agent', esc(s.says.approved))];
  if (rows.find((r) => r.id === 'tried')?.done) {
    const waiting = now?.id === 'approval';
    talk.push(msg(D, 'agent', `${esc(s.says.xpReady)}${waiting ? `<span class="opts">${btn('agent:approve-xp', { agent: { xpApproved: true } }, `${icon('check')}<span>${esc(W.approveXp)}</span>`, 'act primary')}${btn('agent:configure', { open: cap, sel: 'experience' }, `${icon('pencil')}<span>${esc(W.configure)}</span>`, 'act ghost')}</span>` : ''}`));
    for (const q of doneRequests(S, s)) talk.push(msg(D, 'you', esc(q.asks)), msg(D, 'agent', esc(q.says)));
    const pending = (s.requests ?? []).find((/** @type {any} */ r) => r.id === A.pending);
    if (pending) talk.push(msg(D, 'you', esc(A.pendingText ?? pending.asks)), msg(D, 'agent', `<span class="ag-thinking">${icon('sparkle')}${esc(W.thinking)}</span>`));
    if (A.xpApproved) talk.push(msg(D, 'you', esc(W.approveXp)), msg(D, 'agent', esc(s.says.xpApproved)));
  }
  if (built) talk.push(msg(D, 'agent', `${esc(s.says.built)}<span class="opts">${btn('agent:run-it', { agent: { runIt: true } }, `${icon('play')}<span>${esc(W.runIt)}</span>`, 'act primary')}</span>`));
  const checks = found.length
    ? `<ul class="ag-checks">${found.slice(0, D.look.agent.checks).map((f) => `<li class="sev-${esc(f.severity)}">${icon(f.severity === 'danger' ? 'alert' : 'finding')}<span>${esc(f.rule.title)}</span><small>${esc(f.key ?? '')}</small></li>`).join('')}${found.length > D.look.agent.checks ? `<li class="more">${esc(fill(W.moreChecks, { n: found.length - D.look.agent.checks }))}</li>` : ''}</ul>`
    : `<p class="ag-clean">${icon('check-circle')}<span>${esc(S.E.circuits[cap] ? W.clean : W.nothingYet)}</span></p>`;
  const text = String(S.form?.['agent-say'] ?? '');
  const chat = `<div class="ag-compose"><textarea data-t="input:agent-say" data-form="agent-say" rows="2" placeholder="${esc(W.chat)}" spellcheck="false">${esc(text)}</textarea><div class="ag-compose-foot"><small>${esc(W.chatHint)}</small>${btn('agent:send', { agent: { send: true } }, `${icon('arrow-right')}<span>${esc(W.send)}</span>`, 'act primary', !text.trim())}</div></div>`;
  return `<aside class="ag-dock" aria-label="${esc(W.view)}"><header>${icon('sparkle')}<div><b>${esc(fill(built ? W.built : W.building, { id: cap }))}</b><small>${esc(fill(W.progress, { done, n: rows.length, calls: A.made ?? 0, changes: S.changes.filter((/** @type {any} */ ch) => ch.cap === cap).length }))}</small></div></header><div class="ag-bar"><span style="width:${Math.round((100 * done) / rows.length)}%"></span></div><div class="ag-thread">${talk.reverse().join('')}</div><h4>${icon('stages')}${esc(W.tasksHead)}</h4>${tasks}${working ? `<h4>${icon('sparkle')}${esc(W.workingHead)}</h4>${working}` : ''}<h4>${icon('finding')}${esc(found.length ? fill(W.toFix, { n: found.length }) : W.checks)}</h4>${checks}${chat}</aside>`;
}

// ------------------------------------------------------------------ commands and runs

/**
 * What a request the person made in the chat changes, made with the engine's own edits: the component the agent made, added to the
 * experience's components and placed on the views it names in place of the value it draws, and what the result must carry for it.
 * @param {any} S @param {any} D @param {string} cap @param {any} r
 */
function requestEditsOf(S, D, cap, r) {
  const c = S.E.circuits[cap], x = c?.experience;
  /** @type {any[]} */
  const edits = [];
  if (x && r.component) {
    const show = { label: r.component.title, value: r.replaces ?? '', as: 'component', component: r.component.id, glyph: r.component.glyph };
    const outcomes = (x.outcomes ?? []).map((/** @type {any} */ e) => ((r.places ?? []).includes(e.variant) ? { ...e, shows: [show, ...(e.shows ?? []).filter((/** @type {any} */ sh) => sh.value !== r.replaces)] } : e));
    edits.push({ verb: 'set', cap, kind: 'experience', value: { ...x, components: [...(x.components ?? []).filter((/** @type {any} */ k) => k.id !== r.component.id), r.component], outcomes } });
  }
  const members = (c?.then?.members ?? []).filter(live);
  const more = (r.carries ?? []).filter((/** @type {any} */ m) => !members.some((/** @type {any} */ y) => y.name === m.name));
  if (more.length) edits.push({ verb: 'set', cap, kind: 'then', field: 'members', value: [...members.map((/** @type {any} */ m) => ({ name: m.name, from: m.from, ...(m.path ? { path: m.path } : {}) })), ...more] });
  return edits;
}

/** The edits applied to a state, staged as a person's are. @param {any} T @param {any} D @param {any[]} edits */
function applied(T, D, edits) {
  let E = T.E, changes = T.changes;
  for (const e of edits) { const r = apply(E, e, D); E = r.estate; changes = stage(changes, r.changes); }
  return laterSync({ ...T, E, changes }, D, edits);
}

/** The example run: the capability open on the workbench, its form filled with the description's example, run as Run it runs it. @param {any} T @param {any} D @param {any} s @param {string} cap @returns {any} */
const runExample = (T, D, s, cap) => step({ ...T, view: 'circuit', cap, trail: [cap], sel: null, editor: null, panel: null, form: Object.fromEntries(Object.entries(s.build.example).map(([k, v]) => [`in-${k}`, v])) }, { run: true }, D);

/**
 * The agent's next turn while it builds: the request the person made, if one waits; else the next piece of its first unfinished task, done
 * with the engine's own edits or the workbench's own operations, the workbench following it to what it touched. Waits for the person at the
 * experience's approval.
 * @param {any} S @param {any} T @param {any} D @param {any} s @returns {any}
 */
function buildTurn(S, T, D, s) {
  const A = S.agent ?? {}, C = D.surface.agent.calls, spec = approvedOf(S, s), cap = spec.capability.id, B = s.build;
  const done = (/** @type {any} */ U, /** @type {string[]} */ calls, /** @type {string | null} */ finds, /** @type {any} */ more = {}) => ({ ...U, agent: { ...A, ...more, calls: [...(A.calls ?? []), ...calls].slice(-D.look.agent.calls), finds, made: (A.made ?? 0) + calls.length } });
  const example = Object.entries(B.example).map(([k, v]) => `${k} ${v}`).join(', ');
  const focus = (/** @type {any} */ U, /** @type {string | null} */ sel) => ({ ...U, view: 'circuit', cap, trail: [cap], sel, editor: null, panel: null, form: {} });
  // A request the person made comes first: what it changes, and the example run again so they see it with figures.
  const r = (s.requests ?? []).find((/** @type {any} */ x) => x.id === A.pending);
  if (r) {
    const edits = requestEditsOf(T, D, cap, r);
    /** @type {any} */
    const U = runExample(applied(T, D, edits), D, s, cap);
    return done(U, [...edits.map((e) => callOf(D, e)), fill(C.run, { cap, example, outcome: U.run?.result?.outcome?.id ?? '' })], null, { pending: null, pendingText: null, applied: [...(A.applied ?? []), r.id] });
  }
  const now = tasksOf(S, D, s).find((t) => !t.done);
  if (!now) return T;
  if (['capability', 'fields', 'operations', 'outcomes', 'carries', 'words', 'experience'].includes(now.id)) {
    const groups = groupsOf(S, D, s), taken = new Set(A.groups ?? []);
    const i = groups.findIndex((g, k) => !taken.has(k) && taskOfGroup(g.where) === now.id);
    if (i < 0) return T;
    const g = groups[i], name = g.where.split(' ').slice(1).join(' ');
    const st = spec.scenarios[0].event.steps.find((/** @type {any} */ x) => x.name === name);
    const sel = now.id === 'fields' ? `field:${name}` : now.id === 'operations' ? `operation:${st ? opOf(st) : name}` : now.id === 'outcomes' ? `variant:${name}` : now.id === 'carries' ? 'then' : now.id === 'experience' ? 'experience' : 'capability';
    return done(focus(applied(T, D, g.edits), sel), g.edits.map((e) => callOf(D, e)), null, { groups: [...(A.groups ?? []), i] });
  }
  if (now.id === 'expressions') {
    const e = B.expressions.find((/** @type {any} */ x) => (A.tries?.[x.step] ?? 0) < x.tries.length);
    const k = A.tries?.[e.step] ?? 0, t = e.tries[k];
    const edits = buildEditsOf(T.E, D, cap, spec, [{ step: e.step, expression: t.expression }]);
    /** @type {any} */
    const U = focus(applied(T, D, edits), `operation:${e.step}`);
    // The workbench shows the SEJ in the guided editor, tried on the example's state before the step: what the check reads.
    const form = { ...sejFormOf(U, D, `op:${e.step}`), sejInput: JSON.stringify(e.on) };
    return done({ ...U, editor: { id: 'sej', kind: null, key: `op:${e.step}`, after: null }, form }, [fill(C.sej, { step: e.step, n: k + 1 }), fill(C.check, { step: e.step, example })], t.finds ?? null, { tries: { ...(A.tries ?? {}), [e.step]: k + 1 } });
  }
  if (now.id === 'tried') { /** @type {any} */ const U = runExample(T, D, s, cap); return done(U, [fill(C.run, { cap, example, outcome: U.run?.result?.outcome?.id ?? '' })], null); }
  if (now.id === 'source') {
    const k = A.source ?? 0, m = B.source[k], c = T.E.circuits[cap];
    const value = m.member === 'contracts' ? { ...(c.bundle?.contracts ?? {}), ...m.value } : m.value;
    const edit = { verb: 'set', cap, kind: 'capability', field: `bundle.${m.member}`, value };
    // A later scenario the member lays out (or grows) is shown as its circuit, created from its SEJ, the root one crumb back.
    const U = applied(T, D, [edit]), grown = Object.keys(U.E.circuits).find((x) => U.E.circuits[x]?.scenarioOf === cap && U.E.circuits[x] !== T.E.circuits[x]);
    return done(grown ? { ...focus(U, null), cap: grown, trail: [cap, grown] } : { ...focus(U, 'capability'), panel: 'source' }, [fill(C.source, { member: m.member })], m.finds ?? null, { source: k + 1 });
  }
  if (now.id === 'offered') {
    /** @type {any} */
    const U = step(T, { mcp: 'model:objective-selection' }, D);
    /** @type {any} */
    const V = { ...U, form: { ...U.form, objective: B.objective } };
    const role = (V.E.roles ?? []).find((/** @type {any} */ x) => x.id === 'objective-selection');
    const at = role ? offerOf(V, D, role, B.objective).order.findIndex((/** @type {any} */ x) => x.e.id === cap) : -1;
    return done(V, [fill(C.offer, { objective: B.objective, at: at + 1 })], null, { offered: at });
  }
  if (now.id === 'authored') { /** @type {any} */ const U = step({ ...T, view: 'circuit', cap, trail: [cap], sel: null }, { submit: true }, D); return done(U, [fill(C.author, { cap })], null); }
  return T;
}

/**
 * A command of the agent's view, on the state T the workbench has already made of S. The person sends the request and the description,
 * answers what it settled, opens what it shows and approves; while it builds they can ask for anything in the chat, approve the experience or
 * configure it themselves. The agent takes its turns (turn): from its reading to its blueprint, and while it builds, its tasks.
 * @param {any} S @param {any} T @param {any} D @param {any} c the command's agent member @returns {any}
 */
export function agentStep(S, T, D, c) {
  const s = sessionOf(S, D), A = S.agent ?? {}, at = atOf(S), form = { ...S.form };
  if (c.send) {
    const text = String(S.form?.['agent-say'] ?? '').trim();
    if (!text || !s) return T;
    delete form['agent-say'];
    if (at === 'ready') return { ...T, form, agent: { ...A, at: 'searched', asked: text } };
    if (at === 'searched') return { ...T, form, sel: null, agent: { ...A, at: 'read', described: text, open: undefined } };
    // While it builds, the next request the session holds is the one the agent works on, whatever the words (the design simulates).
    const next = at === 'building' ? (s.requests ?? []).find((/** @type {any} */ r) => !(A.applied ?? []).includes(r.id)) : null;
    return next ? { ...T, form, agent: { ...A, pending: next.id, pendingText: text } } : T;
  }
  if (c.paste && s) return { ...T, form: { ...form, 'agent-say': s.description.text } };
  if (c.turn) {
    const i = ORDER.indexOf(at);
    if (['read', 'settled', 'reuse'].includes(at)) return { ...T, sel: null, agent: { ...A, at: ORDER[i + 1], open: undefined, take: null } };
    return at === 'building' && s ? buildTurn(S, T, D, s) : T;
  }
  if (c.approve) return { ...T, view: 'estate', cap: null, sel: null, trail: [], editor: null, panel: null, from: 'agent', agent: { ...A, at: 'building', building: true, base: S.E, open: undefined, doc: false }, toast: fill(D.surface.agent.approvedToast, { id: approvedOf(S, s)?.capability.id ?? '' }) };
  if (c.runIt) { const cap = approvedOf(S, s)?.capability.id; return cap && S.E.circuits[cap] ? { ...T, view: 'circuit', cap, trail: [cap], sel: null, editor: null, panel: 'run', form: {} } : T; }
  if (c.q) return { ...T, agent: { ...A, q: { ...(A.q ?? {}), ...c.q } } };
  const { sel, ...rest } = c;
  return { ...T, ...(sel !== undefined ? { sel } : {}), agent: { ...A, ...rest } };
}
