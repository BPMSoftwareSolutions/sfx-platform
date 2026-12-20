// @ts-check
/**
 * The foundry's screens, drawn in circuit maintenance's shell (its top bar, view bar, stage, lenses, tiles, chips and the agent's dock,
 * styles/circuit.css) from the bundle alone, and the state each beat leaves. Every circuit is circuit maintenance's drawing of an SEJ source
 * the writer wrote (layoutCircuit, drawCircuit), lit by a run of the shared engine (lightsOf). Every word is data/surface.json's.
 *
 * Six views, narrow and deep: Estate (the organization, a chip for every repository), Work (a repository opened to work in, as an engineer
 * works in an IDE: js/work.js, from circuit maintenance's workspace engine), Repository (its files accounted for and its ways in,
 * each a circuit, bound to the capability they share), Inspect (the original, the circuit and the SEJ as one selection), Modules (the
 * responsibilities as circuits, the proposals tied on them) and Verify (the cases over the circuit, original against circuit, tie by tie).
 *
 *   initial(D, id) · begin(D, s, k) · apply(D, s, t) · seek(D, id, k) · targets(D, s) · viaOf(D, s, t) · shellHtml(D, s)
 */
import { fill } from '../../sej/js/model.js';
import { icon } from '../../workbench/js/lens.js';
import { kernelOfProvider } from '../../sej/js/kernels.js';
import { layoutCircuit } from '../../workbench/js/layout.js';
import { drawCircuit, cut } from '../../workbench/js/draw.js';
import { lightsOf } from '../../workbench/js/lights.js';
import { preview as sejPreview } from '../../sej/js/sej.js';
import { revealOfDoc, linkedRevealHtmlOf, stripOfSources, stripHtmlOf } from '../../sej/js/sej-strip.js';
import { specOfPart } from '../../sej/js/feature.js';
import { paintOf, lineOf, linesOf as paintedLines, inlineOf, editOf } from '../../agent/js/syntax.js';
import { namedLayout } from '../../agent/js/meaning.js';
import { pressOf, recordOf, select, shownOf, targetsOf, explorerViewOf as viewOf } from '../../sej/js/explorer.js';
import { copyOf as workCopy, fieldOf as workField, openedWorkspace as workOpened, pressOf as workPress, problemsOf as workProblems, workspaceProjectOf as workProject, workspaceStateOf as workState, targetsOf as workTargets } from '../../sej/js/workspace.js';
import { workEvidence, workPage, workPart, workParts, workRecord } from './work.js';
import { fileReadOf, validOrganization } from './sources.js';
import GL from '../data/glyphs.json' with { type: 'json' };

export const esc = (/** @type {any} */ v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** @param {any} scene */
export const beatsOf = (scene) => scene.chapters.flatMap((/** @type {any} */ c) => c.beats.map((/** @type {any} */ b) => ({ ...b, chapter: c.id })));

// ------------------------------------------------------------------ the state

/** @param {any} D @param {string} id */
export function initial(D, id) {
  const st = D.scenes?.[id]?.start ?? {};
  return {
    scene: id, at: 0, view: st.view ?? 'estate', dock: !!st.dock, said: /** @type {any[]} */ ([...(st.said ?? [])]), form: /** @type {Record<string, string>} */ ({}),
    connected: !!st.connected, granting: false, discovered: !!st.discovered, read: !!st.read,
    writing: st.writing ?? D.roles?.first, source: D.writings?.[D.roles.first]?.root, sel: /** @type {string | null} */ (null), line: /** @type {number | null} */ (null),
    proposed: !!st.proposed, decisions: /** @type {Record<string, string>} */ ({ ...(st.decisions ?? {}) }), ran: /** @type {string[]} */ ([...(st.ran ?? [])]),
    [D.explorer.panel.shown]: st[D.explorer.panel.shown] ?? true, open: /** @type {string[]} */ ([]), shut: /** @type {string[]} */ ([]),
    [D.workspace.doc.state]: st.work ? { ...workOpened(D.workspace.doc, workProject(D, D.workspace.doc)), ...st.work } : null,
    kase: /** @type {string | null} */ (null), tie: /** @type {string | null} */ (null), learned: !!st.learned, authorized: false, replaced: false, pick: /** @type {string | null} */ (null), quiet: false, focus: /** @type {string | null} */ (null),
    // Inspect's editor: the file it shows (null: the converted file, where there is one), the files opened as tabs, the pages of each
    // drawn, and each file's read as the page reports it (pending, unavailable, failed:<code>).
    opened: /** @type {string | null} */ (null), tabs: /** @type {string[]} */ ([]), more: /** @type {Record<string, number>} */ ({}), reading: /** @type {Record<string, string>} */ ({}),
  };
}

/** The file the repository's reading converts, where it holds a reconstruction. @param {any} D */
const convertedOf = (D) => (D.writings ? D.code.file : null);
/** The file Inspect's editor shows: the one opened last, else the converted file. @param {any} D @param {any} s */
export const editedOf = (D, s) => s.opened ?? convertedOf(D);
/** Inspect's editor's tabs: the converted file first, then each file opened, in the order opened. @param {any} D @param {any} s */
const tabsOf = (D, s) => { const c = convertedOf(D); return [...(c ? [c] : []), ...(s.tabs ?? []).filter((/** @type {string} */ p) => p !== c)]; };
/** The tabs once a file is opened. @param {any} D @param {any} s @param {string} p */
const tabsWith = (D, s, p) => (p === convertedOf(D) || (s.tabs ?? []).includes(p) ? s.tabs ?? [] : [...(s.tabs ?? []), p]);
/** The selection once the editor shows a file: its explorer row, as that row's press selects it, so the sidebar shows its record.
 * @param {any} D @param {any} s @param {string | null} p */
const shownFocus = (D, s, p) => (p ? { focus: `${D.explorer.targets.file}:${p}`, dock: true, quiet: false } : { focus: null });
/** A file's lines as the page holds them (the explorer's content: the text read for it), or null when none is held. @param {any} D @param {string} p */
export const textOf = (D, p) => { const lines = select(D, D.explorer.record.content, p); return lines.length || D.files?.some(f => f.path === p && f.lines?.length === 0) ? lines : null; };
/** The record a file's text is held in: its digest and where it was read from. @param {any} D @param {string} p */
const heldOf = (D, p) => { const C = D.explorer.record.content; return select(D, { list: C.list, match: C.match }, p)[0] ?? null; };

/** As beat k begins: the agent's turn, when the beat is the agent's. @param {any} D @param {any} s @param {number} k */
export function begin(D, s, k) {
  const b = beatsOf(D.scenes[s.scene])[k];
  let x = { ...s, at: k + 1 };
  // The agent's words carry the bundle's facts ({files}, {held}, …), never a count typed into a scene.
  if (b?.agent) x = { ...x, ...(b.agent.set ?? {}), dock: true, said: [...x.said, { glyph: b.agent.glyph ?? GL.agent, says: fill(b.agent.says, D.facts), evidence: b.agent.evidence ?? [] }] };
  return x;
}

/** Whether a merge has been accepted. @param {any} D @param {any} s */
const mergedOf = (D, s) => D.boundary.proposals.some((/** @type {any} */ p) => p.kind === 'merge' && s.decisions[p.id] === 'accepted');
/** The writing at a revision of the rules and of the boundary, as the subject names its writings. @param {any} D @param {number} rules @param {number} boundary */
const writingAt = (D, rules, boundary) => D.subject.writings.find((/** @type {any} */ w) => w.rules === rules && w.boundary === boundary)?.id ?? null;
/**
 * The writing the state has reached: the rules' last revision once a rule is learned, else their first; the boundary where an accepted
 * merge lands, else the first that names modules once they are proposed, else the method written whole.
 * @param {any} D @param {any} s
 */
function reached(D, s) {
  const W = D.subject.writings, rules = s.learned ? Math.max(...W.map((/** @type {any} */ w) => w.rules)) : Math.min(...W.map((/** @type {any} */ w) => w.rules));
  const merges = D.boundary.proposals.filter((/** @type {any} */ p) => p.kind === 'merge' && s.decisions[p.id] === 'accepted').map((/** @type {any} */ p) => p.at);
  const modules = Math.min(...D.boundary.revisions.filter((/** @type {any} */ r) => r.modules).map((/** @type {any} */ r) => r.n));
  return writingAt(D, rules, merges.length ? Math.max(...merges) : s.proposed ? modules : 1) ?? s.writing;
}

/** The state after a target is pressed. @param {any} D @param {any} s @param {string} t */
export function apply(D, s, t) {
  // The workspace's presses are its engine's, from its document (circuit maintenance's js/workspace.js): what changes, and whose record
  // the sidebar shows. Opening a repository to work in takes the page to Work.
  const WX = D.workspace.doc, ws = D.workspace.project && workPress(D, WX, s, t);
  if (ws) return { ...s, ...ws.state, ...(ws.select === undefined ? {} : { focus: ws.select, dock: ws.select ? true : s.dock, quiet: false }), ...(t.startsWith(`${WX.targets.open}:`) ? { view: 'work', focus: null } : {}) };
  // The explorer's presses are its engine's, from its document: what changes, whose record the sidebar shows, and the file the editor opens:
  // the working copy's editor on Work, Inspect's editor on the repository's reading.
  const ex = pressOf(D, exDoc(D, s), exState(D, s), t);
  if (ex) {
    let x = { ...s, ...ex.state, ...(ex.select === undefined ? {} : { focus: ex.select, dock: ex.select ? true : s.dock, quiet: false }) };
    if (ex.open && exDoc(D, s) === D.workspace.explorer) { const o = D.workspace.project ? workPress(D, WX, x, `${WX.targets.tab}:${ex.open}`) : null; if (o) x = { ...x, ...o.state }; }
    else if (ex.open) x = { ...x, opened: ex.open, tabs: tabsWith(D, s, ex.open),
      ...(D.commands && { view: s.view === 'work' ? 'work' : 'inspect', ...shownFocus(D, s, ex.open) }) };
    return x;
  }
  const [kind, ...rest] = t.split(':'), id = rest.join(':');
  switch (kind) {
    case 'agent': return { ...s, dock: !s.dock };
    case 'ask': return { ...s, said: [...s.said, { you: true, says: s.form.ask ?? '' }], form: { ...s.form, ask: '' } };
    case 'view': return { ...s, focus: null, quiet: false, view: id, sel: null, line: null, tie: null, pick: null, dock: id === 'inspect' ? true : s.dock };
    case 'connect': return { ...s, granting: !s.granting };
    case 'grant': return { ...s, granting: false, connected: true };
    // Everything drawn is selectable: pressed, the sidebar shows the record it is drawn from and the process that produced it.
    case 'repo': case 'lane': case 'measure': case 'dep': case 'area': case 'op': case 'credit': case 'test': case 'pin': case 'guide': return { ...s, focus: s.focus === t ? null : t, dock: true, quiet: false };
    case 'open': return { ...s, view: 'repository', sel: null, pick: null, focus: null, quiet: false };
    case 'chip': return { ...s, focus: null, quiet: false, view: 'inspect', source: D.writings[D.roles.first].root, writing: s.view === 'repository' ? D.roles.first : s.writing, sel: null, line: null, pick: null, dock: true };
    // A chip is a circuit: pressed, the sidebar shows its source, whole.
    case 'module': case 'way': return { ...s, focus: null, quiet: false, pick: s.pick === id ? null : id, dock: true };
    case 'source': return { ...s, source: id, sel: null, line: null };
    case 'writing': { const w = D.writings[id]; return { ...s, writing: id, source: w.sources[s.source] ? s.source : w.root, sel: null, line: null }; }
    case 'line': { const n = Number(id); if (s.line === n) return { ...s, focus: null, line: null, sel: null }; const parts = partsOfLine(D, s, n); return { ...s, focus: null, line: n, sel: parts[0] ?? null, dock: true, quiet: false }; }
    // Any part of a circuit pressed: the sidebar shows the SEJ behind it.
    case 'part': return { ...s, focus: null, quiet: false, sel: s.sel === id ? null : id, line: null, dock: true };
    // Close dismisses what the sidebar shows: the part or chip pressed, else the case, else the source's overview.
    case 'close': return s.focus ? { ...s, focus: null } : s.sel || s.line || s.pick ? { ...s, sel: null, line: null, pick: null } : s.kase && s.view === 'verify' ? { ...s, kase: null, tie: null } : { ...s, quiet: true };
    case 'propose': return { ...s, proposed: true, view: 'modules', writing: reached(D, { ...s, proposed: true }) };
    case 'accept': { const x = { ...s, decisions: { ...s.decisions, [id]: 'accepted' } }; return { ...x, writing: reached(D, x) }; }
    case 'decline': return { ...s, decisions: { ...s.decisions, [id]: 'declined' } };
    case 'run': return { ...s, focus: null, quiet: false, view: 'verify', ran: s.ran.includes(s.writing) ? s.ran : [...s.ran, s.writing], kase: s.kase ?? firstDiffer(D, s.writing) ?? D.cases.cases[0].id, tie: null, sel: null, dock: true };
    case 'case': return s.kase === id ? { ...s, focus: null, kase: null, tie: null, sel: null } : { ...s, focus: null, quiet: false, kase: id, tie: null, sel: null, dock: true };
    case 'tie': return { ...s, focus: null, quiet: false, tie: s.tie === id ? null : id, dock: true };
    case 'learn': { const x = { ...s, learned: true }; const w = reached(D, x); return { ...x, writing: w, ran: x.ran.includes(w) ? x.ran : [...x.ran, w], tie: null }; }
    case 'authorize': return { ...s, authorized: true, replaced: true };
    // Inspect's editor: a tab pressed shows its file; a tab closed shows the one before it; More draws the next page; Read again lets the
    // page read a file whose read failed.
    // A tab pressed shows its file and selects it, as the explorer's press does: its row and its record follow the editor.
    case 'opened': return { ...s, opened: id, tabs: tabsWith(D, s, id), ...shownFocus(D, s, id) };
    case 'unopen': {
      const list = tabsOf(D, s), left = list.filter((p) => p !== id), shown = editedOf(D, s) === id;
      const opened = shown ? left[Math.max(0, list.indexOf(id) - 1)] ?? null : s.opened, x = { ...s, tabs: (s.tabs ?? []).filter((/** @type {string} */ p) => p !== id), opened };
      return shown ? { ...x, ...shownFocus(D, x, editedOf(D, x)) } : x;
    }
    case 'more': return { ...s, more: { ...s.more, [id]: (s.more?.[id] ?? 1) + 1 } };
    case 'reread': { const { [id]: _, ...rest } = s.reading ?? {}; return { ...s, reading: rest }; }
    case 'cam': case 'theme': return s;
    default: throw new Error(`no target ${t}`);
  }
}
/** @param {any} s @param {string} t @param {string} text */
export const typeIn = (s, t, text) => ({ ...s, form: { ...s.form, [t.replace(/^input:/, '')]: text } });
/**
 * What a beat types leaves in its field: the text itself, else added to what the field holds (append), else put in after the first place the
 * field holds the anchor (after), as a person puts the caret there and types. A file's field holds the file as the editor has it.
 * @param {any} D @param {any} s @param {any} a
 */
export function typedOf(D, s, a) {
  const name = String(a.type).replace(/^input:/, ''), WX = D.workspace.doc, W = workState(WX, s);
  const file = W ? workProject(D, WX).repository.files.find((/** @type {string} */ p) => workField(WX, p) === name) : null;
  const was = String(s.form[name] ?? (file ? (W.saved[file] ?? workProject(D, WX).repository.kept.find((/** @type {any} */ k) => k.path === file).text) : ''));
  if (a.after != null) { const i = was.indexOf(a.after); if (i < 0) throw new Error(`${a.type}: the field holds no ${a.after}`); return was.slice(0, i + a.after.length) + a.text + was.slice(i + a.after.length); }
  return a.append ? was + a.text : a.text;
}
/** Whether Work in it stands for a repository's record: the foundry holds its project, and it isn't the one open on Work. @param {any} D @param {any} s @param {string} focus */
const workable = (D, s, focus) => { const WX = D.workspace.doc, id = workProject(D, WX)?.repository.id; return !!id && s.focus === focus && focus === `repo:${id}` && !(s.view === 'work' && workState(WX, s)?.repo === id); };
/** The explorer's document on this view: the working copy's on Work, else the reading's. @param {any} D @param {any} s */
export const exDoc = (D, s) => (s.view === 'work' && (!D.commands || D.workspace.project) ? D.workspace.explorer : D.explorer);
/**
 * The state the explorer reads on this view: on Work, the workspace's with what the working copy changed and what the last build found,
 * by file, so the rows it names are marked. @param {any} D @param {any} s
 */
export function exState(D, s) {
  const WX = D.workspace.doc, W = workState(WX, s);
  if (s.view !== 'work' || !W) return s;
  return { ...s, [WX.state]: { ...W, changed: workCopy(D, WX, s).changed, problems: workProblems(D, WX, s).map((d) => d.file) } };
}
/** The first case a writing differs on. @param {any} D @param {string} w */
const firstDiffer = (D, w) => D.parity[w]?.differ[0] ?? null;

/** The state after the first k beats of a scene. @param {any} D @param {string} id @param {number} k */
export function seek(D, id, k) {
  let s = initial(D, id);
  for (const [j, b] of beatsOf(D.scenes[id]).slice(0, k).entries()) {
    s = begin(D, s, j);
    for (const a of b.do) {
      const t = a.click ?? a.hover ?? a.type;
      if (!t) continue;
      if (!targets(D, s).has(t)) { const v = viaOf(D, s, t); if (v) s = apply(D, s, v); }
      if (a.click) s = apply(D, s, a.click);
      else if (a.type) s = typeIn(s, a.type, typedOf(D, s, a));
    }
  }
  return { ...s, at: k };
}

/** What a person presses first to bring a target into view. @param {any} D @param {any} s @param {string} t */
export function viaOf(D, s, t) {
  if (!s.dock && /^(input:ask|ask:go)$/.test(t)) return 'agent';
  return null;
}

// ------------------------------------------------------------------ what the screen draws, and what each part is

/** A writing, as it reads: the method at its revisions, and its role where the writings' revisions give it one. @param {any} D @param {string} id */
const writingLabel = (D, id) => { const w = D.writings[id]; return w ? fill(D.surface.inspect.writing, { rules: w.rules, boundary: w.boundary }) : id; };
/** @param {any} D @param {string} id */
const writingAbout = (D, id) => { const w = D.writings[id], role = Object.entries(D.roles).find(([, v]) => v === id)?.[0]; return `${fill(D.surface.writings.template, { rules: w.rules, boundary: w.boundary })}${role ? `: ${D.surface.writings[role]}` : ''}`; };
/** The writing shown and the source in it. @param {any} D @param {any} s */
const wOf = (D, s) => D.writings[s.writing];
const srcOf = (/** @type {any} */ D, /** @type {any} */ s) => wOf(D, s).sources[s.source] ? s.source : wOf(D, s).root;
/** The parts of the source shown that a line of the original wrote. @param {any} D @param {any} s @param {number} n */
function partsOfLine(D, s, n) {
  const w = wOf(D, s), cr = w.credits[srcOf(D, s)] ?? {};
  const covers = (/** @type {any} */ c) => c?.lines && n >= c.lines[0] && n <= (c.lines[1] ?? c.lines[0]);
  return Object.entries(cr).filter(([, c]) => covers(c) || (c.catches ?? []).some(covers)).map(([k]) => k.replace(/^outcome:/, 'variant:'));
}
/** The lines of the original a part of the source shown was written from. @param {any} D @param {any} s @param {string} part */
function linesOfPart(D, s, part) {
  const w = wOf(D, s), cr = w.credits[srcOf(D, s)] ?? {}, [kind, ...rest] = part.split(':'), id = rest.join(':');
  const c = kind === 'operation' ? cr[`operation:${id}`] : kind === 'variant' ? cr[`outcome:${id}`] : null;
  if (!c?.lines) return [];
  if (kind === 'variant') return [...c.lines];
  // A step's own lines, and the lines of each catch that decides its value.
  const out = [];
  for (const r of [c, ...(c.catches ?? []).filter(Boolean)]) if (r.lines) for (let l = r.lines[0]; l <= (r.lines[1] ?? r.lines[0]); l++) out.push(l);
  return out;
}

/** Every target the screen draws now, as beats name them. @param {any} D @param {any} s */
export function targets(D, s) {
  const out = new Set(['agent', 'theme', ...(s.dock ? ['input:ask', 'ask:go'] : []), ...D.surface.views.map((/** @type {any} */ v) => `view:${v.id}`)]);
  for (const k of D.look.camera.controls) out.add(`cam:${k}`);
  for (const m of D.surface.measures) out.add(`measure:${m.id}`);
  if (s.view === 'estate') {
    if (!s.connected) { out.add('connect'); if (s.granting) { out.add('grant'); if (D.commands) out.add('public'); } }
    if (s.discovered) { for (const l of D.org.lanes) { out.add(`lane:${l.language ?? 'none'}`); for (const r of l.repositories) out.add(`repo:${r.name ?? `@${r.at}`}`); } if (D.repository.depends) out.add(`dep:${D.repository.depends.repository}`); for (const g of ['private', 'profiles']) out.add(`guide:${g}`); }
    if (s.focus === `repo:${D.repository.id}` && s.read) out.add(`open:${D.repository.id}`);
    if (D.commands && s.focus?.startsWith('repo:')) out.add('work:' + s.focus.slice(5));
  }
  if (s.focus) out.add('close');
  for (const x of targetsOf(D, exDoc(D, s), exState(D, s))) out.add(x);
  // A repository the foundry holds a project for can be opened to work in, from its record in the sidebar.
  const WP = workProject(D, D.workspace.doc);
  if (WP && workable(D, s, `repo:${WP.repository.id}`)) out.add(`${D.workspace.doc.targets.open}:${WP.repository.id}`);
  // Inspect's editor: each tab and its close (the converted file's tab stays), More while lines are left, Read again after a failed read.
  if ((s.view === 'inspect' || (s.view === 'work' && !WP)) && s.read) {
    for (const p of tabsOf(D, s)) { out.add(`opened:${p}`); if (p !== convertedOf(D)) out.add(`unopen:${p}`); }
    const f = editedOf(D, s), lines = f ? textOf(D, f) : null;
    if (f && lines && lines.length > D.look.editor.most * (s.more?.[f] ?? 1)) out.add(`more:${f}`);
    if (f && !lines && (s.reading?.[f] === 'unpublished' || String(s.reading?.[f] ?? '').startsWith('failed:'))) out.add(`reread:${f}`);
  }
  if (!D.writings) {
    if (s.read && s.view === 'repository') for (const a of D.repository.areas) out.add('area:' + a.id);
    return out;
  }
  if (s.view === 'work') {
    for (const x of workTargets(D, D.workspace.doc, s)) out.add(x);
    const W = workState(D.workspace.doc, s);
    if (W?.file) out.add(`input:${workField(D.workspace.doc, W.file)}`);
    for (const t of workParts(D, s, parts)) out.add(t);
  }

  if (s.view === 'repository') { out.add('close'); for (const a of D.repository.areas) out.add(`area:${a.id}`); for (const w of D.repository.ways) out.add(`way:${w.id}`); out.add(`chip:${D.writings[D.roles.first].root}`); for (const o of D.repository.operations) out.add(`op:${o.op}`); out.add(`dep:${D.repository.depends.repository}`); }
  if (s.view === 'inspect') {
    const w = wOf(D, s);
    for (const id of Object.keys(D.writings)) out.add(`writing:${id}`);
    for (const id of Object.keys(w.sources)) out.add(`source:${id}`);
    for (let n = D.code.method.line; n <= D.code.method.end; n++) out.add(`line:${n}`);
    for (const p of laid(D, s.writing, srcOf(D, s)).lay.parts) out.add(`part:${p.t}`);
    for (const r of ['rules', 'plain', 'model', 'holes']) out.add(`credit:${r}`);
    out.add('close');
  }
  if (s.view === 'modules') { out.add('close'); for (const id of Object.keys(wOf(D, s).sources)) out.add(`module:${id}`); for (const p of D.boundary.proposals) { out.add(`accept:${p.id}`); out.add(`decline:${p.id}`); for (const n of [1, 2, 3]) out.add(`tie:${p.id}-${n}`); } out.add('propose'); out.add('run:all'); }
  if (s.view === 'verify') { if (!s.ran.includes(s.writing)) out.add('run:all'); out.add('close'); for (const p of laid(D, s.writing, D.writings[s.writing].root).lay.parts) out.add(`part:${p.t}`); for (const k of D.cases.cases) out.add(`case:${k.id}`); for (const n of ['ends', 'admissions', 'rows']) out.add(`tie:${n}`); out.add('learn'); out.add('authorize'); for (const t of D.replacement.tests) out.add(`test:${t}`); out.add('pin:' + D.writings[D.roles.final].root); }
  return out;
}

// ------------------------------------------------------------------ small parts

const btn = (/** @type {string} */ t, /** @type {string} */ inner, cls = '', label = '', disabled = false) => `<button type="button" class="${cls}" data-t="${esc(t)}"${label ? ` aria-label="${esc(label)}" title="${esc(label)}"` : ''}${disabled ? ' disabled' : ''}>${inner}</button>`;
/** A lens: the shared panel with its medal, title and line. */
const lens = (/** @type {string} */ tone, /** @type {string} */ g, /** @type {string} */ title, /** @type {string} */ line, /** @type {string} */ body, cls = '', acts = '') => `<section class="lens ${cls}"><header class="lens-head tone-${tone}"><span class="medal">${icon(g)}</span><div class="lens-title"><h2 title="${esc(title)}">${esc(title)}</h2>${line ? `<p title="${esc(line)}">${esc(line)}</p>` : ''}</div>${acts ? `<span class="opts">${acts}</span>` : ''}</header>${body}</section>`;
/** A tile with its popup: an icon as the guide, its value, and what it indicates at full fidelity. */
const tile = (/** @type {string} */ tone, /** @type {string} */ g, /** @type {string} */ l, /** @type {any} */ v, /** @type {string} */ sub, /** @type {string} */ about, t = '', extra = '') => `<div class="tile tone-${tone}" tabindex="0"${t ? ` data-t="${esc(t)}"` : ''}>${icon(g)}<span class="tile-l">${esc(l)}</span><span class="tile-v">${esc(v)}</span><span class="tile-s">${esc(sub)}</span><span class="pop" role="tooltip"><b>${esc(l)} · ${esc(v)}</b>${extra}<span>${esc(about)}</span></span></div>`;
/** An icon as a guide: its name on hover, and what it indicates in its popup. */
const guide = (/** @type {string} */ g, /** @type {string} */ title, about = '', cls = '', t = '', extra = '') => `<span class="chips fy-g"><span class="chip ${cls}" tabindex="0" aria-label="${esc(title)}"${t ? ` data-t="${esc(t)}"` : ''}>${icon(g)}<span class="chip-w">${esc(title)}</span><span class="pop" role="tooltip"><b>${esc(title)}</b>${extra}${about ? `<span>${esc(about)}</span>` : ''}</span></span></span>`;
const json = (/** @type {any} */ D, /** @type {any} */ v) => `<pre class="sej-out">${paintOf(D.languages, 'json', JSON.stringify(v, null, 2))}</pre>`;
/** A value on one line, in colour, for a tie's end. @param {any} D @param {any} v */
const one = (D, v) => `<span class="fy-one">${inlineOf(D.languages, v)}</span>`;
const place = (/** @type {any} */ D) => D.shell.places.find((/** @type {any} */ p) => p.id === D.surface.place);
const n = (/** @type {number} */ v) => v.toLocaleString('en-US');
/** The camera's bar, circuit maintenance's controls in order (look.json camera), each its glyph. @param {any} D */
const camBar = (D) => `<div class="cam fy-cam">${D.look.camera.controls.map((/** @type {string} */ k) => btn(`cam:${k}`, `${icon(k)}<span class="sr">${esc(D.surface.camera[k])}</span>`, 'tb icon-only', D.surface.camera[k])).join('')}</div>`;
/** A canvas the camera fits a drawing to. @param {string} id @param {number} w @param {number} h @param {string} svg @param {string} label */
const canvas = (id, w, h, svg, label, focus = '') => `<div class="fy-canvas" data-drawing="${esc(id)}" data-focus="${esc(focus)}" style="--fy-aspect: ${Math.round(w)} / ${Math.round(h)}" role="figure" aria-label="${esc(label)}">${svg}</div>`;

/**
 * A tie pressed, opened on the drawing over its ends, so the verification stands on the circuit and never between panels: each end outlined,
 * its values in a callout numbered as the tie is, a line between two ends, the verdict at the foot of the last. Drawn in the drawing's own
 * units, sized by the look's tie for where it opens (over a chip's circuit, or beside a part of a circuit), so it zooms and moves with the
 * drawing; the camera frames the ends with what opened over them (.fy-tieon).
 *   ends: [{ box: { x, y, w, h }, head: html, rows: [[word, html, wide?]] }]   a wide row's value takes the callout's whole width
 * @param {any} D @param {'chip' | 'part'} kind
 * @param {{ title: string, tone: string, n: string | number, verdict: { glyph: string, word: string }, ends: any[] }} T
 * @param {{ w: number, h: number, chip?: any }} whole the drawing's size (and a board's chip, where it opens over chips)
 */
function tieOver(D, kind, T, whole) {
  const L = D.look.tie[kind], C = whole.chip ?? D.look.board.chip;
  const over = (/** @type {any} */ b) => {
    if (kind === 'chip') return { x: b.x + C.inset, y: b.y + C.head, w: b.w - C.inset * 2, h: b.h - C.head - C.foot };
    const up = b.y - L.gap - L.h;
    return { x: Math.max(0, Math.min(b.x + b.w / 2 - L.w / 2, whole.w - L.w)), y: up >= 0 ? up : Math.max(0, Math.min(b.y + b.h + L.gap, whole.h - L.h)), w: L.w, h: L.h };
  };
  const at = T.ends.map((/** @type {any} */ e) => ({ ...e, call: over(e.box) }));
  const mid = (/** @type {any} */ b) => [b.x + b.w / 2, b.y + b.h / 2];
  const out = [`<g class="fy-tieon tone-${T.tone}" role="group" aria-label="${esc(T.title)}"><title>${esc(T.title)}</title>`];
  for (const e of at) out.push(`<rect class="fy-call-end" x="${e.box.x - 4}" y="${e.box.y - 4}" width="${e.box.w + 8}" height="${e.box.h + 8}" rx="12"/>`);
  if (at.length > 1) { const [[x1, y1], [x2, y2]] = [mid(at[0].call), mid(at[1].call)]; out.push(`<line class="fy-call-tie" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`); }
  at.forEach((/** @type {any} */ e, /** @type {number} */ i) => {
    const rows = e.rows.map((/** @type {any[]} */ [k, v, wide]) => `<dt${wide ? ' class="wide"' : ''}>${esc(k)}</dt><dd${wide ? ' class="wide"' : ''}>${v}</dd>`).join('');
    const foot = i === at.length - 1 ? `<p class="fy-call-v">${icon(T.verdict.glyph)}<span>${esc(T.verdict.word)}</span></p>` : '';
    out.push(`<foreignObject x="${e.call.x}" y="${e.call.y}" width="${e.call.w}" height="${e.call.h}"><div xmlns="http://www.w3.org/1999/xhtml" class="fy-call tone-${T.tone}" style="--fy-call: ${L.font}px"><b class="fy-call-h"><i class="fy-calln">${esc(T.n)}</i><span>${e.head}</span></b><dl class="fy-call-rows ${L.rows}">${rows}</dl>${foot}</div></foreignObject>`);
  });
  out.push('</g>');
  return out.join('');
}

/** The workspace's transformed selection, as laid() reads it beside the writings. */
export const WORKSPACE = 'workspace';
/** A circuit laid out once per writing and source. @type {WeakMap<object, Map<string, any>>} */
const layouts = new WeakMap();
/** @param {any} D @param {string} wid @param {string} id */
export function laid(D, wid, id) {
  if (!layouts.has(D)) layouts.set(D, new Map());
  const cache = layouts.get(D);
  const k = `${wid}/${id}`;
  if (!cache.has(k)) {
    // A way in, the workspace's transformed selection, or a writing's source.
    const c = wid === 'entry' ? D.repository.entries[id] : wid === WORKSPACE ? D.workspace.transform.circuits[id] : D.circuits[wid][id];
    const src = wid === 'entry' || wid === WORKSPACE ? c.source : D.writings[wid].sources[id];
    // Every step drawn by the name its interpretation gives it (the frontend kernel's namedLayout), its SEJ identifier kept for tracing.
    const lay = layoutCircuit(c.doc, [], D.cm.look.layout, { edit: false, kernels: D.cm.kernels, kernel: wid === WORKSPACE ? D.workspace.transform.doc.kernel : D.subject.kernel });
    const named = c.names ? namedLayout({ X: { D: D.cm }, meaning: { words: D.surface.inspect.meaning } }, src, lay, { labels: c.names }) : lay;
    // The selected writing and its callees belong together, including on the small before and after drawings.
    const inspect = () => ({
      source: src,
      world: wid === WORKSPACE ? D.workspace.transform.sources : wid === 'entry' ? { [id]: src } : D.writings[wid].sources,
      kernel: wid === WORKSPACE ? D.workspace.transform.doc.kernel : D.subject.kernel,
    });
    cache.set(k, { doc: c.doc, names: c.names ?? {}, feature: c.feature ?? null, lay: named, inspect });
  }
  return cache.get(k);
}
/** A run's lights on its circuit. @param {any} D @param {any} c @param {string} cap @param {any} lit */
const lightsFor = (D, c, cap, lit) => (lit ? lightsOf({ circuits: { [cap]: c.doc }, roles: [] }, D.cm, cap, lit, null, { kernel: D.subject.kernel }) : new Map());
/** A circuit as an SVG, its parts pressable as part:<id> (or named by a prefix). @param {any} D @param {string} wid @param {string} id @param {any} o */
function circuitSvg(D, wid, id, o = {}) {
  const c = laid(D, wid, id);
  const svg = drawCircuit(c.lay, { D: D.cm, c: c.doc, cap: id, inspect: c.inspect, sel: o.sel ?? null, related: o.related ?? new Set(), lights: o.lights ?? new Map(), lit: false, mini: !!o.mini });
  return { c, svg: o.mini ? svg.replace(/ data-t="[^"]*"/g, '') : svg.replace(/data-t="([^"]+)"/g, (_, t) => `data-t="${o.prefix ?? 'part'}:${t}"`) };
}

/**
 * A board: chips, each holding a circuit's own drawing (circuit maintenance's, at the chip's scale), in a grid of columns and rows, with an
 * arrow for each call from the chip that makes it to the one it reaches, and ties drawn as numbered marks on the chips they end on.
 * @param {any} D @param {any[]} items { id, t, col, row, title, sub, glyph, circuit?: [writing, source], lit?, tone, w?, h? }
 * @param {any[]} arrows { from, to, tone?, label? } @param {any} [o] { title, tie?: a tie pressed, its ends by chip id (tieOver) }
 */
function board(D, items, arrows, o = {}) {
  const L = { ...D.look.board, ...(o.look ?? {}) }, C = { ...D.look.board.chip, ...(o.look?.chip ?? {}) };
  const at = new Map();
  for (const it of items) {
    const w = (it.w ?? 1) * C.w + ((it.w ?? 1) - 1) * L.gap, h = (it.h ?? 1) * C.h + ((it.h ?? 1) - 1) * L.gap;
    at.set(it.id, { ...it, x: L.pad + it.col * (C.w + L.gap), y: L.pad + L.title + it.row * (C.h + L.gap), w, h });
  }
  const all = [...at.values()];
  const W = Math.max(...all.map((c) => c.x + c.w)) + L.pad, H = Math.max(...all.map((c) => c.y + c.h)) + L.pad;
  const out = [`<svg class="estate fy-board" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(o.title ?? '')}">`];
  if (o.title) out.push(`<text class="est-t" x="${L.pad}" y="${L.pad + 18}">${esc(o.title)}</text>`);
  out.push('<defs><marker id="fy-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="arrow-head"/></marker></defs>');
  arrows.forEach((a, i) => {
    const p = at.get(a.from), q = at.get(a.to);
    if (!p || !q) return;
    const down = q.row > p.row && q.col === p.col;
    const sx = down ? p.x + p.w / 2 : p.x + p.w, sy = down ? p.y + p.h : p.y + p.h / 2 + ((i % 3) - 1) * 8;
    const tx = down ? q.x + q.w / 2 : q.x - 2, ty = down ? q.y - 2 : q.y + Math.min(q.h / 2, 60) + ((i % 3) - 1) * 8;
    const mx = (sx + tx) / 2;
    const d = down ? `M${sx},${sy} V${(sy + ty) / 2} H${tx} V${ty}` : `M${sx},${sy} H${mx} V${ty} H${tx}`;
    out.push(`<path class="inv end-${a.tone ?? 'success'}" d="${d}" marker-end="url(#fy-arrow)"/><circle class="pin end-${a.tone ?? 'success'}" cx="${sx}" cy="${sy}" r="3.5"/>`);
    if (a.label) out.push(`<text class="fy-arrow-l" x="${mx + 4}" y="${Math.min(sy, ty) - 4}">${esc(a.label)}</text>`);
  });
  for (const c of all) {
    out.push(`<g class="chip fy-chip tone-${c.tone ?? 'info'}${c.on ? ' on' : ''}" data-t="${esc(c.t)}" tabindex="0" role="button" aria-label="${esc(c.title)}">`);
    out.push(`<title>${esc([c.title, c.sub, c.about].filter(Boolean).join(' · '))}</title><rect class="chip-box" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="12"/>`);
    out.push(`<use href="#i-${c.glyph}" x="${c.x + 12}" y="${c.y + 9}" width="18" height="18" class="gl chip-g"/>`);
    out.push(`<text class="chip-name" x="${c.x + 38}" y="${c.y + 23}">${esc(cut(c.title, c.w - 50 - (c.mark ? 60 : 0), 14))}</text>`);
    if (c.mark) out.push(`<text class="chip-go" x="${c.x + c.w - 12}" y="${c.y + 22}" text-anchor="end">${esc(c.mark)}</text>`);
    if (c.circuit) {
      const [wid, id] = c.circuit, lc = laid(D, wid, id);
      const lights = c.lit ? lightsFor(D, lc, id, c.lit) : new Map();
      const svg = drawCircuit(lc.lay, { D: D.cm, c: lc.doc, cap: id, inspect: lc.inspect, mini: true, lights }).replace(/ data-t="[^"]*"/g, '');
      out.push(`<svg x="${c.x + C.inset}" y="${c.y + C.head}" width="${c.w - C.inset * 2}" height="${c.h - C.head - C.foot}" viewBox="0 0 ${lc.lay.w} ${lc.lay.h}" preserveAspectRatio="xMidYMid meet">${svg.replace(/^<svg[^>]*>/, '<g>').replace(/<\/svg>$/, '</g>')}</svg>`);
    }
    if (c.sub) out.push(`<text class="chip-end" x="${c.x + 14}" y="${c.y + c.h - 12}">${esc(cut(c.sub, c.w - 28, 12))}</text>`);
    (c.ties ?? []).forEach((/** @type {any} */ tie, /** @type {number} */ i) => out.push(`<g class="fy-tie tone-${tie.tone}${tie.on ? ' on' : ''}" data-t="${esc(tie.t)}"><circle cx="${c.x + c.w - 16 - i * 24}" cy="${c.y + c.h - 16}" r="10"/><text x="${c.x + c.w - 16 - i * 24}" y="${c.y + c.h - 12}" text-anchor="middle">${esc(tie.n)}</text></g>`));
    out.push('</g>');
  }
  // A tie pressed opens over the chips it ends on.
  if (o.tie) out.push(tieOver(D, 'chip', { ...o.tie, ends: o.tie.ends.map((/** @type {any} */ e) => ({ ...e, box: at.get(e.id) })).filter((/** @type {any} */ e) => e.box) }, { w: W, h: H, chip: C }));
  out.push('</svg>');
  return { svg: out.join(''), w: W, h: H };
}

// ------------------------------------------------------------------ the measures: the modernization dashboard, every value worked out

/** @param {any} D @param {any} s */
function measuresOf(D, s) {
  const M = D.measures, W = D.surface.measures, v = /** @type {Record<string, any>} */ ({});
  if (!D.roles) return `<div class="tiles fy-measures fy-compact">${W.map(m => tile('info', m.glyph, m.label, m.id === 'source' ? `${D.repository.commit ? 1 : 0} / ${M.repositories}` : '·', m.id === 'source' ? D.org.by : D.surface.estate.source.unknown, m.id === 'source' ? fill(D.surface.estate.source.line, {n: M.repositories, taken: D.org.taken}) : D.surface.estate.source.unknown, 'measure:' + m.id)).join('')}</div>`;
  const verified = s.ran.includes(D.roles.final) || (s.learned && s.ran.length);
  v.source = s.view === 'estate' ? { v: `${s.read ? 1 : 0} / ${M.repositories}`, sub: fill(D.surface.measure.reposRead, { n: M.withProfile }) } : { v: `${n(M.placed)} / ${n(M.files)}`, sub: D.surface.measure.filesPlaced };
  v.behavior = { v: verified ? `${M.outcomes} / ${M.outcomes}` : s.read ? `${M.byTests} / ${M.outcomes}` : '·', sub: verified ? fill(D.surface.measure.cases, { tests: M.testCases, generated: M.generated }) : fill(D.surface.measure.byTests, { tests: M.tests }) };
  v.decisions = { v: s.read ? `${M.decisions} / ${M.decisions}` : '·', sub: D.surface.measure.decisions };
  v.authority = { v: s.read ? `${M.authorized} / ${M.effects}` : '·', sub: D.surface.measure.authority };
  v.duplication = { v: s.read ? `${mergedOf(D, s) ? M.identitySites.after : M.identitySites.before}` : '·', sub: fill(D.surface.measure.duplication, { shared: M.loadShared.length }) };
  v.dependency = { v: s.discovered ? `${M.operations}` : '·', sub: D.surface.measure.dependency };
  v.semantics = { v: s.read ? `${s.learned ? M.modelForms.after : M.modelForms.before}` : '·', sub: fill(D.surface.measure.semantics, { holes: M.holes }) };
  v.retirement = { v: s.replaced ? D.surface.measure.replaced : verified ? `${M.ready.held} / ${M.ready.cases}` : '·', sub: s.replaced ? D.surface.measure.retired : D.surface.measure.ready };
  // Beside a board, the measures are a row of icons that guide, each its value, what it says in full its popup's.
  // Each popup lists what the measure counts, item by item (the bundle's measures.evidence), beside what it reveals.
  const items = (/** @type {string} */ id) => v[id].v === '·' ? '' : `<span class="fy-items">${(M.evidence[id] ?? []).map((/** @type {string} */ x) => `<code>${esc(x)}</code>`).join('')}</span>`;
  if (s.view === 'modules' || s.view === 'verify') return `<div class="fy-measure-row">${W.map((/** @type {any} */ m) => guide(m.glyph, `${m.label} · ${v[m.id].v}`, `${v[m.id].sub}. ${m.about}`, v[m.id].v === '·' ? '' : 'tone-green', `measure:${m.id}`, items(m.id))).join('')}</div>`;
  return `<div class="tiles fy-measures fy-compact">${W.map((/** @type {any} */ m) => tile(v[m.id].v === '·' ? 'info' : 'green', m.glyph, m.label, v[m.id].v, v[m.id].sub, m.about, `measure:${m.id}`, items(m.id))).join('')}</div>`;
}

// ------------------------------------------------------------------ the shell

/** @param {any} D @param {any} s */
function viewbar(D, s) {
  const views = D.surface.views.map((/** @type {any} */ v) => btn(`view:${v.id}`, `${icon(v.glyph)}<span>${esc(v.label)}</span>`, `seg-b${v.id === s.view ? ' on' : ''}`, v.about)).join('');
  const tree = exDoc(D, s);
  const toggle = s[tree.panel.when] ? btn(tree.targets.toggle, `${icon(GL.explorer)}<span>${esc(D.surface.explorer.show)}</span>`, `tb${s[tree.panel.shown] ? ' on' : ''}`, D.surface.explorer.showAbout) : '';
  return `<div class="viewbar"><div class="seg">${views}</div>${toggle}<p class="hint" title="${esc(place(D).about)}">${esc(place(D).about)}</p></div>`;
}

// ------------------------------------------------------------------ Estate

/** @param {any} D @param {any} s */
function connection(D, s, repository) {
  const W = D.surface.estate, text = W.source;
  const field = repository ? 'commit' : 'organization';
  const org = s.form.organization?.trim().toLowerCase();
  const reference = validOrganization(org) ? `<code>${esc(fill(W.vault.ref, { org }))}</code>` : '';
  const input = `<label>${esc(text[field])}<input type="text" autocomplete="off" spellcheck="false" data-form="${field}" data-live="true" value="${esc(s.form[field] ?? '')}"${s.pending ? ' readonly' : ''}></label>`;
  const action = (target, word, cls = 'act primary') => btn(target, esc(s.pending === target ? text.pending : word), cls, '', !!s.pending);
  const vault = `<p>${esc(W.vault.note)}</p>${reference}<a href="${esc(D.commands.vault)}">${esc(text.vault)}</a>${action('grant', text.granted, 'act')}`;
  const analysis = repository && s.failedRun && D.shell.places.find(p => p.id === 'run-analysis');
  const link = analysis ? `<a href="${esc(analysis.address)}?run=${encodeURIComponent(s.failedRun)}">${esc(text.analysis)}</a>` : '';
  const notice = s.notice ? `<p role="status">${esc(s.notice)}</p>${link}` : '';
  const catalogue = `<a href="${esc(D.commands.catalogue)}">${esc(text.open)}</a>`;
  const same = repository && s.read && repository === D.repository.id && (!s.form.commit?.trim() || s.form.commit.trim() === D.repository.commit);
  const actions = repository ? action('read:' + repository, text.read) +
    action(same ? 'view:work' : 'work:' + repository, D.surface.work.open, 'act') : action('public', text.list) + vault;
  return `<div class="fy-grant">${input}${actions}${notice}${catalogue}</div>`;
}

// The circuit opens in place. Its SVG is the shared run drawing, fed by this
// request's stream. Keep the exact page and run accessible when the list lands.
function sourcePanel(D, x, inventory = false) {
  if (!x) return '';
  const W = D.surface.estate.source, w = inventory ? { ...W.watch, ...W.inventory } : W.watch;
  const to = (place, run) => esc(D.shell.places.find(p => p.id === place).address) + '?run=' + encodeURIComponent(run)
    + (place === 'explorer' ? '&amp;capability=' + encodeURIComponent(x.subject) + '&amp;namespace=sidefx%3Acapabilities' : '');
  const run = id => esc(fill(w.run, { id: id.slice(0, 8) }));
  const links = x.runId ? `<a href="${to('explorer', x.runId)}" target="_blank" rel="noopener">${esc(w.open)}</a><a href="${to('run-analysis', x.runId)}" target="_blank" rel="noopener">${esc(W.analysis)}</a>` : '';
  const earlier = x.earlier.length ? `<span>${esc(w.earlier)}</span>` + x.earlier.map((id, i) =>
    `<a href="${to('explorer', id)}" target="_blank" rel="noopener">${esc(fill(w.page,{ n:i+1 }))} · ${run(id)}</a>`).join('') : '';
  const phase = [w[x.stage], x.cursor && fill(w.event, { cursor: x.cursor }), x.operation].filter(Boolean).join(' · ');
  const details = [x.owner, x.subject, x.page && fill(w.page, {n:x.page})].filter(Boolean).join(' · ');
  const title = `<strong>${esc(w.title)}</strong> ${x.runId ? run(x.runId) : ''}`;
  const drawing = `${x.svg ? `<div class="fy-list-svg">${x.svg}</div>` : ''}${x.unread || x.partial || !x.svg ? `<p>${esc(x.unread ? w.unread : x.partial ? w.partial : w.missing)}</p>` : ''}`;
  const body = `<div class="fy-list-head">${title}${links}${earlier}</div><p>${esc(details)}</p><p role="status">${esc(phase)}</p>${drawing}`;
  if (x.stage === 'done') return `<details class="fy-list-run"><summary>${title} · ${esc(w.done)}</summary>${body}</details>`;
  return `<section class="fy-list-run" aria-label="${esc(w.title)}">${body}</section>`;
}

function estatePage(D, s) {
  const W = D.surface.estate;
  if (!s.connected) {
    if (s.restoring) return lens('info', GL.estate, W.source.restoring, '', '', 'fy-page');
    if (s.restoreFailed) return lens('gold', GL.estate, W.empty.title, W.source.restoreFailed, btn('connect', esc(W.empty.connect), 'act primary'), 'fy-page');
    if (s.pending && s.listing) return `<div class="fy-page">${sourcePanel(D, s.listing)}</div>`;
    const grant = s.granting && D.commands ? connection(D, s) : s.granting ? `<div class="fy-grant">${guide(GL.secret, W.vault.ref, W.vault.about, 'fy-secret')}<p class="ed-note">${icon(GL.classified)}<span>${esc(W.vault.note)}</span></p><span class="opts">${btn('grant', `${icon(GL.done)}<span>${esc(W.vault.grant)}</span>`, 'act primary')}</span></div>` : '';
    return lens('info', GL.estate, W.empty.title, W.empty.line, `${sourcePanel(D, s.listing)}<div class="empty fy-empty">${icon(GL.connect)}<p>${esc(D.commands ? W.source.overview : W.empty.about)}</p><span class="opts">${btn('connect', `${icon(s.granting ? GL.close : GL.connect)}<span>${esc(s.granting ? W.empty.cancel : W.empty.connect)}</span>`, s.granting ? 'act' : 'act primary')}</span>${grant}</div>`, 'fy-page');
  }
  if (!s.discovered) return lens('info', GL.estate, fill(W.title, { org: D.org.id }), W.waiting, `<p class="ed-note">${icon(GL.waiting)}<span>${esc(W.waiting)}</span></p>`, 'fy-page');
  const L = D.look.estate, items = /** @type {any[]} */ ([]);
  let row = 0;
  const heads = /** @type {any[]} */ ([]);
  for (const lane of D.org.lanes) {
    const lang = lane.language ?? 'none', reads = lane.reads;
    heads.push({ row, lang, lane });
    lane.repositories.forEach((/** @type {any} */ r, /** @type {number} */ i) => {
      const me = r.name === D.repository.id;
      items.push({ id: r.name ?? `${lang}-${i}`, t: `repo:${r.name ?? `@${r.at}`}`, on: s.focus === `repo:${r.name ?? `@${r.at}`}` || me, col: 1 + (i % L.cols), row: row + Math.floor(i / L.cols), title: r.name ?? W.private, sub: `${fill(W.kb, { kb: n(r.kb) })} · ${r.pushed}${r.archived ? ` · ${W.archived}` : ''}`, glyph: r.name ? (me && s.read ? GL.group : reads ? GL.repository : GL.unread) : GL.private, tone: me && s.read ? 'green' : reads ? 'info' : 'gold', mark: me && s.read && D.writings ? W.reconstructed : '' });
    });
    row += Math.ceil(lane.repositories.length / L.cols);
  }
  for (const h of heads) items.push({ id: `lane-${h.lang}`, t: `lane:${h.lang}`, on: s.focus === `lane:${h.lang}`, col: 0, row: h.row, title: `${h.lane.language ?? W.noLanguage} · ${h.lane.repositories.length}`, sub: h.lane.reads ? fill(W.reads, { profiles: h.lane.reads.join(', ') }) : W.noProfile, glyph: h.lane.reads ? GL.code : GL.noProfile, tone: h.lane.reads ? 'green' : 'gold' });
  const b = board(D, items, s.read && D.repository.depends ? [{ from: D.repository.id, to: D.repository.depends.repository, tone: 'success', label: fill(W.depends, { n: D.measures.operations }) }] : [], { title: fill(W.title, { org: D.org.id }), look: L.board });
  const publicOnly = D.commands && D.org.capability === D.commands.commands.find(c => c.action === 'public')?.id;
  const privacy = publicOnly ? W.source.publicPrivacy : D.commands ? W.source.privacy : W.privacy.about;
  const line = fill(publicOnly ? W.source.publicLine : D.commands ? W.source.line : W.line, { n: D.measures.repositories, named: D.measures.named, private: D.measures.repositories - D.measures.named, taken: D.org.taken });
  return `<div class="fy-page">${sourcePanel(D, s.inventory, true)}${sourcePanel(D, s.listing)}${measuresOf(D, s)}${lens('info', GL.estate, fill(W.title, { org: D.org.id }), line, `<div class="fy-runh">${guide(GL.private, W.privacy.title, privacy, s.focus === 'guide:private' ? 'on' : '', 'guide:private')}${guide(GL.code, W.profiles.title, W.profiles.about, s.focus === 'guide:profiles' ? 'on' : '', 'guide:profiles')}${D.repository.depends ? guide(GL.connect, W.dep.title, W.dep.about, '', 'dep:' + D.repository.depends.repository) : ''}${camBar(D)}</div>${canvas('estate', b.w, b.h, b.svg, line)}`, 'fy-run')}</div>`;
}

// ------------------------------------------------------------------ Repository

/** @param {any} D @param {any} s */
function repositoryPage(D, s) {
  const W = D.surface.repository, R = D.repository;
  const areas = `<div class="tiles fy-areas fy-compact">${R.areas.map((/** @type {any} */ a) => tile(a.count ? 'info' : 'gold', a.glyph, a.word, n(a.count), a.becomes, `${a.becomes}. ${fill(W.areaAbout, { n: n(a.count) })}`, `area:${a.id}`)).join('')}</div>`;
  if (!D.writings) return `<div class="fy-page">${sourcePanel(D, s.inventory, true)}${areas}${lens('info', GL.repository, R.id, R.commit, esc(D.surface.estate.source.missing))}</div>`;
  const items = [
    ...R.ways.map((/** @type {any} */ w, /** @type {number} */ i) => ({ id: w.id, t: `way:${w.id}`, on: s.pick === w.id, col: 0, row: i, title: fill(W.way, { file: w.file.split('/').pop() }), sub: `${w.file.split('/').slice(-2).join('/')}:${w.line}`, glyph: w.area === 'desktop' ? GL.desktop : GL.estate, circuit: ['entry', w.id], tone: 'info' })),
    { id: D.writings[D.roles.first].root, t: `chip:${D.writings[D.roles.first].root}`, col: 1, row: 0, w: 2, h: R.ways.length, title: fill(W.shared, { member: D.code.method.name }), sub: fill(W.sharedSub, { n: R.ways.length, lines: D.code.method.end - D.code.method.line + 1 }), glyph: GL.group, circuit: [s.writing, D.writings[s.writing].root], tone: 'green', mark: W.open },
    { id: R.depends.repository, t: `dep:${R.depends.repository}`, col: 3, row: 0, h: 2, title: R.depends.repository, sub: fill(W.ops, { n: R.operations.length }), glyph: GL.dependency, tone: 'gold' },
  ];
  const root = D.writings[D.roles.first].root;
  const arrows = [...R.ways.map((/** @type {any} */ w) => ({ from: w.id, to: root })), { from: root, to: R.depends.repository, label: R.calls.join(', '), tone: 'success' }];
  const b = board(D, items, arrows, { title: fill(W.title, { repo: R.id, commit: R.commit }) });
  const ops = `<div class="fy-ops">${R.operations.map((/** @type {any} */ o) => guide(GL.dependency, o.op, fill(W.opAbout, { n: o.files.length, files: o.files.map((/** @type {string} */ f) => f.split('/').pop()).join(', '), repo: R.depends.repository }), R.calls.includes(o.op) ? 'on' : '', `op:${o.op}`)).join('')}</div>`;
  return `<div class="fy-page">${measuresOf(D, s)}${lens('info', GL.repository, fill(W.files, { repo: R.id }), fill(W.filesLine, { n: n(R.files), commit: R.commit, taken: R.taken }), areas)}${lens('green', GL.group, fill(W.group, { repo: R.id }), fill(W.groupLine, { n: R.ways.length, member: D.code.method.name }), `<div class="fy-runh">${camBar(D)}</div>${canvas('repository', b.w, b.h, b.svg, W.group)}${ops}`, 'fy-run')}</div>`;
}

// ------------------------------------------------------------------ Inspect: the original, the circuit and the SEJ, as one selection

/** @param {any} D @param {any} s */
function inspectPage(D, s) {
  const W = D.surface.inspect, code = editorPane(D, s);
  // With no reconstruction for this commit, its absence stands where the circuit would, and the editor still reads every file.
  if (!D.writings) return `<div class="fy-page fy-inspect">${lens('info', GL.inspect, W.none, D.commands ? D.surface.estate.source.missing : W.noneLine, '', 'fy-nocircuit')}<div class="fy-below">${code}</div></div>`;
  const w = wOf(D, s), id = srcOf(D, s), c = laid(D, s.writing, id), src = w.sources[id];
  // The circuit: the writing chosen, the source in it, drawn by circuit maintenance's engine with the selection's parts lit.
  const related = s.sel ? new Set([s.sel, ...c.lay.wires.filter((/** @type {any} */ x) => x.from === s.sel || x.to === s.sel).flatMap((/** @type {any} */ x) => [x.from, x.to])]) : new Set();
  const { svg } = circuitSvg(D, s.writing, id, { sel: s.sel, related });
  const writings = Object.values(D.writings).map((/** @type {any} */ x) => btn(`writing:${x.id}`, `<span>${esc(fill(W.writing, { rules: x.rules, boundary: x.boundary }))}</span>`, `seg-b${x.id === s.writing ? ' on' : ''}`, writingAbout(D, x.id))).join('');
  const sources = Object.keys(w.sources).length > 1 ? `<div class="seg fy-sources">${Object.keys(w.sources).map((k) => btn(`source:${k}`, `${icon(k === w.root ? GL.group : w.modules?.[k]?.merge ? GL.merged : D.boundary.responsibilities[w.modules?.[k]?.responsibility]?.glyph ?? GL.kernel)}<span>${esc(k === w.root ? D.code.method.name : w.modules?.[k]?.name ?? k)}</span>`, `seg-b${k === id ? ' on' : ''}`)).join('')}</div>` : '';
  const head = `<header>${icon(GL.circuit)}<b>${esc(id === w.root ? fill(W.circuitOf, { member: D.code.method.name }) : w.modules?.[id]?.name ?? id)}</b><small>${esc(fill(W.circuitLine, { steps: src.steps.length, outcomes: src.outcomes.length }))}</small>${camBar(D)}</header>`;
  const circuit = `<div class="fy-pane fy-circuit">${head}<div class="seg fy-writings">${writings}</div>${sources}${canvas(`${s.writing}/${id}`, c.lay.w, c.lay.h, svg, W.circuit, s.sel ?? '')}</div>`;
  // The circuit is the inspection surface: it stands whole across the top, the original under it; the SEJ of what is pressed is the sidebar's.
  return `<div class="fy-page fy-inspect">${circuit}<div class="fy-below">${code}</div></div>`;
}

/**
 * Lines of a file drawn as the editor draws them: in colour wherever a profile lists its extension. A caller passes only the lines it draws,
 * from the file's first, so the colour costs what the lines drawn cost and every code file, however long, is in colour.
 * @param {any} D @param {string} p @param {string[]} lines
 */
function paintedOf(D, p, lines) {
  const language = languageOf(D, p);
  return language && D.languages[language] ? paintedLines(D.languages, language, lines.join('\n')) : lines.map((l) => esc(l));
}

/**
 * Inspect's editor, as VS Code's: a tab for each file open, the converted file's first; the file shown, whole and in colour, read from its
 * own text, a page of lines at a time; and, where its text isn't held, what stands in the way (reading, not published, failed, or only its
 * path listed), never another file's lines. On the converted file, the method's lines carry who wrote what each became and find their parts.
 * @param {any} D @param {any} s
 */
function editorPane(D, s) {
  const W = D.surface.inspect, E = W.editor, file = editedOf(D, s), conv = convertedOf(D), base = (/** @type {string} */ p) => p.slice(p.lastIndexOf('/') + 1);
  const glyphOf = (/** @type {string} */ p) => recordOf(D, D.explorer, `${D.explorer.targets.file}:${p}`)?.glyph ?? GL.code;
  const C = D.surface.explorer.marks.converted;
  const tabs = tabsOf(D, s).map((p) => `<span class="fy-wtab${p === file ? ' on' : ''}">${btn(`opened:${p}`, `${icon(glyphOf(p))}<span>${esc(base(p))}</span>${p === conv ? `<i class="fy-tmk tone-${esc(C.tone)}">${esc(C.letter)}</i>` : ''}`, `seg-b${p === file ? ' on' : ''}`, p)}${p === conv ? '' : btn(`unopen:${p}`, icon(GL.close), 'tb icon-only', fill(E.close, { file: base(p) }))}</span>`).join('');
  const top = tabs ? `<div class="fy-wtabs"><div class="seg fy-wtabset" role="tablist" aria-label="${esc(E.tabs)}">${tabs}</div></div>` : '';
  const note = (/** @type {string} */ g, /** @type {string} */ say) => `<p class="ed-note">${icon(g)}<span>${esc(say)}</span></p>`;
  const pane = (/** @type {string} */ head, /** @type {string} */ body) => `<section class="fy-pane fy-code" data-file="${esc(file ?? '')}"><header class="fy-edtop">${top}${head ? `<div class="fy-edhead">${head}</div>` : ''}</header>${body}</section>`;
  if (!file) return pane('', note(GL.note, E.empty));
  const lines = textOf(D, file), commit = String(D.repository.commit ?? '').slice(0, D.workspace.doc.look.commit);
  if (!lines) {
    // No text held: what the page's read of it reports, or that only its path was listed.
    const st = String(s.reading?.[file] ?? ''), F = fileReadOf(D.repository);
    const say = st === 'unpublished' ? fill(D.surface.estate.source.unavailable, { command: F?.id }) : st.startsWith('failed:') ? fill(E.failed, { code: st.slice('failed:'.length) }) : st === 'pending' || D.commands ? fill(E.reading, { file, commit }) : fill(E.unread, { file });
    const acts = (st.startsWith('failed:') || st === 'unpublished' ? btn(`reread:${file}`, `${icon(GL.restart)}<span>${esc(E.again)}</span>`, 'act') : '') + (st === 'unpublished' && D.commands ? `<a href="${esc(D.commands.catalogue)}">${esc(D.surface.estate.source.open)}</a>` : '');
    return pane(`${icon(glyphOf(file))}<b>${esc(base(file))}</b><small>${esc(file)}</small>`, `${note(st === 'unpublished' || st.startsWith('failed:') ? GL.noProfile : GL.waiting, say)}${acts ? `<span class="opts fy-more">${acts}</span>` : ''}`);
  }
  // Only the lines shown are painted, from the file's first line, so a comment or string open across a page keeps its colour and a
  // long file is in colour on every page it draws.
  const shown = Math.min(lines.length, D.look.editor.most * (s.more?.[file] ?? 1)), painted = paintedOf(D, file, lines.slice(0, shown));
  // The converted file: each line of its method marked by who wrote what it became (a rule, a plain read, the model), pressable, lit by the selection.
  /** @type {Record<number, string>} */ const by = {};
  let lit = new Set(), from = 0, to = -1, w = null;
  if (file === conv) {
    w = wOf(D, s); from = D.code.method.line - 1; to = D.code.method.end;
    lit = new Set(s.sel ? linesOfPart(D, s, s.sel) : []);
    for (const [, x] of Object.entries(w.wholeCredits ?? {})) for (let l = x.lines?.[0]; l && l <= (x.lines?.[1] ?? x.lines?.[0]); l++) by[l] = by[l] === 'model' || x.by === 'model' ? 'model' : 'rule';
  }
  const rows = [];
  for (let l = 1; l <= shown; l++) {
    const text = lines[l - 1] ?? '', inMethod = l >= from && l <= to;
    const mark = !inMethod ? 'none' : by[l] ?? (text.trim() && !/^\s*(\/\/|\}|\{|$)/.test(text) ? 'plain' : 'none');
    rows.push(`<li class="fy-line m-${mark}${inMethod && (lit.has(l) || s.line === l) ? ' on' : ''}"${inMethod ? ` data-t="line:${l}" title="${esc(W.marks[mark])}"` : ''}><span class="fy-ln">${l}</span><i class="fy-mk"></i><code>${painted[l - 1] ?? ''}</code></li>`);
  }
  const held = heldOf(D, file), digest = String(held?.digest ?? '').slice(7, 19);
  const line = file === conv ? fill(W.codeLine, { from: D.code.method.line, to: D.code.method.end, digest: D.code.digest.slice(7, 19), repo: D.repository.id }) : fill(E.line, { n: n(lines.length), digest, commit });
  const more = shown < lines.length ? `<span class="opts fy-more">${btn(`more:${file}`, `${icon(GL.steps)}<span>${esc(fill(E.more, { n: n(Math.min(D.look.editor.most, lines.length - shown)) }))}</span>`, 'act')}</span>` : '';
  const tally = w ? `<footer class="fy-tally">${guide(GL.rule, fill(W.byRule, { n: Object.entries(w.forms).filter(([k]) => k !== 'plain' && k !== 'model').reduce((a, [, v]) => a + Number(v), 0) }), W.byRuleAbout, 'm-rule', 'credit:rules')}${guide(GL.same, fill(W.plain, { n: w.forms.plain ?? 0 }), W.plainAbout, 'm-plain', 'credit:plain')}${guide(GL.agent, fill(W.model, { n: w.forms.model ?? 0 }), w.forms.model ? W.modelAbout : W.noModel, 'm-model', 'credit:model')}${guide(GL.noProfile, fill(W.holes, { n: w.holes.length }), W.holesAbout, '', 'credit:holes')}</footer>` : '';
  return pane(`${icon(glyphOf(file))}<b>${esc(base(file))}</b><small>${esc(line)}</small>`, `<ol class="fy-lines">${rows.join('')}</ol>${more}${tally}`);
}

// ------------------------------------------------------------------ the sidebar: the SEJ behind whatever is pressed, and its evidence

/** What the sidebar shows evidence of: the circuit open and the part pressed, the run of the case pressed, or a chip's whole source. @param {any} D @param {any} s */
function inspectedOf(D, s) {
  if (!D.writings) return null;
  if (s.view === 'inspect') return { wid: s.writing, id: srcOf(D, s), sel: s.sel, lit: null };
  if (s.view === 'verify') { const w = D.writings[s.writing], r = s.ran.includes(s.writing) && s.kase ? D.runs[s.writing][s.kase] : null; return { wid: s.writing, id: w.root, sel: s.sel, lit: r?.lit ?? null, run: r, kase: s.kase }; }
  if (s.view === 'modules' && s.pick && D.writings[s.writing].sources[s.pick]) return { wid: s.writing, id: s.pick, sel: null, whole: true };
  if (s.view === 'repository' && s.pick) return { wid: 'entry', id: s.pick, sel: null, whole: true };
  return null;
}
/** The scope a run's SEJ is evaluated over: what it was given, and what each step answered, valued or handed back. @param {any} lit */
const scopeOf = (lit) => ({ input: Object.fromEntries([...Object.entries(lit.given ?? {}), ...lit.steps.map((/** @type {any} */ x) => [x.op, x.result === 'skip' ? null : x.answer ?? x.value ?? x.result ?? null])]) });
/** An SEJ expression's value on a run, by the evaluator the kernels use. @param {any} x @param {any} lit */
const valueOn = (x, lit) => { const r = sejPreview(x, scopeOf(lit), {}); return 'refused' in r ? { refused: r.refused } : r.value; };
/** A titled block of evidence: where it is read from, and the value in colour. @param {any} D @param {string} head @param {any} v @param {string} [from] */
const block = (D, head, v, from = '') => `<div class="fy-ev"><p class="fy-q">${esc(head)}${from ? ` <code>${esc(from)}</code>` : ''}</p>${json(D, v)}</div>`;
/** The original lines a form was written from, in colour. @param {any} D @param {number[]} lines */
const linesOf = (D, lines) => lines.length ? `<pre class="sej-out fy-orig">${lines.map((l) => `<span class="fy-ln">${l}</span> ${lineOf(D.languages, D.subject.language, D.code.lines[l - 1] ?? '')}`).join('\n')}</pre>` : '';

/**
 * The evidence of an element pressed anywhere on the screens (a repository, a lane, a measure, the dependency, an area, an operation, a
 * tally, a test, a pin, a guide): the record it is drawn from at its exact pointer, the process that produced it, and what it is computed
 * from. Nothing in it is typed: every block is data, or worked out from data, with where it is read from.
 * @param {any} D @param {any} s
 */
function focusEvidence(D, s) {
  const E = D.surface.evidence, R = D.repository, [kind, ...rest] = String(s.focus).split(':'), key = rest.join(':');
  const head = (/** @type {string} */ g, /** @type {string} */ title, /** @type {string} */ sub) => `<header class="fy-ev-h">${icon(g)}<b>${esc(title)}</b>${btn('close', icon(GL.close), 'tb icon-only', D.surface.inspect.close)}<small>${esc(sub)}</small></header>`;
  const process = (/** @type {any} */ x, /** @type {string} */ from) => block(D, E.process, {
    capability: x.capability, provider: x.provider ?? D.org.provider, by: x.by, taken: x.taken,
    ...(x.runIds?.length > 1 ? { runIds: x.runIds } : { runId: x.runId })
  }, x.runIds?.join(' · ') ?? x.runId ?? from);
  const repos = D.org.lanes.flatMap((/** @type {any} */ l) => l.repositories);
  const out = [];
  let title = key, sub = '', g = GL.code;
  // A part of the workspace's circuit pressed: its SEJ, the lines it was written from, and its values on the run.
  const wp = D.workspace.project && workPart(D, s, String(s.focus), parts);
  if (wp) return `<section class="fy-evidence" aria-label="${esc(E.aria)}">${head(wp.glyph, wp.title, wp.sub)}${wp.html}</section>`;
  // A part of the workspace pressed: the record the engine reads it from, whole, at its pointer.
  const wr = D.workspace.project && workRecord(D, s, String(s.focus));
  if (wr) return `<section class="fy-evidence" aria-label="${esc(E.aria)}">${head(wr.glyph, wr.title, wr.label)}${block(D, E.record, wr.members, wr.pointer)}</section>`;
  if (kind === 'repo') {
    const r = repos.find((/** @type {any} */ x) => (x.name ?? `@${x.at}`) === key);
    const { at, ...record } = r;
    const lane = D.org.lanes.find((/** @type {any} */ l) => l.repositories.includes(r));
    title = r.name ?? D.surface.estate.private; sub = `data/org.json /repositories/${at}`; g = r.name ? GL.repository : GL.private;
    out.push(block(D, E.record, record, sub), process(D.org, 'data/org.json'));
    out.push(block(D, E.readBy, lane.profiles.map((/** @type {any} */ p) => ({ id: p.id, word: p.word, from: `data/rules.json /profiles/${p.at}` }))));
    const WP = workProject(D, D.workspace.doc);
    if (workable(D, s, `repo:${r.name}`)) out.push(block(D, E.work, { ref: WP.repository.ref, commit: WP.repository.commit, files: WP.repository.files.length, tasks: WP.tasks.map((/** @type {any} */ x) => x.command) }, `data/projects/${WP.id}.json`), `<span class="opts">${btn(`${D.workspace.doc.targets.open}:${WP.repository.id}`, `${icon(GL.work)}<span>${esc(D.surface.work.open)}</span>`, 'act primary', D.surface.work.openAbout)}</span>`);
    if (D.commands && r.name) out.push(connection(D, s, r.name));
    if (r.name === R.id && s.read && D.writings) out.push(block(D, E.read, { commit: R.commit, files: R.files, ways: R.ways.length, operations: R.operations.length }, `data/repos/${R.id}.json`), process(R, `data/repos/${R.id}.json`), `<span class="opts">${btn(`open:${R.id}`, `${icon(GL.repository)}<span>${esc(E.open)}</span>`, 'act primary')}</span>`);
  } else if (kind === 'lane') {
    const l = D.org.lanes.find((/** @type {any} */ x) => (x.language ?? 'none') === key);
    title = `${l.language ?? D.surface.estate.noLanguage} · ${l.repositories.length}`; sub = 'data/org.json /repositories/*/language'; g = l.reads ? GL.code : GL.noProfile;
    out.push(block(D, E.lane, { language: l.language, repositories: l.repositories.length, named: l.repositories.filter((/** @type {any} */ r) => r.name).map((/** @type {any} */ r) => r.name), private: l.repositories.filter((/** @type {any} */ r) => !r.name).length, at: l.repositories.map((/** @type {any} */ r) => r.at) }, sub));
    out.push(block(D, E.readBy, l.profiles.map((/** @type {any} */ p) => { const { at, ...x } = p; return { ...x, from: `data/rules.json /profiles/${at}` }; })), process(D.org, 'data/org.json'));
  } else if (kind === 'guide') {
    g = key === 'private' ? GL.private : GL.code; title = key === 'private' ? D.surface.estate.privacy.title : D.surface.estate.profiles.title;
    if (key === 'private') { sub = 'data/org.json /repositories'; out.push(block(D, E.record, { repositories: repos.length, private: repos.filter((/** @type {any} */ r) => r.private).length, privateNamed: repos.filter((/** @type {any} */ r) => r.private && r.name).map((/** @type {any} */ r) => r.name), unnamed: repos.filter((/** @type {any} */ r) => !r.name).length }, sub), process(D.org, 'data/org.json')); }
    else { sub = 'data/rules.json /profiles'; out.push(block(D, E.record, D.rules.profiles, sub)); }
  } else if (kind === 'measure') {
    const m = D.surface.measures.find((/** @type {any} */ x) => x.id === key);
    const from = D.commands ? [...(D.org.runIds ?? [D.org.runId]), R.runId].filter(Boolean) : m.from;
    title = m.label; g = m.glyph; sub = from.join(' · ');
    out.push(block(D, E.counted, D.measures.evidence[key] ?? []), block(D, E.computedFrom, from));
  } else if (kind === 'dep') {
    title = key; g = GL.dependency; sub = 'data/subject.json /depends';
    out.push(block(D, E.depends, D.subject.depends, sub), block(D, E.calls, R.calls), block(D, E.operation, Object.fromEntries(R.operations.map((/** @type {any} */ o) => [o.op, o.files])), `data/repos/${R.id}.json /operations`), process(R, `data/repos/${R.id}.json`));
  } else if (kind === 'area') {
    const a = R.areas.find((/** @type {any} */ x) => x.id === key);
    title = `${a.word} · ${n(a.count)}`; g = a.glyph; sub = `data/accounting.json /areas/${a.at}`;
    out.push(block(D, E.rule, { id: a.id, match: a.match, becomes: a.becomes }, sub), block(D, E.files, a.files, `data/repos/${R.id}.json /files`), process(R, `data/repos/${R.id}.json`));
  } else if (kind === 'op') {
    const i = R.operations.findIndex((/** @type {any} */ o) => o.op === key);
    title = key; g = GL.dependency; sub = `data/repos/${R.id}.json /operations/${i}`;
    out.push(block(D, E.operation, R.operations[i], sub), block(D, E.calledBy, Object.fromEntries(Object.values(D.writings).map((/** @type {any} */ w) => [w.id, Object.entries(w.sources).flatMap(([sid, src]) => /** @type {any} */ (src).steps.filter((/** @type {any} */ st) => String(st.provider).endsWith(`.${key}`)).map((/** @type {any} */ st) => `${sid} /steps/${st.name}`))]))));
  } else if (kind === 'credit') {
    const w = wOf(D, s);
    title = D.surface.inspect.marks.rule; g = GL.rule; sub = `${writingLabel(D, w.id)} · ${srcOf(D, s)}`;
    out.push(block(D, E.forms, { forms: w.forms, holes: w.holes }));
  } else if (kind === 'test') {
    const ks = D.cases.cases.filter((/** @type {any} */ k) => k.from.test === key);
    title = key; g = GL.test; sub = 'data/cases.json /cases/*/from/test';
    out.push(block(D, E.test, ks.map((/** @type {any} */ k) => ({ case: k.id, lines: k.from.lines, original: k.original })), sub));
    for (const k of ks) { const ls = []; for (let l = k.from.lines[0]; l <= k.from.lines[1]; l++) ls.push(l); out.push(`<pre class="sej-out fy-orig">${ls.map((l) => `<span class="fy-ln">${l}</span> ${lineOf(D.languages, D.subject.language, D.code.test.lines[l - 1] ?? '')}`).join('\n')}</pre>`); }
  } else if (kind === exDoc(D, s).targets.file || kind === exDoc(D, s).targets.folder) {
    // A row of the explorer: the record its press shows, from the explorer's document on this view (circuit maintenance's explorer engine).
    const x = /** @type {any} */ (recordOf(D, exDoc(D, s), String(s.focus)));
    title = x.title; g = x.glyph ?? GL.folder; sub = x.pointer;
    out.push(block(D, x.kind === 'file' ? E.file : E.folder, x.members, x.pointer));
    if (exDoc(D, s) === D.workspace.explorer) { const P = workProject(D, D.workspace.doc), a = x.kind === 'file' ? P.areas.find((/** @type {any} */ y) => y.id === x.members.area) : null; if (a) out.push(block(D, E.rule, a, `data/projects/${P.id}.json /areas/${P.areas.indexOf(a)}`)); }
    const area = x.kind === 'file' && exDoc(D, s) === D.explorer ? R.areas.find((/** @type {any} */ a) => a.id === x.members.area) : null;
    if (area) out.push(block(D, E.rule, { id: area.id, match: area.match, becomes: area.becomes }, `data/accounting.json /areas/${area.at}`));
    out.push(process(x.of, x.listing));
    // Its text, where the page holds it and the editor isn't already showing it; on Work, the working copy's content as the engine keeps it.
    const inEditor = (s.view === 'inspect' || (s.view === 'work' && !D.workspace.project)) && editedOf(D, s) === key;
    if (x.content.length && !inEditor) { const painted = s.view === 'work' ? null : paintedOf(D, key, x.content.slice(0, D.look.editor.most)); out.push(`<div class="fy-ev"><p class="fy-q">${esc(E.content)} <code>${esc(x.members.kept?.at ?? key)}</code></p><pre class="sej-out fy-orig">${x.content.slice(0, D.look.editor.most).map((/** @type {string} */ l, /** @type {number} */ j) => `<span class="fy-ln">${j + 1}</span> ${painted ? painted[j] : lineOf(D.languages, languageOf(D, key), l)}`).join('\n')}</pre></div>`); }
  } else if (kind === 'pin') {
    title = key; g = GL.pin; sub = D.replacement.pins.path;
    out.push(block(D, E.pin, D.replacement.pins.doc[key] ?? null, sub));
  }
  return `<section class="fy-evidence" aria-label="${esc(E.aria)}">${head(g, title, sub)}${out.join('')}</section>`;
}

/** @param {any} D @param {any} s */
function evidenceHtml(D, s) {
  if (s.focus && !s.quiet) return focusEvidence(D, s);
  const I = s.quiet ? null : inspectedOf(D, s);
  if (!I) return '';
  const W = D.surface.inspect, E = D.surface.evidence;
  const src = I.wid === 'entry' ? D.repository.entries[I.id].source : D.writings[I.wid].sources[I.id];
  const cr = I.wid === 'entry' ? {} : D.writings[I.wid].credits[I.id] ?? {};
  const c = laid(D, I.wid, I.id);
  const head = (/** @type {string} */ g, /** @type {string} */ title, /** @type {string} */ sub) => `<header class="fy-ev-h">${icon(g)}<b>${esc(title)}</b>${btn('close', icon(GL.close), 'tb icon-only', W.close)}<small>${esc(sub)}</small></header>`;
  // A chip pressed: its source, whole, as the writer wrote it.
  if (I.whole) {
    const mod = D.writings[I.wid]?.modules?.[I.id];
    return `<section class="fy-evidence" aria-label="${esc(E.aria)}">${head(GL.code, mod?.name ?? c.names?.approve ?? I.id, `${I.wid === 'entry' ? E.entry : writingLabel(D, I.wid)} · ${I.id}`)}${mod ? block(D, E.boundary, { lines: mod.lines, given: mod.given, handsBack: mod.exports }, 'data/boundary.json') : ''}${block(D, E.source, src)}</section>`;
  }
  // Nothing pressed: the source's shape, and the run's path where a case is pressed.
  if (!I.sel) {
    const shape = { id: src.id, revision: src.revision, given: src.given.map((/** @type {any} */ g) => g.name), steps: src.steps.map((/** @type {any} */ x) => x.name), outcomes: src.outcomes.map((/** @type {any} */ x) => x.id) };
    if (!I.lit) return `<section class="fy-evidence" aria-label="${esc(E.aria)}">${head(GL.code, D.code.method.name + '()', `${writingLabel(D, I.wid)} · ${I.id}`)}<p class="fy-q">${esc(W.pick)}</p>${block(D, E.shape, shape)}${D.model.classified.map((/** @type {any} */ x) => guide(x.as === 'secret' ? GL.secret : GL.classified, `${x.path} · ${W.classified[x.as]}`, x.says)).join('')}</section>`;
    const k = D.cases.cases.find((/** @type {any} */ x) => x.id === I.kase);
    const path = Object.fromEntries(I.lit.steps.map((/** @type {any} */ x) => [x.op, x.result === 'skip' ? E.skipped : x.result === 'fail' ? { failed: x.answer ?? x.result } : x.answer ?? x.value ?? x.result?.outcome ?? x.result ?? null]));
    const chosen = Object.fromEntries(src.outcomes.map((/** @type {any} */ o) => [o.id, valueOn(o.when, I.lit)]));
    const from = k?.from.test ? fill(D.surface.verify.fromTest, { test: k.from.test, from: k.from.lines[0], to: k.from.lines[1] }) : fill(D.surface.verify.fromBranch, { from: k?.from.lines[0], to: k?.from.lines[1] });
    const caseLines = [];
    for (let l = k?.from.lines[0] ?? 0; l && l <= k.from.lines[1]; l++) caseLines.push(l);
    const code = k?.from.test ? `<pre class="sej-out fy-orig">${caseLines.map((l) => `<span class="fy-ln">${l}</span> ${lineOf(D.languages, D.subject.language, D.code.test.lines[l - 1] ?? '')}`).join('\n')}</pre>` : linesOf(D, caseLines);
    return `<section class="fy-evidence" aria-label="${esc(E.aria)}">${head(GL.test, I.kase, `${writingLabel(D, I.wid)} · ${from}`)}${code}${block(D, E.given, I.lit.given, 'data/cases.json')}${block(D, E.path, path)}${block(D, fill(E.outcomes, { outcome: I.lit.outcome.id }), chosen)}${block(D, E.original, k?.original ?? null, 'data/cases.json')}${linesOf(D, k?.original.lines ?? [])}</section>`;
  }
  // A part pressed: the SEJ behind it, what it took on the run pressed, who wrote it and the lines it was written from.
  const [kind, ...rest] = I.sel.split(':'), key = rest.join(':');
  const out = [];
  let name = c.names?.[key] ?? key, lines = /** @type {number[]} */ ([]);
  if (kind === 'operation') {
    const st = src.steps.find((/** @type {any} */ x) => x.name === key || `${x.name}-request` === key);
    const x = cr[`operation:${st?.name}`] ?? {};
    name = c.names?.[st?.name] ?? name;
    if (st) out.push(block(D, E.sej, Object.fromEntries(Object.entries(st).filter(([k2]) => k2 !== 'name')), `${I.id} /steps/${st.name}`));
    else out.push(block(D, E.sej, revealOfDoc(c.doc, I.sel)?.expression ?? null));
    const ran = I.lit?.steps.find((/** @type {any} */ y) => y.op === st?.name);
    if (ran) out.push(block(D, fill(E.onRun, { kase: I.kase }), ran.result === 'skip' ? { when: valueOn(st.when, I.lit), called: false } : { ...(st.when ? { when: true } : {}), ...(ran.request !== undefined ? { request: ran.request } : {}), [st.provider ? 'answer' : st.runs ? 'handsBack' : 'value']: ran.answer ?? ran.value ?? ran.result ?? null }));
    if (st?.provider) { const k = kernelOfProvider(D.cm.kernels, st.provider, D.subject.kernel); out.push(block(D, fill(W.kernel, { kernel: D.cm.kernels.kernels.find((/** @type {any} */ q) => q.id === k?.kernel)?.word ?? 'Java' }), { provider: st.provider, ...(D.cm.kernels.profiles[st.provider] ?? {}), contract: (src.providers ?? []).find((/** @type {any} */ p) => p.id === st.provider) ?? null })); }
    out.push(creditHtml(D, x));
    for (const r of [x, ...(x.catches ?? []).filter(Boolean)]) if (r.lines) for (let l = r.lines[0]; l <= (r.lines[1] ?? r.lines[0]); l++) lines.push(l);
  } else if (kind === 'variant') {
    const o = src.outcomes.find((/** @type {any} */ y) => y.id === key);
    out.push(block(D, E.sej, o ?? null, `${I.id} /outcomes/${key}`));
    if (I.lit) out.push(block(D, fill(E.onRun, { kase: I.kase }), { when: valueOn(o.when, I.lit), endedHere: I.lit.outcome.id === key }));
    const x = cr[`outcome:${key}`] ?? {};
    out.push(creditHtml(D, x));
    lines = [...(x.lines ?? [])];
  } else if (kind === 'provider') {
    out.push(block(D, E.sej, { provider: key, contract: (src.providers ?? []).find((/** @type {any} */ p) => p.id === key) ?? null, profile: D.cm.kernels.profiles[key] ?? null, steps: src.steps.filter((/** @type {any} */ y) => y.provider === key).map((/** @type {any} */ y) => y.name) }));
  } else if (kind === 'kernel') {
    out.push(block(D, E.sej, { kernel: D.cm.kernels.kernels.find((/** @type {any} */ q) => q.id === key) ?? key, runs: [...new Set(src.steps.filter((/** @type {any} */ y) => y.provider && kernelOfProvider(D.cm.kernels, y.provider, D.subject.kernel)?.kernel === key).map((/** @type {any} */ y) => y.provider))] }));
  } else if (kind === 'field') {
    out.push(block(D, E.sej, src.given.find((/** @type {any} */ g) => g.name === key) ?? null, `${I.id} /given`));
    if (I.lit) out.push(block(D, fill(E.onRun, { kase: I.kase }), I.lit.given?.[key] ?? null));
  } else {
    out.push(block(D, E.sej, revealOfDoc(c.doc, I.sel)?.expression ?? (kind === 'then' ? src.outcomes : kind === 'given' ? src.given : null)));
    if (I.lit && kind === 'then') out.push(block(D, fill(E.outcomes, { outcome: I.lit.outcome.id }), Object.fromEntries(src.outcomes.map((/** @type {any} */ o) => [o.id, valueOn(o.when, I.lit)]))));
  }
  if (lines.length) out.push(`<p class="fy-q">${esc(E.lines)}</p>${linesOf(D, [...new Set(lines)].sort((a, b) => a - b))}`);
  const spec = kind === 'kernel' || !c.feature ? null : specOfPart(c.feature, I.sel);
  const linked = spec ? linkedRevealHtmlOf(spec, '', { D: D.cm, W: D.cm.panels.feature, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D.languages, l === 'gherkin' ? 'gherkin' : 'json', t), icon }) : '';
  return `<section class="fy-evidence" aria-label="${esc(E.aria)}">${head(GL.inspect, name, `${writingLabel(D, I.wid)} · ${I.id} · ${I.sel}`)}${out.join('')}${linked ? `<div class="fy-ev-spec">${linked}</div>` : ''}</section>`;
}
/** Who wrote a form: its rule with its profile and revision, a plain read, the model's reading, or the module boundary. @param {any} D @param {any} x */
function creditHtml(D, x) {
  const W = D.surface.inspect;
  if (x.by === 'model') return `<p class="rp-proof m-model">${icon(GL.agent)}<span><b>${esc(W.byModel)}</b> · ${esc(fill(W.atLine, { line: x.line }))}${x.reads ? `<br>${esc(x.reads)}` : ''}</span></p>`;
  if (x.by === 'boundary') return `<p class="rp-proof m-rule">${icon(GL.merged)}<span><b>${esc(W.byBoundary)}</b>${x.lines ? ` · ${esc(fill(W.lines, { from: x.lines[0], to: x.lines[1] ?? x.lines[0] }))}` : ''}</span></p>`;
  if (!x.rule) return '';
  const r = [...D.rules.statements, ...D.rules.calls, ...D.rules.expressions].find((/** @type {any} */ q) => q.id === x.rule);
  const catches = (x.catches ?? []).filter(Boolean).map((/** @type {any} */ c) => c.by === 'model' ? `<br>${icon(GL.agent)} ${esc(W.catchByModel)}: ${esc(c.reads)}` : `<br>${icon(GL.rule)} ${esc(c.rule)} (${esc(c.profile)} r${c.since})`).join('');
  const data = r ? Object.fromEntries(Object.entries(r).filter(([k]) => ['match', 'sej', 'writes', 'provider', 'request', 'answers'].includes(k))) : null;
  return `<p class="rp-proof m-rule">${icon(GL.rule)}<span><b>${esc(x.rule)}</b> · ${esc(r?.profile ?? x.profile)} · ${esc(fill(W.since, { n: x.since }))} · ${esc(fill(W.lines, { from: x.lines?.[0], to: x.lines?.[1] ?? x.lines?.[0] }))}${x.transaction ? ` · ${esc(W.transaction)}` : ''}${catches}</span></p>${data ? `<div class="fy-ev"><p class="fy-q">${esc(W.ruleData)} <code>data/rules.json</code></p>${one(D, data)}</div>` : ''}`;
}

/**
 * What a step did to the expressions: circuit maintenance's shared strip, each source the step changed (or wrote) shown before against
 * after, every changed expression in colour. The design keeps no SEJ diff of its own.
 * @param {any} D @param {string} from @param {string} to @param {string} title
 */
function stripOf(D, from, to, title) {
  const a = D.writings[from].sources, b = D.writings[to].sources;
  const bare = (/** @type {any} */ x) => (x ? { ...x, providers: undefined } : null);
  // Each source whose expressions the step changed, or that it wrote: a revision moved on alone changes no expression.
  const same = (/** @type {any} */ x, /** @type {any} */ y) => JSON.stringify(x ? { ...x, revision: 0 } : null) === JSON.stringify(y ? { ...y, revision: 0 } : null);
  const ids = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !same(a[k], b[k]));
  const items = ids.map((id) => stripHtmlOf(stripOfSources(bare(a[id]), bare(b[id]), { D: D.cm }), { D: D.cm, W: D.cm.strip, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D.languages, l, t) })).join('');
  return `<section class="sej-strip fy-strip" aria-label="${esc(title)}"><h3 class="fy-strip-h">${icon(GL.code)}<span>${esc(title)}</span></h3>${items}</section>`;
}

// ------------------------------------------------------------------ Modules: the responsibilities as circuits, the proposals tied on them

/** @param {any} D @param {any} s */
function modulesPage(D, s) {
  const W = D.surface.modules;
  if (!s.proposed) return lens('info', GL.modules, W.title, W.before, `<div class="empty fy-empty">${icon(GL.propose)}<p>${esc(W.ask)}</p><span class="opts">${btn('propose', `${icon(GL.agent)}<span>${esc(W.propose)}</span>`, 'act primary')}</span></div>`, 'fy-page');
  const w = wOf(D, s), merged = mergedOf(D, s);
  const mods = D.boundary.revisions.find((/** @type {any} */ r) => r.n === 2).modules;
  const merge = D.boundary.proposals.find((/** @type {any} */ p) => p.kind === 'merge'), split = D.boundary.proposals.find((/** @type {any} */ p) => p.kind === 'split');
  const resp = D.boundary.responsibilities;
  const siteOf = (/** @type {number} */ line) => mods.find((/** @type {any} */ m) => line >= m.lines[0] && line <= m.lines[1])?.id;
  const splitEnds = [split.moves.lines[0], split.moves.after[0]].map(siteOf);
  const items = mods.map((/** @type {any} */ m, /** @type {number} */ i) => ({
    id: m.id, t: `module:${m.id}`, on: s.pick === m.id, col: i % 3 * 2, row: Math.floor(i / 3) * 2, w: 2, h: 2, title: m.name, sub: `${resp[m.responsibility].word} · ${fill(W.lines, { from: m.lines[0], to: m.lines[1] })}`, glyph: resp[m.responsibility].glyph, circuit: [s.writing, m.id], tone: 'green',
    ties: [
      ...(merge.sites.some((/** @type {number} */ l) => siteOf(l) === m.id) && s.decisions[merge.id] !== 'declined' ? [{ n: merge.sites.findIndex((/** @type {number} */ l) => siteOf(l) === m.id) + 1, t: `tie:${merge.id}-${merge.sites.findIndex((/** @type {number} */ l) => siteOf(l) === m.id) + 1}`, tone: merged ? 'green' : 'gold', on: s.tie === `${merge.id}-${merge.sites.findIndex((/** @type {number} */ l) => siteOf(l) === m.id) + 1}` }] : []),
      // The split's two ends: the module that holds the lines it moves, and the module it moves them after.
      ...(splitEnds.includes(m.id) ? [{ n: 'S', t: `tie:${split.id}-${splitEnds.indexOf(m.id) + 1}`, tone: s.decisions[split.id] === 'declined' ? 'info' : 'gold', on: s.tie?.startsWith(split.id) }] : []),
    ],
  }));
  if (merged) items.push({ id: merge.id, t: `module:${merge.id}`, on: s.pick === merge.id, col: 6, row: 0, w: 1, h: 2, title: D.boundary.revisions.find((/** @type {any} */ r) => r.n === 3).merges[0].name, sub: fill(W.sites, { n: merge.sites.length }), glyph: GL.merged, circuit: [s.writing, merge.id], tone: 'green' });
  const arrows = mods.slice(1).map((/** @type {any} */ m, /** @type {number} */ i) => ({ from: mods[i].id, to: m.id }));
  if (merged) for (const l of merge.sites) arrows.push({ from: siteOf(l), to: merge.id, tone: 'success' });
  const b = board(D, items, arrows, { title: fill(W.boardTitle, { member: D.code.method.name, n: mods.length }), tie: s.tie ? tieOfProposal(D, s, merge, split, siteOf) : null });
  const st = D.measures.structure, before = st[D.roles.first], after = st[s.writing];
  const marks = `<div class="tiles fy-structure fy-compact">${[
    tile('info', GL.modules, W.circuits, `${before.circuits} → ${after.circuits}`, W.circuitsSub, W.circuitsAbout),
    tile(after.most < before.most ? 'green' : 'info', GL.steps, W.most, `${before.most} → ${after.most}`, W.mostSub, W.mostAbout),
    tile(after.outcomes < before.outcomes ? 'green' : 'info', GL.outcomes, W.outcomes, `${before.outcomes} → ${after.outcomes}`, W.outcomesSub, W.outcomesAbout),
    tile(after.sites < before.sites ? 'green' : 'gold', GL.merged, W.sitesL, `${before.sites} → ${after.sites}`, W.sitesSub, W.sitesAbout),
  ].join('')}</div>`;
  const decide = (/** @type {any} */ p) => s.decisions[p.id] ? `<span class="chip tone-${s.decisions[p.id] === 'accepted' ? 'green' : 'info'}">${icon(s.decisions[p.id] === 'accepted' ? GL.done : GL.close)}<span class="chip-w">${esc(W[s.decisions[p.id]])}</span></span>` : `${btn(`accept:${p.id}`, `${icon(GL.accept)}<span>${esc(W.accept)}</span>`, 'act primary')}${btn(`decline:${p.id}`, `${icon(GL.close)}<span>${esc(W.decline)}</span>`, 'act')}`;
  // Each proposal an icon that guides (its name on the chip, its reasoning in its popup), and its decision beside it.
  const props = `<div class="fy-props">${[merge, split].map((p) => `<div class="fy-prop">${guide(p.kind === 'merge' ? GL.merge : GL.split, `${W.kinds[p.kind]} · ${p.title}`, p.says, s.decisions[p.id] === 'accepted' ? 'tone-green' : '')}<span class="opts">${decide(p)}</span></div>`).join('')}</div>`;
  return `<div class="fy-page">${measuresOf(D, s)}${lens('green', GL.modules, W.title, fill(W.line, { n: mods.length, member: D.code.method.name, writing: fill(D.surface.inspect.writing, { rules: w.rules, boundary: w.boundary }) }), `${marks}<div class="fy-runh">${props}${camBar(D)}</div>${canvas(`modules-${s.writing}`, b.w, b.h, b.svg, W.title, s.tie ?? '')}`, 'fy-run fy-fill')}${merged ? stripOf(D, /** @type {string} */ (writingAt(D, w.rules, Math.min(...D.boundary.revisions.filter((/** @type {any} */ r) => r.modules).map((/** @type {any} */ r) => r.n)))), s.writing, W.strip) : ''}</div>`;
}
/**
 * A proposal's tie pressed, for the board to open over the chips it ends on: the merge's site against its first site, the call's provider,
 * request and failure at each; the split's order as written and as split, with the line that says why. @param {any} D @param {any} s
 * @param {any} merge @param {any} split @param {(line: number) => string} siteOf the module a line stands in
 */
function tieOfProposal(D, s, merge, split, siteOf) {
  const W = D.surface.modules, [pid, k] = [s.tie.slice(0, s.tie.lastIndexOf('-')), Number(s.tie.slice(s.tie.lastIndexOf('-') + 1))];
  const whole = D.writings[D.roles.first];
  /** A value's own fields, each in colour. @param {Record<string, any>} o */
  const fields = (o) => Object.entries(o).map(([key, x]) => [key, inlineOf(D.languages, x)]);
  if (pid === merge.id) {
    const line = merge.sites[k - 1], ref = merge.sites[0];
    const at = (/** @type {number} */ l) => { const nm = Object.entries(whole.credits.approve).find(([, c]) => c.lines?.[0] === l && String(/** @type {any} */ (c).rule).includes('call'))?.[0]?.slice('operation:'.length); const st = whole.sources.approve.steps.find((/** @type {any} */ x) => x.name === nm); return { provider: st?.provider, request: st?.expression?.fields ?? {}, failure: D.model.fails[String(l)]?.outcome }; };
    const end = (/** @type {number} */ l, /** @type {string} */ word) => ({ id: siteOf(l), head: esc(fill(word, { line: l })), rows: fields(at(l)) });
    return { title: fill(W.tieMerge, { n: k, line, ref }), tone: 'green', n: k, verdict: { glyph: GL.same, word: W.same }, ends: line === ref ? [end(ref, W.expected)] : [end(ref, W.expected), end(line, W.observed)] };
  }
  const r = split.reorders;
  return { title: fill(W.tieSplit, { line: r.line }), tone: 'red', n: 'S', verdict: { glyph: GL.differs, word: W.reorders }, ends: [
    { id: siteOf(split.moves.lines[0]), head: esc(W.asWritten), rows: [...fields({ first: r.before, then: r.effect }), [fill(W.expected, { line: r.line }), lineOf(D.languages, D.subject.language, D.code.lines[r.line - 1].trim()), true]] },
    { id: siteOf(split.moves.after[0]), head: esc(W.asSplit), rows: fields({ first: r.effect, then: r.before }) },
  ] };
}

// ------------------------------------------------------------------ Verify: the cases over the circuit, original against circuit

/** @param {any} D @param {any} s */
function verifyPage(D, s) {
  const W = D.surface.verify, wid = s.writing, w = D.writings[wid], ran = s.ran.includes(wid), P = D.parity[wid];
  const cases = `<div class="fy-cases">${D.cases.cases.map((/** @type {any} */ k) => {
    const r = ran ? D.runs[wid][k.id] : null, tone = !r ? 'info' : r.differences.length ? 'red' : 'green';
    const about = k.from.test ? fill(W.fromTest, { test: k.from.test, from: k.from.lines[0], to: k.from.lines[1] }) : fill(W.fromBranch, { from: k.from.lines[0], to: k.from.lines[1] });
    return guide(k.from.test ? GL.test : GL.circuit, k.id, about, `tone-${tone}${s.kase === k.id ? ' on' : ''}`, `case:${k.id}`);
  }).join('')}</div>`;
  // What the run found, as icons that guide: each its count, what it means in its popup.
  const sum = ran ? `${guide(P.differ.length ? GL.differs : GL.verified, `${W.held} · ${P.held} / ${P.cases}`, `${fill(W.heldSub, { writing: fill(D.surface.inspect.writing, { rules: w.rules, boundary: w.boundary }) })}. ${W.heldAbout}`, `tone-${P.differ.length ? 'red' : 'green'}`)}${guide(GL.outcomes, `${W.reached} · ${P.reached.length} / ${P.outcomes.length}`, `${W.reachedSub}. ${W.reachedAbout}`, 'tone-green')}${guide(GL.test, `${W.fromTests} · ${D.measures.testCases}`, `${fill(W.fromTestsSub, { tests: D.measures.tests })}. ${W.fromTestsAbout}`)}${guide(GL.circuit, `${W.generated} · ${D.measures.generated}`, `${W.generatedSub}. ${W.generatedAbout}`)}` : '';
  // Run all until this writing's cases have run; then its results stand in its place.
  const acts = ran ? '' : `${btn('run:all', `${icon(GL.run)}<span>${esc(fill(W.runAll, { n: D.cases.cases.length }))}</span>`, 'act primary')}`;
  // The circuit, lit by the case pressed, with the three ties on the parts they end on.
  const lit = ran && s.kase ? D.runs[wid][s.kase] : null;
  const root = w.root, c = laid(D, wid, root);
  const lights = lit ? lightsFor(D, c, root, lit.lit) : new Map();
  const related = s.sel ? new Set([s.sel, ...c.lay.wires.filter((/** @type {any} */ x) => x.from === s.sel || x.to === s.sel).flatMap((/** @type {any} */ x) => [x.from, x.to])]) : new Set();
  let svg = circuitSvg(D, wid, root, { lights, sel: s.sel, related }).svg;
  const k = s.kase ? D.cases.cases.find((/** @type {any} */ x) => x.id === s.kase) : null;
  const tieParts = tiePartsOf(D, wid);
  if (lit && k) {
    // The three ties numbered on the parts they end on; the one pressed opens over its part, the original beside the circuit.
    const badges = ['ends', 'admissions', 'rows'].map((m, i) => { const p = c.lay.parts.find((/** @type {any} */ x) => x.t === tieParts[m]); if (!p) return ''; const bad = lit.differences.some((/** @type {any} */ d) => d.member === m); return `<g class="fy-tie tone-${bad ? 'red' : 'green'}${s.tie === m ? ' on' : ''}" data-t="tie:${m}"><circle cx="${p.x + p.w - 6}" cy="${p.y + 6}" r="11"/><text x="${p.x + p.w - 6}" y="${p.y + 10}" text-anchor="middle">${i + 1}</text></g>`; }).join('');
    const m = s.tie, p = m ? c.lay.parts.find((/** @type {any} */ x) => x.t === tieParts[m]) : null;
    let open = '';
    if (m && p) {
      const o = k.original[m], v = lit.observed[m], same = JSON.stringify(o) === JSON.stringify(v), title = fill(W.tie, { n: ['ends', 'admissions', 'rows'].indexOf(m) + 1, member: W.members[m], kase: k.id });
      open = tieOver(D, 'part', { title, tone: same ? 'green' : 'red', n: ['ends', 'admissions', 'rows'].indexOf(m) + 1, verdict: { glyph: same ? GL.done : GL.differs, word: same ? W.same : W.differs }, ends: [{ box: p, head: esc(title), rows: [[fill(W.original, { lines: k.original.lines.join(', ') }), inlineOf(D.languages, o)], [fill(W.circuit, { writing: fill(D.surface.inspect.writing, { rules: w.rules, boundary: w.boundary }) }), inlineOf(D.languages, v)]] }] }, { w: c.lay.w, h: c.lay.h });
    }
    svg = svg.replace(/<\/svg>\s*$/, `${badges}${open}</svg>`);
  }
  const learn = ran && P.differ.length && !s.learned ? `<div class="rp-item fy-learn">${icon(GL.learn)}<span class="fy-grow"><b>${esc(W.learnTitle)}</b> ${esc(fill(W.learnLine, (({ n, learned, case: kase }) => ({ n, learned, kase }))(D.rules.revisions.find((/** @type {any} */ r) => r.learned))))}</span><span class="opts">${btn('learn', `${icon(GL.accept)}<span>${esc(W.learn)}</span>`, 'act primary')}</span></div>` : '';
  const ready = ran && !P.differ.length && w.boundary === D.writings[D.roles.final].boundary;
  const authorize = ready && !s.replaced ? `<div class="rp-item fy-learn">${icon(GL.verified)}<span class="fy-grow"><b>${esc(W.readyTitle)}</b> ${esc(fill(W.readyLine, { n: P.cases }))}</span><span class="opts">${btn('authorize', `${icon(GL.done)}<span>${esc(W.authorize)}</span>`, 'act primary')}</span></div>` : '';
  const replaced = s.replaced ? replacedHtml(D) : '';
  const head = `<div class="fy-runh">${acts}${guide(GL.kernel, W.kernel, W.kernelAbout)}${sum}${camBar(D)}</div>`;
  return `<div class="fy-page">${measuresOf(D, s)}${lens(P.differ.length && ran ? 'red' : 'green', GL.verified, W.title, fill(W.line, { n: D.cases.cases.length, member: D.code.method.name }), `${cases}${learn}${authorize}${head}${canvas(`verify-${wid}`, c.lay.w, c.lay.h, svg, W.title, `${s.kase ?? ''}/${s.tie ?? ''}/${s.sel ?? ''}`)}`, `fy-run${s.replaced ? '' : ' fy-fill'}`)}${s.learned && !s.replaced ? stripOf(D, /** @type {string} */ (writingAt(D, Math.min(...D.subject.writings.map((/** @type {any} */ x) => x.rules)), w.boundary)), wid, W.strip) : ''}${replaced}</div>`;
}
/** The parts each tie ends on, in the writing's root: the outcome, the step that asks the Host, the step that writes the outcome. @param {any} D @param {string} wid */
function tiePartsOf(D, wid) {
  const w = D.writings[wid], src = w.sources[w.root];
  const stepOf = (/** @type {string} */ provider, last = false) => {
    const find = (/** @type {string} */ id) => w.sources[id].steps.some((/** @type {any} */ x) => x.provider === provider) || w.sources[id].steps.some((/** @type {any} */ x) => x.runs && find(x.runs));
    const list = src.steps.filter((/** @type {any} */ x) => x.provider === provider || (x.runs && find(x.runs)));
    const st = last ? list.at(-1) : list[0];
    return st ? `operation:${st.name}` : 'then';
  };
  const O = D.subject.observe;
  return { ends: 'then', admissions: stepOf(O.admissions.provider), rows: stepOf(O.rows.provider, true) };
}
/** The replacement: approve()'s head kept, its body a call of the composed capability pinned by digest, and its tests run again. @param {any} D */
function replacedHtml(D) {
  const W = D.surface.verify, R = D.replacement;
  const pins = Object.entries(R.pins.doc).filter(([k]) => k !== 'modules');
  return lens('green', GL.replaced, W.replacedTitle, fill(W.replacedLine, { file: R.file.split('/').pop(), from: R.lines[0], to: R.lines[1] }), `<div class="fy-diff"><div><small>${esc(W.before)}</small><pre class="sej-out">${paintOf(D.languages, D.subject.language, R.before)}</pre></div><div><small>${esc(W.after)}</small><pre class="sej-out">${paintOf(D.languages, D.subject.language, R.after)}</pre><small>${esc(R.pins.path)}</small>${json(D, R.pins.doc)}</div></div><div class="fy-tests">${R.tests.map((/** @type {string} */ t) => guide(GL.done, t, W.testAbout, 'tone-green', `test:${t}`)).join('')}${guide(GL.verified, fill(W.testsHeld, { n: R.tests.length }), W.testsAbout, 'tone-green')}${pins.map(([k, p]) => guide(GL.pin, `${k} · r${/** @type {any} */ (p).revision} · ${String(/** @type {any} */ (p).digest).slice(7, 19)}`, W.pinAbout, '', `pin:${k}`)).join('')}</div>`, 'fy-replaced');
}

// ------------------------------------------------------------------ the dock: the foundry's agent, beside every view

/** @param {any} D @param {any} s */
export function dock(D, s) {
  const W = D.surface.dock;
  const head = `<header>${icon(GL.agent)}<div><b>${esc(W.title)}</b><small>${esc(W.mode)}</small></div>${btn('agent', icon(GL.close), 'tb icon-only', D.shell.dock.label)}</header>`;
  const turns = s.said.map((/** @type {any} */ t, /** @type {number} */ i) => t.you ? `<li class="rp-item fy-you"><small>${esc(W.you)}</small><span>${esc(t.says)}</span></li>` : `<li class="rp-item fy-turn"><div class="fy-row">${icon(t.glyph)}<b>${esc(t.says)}</b></div>${(t.evidence ?? []).map((/** @type {any} */ e) => turnEvidence(D, e)).join('')}</li>`).join('');
  const ask = `<textarea class="fy-ask" data-t="input:ask" data-form="ask" rows="3" placeholder="${esc(W.ask)}">${esc(s.form.ask ?? '')}</textarea><span class="opts">${btn('ask:go', `${icon(GL.send)}<span>${esc(W.send)}</span>`, 'act primary')}</span>`;
  const ev = evidenceHtml(D, s);
  return `<aside class="ag-dock fy-dock${ev ? ' has-evidence' : ''}" aria-label="${esc(D.shell.dock.label)}">${head}${ev}<div class="fy-talk">${s.said.length || ev ? '' : `<p class="ed-note">${icon(GL.note)}<span>${esc(W.about)}</span></p>`}<ol class="rp-list">${turns}</ol>${ask}${s.askNotice ? `<p role="status">${esc(s.askNotice)}</p>` : ''}</div></aside>`;
}

/**
 * What an agent's turn rests on, computed from the data, never written as prose: each block names where it is read from.
 * @param {any} D @param {any} e { kind, … }
 */
function turnEvidence(D, e) {
  const we = workEvidence(D, e, parts);
  if (we) return we;
  const K = D.surface.evidence.kinds[e.kind];
  /** @type {any} */ let v = null;
  if (e.kind === 'lanes') v = Object.fromEntries(D.org.lanes.map((/** @type {any} */ l) => [l.language ?? 'none', l.reads ? { repositories: l.repositories.length, readBy: l.reads } : l.repositories.length]));
  else if (e.kind === 'ways') v = D.repository.ways.map((/** @type {any} */ w) => ({ at: `${w.file.split('/').pop()}:${w.line}`, area: w.area, code: w.text.length > 90 ? `${w.text.slice(0, 90)}…` : w.text }));
  else if (e.kind === 'operations') v = Object.fromEntries(D.repository.operations.map((/** @type {any} */ o) => [o.op, o.files.length]));
  else if (e.kind === 'boundary') v = Object.fromEntries(Object.entries(D.writings[e.writing].modules).filter(([, m]) => !(/** @type {any} */ (m).merge)).map(([id, m]) => [id, { lines: /** @type {any} */ (m).lines, given: /** @type {any} */ (m).given, handsBack: /** @type {any} */ (m).exports }]));
  else if (e.kind === 'cases') { const t = D.cases.cases.filter((/** @type {any} */ k) => k.from.test), g = D.cases.cases.filter((/** @type {any} */ k) => !k.from.test); v = { fromTests: Object.fromEntries([...new Set(t.map((/** @type {any} */ k) => k.from.test))].map((n) => [n, t.filter((/** @type {any} */ k) => k.from.test === n).map((/** @type {any} */ k) => k.id)])), fromBranches: g.map((/** @type {any} */ k) => k.id) }; }
  else if (e.kind === 'sej-change') { const at = (/** @type {string} */ w) => D.writings[w].sources[e.source]?.steps.find((/** @type {any} */ x) => x.name === e.step) ?? null; v = { before: at(e.from), after: at(e.to) }; }
  else if (e.kind === 'catch') { const c = (/** @type {string} */ w) => (D.writings[w].credits[e.source]?.[`operation:${e.step}`]?.catches ?? []).map((/** @type {any} */ x) => x.by === 'model' ? { by: 'model', line: x.line } : { rule: x.rule, since: x.since, lines: x.lines }); v = { before: c(e.from), after: c(e.to) }; }
  else if (e.kind === 'rule') v = [...D.rules.statements, ...D.rules.calls, ...D.rules.expressions].find((/** @type {any} */ r) => r.id === e.id) ?? null;
  else if (e.kind === 'tie') { const k = D.cases.cases.find((/** @type {any} */ x) => x.id === e.case), r = D.runs[e.writing][e.case]; v = { original: k.original[e.member], circuit: r.observed[e.member] }; }
  return `<div class="fy-ev"><p class="fy-q">${icon(K.glyph)} ${esc(fill(K.label, e))} <code>${esc(fill(K.from, e))}</code></p>${json(D, v)}</div>`;
}

// ------------------------------------------------------------------ the explorer: the repository's files, on the right, as VS Code draws its tree

/** The view's small parts, for the work page (js/work.js), which draws with them. */
const parts = { esc, btn, icon, guide: (/** @type {any[]} */ ...a) => guide(...a), json: (/** @type {any} */ D, /** @type {any} */ v) => json(D, v), paint: (D, l, t) => paintOf(D.languages, l, t), line: (D, l, t) => lineOf(D.languages, l, t), lines: (D, l, t) => paintedLines(D.languages, l, t), edit: (D, l, t, a) => editOf(D.languages, l, t, a), languageOf: (/** @type {any} */ D, /** @type {string} */ p) => languageOf(D, p),
  circuit: (/** @type {any} */ D, /** @type {string} */ id, /** @type {any} */ o) => circuitSvg(D, WORKSPACE, id, o), laid: (/** @type {any} */ D, /** @type {string} */ id) => laid(D, WORKSPACE, id), lights: (/** @type {any} */ D, /** @type {any} */ c, /** @type {string} */ cap, /** @type {any} */ lit) => lightsFor(D, c, cap, lit),
  canvas: (/** @type {string} */ id, /** @type {number} */ w, /** @type {number} */ h, /** @type {string} */ svg, /** @type {string} */ label, focus = '') => canvas(id, w, h, svg, label, focus), camBar: (/** @type {any} */ D) => camBar(D), block: (/** @type {any} */ D, /** @type {string} */ label, /** @type {any} */ v, /** @type {string} */ from = '') => block(D, label, v, from) };
/** The language a file reads in, by its extension, as the app's language profiles give it. @param {any} D @param {string} p */
const languageOf = (D, p) => Object.entries(D.languages).find(([, L]) => (/** @type {any} */ (L).extensions ?? []).some((/** @type {string} */ x) => p.endsWith(x)))?.[0] ?? D.subject?.language ?? null;

/**
 * The explorer, drawn from the row models circuit maintenance's explorer engine gives for data/explorer.json: each row's parts in the
 * order the document names, each state the class it names. This draws; it decides nothing.
 * @param {any} D @param {any} s
 */
function explorer(D, s) {
  const X = exDoc(D, s), W = D.surface.explorer, V = viewOf(D, X, exState(D, s), GL), C = X.row.states;
  const part = (/** @type {any} */ r) => (/** @type {Record<string, () => string>} */ ({
    twistie: () => (r.twistie ? icon(r.twistie) : ''),
    glyph: () => icon(r.glyph),
    name: () => `<span class="fy-tn">${esc(r.name)}</span>`,
    marks: () => r.marks.map((/** @type {any} */ m) => `<i class="fy-tmk tone-${m.tone}">${esc(m.text)}</i>`).join(''),
    dot: () => (r.dot ? '<i class="fy-tdot"></i>' : ''),
  }));
  const rows = V.rows.map((/** @type {any} */ r) => {
    const states = Object.entries(r.states).filter(([, on]) => on).map(([k]) => C[k]).join(' ');
    const words = r.title.map((/** @type {string} */ x) => (W.marks[x] ? fill(W.marks[x].word, { n: r.marks.find((/** @type {any} */ m) => m.id === x)?.text }) : x)).join(' · ');
    return `<li class="fy-trow k-${r.kind}${states ? ` ${states}` : ''}" style="--d:${r.depth}" role="treeitem"${r.kind === 'folder' ? ` aria-expanded="${r.states.open}"` : ''}>${btn(r.target, X.row.parts.map((/** @type {string} */ k) => part(r)[k]()).join(''), 'fy-tb', words)}</li>`;
  });
  const tools = V.tools.map((/** @type {any} */ x) => btn(x.target, icon(x.glyph), 'tb icon-only', W[x.id])).join('');
  const root = btn(V.root.target, `${icon(GL.repository)}<b>${esc(V.root.id)}</b><small>${esc(V.root.commit)}</small>`, `fy-troot${V.root.selected ? ` ${C.selected}` : ''}`, fill(D.surface.repository.title, { repo: V.of.id, commit: V.of.commit }));
  const find = `<label class="fy-tfind">${icon(GL.filter)}<input data-t="${esc(V.filter.target)}" data-form="${esc(V.filter.form)}" data-live="1" value="${esc(V.filter.value)}" placeholder="${esc(W.filter)}" aria-label="${esc(W.filter)}"></label>`;
  const list = rows.length ? `<ul class="fy-tlist" role="tree" aria-label="${esc(W.label)}">${rows.join('')}</ul>` : `<p class="ed-note">${icon(GL.note)}<span>${esc(fill(W.none, { q: V.filter.value }))}</span></p>`;
  const count = fill(W.count, { n: n(V.count), all: n(V.all) }), listed = fill(W.listed, { by: V.of.by, taken: V.of.taken });
  return `<aside class="fy-tree" aria-label="${esc(W.label)}"><header class="fy-tree-h"><b>${esc(W.title)}</b>${tools}</header>${root}${find}${list}<footer class="fy-tree-f" title="${esc(`${count} · ${listed}`)}">${esc(count)} · ${esc(listed)}</footer></aside>`;
}

/** @param {any} D @param {any} s */
function page(D, s) {
  if (D.commands && !D.workspace.project && s.view === 'work') {
    if (s.read) {
      const source = D.surface.estate.source;
      const title = fill(source.snapshot, { repo: D.repository.id, commit: D.repository.commit.slice(0, D.workspace.doc.look.commit) });
      const link = `<a href="${esc(D.commands.catalogue)}">${esc(source.open)}</a>`;
      return `<div class="fy-page fy-inspect">${sourcePanel(D, s.inventory, true)}${lens('info', GL.work, title, source.work, link, 'fy-nocircuit')}<div class="fy-below">${editorPane(D, s)}</div></div>`;
    }
    const W = D.surface.work.empty;
    return lens('info', GL.work, W.title, D.surface.estate.source.work, btn('view:estate', esc(W.go), 'act primary'), 'fy-page');
  }
  if (s.view === 'work') return workPage(D, s, parts);
  if (s.view === 'repository') return s.read ? repositoryPage(D, s) : lens('info', GL.repository, D.surface.repository.none, D.commands ? D.surface.estate.source.repository : D.surface.repository.noneLine, '', 'fy-page');
  if (s.view === 'inspect') return s.read ? inspectPage(D, s) : lens('info', GL.inspect, D.surface.inspect.none, D.commands ? (s.read ? D.surface.estate.source.missing : D.surface.estate.source.inspect) : D.surface.inspect.noneLine, '', 'fy-page');
  if (s.view === 'modules') return s.read && D.writings ? modulesPage(D, s) : lens('info', GL.modules, D.surface.modules.title, D.commands ? (s.read ? D.surface.estate.source.missing : D.surface.estate.source.inspect) : D.surface.inspect.noneLine, '', 'fy-page');
  if (s.view === 'verify') return s.read && D.writings ? verifyPage(D, s) : lens('info', GL.verified, D.surface.verify.title, D.commands ? (s.read ? D.surface.estate.source.missing : D.surface.estate.source.inspect) : D.surface.inspect.noneLine, '', 'fy-page');
  return estatePage(D, s);
}

/** The whole page. @param {any} D @param {any} s */
export function pageHtml(D, s) {
  const tree = shownOf(exDoc(D, s), s);
  return `<div id="fy" class="app fy-app">${viewbar(D, s)}<main class="stage fy-stage${tree ? ' has-tree' : ''}">${page(D, s)}${tree ? explorer(D, s) : ''}</main></div>`;
}

export const shellHtml = (D, s) => pageHtml(D, s) + (s.dock ? dock(D, s) : '');
