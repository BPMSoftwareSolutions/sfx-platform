// @ts-check
/**
 * Authoring a capability behind a command, on the screens (the API catalogue maintenance design's js/declare-draw.js, adopted at sfx-website
 * 8befee1d). The editor opens from a need whose command calls a capability the catalogue does
 * not declare yet, and stands on five tabs the person goes through in order: its contract (its id typed, its given fields each with their
 * schema, its outcomes), its steps (each provider bound, every request and value in SEJ, each resolved into the circuit it creates), its
 * fixtures, its checks (everything held before anything is staged), and the binding of the command (bindAsProvider: the capability arriving
 * in the call step's slot through its port). What each step did to the SEJ is the one SEJ engine's strip (sej/js/sej-strip.js), drawn under the step's work. Stage puts the declaration and the pin in the change set; publishing and activating serve them; the
 * command is then run on its fixture again, and a run block shows each step as the kernels' evaluator works it out. Every word is
 * surface.json's, every declaration is the consumer's data, and the engine here names none of them. On the live catalogue the editor writes,
 * resolves and checks in the page, and stages nothing: the live catalogue's publication does not carry a capability's declaration (surface.json
 * consumer.declare.live), as it carries no foundation (model.js foundationsCarried).
 */
import { cut, drawCircuit } from '../../workbench/js/draw.js';
import { btn, icon, input } from '../../workbench/js/lens.js';
import { codeOf, inlineOf, paintOf } from '../../agent/js/syntax.js';
import { featureOfGherkin, formatGherkin, gherkinOf, specOfPart, structureOfGherkin, toolOfFeature } from '../../sej/js/feature.js';
import { circuitDocOfSej } from '../../sej/js/from-sej.js';
import { layoutCircuit } from '../../workbench/js/layout.js';
import { picHtml } from './art.js';
import { declarationsCarried, edit, newCommandOf, short } from './model.js';
import { sejOf } from './sej-view.js';
import { fixtureHtmlOf, linkedRevealHtmlOf, revealOfDoc } from '../../sej/js/sej-strip.js';
import { fill } from '../../sql/sql.js';
import { runOf, sourceOfCommand, bindingsOf, docOf, providedTo, writtenOf, canonical, writingsOf, bindEdits, checksOf, commandRun, declAt, declStatus, digestOf, findingsOf, providersOf, worldOf, writingOf } from './declare.js';
import { esc } from '../../sej/js/draw.js';

/** The tabs of the editor, in the order the person goes through them (data/flow.json). @param {any} D @returns {string[]} */
export const tabsOf = (D) => D.flow.tabs.map((/** @type {any} */ t) => t.id);

/** The editor open on a declaration. @param {any} T @param {string} id @param {any} D */
export const openDeclare = (T, id, D) => { const t = tabsOf(D)[0]; return { ...T, view: 'consumer', panel: null, editor: { id: 'declare', declare: id, tab: t, seen: [t], fx: 0, wrote: 0, part: null }, form: { cap: '' } }; };

/**
 * The commands of declaring: open the editor (declare), go to a tab (declTab), resolve what is typed or pasted (declResolve), pick the fixture
 * previewed (declFx), and run the command on its fixture (run). Returns null for any other command. @param {any} T @param {any} c @param {any} D
 */
export function declareStep(T, c, D) {
  const F = D.flow, seen = (/** @type {string} */ t) => [...new Set([...T.editor.seen, t])];
  if (c.declare) return openDeclare(T, c.declare, D);
  if (c.run) return { ...T, view: 'consumer', ran: { id: c.run, n: (T.ran?.n ?? 0) + 1 } };
  if (c.declPart && T.editor?.declare) return { ...T, editor: { ...T.editor, part: c.declPart } };
  if (c.declTab && T.editor?.declare && tabsOf(D).includes(c.declTab)) return { ...T, editor: { ...T.editor, tab: c.declTab, seen: seen(c.declTab) } };
  if (c.declResolve && T.editor?.declare) {
    // Resolve: what is typed or pasted is read as JSON and must be the next expression this capability is written with; it then lands on the circuit.
    // A feature spec is read as Gherkin (its writing's `in`), and kept in its structure when it isn't the spec yet.
    const dec = declAt(T, D, T.editor.declare), next = dec ? writingsOf(F, dec)[T.editor.wrote] : null, w = next ? writingOf(F, next) : {}, field = w.field ?? F.expression.field, text = String(T.form[field] ?? '');
    let said = 'json', got = null;
    if (w.in === 'gherkin') { got = featureOfGherkin(text).spec ?? null; said = got ? 'other' : 'gherkin'; } else try { got = JSON.parse(text); said = 'other'; } catch { /* not JSON */ }
    if (!next) said = 'done';
    else if (got !== null && canonical(got) === canonical(w.in === 'gherkin' ? Object.values(next)[0] : writtenOf(F, next))) return { ...T, editor: { ...T.editor, wrote: T.editor.wrote + 1, said: null }, form: { ...T.form, [field]: '' } };
    return { ...T, editor: { ...T.editor, said }, form: w.in === 'gherkin' ? { ...T.form, [field]: formatGherkin(text) } : T.form };
  }
  if (c.declFx != null && T.editor?.declare) return { ...T, editor: { ...T.editor, fx: c.declFx } };
  return null;
}

/** Its id as written: typed on its contract tab, or the @capability its feature spec is resolved with. @param {any} S @param {any} dec */
const typedOf = (S, dec) => String(S.form.cap || (S.editor.wrote ? dec.source.feature?.id : '') || '').trim();

/** Whether Stage may be pressed: every requirement data/flow.json `stage` names holds. @param {any} S @param {any} D */
export function stageable(S, D) {
  const dec = declAt(S, D, S.editor.declare);
  if (!dec) return false;
  /** @type {Record<string, () => boolean>} */
  const holds = {
    written: () => S.editor.wrote >= writingsOf(D.flow, dec).length,
    'providers-staged': () => providedTo(D, dec).every((p) => declStatus(S, p.dec.id) !== 'open'),
    'checks-hold': () => checksOf(D, dec, typedOf(S, dec)).every((c) => c.ok),
  };
  return D.flow.stage.every((/** @type {string} */ r) => (r.startsWith('seen:') ? S.editor.seen.includes(r.slice(5)) : holds[r]()));
}

/** Stage what the editor wrote: the declaration, and the command's circuit pinned to it by digest. @param {any} T the state after the command's bookkeeping @param {any} D @param {any} S the state before it @param {string} need the need it serves */
export function declareCommit(T, D, S, need) {
  const dec = declAt(S, D, S.editor.declare);
  if (!dec || !stageable(S, D) || !declarationsCarried(D)) return T;
  const next = edit(T, bindEdits(S, D, dec), D);
  const W = D.surface.consumer.declare;
  return { ...next, E: { ...next.E, declared: [...(next.E.declared ?? []), dec.id] }, decl: [...S.decl, dec.id], editor: null, form: {}, sel: `need:${need}`, toast: fill(W.toast, { id: dec.id, digest: short(digestOf(dec)), staged: next.changes.length + next.found.length + S.decl.length + 1 }) };
}

// ------------------------------------------------------------------ the editor

/** A line of chips naming the provider each step binds. @param {any} D @param {any} W @param {any} dec */
function providersTile(D, W, dec) {
  const rows = providersOf(D, dec).map((p) => `<li class="${p.known ? 'ok' : 'no'}">${icon(p.known ? 'check-circle' : 'alert')}<b>${esc(p.step)}</b><span>${esc(W.provider[p.kind])}</span><code>${esc(p.id)}</code>${p.digest ? `<small>${esc(short(p.digest))}</small>` : ''}</li>`).join('');
  return `<div class="fld"><span>${esc(W.providers)}</span><ul class="cn-proves">${rows}</ul></div>`;
}

/**
 * What each panel of a tab draws, by the name data/flow.json gives it. A panel reads the state and the declaration and draws what it is
 * called for; which panels a tab has, and in what order, is the flow's.
 * @type {Record<string, (x: { S: any, D: any, W: any, ed: any, dec: any, d: any, checks: any[], k: number, all: any[], w: any, open: boolean, f: any, last: any }) => string | string[]>}
 */
const PANELS = {
  'note-feature': ({ W }) => `<p class="ed-note">${esc(W.feature.note)}</p>`,
  circuit: ({ D, W, dec, k }) => circuitPanel(D, W, dec, k),
  'note-write': ({ W }) => `<p class="ed-note">${esc(W.write.note)}</p>`,
  providers: ({ D, W, dec }) => providersTile(D, W, dec),
  // The paste field stands only while what is written next is one of this tab's (data/flow.json tabs[].writes), in that writing's words.
  'field-expression': ({ S, D, W, k, all, open }) => { if (!open) return ''; const w = writingOf(D.flow, all[k]), say = { ...W.write, ...W.write.by[Object.keys(all[k])[0]] }; return input(S, w.field ?? D.flow.expression.field, say.field, { area: true, lang: w.in ?? D.flow.expression.language, L: D.languages, rows: D.flow.expression.rows, hint: say.hint }); },
  // The spec as the SEJ keeps it in step, in colour and in its structure, with its outline beside it.
  spec: ({ D, w }) => specHtmlOf(D, w?.feature),
  reveal: ({ D, ed, w }) => (ed.part && w ? revealHtmlOf(D, circuitDocOfSej(w), ed.part, w.feature, w.id) : ''),
  findings: ({ D, dec }) => findingsHtmlOf(D, dec),
  resolve: ({ W, open }) => (open ? `<div class="fld">${btn('decl:resolve', { declResolve: true }, `${icon('braces')}<span>${esc(W.write.resolve)}</span>`, 'act primary')}</div>` : ''),
  said: ({ W, ed, open }) => (open && ed.said ? `<p class="ed-note">${icon('alert')}${esc(W.write.said[ed.said])}</p>` : ''),
  resolved: ({ W, last, k }) => (last ? `<p class="ed-note" data-resolved="${k}">${icon('check-circle')}${esc(last.step ? fill(last.step.provider ? W.write.request : W.write.value, { name: last.step.name, provider: last.step.provider ?? '' }) : last.outcome ? fill(W.write.selection, { id: last.outcome.id }) : fill(W.write[Object.keys(last)[0]], Object.values(last)[0]))}</p>` : ''),
  languages: ({ D, W, k, f }) => (k ? languageRow(D, W, [f.given, f.answers]) : ''),
  'fixture-pick': ({ W, ed, w, k }) => (k ? `<div class="fld"><span>${esc(W.write.previewOn)}</span><div class="opts">${w.examples.map((/** @type {any} */ x, /** @type {number} */ n) => btn(`decl:fx:${n}`, { declFx: n }, `<span>${esc(fill(W.write.fixture, { n: n + 1, outcome: x.expect.outcome }))}</span>`, `opt${ed.fx === n ? ' on' : ''}`)).join('')}</div></div>` : ''),
  // The circuit lit along the picked fixture's run: each call's port and provider as its request and mocked answer held, a break lit where it was caught.
  'fixture-circuit': ({ D, W, w, ed }) => {
    if (!w) return '';
    const ex = w.examples[ed.fx] ?? w.examples[0], r = runOf(D, w, ex), doc = circuitDocOfSej(w), L = D.flow.fixtureLights, lit = new Map();
    // The kernel that resolves each call stands over its provider, and lights along the run.
    const K = D.engine.kernels, kernels = { kernels: K.kernels, profiles: { ...K.profiles, ...Object.fromEntries(r.steps.filter((/** @type {any} */ s) => s.resolution).map((/** @type {any} */ s) => [s.provider, { kernel: s.resolution.kernel }])) } };
    for (const s of r.steps) if (s.resolution) lit.set(`kernel:${s.resolution.kernel}`, r.caught?.step === s.name ? L.breaks : L.holds);
    for (const st of r.steps) {
      const op = doc.operations.find((/** @type {any} */ o) => o.name === st.name && o.kind === 'invocation'), side = r.caught?.step === st.name ? r.caught.side : null;
      if (!op) { lit.set(`operation:${st.name}`, st.refused !== undefined ? L.breaks : L.holds); continue; }
      lit.set(`operation:${op.request}`, side === 'request' ? L.breaks : L.holds);
      if (side !== 'request') for (const t of [`operation:${op.name}`, `provider:${op.provider}`]) lit.set(t, side ? L.breaks : L.holds);
    }
    // An outcome reached is lit as it holds: the one the fixture expects, or a break where it ends elsewhere.
    if (r.outcome) lit.set(`variant:${r.outcome}`, r.holds ? L.holds : L.breaks);
    return `<div class="fld ac-circuit" data-fixture-circuit="${esc(ex.label)}"><span>${esc(fill(W.fixtures.circuit, { label: ex.label }))}</span>${engineSvg(D, doc, lit, false, kernels)}</div>`;
  },
  fixtures: ({ D, W, w }) => `<p class="ed-note">${esc(W.fixtures.note)}</p>${(w?.examples ?? []).map((/** @type {any} */ ex) => fixtureView(D, runOf(D, w, ex))).join('')}`,
  checks: ({ W, checks }) => `<p class="ed-note">${esc(W.checks.note)}</p><ul class="cn-proves">${checks.map((c) => `<li class="${c.ok ? 'ok' : 'no'}">${icon(c.ok ? 'check-circle' : 'alert', c.ok ? 'tone-ok' : 'tone-warn')}<span>${esc(fill(W.checks[c.id][c.ok ? 'ok' : 'no'], c.found))}</span></li>`).join('')}</ul>`,
  'note-bind': ({ W, dec }) => `<p class="ed-note">${esc(dec.bind ? fill(W.bind.note, { command: dec.command, id: dec.id }) : fill(W.bind.noteProvider, { id: dec.id, by: dec.providerOf.declaration, step: dec.providerOf.step }))}</p>`,
  digest: ({ D, W, dec }) => `<div class="fld"><span>${esc(W.bind.digest)}</span>${inlineOf(D.languages, digestOf(dec))}</div>`,
  fractal: ({ S, D, W, dec }) => {
    const fr = bindingsOf(S, D, dec);
    return [...(fr.length ? [] : [`<div class="fld ac-fractal" data-fractal="ready"><span>${icon('connect')}${esc(fill(W.bind.fractal.ready, { id: dec.id, by: dec.providerOf?.declaration ?? '', step: dec.providerOf?.step ?? '' }))}</span><div class="ac-pair"><figure>${engineSvg(D, docOf(D.flow, dec))}</figure></div></div>`]), ...fr.map((x) => fractalOf(D, W, x))];
  },
};

/** The editor open on a declaration: the tabs and, for the open one, the panels data/flow.json gives it. @param {any} S @param {any} D */
export function declareEditorOf(S, D) {
  const W = D.surface.consumer.declare, ed = S.editor, dec = declAt(S, D, ed.declare), F = D.flow;
  const all = writingsOf(F, dec), k = Math.min(ed.wrote, all.length);
  const w = worldOf(F, dec, k)[dec.id], open = !!all[k] && (F.tabs.find((/** @type {any} */ t) => t.id === ed.tab).writes ?? []).includes(Object.keys(all[k])[0]);
  const x = { S, D, W, ed, dec, d: dec.declaration, checks: checksOf(D, dec, typedOf(S, dec)), k, all, w, open, f: w?.examples?.[ed.fx] ?? w?.examples?.[0], last: all[k - 1] };
  const tabs = `<div class="opts" role="tablist">${tabsOf(D).map((t) => btn(`decl:tab:${t}`, { declTab: t }, `${icon(W.tabs[t].glyph)}<span>${esc(W.tabs[t].word)}</span>`, `opt${ed.tab === t ? ' on' : ''}`)).join('')}</div>`;
  const body = F.tabs.find((/** @type {any} */ t) => t.id === ed.tab).panels.flatMap((/** @type {string} */ p) => PANELS[p](x));
  const off = !stageable(S, D) || !declarationsCarried(D);
  const foot = `<div class="ed-foot">${btn('cancel', { cancel: true }, `<span>${esc(D.surface.editors.cancel)}</span>`, 'act ghost')}${btn('ok', { commit: true }, `${icon('check')}<span>${esc(W.ok)}</span>`, 'act primary', off)}</div>`;
  return `<div class="editor" data-editor="declare"><h3>${icon('compose')}${esc(fill(W.title, { id: dec.id, command: dec.command }))}</h3>${tabs}${specLinkOf(S, D, w?.feature)}${body.join('')}${off ? `<p class="ed-note">${icon('info')}${esc(declarationsCarried(D) ? W.wait : W.live)}</p>` : ''}${foot}</div>`;
}

// ------------------------------------------------------------------ the run

/** The command run on its fixture, each step as the kernels' evaluator works it out. @param {any} S @param {any} D @param {any} dec */
export function runBlockOf(S, D, dec) {
  const W = D.surface.consumer.declare.run, served = declStatus(S, dec.id) === 'served';
  const R = commandRun(D, S.E.circuits[dec.command], dec, served);
  const say = R.holds ? fill(W.holds, { step: R.at, id: dec.id, code: R.code }) : fill(W.ends, { outcome: R.selected ?? '', command: dec.command });
  return `<div class="ac-run" data-run="${esc(dec.command)}" data-held="${R.holds}"><p class="ac-run-h">${icon(R.holds ? 'alert' : 'check-circle')}<b>${esc(fill(W.title, { command: dec.command }))}</b><span>${esc(say)}</span></p>${sejOf(D, { program: R.program, input: dec.run.input, answers: R.answers, handed: 'run', title: fill(W.sej, { command: dec.command }) })}<p class="ed-note">${icon('info')}${esc(cut(W.simulated, 300, 10))}</p></div>`;
}


// ------------------------------------------------------------------ a component of a circuit, opened

/**
 * What the circuit component the person clicked holds (a step's expression, an outcome's selection), read from the circuit document itself
 * by the one SEJ engine's revealOfDoc (sej/js/sej-strip.js), in colour; a part that holds no expression shows what it is bound with, and says so.
 * @param {any} S @param {any} D @param {string} kind @param {string | null} key
 */
export const componentSejOf = (S, D, kind, key) => revealHtmlOf(D, S.E.circuits[S.cap], `${kind}:${key ?? ''}`, sourceOfCommand(S, D, S.cap)?.feature ?? D.features[S.cap] ?? null, S.cap);

/** A fixture's run drawn as circuit maintenance draws it, with the kernel that resolved the run and each call. @param {any} D @param {any} run */
export const fixtureView = (D, run) => fixtureHtmlOf(run, { D: D.engine, W: D.surface.fixture, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D.languages, l, t), icon, kernels: D.engine.kernels.kernels });

/** A part of a circuit revealed: its SEJ (revealOfDoc) beside the piece of its feature spec it comes from, linked (linkedRevealHtmlOf). @param {any} D @param {any} doc @param {string} part @param {any} spec @param {string} cap */
export function revealHtmlOf(D, doc, part, spec, cap) {
  const W = D.surface.consumer.declare.component, r = revealOfDoc(doc, part);
  const body = r.expression ? codeOf(D.languages, r.expression) : `${r.binding ? codeOf(D.languages, r.binding) : ''}<p class="ed-note">${icon('info')}${esc(W.none)}</p>`;
  const sej = `<div class="fld sej" data-sej data-part="${esc(part)}"><span>${esc(fill(W.title, { part: part.split(':').slice(1).join(':'), command: cap }))}</span>${body}</div>`;
  return linkedRevealHtmlOf(specOfPart(spec, part, { requestSuffix: D.engine.sej.derives.requestSuffix }), sej, { D: D.engine, W: D.surface.feature, paint: (l, t) => paintOf(D.languages, l, t), icon });
}

/** A feature spec as Gherkin, in colour and in its structure, its outline beside it. @param {any} D @param {any} spec */
export function specHtmlOf(D, spec) {
  if (!spec) return '';
  const t = gherkinOf(spec), G = D.flow.outline;
  return `<div class="fld ac-spec" data-t="spec-text"><span>${esc(D.surface.consumer.declare.feature.gherkin)}</span><div class="ac-spec-row"><ol class="ac-outline">${structureOfGherkin(t).map((o) => `<li data-depth="${o.depth}">${icon(G[o.kind])}<span>${esc(o.title)}</span><small>${o.line}</small></li>`).join('')}</ol><pre class="ac-gherkin">${paintOf(D.languages, 'gherkin', t)}</pre></div></div>`;
}

/** A capability's or command's feature spec, wherever it is kept: its source on the screen, a declaration's or an authored make's, the
 * spec a command make's template writes, or the spec kept for a circuit read from sfx-api (data/features). @param {any} S @param {any} D @param {string | null} id */
export function specOf(S, D, id) {
  if (!id) return null;
  const m = Object.values(D.consumers).flatMap((/** @type {any} */ c) => c.makes).find((/** @type {any} */ x) => x.id === id);
  const made = m?.kind === 'command' ? newCommandOf(D, { template: m.template, id: m.id, target: m.target ?? D.kinds.templates.find((/** @type {any} */ t) => t.id === m.template)?.calls ?? '' }).source : m?.source;
  return sourceOfCommand(S, D, id)?.feature ?? made?.feature ?? D.features[id] ?? null;
}
/** Every capability whose spec names a provider (a store a capability's statements read, a capability it calls). @param {any} S @param {any} D @param {string} id */
export const specsNaming = (S, D, id) => [...new Set([...Object.keys(D.features), ...Object.keys(S.sources ?? {}), ...Object.values(D.consumers).flatMap((/** @type {any} */ c) => [...(c.declarations ?? []), ...c.makes.filter((/** @type {any} */ m) => m.source)].map((/** @type {any} */ x) => x.id))])].filter((x) => (specOf(S, D, x)?.providers ?? []).some((/** @type {any} */ p) => p.id === id));
/**
 * A link to a capability's spec, as the tool it is offered as (circuit maintenance's toolOfFeature): its name and description, its inputs
 * on hover, opening its circuit where the whole spec stands. @param {any} S @param {any} D @param {any} spec
 */
export function specLinkOf(S, D, spec) {
  if (!spec) return '';
  const t = toolOfFeature(spec), W = D.surface.consumer.declare.feature, ins = Object.entries(t.inputSchema.properties).map(([k, v]) => `${k}${/** @type {any} */ (v).description ? ` · ${/** @type {any} */ (v).description}` : ''}`).join('\n');
  const body = `${icon('outline')}<b>${esc(t.name)}</b><span>${esc(cut(t.description, 600, 10))}</span>`;
  return `<div class="fld ac-speclink" data-spec-of="${esc(t.name)}" title="${esc(ins || W.noInput)}"><span>${esc(W.link)}</span>${S.E.circuits[t.name] && S.cap !== t.name ? btn(`spec:${t.name}`, { open: t.name }, body, 'opt') : `<p class="ed-note">${body}</p>`}</div>`;
}

/** A popup's line for a capability with a spec: the tool it is offered as. @param {any} spec */
export const specPopOf = (spec) => (spec ? `<p class="ac-pop-spec" data-spec-of="${esc(spec.id)}">${icon('outline')}${esc(cut(toolOfFeature(spec).description, 300, 10))}</p>` : '');

/** Where a capability's feature spec and its SEJ disagree, each finding at its level in its words (data/sej.json feature.rules, surface.json feature.rules). @param {any} D @param {any} dec @param {any} [src] */
export function findingsHtmlOf(D, dec, src = dec.source) {
  if (!src?.feature) return '';
  const fs = findingsOf(D, dec, src), L = D.engine.sej.feature.rules, G = D.flow.findingLevels, W = D.surface.feature;
  return `<div class="fld ac-findings" data-t="feature-findings" data-of="${esc(dec.id)}"><span>${esc(fill(W.findings, { n: fs.length }))}</span><ul class="cn-proves">${fs.map((x) => `<li class="lv-${L[x.rule].level}" data-rule="${esc(x.rule)}" data-part="${esc(x.part)}">${icon(G[L[x.rule].level])}<span>${esc(fill(W.rules[x.rule], x.vars))}</span></li>`).join('')}</ul></div>`;
}

// ------------------------------------------------------------------ the circuit the expressions resolve into

/** The keys of the parts of a laid-out circuit. @param {any} D @param {any} doc */
export const partsOf = (D, doc) => layoutCircuit(doc, [], D.engine.look.layout, { edit: false }).parts.map((/** @type {any} */ p) => p.t);

/**
 * A circuit document drawn by the circuit engine, as every circuit is (inputs and fields, the event, each operation on its slot, the provider
 * bound there, each outcome), the parts in `lit` lit. Inert here: a part opens nothing from an editor.
 * @param {any} D @param {any} doc @param {Iterable<string>} [lit]
 */
export function engineSvg(D, doc, lit = [], open = false, kernels = undefined) {
  const lay = layoutCircuit(doc, [], D.engine.look.layout, { edit: false, ...(kernels ? { kernels } : {}) });
  const lights = lit instanceof Map ? lit : new Map([...lit].map((t) => [t, D.flow.lit]));
  return drawCircuit(lay, { D: D.engine, c: doc, cap: doc.id, inspect: () => ({ kernels: kernels ?? D.engine.kernels }), sel: null, related: new Set(), findings: new Map(), lights }).replace(/ data-cmd="[^"]*"/g, (m) => (open ? m.replace('&quot;sel&quot;', '&quot;declPart&quot;') : '')).replace(/<g class="part[^>]*>/g, (part) => open ? part : part.replace(/ (role="button"|tabindex="0")/g, ''));
}

/** The circuit the first k expressions resolve into, drawn, the parts the last one created lit. @param {any} D @param {any} W @param {any} dec @param {number} k */
export function circuitPanel(D, W, dec, k) {
  const F = D.flow, now = docOf(F, dec, k), before = docOf(F, dec, Math.max(0, k - 1)), was = new Set(before ? partsOf(D, before) : []), lit = k && now ? partsOf(D, now).filter((t) => !was.has(t)) : [];
  return `<div class="fld ac-circuit" data-circuit-of="${esc(dec.id)}" data-written="${k}"><span>${esc(W.write.circuit)}</span>${k ? '' : `<p class="ed-note">${icon('info')}${esc(W.write.empty)}</p>`}${now ? engineSvg(D, now, lit, true) : ''}</div>`;
}

/** What a binding looks like drawn: the circuit before and after, the capability arrived in the slot of the call step through its port. @param {any} D @param {any} W any binding of bindingsOf */
function fractalOf(D, W, b) {
  const lit = [`operation:${b.step}`, `slot:${b.binding.slot}`, `provider:${b.binding.provider}`];
  return `<div class="fld ac-fractal" data-fractal="${esc(b.kind)}" data-step="${esc(b.step)}" data-provider="${esc(b.binding.provider)}" data-slot="${esc(b.binding.slot)}" data-platform="${esc(b.binding.platform)}" data-port="${esc(b.binding.port)}"><span>${icon('connect')}${esc(fill(W.bind.fractal[b.kind], { provider: b.provider, of: b.of, step: b.step }))}</span><p class="ed-note">${esc(fill(W.bind.arrives, b.binding))}</p><div class="ac-pair"><figure data-before>${engineSvg(D, b.before)}<figcaption>${esc(D.surface.editors.sej.before)}</figcaption></figure><figure data-after>${engineSvg(D, b.after, lit)}<figcaption>${esc(D.surface.editors.sej.after)}</figcaption></figure></div></div>`;
}

/** The languages a value names, each with its mark. @param {any} D @param {any} v @returns {string[]} */
export function languagesIn(D, v) {
  const L = D.scale.languages, out = new Set();
  /** @param {any} x */
  const walk = (x) => { if (typeof x === 'string') { for (const [k, g] of Object.entries(L)) { const w = String(/** @type {any} */ (g).word).replace(/\.js$/, ''); if (x.toLowerCase() === k || x.startsWith(`${w} `) || x === /** @type {any} */ (g).word) out.add(k); } } else if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') Object.values(x).forEach(walk); };
  walk(v);
  return [...out];
}

/** A row of language marks, each drawn with the language's own mark. @param {any} D @param {any} W @param {any} v */
export function languageRow(D, W, v) {
  const ks = languagesIn(D, v);
  return ks.length ? `<div class="fld"><span>${esc(W.languages)}</span><span class="cn-ks">${ks.map((k) => { const Lg = D.scale.languages[k]; return `<span class="cn-k" data-language="${esc(k)}" title="${esc(Lg.word)}">${picHtml(D, Lg.art, 'braces')}<b>${esc(Lg.word)}</b></span>`; }).join('')}</span></div>` : '';
}
