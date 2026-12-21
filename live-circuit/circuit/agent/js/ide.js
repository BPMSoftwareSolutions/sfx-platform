// @ts-check
/**
 * The IDE in the coding agent's project (Frontend kernel › Project, decision 15), pure as js/frontend.js is: a state and the data in, HTML out. Three linked views of one project: its
 * source (a file tree, tabs, an editor in colour, the diff), its circuit (the board every verification stands on: the fixtures above it, the
 * ties on its parts) and its preview (the UI that revision draws, pressed as a person presses it). Any of them leads to the other two: a
 * line shows the parts it wrote, a part goes back to its line across files, and a press in the preview shows the way it went, hop by hop.
 *
 * Any view can be given the whole screen (wide) and put back: the preview goes on running there, its fixtures above it and the way its last
 * press went below; the circuit keeps its checks
 * and a part's SEJ beside it; the bar and the agent stay where they are.
 *
 * The files are a draft, and only a revision runs: its circuits by digest (js/project.js). The preview, the board's run and the trace stay on
 * the revision last run until another is, so a person always knows which circuit drew the UI. Every word is data/ide.json's, every project
 * project's (agent/frontend/contracts/project.schema.json), and nothing here names one. The draft is read by the estate's reading, never
 * here: js/project.js holds what it answered, by the draft it read.
 *
 *   ideInitial(D, scene) · ideApply(D, s, k, id, t) · ideBegin(D, s, beat) · ideType(D, s, t, text, append) · ideTargets(D, S, out)
 *   ideVia(D, S, t) · ideSteps(D, S) · ideBar(D, S) · ideScreen(D, S) · ideDock(D, S) · here(D, S) · boardOf(D, S) · circuitFor(D, P, src)
 *   ideSej(D, S, 'one'|'all')   the SEJ the board shows, as a file to download
 *   scenarioBoardHtml(D, S) · scenariosOf(D, S) · scenarioShown(D, S) · altOf(D, S) · scenarioDecision(D, S, accept) · scenarioProposal(D, S, doc) · ideChecking(S, run) · ideSeen(D, S, fixture, report)
 *                               the project's scenarios on the board (docs/frontend-kernel/project-scenarios.md)
 */
import { circuitDocOfSej } from '../../sej/js/from-sej.js';
import { stripOfSources, stripHtmlOf } from '../../sej/js/sej-strip.js';
import { sha256, canonical } from '../../sej/js/declaration.js';
import { fill } from '../../sej/js/model.js';
import { icon } from '../../workbench/js/lens.js';
import { editOf as editIn, inlineOf as inlineIn, paintOf, valuesOf, languageOf } from './syntax.js';
import { tiedCircuit as tiedOf, tieout, fixtureStrip as stripOf, tieStyle as styleOf, runLights } from './board.js';
import { ruled, tiesOfRun, stillOf } from './ties.js';
import { uiHtml } from '../../kernel/js/embodied.js';
import { framesOf, segmentsOf, pageAt, partsOf } from './playback.js';
import { SCENARIOS, readScenarios, eventSourceOf } from './scenarios.js';
import { scenarioVerificationOf, variantStandingOf } from '../../sej/js/verify-scenario.js';
import dispositions from '../../sej/data/dispositions.json' with { type: 'json' };
import { contracts as held } from './data.js';
import { readProject, runApp, provenOf, says, drewOf, uiOf, hopsOf, actsSincePress, answeredBy, partsAt, formsOf, diffLines, admissionOf, operationOf, actOf, sourceRun, composed, opensAt, DECLARED } from './project.js';

/** @param {any} v */
const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** @param {string} t @param {string} inner @param {string} [cls] @param {string} [label] @param {boolean} [off] */
const btn = (t, inner, cls = '', label = '', off = false) => `<button type="button" class="${cls}" data-t="${esc(t)}"${label ? ` aria-label="${esc(label)}" title="${esc(label)}"` : ''}${off ? ' disabled' : ''}>${inner}</button>`;
/** A glyph that guides: the shared chip with its popup, on hover or keyboard focus, themed, with no script. @param {string} g @param {string} title @param {string} [about] @param {string} [cls] @param {string} [t] */
const guide = (g, title, about = '', cls = '', t = '') => `<span class="chips fk-g"><span class="chip ${cls}" tabindex="0" aria-label="${esc(title)}"${t ? ` data-t="${esc(t)}"` : ''}>${icon(g)}<span class="chip-w">${esc(title)}</span><span class="pop" role="tooltip"><b>${esc(title)}</b>${about ? `<span>${esc(about)}</span>` : ''}</span></span></span>`;
/** Text in colour, by the app's one renderer: a file's in the language its name says, a value's in the values language. @param {any} D @param {string | null} file @param {string} text */
const paint = (D, file, text) => paintOf(D.languages, (file && languageOf(D.languages, file)) || valuesOf(D.languages), text);
/** An editor in colour over a file's text. @param {any} D @param {string} file @param {string} text @param {string} attrs */
const editOf = (D, file, text, attrs) => editIn(D.languages, languageOf(D.languages, file) || valuesOf(D.languages), text, attrs);
/** A value inline, in colour. @param {any} D @param {any} v */
const inlineOf = (D, v) => inlineIn(D.languages, v);
const inline = (v) => (Array.isArray(v) ? `[${v.map(inline).join(', ')}]` : v && typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${inline(x)}`).join(', ')} }` : JSON.stringify(v));
/**
 * JSON folded to a width, so a step stands whole in its pane: a value inline where it fits, else one member to a line, an operation's op kept on
 * the line that opens it and each closing brace on the line it closes. Still JSON, painted by the one renderer.
 * @param {any} v @param {number} width @param {string} [ind] @param {string} [lead] @returns {string[]}
 */
export function fold(v, width, ind = '', lead = '') {
  const one = `${ind}${lead}${inline(v)}`;
  if (one.length <= width || !v || typeof v !== 'object') return [one];
  const arr = Array.isArray(v), xs = arr ? v.map((x) => ['', x]) : Object.entries(v).map(([k, x]) => [`${JSON.stringify(k)}: `, x]);
  // An object of one member that isn't an operation opens its member on its own line, so a binding reads as one.
  if (!arr && xs.length === 1 && typeof v.op !== 'string') { const sub = fold(xs[0][1], width, ind, `${lead}{ ${xs[0][0]}`); sub[sub.length - 1] += ' }'; return sub; }
  const head = !arr && typeof v.op === 'string' ? xs.shift() : null;
  if (!xs.length) return [one];
  const lines = [`${ind}${lead}${arr ? '[' : '{'}${head ? ` ${head[0]}${JSON.stringify(head[1])},` : ''}`];
  xs.forEach(([k, x], i) => { const sub = fold(x, width, `${ind}  `, k); sub[sub.length - 1] += i < xs.length - 1 ? ',' : ` ${arr ? ']' : '}'}`; lines.push(...sub); });
  return lines;
}

/** What a board's tie-out counts: the ties reached and matched, different, and waiting. @param {any} M */
function summaryOf(M) {
  const out = { total: 0, matched: 0, different: 0, waiting: 0 };
  for (const t of M.ties) { if (t.off) continue; out.total++; if (!t.reached) out.waiting++; else if (t.same) out.matched++; else out.different++; }
  return out;
}
/** What the shared board (js/board.js) draws a project's board with: its words, the engine's drawing and the view's parts. @param {any} D @param {any} S @param {any} M */
const drawnWith = (D, S, M) => ({ W: M.W, words: D.surface, width: D.look.board.width, tie: S.tie, at: S.fxAt, idle: '', summary: summaryOf(M), ui: { esc, icon, guide, fill },
  draw: (/** @type {any} */ b, /** @type {Map<string, string>} */ lights) => {
    const sel = b.sel && b.lay.parts.some((/** @type {any} */ p) => p.t === b.sel) ? b.sel : null;
    // The board may be showing a retained run while the draft has moved. Use the sources chosen for this drawing.
    const inspect = () => {
      const { B, P } = here(D, S);
      return { source: b.src, world: B.sources, kernels: P.kernels, kernel: D.kernel.kernel.id };
    };
    return D.E.drawCircuit(b.lay, { D: D.E.D, c: b.doc, cap: b.id, inspect, sel, related: sel ? new Set([sel, ...b.lay.wires.filter((/** @type {any} */ w) => w.from === sel || w.to === sel).flatMap((/** @type {any} */ w) => [w.from, w.to])]) : new Set(), lights });
  } });
/** @param {any} D @param {any} S @param {any} M @param {Map<string, string>} _lights */
const tiedCircuit = (D, S, M, _lights) => tiedOf(M, drawnWith(D, S, M));
/** @param {any} D @param {any} S @param {any} M */
const fixtureStrip = (D, S, M) => stripOf(M, drawnWith(D, S, M));
/** @param {any} D @param {any} S @param {any} M */
const tieoutHtml = (D, S, M) => tieout(M, drawnWith(D, S, M));
/** @param {string} q @param {any[]} ties */
const tieStyle = (q, ties) => styleOf({ q, ties });

const short = (/** @type {string} */ d) => `${d.slice(7, 15)}…`;
const last = (/** @type {string} */ p) => p.split('/').at(-1) ?? p;

// ------------------------------------------------------------------ state

/** A scene's project opened: its files as they're kept, nothing run. @param {any} D @param {any} scene */
export function ideInitial(D, scene) {
  if (!scene.project) return null;
  const P = D.projects[scene.project];
  return { project: P.id, files: P.texts, opened: P.texts, good: P.texts, was: null, history: [], open: [P.open], tab: P.open, diff: false, source: null, part: null, hit: null, hop: null, act: null, side: 'draft', pane: 'checks', wide: null, revs: [], run: null, fixtures: P.fixtures.filter((/** @type {any} */ f) => !f.added).map((/** @type {any} */ f) => f.id), receipt: null, turns: [], found: null, alt: null, scenario: null, op: null, bind: 0, seen: {}, checking: null };
}

/** @type {WeakMap<any, any>} */
const ctxs = new WeakMap();
/**
 * Everything a screen draws from a state, worked out once for it: the draft's reading (and the last one that could be read), the revision run
 * with its UI, the side the board shows, the source and the part open, the act shown, and what holds. @param {any} D @param {any} S
 */
export function here(D, S) {
  const I = S.ide, was = ctxs.get(I);
  if (was) return was;
  const P = D.projects[I.project], R = readProject(D, P, I.typing ? I.good : I.files), G = R.ok ? R : readProject(D, P, I.good);
  // A draft no reading has answered yet (none kept for it, or the catalogue reads no project yet): its files and why, nothing run.
  if (!G.ok) {
    const none = { ...R, sources: {}, places: [], effects: [], imports: [], holes: [], trace: {} }, nothing = { runs: [], properties: [], findings: [] };
    const out = { P, R: R.ok ? R : none, G: none, B: none, files: I.files, rev: null, RR: null, same: false, side: 'draft', fx: null, app: null, act: null, run: null, proven: nothing, draft: nothing, source: null, changed: false, unread: true };
    ctxs.set(I, out);
    return out;
  }
  const rev = I.run ? I.revs[I.run.rev] : null, RR = rev ? readProject(D, P, rev.files) : null;
  const same = !!RR && R.ok && RR.digest === R.digest, side = RR && I.side === 'run' ? 'run' : 'draft';
  const B = side === 'run' ? /** @type {any} */ (RR) : G, files = side === 'run' ? rev.files : R.ok && !I.typing ? I.files : I.good;
  const fx = !I.run || I.run.page ? null : I.run.live ? { id: 'live', label: D.ide.board.live, given: P.live.given, answers: P.live.answers, do: P.live.do, expect: { source: P.live.source, outcome: null } } : P.fixtures.find((/** @type {any} */ f) => f.id === I.run.fixture);
  const app = fx ? runApp(D, P, RR, fx, I.run.presses) : null;
  const proven = B.page ? { runs: [], properties: [], findings: [] } : provenOf(D, P, B, I.fixtures), draft = B === G || G.page ? proven : provenOf(D, P, G, I.fixtures);
  const first = P.fixtures[0]?.expect.source ?? null, source = I.source && B.sources[I.source] ? I.source : first && B.sources[first] ? first : B.places.at(-1)?.source ?? null;
  // The board is lit by the run only where it shows the circuit that ran: the revision's, or a draft that reads as the same one.
  const lit = !!app && (side === 'run' || same), act = lit ? (I.act != null ? app.acts[I.act] : actOf(app, source)) : null;
  const out = { P, R, G, B, files, rev, RR, same, side, fx, app, act, run: act ? sourceRun(act, source) : null, proven, draft, source, changed: !!rev && !same };
  ctxs.set(I, out);
  return out;
}

/** The revision the board's circuits are, or null for a draft no run has made one of. @param {any} S @param {any} c */
const revisionShown = (S, c) => S.ide.revs.find((/** @type {any} */ r) => r.digest === c.B.digest) ?? null;
/**
 * The SEJ the board shows, as a file to download: one circuit, the one shown, as the SEJ source the reading wrote; or every circuit of the
 * side shown, each module's written SEJ as the preview runs it (a project with no page: its written app, shape and circuits). Null where no
 * reading has answered the draft. Built from what the page holds: it reads nothing and admits nothing.
 * @param {any} D @param {any} S @param {'one' | 'all'} which @returns {{ file: string, text: string } | null}
 */
export function ideSej(D, S, which) {
  const c = here(D, S);
  if (c.unread) return null;
  const json = (/** @type {any} */ v) => `${JSON.stringify(v, null, 1)}\n`;
  if (which === 'one') { const src = c.source ? c.B.sources[c.source] : null; return src ? { file: `${c.source}.sej.json`, text: json(src) } : null; }
  const rev = revisionShown(S, c), side = rev ? `revision-${rev.n}` : 'draft';
  const what = c.B.page ? { modules: c.B.page.modules } : { written: { app: c.B.app, original: c.B.shape, sources: c.B.sources } };
  return { file: `${c.P.slug ?? c.P.id}.${side}.sej.json`, text: json({ project: c.P.name, side, digest: c.B.digest, ...what }) };
}

/** The circuits one reading has that another hasn't, or has differently. @param {any} a @param {any} b @returns {string[]} */
const changedIn = (a, b) => [...new Set([...Object.keys(b.sources ?? {}), ...Object.keys(a?.sources ?? {})])].filter((id) => canonical(b.sources?.[id] ?? null) !== canonical(a?.sources?.[id] ?? null));
/** The files changed by a hand or the agent: the draft read again, the board on a circuit the change reached, what was kept for the change and for undo. @param {any} D @param {any} I @param {Record<string, string>} files @param {string} tab */
function edited(D, I, files, tab) {
  const P = D.projects[I.project], R = readProject(D, P, files), rev = I.run ? I.revs[I.run.rev] : null;
  const ran = rev ? readProject(D, P, rev.files).digest : null, hit = R.ok ? changedIn(readProject(D, P, I.good), R).filter((id) => R.sources[id]) : [], source = hit.length && !hit.includes(I.source) ? hit[0] : I.source;
  return { ...I, source, files, good: R.ok ? files : I.good, was: I.good, history: [...I.history, I.files], tab, open: [...new Set([...I.open, tab])].filter((x) => x in files), side: R.ok && R.digest === ran ? 'run' : 'draft', part: null, hit: null, hop: null, act: null, found: null, pane: 'change' };
}
/** One edit made to the files: a file written whole, or one place in it found and replaced. @param {Record<string, string>} files @param {any} e */
function edit(files, e) {
  if (e.write) return { ...files, [e.file]: `${e.write.join('\n')}\n` };
  if (e.drop) { const { [e.file]: _, ...rest } = files; return rest; }
  const text = files[e.file] ?? '', find = e.find.join('\n');
  if (text.split(find).length !== 2) throw new Error(`${e.file}: the edit's place is there ${text.split(find).length - 1} times: ${find.slice(0, 80)}`);
  return { ...files, [e.file]: text.replace(find, () => e.put.join('\n')) };
}
/** @param {any} D @param {any} S */
function githubHtml(D, S) {
  const W = D.ide.github, state = D.github ?? {};
  if (!D.places || (S.ide && !state.open)) return '';
  const busy = state.busy || D.making === true, off = busy ? ' disabled' : '';
  const field = (/** @type {string} */ key, /** @type {string} */ label) =>
    `<input type="${key === 'repoUrl' ? 'url' : 'text'}" autocomplete="off" spellcheck="false" data-form="${key}" value="${esc(S.form[key] ?? '')}" placeholder="${esc(label)}" aria-label="${esc(label)}"${off}>`;
  const message = state.error ? W[state.error] ?? fill(W.failed, { code: state.error }) : state.message;
  const run = state.run ? `<a href="/circuit/run-analysis?run=${encodeURIComponent(state.run)}">${esc(W.run)}</a>` : '';
  return `<section class="fk-github" aria-label="${esc(W.label)}">
    <p>${esc(W.hint)}</p>
    <div>${field('repoUrl', W.label)}${field('repoEntry', W.entry)}${btn('github:run', icon('play') + esc(W.go), 'act primary', W.go, busy)}</div>
    <label><input type="checkbox" data-form="repoReuse"${S.form.repoReuse === false ? '' : ' checked'}${off}>${esc(W.reuse)}</label>
    ${message ? `<p class="${state.error ? 'is-error' : ''}" role="${state.error ? 'alert' : 'status'}">${esc(message)} ${run}</p>` : ''}
  </section>`;
}

/** @param {any} D @param {any} P */
function originHtml(D, P) {
  const g = P.github, W = D.ide.github;
  if (!g) return '';
  const label = fill(W.origin, { owner: g.organization, repo: g.repository, commit: g.commit.slice(0, 8) });
  const caller = g.pageFrom ? ' · ' + fill(W.caller, { entry: P.entry }) : '';
  return `<p class="fk-added fk-origin"><a href="/circuit/run-analysis?run=${encodeURIComponent(g.inventory)}" title="${esc(g.commit)}">${esc(label)}</a>${esc(caller)}</p>`;
}

/** Files added together, the person's own from this device: one change, so Undo takes them all back. The one that reads as a start (main, index or app) opens, else the first. @param {any} D @param {any} S @param {Record<string, string>} added */
export function ideAdd(D, S, added) {
  const names = Object.keys(added), I = S.ide, tab = names.find((f) => /(^|\/)(main|index|app)\.m?[jt]s$/i.test(f)) ?? names.find(code) ?? names[0];
  return names.length ? { ...S, ide: edited(D, I, { ...I.files, ...added }, tab) } : S;
}
/** Whether what was written is kept in the project; what isn't is a press that keeps it. @param {any} D */
const keptHtml = (D) => { const k = D.keeping; if (!k) return ''; const inner = `${icon(k.state === 'saved' ? 'check' : k.state === 'failed' ? 'alert' : 'stopwatch')}<span>${esc(k.words)}</span>`; return k.state === 'failed' ? `<button type="button" class="fk-kept is-failed" data-t="keep:again" title="${esc(k.why ?? k.words)}">${inner}</button>` : `<small class="fk-kept is-${esc(k.state)}" title="${esc(k.words)}">${inner}</small>`; };
/** The person's own files, picked one by one or as a folder. @param {any} D @param {string} cls @param {boolean} worded */
const addsHtml = (D, cls, worded) => (!D.adds ? '' : [['files', 'clip'], ['folder', 'folder-plus']].map(([k, g]) => btn(`add:${k}`, `${icon(g)}${worded ? `<span>${esc(D.ide.tree.add[k])}</span>` : ''}`, cls, D.ide.tree.add[k])).join(''));
/** The files with each edit folded over them in order: the draft, from what a project holds and its edit lines. @param {Record<string, string>} files @param {any[]} edits */
export const foldEdits = (files, edits) => edits.reduce(edit, files);
/** A beat begins: the agent's edits land in the files, and any fixture it adds. @param {any} D @param {any} s @param {any} b */
export function ideBegin(D, s, b) {
  let I = s.ide;
  if (b.edits) {
    const was = I.files, files = b.edits.reduce(edit, I.files), tab = b.edits.at(-1).file;
    I = edited(D, I, files, tab in files ? tab : I.tab);
    const wrote = [...new Set(b.edits.map((/** @type {any} */ e) => e.file))].map((f) => { const d = diffLines(was[f] ?? '', files[f] ?? ''); return { file: f, added: d.filter((x) => x.k === '+' && x.text).length, removed: d.filter((x) => x.k === '-' && x.text).length }; });
    const put = diffLines(was[I.tab] ?? '', files[I.tab] ?? '').find((x) => x.k === '+' && x.text);
    I = { ...I, hit: put?.b && was[I.tab] !== undefined ? { file: I.tab, line: put.b } : null, turns: [...I.turns, { by: b.by ?? 'you', says: b.note ?? b.say, wrote }] };
  } else if (b.note) I = { ...I, turns: [...I.turns, { by: b.by ?? 'you', says: b.note }] };
  if (b.fixtures) I = { ...I, fixtures: [...I.fixtures, ...b.fixtures] };
  return { ...s, ide: I };
}
/**
 * What a person types: into a line of the editor (a scene's: the line's new text, or lines put in after it), or the editor whole; null for any
 * other field. While a scene's line is still being typed, only the editor shows it: the board keeps what it last read.
 * @param {any} D @param {any} s @param {string} t @param {string} text @param {{ append?: boolean, typing?: boolean }} [o]
 */
export function ideType(D, s, t, text, o = {}) {
  const [k, file, line] = t.split(':');
  if (k === 'code') return text === s.ide.files[file] ? s : { ...s, ide: { ...edited(D, s.ide, { ...s.ide.files, [file]: text }, file), pane: s.ide.pane === 'sej' ? 'change' : s.ide.pane } };
  if (k !== 'at') return null;
  const lines = s.ide.files[file].split('\n'), n = Number(line);
  lines.splice(o.append ? n : n - 1, o.append ? 0 : 1, ...text.split('\n'));
  const files = { ...s.ide.files, [file]: lines.join('\n') };
  return { ...s, ide: o.typing ? { ...s.ide, files, tab: file, hit: { file, line: o.append ? n + 1 : n }, typing: true } : { ...edited(D, s.ide, files, file), hit: { file, line: o.append ? n + 1 : n } } };
}

/** The line of the draft a place in the files the board shows stands at now, or null where the draft took it out. @param {any} D @param {any} S @param {string} file @param {number} line */
function lineNow(D, S, file, line) {
  const c = here(D, S), a = c.files[file], b = S.ide.files[file];
  return a === b ? line : diffLines(a ?? '', b ?? '').find((x) => x.a === line)?.b ?? null;
}
/** The line a hop of the last press was written at: what it drew is credited to the one statement that drew it. @param {any} D @param {any} S @param {any} h */
function lineOfHop(D, S, h) {
  const c = here(D, S), I = S.ide;
  const drew = h.kind === 'draw' || h.kind === 'shows' ? drewOf(D, c.P, c.rev.files, c.fx, I.run.presses, h.act) : null;
  // A press is credited to the line that listened for it, and so is what that line alone kept.
  const act = c.app.acts[h.act], heard = Object.values(c.RR.trace).flat().find((/** @type {any} */ f) => f.form === 'draw:listen' && f.port === act.port && f.file) ?? null;
  return /^(event|entered)$/.test(h.kind) && heard ? heard : drew ?? mainOf(formsOf(c.RR, h.source, h.part)) ?? (h.kind === 'state' ? heard : null);
}
/** The line that says a part plainest: the package's call, then an element put on the page, then the first line the part was read from. @param {any[]} forms */
const mainOf = (forms) => { const fs = forms.filter((f) => f.file); return fs.find((f) => f.by === 'binding') ?? fs.findLast((f) => f.form === 'draw:append' || f.form === 'draw:replace') ?? fs[0] ?? null; };
/** A part opened: the board on it, and the editor at the line that wrote it, in whichever file. @param {any} D @param {any} s @param {string} source @param {string} part @param {any} [at] the form to open at, where it's known */
function openPart(D, s, source, part, at) {
  const c = here(D, s), main = at ?? mainOf(formsOf(c.B, source, part));
  const line = main ? lineNow(D, s, main.file, main.line) : null;
  return { ...s.ide, source, part, hit: main && line ? { file: main.file, line } : null, tab: main && line ? main.file : s.ide.tab, open: main && line ? [...new Set([...s.ide.open, main.file])] : s.ide.open };
}
/** The draft run: a revision of its own where its circuits are new, else the one it reads as. @param {any} D @param {any} I @param {any} run */
function ranAs(D, I, run) {
  const P = D.projects[I.project], R = readProject(D, P, I.files);
  let i = I.revs.findIndex((/** @type {any} */ r) => r.digest === R.digest);
  const revs = i >= 0 ? I.revs.map((/** @type {any} */ r, /** @type {number} */ j) => (j === i ? { ...r, files: I.files } : r)) : [...I.revs, { n: P.revision + I.revs.length, digest: R.digest, files: I.files }];
  if (i < 0) i = revs.length - 1;
  return { ...I, revs, run: { ...run, rev: i }, side: 'run', part: null, hit: null, hop: null, act: null, found: null };
}
/** A press that runs: it plays on the board, and lands at once while the preview has the screen, since nobody sees the board play. */
const press = (/** @type {any} */ s, /** @type {any} */ ide) => { s.ide = ide; s.play = ide.wide === 'prev' ? null : 'ide'; s.tie = null; return true; };

/** A press on the IDE. @param {any} D @param {any} s @param {string} k @param {string} id @param {string} t @returns {boolean} whether it was the IDE's */
export function ideApply(D, s, k, id, t) {
  const I = s.ide;
  if (!I) return false;
  if (k === 'zoom' || k === 'sej') return true;
  if (t === 'view:ide') { s.screen = 'ide'; return true; }
  if (t === 'ask:go') { if (s.form.ask) { s.ide = { ...I, turns: [...I.turns, { by: 'you', says: s.form.ask }] }; s.form = { ...s.form, ask: '' }; } s.asked = true; return true; }
  if (s.screen !== 'ide') return false;
  const P = D.projects[I.project];
  if (k === 'wide') { s.ide = { ...I, wide: I.wide === id ? null : id }; return true; }
  if (k === 'tab' || k === 'tree') { s.ide = { ...I, tab: id, open: [...new Set([...I.open, id])], hit: I.hit?.file === id ? I.hit : null }; return true; }
  if (k === 'shut') { const open = I.open.filter((/** @type {string} */ x) => x !== id); s.ide = { ...I, open, tab: I.tab === id ? open.at(-1) : I.tab }; return true; }
  if (t === 'start:declare') { const entry = I.tab && code(I.tab) ? I.tab : Object.keys(I.files).filter(code)[0]; if (entry && !(DECLARED in I.files)) s.ide = edited(D, I, { ...I.files, [DECLARED]: `${JSON.stringify({ id: P.slug ?? P.id, entry, examples: {} }, null, 1)}\n` }, DECLARED); return true; }
  if (t === 'new:go') { const f = s.form.file || (Object.keys(I.files).some(code) ? '' : D.ide.start.file); if (f && !(f in I.files)) { s.ide = edited(D, I, { ...I.files, [f]: '\n' }, f); s.form = { ...s.form, file: '' }; } return true; }
  if (k === 'drop') { const { [id]: _, ...files } = I.files; s.ide = edited(D, I, files, I.tab === id ? P.entry : I.tab); return true; }
  if (t === 'diff') { s.ide = { ...I, diff: !I.diff }; return true; }
  if (t === 'undo') { const files = I.history.at(-1); s.ide = { ...edited(D, I, files, I.tab in files ? I.tab : P.entry), history: I.history.slice(0, -1) }; s.tie = null; return true; }
  if (k === 'at') {
    const [file, line, col] = id.split(':'), c = here(D, s), side = c.side === 'run' && !c.same && c.files[file] !== I.files[file] ? 'draft' : c.side;
    const B = side === 'draft' ? c.G : c.B, found = partsAt(B, { file, line: Number(line), col: col == null ? null : Number(col) }, c.source, I.files);
    s.tie = null;
    s.ide = { ...I, side, tab: file, open: [...new Set([...I.open, file])], hit: { file, line: Number(line) }, source: found?.source ?? I.source, part: found?.imp ? null : found?.main ?? null, hop: null, act: null, also: found?.parts ?? [], pane: found?.main ? 'sej' : I.pane };
    return true;
  }
  // The scenarios' altitudes: each press moves only where the board stands and what it is on. It admits no run and keeps nothing.
  if (k === 'scn') { s.tie = null; s.ide = { ...I, alt: 'cell', scenario: id, op: null, bind: 0, part: null, hop: null, also: null }; return true; }
  if (k === 'alt') { s.tie = null; s.ide = { ...I, alt: id, ...(id === 'circuits' ? {} : { op: id === 'op' ? I.op : null, bind: 0 }), part: null, hop: null, also: null }; return true; }
  if (k === 'op') return descend(D, s, id, 0);
  if (k === 'bind') return descend(D, s, I.op, Number(id));
  if (k === 'unas') { const u = scenariosOf(D, s).unassigned?.[Number(id)]; s.tie = null; if (u?.at.resolved) s.ide = { ...I, alt: 'circuits', source: u.at.circuit, part: null, hit: null, hop: null, act: null, also: null }; return true; }
  // Accept, Reject, Propose and Run fixtures are kept or admitted on the person's press by the page (page.js): the view changes nothing for them.
  if (/^(sca:(accept|reject|propose)|scfx:run)$/.test(t)) return true;
  // On the Event's circuit an operation's part descends to the circuit it is bound to.
  if (k === 'part' && altOf(D, s) === 'event') return id.startsWith('operation:') ? descend(D, s, id.slice(10), 0) : true;
  if (k === 'part') { s.tie = null; s.ide = { ...openPart(D, s, here(D, s).source, id), hop: null, also: null, pane: 'sej' }; return true; }
  if (k === 'dep') { const c = here(D, s), e = c.B.effects.find((/** @type {any} */ x) => x.provider === id); s.tie = null; if (e) s.ide = { ...openPart(D, s, e.source, `provider:${id}`), hop: null, also: null, pane: 'sej' }; return true; }
  if (t === 'close') { s.tie = null; s.ide = { ...I, part: null, hit: null, hop: null, also: null, found: null }; return true; }
  if (k === 'src') { s.tie = null; s.ide = { ...I, source: id, part: null, hit: null, hop: null, act: null, also: null }; return true; }
  if (k === 'side') { s.tie = null; s.ide = { ...I, side: id, part: null, hit: null, hop: null }; return true; }
  if (k === 'pane') { s.ide = { ...I, pane: id }; return true; }
  if (t === 'run:go' || (k === 'fx' && id.startsWith('ide:') && !I.run)) {
    if (P.page) {
      const R = readProject(D, P, I.files);
      if (!R.page) return false;
      const entry = R.page.modules.at(-1).written;
      s.ide = { ...ranAs(D, I, { page: true, instance: (I.run?.instance ?? 0) + 1, presses: [] }),
        good: I.files, source: entry.app.ports[entry.original.call].source, pane: 'sej' };
      s.play = null;
      return true;
    }
    const f = k === 'fx' ? P.fixtures.filter((/** @type {any} */ x) => I.fixtures.includes(x.id))[Number(id.slice(4))] : P.fixtures.find((/** @type {any} */ x) => x.id === I.run?.fixture) ?? P.fixtures[0];
    return press(s, { ...ranAs(D, I, { fixture: f.id, presses: f.do }), source: f.expect.source, pane: 'checks' });
  }
  if (k === 'fx' && id.startsWith('ide:')) {
    const f = P.fixtures.filter((/** @type {any} */ x) => I.fixtures.includes(x.id))[Number(id.slice(4))];
    return press(s, { ...I, run: { ...I.run, live: false, fixture: f.id, presses: f.do }, source: f.expect.source, side: 'run', part: null, hit: null, hop: null, act: null, found: null, pane: 'checks' });
  }
  if (k === 'ui') {
    // A control heard as it is typed in gives one value that grows, not a press for each key.
    const c = here(D, s), [part, value] = id.split('='), grows = value !== undefined && c.app && uiOf(c.app.tree, c.app.open).get(part)?.event === 'input' && I.run.presses.at(-1)?.startsWith(`ui:${part}=`), presses = [...(grows ? I.run.presses.slice(0, -1) : I.run.presses), t];
    return press(s, { ...I, run: { ...I.run, presses }, source: answeredBy(runApp(D, c.P, c.RR, c.fx, presses)) ?? c.source, side: 'run', part: null, hit: null, hop: null, act: null, found: null, pane: 'path' });
  }
  if (k === 'hop') {
    const c = here(D, s), h = hopsOf(D, c.P, c.RR, c.app).find((/** @type {any} */ x) => x.id === id), s1 = { ...s, ide: { ...I, side: 'run', source: h.source } };
    s.tie = null;
    s.ide = { ...openPart(D, s1, h.source, h.part, lineOfHop(D, s1, h)), act: h.act, hop: id, also: null, wide: null, pane: 'path' };
    return true;
  }
  if (k === 'find') {
    const c = here(D, s), f = c.draft.findings.find((/** @type {any} */ x) => x.id === id), side = c.same ? c.side : 'draft';
    s.ide = { ...I, side, source: f.source ?? I.source, part: f.part, tab: f.file ?? I.tab, open: [...new Set([...I.open, f.file ?? I.tab])], hit: f.file ? { file: f.file, line: f.line } : null, hop: null, act: null, also: null, found: id, wide: null, pane: 'checks' };
    s.tie = f.kind === 'property' ? `property-${f.property}` : null;
    return true;
  }
  if (t === 'admit:go') {
    const c = here(D, s), L = P.live;
    const receipt = { n: c.rev.n, admission: admissionOf(P, c.RR), grant: L.grant, ...L.receipt };
    return press(s, { ...ranAs(D, I, { fixture: I.run.fixture, live: true, presses: L.do }), receipt, source: L.source, pane: 'receipt' });
  }
  if (k === 'tie') { s.tie = id; s.ide = { ...I, part: null, hop: null, also: null, pane: 'checks' }; return true; }
  return false;
}

/** What a live run waits for, or null when the estate can be asked. @param {any} D @param {any} S */
function admitWaits(D, S) {
  const c = here(D, S), W = D.ide.bar.admitWaits;
  if (!c.P.live) return '';
  if (!c.same) return W.draft;
  if (c.R.holes.length) return W.holes;
  const p = c.draft.properties.find((/** @type {any} */ x) => x.breaks.length);
  return p ? fill(W.properties, { word: p.word }) : c.draft.runs.every((/** @type {any} */ x) => x.holds) ? null : W.fixtures;
}
/** The way the last press went. @param {any} D @param {any} S */
const hopsNow = (D, S) => { const c = here(D, S); return c.app ? hopsOf(D, c.P, c.RR, c.app) : []; };

/** Every part the IDE draws a press on. @param {any} D @param {any} S @param {Set<string>} out */
export function ideTargets(D, S, out) {
  const I = S.ide;
  if (!I) return;
  out.add('view:ide');
  if (S.dock) { out.add('input:ask'); out.add('ask:go'); }
  if (S.screen !== 'ide') return;
  if (D.places && !I.wide) {
    out.add('github:toggle');
    if (D.github?.open) out.add('github:run');
  }
  if (I.run?.drawing && !I.run.error && !I.run.drawing.busy && !I.checking) {
    out.add('drawing:save');
    if (I.run.drawing.choice) out.add('drawing:open');
  }
  const c = here(D, S);
  for (const f of Object.keys(I.files)) { out.add(`tree:${f}`); if (f !== c.P.entry && D.edits !== false) out.add(`drop:${f}`); }
  if (c.unread) return unreadTargets(D, S, out);
  const frames = framesNow(D, S);
  if (frames.length && altOf(D, S) !== 'cell' && altOf(D, S) !== 'event' && (!noAssembly(D, S) || S.ide.wide === 'prev')) { for (const x of ['start', 'back', 'toggle', 'next', 'speed']) out.add(`play:${x}`); for (const g of segmentsOf(frames)) out.add(`play:from:${g.from}`); }
  for (const f of I.open) { out.add(`tab:${f}`); if (I.open.length > 1) out.add(`shut:${f}`); }
  if (D.edits !== false) { out.add('new:go'); out.add('input:file'); }
  if (D.adds) { out.add('add:files'); out.add('add:folder'); }
  if (D.keeping?.state === 'failed') out.add('keep:again');
  out.add('diff');
  // A project runs on what a fixture gives it: with none declared there is nothing to run.
  if (c.P.page || c.P.fixtures.length) out.add('run:go');
  // The editor takes what is typed into the file open, unless the diff stands in its place.
  if (!I.diff && D.edits !== false) out.add(`code:${I.tab}`);
  if (I.history.length) out.add('undo');
  for (let n = 1; n <= I.files[I.tab].split('\n').length; n++) out.add(`at:${I.tab}:${n}`);
  // The board stands at a scenario's cell, its Event, an operation's circuit or every circuit, and offers what it draws there.
  const alt = altOf(D, S), work = alt === 'circuits' && noAssembly(D, S), bound = opShown(D, S).at, circuits = !work && (alt === 'circuits' || (alt === 'op' && !!bound?.resolved && bound.circuit === c.source));
  scenarioTargets(D, S, alt, out);
  if (circuits && alt === 'circuits') for (const p of c.B.places) out.add(`src:${p.source}`);
  if (circuits) for (const p of circuitFor(D, c.P, c.B.sources[c.source]).lay.parts) out.add(`part:${p.t}`);
  for (const e of c.B.effects) if (e.own) out.add(`dep:${e.provider}`);
  if (I.part || S.tie) out.add('close');
  // The draft and the revision are offered while they differ, as the board draws them.
  if (circuits && c.rev && c.changed) { out.add('side:draft'); out.add('side:run'); }
  if (alt === 'event' || circuits) for (const z of Object.keys(D.ide.board.zoom)) out.add(`zoom:${z}`);
  // The SEJ read is downloaded: the circuit the board shows, from the board, and every circuit, from the bar.
  if (circuits && c.source && c.B.sources[c.source]) out.add('sej:one');
  out.add('sej:all');
  for (const p of D.ide.panes) if (p.id !== 'receipt' || c.P.live) out.add(`pane:${p.id}`);
  if (circuits) I.fixtures.forEach((/** @type {string} */ _, /** @type {number} */ i) => out.add(`fx:ide:${i}`));
  if (c.app) for (const name of uiOf(c.app.tree, c.app.open).keys()) out.add(`ui:${name}`);
  for (const p of Object.keys(D.ide.wide.what)) out.add(`wide:${p}`);
  if (I.pane === 'path' || I.wide === 'prev') for (const h of hopsNow(D, S)) out.add(`hop:${h.id}`);
  // A finding is pressed where it is drawn: an import with no file in the tree, the rest in the pane of checks, or in the dock while it's open.
  for (const i of c.G.imports ?? []) if (i.missing) out.add(`find:import-${i.from}`);
  const shown = worth(c);
  if (S.dock) for (const f of shown) { if (f.kind !== 'import') out.add(`find:${f.id}`); }
  else if (I.pane === 'checks') for (const f of shown) out.add(`find:${f.id}`);
  // The part open names the lines it was written from, each a press that goes there.
  if (I.pane === 'sej' && I.part) for (const at of wroteAt(D, S)) out.add(at);
  // A check is pressed in the tie-out, which the pane of checks draws.
  if (I.pane === 'checks') for (const t of boardOf(D, S).ties) if (t.reached) out.add(`tie:${t.id}`);
  if (admitWaits(D, S) === null) out.add('admit:go');
  const under = covered(D, S);
  for (const t of [...out]) if (under(t)) out.delete(t);
}
/** What the board offers at a scenario's altitudes (docs/frontend-kernel/project-scenarios.md). @param {any} D @param {any} S @param {string} alt @param {Set<string>} out */
function scenarioTargets(D, S, alt, out) {
  const x = scenariosOf(D, S), sc = scenarioShown(D, S);
  if (proposable(D, S) && (alt !== 'op')) out.add('sca:propose');
  if (alt === 'circuits' && noAssembly(D, S)) return void out.add('alt:circuits');
  if (!sc) return;
  if (alt === 'circuits') return void out.add('alt:cell');
  out.add('alt:circuits');
  if (alt === 'op') { const { op } = opShown(D, S); out.add('alt:cell'); out.add('alt:event'); if (op.at.length > 1) op.at.forEach((/** @type {any} */ _, /** @type {number} */ i) => out.add(`bind:${i}`)); return; }
  for (const y of x.scenarios) out.add(`scn:${y.id}`);
  if (alt === 'cell') {
    out.add('alt:event');
    if (sc.identity === 'proposed' && !D.scenarioKeeping?.busy) { out.add('sca:accept'); out.add('sca:reject'); }
    x.unassigned.forEach((/** @type {any} */ u, /** @type {number} */ i) => { if (u.at.resolved) out.add(`unas:${i}`); });
    if (checkable(D, S, sc)) out.add('scfx:run');
    return;
  }
  out.add('alt:cell');
  for (const op of sc.operations) out.add(`op:${op.id}`);
  for (const p of circuitFor(D, here(D, S).P, eventSourceOf(sc)).lay.parts) out.add(`part:${p.t}`);
}
/** What a draft no reading has answered offers: its files, typed and compared, each view given the screen; nothing that needs its circuits. @param {any} D @param {any} S @param {Set<string>} out */
function unreadTargets(D, S, out) {
  const I = S.ide;
  for (const f of I.open) { out.add(`tab:${f}`); if (I.open.length > 1) out.add(`shut:${f}`); }
  if (D.edits !== false) { out.add('new:go'); out.add('input:file'); }
  if (D.adds) { out.add('add:files'); out.add('add:folder'); }
  if (D.keeping?.state === 'failed') out.add('keep:again');
  if (I.tab in I.files) { out.add('diff'); if (!I.diff && D.edits !== false) out.add(`code:${I.tab}`); for (let n = 1; n <= I.files[I.tab].split('\n').length; n++) out.add(`at:${I.tab}:${n}`); }
  if (I.history.length) out.add('undo');
  out.add('wide:src');
  if (readable(D, S)) out.add('run:go');
  if (D.edits !== false && Object.keys(I.files).some(code) && !(DECLARED in I.files)) out.add('start:declare');
  const under = covered(D, S);
  for (const t of [...out]) if (under(t)) out.delete(t);
}
/** Whether a draft no reading has answered can be read on the person's word: the page reads drafts (D.reads), none is being read, and its entry is a file of it. @param {any} D @param {any} S */
const readable = (D, S) => !!D.reads && !D.reading && typeof S.ide.files[here(D, S).P.entry] === 'string';
/** The views on the screen while one has it: that one, and the pane beside the circuit, since a check is read at its two ends on the board. @param {any} S @returns {string[]} */
const wideOf = (S) => (!S.ide.wide ? [] : S.ide.wide === 'board' ? ['board', 'pane'] : [S.ide.wide]);
/** Whether the view that has the screen covers a part: anything but what it draws itself, the bar over it and the agent beside it. @param {any} D @param {any} S @returns {(t: string) => boolean} */
function covered(D, S) {
  const views = wideOf(S);
  if (!views.length) return () => false;
  const html = views.map((id) => PANES[id](D, S)).join('') + (S.dock ? ideDock(D, S) : '');
  return (t) => !/^(view:.*|agent|run:go|undo|admit:go|sej:all)$/.test(t) && !html.includes(`data-t="${esc(t)}"`);
}
/** The control that gives a view the whole screen, or puts it back. @param {any} D @param {any} S @param {string} id */
const wideBtn = (D, S, id) => { const W = D.ide.wide, on = S.ide.wide === id; return btn(`wide:${id}`, icon(on ? 'collapse' : 'expand'), 'tb icon-only fk-widen', fill(on ? W.close : W.open, { what: W.what[id] })); };
/** The way to a part that isn't shown yet. @param {any} D @param {any} S @param {string} t */
export function ideVia(D, S, t) {
  const I = S.ide, [k, a] = t.split(':');
  if (!I) return null;
  if (!S.dock && /^(input:ask|ask:go)$/.test(t)) return 'agent';
  if (S.screen !== 'ide') return 'view:ide';
  if (covered(D, S)(t)) return `wide:${I.wide}`;
  const alt = altOf(D, S);
  if ((k === 'src' || k === 'fx') && (alt !== 'circuits' || noAssembly(D, S))) return 'alt:circuits';
  // Where the board stands for the assembly with none to show, every circuit is reached through the revision as read.
  if (noAssembly(D, S) && (/^(part|side|zoom|play)$/.test(k) || t === 'sej:one')) return 'alt:circuits';
  if (k === 'op' && alt !== 'event') return 'alt:event';
  if (k === 'bind' && alt !== 'op') return `op:${I.op}`;
  if (/^(sca:accept|sca:reject|scfx:run|alt:event)$/.test(t) && alt !== 'cell') return 'alt:cell';
  if (k === 'at' && I.tab !== a) return I.open.includes(a) ? `tab:${a}` : `tree:${a}`;
  if (k === 'at' && I.diff) return 'diff';
  if (k === 'hop' && I.pane !== 'path' && I.wide !== 'prev') return 'pane:path';
  if (k === 'tie' && I.pane !== 'checks') return 'pane:checks';
  if (k === 'find' && I.pane !== 'checks' && !S.dock) return 'pane:checks';
  return null;
}
/** The steps the run shown plays. @param {any} D @param {any} S */
export const ideSteps = (D, S) => { const c = S.ide && here(D, S); return c?.run ? c.B.sources[c.source].steps.length : 0; };

// ------------------------------------------------------------------ the circuit, on its board

/** @type {Map<string, any>} */
const drawn = new Map();
/** A source's circuit as the shared engine draws it, every provider named as the project names it and stood under its kernel. @param {any} D @param {any} P @param {any} src */
export function circuitFor(D, P, src) {
  const key = `${P.id}|${JSON.stringify(src)}`;
  if (!drawn.has(key)) {
    const doc = circuitDocOfSej(src, { derives: D.X.D.sej.derives, namespace: 'sidefx:project' }), hosts = Object.fromEntries(D.kernel.hosts.map((/** @type {any} */ h) => [h.id, h]));
    doc.providers = doc.providers.map((/** @type {any} */ p) => ({ ...p, name: operationOf(P, p.id)?.word ?? hosts[p.id]?.word ?? p.name, ...(hosts[p.id] ? { role: 'platform', declared: true } : {}) }));
    drawn.set(key, { doc, lay: D.E.layoutCircuit(doc, [], D.E.D.look.layout, { edit: false, kernels: P.kernels, kernel: D.kernel.kernel.id }) });
  }
  return drawn.get(key);
}
/** @type {WeakMap<any, any>} */
const boards = new WeakMap();
/**
 * The board: the circuit of the source shown, its fixtures (each run already judged once the revision ran), the run that lights it and the
 * ties the IDE's rules write for it, each read off that run or off what the project keeps (what it declared, what was admitted).
 * @param {any} D @param {any} S
 */
export function boardOf(D, S) {
  const I = S.ide, c = here(D, S), W = D.ide.board, src = c.B.sources[c.source], { doc, lay } = circuitFor(D, c.P, src);
  let b = boards.get(I);
  if (!b) {
    const kernelOf = (/** @type {string} */ p) => c.P.kernels.profiles[p]?.kernel ?? D.kernel.kernel.id, asks = c.B.effects.find((/** @type {any} */ e) => e.own && e.source === c.source);
    const want = c.fx && c.fx.expect.source === c.source && !I.run.live ? c.fx.expect : null, ends = want?.outcome ?? null;
    const shows = want?.shows ?? null, draws = src.steps.findLast((/** @type {any} */ s) => s.provider && s.expression?.fields?.view)?.provider;
    const records = { runs: c.run ? true : null, ends, shows, shown: shows === null ? null : says(c.app.tree, shows) ? shows : (c.app.acts.at(-1).fresh?.added ?? []).flatMap((/** @type {any} */ n) => (n.text ? [n.text] : [])).join(' '), properties: Object.fromEntries(c.proven.properties.map((/** @type {any} */ p) => [p.id, p.breaks.map((/** @type {any} */ x) => `${x.provider} ${D.ide.bar.effect[x.effect] ?? x.effect}`)])), admission: I.receipt?.admission ?? null, draft: c.P.live ? admissionOf(c.P, c.same || c.side === 'draft' ? c.G : c.B) : null };
    const rules = ruled(D.ide.ties, src, { kernelOf, records, vars: { asks: asks ? `provider:${asks.provider}` : 'capability', draws: draws ? `provider:${draws}` : 'capability' }, properties: c.proven.properties.map((/** @type {any} */ p) => { const x = p.breaks.find((/** @type {any} */ y) => y.source === c.source); return { property: p.id, word: p.word, end: x ? `provider:${x.provider}` : 'capability', key: p.id }; }) });
    const o = { designated: kernelOf, board: src.id }, run = c.run ? { ...c.run, label: c.fx.label, expect: ends ? { outcome: ends } : null } : null;
    b = { rules, run, still: stillOf(rules, records, o), ties: run ? tiesOfRun(src, run, rules, records, o) : {} };
    boards.set(I, b);
  }
  const at = S.fxAt ?? Infinity, name = (/** @type {string} */ p) => operationOf(c.P, p)?.word ?? D.kernel.hosts.find((/** @type {any} */ h) => h.id === p)?.word ?? p;
  const ties = b.rules.map((/** @type {any} */ t, /** @type {number} */ i) => { const base = { id: t.id, word: t.word, group: t.group, say: { ...t.say, ...(t.say.provider ? { provider: name(t.say.provider) } : {}) }, n: i + 1, on: t.at, at: t.at, ends: [...new Set(t.at.map((/** @type {string} */ x) => `part:${x}`))] }, v = b.ties[t.id] ?? b.still[t.id]; return v ? { ...base, ...v, ends: [...new Set(v.at.map((/** @type {string} */ x) => `part:${x}`))], source: b.run?.label ?? '', reached: v.reached && v.step <= at, off: !!b.run && !v.reached && v.step <= at } : { ...base, reached: false }; });
  const runs = c.P.fixtures.filter((/** @type {any} */ f) => I.fixtures.includes(f.id)).map((/** @type {any} */ f) => { const x = c.rev ? (c.side === 'run' ? c.proven : provenOf(D, c.P, c.RR, I.fixtures)).runs.find((/** @type {any} */ y) => y.f.id === f.id) : null; return { label: f.label, expect: f.expect.outcome, outcome: x?.outcome ?? null, holds: !!x?.holds, ran: !!x, ok: !!x?.holds }; });
  // What the draft changed against the revision that ran, and what was found, ringed where they stand.
  const ran = c.changed && c.side === 'draft' ? c.RR.sources[c.source] : null, hot = new Map();
  const ring = (/** @type {string} */ part, /** @type {string} */ tone) => { if (hot.get(part) !== 'red') hot.set(part, tone); };
  // A step is changed by its own expression, or by one it calls by name, however far down.
  const named = new Map((src.named ?? []).map((/** @type {any} */ x) => [x.id, x])), calls = (/** @type {any} */ x) => [...JSON.stringify(x).matchAll(/"op":"call","target":"([^"]+)"/g)].map((m) => m[1]);
  const turned = (/** @type {any} */ x, /** @type {any} */ o, /** @type {Set<string>} */ seen = new Set()) => !o || canonical(o) !== canonical(x) || calls(x).some((/** @type {string} */ id) => !seen.has(id) && turned(named.get(id), ran.named?.find((/** @type {any} */ y) => y.id === id), seen.add(id)));
  if (c.changed && c.side === 'draft') for (const s of src.steps) { const o = ran?.steps.find((/** @type {any} */ x) => x.name === s.name); if (turned(s, o)) ring(s.provider ? `provider:${s.provider}` : `operation:${s.name}`, 'blue'); }
  for (const f of c.proven.findings) if (f.part && f.source === c.source && (f.kind !== 'fallback' || (c.run && f.on.includes(c.fx?.label)))) ring(f.part, D.ide.findings[f.kind].tone);
  for (const x of I.also ?? []) if (x !== I.part) ring(x, 'gold');
  const n = I.run && !I.run.live ? I.fixtures.indexOf(I.run.fixture) : null;
  return { q: 'ide', W, id: src.id, src, doc, lay, runs, n, r: runs[n ?? -1] ?? null, run: b.run, ties, open: true, kernel: D.kernel.kernel.word, press: true, sel: I.part, marks: [...hot].map(([part, tone]) => ({ part, tone })) };
}
/** Where the camera looks: a tie's two ends with what opened over them, the part open with what it touches, else the whole circuit. @param {any} S @param {any} M */
function frameOfBoard(S, M) {
  const tie = M.ties.find((/** @type {any} */ t) => t.id === S.tie && t.reached);
  if (tie) return { key: `tie:${tie.id}`, parts: tie.at, band: true };
  if (!M.sel) return { key: 'whole', parts: [], band: false };
  return { key: M.sel, parts: [...new Set([M.sel, ...M.lay.wires.filter((/** @type {any} */ w) => w.from === M.sel || w.to === M.sel).flatMap((/** @type {any} */ w) => [w.from, w.to])])], band: false };
}

/**
 * The board's pane: its sources, its camera's tools, its fixtures and the circuit. At an operation's altitude (over) its crumbs and the
 * circuits the operation is bound to stand in place of the sources, and the camera frames the steps it claims.
 * @param {any} D @param {any} S @param {any} M @param {{ tabs: string, crumbs: string, frame: any } | null} [over]
 */
function boardHtml(D, S, M, over = null) {
  const W = D.ide.board, c = here(D, S), I = S.ide, f = over && !S.tie && !M.sel ? over.frame : frameOfBoard(S, M);
  const tabs = c.B.places.map((/** @type {any} */ p) => { const says = p.port ? fill(W.port, { port: p.port, says: c.B.app.ports[p.port].says }) : W.draws; return btn(`src:${p.source}`, `${icon(p.port ? 'signal' : 'canvas')}<span>${esc(shortOf(c.P, p.source))}</span>`, `seg-b${p.source === c.source ? ' on' : ''}`, says); }).join('');
  const side = c.rev && c.changed ? `<span class="seg fk-sides">${['draft', 'run'].map((x) => btn(`side:${x}`, `<span>${esc(fill(W.side[x], { n: c.rev.n }))}</span>`, `seg-b${c.side === x ? ' on' : ''}`, W.sideSays[x])).join('')}</span>` : '';
  const tool = (/** @type {string} */ id, /** @type {string} */ g, /** @type {string} */ word) => btn(`zoom:${id}`, icon(g), 'tb icon-only', word);
  const lights = M.run ? runLights(M.src, M.doc, M.run, S.fxAt ?? M.src.steps.length - 1) : new Map();
  return `<section class="fk-idp fk-idboard" aria-label="${esc(W.circuit)}"><header class="fk-idh">${icon('route')}<b>${esc(W.circuit)}</b><span class="seg fk-srcs">${over ? over.tabs : tabs}</span>${side}<span class="fk-tools">${over ? '' : scenarioCtl(D, S)}${btn('sej:one', icon('download'), 'tb icon-only', fill(W.download.one, { source: shortOf(c.P, M.id) }))}${tool('out', 'zoom-out', W.zoom.out)}${tool('in', 'zoom-in', W.zoom.in)}${tool('fit', 'fit', W.zoom.fit)}${wideBtn(D, S, 'board')}</span></header>`
    + (over ? over.crumbs : '')
    + fixtureStrip(D, S, M)
    + transportHtml(D, S)
    + `<div class="fk-svg fk-csvg fk-cam" data-cam="${esc(`${c.side}|${M.id}`)}" data-frame="${esc(f.key)}" data-parts="${esc(f.parts.join(' '))}" data-band="${f.band ? '1' : ''}" data-follow="1" role="figure" aria-label="${esc(M.id)}">${tiedCircuit(D, S, M, lights)}</div></section>`;
}

// ------------------------------------------------------------------ the scenarios, on the board

const SCHEMA = 'frontend/contracts/project-scenarios.schema.json';
/** @type {Map<string, any>} */
const scenarioReads = new Map();
/**
 * The project's scenarios (js/scenarios.js), read against the revision the board shows. They are kept in the project as data beside its
 * code, as a drawing is (D.scenariosText, the page's): never part of its reading or its digest. Worked out once for each document and
 * revision. @param {any} D @param {any} S
 */
export function scenariosOf(D, S) {
  const c = here(D, S), text = D.scenariosText;
  if (c.unread || typeof text !== 'string') return { absent: true };
  const key = `${c.B.digest}|${sha256(text)}`;
  if (!scenarioReads.has(key)) {
    scenarioReads.set(key, readScenarios({ [SCENARIOS]: text }, { digest: c.B.digest, sources: c.B.sources }, held.get(SCHEMA)));
    if (scenarioReads.size > 50) scenarioReads.delete(/** @type {string} */ (scenarioReads.keys().next().value));
  }
  return scenarioReads.get(key);
}
/** The scenario the board is on: the one picked, else the first. @param {any} D @param {any} S */
export function scenarioShown(D, S) {
  const xs = scenariosOf(D, S).scenarios ?? [];
  return xs.find((/** @type {any} */ x) => x.id === S.ide.scenario) ?? xs[0] ?? null;
}
/**
 * The altitude the board stands at (docs/observation-altitudes.md): a scenario's cell (OA5), its Event's operations (OA6), the circuit an
 * operation is bound to (OA7), or every circuit. A project with scenarios opens on its first one's cell; one with none on its circuits.
 * Zoom, Fit and resizing never change it. @param {any} D @param {any} S @returns {'cell' | 'event' | 'op' | 'circuits'}
 */
export function altOf(D, S) {
  const I = S.ide, sc = scenarioShown(D, S);
  if (!sc || I.alt === 'circuits') return 'circuits';
  if (I.alt === 'op' && sc.operations.some((/** @type {any} */ o) => o.id === I.op)) return 'op';
  return I.alt === 'event' || I.alt === 'op' ? 'event' : 'cell';
}
/** The operation the board is on, and the binding shown. @param {any} D @param {any} S */
const opShown = (D, S) => { const op = scenarioShown(D, S)?.operations.find((/** @type {any} */ o) => o.id === S.ide.op) ?? null; return { op, at: op?.at[S.ide.bind] ?? op?.at[0] ?? null }; };

/** What a fixture's observation is held to: the revision it ran on and the fixture as it was. @param {any} D @param {any} S @param {any} fx */
const fixtureKey = (D, S, fx) => `${here(D, S).B.digest}|${sha256(canonical(fx))}`;
/** @type {Map<string, any[]>} */
const standings = new Map();
/**
 * What each outcome variant of a scenario stands at, worked out by the shared verifier (sej/js/verify-scenario.js) from what its fixtures
 * saw on the revision shown. An observation made on another revision, or of a fixture since changed, is never taken for a current one: its
 * variant is STALE, as is every variant of a scenario whose bindings no longer resolve. @param {any} D @param {any} S @param {any} sc
 */
function standingOf(D, S, sc) {
  const c = here(D, S), seen = S.ide.seen ?? {}, /** @type {Record<string, any>} */ now = {}, old = new Set();
  for (const f of sc.fixtures) { const v = seen[f.id]; if (v?.at === fixtureKey(D, S, f)) now[f.id] = v.report; else if (v) old.add(f.outcome); }
  const key = sha256(canonical([c.B.digest, sc, now]));
  if (!standings.has(key)) {
    standings.set(key, variantStandingOf(scenarioVerificationOf({ scenario: sc, source: eventSourceOf(sc), world: c.B.sources, kernel: D.kernel.kernel.id, observed: now })));
    if (standings.size > 50) standings.delete(/** @type {string} */ (standings.keys().next().value));
  }
  const stale = scenariosOf(D, S).stale.some((/** @type {any} */ y) => y.scenario === sc.id);
  return /** @type {any[]} */ (standings.get(key)).map((r) => (stale || (old.has(r.variant) && !sc.fixtures.some((/** @type {any} */ f) => f.outcome === r.variant && now[f.id])) ? { ...r, disposition: dispositions.stale, reason: null } : r));
}
/** Whether a scenario's fixtures can be run: the revision runs in the preview, and the board shows it. @param {any} D @param {any} S @param {any} sc */
const checkable = (D, S, sc) => { const c = here(D, S); return !!sc?.fixtures.length && !!S.ide.run?.page && !!c.RR?.page && !S.ide.run.error && (c.side === 'run' || c.same) && !S.ide.checking && !scenariosOf(D, S).stale.some((/** @type {any} */ y) => y.scenario === sc.id); };
/** Whether the agent can be asked to propose this revision's scenarios: the active catalogue serves its command, and a revision runs. @param {any} D @param {any} S */
const proposable = (D, S) => { const c = here(D, S); return D.proposes === true && !D.proposing?.busy && !S.ide.checking && !!c.rev && (c.side === 'run' || c.same); };
/** Whether the agent can make this revision's assembly: it can propose for the revision the board shows, and no scenario is kept for it. @param {any} D @param {any} S */
export const agentProposes = (D, S) => { const x = scenariosOf(D, S); return proposable(D, S) && !x.refused && (!x.scenarios?.length || !x.same); };
/**
 * Whether the coding agent starts on the revision's assembly itself (the owner's decision, 2026-12-21: conversion is agentic from the start,
 * and the engineer's first sight is an assembled architecture to review): conversion made the revision in this session (the project was
 * made here, or the revision differs from the project as it was opened) and the agent can make its assembly. Opening, refreshing or
 * selecting starts nothing: a revision kept before has its assembly made on the person's press until a governed migration makes it.
 * @param {any} D @param {any} S @param {boolean} made the project was made on this page
 */
export const agentStarts = (D, S, made) => agentProposes(D, S) && (made || here(D, S).RR?.digest !== readProject(D, D.projects[S.ide.project], S.ide.opened).digest);
/** Whether the board stands where the assembly goes with none to show: a revision runs, no scenario is kept for it, and the person hasn't asked for the circuits as read. It never falls back to every circuit. @param {any} D @param {any} S */
const noAssembly = (D, S) => !scenarioShown(D, S) && S.ide.alt !== 'circuits' && !!here(D, S).rev;

/** A scenarios document as the project keeps it: none left, the file dropped (null). @param {any} doc @returns {string | null} */
const textOf = (doc) => (doc?.scenarios.length ? `${JSON.stringify(doc, null, 1)}\n` : null);
/**
 * The person's word on the scenario shown, as the document the project keeps then: Accept turns its identity to declared (accepted for
 * this revision, where every binding the document claims resolves on it), Reject removes it. The page keeps it as an edit of the project
 * (page.js), only on the press. Undefined where there is nothing to decide. @param {any} D @param {any} S @param {boolean} accept
 * @returns {string | null | undefined}
 */
export function scenarioDecision(D, S, accept) {
  const x = scenariosOf(D, S), sc = scenarioShown(D, S);
  if (!x.doc || !sc) return undefined;
  const doc = structuredClone(x.doc);
  if (accept) {
    doc.scenarios = doc.scenarios.map((/** @type {any} */ y) => (y.id === sc.id ? { ...y, identity: 'declared' } : y));
    if (!x.same && !x.stale.length) doc.revision = here(D, S).B.digest;
  } else doc.scenarios = doc.scenarios.filter((/** @type {any} */ y) => y.id !== sc.id);
  return textOf(doc);
}
/** Down to an operation's circuit, the binding shown, its steps framed. @param {any} D @param {any} s @param {string} id @param {number} n */
function descend(D, s, id, n) {
  const sc = scenarioShown(D, s), op = sc?.operations.find((/** @type {any} */ o) => o.id === id), at = op?.at[n];
  if (!at) return true;
  s.tie = null;
  s.ide = { ...s.ide, alt: 'op', scenario: sc.id, op: op.id, bind: n, source: at.resolved ? at.circuit : s.ide.source, part: null, hit: null, hop: null, act: null, also: null };
  return true;
}
/**
 * A proposal the agent answered, as the document the project keeps then: what the person accepted stays, and every proposed scenario is
 * the proposal's. @param {any} D @param {any} S @param {any} proposed a document held to the contract @returns {string | null}
 */
export function scenarioProposal(D, S, proposed) {
  const kept = (scenariosOf(D, S).doc?.scenarios ?? []).filter((/** @type {any} */ y) => y.identity === 'declared'), ids = new Set(kept.map((/** @type {any} */ y) => y.id));
  return textOf({ ...proposed, scenarios: [...kept, ...proposed.scenarios.filter((/** @type {any} */ y) => !ids.has(y.id))] });
}
/** The fixture running now, or none. @param {any} S @param {{ scenario: string, fixture: string } | null} run */
export const ideChecking = (S, run) => ({ ...S, ide: { ...S.ide, checking: run } });
/** What a fixture's frame reported, kept for the revision it ran on and the fixture as it was. @param {any} D @param {any} S @param {any} fx @param {any} report */
export const ideSeen = (D, S, fx, report) => ({ ...S, ide: { ...S.ide, seen: { ...S.ide.seen, [fx.id]: { at: fixtureKey(D, S, fx), report } } } });

/** A disposition, or why nothing is claimed, as a chip with its words (sej/data/dispositions.json). @param {any} r @param {string} none */
function standingChip(r, none) {
  const d = r?.disposition ? dispositions.dispositions.find((x) => x.id === r.disposition) : null;
  if (d) return guideWord(d.tone === 'green' ? 'check-circle' : d.tone === 'red' ? 'difference' : 'stale', d.id, d.about, `tone-${d.tone}`);
  const why = r?.reason ? dispositions.reasons.find((x) => x.id === r.reason) : null;
  return why ? guideWord('info', why.id, why.about, 'tone-plain') : `<small class="fk-sc-none">${esc(none)}</small>`;
}
/** A value seen or wanted, short enough for a line. @param {any} v */
const briefly = (v) => { const t = JSON.stringify(v) ?? 'null'; return t.length > 60 ? `${t.slice(0, 58)}…` : t; };

/** What stands in the board's tools beside the circuits: the way back to the scenarios, or Propose scenarios. @param {any} D @param {any} S */
function scenarioCtl(D, S) {
  const W = D.ide.scenarios, x = scenariosOf(D, S);
  if (x.scenarios?.length) return btn('alt:cell', `${icon('target')}<span class="sr">${esc(W.back)}</span>`, 'tb icon-only', W.backSays);
  const refused = x.refused ? guideWord('alert', W.head, fill(W.refused, { why: x.refused.slice(0, 3).join('; ') }), 'tone-red') : '';
  return `${refused}${proposeHtml(D, S, true)}`;
}
/** Propose scenarios: offered once the catalogue serves its command and a revision runs, else said why not; beside the circuits, as an icon. @param {any} D @param {any} S @param {boolean} [small] */
function proposeHtml(D, S, small = false) {
  const W = D.ide.scenarios, P = D.proposing, c = here(D, S);
  if (P?.busy) return `<small class="fk-sc-busy" role="status">${icon('stopwatch')}<span>${esc(W.proposing)}</span></small>`;
  const word = `${icon('sparkle')}<span${small ? ' class="sr"' : ''}>${esc(W.propose)}</span>`, cls = small ? 'tb icon-only' : 'act', failed = P?.code ? `<small class="fk-sc-fail" role="alert">${esc(fill(W.proposeFailed, { code: P.code }))}</small>` : '';
  if (proposable(D, S)) return btn('sca:propose', word, cls, W.proposeSays) + failed;
  return `<button type="button" class="${cls}" disabled aria-label="${esc(W.propose)}" title="${esc(!c.rev ? W.proposeWaits : W.unavailable)}">${word}</button>${failed}`;
}

/** The crumbs from a scenario down to where the board is: each a press back up. @param {any} D @param {any} S @param {any} sc @param {any} op */
function crumbsHtml(D, S, sc, op) {
  const W = D.ide.scenarios, sep = '<i class="fk-sc-sep">›</i>';
  const items = [btn('alt:cell', `${icon('target')}<span>${esc(sc.label)}</span>`, 'fk-crumb', W.backSays),
    op ? btn('alt:event', `<span>${esc(W.event)}</span>`, 'fk-crumb', fill(W.eventSays, { n: sc.operations.length })) : `<b>${esc(W.event)}</b>`, ...(op ? [`<b>${esc(op.label)}</b>`] : [])];
  return `<nav class="fk-crumbs" aria-label="${esc(W.crumbs)}">${items.join(sep)}</nav>`;
}
/** The scenario's cell (OA5): its Input, its Event, its Outcome with each variant as it stands, its fixtures and the coverage. @param {any} D @param {any} S @param {any} sc */
function cellHtml(D, S, sc) {
  const W = D.ide.scenarios, x = scenariosOf(D, S), I = S.ide, c = here(D, S), rows = standingOf(D, S, sc), by = new Map(rows.map((r) => [r.variant, r]));
  const who = sc.identity === 'declared' ? guideWord('check', W.identity.declared, W.identitySays.declared, 'tone-green') : guideWord('sparkle', W.identity.proposed, W.identitySays.proposed, 'tone-amber');
  const K = D.scenarioKeeping, busy = !!K?.busy, keeping = busy ? `<small class="fk-sc-busy" role="status">${icon('stopwatch')}<span>${esc(W.keeping)}</span></small>` : K?.code ? `<small class="fk-sc-fail" role="alert">${esc(fill(W.keepFailed, { code: K.code }))}</small>` : '';
  const acts = (sc.identity === 'proposed' ? `${btn('sca:accept', `${icon('check')}<span>${esc(W.accept)}</span>`, 'act primary', W.acceptSays, busy)}${btn('sca:reject', `${icon('x')}<span>${esc(W.reject)}</span>`, 'act', W.rejectSays, busy)}` : '') + keeping;
  const input = sc.input.map((/** @type {any} */ i) => `<li><b>${esc(i.name)}</b><span>${esc(i.says)}</span></li>`).join('');
  const event = btn('alt:event', `<b>${esc(W.event)}</b><span>${esc(sc.event)}</span><small>${icon('route')}${esc(fill(W.eventSays, { n: sc.operations.length }))}</small>`, 'fk-sc-ev', fill(W.eventSays, { n: sc.operations.length }));
  const outs = sc.outcomes.map((/** @type {any} */ o) => `<li class="fk-sc-v is-${esc(o.classification)}"><span class="fk-sc-vh"><b>${esc(o.label)}</b><small>${esc(W.classification[o.classification])}</small>${standingChip(by.get(o.id), sc.fixtures.some((/** @type {any} */ f) => f.outcome === o.id) ? W.notRun : W.unproved)}</span><span>${esc(o.says)}</span></li>`).join('');
  // Each fixture: what it proves, and, once it ran, what each expectation saw.
  const checks = new Map(rows.flatMap((r) => (r.result?.checks ?? []).map((/** @type {any} */ k) => [k.fixture, k])));
  const fixtures = sc.fixtures.map((/** @type {any} */ f) => {
    const k = checks.get(f.id), running = I.checking?.scenario === sc.id && I.checking.fixture === f.id, variant = sc.outcomes.find((/** @type {any} */ o) => o.id === f.outcome);
    const state = running ? `<small class="fk-sc-busy" role="status">${icon('stopwatch')}<span>${esc(fill(W.running, { label: f.label }))}</span></small>`
      : !k || k.state === 'notRun' ? (k?.reason ? `<small class="fk-sc-fail">${esc(fill(W.frameFailed, { why: k.reason }))}</small>` : `<small class="fk-sc-none">${esc(W.notRun)}</small>`) : '';
    const said = (k?.rows ?? []).map((/** @type {any} */ r) => `<li class="${r.holds ? 'is-held' : 'is-broken'}">${icon(r.holds ? 'check' : 'x')}<span>${esc(r.says)}</span>${r.holds ? '' : `<small>${esc(fill(W.saw, { saw: briefly(r.saw) }))} · ${esc(fill(W.wanted, { wanted: briefly(r.wanted) }))}</small>`}</li>`).join('');
    const why = k?.state === 'failed' && k.cause === 'incomplete' ? `<small class="fk-sc-fail">${esc(fill(W.frameFailed, { why: k.reason ?? '' }))}</small>` : '';
    return `<li class="fk-sc-f"><span class="fk-sc-fh">${icon('fixture')}<b>${esc(f.label)}</b><small>${esc(fill(W.proves, { variant: variant?.label ?? f.outcome }))}</small>${state}</span>${said ? `<ul class="fk-sc-rows">${said}</ul>` : ''}${why}</li>`;
  }).join('');
  const n = c.rev?.n ?? '', run = checkable(D, S, sc) ? btn('scfx:run', `${icon('play')}<span>${esc(W.run)}</span>`, 'act', fill(W.runSays, { n })) : `<button type="button" class="act" disabled title="${esc(sc.fixtures.length ? W.runWaits : W.unproved)}">${icon('play')}<span>${esc(W.run)}</span></button>`;
  // Each circuit no scenario names, by where it stands in the code (the lines its reading credits), then what is said of it.
  const left = x.unassigned.map((/** @type {any} */ u, /** @type {number} */ i) => { const at = placeOf(W, c.RR ?? c.B, u.at.circuit), name = at ? `<b>${esc(at)}</b>` : '';
    return `<li>${u.at.resolved ? btn(`unas:${i}`, `${icon('route')}${name}<span>${esc(u.says)}</span>`, 'fk-sc-un', W.openRange) : `${name}<span>${esc(u.says)}</span><small>${esc(W.staleOne)}</small>`}</li>`; }).join('');
  return `<div class="fk-sc-cell"><div class="fk-sc-id">${who}<span class="fk-sc-basis">${esc(W.basis[sc.basis])}</span><span class="fk-sc-acts">${acts}</span></div>`
    + `<p class="fk-sc-ob">${esc(sc.obligation)}</p>`
    + `<div class="fk-sc-row"><section class="fk-sc-in"><h4>${esc(W.input)}</h4><ul>${input}</ul></section>${event}<section class="fk-sc-out"><h4>${esc(W.outcome)}</h4><ul>${outs}</ul></section></div>`
    + `<section class="fk-sc-fx"><h4>${icon('fixture')}<span>${esc(W.fixtures)}</span>${guide('info', W.fixtures, W.fixturesSays, 'icon-only')}${run}</h4><ol>${fixtures}</ol></section>`
    + `<p class="fk-sc-cov">${icon('route')}<span>${esc(fill(W.coverage, x.coverage))}</span></p>`
    + (x.unassigned.length ? `<section class="fk-sc-left"><h4>${esc(fill(W.unassigned, { n: x.coverage.unassigned }))}${guide('info', W.unassigned, W.unassignedSays, 'icon-only')}</h4><ul>${left}</ul></section>` : '')
    + '</div>';
}
/** The Event's circuit, written by rule from the scenario and drawn by the shared engine (OA6): each operation a part, pressed to descend. @param {any} D @param {any} S @param {any} sc */
function eventBoard(D, S, sc) {
  const c = here(D, S), src = eventSourceOf(sc), { doc, lay } = circuitFor(D, c.P, src);
  return { q: 'ide', W: D.ide.board, id: src.id, src, doc, lay, runs: [], n: null, r: null, run: null, ties: [], open: true, kernel: D.kernel.kernel.word, press: true, sel: null,
    marks: sc.operations.filter((/** @type {any} */ o) => !o.resolved).map((/** @type {any} */ o) => ({ part: `operation:${o.id}`, tone: 'red' })) };
}
/** The parts of a circuit a binding claims: each step's own, or the provider it calls. @param {any} M @param {any} at */
function claimedParts(M, at) {
  const have = new Set(M.lay.parts.map((/** @type {any} */ p) => p.t));
  return [...new Set(at.steps.map((/** @type {string} */ n) => { const s = M.src.steps.find((/** @type {any} */ y) => y.name === n); return s?.provider ? `provider:${s.provider}` : `operation:${n}`; }))].filter((p) => have.has(p));
}
/** The board at a scenario's altitudes, or every circuit. @param {any} D @param {any} S */
export function scenarioBoardHtml(D, S) {
  const alt = altOf(D, S);
  if (alt === 'circuits' && noAssembly(D, S)) {
    const W = D.ide.scenarios, P = D.proposing, why = P?.busy ? W.working : D.proposes === false ? W.unavailable : P?.code ? W.notMade : W.noAssembly;
    return `<section class="fk-idp fk-idboard fk-idscn fk-idwork" aria-label="${esc(W.head)}"><header class="fk-idh">${icon('target')}<b>${esc(W.head)}</b>${guide('info', W.head, W.about, 'icon-only')}<span class="fk-tools">${proposeHtml(D, S)}${btn('alt:circuits', `${icon('route')}<span>${esc(W.all)}</span>`, 'act', W.allSays)}${wideBtn(D, S, 'board')}</span></header><div class="fk-idbody"><p class="ed-note${P?.code ? ' is-amber' : ''}" role="status">${icon(P?.busy ? 'sparkle' : 'target')}<span>${esc(why)}</span></p></div></section>`;
  }
  if (alt === 'circuits') return boardHtml(D, S, boardOf(D, S));
  const W = D.ide.scenarios, x = scenariosOf(D, S), sc = scenarioShown(D, S), c = here(D, S);
  const stale = !x.same && x.stale.length ? `<p class="ed-note is-amber">${icon('stale')}<span>${esc(W.stale)}</span></p>` : '';
  if (alt === 'op') {
    const { op, at } = opShown(D, S), M = boardOf(D, S);
    const tabs = op.at.length > 1 ? op.at.map((/** @type {any} */ a, /** @type {number} */ i) => btn(`bind:${i}`, `<span>${esc(shortOf(c.P, a.circuit))}</span>`, `seg-b${a === at ? ' on' : ''}${a.resolved ? '' : ' is-stale'}`, a.from ? fill(W.range, a) : fill(W.whole, a))).join('') : '';
    const where = `<small class="fk-sc-range">${esc(at.from ? fill(W.range, at) : fill(W.whole, at))}${at.resolved ? '' : ` · ${esc(W.staleOne)}`}</small>`;
    const crumbs = `<div class="fk-sc-crumbs">${crumbsHtml(D, S, sc, op)}${where}</div>${stale}`;
    if (!at.resolved || at.circuit !== c.source) return `<section class="fk-idp fk-idboard" aria-label="${esc(D.ide.board.circuit)}"><header class="fk-idh">${icon('route')}<b>${esc(D.ide.board.circuit)}</b><span class="seg fk-srcs">${tabs}</span><span class="fk-tools">${btn('alt:circuits', `${icon('route')}<span>${esc(W.all)}</span>`, 'act', W.allSays)}${wideBtn(D, S, 'board')}</span></header>${crumbs}<div class="fk-idbody"><p class="ed-note is-amber">${icon('stale')}<span>${esc(W.staleOne)}</span></p></div></section>`;
    const parts = claimedParts(M, at);
    return boardHtml(D, S, { ...M, marks: [...M.marks, ...parts.map((part) => ({ part, tone: 'gold' }))] }, { tabs, crumbs, frame: { key: `op:${op.id}:${S.ide.bind}`, parts, band: false } });
  }
  const picker = x.scenarios.map((/** @type {any} */ y) => btn(`scn:${y.id}`, `<span>${esc(y.label)}</span>`, `seg-b${y === sc ? ' on' : ''}`, fill(W.pick, { label: y.label }))).join('');
  const zoom = alt === 'event' ? ['out', 'in', 'fit'].map((id) => btn(`zoom:${id}`, icon(id === 'fit' ? 'fit' : `zoom-${id}`), 'tb icon-only', D.ide.board.zoom[id])).join('') : '';
  const head = `<header class="fk-idh">${icon('target')}<b>${esc(W.head)}</b>${guide('info', W.head, W.about, 'icon-only')}<span class="seg fk-srcs">${picker}</span><span class="fk-tools">${proposeHtml(D, S)}${btn('alt:circuits', `${icon('route')}<span>${esc(W.all)}</span>`, 'act', W.allSays)}${zoom}${wideBtn(D, S, 'board')}</span></header>`;
  if (alt === 'cell') return `<section class="fk-idp fk-idboard fk-idscn" aria-label="${esc(W.head)}">${head}${stale}<div class="fk-idbody">${cellHtml(D, S, sc)}</div></section>`;
  const M = eventBoard(D, S, sc), lights = new Map();
  const ops = sc.operations.map((/** @type {any} */ op, /** @type {number} */ i) => btn(`op:${op.id}`, `<i>${i + 1}</i><b>${esc(op.label)}</b><span>${esc(op.does)}</span><small>${esc(W.basis[op.basis])}${op.resolved ? '' : ` · ${esc(W.staleOne)}`}</small>`, `fk-sc-op${op.resolved ? '' : ' is-stale'}`, fill(W.operationSays, { label: op.label }))).join('');
  return `<section class="fk-idp fk-idboard fk-idscn" aria-label="${esc(W.head)}">${head}<div class="fk-sc-crumbs">${crumbsHtml(D, S, sc, null)}</div>${stale}`
    + `<div class="fk-svg fk-csvg fk-cam" data-cam="${esc(`event|${M.id}`)}" data-frame="whole" data-parts="" data-band="" data-follow="1" role="figure" aria-label="${esc(sc.event)}">${tiedCircuit(D, S, M, lights)}</div>`
    + `<div class="fk-sc-ops" role="group" aria-label="${esc(W.operations)}">${ops}</div></section>`;
}

// ------------------------------------------------------------------ the run, played step by step

/**
 * Where a circuit stands in the code, in the person's terms: the file its reading credits first and the lines it credits there, or null
 * where it credits none. @param {any} W the scenarios' words @param {any} R the revision @param {string} source
 */
const placeOf = (W, R, source) => {
  const forms = (R?.trace?.[source] ?? []).filter((/** @type {any} */ f) => f.file && Number.isInteger(f.line));
  if (!forms.length) return null;
  const file = forms[0].file, lines = forms.filter((/** @type {any} */ f) => f.file === file).map((/** @type {any} */ f) => f.line);
  const from = Math.min(...lines), to = Math.max(...lines);
  return fill(from === to ? W.atLine : W.atLines, { file, from, to });
};
/** A circuit's name without its project's. @param {any} P @param {string} source */
const shortOf = (P, source) => source.replace(new RegExp(`^(${P.slug ?? P.id}|${P.id})-`), '');
/** The steps of the run shown, where the view plays runs (D.plays). @param {any} D @param {any} S */
export const framesNow = (D, S) => (D.plays && S.ide?.run ? framesOf(here(D, S).app) : []);
/** Where the run began to answer the last press, or its start: what was entered, from the circuit that answered it. @param {any} D @param {any} S */
export function answersFrom(D, S) {
  const app = here(D, S).app, acts = app?.acts ?? [], entered = actsSincePress(app)[0]?.value !== undefined, last = entered ? acts.findLastIndex((/** @type {any} */ a) => a.source) : acts.findLastIndex((/** @type {any} */ a) => a.ui), i = S.ide.run?.presses.length ? framesNow(D, S).findIndex((f) => f.act === last) : 0;
  return Math.max(0, i);
}
/** The state with the run at a step: the board on that step's circuit, lit as far as it. Null: at its end, as a run stands. @param {any} D @param {any} S @param {number | null} at */
export function playTo(D, S, at) {
  const frames = framesNow(D, S), I = S.ide, rest = S.rest ?? { source: I.source, act: I.act };
  if (at === null || at >= frames.length - 1 || !frames.length) return { ...S, frame: null, fxAt: null, playing: false, still: false, rest: null, ide: { ...I, source: rest.source, act: rest.act } };
  const f = frames[Math.max(0, at)], moved = f.source !== I.source || f.act !== I.act;
  return { ...S, frame: Math.max(0, at), fxAt: f.step, rest, ide: moved ? { ...I, source: f.source, act: f.act, side: 'run', part: null, hop: null, hit: null } : I };
}
/** What a step answered, in a few words. @param {any} D @param {any} value */
const toldOf = (D, value) => { const n = partsOf(value); if (n) return fill(D.ide.play.parts, { n }); const s = JSON.stringify(value) ?? ''; return s.length > 90 ? `${s.slice(0, 88)}…` : s; };
/** The step the run stands at, its page, and what is said of it; null at its end. @param {any} D @param {any} S */
function playedAt(D, S) {
  const frames = S.frame == null ? [] : framesNow(D, S), f = frames[S.frame];
  if (!f) return null;
  const c = here(D, S), hide = hiding(D, S), value = toldOf(D, f.value);
  return { page: pageAt(c.app, frames, S.frame), said: `<span class="fk-pin is-at">${icon(S.playing ? 'play' : 'pause')}<b>${esc(shortOf(c.P, f.source))} · ${esc(f.name)}</b>${value && value !== 'null' ? hide(`<code title="${esc(value)}">${esc(value)}</code>`) : ''}</span>` };
}
/** The run's transport: to its start, a step back, play or pause, a step on, to its end, its pace, and a slider over every step, with the circuits it ran named along it. @param {any} D @param {any} S */
function transportHtml(D, S) {
  const frames = framesNow(D, S), W = D.ide.play;
  if (!frames.length) return '';
  const last = frames.length - 1, at = S.frame ?? last, P = here(D, S).P, b = (/** @type {string} */ id, /** @type {string} */ glyph, /** @type {string} */ word, off = false) => btn(`play:${id}`, icon(glyph), 'tb icon-only', word, off);
  const along = segmentsOf(frames).map((g) => `<button type="button" class="fk-seg${at >= g.from && at < g.from + g.count ? ' on' : ''}${at >= g.from + g.count ? ' is-past' : ''}" style="flex:${g.count}" data-t="play:from:${g.from}" title="${esc(shortOf(P, g.source))}">${g.count / frames.length < 0.07 ? '' : esc(shortOf(P, g.source))}</button>`).join('');
  return `<div class="fk-transport" role="group" aria-label="${esc(W.label)}">${b('start', 'restart', W.start, at === 0)}${b('back', 'step-back', W.back, at === 0)}${b('toggle', S.playing ? 'pause' : 'play', S.playing ? W.pause : W.play)}${b('next', 'step-fwd', W.next, at === last)}<span class="fk-along"><input type="range" min="0" max="${last}" step="1" value="${at}" data-play="${at}" aria-label="${esc(W.slider)}" aria-valuetext="${esc(`${shortOf(P, frames[at].source)}, ${frames[at].name}`)}"><span class="fk-segs">${along}</span></span><small>${esc(fill(W.at, { n: at + 1, total: frames.length }))}</small>${btn('play:speed', `<span>${esc(fill(W.speed, { x: S.speed ?? 1 }))}</span>`, 'tb', W.speedSays)}</div>`;
}

// ------------------------------------------------------------------ the files and the editor

/** @param {any} D @param {any} S */
function treeHtml(D, S) {
  const W = D.ide.tree, I = S.ide, c = here(D, S), base = c.rev?.files ?? I.opened, against = c.rev ? c.rev.n : null;
  const R = c.G, effect = (/** @type {string} */ e) => D.ide.bar.effect[e] ?? e;
  const rows = Object.keys(I.files).sort().map((f) => {
    const imports = R.imports.filter((/** @type {any} */ i) => i.file === f), dirty = base[f] !== I.files[f];
    const marks = imports.map((/** @type {any} */ i) => (i.to ? guide(i.missing ? 'question' : 'link', i.from, i.missing ? W.missing : i.names.join(', '), `icon-only${i.missing ? ' tone-amber' : ''}`) : guide('cube', i.from, i.names.join(', '), 'icon-only'))).join('');
    return `<li class="fk-tf${I.tab === f ? ' on' : ''}"><button type="button" class="fk-tfb" data-t="tree:${esc(f)}">${icon('file')}<span>${esc(f)}</span></button>${dirty ? `<i class="fk-dot" title="${esc(against ? fill(base[f] === undefined ? W.fresh : W.changed, { n: against }) : '')}"></i>` : ''}<span class="fk-marks">${marks}</span>${f === c.P.entry || D.edits === false ? '' : btn(`drop:${f}`, icon('x'), 'fk-x', fill(W.drop, { file: f }))}</li>`;
  }).join('');
  const missing = R.imports.filter((/** @type {any} */ i) => i.missing).map((/** @type {any} */ i) => `<li class="fk-tf is-missing" data-t="find:import-${esc(i.from)}" tabindex="0"><span class="fk-tfb">${icon('question')}<span>${esc(i.to)}</span></span>${guide('alert', i.from, W.missing, 'icon-only tone-amber')}</li>`).join('');
  // What the project needs from outside itself: each package, with the port each of its calls became.
  const mods = [...new Map(R.imports.filter((/** @type {any} */ i) => i.calls).map((/** @type {any} */ i) => [i.from, i])).values()].map((/** @type {any} */ i) => {
    const calls = [...new Map(i.calls.map((/** @type {any} */ x) => [x.call, x])).values()].map((/** @type {any} */ x) => { const op = x.provider ? operationOf(c.P, x.provider) : null; return op ? `<span class="fk-dep tone-${op.effect === 'read' ? 'green' : 'red'}">${guide(op.glyph, op.word, fill(W.bound, { call: x.call, provider: op.provider, effect: effect(op.effect) }), 'icon-only', `dep:${op.provider}`)}</span>` : guide('question', x.call, W.unbound, 'icon-only tone-amber'); }).join('');
    return `<li class="fk-tf is-mod"><span class="fk-tfb">${icon('cube')}<span>${esc(i.from)}</span></span><span class="fk-marks">${calls}</span></li>`;
  }).join('');
  return `<section class="fk-idp fk-idtree" aria-label="${esc(W.head)}"><header class="fk-idh">${icon('folder')}<b>${esc(W.head)}</b>${keptHtml(D)}${D.places ? btn('github:toggle', esc(D.ide.github.toggle), 'act', D.ide.github.toggle, D.github?.busy) : ''}${D.edits === false ? '' : `${addsHtml(D, 'tb icon-only', false)}<input class="fk-newf" data-t="input:file" data-form="file" value="${esc(S.form.file ?? '')}" placeholder="${esc(W.name)}" aria-label="${esc(W.new)}">${btn('new:go', icon('plus'), 'tb icon-only', W.new)}`}${guide('info', W.head, W.about, 'icon-only')}</header>${originHtml(D, c.P)}${D.added ? `<p class="fk-added" role="status">${esc(D.added)}</p>` : ''}<ul class="fk-tree">${rows}${missing}${mods}</ul></section>`;
}

/** A file's lines in colour, each on its own. @param {any} D @param {string} file @param {string} text */
function lines(D, file, text) {
  const html = paint(D, file, text), open = html.slice(0, html.indexOf('>') + 1);
  return html.slice(open.length, html.lastIndexOf('</code>')).split('\n').map((l) => `${open}${l || ' '}</code>`);
}
/** The notes the editor stands at lines of the file open: what was found there, and the line it can't read. @param {any} D @param {any} S */
function notesOf(D, S) {
  const I = S.ide, c = here(D, S), W = D.ide.source, out = new Map();
  const put = (/** @type {number} */ line, /** @type {string} */ tone, /** @type {string} */ words) => { if (!out.has(line)) out.set(line, { tone, words }); };
  if (!c.R.ok && c.R.error.file === I.tab) put(c.R.error.line ?? 1, 'red', fill(W.error, { says: c.R.error.says }));
  if (c.R.ok) for (const f of c.draft.findings) {
    if (f.file !== I.tab) continue;
    if (f.kind === 'property') put(f.line, 'red', fill(W.property, { word: c.P.intent.properties.find((/** @type {any} */ p) => p.id === f.property).word }));
    else if (f.kind === 'fallback' && c.rev) put(f.line, 'amber', fill(W.fell, { member: f.member, gave: JSON.stringify(f.gave) }));
    else if (f.kind === 'import') put(f.line, 'amber', W.import);
    else if (f.kind === 'hole' && !c.R.imports.some((/** @type {any} */ i) => i.missing)) put(f.line, 'amber', W.hole);
  }
  return out;
}
/** The source pane: its tabs, and the file open, in colour as it's typed: the lines the part open was read from lit, the lines changed since the revision running marked, what was found said at its line. Or the diff. @param {any} D @param {any} S */
function sourceHtml(D, S) {
  const W = D.ide.source, I = S.ide, c = here(D, S), base = c.rev?.files ?? I.opened, text = I.files[I.tab], diff = diffLines(base[I.tab] ?? '', text);
  const tabs = I.open.map((/** @type {string} */ f) => `<span class="fk-tab${f === I.tab ? ' on' : ''}${base[f] !== I.files[f] ? ' is-dirty' : ''}"><button type="button" data-t="tab:${esc(f)}" title="${esc(f)}">${icon('file')}<span>${esc(last(f))}</span></button>${I.open.length > 1 ? btn(`shut:${f}`, icon('x'), 'fk-x', last(f)) : ''}</span>`).join('');
  const n = { add: diff.filter((x) => x.k === '+' && base[I.tab] !== undefined).length, del: diff.filter((x) => x.k === '-' && base[I.tab] !== undefined).length };
  const head = `<header class="fk-idh fk-tabsrow">${tabs}<span class="fk-tools">${n.add + n.del ? `<small class="fk-dn"><i class="is-add">+${n.add}</i> <i class="is-del">−${n.del}</i></small>` : ''}${btn('diff', `${icon('difference')}<span>${esc(W.diff)}</span>`, `act${I.diff ? ' on' : ''}`, fill(W.diffSays, { against: c.rev ? fill(W.against.run, { n: c.rev.n }) : W.against.open }))}${wideBtn(D, S, 'src')}</span></header>`;
  if (I.diff) {
    const a = lines(D, I.tab, base[I.tab] ?? ''), b = lines(D, I.tab, text);
    return `<section class="fk-idp fk-idsrc" aria-label="${esc(I.tab)}">${head}<div class="fk-ed fk-eddiff" tabindex="0">${diff.map((x) => `<div class="fk-dl is-${x.k === '+' ? 'add' : x.k === '-' ? 'del' : 'same'}"><i>${x.a ?? ''}</i><i>${x.b ?? ''}</i><b>${x.k === ' ' ? '' : x.k === '+' ? '+' : '−'}</b>${x.k === '-' ? a[/** @type {number} */ (x.a) - 1] : b[/** @type {number} */ (x.b) - 1]}</div>`).join('')}</div></section>`;
  }
  // Every line the part open was read from, and the place picked, on the draft's own lines.
  const lit = new Map(), M = I.part ? formsOf(c.B, c.source, I.part) : [], ran = /^(draw|shows)$/.test(I.hop ?? '') ? M.filter((/** @type {any} */ f) => f.via === c.act?.port) : [];
  for (const f of ran.length ? ran : M) if (f.file === I.tab) { const l = lineNow(D, S, f.file, f.line); if (l) lit.set(l, f.rule ?? f.form); }
  const notes = notesOf(D, S), fresh = new Set(base[I.tab] === undefined ? [] : diff.filter((x) => x.k === '+').map((x) => x.b)), all = text.split('\n');
  const rows = all.map((/** @type {string} */ l, /** @type {number} */ i) => { const k = i + 1, note = notes.get(k), hit = I.hit?.file === I.tab && I.hit.line === k; return `<div class="fk-edl${fresh.has(k) ? ' is-new' : ''}${lit.has(k) ? ' is-lit' : ''}${hit ? ' is-hit' : ''}${note ? ` tone-${note.tone}` : ''}"><span class="fk-ln">${k}</span><i data-t="at:${esc(I.tab)}:${k}" style="width:${Math.max(6, l.length)}ch"></i></div>`; }).join('');
  const widest = Math.max(...all.map((/** @type {string} */ l) => l.length + 4));
  const said = notes.size ? `<ul class="fk-notes">${[...notes].sort((a, b) => a[0] - b[0]).map(([k, x]) => `<li class="tone-${x.tone}" data-t="at:${esc(I.tab)}:${k}" tabindex="0">${icon(x.tone === 'red' ? 'alert' : 'uncertain')}<b>${k}</b><span>${esc(x.words)}</span></li>`).join('')}</ul>` : '';
  return `<section class="fk-idp fk-idsrc" aria-label="${esc(I.tab)}">${head}<div class="fk-ed" data-hit="${I.hit?.file === I.tab ? I.hit.line : ''}"><div class="fk-edin" style="min-width:calc(${Math.ceil(widest)}ch + 60px)"><div class="fk-edls" aria-hidden="true">${rows}</div>${editOf(D, I.tab, text, `data-form="code" data-code="${esc(I.tab)}" ${D.edits === false ? `readonly title="${esc(W.kept)}"` : `data-t="code:${esc(I.tab)}"`} aria-label="${esc(fill(W.label, { file: I.tab }))}"`)}</div></div>${said}</section>`;
}

// ------------------------------------------------------------------ the preview

/**
 * What the preview's frame runs (kernel/preview.html): the revision's app and its sources, each provider's profile, the fixture's answers and
 * given, the port the project opens at and the presses the preview shows (while a press plays on the board, those before it), by a key that
 * changes when any of them does. Null until a revision has run. No file of the project is in it: only the SEJ its reading wrote.
 * @param {any} D @param {any} S
 */
export function previewRun(D, S) {
  const c = here(D, S), I = S.ide;
  if (I.run?.page && c.RR?.page) {
    // A scenario's fixture runs in a fresh frame of its own on the same revision, and so does the look taken before the agent proposes
    // scenarios; the revision opens again once it is done.
    const look = I.checking?.look === true;
    const fx = I.checking && !look ? scenariosOf(D, S).scenarios?.find((/** @type {any} */ x) => x.id === I.checking.scenario)?.fixtures.find((/** @type {any} */ f) => f.id === I.checking.fixture) ?? null : null;
    return { key: [I.project, c.RR.digest, I.run.instance, ...(fx ? ['fixture', fx.id] : look ? ['look'] : [])].join('|'), page: c.RR.page, ...(fx ? { fixture: fx } : look ? { look } : {}) };
  }
  if (!c.app || !c.RR || !c.fx) return null;
  const at = S.still ? null : playedAt(D, S);
  if (at) return { key: [c.RR.digest, c.fx.id, pressedAs(I.run.presses), I.wide === 'prev' ? 'wide' : '', `at${S.frame}`].join('|'), tree: at.page.tree, fresh: [...at.page.fresh], open: [...c.app.open], wide: I.wide === 'prev', caught: null };
  const busy = !S.still && S.fxAt != null && S.fxAt < ideSteps(D, S) - 1, presses = busy ? I.run.presses.slice(0, -1) : I.run.presses;
  const app = busy ? runApp(D, c.P, c.RR, c.fx, presses) : c.app, wide = I.wide === 'prev';
  return {
    key: [c.RR.digest, c.fx.id, pressedAs(presses), busy ? 'on' : '', wide ? 'wide' : ''].join('|'), app: c.RR.app, sources: c.RR.sources,
    profiles: { ...D.X.kernels.profiles, ...c.P.kernels.profiles }, answers: c.fx.answers ?? {}, given: composed(c.P, c.fx.given),
    opens: opensAt(D, c.RR), presses, fresh: !busy, wide,
    caught: app.caught ? fill(D.ide.preview.caught, { step: app.caught.step ?? app.caught.side }) : null,
  };
}
/** The presses a page stands after, by their number and what was entered in them, never said as it was entered. @param {string[]} presses */
const pressedAs = (presses) => `${presses.length}-${sha256(presses.join('|')).slice(7, 19)}`;
/** @param {any} D @param {any} run */
function drawingHtml(D, run) {
  const d = run.drawing;
  if (!d || run.error) return '';
  const W = D.ide.drawing, names = [...D.drawingFiles.keys()].sort();
  const off = d.busy ? ' disabled' : '';
  const choices = names.map(name => `<option${name === d.choice ? ' selected' : ''}>${esc(name)}</option>`).join('');
  const message = d.message || (d.dirty ? W.dirty : '');
  return `<div class="fk-drawings">
    <div><input data-drawing="name" aria-label="${esc(W.name)}" placeholder="${esc(W.name)}" spellcheck="false" autocomplete="off" value="${esc(d.name)}"${off}>
      ${btn('drawing:save', esc(W.save), 'act primary', W.save, d.busy)}</div>
    <div><select data-drawing="choice" aria-label="${esc(W.saved)}"${!names.length || d.busy ? ' disabled' : ''}>
      <option value="">${esc(names.length ? W.choose : W.empty)}</option>${choices}</select>
      ${btn('drawing:open', esc(W.open), 'act', W.open, d.busy || !d.choice)}</div>
    <small role="${d.error ? 'alert' : 'status'}">${esc(message)}</small>
  </div>`;
}
/** @param {any} D @param {any} S */
function previewHtml(D, S) {
  const W = D.ide.preview, c = here(D, S), I = S.ide;
  // While a press plays on the board, the preview is as it was before it, and changes when the run reaches its end.
  const busy = !S.still && S.fxAt != null && c.app && S.fxAt < ideSteps(D, S) - 1, app = busy ? runApp(D, c.P, c.RR, c.fx, I.run.presses.slice(0, -1)) : c.app;
  const names = new Map(app ? [...uiOf(app.tree, app.open)].map(([k, v]) => [v.node, k]) : []), act = actsSincePress(app)[0], drawn = act?.ui ? app.acts.at(-1).fresh : null, fresh = new Set(!busy && drawn ? [...drawn.added, ...drawn.changed.map((/** @type {any} */ x) => x.node)] : []);
  const pin = c.rev ? `<span class="fk-pin${c.changed ? ' is-old' : ''}">${icon(c.changed ? 'stale' : 'pin')}${esc(fill(c.changed ? W.changed : W.running, { n: c.rev.n }))}</span>` : '';
  if (c.RR?.page && I.run?.page) {
    const fx = previewRun(D, S)?.fixture, status = fx ? fill(D.ide.scenarios.running, { label: fx.label }) : I.run.error ? W.failed : I.run.outcome ?? W.starting;
    return `<section class="fk-idp fk-idprev" aria-label="${esc(W.head)}"><header class="fk-idh">${icon('desktop')}<b>${esc(W.head)}</b><small role="status">${esc(status)}</small>${wideBtn(D, S, 'prev')}</header>${pin}${fx ? '' : drawingHtml(D, I.run)}<div class="fk-uibox" data-shown="${esc(c.RR.digest)}"></div></section>`;
  }
  // Stopped or playing at a step, it is the page as far as that step has worked it out, and nothing in it is pressed.
  // While something is typed, its board plays beside a page that stays the person's: what it shows is where the run ends.
  const said = playedAt(D, S), at = S.still ? null : said;
  const body = at ? `<div class="fk-ui">${uiHtml(at.page.tree, new Map(), app.open, at.page.fresh)}</div>` : !app ? `<p class="ed-note">${icon('info')}<span>${esc(W.waits)}</span></p>` : `${app.caught ? `<p class="ed-note is-red">${icon('alert')}<span>${esc(fill(W.caught, { step: app.caught.step ?? app.caught.side }))}</span></p>` : ''}<div class="fk-ui">${uiHtml(app.tree, names, app.open, fresh)}</div>`;
  // Given the whole screen it keeps what a person needs to go on using it: its fixtures above, and the way the last press went below.
  const wide = I.wide === 'prev';
  return `<section class="fk-idp fk-idprev" aria-label="${esc(W.head)}"><header class="fk-idh">${icon('desktop')}<b>${esc(W.head)}</b>${c.fx ? `<small class="fk-on">${icon(I.run.live ? 'bolt' : 'fixture')}<span>${esc(I.run.live ? fill(W.live, { at: c.P.live.receipt.at.slice(11, 16) }) : c.fx.label)}</span></small>` : ''}${guide('info', W.head, W.about, 'icon-only')}${wideBtn(D, S, 'prev')}</header>${wide ? fixtureStrip(D, S, boardOf(D, S)) + transportHtml(D, S) : ''}${said ? said.said : pin}<div class="fk-uibox" data-press="${busy ? '' : esc(act?.ui ?? '')}" data-shown="${c.rev ? esc(`${c.rev.n}|${c.fx.id}|${pressedAs(I.run.presses)}|${wide ? 'wide' : ''}|${at ? `at${S.frame}` : busy ? 'on' : ''}`) : ''}">${body}</div>${wide && c.app?.acts.some((/** @type {any} */ a) => a.ui) ? `<div class="fk-way">${pathHtml(D, S)}</div>` : ''}</section>`;
}

// ------------------------------------------------------------------ the pane under the board

/** What was found, each a press that goes to it. @param {any} D @param {any} S @param {any[]} found @param {string} [cls] */
const findingsHtml = (D, S, found, cls = '') => found.map((f) => {
  const W = D.ide.findings[f.kind], c = here(D, S), op = f.provider ? operationOf(c.P, f.provider) : null, p = f.property ? c.P.intent.properties.find((/** @type {any} */ x) => x.id === f.property) : null;
  const v = { word: p?.word ?? '', does: op?.does ?? '', only: c.P.intent.only, member: f.member ?? '', gave: JSON.stringify(f.gave ?? null), name: f.name ?? '', text: f.text ?? '', list: (f.went ?? f.on ?? []).join(', ') };
  const went = f.kind === 'property' ? fill(f.went.length ? W.went : W.never, v) : fill(W.went, v);
  return `<button type="button" class="fk-find tone-${W.tone}${S.ide.found === f.id ? ' on' : ''} ${cls}" data-t="find:${esc(f.id)}">${icon(W.glyph)}<span><b>${esc(fill(W.head, v))}</b><span>${esc(fill(W.says, v))}</span><small>${f.file ? `${esc(last(f.file))}:${f.line}` : ''}${went ? ` · ${esc(went)}` : ''}</small></span></button>`;
}).join('');
/** The findings worth a card: an import that's missing stands for the calls it leaves unread, and one fallback for those beside it on its answer. @param {any} c */
const worth = (c) => { const fs = c.draft.findings, gone = fs.some((/** @type {any} */ f) => f.kind === 'import'), fell = fs.find((/** @type {any} */ f) => f.kind === 'fallback'); return fs.filter((/** @type {any} */ f) => !(gone && f.kind === 'hole') && (f.kind !== 'fallback' || (f === fell && c.rev))); };

/** The part open: its SEJ, beside where it was written and what was asked of it. @param {any} D @param {any} S */
function sejHtml(D, S) {
  const W = D.ide.sej, I = S.ide, c = here(D, S), src = c.B.sources[c.source];
  // An import picked: the steps that came across from the file it names, or the package's calls, together.
  if (!I.part && I.also?.length) {
    const came = src.steps.filter((/** @type {any} */ s) => I.also.includes(`operation:${s.name}`) || (s.provider && I.also.includes(`provider:${s.provider}`)));
    const imp = c.B.imports.find((/** @type {any} */ i) => I.hit && i.file === I.hit.file && i.line === I.hit.line);
    if (came.length) return `<div class="fk-two fk-sejpane"><pre class="sej-out fk-json">${paint(D, null, fold(Object.fromEntries(came.map((/** @type {any} */ s) => [s.name, { ...(s.provider ? { provider: s.provider } : {}), expression: s.expression }])), 52).join('\n'))}</pre><div><h4>${icon('link')}<span>${esc(fill(W.came, { file: imp?.to ?? imp?.from ?? '' }))}</span></h4><ul class="fk-wrotes">${came.map((/** @type {any} */ s) => `<li>${btn(`part:${s.provider ? `provider:${s.provider}` : `operation:${s.name}`}`, esc(s.name), 'fk-link')}</li>`).join('')}</ul></div></div>`;
  }
  if (!I.part) return `<p class="ed-note">${icon('info')}<span>${esc(W.none)}</span></p>`;
  const [kind, ...rest] = I.part.split(':'), key = rest.join(':'), steps = src.steps.filter((/** @type {any} */ s) => (kind === 'provider' ? s.provider === key : s.name === key || s.name === key.replace(/-request$/, '')));
  const op = kind === 'provider' ? operationOf(c.P, key) : steps[0]?.provider ? operationOf(c.P, steps[0].provider) : null, out = src.outcomes.find((/** @type {any} */ o) => kind === 'variant' && o.id === key);
  const held = kind === 'kernel' ? c.P.kernels.kernels.find((/** @type {any} */ x) => x.id === key) ?? {} : steps.length ? Object.fromEntries(steps.map((/** @type {any} */ s) => [s.name, { ...(s.provider ? { provider: s.provider } : {}), ...(s.when ? { when: s.when } : {}), expression: s.expression }])) : out ? { [out.id]: out.when } : kind === 'given' || kind === 'field' || kind === 'event' ? { given: src.given } : { id: src.id, outcomes: src.outcomes.map((/** @type {any} */ o) => o.id) };
  // Who wrote it: each line it was read from, by the rule that read it, the plain read, the project's binding or what was asked.
  /** @type {Map<string, any>} */ const by = new Map();
  for (const f of formsOf(c.B, c.source, I.part)) { const k = `${f.file}:${f.line}`, says = f.by === 'rule' ? fill(W.rule, { rule: f.rule }) : W[f.by] ?? W.read, was = by.get(k); if (!was) by.set(k, { ...f, says: new Set([says]) }); else was.says.add(says); }
  const at = (/** @type {any} */ f) => { const l = lineNow(D, S, f.file, f.line), text = (c.files[f.file] ?? '').split('\n')[f.line - 1]?.trim() ?? ''; return `${l ? `<button type="button" class="fk-link" data-t="at:${esc(f.file)}:${l}">${esc(last(f.file))}:${l}</button>` : `<small>${esc(last(f.file))}:${f.line}</small>`}${paint(D, f.file, text)}`; };
  const wrote = [...by.values()].filter((f) => f.file).slice(0, 8).map((f) => `<li title="${esc([...f.says].join(', '))}">${at(f)}</li>`).join('');
  const asked = out ? c.P.intent.outcomes.find((/** @type {any} */ o) => o.id === out.id && o.source === c.source)?.says : op?.authority ?? c.P.intent.asks;
  const contract = op ? `<h4>${icon('contract')}<span>${esc(W.contract)}</span></h4><ul class="fk-io"><li><b>${esc(W.takes)}</b>${inlineOf(D, Object.fromEntries(Object.entries(op.request.properties ?? {}).map(([k, v]) => [k, /** @type {any} */ (v).type])))}</li><li><b>${esc(W.answers)}</b>${inlineOf(D, Object.fromEntries(Object.entries(op.answer.properties ?? {}).map(([k, v]) => [k, /** @type {any} */ (v).type])))}</li></ul><small class="fk-on">${icon('plug')}${esc(fill(W.does, { word: op.provider, effect: D.ide.bar.effect[op.effect] }))} · ${esc(fill(W.kernel, { kernel: c.P.kernels.kernels.find((/** @type {any} */ k) => k.id === op.kernel)?.word ?? op.kernel }))}</small>` : '';
  return `<div class="fk-two fk-sejpane"><pre class="sej-out fk-json">${paint(D, null, fold(held, 52).join('\n'))}</pre><div><h4>${icon('target')}<span>${esc(op && !out ? W.authority : W.spec)}</span></h4><p class="fk-asked">${esc(asked ?? '')}</p>${wrote ? `<h4>${icon('file')}<span>${esc(W.wrote)}</span></h4><ul class="fk-wrotes">${wrote}</ul>` : ''}${contract}</div></div>`;
}
/** The lines the part open was written from, as its SEJ pane names them: each line once, the first eight, by where it stands in the draft now. @param {any} D @param {any} S */
function wroteAt(D, S) {
  const c = here(D, S), seen = new Set(), out = [];
  for (const f of formsOf(c.B, c.source, S.ide.part)) { const k = `${f.file}:${f.line}`; if (f.file && !seen.has(k)) { seen.add(k); out.push(f); } }
  return out.slice(0, 8).flatMap((f) => { const l = lineNow(D, S, f.file, f.line); return l ? [`at:${f.file}:${l}`] : []; });
}
/** A value's JSON folded to the pane, so a change reads without a scroll; any other text as it is. @param {string} t */
const tight = (t) => { try { return fold(JSON.parse(t), 58).join('\n'); } catch { return t; } };
/**
 * Two long values cut to what differs: each side's folded lines that the other hasn't, with the line after them, a gap told by its
 * count. The names the writing numbers as it goes ($when34) are compared without their numbers, and a line without the brackets it closes, so
 * one put in early doesn't mark the rest.
 * @param {any} a @param {any} b @param {string} gap @returns {[string, string]}
 */
function cutTo(a, b, gap) {
  const A = fold(a, 58), B = fold(b, 58), bare = (/** @type {string[]} */ x) => x.map((l) => l.replace(/\$([a-z]*)\d+/g, '$$$1').replace(/[ }\],]+$/, '')).join('\n'), d = diffLines(bare(A), bare(B));
  const side = (/** @type {string[]} */ own, /** @type {'a' | 'b'} */ n, /** @type {string} */ k) => {
    const at = d.filter((x) => x[n] != null), keep = new Set(at.flatMap((x, i) => (x.k === k ? [i, i + 1] : []))), out = /** @type {string[]} */ ([]);
    let skipped = 0;
    at.forEach((x, i) => { if (!keep.has(i)) { skipped++; return; } if (skipped) out.push(fill(gap, { n: skipped })); skipped = 0; out.push(own[/** @type {number} */ (x[n]) - 1]); });
    if (skipped) out.push(fill(gap, { n: skipped }));
    const told = out.filter((l) => l.startsWith(' ')), deep = told.length ? Math.min(...told.map((l) => l.length - l.trimStart().length)) : 0;
    return out.map((l) => (l.startsWith(' ') ? l.slice(deep) : l)).join('\n');
  };
  return [side(A, 'a', '-'), side(B, 'b', '+')];
}
/** What the last edit did to the SEJ, source by source. @param {any} D @param {any} S */
function changeHtml(D, S) {
  const W = D.ide.change, I = S.ide, c = here(D, S), was = I.was ? readProject(D, c.P, I.was) : null;
  if (!was) return `<p class="ed-note">${icon('info')}<span>${esc(W.none)}</span></p>`;
  const ids = changedIn(was, c.G);
  if (!ids.length) return `<p class="ed-note">${icon('check-circle')}<span>${esc(W.same)}</span></p>`;
  const bare = (/** @type {any} */ x) => x ?? null;
  const cut = new Map();
  const strips = ids.map((id) => stripOfSources(bare(was.sources?.[id]), bare(c.G.sources[id]), { D: D.X.D }));
  for (const x of strips) for (const ch of x.changes) if (ch.before && ch.after && typeof ch.before === 'object' && typeof ch.after === 'object' && Math.max(fold(ch.before, 58).length, fold(ch.after, 58).length) > 24) { const [a, b] = cutTo(ch.before, ch.after, W.gap); cut.set(canonical(ch.before), a).set(canonical(ch.after), b); }
  const show = (/** @type {string} */ t) => { if (cut.size) try { const x = cut.get(canonical(JSON.parse(t))); if (x) return x; } catch { /* not a value */ } return tight(t); };
  return `<section class="sej-strip fk-strip fk-idstrip">${strips.map((x) => stripHtmlOf(x, { D: D.X.D, W: D.X.words.strip, icon, paint: (/** @type {string} */ l, /** @type {string} */ t) => paint(D, l, show(t)) })).join('')}</section>`;
}
/** The way the last press went. @param {any} D @param {any} S */
function pathHtml(D, S) {
  const W = D.ide.path, c = here(D, S), hops = hopsNow(D, S), playing = S.fxAt != null && S.fxAt < ideSteps(D, S) - 1;
  if (!hops.length) return `<p class="ed-note">${icon('info')}<span>${esc(W.none)}</span></p>`;
  const say = (/** @type {any} */ v) => inlineOf(D, v);
  const says = (/** @type {any} */ h) => {
    if (/^(event|opens|entered|handed)$/.test(h.kind)) return `<b>${esc(h.word)}</b>${h.value && (typeof h.value !== 'object' || Object.keys(h.value).length) ? say(h.value) : ''}`;
    if (h.kind === 'ended') return `<b>${esc(h.word)}</b>${h.value ? `<span>${esc(h.value)}</span>` : ''}`;
    if (h.kind === 'call') return `<b>${esc(operationOf(c.P, h.provider)?.word ?? h.provider)}</b>${say(h.value)}`;
    if (h.kind === 'state') return h.value.length ? h.value.slice(0, 2).map((/** @type {any} */ x) => `<b>${esc(x.at.split('.').slice(1).join('.') || x.at)}</b>${say(x.was)}${icon('arrow-right')}${say(x.now)}`).join('') : `<b>${esc(W.same)}</b>`;
    if (h.kind === 'draw') return `<b>${esc(fill(W.elements, { n: h.value?.drawn ?? 0 }))}</b>`;
    const { added, changed, count } = h.value, says1 = changed.find((/** @type {any} */ x) => x.now);
    const more = added.length ? `<span>${esc(added.slice(0, 3).join(' · '))}</span>` : '';
    // What the page says now comes first, then how much more is on it.
    return says1 ? `<b>${esc(says1.now)}</b>${more}` : count ? `<b>${esc(fill(W.added, { n: count }))}</b>${more}` : `<b>${esc(W.nothing)}</b>`;
  };
  return `<ol class="fk-hops">${hops.map((/** @type {any} */ h) => { const K = W.kinds[h.kind], none = h.kind === 'shows' && !h.value.added.length && !h.value.changed.length, f = h.source && !none ? lineOfHop(D, S, h) : null, code = f && /^(event|entered|handed|call|draw)$/.test(h.kind) ? (c.rev.files[f.file] ?? '').split('\n')[f.line - 1].trim() : ''; return `<li class="fk-hop tone-${h.kind === 'call' ? 'violet' : h.kind === 'state' || h.kind === 'ended' ? 'green' : h.kind === 'draw' ? 'cyan' : 'gold'}${S.ide.hop === h.id ? ' on' : ''}${playing ? ' is-wait' : ''}" data-t="hop:${esc(h.id)}" tabindex="0" title="${esc(h.source ? shortOf(c.P, h.source) : '')}"><header>${icon(K.glyph)}<small>${esc(K.word)}</small>${f && h.kind !== 'opens' ? `<code><span>${esc(last(f.file))}</span>:${f.line}</code>` : ''}</header><span class="fk-hv">${says(h)}</span>${code ? `<span class="fk-hc">${paint(D, f.file, code)}</span>` : ''}</li>`; }).join(`<li class="fk-harrow" aria-hidden="true">${icon('arrow-right')}</li>`)}</ol>`;
}
/** The receipt of the live run, and whether it still covers the draft. @param {any} D @param {any} S */
function receiptHtml(D, S) {
  const W = D.ide.receipt, I = S.ide, c = here(D, S), r = I.receipt;
  if (!r) return `<p class="ed-note">${icon('info')}<span>${esc(W.none)}</span></p>`;
  const covers = c.R.ok && canonical(admissionOf(c.P, c.R)) === canonical(r.admission), rev = I.revs.find((/** @type {any} */ x) => x.n === r.n), app = runApp(D, c.P, readProject(D, c.P, rev.files), { id: 'live', label: '', given: c.P.live.given, answers: c.P.live.answers }, c.P.live.do), run = sourceRun(actOf(app, c.P.live.source), c.P.live.source);
  const row = (/** @type {string} */ g, /** @type {string} */ w, /** @type {string} */ v) => `<li>${icon(g)}<b>${esc(w)}</b><span>${v}</span></li>`, R = W.rows;
  return `<div class="fk-two fk-receipt"><ul class="fk-rrows">${row('digest', R.revision, `<code>${r.n} · ${esc(r.admission.digest.slice(0, 31))}…</code>`)}${row('plug', R.binding, Object.entries(r.admission.bindings).map(([p, b]) => `<code>${esc(p)}</code> · ${esc(/** @type {any} */ (b).kernel)} · <code>${esc(short(/** @type {any} */ (b).contract))}</code>`).join('<br>'))}${row('admission', R.scope, esc(r.grant.says))}${row('target', R.ended, `<code>${esc(run?.outcome ?? '')}</code>`)}${row('cloud', R.answer, inlineOf(D, Object.values(c.P.live.answers)[0]))}${row('stopwatch', R.ran, esc(`${r.id} · ${fill(W.ms, { at: r.at.slice(0, 16).replace('T', ' '), ms: r.ms })}`))}</ul><div class="fk-covers tone-${covers ? 'ok' : 'red'}">${icon(covers ? 'verified' : 'stale')}<b>${esc(covers ? W.covers : W.not)}</b><span>${esc(covers ? W.coversSays : W.notSays)}</span></div></div>`;
}
/** @param {any} D @param {any} S @param {any} M */
function paneHtml(D, S, M) {
  const I = S.ide, c = here(D, S), at = D.ide.panes.find((/** @type {any} */ p) => p.id === I.pane), all = worth(c);
  // The agent's dock carries the findings while it's open; the pane carries them when it isn't.
  const found = S.dock ? [] : all, bad = all.length + M.ties.filter((/** @type {any} */ t) => t.reached && !t.same).length;
  const tabs = D.ide.panes.filter((/** @type {any} */ p) => p.id !== 'receipt' || c.P.live).map((/** @type {any} */ p) => btn(`pane:${p.id}`, `${icon(p.glyph)}<span${p.id === I.pane ? '' : ' class="sr"'}>${esc(p.label)}</span>${p.id === 'checks' && bad ? `<i class="fk-bad">${bad}</i>` : ''}`, `seg-b${p.id === I.pane ? ' on' : ''}`, `${p.label}. ${p.about}`)).join('');
  const body = I.pane === 'sej' ? sejHtml(D, S) : I.pane === 'change' ? changeHtml(D, S) : I.pane === 'path' ? pathHtml(D, S) : I.pane === 'receipt' ? receiptHtml(D, S) : `<div class="fk-checks${found.length ? ' has-found' : ''}">${found.length ? `<div class="fk-finds">${findingsHtml(D, S, found)}</div>` : ''}${tieoutHtml(D, S, M)}</div>`;
  return `<section class="fk-idp fk-idpane is-${esc(I.pane)}" aria-label="${esc(at.label)}"><header class="fk-idh"><span class="seg">${tabs}</span><span class="fk-tools">${I.part || S.tie ? btn('close', icon('x'), 'tb icon-only', D.surface.file.close) : ''}${wideBtn(D, S, 'pane')}</span></header><div class="fk-idbody">${body}</div></section>`;
}

// ------------------------------------------------------------------ the bar, the screen and the dock

/** What stands in the shell's bar for a project: where its draft stands, what its circuits reach, what was declared about them, and its two runs. @param {any} D @param {any} S */
export function ideBar(D, S) {
  const W = D.ide.bar, c = here(D, S), waits = admitWaits(D, S), I = S.ide;
  const rev = I.revs.find((/** @type {any} */ r) => r.digest === c.R.digest), state = !c.R.ok && c.R.error?.file !== null ? guideWord('alert', W.unread, '', 'tone-red') : !c.R.ok ? guideWord('pencil', W.draft, W.draftSays, 'tone-amber') : rev ? guideWord('revision', fill(W.revision, { n: rev.n }), fill(W.revisionSays, { digest: short(c.R.digest) }), 'tone-green') : guideWord('pencil', c.rev ? W.changed : W.draft, W.draftSays, 'tone-amber');
  const props = c.draft.properties.map((/** @type {any} */ p) => guideWord(p.breaks.length ? 'alert' : p.glyph, p.word, `${p.says}\n${p.breaks.length ? fill(W.breaks, { list: p.breaks.map((/** @type {any} */ b) => b.provider).join(', ') }) : W.holds}`, p.breaks.length ? 'tone-red' : 'tone-green')).join('');
  const admit = c.P.live ? (waits === null ? btn('admit:go', `${icon('bolt')}<span>${esc(W.admit)}</span>`, 'act', fill(W.admitSays, { grant: c.P.live.grant.says })) : `<button type="button" class="act" disabled title="${esc(waits)}">${icon('bolt')}<span>${esc(W.admit)}</span></button>`) : '';
  const shown = c.unread ? null : revisionShown(S, c), Wd = D.ide.board.download;
  const sej = c.unread ? '' : btn('sej:all', `${icon('download')}<span>${esc(Wd.all)}</span>`, 'act', fill(Wd.allSays, { side: shown ? fill(Wd.revision, { n: shown.n }) : Wd.draft }));
  return `<span class="fk-idbar">${state}${props}<span class="fk-idacts">${sej}${I.history.length ? btn('undo', `${icon('undo')}<span class="sr">${esc(W.undo)}</span>`, 'tb icon-only', W.undo) : ''}${c.unread && !readable(D, S) ? `<button type="button" class="act primary" disabled title="${esc(D.reading ? D.ide.board.reading : D.ide.board.unread)}">${icon('play')}<span>${esc(W.run)}</span></button>` : c.unread ? btn('run:go', `${icon('play')}<span>${esc(W.run)}</span>`, 'act primary is-due', W.runSays) : !c.P.page && !c.P.fixtures.length ? `<button type="button" class="act primary" disabled title="${esc(W.noFixture)}">${icon('play')}<span>${esc(W.run)}</span></button>` : btn('run:go', `${icon('play')}<span>${esc(W.run)}</span>`, `act primary${c.changed || !c.rev ? ' is-due' : ''}`, W.runSays)}${admit}</span></span>`;
}
/** A guide that shows its word beside its icon. @param {string} g @param {string} word @param {string} about @param {string} cls */
const guideWord = (g, word, about, cls) => guide(g, word, about, `fk-gw ${cls}`);

/** Each view that can be given the screen, by the name its control gives it. @type {Record<string, (D: any, S: any) => string>} */
const PANES = { src: sourceHtml, board: scenarioBoardHtml, prev: previewHtml, pane: (D, S) => paneHtml(D, S, boardOf(D, S)) };

/** The project: its files and source, its circuit on the board, its preview, and the pane that says what holds, what a part is, what changed and the way a press went. @param {any} D @param {any} S */
/** What was typed where the page hides it, hidden in what the IDE says of the run: never in the code, or in the field itself. @param {any} D @param {any} S @returns {(html: string) => string} */
function hiding(D, S) {
  const all = [...(here(D, S).app?.secrets ?? [])].sort((a, b) => b.length - a.length);
  return (html) => all.reduce((h, s) => { const e = esc(s), q = esc(JSON.stringify(s)); const x = h.split(q).join(esc('"••••••"')); return s.length > 4 ? x.split(e).join('••••••') : x; }, html);
}
export function ideScreen(D, S) {
  if (here(D, S).unread) return unreadScreen(D, S);
  const hide = hiding(D, S);
  const M = boardOf(D, S), pinned = M.ties.some((/** @type {any} */ t) => t.id === S.tie && t.reached);
  // A view given the screen is laid over the others, which keep their place and their scroll beneath it, and can't be reached while it is.
  const on = wideOf(S), lay = (/** @type {string} */ id, /** @type {string} */ html) => (on.length ? html.replace('<section class="', on[0] === id ? '<section class="is-wide ' : on.includes(id) ? '<section class="is-beside ' : '<section inert class="') : html);
  return `<div class="fk-page fk-idpage">${S.ide.wide ? '' : githubHtml(D, S)}<div class="fk-ide fk-board fk-b-ide${pinned ? ` pin-${S.tie}` : ''}${on.length ? ' has-wide' : ''}${on.length > 1 ? ' has-side' : ''}">${tieStyle('ide', M.ties)}<div class="fk-idleft">${lay('tree', treeHtml(D, S))}${lay('src', sourceHtml(D, S))}</div><div class="fk-idright">${lay('board', hide(scenarioBoardHtml(D, S)))}<div class="fk-idlow">${lay('prev', previewHtml(D, S))}${lay('pane', hide(paneHtml(D, S, M)))}</div></div></div></div>`;
}

/**
 * Project with no project chosen: the coding agent's own projects (D.places, as list-agent-conversations answered them), each opened here
 * when pressed, or why they couldn't be read. @param {any} D @param {any} S
 */
export function ideChoose(D, S) {
  const W = D.ide.projects, L = D.places ?? { code: null, projects: [] };
  const body = L.code ? `<p class="ed-note">${icon('alert')}<span>${esc(fill(W.failed, { code: L.code }))}</span></p>`
    : !L.projects.length ? `<p class="ed-note">${icon('info')}<span>${esc(W.none)}</span></p>`
    : `<ul class="fk-tree">${L.projects.map((/** @type {any} */ p) => `<li class="fk-tf"><button type="button" class="fk-tfb" data-t="project:${esc(p.projectId)}" title="${esc(fill(W.open, { name: p.name }))}">${icon('cube')}<span>${esc(p.name)}</span></button></li>`).join('')}</ul>`;
  const making = D.making === true ? `<p class="ed-note">${icon('stopwatch')}<span>${esc(W.creating)}</span></p>` : D.making ? `<p class="ed-note is-red">${icon('alert')}<span>${esc(fill(W.refused, { code: D.making }))}</span></p>` : '';
  const make = `<div class="fk-newproj"><label><span>${esc(W.new)}</span><input data-t="input:project-name" data-form="projectName" value="${esc(S.form.projectName ?? '')}" placeholder="${esc(W.name)}" aria-label="${esc(W.name)}"${D.making === true ? ' disabled' : ''}></label>${btn('project:new', `${icon('plus')}<span>${esc(W.create)}</span>`, 'act primary', W.made, D.github?.busy || D.making === true)}</div>${making}`;
  const waits = D.added ? `<p class="fk-added" role="status">${esc(D.added)}</p>` : '';
  return `<div class="fk-page fk-idpage"><section class="fk-idp fk-idchoose" aria-label="${esc(W.head)}"><header class="fk-idh">${icon('folder')}<b>${esc(W.head)}</b>${guide('info', W.head, W.about, 'icon-only')}</header>${waits}${githubHtml(D, S)}${make}${body}</section></div>`;
}

/** A file of the project's code. @param {string} f */
const code = (f) => f !== DECLARED && /\.m?[jt]s$/.test(f);
/**
 * The steps to a project's first run, each said done or offered: its first file (named and made here), its declaration (one press adds
 * it, from the first file), and Run circuit, with what it waits for. @param {any} D @param {any} S @param {string} why the reading's word
 */
function startHtml(D, S, why) {
  const W = D.ide.start, I = S.ide, c = here(D, S), files = Object.keys(I.files).filter(code), declared = DECLARED in I.files && files.includes(c.P.entry);
  const step = (/** @type {number} */ n, /** @type {any} */ x, /** @type {boolean} */ done, /** @type {string} */ said, /** @type {string} */ act) =>
    `<li class="fk-startstep${done ? ' is-done' : ''}"><i>${done ? icon('check') : n}</i><div><b>${esc(x.word)}</b><span>${esc(done ? said : x.says)}</span>${done ? '' : act}</div></li>`;
  const fileAct = `<div class="fk-newproj"><input data-t="input:file" data-form="file" value="${esc(S.form.file ?? '')}" placeholder="${esc(W.file)}" aria-label="${esc(W.steps.file.word)}">${btn('new:go', `${icon('plus')}<span>${esc(W.create)}</span>`, 'act primary', W.create)}${addsHtml(D, 'act', true)}</div>${D.adds ? `<small>${esc(D.ide.tree.add.drop)}</small>` : ''}`;
  const declareAct = files.length ? btn('start:declare', `${icon('braces')}<span>${esc(W.declare)}</span>`, 'act primary', W.declare) : `<small>${esc(W.waits.file)}</small>`;
  const runAct = readable(D, S) ? btn('run:go', `${icon('play')}<span>${esc(W.run)}</span>`, 'act primary', W.steps.run.says) : `<small>${esc(!files.length ? W.waits.file : !declared ? W.waits.declare : why)}</small>`;
  return `<div class="fk-start"><h3>${icon('sparkle')}<span>${esc(W.head)}</span></h3><p>${esc(W.about)}</p><ol>${step(1, W.steps.file, files.length > 0, fill(W.steps.file.done, { n: files.length }), fileAct)}${step(2, W.steps.declare, declared, fill(W.steps.declare.done, { entry: c.P.entry ?? '' }), declareAct)}${step(3, W.steps.run, false, '', runAct)}</ol>${why && declared && files.length ? `<p class="ed-note">${icon(D.reading ? 'stopwatch' : 'info')}<span>${esc(why)}</span></p>` : ''}</div>`;
}

/**
 * A draft no reading has answered yet: its files and its source as they stand, and, where its circuits, its preview and its checks would be,
 * that the code can't be read yet and why. @param {any} D @param {any} S
 */
function unreadScreen(D, S) {
  const W = D.ide.board, c = here(D, S), on = S.ide.wide === 'src', why = D.reading ? W.reading : c.R.error?.says ?? '';
  const lay = (/** @type {string} */ id, /** @type {string} */ html) => (on ? html.replace('<section class="', id === 'src' ? '<section class="is-wide ' : '<section inert class="') : html);
  const note = `<p class="ed-note">${icon('alert')}<span>${esc(W.unread)}${why ? ` ${esc(why)}` : ''}</span></p>`;
  const board = `<section class="fk-idp fk-idboard" aria-label="${esc(W.circuit)}"><header class="fk-idh">${icon('route')}<b>${esc(W.circuit)}</b></header><div class="fk-idbody">${startHtml(D, S, why)}</div></section>`;
  const prev = `<section class="fk-idp fk-idprev" aria-label="${esc(D.ide.preview.head)}"><header class="fk-idh">${icon('desktop')}<b>${esc(D.ide.preview.head)}</b></header><div class="fk-uibox"><p class="ed-note">${icon('info')}<span>${esc(D.ide.preview.waits)}</span></p></div></section>`;
  const source = S.ide.tab in S.ide.files ? sourceHtml(D, S) : `<section class="fk-idp fk-idsrc" aria-label="${esc(D.ide.tree.head)}"><div class="fk-idbody"><p class="ed-note">${icon('info')}<span>${esc(D.ide.source.none)}</span></p></div></section>`;
  return `<div class="fk-page fk-idpage">${S.ide.wide ? '' : githubHtml(D, S)}<div class="fk-ide fk-board fk-b-ide${on ? ' has-wide' : ''}"><div class="fk-idleft">${lay('tree', treeHtml(D, S))}${lay('src', source)}</div><div class="fk-idright">${lay('board', board)}<div class="fk-idlow is-one">${lay('prev', prev)}</div></div></div></div>`;
}

/** The agent beside the project: what was asked, what it wrote, and what it found on the same board the person reads, every piece of it one revision's. @param {any} D @param {any} S */
export function ideDock(D, S) {
  const W = D.ide.dock, I = S.ide, c = here(D, S), found = worth(c).filter((/** @type {any} */ f) => f.kind !== 'import');
  const turns = I.turns.map((/** @type {any} */ t) => `<li class="fk-say is-${t.by}">${icon(t.by === 'agent' ? 'sparkle' : 'user')}<div><span>${esc(t.says)}</span>${(t.wrote ?? []).map((/** @type {any} */ w) => `<small class="fk-on">${icon('file')}${esc(fill(W.wrote, { file: last(w.file), added: w.added, removed: w.removed }))}</small>`).join('')}</div></li>`).join('');
  const M = found.length ? boardOf(D, S) : null, pins = M ? { board: sha256(canonical({ lay: M.lay.parts.map((/** @type {any} */ p) => [p.t, p.x, p.y]), marks: M.marks })), circuit: c.G.digest, properties: sha256(canonical(c.P.intent.properties)), fixtures: sha256(canonical(c.draft.runs.map((/** @type {any} */ r) => [r.f.id, r.outcome]))) } : {};
  const rev = I.revs.find((/** @type {any} */ r) => r.digest === c.G.digest), looked = found.length ? `<h4>${icon('inspect')}<span>${esc(W.looked)}</span></h4><div class="fk-pins">${Object.entries(W.evidence).map(([k, e]) => guide(/** @type {any} */ (e).glyph, /** @type {any} */ (e).word, `${/** @type {any} */ (pins)[k].slice(0, 23)}…${rev ? `\n${fill(W.pinned, { n: rev.n, digest: short(rev.digest) })}` : ''}`)).join('')}</div>` : '';
  return `<aside class="ag-dock fk-dock fk-iddock" aria-label="${esc(D.ide.dock.title)}"><header>${icon('sparkle')}<div><b>${esc(W.title)}</b><small>${esc(W.line)}</small></div></header><ol class="fk-says" data-n="${I.turns.length}">${turns}</ol>${findingsHtml(D, S, found, 'in-dock')}${looked}<div class="fk-compose"><textarea class="fk-ask" data-t="input:ask" data-form="ask" rows="2" placeholder="${esc(W.ask)}" aria-label="${esc(W.ask)}">${esc(S.form.ask ?? '')}</textarea>${btn('ask:go', icon('arrow-up'), 'act primary icon-only', W.send)}</div></aside>`;
}

export { composed };
