// @ts-check
/**
 * Work in the repository: the foundry's IDE page, drawn from circuit maintenance's workspace engine (js/workspace.js) over the workspace
 * document (data/workspace.json) and the project it works on (data/projects). The page decides nothing: what stands, what is ready, what
 * a press does and what it shows are the engine's; this module lays them in circuit maintenance's shell, with the editor field the coding
 * agent's (editOf) and every word data/surface.json's work.
 *
 *   workPage(D, s, h)          the page: the task bar, the editor's tabs and views, the panel under it, the status line
 *   workRecord(D, s, t)        what a workspace press shows in the sidebar, or null when it isn't the workspace's
 *   workEvidence(D, e, h)      an agent's evidence about the project, or null
 *   workPart(D, s, t, h)       a part of the transformed circuit pressed: its SEJ, its lines and its values on the run, or null
 *   workParts(D, s, h)         every part of the transformed circuit the page draws, as press targets
 *   h: the view's small parts { esc, btn, icon, guide, json, paint, line, edit, languageOf }
 */
import { fill } from '../../sej/js/model.js';
import { argsOf, artifactOf, copyOf, diffOf, doneOf, fieldOf, launchesOf, modesOf, outputOf, pageOf, problemsOf, workspaceProjectOf as projectOf, recordOf, workspaceStateOf as stateOf, workspaceStatusOf as statusOf, terminalOf, testsOf, workspaceTextOf as textOf, transformable } from '../../sej/js/workspace.js';
import GL from '../data/glyphs.json' with { type: 'json' };

/** @typedef {{ circuit: (D: any, id: string, o: any) => { c: any, svg: string }, laid: (D: any, id: string) => any, lights: (D: any, c: any, cap: string, lit: any) => any, canvas: (id: string, w: number, h: number, svg: string, label: string, focus?: string) => string, camBar: (D: any) => string, block: (D: any, label: string, v: any, from?: string) => string, esc: (v: any) => string, btn: (t: string, inner: string, cls?: string, label?: string) => string, icon: (g: string) => string, guide: (g: string, title: string, about?: string, cls?: string, t?: string, extra?: string) => string, json: (D: any, v: any) => string, paint: (D: any, language: string, text: string) => string, line: (D: any, language: string, text: string) => string, lines: (D: any, language: string, text: string) => string[], edit: (D: any, language: string, text: string, attrs?: string) => string, languageOf: (D: any, path: string) => string }} Parts */

/** A word of the work page's, filled. @param {any} D @param {string} k @param {Record<string, any>} [v] */
const w = (D, k, v = {}) => fill(String(k.split('.').reduce((x, p) => x?.[p], D.surface.work) ?? k), v);
/** @param {string} p */
const base = (p) => p.slice(p.lastIndexOf('/') + 1);
/** An argument's field, as the document names it. @param {any} X @param {string} input */
const fieldOfRun = (X, input) => fill(X.run.form, { input });

/**
 * @param {any} D @param {any} s @param {Parts} h
 */
export function workPage(D, s, h) {
  const X = D.workspace.doc, P = projectOf(D, X), W = stateOf(X, s);
  if (!W) return `<section class="lens fy-page"><header class="lens-head tone-info"><span class="medal">${h.icon(GL.work)}</span><div class="lens-title"><h2>${h.esc(w(D, 'empty.title'))}</h2><p>${h.esc(w(D, 'empty.line'))}</p></div></header><div class="empty fy-empty">${h.icon(GL.repository)}<p>${h.esc(w(D, 'empty.about'))}</p><span class="opts">${h.btn('view:estate', `${h.icon(GL.estate)}<span>${h.esc(w(D, 'empty.go'))}</span>`, 'act primary')}</span></div></section>`;
  const C = copyOf(D, X, s), T = X.targets;
  // The task bar: the project's own tasks, what Run runs, and Save while the open file has unsaved changes.
  const tasks = P.tasks.map((/** @type {any} */ k) => h.btn(`${T.task}:${k.id}`, `${h.icon(GL[X.tasks.kinds.find((/** @type {any} */ x) => x.id === k.kind).glyph])}<span>${h.esc(w(D, `tasks.${k.kind}`))}</span>`, 'act', w(D, `tasks.${k.kind}About`, { command: k.command, runs: k.runs }))).join('');
  // Run, beside what it runs: the build that holds launched in its consumer (building first when none holds).
  const run = projectOf(D, X).consumer ? h.btn(T.launch, `${h.icon(GL.run)}<span>${h.esc(w(D, 'run.run'))}</span>`, 'act', w(D, 'run.runAbout')) : '';
  const targets = `${run}<div class="seg fy-wtargets" role="tablist" aria-label="${h.esc(w(D, 'run.label'))}">${X.run.targets.map((/** @type {any} */ x) => h.btn(`${T.target}:${x.id}`, `${h.icon(GL[x.glyph])}<span>${h.esc(w(D, `targets.${x.id}`))}</span>`, `seg-b${W.target === x.id ? ' on' : ''}`, w(D, `targets.${x.id}About`))).join('')}</div>`;
  const tf = W.file && transformable(D, X, W.file) && !W.transformed?.[W.file] ? h.btn(`${T.transform}:${W.file}`, `${h.icon(GL.circuit)}<span>${h.esc(w(D, 'transform.go'))}</span>`, 'act', w(D, 'transform.goAbout', { file: W.file })) : '';
  const save = W.file && C.unsaved.includes(W.file) ? h.btn(T.save, `${h.icon(GL.save)}<span>${h.esc(w(D, 'editor.save'))}</span>`, 'act primary', w(D, 'editor.saveAbout')) : '';
  const bar = `<div class="fy-wbar">${tasks}${tf}${targets}${save}</div>`;
  return `<div class="fy-page fy-work">${bar}<div class="fy-wmain">${editor(D, s, h)}${panel(D, s, h)}</div>${status(D, s, h)}</div>`;
}

/** The editor: its tabs, the views of the open file, and the view on. @param {any} D @param {any} s @param {Parts} h */
function editor(D, s, h) {
  const X = D.workspace.doc, W = stateOf(X, s), C = copyOf(D, X, s), T = X.targets;
  const tabs = W.tabs.map((/** @type {string} */ p) => `<span class="fy-wtab${p === W.file ? ' on' : ''}">${h.btn(`${T.tab}:${p}`, `${h.icon(areaGlyph(D, p))}<span>${h.esc(base(p))}</span>${C.unsaved.includes(p) ? `<i class="fy-dirty" title="${h.esc(w(D, 'editor.unsaved'))}"></i>` : C.changed.includes(p) ? `<i class="fy-wm">${h.esc(D.surface.explorer.marks.changed.letter)}</i>` : ''}`, `seg-b${p === W.file ? ' on' : ''}`, p)}${h.btn(`${T.close}:${p}`, h.icon(GL.close), 'tb icon-only', w(D, 'editor.close', { file: base(p) }))}</span>`).join('');
  const modes = `<div class="seg fy-wmodes" role="tablist">${modesOf(D, X, s).map((m) => h.btn(m.target, `${h.icon(GL[m.glyph])}<span>${h.esc(w(D, `modes.${m.id}.label`))}</span>`, `seg-b${m.on ? ' on' : ''}${m.ready ? '' : ' is-wait'}`, w(D, `modes.${m.id}.about`))).join('')}</div>`;
  // A file the working copy changed offers its changes against the commit, the way git shows them.
  const diff = W.file && C.changed.includes(W.file) ? h.btn(`${T.change}:${W.file}`, `${h.icon(GL.diff)}<span>${h.esc(w(D, 'editor.changes'))}</span>`, `tb${W.diff === W.file ? ' on' : ''}`, w(D, 'editor.changesAbout', { commit: C.short })) : '';
  const head = `<div class="fy-wtabs">${tabs ? `<div class="seg fy-wtabset" role="tablist" aria-label="${h.esc(w(D, 'editor.tabs'))}">${tabs}</div>` : ''}${diff}${modes}</div>`;
  return `<section class="fy-ed" aria-label="${h.esc(w(D, 'editor.label'))}">${head}<div class="fy-edbody">${editorBody(D, s, h)}</div></section>`;
}
/** The view of the open file that is on. @param {any} D @param {any} s @param {Parts} h */
function editorBody(D, s, h) {
  const X = D.workspace.doc, P = projectOf(D, X), W = stateOf(X, s), M = modesOf(D, X, s).find((m) => m.on);
  if (!W.file) return `<div class="empty fy-empty">${h.icon(GL.explorer)}<p>${h.esc(w(D, 'editor.none'))}</p></div>`;
  if (!M.ready) return need(D, s, h, M);
  if (M.id === 'preview') return preview(D, s, h);
  if (M.id === 'circuit') return circuitView(D, s, h);
  if (M.id === 'sej') return sejView(D, s, h);
  const lang = h.languageOf(D, W.file);
  // A changed file pressed in the status line or the changes: its diff against the commit, the way git shows it.
  if (W.diff === W.file) {
    // Each side painted whole, so a line inside a comment keeps the comment's colour, then laid out line by line.
    const kept = P.repository.kept.find((/** @type {any} */ k) => k.path === W.file).text, now = textOf(D, X, s, W.file), rows = diffOf(kept, now), was = h.lines(D, lang, kept), is = h.lines(D, lang, now);
    return `<div class="fy-diffv" aria-label="${h.esc(w(D, 'editor.diff', { commit: copyOf(D, X, s).short }))}"><p class="fy-q">${h.icon(GL.diff)} ${h.esc(w(D, 'editor.diff', { commit: copyOf(D, X, s).short }))} <code>${h.esc(W.file)}</code></p><ol class="fy-drows">${rows.map((r) => `<li class="fy-d ${r.kind}"><i>${r.a ?? ''}</i><i>${r.b ?? ''}</i><b>${r.kind === 'add' ? '+' : r.kind === 'del' ? '−' : ''}</b><code>${r.kind === 'del' ? was[/** @type {number} */ (r.a) - 1] : is[/** @type {number} */ (r.b) - 1]}</code></li>`).join('')}</ol></div>`;
  }
  const text = textOf(D, X, s, W.file), n = text.split('\n').length, field = fieldOf(X, W.file);
  const gutter = Array.from({ length: n }, (_, i) => `<i${W.line === i + 1 ? ' class="on"' : ''}>${i + 1}</i>`).join('');
  const hl = W.line ? `<span class="fy-hl" style="--line: ${W.line}"></span>` : '';
  return `<div class="fy-src" data-line="${W.line ?? ''}"><div class="fy-gut" aria-hidden="true">${gutter}</div><div class="fy-code">${hl}${h.edit(D, lang, text, `data-t="input:${h.esc(field)}" data-form="${h.esc(field)}" data-live="1" aria-label="${h.esc(W.file)}"`)}</div></div>`;
}
/** A view whose need isn't met: what would meet it, and the press that does. @param {any} D @param {any} s @param {Parts} h @param {any} M */
function need(D, s, h, M) {
  const X = D.workspace.doc, P = projectOf(D, X), A = artifactOf(D, X, s);
  const why = M.needs === 'artifact' ? A.why : M.needs;
  const build = P.tasks.find((/** @type {any} */ k) => k.kind === X.tasks.artifact.task);
  const W = stateOf(X, s);
  const act = M.needs === 'artifact' ? h.btn(`${X.targets.task}:${build.id}`, `${h.icon(GL.build)}<span>${h.esc(w(D, 'tasks.build'))}</span>`, 'act primary', w(D, 'tasks.buildAbout', { command: build.command, runs: build.runs }))
    : M.needs === 'transformed' && W.file && transformable(D, X, W.file) ? h.btn(`${X.targets.transform}:${W.file}`, `${h.icon(GL.circuit)}<span>${h.esc(w(D, 'transform.go'))}</span>`, 'act primary', w(D, 'transform.goAbout', { file: W.file })) : '';
  return `<div class="empty fy-empty">${h.icon(GL[M.glyph])}<p><b>${h.esc(w(D, `needs.${why}.title`))}</b> ${h.esc(w(D, `needs.${why}.line`))}</p>${act ? `<span class="opts">${act}</span>` : ''}</div>`;
}
/** The transformed selection's source, by its id, and the run it shows: the case the last launch played, else the first. @param {any} D @param {any} s */
function shown(D, s) {
  const TF = D.workspace.transform, W = stateOf(D.workspace.doc, s), first = TF.doc.bindings[0].id, binding = W?.binding ?? first;
  // The circuit where its work runs now: the selection as written, or the source its binding sends a step elsewhere in.
  const base = Object.keys(TF.circuits).find((k) => !TF.writ[k].binding), id = binding === first ? base : Object.keys(TF.circuits).find((k) => TF.writ[k].binding === binding) ?? base;
  const last = launchesOf(D, D.workspace.doc, s).at(-1);
  const run = (W?.fixture ? TF.runs[W.fixture] : null) ?? Object.values(TF.runs).find((/** @type {any} */ r) => r.source === id && r.launch === last?.launch) ?? Object.values(TF.runs).find((/** @type {any} */ r) => r.source === id) ?? null;
  return { TF, id, src: TF.sources[id], cr: TF.credits[id], writ: TF.writ[id], run, binding };
}
/** Where the circuit's work runs, as a choice: each binding the transform declares. @param {any} D @param {any} s @param {Parts} h */
const bindings = (D, s, h) => { const X = D.workspace.doc, { TF, binding } = shown(D, s); return `<div class="seg fy-wbind" role="tablist" aria-label="${h.esc(w(D, 'bindings.label'))}">${TF.doc.bindings.map((/** @type {any} */ b) => h.btn(`${X.targets.bind}:${b.id}`, `${h.icon(b.kernel ? GL.kernel : GL.preview)}<span>${h.esc(w(D, `bindings.${b.id}`))}</span>`, `seg-b${binding === b.id ? ' on' : ''}`, w(D, `bindings.${b.id}About`))).join('')}</div>`; };
/** What the rules, the plain reads and the model wrote of a source, and what none did: its forms, counted. @param {any} D @param {any} writ @param {Parts} h */
const tally = (D, writ, h) => {
  const f = writ.forms, rules = Object.entries(f).filter(([k]) => k !== 'plain' && k !== 'model').reduce((n, [, v]) => n + Number(v), 0);
  return [['rules', GL.rule, rules], ['plain', GL.code, f.plain ?? 0], ['model', GL.agent, f.model ?? 0], ['holes', GL.noProfile, writ.holes.length]].map(([k, g, n]) => h.guide(/** @type {string} */ (g), w(D, `transform.forms.${k}`, { n }), w(D, `transform.forms.${k}About`), k === 'holes' && n ? 'tone-red' : 'tone-green')).join('');
};
/** The circuit the selection was written as, drawn by the shared engine, lit by the run shown, its parts pressable. @param {any} D @param {any} s @param {Parts} h */
function circuitView(D, s, h) {
  const X = D.workspace.doc, W = stateOf(X, s), { TF, id, writ, run } = shown(D, s), c = h.laid(D, id);
  const lights = run ? h.lights(D, c, id, run.lit) : new Map();
  const related = W.part ? new Set([W.part, ...c.lay.wires.filter((/** @type {any} */ x) => x.from === W.part || x.to === W.part).flatMap((/** @type {any} */ x) => [x.from, x.to])]) : new Set();
  const { svg } = h.circuit(D, id, { lights, sel: W.part, related, prefix: X.targets.part });
  const head = `<div class="fy-wcirc-h">${h.icon(GL.circuit)}<b>${h.esc(TF.model.methods[writ.fn].purpose)}</b><small>${h.esc(w(D, 'transform.from', { file: TF.doc.file, fn: writ.fn, from: writ.span[0], to: writ.span[1], revision: TF.doc.revision }))}</small>${tally(D, writ, h)}${bindings(D, s, h)}${run ? h.guide(GL.run, w(D, 'transform.onRun', { launch: W.fixture ?? run.launch }), w(D, 'transform.onRunAbout')) : ''}${h.camBar(D)}</div>`;
  return `<div class="fy-wcirc">${head}${h.canvas(`${X.targets.part}-${id}`, c.lay.w, c.lay.h, svg, TF.model.methods[writ.fn].purpose, W.part ?? '')}</div>`;
}
/** The SEJ the rules wrote, whole, in colour. @param {any} D @param {any} s @param {Parts} h */
function sejView(D, s, h) {
  const { TF, src, writ } = shown(D, s);
  return `<div class="fy-wsej"><p class="fy-q">${h.icon(GL.sej)} ${h.esc(w(D, 'transform.sej', { fn: writ.fn, revision: TF.doc.revision }))} <code>${h.esc(TF.doc.file)}</code></p><div class="fy-wcirc-h">${tally(D, writ, h)}</div>${h.json(D, src)}</div>`;
}

/** A run's verdict beside the original: the same, differing, or unverified (a call left unanswered). @param {any} r */
const verdictOf = (r) => (r.unverified ? 'unverified' : r.differences.length ? 'differs' : 'same');
/**
 * Compare: the original's page and the circuit's, each in a page of its own; a verdict on what each returned, changed and left; what reached
 * another kernel (or that nothing left the page); an unverified run as unverified, its page left blank; and the fixtures run before it, as history.
 * @param {any} D @param {any} s @param {Parts} h @param {any} tr @param {string} host @param {(a: string[][], l: string) => string} pageSvg @param {any} C @param {string} [call]
 */
function compareHtml(D, s, h, tr, host, pageSvg, C, call = '') {
  const X = D.workspace.doc, W = stateOf(X, s), TF = D.workspace.transform, v = verdictOf(tr);
  const frame = (/** @type {string} */ which, /** @type {string[][] | null} */ attrs) => `<figure class="fy-cframe"><figcaption>${h.icon(GL[which === 'original' ? 'original' : 'circuit'])}<span>${h.esc(w(D, `targets.${which}`))}</span></figcaption><div class="fy-pageframe${attrs ? '' : ' is-blank'}" style="--fy-page: ${h.esc(C.page.background)}">${attrs ? pageSvg(attrs, w(D, `targets.${which}`)) : `<p class="ed-note">${h.icon(GL.waiting)}<span>${h.esc(w(D, 'compare.unverifiedAt', { step: tr.unverified.step }))}</span></p>`}</div></figure>`;
  const verdict = tr.unverified
    ? h.guide(GL.waiting, `${w(D, 'compare.unverified')} · ${tr.unverified.step}`, w(D, 'compare.unverifiedAt', { step: tr.unverified.step }), 'tone-gold')
    : ['result', 'changes', 'attributes'].map((m) => { const d = tr.differences.find((/** @type {any} */ x) => x.member === m); return h.guide(d ? GL.differs : GL.same, `${w(D, `compare.${m}`)} · ${w(D, d ? 'compare.differs' : 'compare.same')}`, `${w(D, 'compare.original')} ${JSON.stringify(tr.original[m])}. ${w(D, 'compare.circuit')} ${JSON.stringify(tr.observed[m])}.`, d ? 'tone-red' : 'tone-green'); }).join('');
  // What left the page: each call a bound capability answered, with its request and answer, or that none did.
  const B = TF.doc.bindings.find((/** @type {any} */ b) => b.id === tr.binding);
  const calls = B?.kernel ? `<div class="fy-calls">${(tr.calls ?? []).length ? tr.calls.map((/** @type {any} */ c) => `<p>${h.icon(GL.kernel)}<b>${h.esc(c.provider)}</b><code>${h.esc(JSON.stringify(c.request))}</code><span>→</span><code>${h.esc(JSON.stringify(c.answer))}</code></p>`).join('') : `<p>${h.icon(GL.kernel)}<span>${h.esc(w(D, tr.unverified ? 'compare.noAnswer' : 'compare.noCalls', { kernel: D.cm.kernels.kernels.find((/** @type {any} */ k) => k.id === B.kernel)?.word ?? B.kernel }))}</span></p>`}</div>` : '';
  const before = (W.checked ?? []).slice(0, -1).filter((/** @type {string} */ id) => id !== W.fixture);
  const history = W.fixture && before.length ? `<div class="fy-hist"><small>${h.esc(w(D, 'compare.before'))}</small>${before.map((/** @type {string} */ id) => h.btn(`${X.targets.fixture}:${id}`, `${h.icon(verdictOf(TF.runs[id]) === 'same' ? GL.same : GL.differs)}<span>${h.esc(id)} · ${h.esc(w(D, `compare.${verdictOf(TF.runs[id])}`))}</span>`, 'fy-link')).join('')}</div>` : '';
  const title = W.fixture ? `<p class="fy-q">${h.icon(GL.test)} <b>${h.esc(W.fixture)}</b> ${h.esc(tr.says ?? '')}</p>` : '';
  return `<div class="fy-wrun fy-wcmp">${host}${title || call}<div class="fy-cframes">${frame('original', tr.original.attributes)}${frame('circuit', tr.observed?.attributes ?? null)}</div><div class="fy-verdict">${verdict}</div>${calls}${history}</div>`;
}

/** Every part of the transformed circuit the page draws, as press targets: on Work, while the circuit is on. @param {any} D @param {any} s @param {Parts} h */
export function workParts(D, s, h) {
  const X = D.workspace.doc, W = stateOf(X, s);
  if (!W || W.mode !== 'circuit' || !W.transformed?.[W.file] || !D.workspace.transform) return [];
  return h.laid(D, shown(D, s).id).lay.parts.map((/** @type {any} */ p) => `${X.targets.part}:${p.t}`);
}

/**
 * A part of the transformed circuit pressed: the SEJ behind it, the rule that wrote it with the lines it read, what it read and answered
 * on the run shown, and the steps that read it. Null when the press isn't a part of it.
 * @param {any} D @param {any} s @param {string} t @param {Parts} h
 */
export function workPart(D, s, t, h) {
  const X = D.workspace.doc, i = t.indexOf(':');
  if (!D.workspace?.transform || t.slice(0, i) !== X.targets.part) return null;
  const key = t.slice(i + 1), { TF, src, cr, run, writ } = shown(D, s), j = key.indexOf(':'), kind = key.slice(0, j), name = key.slice(j + 1);
  const step = kind === 'operation' ? src.steps.find((/** @type {any} */ x) => x.name === name) : null, oc = kind === 'variant' ? src.outcomes.find((/** @type {any} */ x) => x.id === name) : null;
  const credit = step ? cr[`operation:${name}`] : oc ? cr[`outcome:${name}`] : null;
  const E = D.surface.evidence, names = TF.circuits[shown(D, s).id].names;
  const title = step ? names[name] ?? name : oc ? oc.id : key, out = [];
  // First what a person checks: the lines it was written from, what it read and gave on the run, and the steps that read it; then the
  // rule that wrote it and its SEJ, whole.
  if (credit) {
    const [a, b] = credit.lines;
    out.push(`<div class="fy-ev"><p class="fy-q">${h.esc(E.lines)} <code>${h.esc(TF.doc.file)}</code></p><pre class="sej-out fy-evlines">${TF.lines.slice(a - 1, b).map((/** @type {string} */ l, /** @type {number} */ k) => `<i>${a + k}</i>${h.line(D, h.languageOf(D, TF.doc.file), l)}`).join('\n')}</pre></div>`);
  }
  if (step && run) {
    const reads = [...new Set(JSON.stringify(step.expression).match(/"path":"[^"]+"/g)?.map((x) => x.slice(8, -1).split('.')[0]) ?? [])];
    const valueOf = (/** @type {string} */ n) => { const st = run.lit.steps.find((/** @type {any} */ x) => x.op === n); return st ? ('value' in st ? st.value : st.answer ?? null) : run.given[n] ?? null; };
    const me = run.lit.steps.find((/** @type {any} */ x) => x.op === name);
    out.push(h.block(D, w(D, 'transform.values', { launch: run.launch }), { reads: Object.fromEntries(reads.map((n) => [n, valueOf(n)])), ...(me?.request ? { request: me.request } : {}), [me?.result === 'skip' ? 'skipped' : step.provider ? 'answered' : 'value']: me ? ('value' in me ? me.value : me.answer ?? null) : null }));
    const readers = src.steps.filter((/** @type {any} */ x) => x !== step && JSON.stringify(x.expression).includes(`"path":"${name}"`)).map((/** @type {any} */ x) => ({ step: x.name, line: cr[`operation:${x.name}`]?.lines?.[0] }));
    if (readers.length) out.push(h.block(D, w(D, 'transform.readers'), readers));
  }
  if (credit) {
    const rule = [...D.rules.statements, ...D.rules.calls, ...D.rules.expressions].find((/** @type {any} */ r) => r.id === credit.rule);
    out.push(h.block(D, w(D, 'transform.rule'), { rule: credit.rule, profile: credit.profile, since: credit.since, says: rule?.says ?? null, lines: credit.lines }, 'data/rules.json'));
  }
  if (step || oc) out.push(h.block(D, E.sej, step ?? oc, `${TF.doc.file} · ${writ.fn}()`));
  return { glyph: GL.circuit, title, sub: `${writ.fn}() · ${key}`, html: out.join('') };
}

/**
 * What the build that holds supplies to run, running: for a library, its consumer's page with its host (Stop, Restart), the call Run makes
 * with its arguments, the page as it renders now, and what the last launch observed; else the files the build wrote, by digest.
 * @param {any} D @param {any} s @param {Parts} h
 */
function preview(D, s, h) {
  const X = D.workspace.doc, A = artifactOf(D, X, s), d = /** @type {any} */ (A.done), C = projectOf(D, X).consumer, T = X.targets;
  if (C) {
    const a = /** @type {any} */ (argsOf(D, X, s)), pg = /** @type {any} */ (pageOf(D, X, s)), entry = d.run.emitted.find((/** @type {any} */ e) => e.path === C.entry);
    const host = `<div class="fy-host"><span class="chip tone-${pg.host === 'running' ? 'green' : 'info'}">${h.icon(GL.preview)}<span class="chip-w">${h.esc(w(D, `run.host.${pg.host}`))}</span></span>${h.btn(`${T.ran}:${d.i}`, `<code>${h.esc(C.entry)}</code><small>${h.esc(entry.digest.slice(0, 19))}…</small>`, 'fy-link', w(D, 'terminal.record'))}<small>${h.esc(w(D, 'run.page', { page: C.id, isolation: C.host.isolation }))}</small><span class="opts">${pg.host === 'running' ? h.btn(`${T.host}:stop`, `${h.icon(GL.exit)}<span>${h.esc(w(D, 'run.stop'))}</span>`, 'act', w(D, 'run.stopAbout')) : ''}${pg.restartable ? h.btn(`${T.host}:restart`, `${h.icon(GL.restart)}<span>${h.esc(w(D, 'run.restart'))}</span>`, 'act', w(D, 'run.restartAbout')) : ''}</span></div>`;
    const input = (/** @type {any} */ i) => i.kind === 'number'
      ? `<label class="fy-arg"><span>${h.esc(i.name)}</span><input class="fy-num" type="number" data-t="input:${h.esc(`${fieldOfRun(X, i.name)}`)}" data-form="${h.esc(fieldOfRun(X, i.name))}" value="${h.esc(a.args[i.name] ?? '')}" aria-label="${h.esc(i.name)}"></label>`
      : i.kind === 'target' ? `<span class="fy-arg"><span>${h.esc(i.name)}</span><span class="seg">${C.targets.map((/** @type {any} */ x) => h.btn(`${T.arg}:${i.name}:${x.id}`, `<code>${h.esc(x.id)}</code>`, `seg-b${a.args[i.name] === x.id ? ' on' : ''}`, w(D, x.finds ? 'run.finds' : 'run.findsNone', { target: x.id }))).join('')}</span></span>`
      : `<span class="fy-arg"><span>${h.esc(i.name)}</span><code>${h.esc(JSON.stringify(a.args[i.name]))}</code></span>`;
    const call = `<div class="fy-callbar"><code class="fy-op">${h.esc(a.op.export)}(</code>${a.op.inputs.map(input).join('<code>,</code>')}<code>)</code></div>`;
    /** The page as it renders with its element's attributes as given. @param {string[][]} attrs @param {string} label */
    const pageSvg = (attrs, label) => `<svg class="fy-pagev" viewBox="${h.esc(pg.viewBox)}" role="img" aria-label="${h.esc(label)}">${[...pg.marks, { tag: pg.element.tag, attributes: attrs }].map((/** @type {any} */ m) => `<${m.tag} ${m.attributes.map((/** @type {string[]} */ [k, v]) => `${h.esc(k)}="${h.esc(v)}"`).join(' ')}/>`).join('')}</svg>`;
    const svg = pageSvg(pg.element.attributes, w(D, 'run.pageLabel', { page: C.id }));
    const L = pg.last;
    // Circuit and Compare: the transformed selection's run on this launch's case, beside the original's, each in a page of its own.
    const ran = L ? L.target ?? X.run.first : null;
    const Wn = stateOf(X, s), sh = D.workspace.transform ? shown(D, s) : null;
    const tr = Wn.fixture && sh ? sh.run : L?.launch && ran !== X.run.first && sh ? Object.values(D.workspace.transform.runs).find((/** @type {any} */ r) => r.launch === L.launch.id && r.binding === sh.binding) ?? null : null;
    if (Wn.fixture && tr) return compareHtml(D, s, h, tr, host, pageSvg, C);
    if (L && ran !== X.run.first) {
      if (!stateOf(X, s).transformed?.[D.workspace.transform?.doc.file]) return `<div class="fy-wrun">${host}${call}${need(D, s, h, X.editor.modes.find((/** @type {any} */ m) => m.needs === 'transformed'))}</div>`;
      if (!tr) return `<div class="fy-wrun">${host}${call}<p class="ed-note">${h.icon(GL.note)}<span>${h.esc(w(D, 'compare.none'))}</span></p></div>`;
      const frame = (/** @type {string} */ which, /** @type {string[][]} */ attrs) => `<figure class="fy-cframe"><figcaption>${h.icon(GL[which === 'original' ? 'original' : 'circuit'])}<span>${h.esc(w(D, `targets.${which}`))}</span></figcaption><div class="fy-pageframe" style="--fy-page: ${h.esc(C.page.background)}">${pageSvg(attrs, w(D, `targets.${which}`))}</div></figure>`;
      const frames = ran === 'compare' ? `${frame('original', tr.original.attributes)}${frame('circuit', tr.observed.attributes)}` : frame('circuit', tr.observed.attributes);
      if (ran === 'compare') return compareHtml(D, s, h, tr, host, pageSvg, C, call);
      const verdict = ran === 'compare' ? `<div class="fy-verdict">${['result', 'changes', 'attributes'].map((m) => { const d = tr.differences.find((/** @type {any} */ x) => x.member === m); return h.guide(d ? GL.differs : GL.same, `${w(D, `compare.${m}`)} · ${w(D, d ? 'compare.differs' : 'compare.same')}`, `${w(D, 'compare.original')} ${JSON.stringify(tr.original[m])}. ${w(D, 'compare.circuit')} ${JSON.stringify(tr.observed[m])}.`, d ? 'tone-red' : 'tone-green'); }).join('')}</div>` : '';
      return `<div class="fy-wrun fy-wcmp">${host}${call}<div class="fy-cframes">${frames}</div>${verdict}</div>`;
    }
    const seen = !L ? `<p class="ed-note">${h.icon(GL.note)}<span>${h.esc(w(D, 'run.none'))}</span></p>`
      : !L.launch ? `<p class="ed-note">${h.icon(GL.note)}<span>${h.esc(w(D, 'run.notRecorded'))}</span></p>`
      : `<div class="fy-seen">${h.btn(`${T.launched}:${L.i}`, `${h.icon(GL.done)}<span>${h.esc(w(D, 'run.returned'))}</span><code>${h.esc(JSON.stringify(L.launch.observed.result))}</code>`, 'fy-link', w(D, 'run.record'))}<span class="fy-sk">${h.esc(w(D, 'run.changed'))}</span><code>${h.esc(L.launch.observed.changes.join(', ') || '—')}</code><span class="fy-sk">${h.esc(w(D, 'run.after'))}</span><code>${L.launch.observed.attributes.map((/** @type {string[]} */ [k, v]) => `${h.esc(k)}="${h.esc(v)}"`).join(' ')}</code><span class="fy-sk">${h.esc(w(D, 'run.logs'))}</span><span>${h.esc(L.launch.observed.logs.join(' ') || w(D, 'run.noLogs'))}</span></div>`;
    return `<div class="fy-wrun">${host}${call}<div class="fy-pageframe" style="--fy-page: ${h.esc(C.page.background)}">${svg}</div>${seen}</div>`;
  }
  return `<div class="fy-wart"><p class="fy-q">${h.icon(GL.artifact)} ${h.esc(w(D, 'needs.held.title'))} ${h.btn(`${X.targets.ran}:${d.i}`, `<code>${h.esc(d.task.command)}</code>`, 'fy-link', w(D, 'terminal.record'))}</p><p>${h.esc(w(D, 'needs.held.line'))}</p><ul class="fy-emit">${d.run.emitted.map((/** @type {any} */ e) => `<li>${h.icon(GL.emitted)}<code>${h.esc(e.path)}</code><small>${h.esc(e.digest.slice(0, 19))}… · ${e.bytes} B</small></li>`).join('')}</ul></div>`;
}

/** The panel under the editor: its tabs, and the tab on. @param {any} D @param {any} s @param {Parts} h */
function panel(D, s, h) {
  const X = D.workspace.doc, W = stateOf(X, s), T = X.targets, probs = problemsOf(D, X, s), tests = testsOf(D, X, s);
  const count = /** @type {Record<string, number>} */ ({ problems: probs.length, tests: tests?.cases.length ?? 0 });
  const tabs = X.panel.tabs.map((/** @type {any} */ x) => h.btn(`${T.panel}:${x.id}`, `${h.icon(GL[x.glyph])}<span>${h.esc(w(D, `panel.${x.id}`))}</span>${count[x.id] ? `<i class="fy-pc${x.id === 'problems' ? ' bad' : ''}">${count[x.id]}</i>` : ''}`, `seg-b${W.shown && W.panel === x.id ? ' on' : ''}`)).join('');
  const toggle = h.btn(`${T.panel}:`, h.icon(W.shown ? GL.collapsed : GL.expanded), 'tb icon-only', w(D, W.shown ? 'panel.hide' : 'panel.show'));
  const body = !W.shown ? '' : W.panel === 'terminal' ? terminal(D, s, h) : W.panel === 'problems' ? problems(D, s, h) : W.panel === 'output' ? output(D, s, h) : testsHtml(D, s, h);
  return `<section class="fy-bottom${W.shown ? '' : ' is-shut'}" aria-label="${h.esc(w(D, 'panel.label'))}"><header class="fy-ptabs"><div class="seg" role="tablist">${tabs}</div>${toggle}</header>${W.shown ? `<div class="fy-pbody">${body}</div>` : ''}</section>`;
}
/** @param {any} D @param {string} id @param {Parts} h */
const none = (D, id, h) => `<p class="ed-note">${h.icon(GL.note)}<span>${h.esc(w(D, `panel.empty.${id}`))}</span></p>`;
/** The terminal: the environment the tasks run in, then each command in its folder and what it printed. @param {any} D @param {any} s @param {Parts} h */
function terminal(D, s, h) {
  const X = D.workspace.doc, P = projectOf(D, X), lines = terminalOf(D, X, s);
  if (!lines.length) return none(D, 'terminal', h);
  const id = `<p class="fy-tid">${h.icon(GL.toolchain)}${P.toolchain.map((/** @type {any} */ t) => `<code>${h.esc(t.id)} ${h.esc(t.version)}</code>`).join('')}</p>`;
  const rows = lines.map((l) => l.kind === 'command' ? `<li class="fy-tcmd"><span class="fy-prompt">${h.esc(l.folder)}&gt;</span> <b>${h.esc(l.text)}</b> <small class="fy-trev">${h.esc(w(D, 'terminal.rev', { rev: l.rev }))}</small></li>` : l.kind === 'unrecorded' ? `<li class="fy-texit">${h.btn(`${X.targets.ran}:${l.ran}`, `${h.icon(GL.note)}<span>${h.esc(w(D, 'terminal.unrecorded'))}</span>`, 'fy-link', w(D, 'terminal.record'))}</li>` : l.kind === 'exit' ? `<li class="fy-texit ${l.exit === 0 ? 'ok' : 'bad'}">${h.btn(`${X.targets.ran}:${l.ran}`, `${h.icon(l.exit === 0 ? GL.done : GL.failed)}<span>${h.esc(w(D, 'terminal.exit', { code: l.exit }))}</span>`, 'fy-link', w(D, 'terminal.record'))}</li>` : `<li><code>${h.esc(l.text)}</code></li>`).join('');
  return `${id}<ol class="fy-term">${rows}</ol>`;
}
/** The problems of the last build on this revision, each a link to its line, with the fix the project holds for it. @param {any} D @param {any} s @param {Parts} h */
function problems(D, s, h) {
  const X = D.workspace.doc, list = problemsOf(D, X, s);
  if (!list.length) return none(D, 'problems', h);
  return `<ol class="fy-probs">${list.map((d, i) => `<li class="fy-prob ${d.severity}">${h.btn(`${X.targets.problem}:${i}`, `${h.icon(GL.problems)}<b>${h.esc(d.code)}</b><span>${h.esc(d.says)}</span><small>${h.esc(d.file)}:${d.line}${d.reported ? '' : ` · ${h.esc(w(D, 'problems.placed', { file: d.file }))}`}</small>`, 'fy-pline', w(D, 'problems.open', { file: d.file, line: d.line }))}${d.fix ? h.btn(`${X.targets.attach}:${d.fix.id}`, `${h.icon(GL.attach)}<span>${h.esc(w(D, 'problems.fix'))}</span>`, 'act', w(D, 'problems.fixAbout', { path: d.fix.path, as: d.fix.named.as, file: d.fix.named.file, line: d.fix.named.line })) : ''}</li>`).join('')}</ol>`;
}
/** The working copy's own log. @param {any} D @param {any} s @param {Parts} h */
function output(D, s, h) {
  const X = D.workspace.doc, lines = outputOf(D, X, s);
  if (!lines.length) return none(D, 'output', h);
  return `<ol class="fy-term">${lines.map((l) => l.kind === 'command' ? `<li class="fy-tcmd"><b>${h.esc(l.text)}</b></li>` : l.kind === 'attach' ? `<li class="fy-tattach">${h.icon(GL.attach)}<span>${h.esc(w(D, 'output.attached', { path: l.text }))}</span><small>${h.esc(String(l.digest).slice(0, 19))}…</small></li>` : `<li><code>${h.esc(l.text)}</code></li>`).join('')}</ol>`;
}
/** The last test run's cases. @param {any} D @param {any} s @param {Parts} h */
function testsHtml(D, s, h) {
  const X = D.workspace.doc, t = testsOf(D, X, s), W = stateOf(X, s), TF = D.workspace.transform;
  // A transformed selection's fixtures, each run as Compare when pressed: what it is, where it runs, and its verdict.
  const fx = TF && W.transformed?.[TF.doc.file] ? `<p class="fy-tsum">${h.icon(GL.circuit)}<span>${h.esc(w(D, 'fixtures.title'))}</span></p><ol class="fy-tests">${TF.fixtures.map((/** @type {string} */ id) => { const r = TF.runs[id], v = verdictOf(r); return `<li class="${v === 'same' ? 'ok' : 'bad'}">${h.btn(`${X.targets.fixture}:${id}`, `${h.icon(v === 'same' ? GL.same : GL.differs)}<span>${h.esc(id)}</span><small>${h.esc(w(D, `bindings.${r.binding}`))}${r.planted ? ` · ${h.esc(w(D, 'fixtures.planted'))}` : ''} · ${h.esc(w(D, `compare.${v}`))}</small>`, `fy-link${W.fixture === id ? ' on' : ''}`, r.says ?? w(D, 'fixtures.about'))}</li>`; }).join('')}</ol>` : '';
  if (!t) return fx || none(D, 'tests', h);
  const passed = t.cases.filter((/** @type {any} */ c) => c.passed).length;
  return `<p class="fy-tsum">${h.btn(`${X.targets.ran}:${t.done.i}`, `${h.icon(passed === t.cases.length ? GL.done : GL.failed)}<span>${h.esc(w(D, 'tests.summary', { passed, n: t.cases.length }))}</span>`, 'fy-link', w(D, 'terminal.record'))}</p><ol class="fy-tests">${t.cases.map((/** @type {any} */ c) => `<li class="${c.passed ? 'ok' : 'bad'}">${h.icon(c.passed ? GL.done : GL.failed)}<span>${h.esc(c.name)}</span><small>${h.esc(c.file)}:${c.line}</small></li>`).join('')}</ol>${fx}`;
}

/** The status line: what will run and where. @param {any} D @param {any} s @param {Parts} h */
function status(D, s, h) {
  const X = D.workspace.doc;
  const word = (/** @type {any} */ x) => {
    if (x.id === 'copy') return w(D, `copies.${x.value}`);
    if (x.id === 'changes') return x.value.unsaved || x.value.changed ? w(D, 'status.changes', x.value) : w(D, 'status.clean');
    if (x.id === 'location') return w(D, `status.location.${x.value ?? 'none'}`);
    if (x.id === 'artifact') return w(D, `status.artifact.${x.value}`);
    if (x.id === 'target') return w(D, `targets.${x.value}`);
    return String(x.value);
  };
  return `<footer class="fy-wstatus">${statusOf(D, X, s).map((x) => h.btn(x.target, `${h.icon(GL[x.glyph])}<span>${h.esc(word(x))}</span>`, `fy-sitem${x.tone ? ` tone-${x.tone}` : ''}${s.focus === x.target ? ' on' : ''}`, w(D, `status.about.${x.id}`))).join('')}</footer>`;
}

/** The glyph of the area a file is placed in, as the explorer draws it. @param {any} D @param {string} p */
const areaGlyph = (D, p) => projectOf(D, D.workspace.doc).areas.find((/** @type {any} */ a) => new RegExp(a.match).test(p))?.glyph ?? GL.folder;

/**
 * What a workspace press shows in the sidebar: the record it is drawn from, at its pointer, whole → { glyph, label, title, pointer,
 * members }, or null when the press isn't the workspace's. @param {any} D @param {any} s @param {string} t
 */
export function workRecord(D, s, t) {
  const X = D.workspace.doc, r = recordOf(D, X, s, t);
  if (!r) return null;
  const K = D.surface.work.records[r.kind];
  return { glyph: K.glyph, label: K.label, title: r.title, pointer: r.pointer, members: r.members };
}

/**
 * An agent's evidence about the project: a file's lines in colour, the commit, a build's emitted file, the environment file it holds.
 * @param {any} D @param {any} e @param {Parts} h
 */
export function workEvidence(D, e, h) {
  const X = D.workspace?.doc;
  if (!X || !String(e.kind).startsWith('work-')) return null;
  const P = projectOf(D, X), K = D.surface.evidence.kinds[e.kind], doc = fill(X.record.project, { id: P.id });
  const head = (/** @type {Record<string, any>} */ v, /** @type {string} */ at) => `<p class="fy-q">${h.icon(K.glyph)} ${h.esc(fill(K.label, v))} <code>${h.esc(`${doc} ${at}`)}</code></p>`;
  if (e.kind === 'work-lines') {
    const k = P.repository.kept.find((/** @type {any} */ x) => x.path === e.file), lines = k.text.split('\n').slice(e.first - 1, e.last);
    return `<div class="fy-ev">${head(e, `/repository/kept/${P.repository.kept.indexOf(k)}`)}<pre class="sej-out fy-evlines">${lines.map((/** @type {string} */ l, /** @type {number} */ i) => `<i>${e.first + i}</i>${h.line(D, h.languageOf(D, e.file), l)}`).join('\n')}</pre></div>`;
  }
  if (e.kind === 'work-commit') return `<div class="fy-ev">${head(e, '/repository')}${h.json(D, { commit: P.repository.commit, message: P.repository.message, author: P.repository.author, committed: P.repository.committed })}</div>`;
  if (e.kind === 'work-emitted') {
    const run = P.runs.find((/** @type {any} */ r) => r.id === e.run), f = run.emitted.find((/** @type {any} */ x) => x.path === e.path), text = D.workspace.emitted[f.kept] ?? '';
    return `<div class="fy-ev">${head({ ...e, exit: run.exit }, `/runs/${P.runs.indexOf(run)}/emitted/${run.emitted.indexOf(f)}`)}<pre class="sej-out fy-evlines">${text.split('\n').slice(0, e.lines).map((/** @type {string} */ l, /** @type {number} */ i) => `<i>${i + 1}</i>${h.line(D, h.languageOf(D, e.path), l)}`).join('\n')}</pre></div>`;
  }
  if (e.kind === 'work-environment') {
    const x = P.environment.find((/** @type {any} */ v) => v.id === e.id);
    return `<div class="fy-ev">${head({ ...e, path: x.path }, `/environment/${P.environment.indexOf(x)}`)}${h.json(D, { path: x.path, named: x.named, digest: x.digest, text: JSON.parse(x.text) })}</div>`;
  }
  return null;
}

/** The runs done, for a scene's checks. @param {any} D @param {any} s */
export const workDone = (D, s) => doneOf(D, D.workspace.doc, s);
