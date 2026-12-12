// @ts-check
/**
 * Frontend kernel, a view of the coding agent's place (/circuit/agent?frontend=files&folder=<folder>, ?frontend=kernel,
 * ?frontend=file&file=<path>): the coding agent design's Frontend kernel screens, taken whole, the platform's own. Pure: a state and the
 * view's data in, markup out; the page (js/page.js) and the scene replay (frontend/scenes.test.mjs) draw with the same code.
 *
 * Three screens, under a view bar of their own (Files, Kernel and the file open). Files is the owner's listing of the console's files by
 * folder (kernel/data/inventory.json): each file's size, when listed, the mechanics and effects its reading found by rule, and its state,
 * then the order the use cases move in (kernel/data/uses.json). A file's page is its mechanics, detected by rule (the mapping authority's
 * rules, read-declaration; the file's reading, read-code-into-circuit), a mechanic pressed lighting every line it was found on beside its
 * rules; the circuit the shared engine draws from its SEJ with node-page over every host provider, a part's SEJ and spec on a click; the file
 * in colour by its members; its SEJ, a tab for each source and the strip of the last change; its ports; and parity as the headless browser
 * kept it (kernel/parity), its fixtures run through node-page (kernel/fixtures) and the live panes. Kernel is the loop, the thirteen host
 * providers and their contracts, how mechanics are detected, what code becomes, the operators and the manifest. The dock (the shell's panel
 * agent) is the coding agent's conversation about the file: the ask, the plan's four steps, each turn's edits marked by who wrote each form
 * (a rule, a plain read or the model), the needs as they are reached and the replacement.
 *
 * Nothing here is scripted. A file nobody has read yet shows its listed size and its state only: Not read. The SEJ a file's page shows is
 * what its conversation wrote, beat by beat (a scene's beats in a replay), else the kernel's own sources (kernel/sources). Opening the view,
 * pressing a mechanic, opening a part or a fixture and pressing the live controls admit no run, start no reader job and poll nothing.
 *
 *   dataOf(o)                the view's data, from the page's reads (or the kept evidence in a replay)
 *   initial(D, at)           the state at an address ({ screen, folder, file }) or a scene's start ({ scene })
 *   apply(D, S, t) · typeIn(S, t, text) · seek(D, scene, k) · begin(D, S, k)
 *   targets(D, S)            every target the screen and the dock draw now, as the scenes name them
 *   viaOf(D, S, t)           the place a target is on, pressed first when the target isn't shown yet
 *   viewHtml(D, S)           the view: its bar and its stage
 *   dockHtml(D, S)           the dock's body, for the shell's panel agent
 *   addressOf(S)             the address the state stands at
 */
import { applySejEdits, circuitDocOfSej, fixtureRunOf } from '../../sej/js/from-sej.js';
import { stripOfSources, stripHtmlOf, revealOfDoc, fixtureHtmlOf, linkedRevealHtmlOf } from '../../sej/js/sej-strip.js';
import { specOfPart } from '../../sej/js/feature.js';
import { fill } from '../../sej/js/model.js';
import { icon } from '../../workbench/js/lens.js';
import { paintOf, languageOf, valuesOf } from './syntax.js';
import { OPERATORS as CODING } from './operators.js';
import { OPERATORS as MINE } from '../../kernel/js/operators.js';

/** @param {any} v */
export const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** @param {any} scene */
export const beatsOf = (scene) => (scene ? scene.chapters.flatMap((/** @type {any} */ c) => c.beats.map((/** @type {any} */ b) => ({ ...b, chapter: c.id }))) : []);
/** A size as a person reads it. @param {any} D @param {number} n */
const size = (D, n) => (n >= D.look.files.kb * D.look.files.kb ? `${(n / D.look.files.kb / D.look.files.kb).toFixed(2)} MB` : `${(n / D.look.files.kb).toFixed(1)} KB`);
/** @param {string} t @param {string} inner @param {string} [cls] @param {string} [label] @param {boolean} [off] */
const btn = (t, inner, cls = '', label = '', off = false) => `<button type="button" class="${cls}" data-t="${esc(t)}"${label ? ` aria-label="${esc(label)}" title="${esc(label)}"` : ''}${off ? ' disabled' : ''}>${inner}</button>`;
/** A glyph that guides: the shared chip with its popup, on hover or keyboard focus, themed, with no script. @param {string} g @param {string} title @param {string} [about] @param {string} [cls] @param {string} [t] */
const guide = (g, title, about = '', cls = '', t = '') => `<span class="chips fk-g"><span class="chip ${cls}" tabindex="0" aria-label="${esc(title)}"${t ? ` data-t="${esc(t)}"` : ''}>${icon(g)}<span class="chip-w">${esc(title)}</span><span class="pop" role="tooltip"><b>${esc(title)}</b>${about ? `<span>${esc(about)}</span>` : ''}</span></span></span>`;
/** A lens: the shared panel with its medal, title and line. @param {string} tone @param {string} g @param {string} title @param {string} line @param {string} body @param {string} [cls] */
const lens = (tone, g, title, line, body, cls = '') => `<section class="lens ${cls}"><header class="lens-head tone-${tone}"><span class="medal">${icon(g)}</span><div class="lens-title"><h2>${esc(title)}</h2>${line ? `<p>${esc(line)}</p>` : ''}</div></header>${body}</section>`;
/** A pane's head: its icon and title, what it holds in the guide's popup. @param {string} g @param {string} title @param {string} about @param {string} [extra] */
const paneHead = (g, title, about, extra = '') => `<h3>${icon(g)}<span>${esc(title)}</span>${extra}${guide('info', title, about, 'icon-only')}</h3>`;
/** Code in colour, by the app's one editor renderer, in the language named or else the values language. @param {any} D @param {string | null | undefined} lang @param {string} text */
const paint = (D, lang, text) => paintOf(D.languages, lang && D.languages[lang] ? lang : valuesOf(D.languages), text);
/** A note the view says where something is absent. @param {string} words @param {string} [g] */
const note = (words, g = 'info') => `<p class="ed-note">${icon(g)}<span>${esc(words)}</span></p>`;

// ------------------------------------------------------------------ the view's data

/**
 * The view's data from what the page read: its words and look, the engine it draws circuits, strips and fixtures with, the kernel's data
 * (kernel/registry.json), the kernels and their profiles (sej/data/kernels.json), each module with its sources, parity and fixtures, and
 * what has been read of the files: the mapping authority's rules and each file's reading, each null until it is read. In a replay, the
 * scenes and the needs they reach.
 * @param {{ W: any, cm: any, kernel: any, inventory: any, uses: any, modules: Record<string, any>, parity: Record<string, any>,
 *   fixtures: Record<string, any>, sources: Record<string, any>, digests: { kernel: string, hosts: string }, mechanics?: any,
 *   readings?: Record<string, any>, code?: Record<string, string>, needs?: any[], scenes?: Record<string, any>, authored?: Record<string, any>,
 *   manifest?: any }} o
 */
export function dataOf(o) {
  const X = o.cm.x, K = X.kernels;
  // The operators an expression may use: the kernels', the coding agent's declared ones and the frontend kernel's own.
  const known = new Set(X.D.kernel.sej.operators.map((/** @type {any} */ x) => x.op));
  const sejD = { ...X.D, kernel: { sej: { operators: [...X.D.kernel.sej.operators, ...[...Object.keys(CODING), ...Object.keys(MINE)].filter((op) => !known.has(op)).map((op) => ({ op, declared: true }))] } } };
  const profiles = Object.fromEntries(o.kernel.hosts.map((/** @type {any} */ h) => [h.id, K.profiles[h.id] ?? null]));
  const contracts = Object.fromEntries(o.kernel.hosts.map((/** @type {any} */ h) => [h.id, { request: h.request, answer: h.answer }]));
  // The listing's files, each by its folder and name.
  const all = o.inventory.folders.flatMap((/** @type {any} */ f) => f.files.map((/** @type {any[]} */ x) => ({ id: `${f.id}/${x[0]}`, folder: f.id, name: x[0], bytes: x[1], listed: x[2] })));
  const placed = new Set(o.uses.uses.flatMap((/** @type {any} */ u) => (u.rest ? [] : u.files)));
  const uses = o.uses.uses.map((/** @type {any} */ u) => (u.rest ? { ...u, files: all.map((/** @type {any} */ x) => x.id).filter((f) => !placed.has(f)) } : u));
  const readings = o.readings ?? {};
  /** @type {Record<string, any>} */
  const modules = {};
  for (const [id, m] of Object.entries(o.modules)) {
    const parity = o.parity[id] ?? null, last = parity?.revisions.at(-1) ?? null, r = readings[m.file] ?? null, listed = all.find((/** @type {any} */ x) => x.id === m.file);
    // Each example with what it ran on, as parity kept it: a view's declaration, a machine's timeline.
    const examples = m.examples.map((/** @type {any} */ ex, /** @type {number} */ i) => {
      const input = last?.examples[i]?.input ?? null;
      return { ...ex, ...(input?.timeline ? { timeline: input.timeline } : input ? { data: input } : {}) };
    });
    modules[id] = {
      ...m, examples, parity,
      revisions: (parity?.revisions ?? []).map((/** @type {any} */ x) => ({ n: x.n, beat: x.beat, digest: x.digest })),
      fixtures: o.fixtures[id]?.fixtures ?? [],
      pinned: Object.fromEntries(m.sources.filter((/** @type {string} */ s) => o.sources[s]).map((/** @type {string} */ s) => [s, o.sources[s]])),
      bytes: r?.bytes ?? listed?.bytes ?? parity?.copy.bytes ?? 0,
      digest: r?.digest ?? parity?.copy.digest ?? '',
      code: o.code?.[m.file] ?? null,
      members: r?.members ?? [],
      reading: r ? { nodes: r.nodes, plain: r.plain, model: r.model, found: r.found } : null,
      authored: o.authored?.[id] ?? {},
    };
  }
  return {
    surface: o.W.frontend, look: o.W.frontendLook, languages: o.W.languages.languages, E: o.cm, X: { ...X, D: sejD },
    kernel: { ...o.kernel, profiles, contracts, digests: o.digests },
    inventory: { ...o.inventory, files: all }, uses, modules,
    mechanics: o.mechanics ?? null,
    // Each file the reading read: how many nodes, read plainly and left to the model, and how many of each mechanic and effect.
    read: Object.fromEntries(Object.entries(readings).map(([f, r]) => [f, { nodes: r.nodes, plain: r.plain, model: r.model.length, found: countsOf(r.found) }])),
    needs: o.needs ?? [], scenes: o.scenes ?? {}, manifest: o.manifest ?? null,
  };
}

// ------------------------------------------------------------------ state

/**
 * The state at an address (the screen, the folder open, the file open) or at a scene's start. On a file's page parity shows the last
 * revision kept; in a scene it shows what the person ran.
 * @param {any} D @param {{ scene?: string, screen?: string, folder?: string | null, file?: string | null }} at
 */
export function initial(D, at) {
  const sc = at.scene ? D.scenes[at.scene] : null;
  const base = { scene: at.scene ?? null, at: 0, screen: sc?.start.screen ?? at.screen ?? 'files', folder: at.folder ?? D.inventory.folders[0]?.id ?? null, file: at.file ?? null,
    dock: false, asked: false, form: {}, member: null, source: null, sel: null, parity: /** @type {number | null} */ (null), diff: false, lives: [], fixture: null, approved: false, mech: null };
  if (sc) return base;
  const m = moduleOfFile(D, base.file);
  if (base.screen === 'file' && !m) return { ...base, screen: 'files' };
  return { ...base, parity: m?.revisions.at(-1)?.n ?? null };
}
/** The module of a file, if it has one. @param {any} D @param {string | null} file */
const moduleOfFile = (D, file) => (file ? Object.values(D.modules).find((/** @type {any} */ m) => m.file === file) ?? null : null);
/** The module the state is about: the scene's, else the file's open. @param {any} D @param {any} S */
export const moduleOf = (D, S) => (S.scene ? Object.values(D.modules).find((/** @type {any} */ m) => m.scene === S.scene) : moduleOfFile(D, S.file));
/** The beats the module has moved through: its scene's in a replay, none on the live page. @param {any} D @param {any} S */
const historyOf = (D, S) => (S.scene ? beatsOf(D.scenes[S.scene]) : []);
/** @type {Map<string, any>} */
const memo = new Map();
/** The sources the scene has written by beat k. @param {any} D @param {string} scene @param {number} k */
function sourcesAtBeat(D, scene, k) {
  const key = `${scene}#${k}`;
  if (!memo.has(key)) memo.set(key, applySejEdits({}, beatsOf(D.scenes[scene]).slice(0, k).flatMap((/** @type {any} */ b) => b.sej ?? [])));
  return memo.get(key);
}
/** The sources as they stand: the scene's by its current beat, else the kernel's own. @param {any} D @param {any} S */
export const sourcesAt = (D, S) => (S.scene ? sourcesAtBeat(D, S.scene, S.at) : moduleOf(D, S)?.pinned ?? {});
/** The last beat at or before this one that wrote SEJ, and its index. @param {any} D @param {any} S */
function lastEdit(D, S) {
  const beats = historyOf(D, S);
  for (let i = S.at - 1; i >= 0; i--) if (beats[i].sej?.length) return { beat: beats[i], i };
  return null;
}
/** The revision of the SEJ parity runs at now: the last one written by now in a scene, else the last one kept. @param {any} D @param {any} S */
function revisionNow(D, S) {
  const m = moduleOf(D, S);
  if (!m) return null;
  if (!S.scene) return m.revisions.at(-1) ?? null;
  const done = new Set(historyOf(D, S).slice(0, S.at).map((/** @type {any} */ b) => b.id));
  return [...m.revisions].reverse().find((/** @type {any} */ r) => done.has(r.beat)) ?? null;
}
/** The parity kept for a revision. @param {any} D @param {any} S @param {number} n */
const parityOf = (D, S, n) => moduleOf(D, S)?.parity?.revisions.find((/** @type {any} */ r) => r.n === n) ?? null;
/** Parity holds on the SEJ as it stands. @param {any} D @param {any} S */
const holdsNow = (D, S) => { const r = revisionNow(D, S); return !!(r && S.parity === r.n && parityOf(D, S, r.n)?.holds); };
/** Whether a module's file is replaced: approved in its scene, else pinned in the kernel's manifest. @param {any} D @param {any} S @param {any} m */
const replacedOf = (D, S, m) => (S.scene ? m === moduleOf(D, S) && S.approved : !!D.manifest?.sources?.some((/** @type {any} */ s) => s.replaced?.file === m.copy));
/** Whether a module's SEJ holds: the scene's as it stands, else its last revision as parity kept it. @param {any} D @param {any} S @param {any} m */
const heldOf = (D, S, m) => (S.scene ? m === moduleOf(D, S) && holdsNow(D, S) : !!m.parity?.revisions.at(-1)?.holds);
/** The state of a file. @param {any} D @param {any} S @param {string} id */
function stateOf(D, S, id) {
  const m = moduleOfFile(D, id);
  if (m) return replacedOf(D, S, m) ? 'replaced' : heldOf(D, S, m) ? 'sej' : 'code';
  if (Object.values(D.modules).some((/** @type {any} */ x) => replacedOf(D, S, x) && x.imports.includes(id))) return 'staying';
  return 'code';
}

/** @param {any} D @param {any} s0 @param {string} t */
export function apply(D, s0, t) {
  const s = { ...s0 };
  const [k, ...rest] = t.split(':'), id = rest.join(':');
  if (t === 'agent') s.dock = !s.dock;
  else if (t === 'ask:go') s.asked = true;
  else if (t === 'view:files') { s.screen = 'files'; s.sel = null; }
  else if (t === 'view:kernel') { s.screen = 'kernel'; s.sel = null; }
  else if (k === 'folder') { s.screen = 'files'; s.folder = id; }
  else if (k === 'file') {
    // A file opened on the live page shows the parity its last revision kept.
    if (!s.scene && s.file !== id) Object.assign(s, { member: null, source: null, mech: null, diff: false, lives: [], fixture: null, parity: moduleOfFile(D, id)?.revisions.at(-1)?.n ?? null });
    s.screen = 'file'; s.file = id; s.sel = null;
  }
  else if (k === 'member') s.member = id;
  else if (k === 'source') { s.source = id; s.sel = null; }
  else if (k === 'part') s.sel = id;
  else if (t === 'close') s.sel = null;
  else if (t === 'parity:run') { s.parity = revisionNow(D, s)?.n ?? null; s.diff = false; s.lives = []; }
  else if (t === 'parity:diff') s.diff = true;
  else if (k === 'fixture') s.fixture = id;
  else if (k === 'mech') s.mech = id;
  else if (k === 'live') s.lives = [...s.lives, id];
  else if (t === 'approve:replace') s.approved = true;
  return s;
}
/** Words typed into a field. @param {any} s @param {string} t @param {string} text */
export const typeIn = (s, t, text) => ({ ...s, form: { ...s.form, [t.replace(/^input:/, '')]: text } });
/** A beat begins: what it writes lands, and the SEJ pane turns to the source it wrote. @param {any} D @param {any} S @param {number} k */
export function begin(D, S, k) {
  const b = beatsOf(D.scenes[S.scene])[k];
  const wrote = b?.sej?.at(-1)?.source;
  return { ...S, at: k + 1, ...(wrote ? { source: wrote } : {}) };
}
/** The state after the scene's first k beats, each beat's actions applied as it played them. @param {any} D @param {string} id @param {number} k */
export function seek(D, id, k) {
  let s = initial(D, { scene: id });
  const beats = beatsOf(D.scenes[id]);
  for (let i = 0; i < Math.min(k, beats.length); i++) {
    s = begin(D, s, i);
    for (const a of beats[i].do) {
      if (a.type) s = typeIn(s, a.type, a.text);
      else if (a.click) s = apply(D, s, a.click);
    }
  }
  return s;
}
/** The address the state stands at: its screen, and the folder or the file open. @param {any} S */
export function addressOf(S) {
  const q = new URLSearchParams({ frontend: S.screen });
  if (S.screen === 'files' && S.folder) q.set('folder', S.folder);
  if (S.screen === 'file' && S.file) q.set('file', S.file);
  return `/circuit/agent?${q}`;
}

/** Every target the screen draws now, as the scenes name them. @param {any} D @param {any} S */
export function targets(D, S) {
  const out = new Set(['agent', 'view:files', 'view:kernel']);
  const m = moduleOf(D, S);
  if (S.screen === 'files') {
    for (const f of D.inventory.folders) out.add(`folder:${f.id}`);
    const shown = D.inventory.files.filter((/** @type {any} */ f) => f.folder === folderOf(D, S).id).map((/** @type {any} */ f) => f.id);
    for (const x of Object.values(D.modules)) if (shown.includes(/** @type {any} */ (x).file)) out.add(`file:${/** @type {any} */ (x).file}`);
  }
  if (S.screen === 'file' && m) {
    for (const x of m.members) out.add(`member:${x.name}`);
    if (D.mechanics && m.reading) for (const g of mechTiles(D, m)) out.add(`mech:${g.id}`);
    const src = sourcesAt(D, S);
    for (const id of Object.keys(src)) out.add(`source:${id}`);
    const cur = currentSource(D, S);
    if (cur) for (const p of circuitOf(D, cur).lay.parts) out.add(`part:${p.t}`);
    if (S.sel) out.add('close');
    const r = revisionNow(D, S);
    if (r && S.parity !== r.n) out.add('parity:run');
    if (S.parity && !parityOf(D, S, S.parity)?.holds && !S.diff) out.add('parity:diff');
    if (holdsNow(D, S)) for (const c of m.live.controls) out.add(`live:${c.id}`);
    if (holdsNow(D, S)) for (const f of m.fixtures) out.add(`fixture:${f.source}#${f.expect.outcome}`);
  }
  if (S.screen === 'kernel') for (const h of D.kernel.hosts) out.add(`host:${h.id}`);
  if (S.dock) {
    if (!S.asked && S.scene) { out.add('input:ask'); out.add('ask:go'); }
    for (const n of needsShown(D, S)) out.add(`need:${n.id}`);
    if (S.asked && holdsNow(D, S) && !S.approved) out.add('approve:replace');
  }
  return out;
}
/** The place a target is on, pressed first when the target isn't shown yet: the dock opened, the file opened, Files or Kernel. @param {any} D @param {any} S @param {string} t */
export function viaOf(D, S, t) {
  const k = t.split(':')[0];
  if (!S.dock && /^(input:ask|ask:go|need|approve)(:|$)/.test(t)) return 'agent';
  if (/^(member|source|part|parity|live|mech)$/.test(k) && S.screen !== 'file') return `file:${moduleOf(D, S).file}`;
  if ((k === 'folder' || k === 'file') && S.screen !== 'files') return 'view:files';
  if (k === 'host' && S.screen !== 'kernel') return 'view:kernel';
  return null;
}
/** The needs a scene has reached by now. @param {any} D @param {any} S */
const needsShown = (D, S) => {
  const done = new Set(historyOf(D, S).slice(0, S.at).map((/** @type {any} */ b) => `${S.scene}#${b.id}`));
  return D.needs.filter((/** @type {any} */ n) => n.beats.some((/** @type {string} */ b) => done.has(b)));
};
/** The folder open, else the first. @param {any} D @param {any} S */
const folderOf = (D, S) => D.inventory.folders.find((/** @type {any} */ f) => f.id === S.folder) ?? D.inventory.folders[0];

// ------------------------------------------------------------------ fixtures, through the kernel

/** A fixture's given, each member an example composes by reference composed again from the module's examples. @param {any} m @param {any} f */
export function givenOf(m, f) {
  return Object.fromEntries(Object.entries(f.given).map(([k, v]) => {
    const x = /** @type {any} */ (v);
    if (!x || typeof x !== 'object' || x.$example === undefined) return [k, v];
    const ex = m.examples[x.$example];
    return [k, x.at === 'timeline' ? ex.timeline : ex.data?.[x.at] ?? null];
  }));
}
/** The sources as a fixture runs them: each with its host providers' contracts, the kernel's. @param {any} D @param {Record<string, any>} sources */
export const runnable = (D, sources) => Object.fromEntries(Object.entries(sources).map(([id, src]) => [id, { ...src, providers: [...new Set((src.steps ?? []).filter((/** @type {any} */ x) => x.provider).map((/** @type {any} */ x) => x.provider))].map((p) => ({ id: p, ...D.kernel.contracts[p] })) }]));
/** @type {Map<string, any[]>} */
const fxMemo = new Map();
/** Every fixture of the module run on the sources as they stand, with every host's answer mocked, resolved by the frontend kernel. @param {any} D @param {any} S */
export function fixtureRuns(D, S) {
  const m = moduleOf(D, S), key = `${m.id}#${S.scene ?? 'kept'}#${S.at}`;
  if (!fxMemo.has(key)) {
    const world = runnable(D, sourcesAt(D, S));
    fxMemo.set(key, m.fixtures.map((/** @type {any} */ f) => ({ key: `${f.source}#${f.expect.outcome}`, f, run: world[f.source] ? fixtureRunOf(world[f.source], { label: f.label, given: givenOf(m, f), answers: f.answers, expect: f.expect }, { world, kernels: D.X.kernels, kernel: D.kernel.kernel.id }) : null })));
  }
  return /** @type {any[]} */ (fxMemo.get(key));
}

// ------------------------------------------------------------------ the circuit, from the SEJ

/** The source the SEJ pane shows: the one picked, else the one written last, else the first. @param {any} D @param {any} S */
function currentSource(D, S) {
  const src = sourcesAt(D, S);
  return src[S.source] ?? Object.values(src)[0] ?? null;
}
/** @type {Map<string, any>} */
const drawn = new Map();
/** A source's circuit as the shared engine draws it, its host providers named and run by the frontend kernel. @param {any} D @param {any} src */
export function circuitOf(D, src) {
  const key = JSON.stringify(src);
  if (drawn.has(key)) return drawn.get(key);
  const doc = circuitDocOfSej(src, { derives: D.X.D.sej.derives, namespace: 'sidefx:frontend' });
  const hosts = Object.fromEntries(D.kernel.hosts.map((/** @type {any} */ h) => [h.id, h]));
  doc.providers = doc.providers.map((/** @type {any} */ p) => (hosts[p.id] ? { ...p, name: hosts[p.id].word, role: 'platform', declared: true } : p));
  const lay = D.E.layoutCircuit(doc, [], D.E.D.look.layout, { edit: false, kernels: D.X.kernels, kernel: D.kernel.kernel.id });
  const out = { doc, lay };
  drawn.set(key, out);
  return out;
}
/** @param {any} D @param {any} S @param {any} src */
function circuitHtml(D, S, src) {
  const { doc, lay } = circuitOf(D, src);
  const sel = S.sel && lay.parts.some((/** @type {any} */ x) => x.t === S.sel) ? S.sel : null;
  const related = sel ? new Set([sel, ...lay.wires.filter((/** @type {any} */ w) => w.from === sel || w.to === sel).flatMap((/** @type {any} */ w) => [w.from, w.to])]) : new Set();
  // Every part is a target that reveals its SEJ: its data-t is the part's, under part:. The engine's own commands are not this view's.
  const svg = String(D.E.drawCircuit(lay, { D: D.E.D, c: doc, cap: src.id, sel, related, lights: new Map(), lit: false }))
    .replace(/ data-cmd="[^"]*"/g, '').replace(/data-t="([^"]+)"/g, (_, t) => `data-t="part:${t}"`);
  return `<div class="fk-svg wb-surface" role="figure" aria-label="${esc(src.id)}">${svg}</div>`;
}
/** What a clicked part holds: its expression, the host it calls with its contract and the kernel over it, or the kernel itself. @param {any} D @param {any} S @param {any} src */
function revealHtml(D, S, src) {
  if (!S.sel) return '';
  const W = D.surface.file, { doc } = circuitOf(D, src), [kind, ...rest] = S.sel.split(':'), id = rest.join(':');
  const json = (/** @type {any} */ v) => `<pre class="sej-out">${paint(D, null, JSON.stringify(v, null, 2))}</pre>`;
  let body = '';
  const host = D.kernel.hosts.find((/** @type {any} */ h) => h.id === id);
  if (kind === 'provider' && host) {
    const steps = (src.steps ?? []).filter((/** @type {any} */ s) => s.provider === id);
    body = `<p class="ed-note">${icon(host.glyph)}<span><b>${esc(host.word)}</b> ${esc(host.says)}</span></p>`
      + steps.map((/** @type {any} */ s) => `<h4>${icon('braces')}<span>${esc(s.name)}</span></h4>${s.when ? `<p class="fk-q">when</p>${json(s.when)}` : ''}${json(s.expression)}`).join('')
      + `<h4>${icon('contract')}<span>${esc(D.surface.kernel.request)}</span></h4>${json(host.request)}<h4>${icon('contract')}<span>${esc(D.surface.kernel.answer)}</span></h4>${json(host.answer)}`
      + kernelNote(D, id);
  } else if (kind === 'kernel') {
    body = `<p class="ed-note">${icon(D.kernel.kernel.glyph)}<span><b>${esc(D.kernel.kernel.word)}</b> ${esc(D.kernel.kernel.runtime)}</span></p>${json({ kernel: D.kernel.kernel, profiles: Object.fromEntries((src.steps ?? []).filter((/** @type {any} */ s) => s.provider).map((/** @type {any} */ s) => [s.provider, D.kernel.profiles[s.provider]])) })}`;
  } else {
    const r = revealOfDoc(doc, S.sel);
    const step = (src.steps ?? []).find((/** @type {any} */ s) => s.name === id);
    const outcome = (src.outcomes ?? []).find((/** @type {any} */ o) => o.id === id);
    body = r?.expression ? json(r.expression) : step ? json(step.expression ?? { runs: step.runs }) : outcome ? json(outcome.when) : json(src.given ?? []);
  }
  const spec = kind === 'kernel' ? null : specOfPart(src.feature ?? null, S.sel);
  const linked = linkedRevealHtmlOf(spec, `<div class="fk-sejof">${body}</div>`, { D: D.X.D, W: D.X.words.feature, paint: (/** @type {string} */ l, /** @type {string} */ t) => paint(D, l, t), icon });
  return `<aside class="fk-reveal">${lens('blue', 'inspect', W.reveal, `${src.id} · ${S.sel}`, `<span class="opts">${btn('close', `${icon('x')}<span>${esc(W.close)}</span>`, 'act')}</span>${linked}`)}</aside>`;
}
/** The kernel that resolves a host provider, by its profile. @param {any} D @param {string} id */
const kernelNote = (D, id) => { const p = D.kernel.profiles[id]; return p ? `<p class="rp-proof">${icon('braces')}<span>${esc(fill(D.surface.dock.kernelSays, { kernel: D.kernel.kernel.word }))} · ${esc(p.profile)} · ${esc(p.entry)} · ${esc(p.digest.slice(0, 19))}…</span></p>` : ''; };

// ------------------------------------------------------------------ mechanics, detected by rule

/** A mechanic or an effect as the screens draw it: its word, glyph and what it becomes, the effect's from the kernel's shapes. @param {any} D @param {string} id */
export function mechOf(D, id) {
  const g = D.mechanics.mechanics.find((/** @type {any} */ x) => x.id === id);
  if (g) return { id, family: 'mechanic', word: g.word, glyph: g.glyph, says: g.says, becomes: g.becomes, rules: g.rules };
  const e = D.mechanics.effects.find((/** @type {any} */ x) => x.id === id), sh = D.kernel.shapes.find((/** @type {any} */ x) => x.effect === id);
  return e ? { id, family: 'effect', word: id, glyph: sh?.glyph ?? 'info', says: sh?.becomes ?? '', becomes: sh?.becomes ?? '', rules: e.rules } : null;
}
/** Every mechanic, found here or not, then each effect found here. @param {any} D @param {any} m */
const mechTiles = (D, m) => [...D.mechanics.mechanics.map((/** @type {any} */ g) => g.id), ...D.mechanics.effects.map((/** @type {any} */ e) => e.id).filter((/** @type {string} */ id) => m.reading.found.some((/** @type {any} */ f) => f.of === id))].map((id) => mechOf(D, id));
/** Marks for what a reading found, as guides: each mechanic and effect, its count in the popup. @param {any} D @param {Record<string, number>} counts */
const markGuides = (D, counts) => [...D.mechanics.mechanics.map((/** @type {any} */ g) => g.id), ...D.mechanics.effects.map((/** @type {any} */ e) => e.id)].filter((id) => counts[id]).map((id) => { const g = mechOf(D, id); return guide(g.glyph, g.word, `${fill(D.surface.mechanics.foundN, { n: counts[id] })} · ${g.says}`, 'icon-only'); }).join('');
/** What the rules found in a file, by mechanic and effect. @param {any[]} found */
function countsOf(found) { return found.reduce((/** @type {Record<string, number>} */ a, /** @type {any} */ x) => ({ ...a, [x.of]: (a[x.of] ?? 0) + 1 }), {}); }
/** Who wrote a module's forms, over every edit made by now. @param {any} D @param {any} S */
function tallyOf(D, S) {
  const m = moduleOf(D, S), t = { rule: 0, read: 0, model: 0 };
  for (const b of historyOf(D, S).slice(0, S.at)) for (const e of m.authored[b.id] ?? []) for (const f of e.forms) t[/** @type {'rule' | 'read' | 'model'} */ (f.by)]++;
  return t;
}
/** The lens over the file: the parser's count, a tile for each mechanic and effect, and the one picked with its rules and every place it was found. @param {any} D @param {any} S @param {any} m */
function mechanicsHtml(D, S, m) {
  const W = D.surface.mechanics, M = D.mechanics, R = m.reading;
  // Not read yet: what the reading by rule finds is drawn once read-code-into-circuit has answered for the file and the rules are read.
  if (!M || !R) return `<section class="fk-mechanics">${lens('violet', 'inspect', W.head, W.about, note(D.surface.files.unread))}</section>`;
  const counts = countsOf(R.found);
  const tiles = mechTiles(D, m).map((g) => {
    const n = counts[g.id] ?? 0, rules = [...new Set(R.found.filter((/** @type {any} */ f) => f.of === g.id).map((/** @type {any} */ f) => f.rule))];
    return `<button type="button" class="tile fk-mech${S.mech === g.id ? ' on' : ''} tone-${n ? (g.family === 'effect' ? 'green' : 'blue') : 'plain'}" data-t="mech:${esc(g.id)}">${icon(g.glyph)}<span class="tile-l">${esc(g.word)}</span><span class="tile-v">${n}</span><span class="tile-s">${esc(rules.join(' · ') || W.none)}</span><span class="pop" role="tooltip"><b>${esc(g.word)}</b><span>${esc(g.says)}\n${esc(W.becomes)}: ${esc(g.becomes)}</span></span></button>`;
  }).join('');
  let detail = note(W.pick);
  const g = S.mech ? mechOf(D, S.mech) : null;
  if (g) {
    const here = R.found.filter((/** @type {any} */ f) => f.of === g.id);
    const rules = g.rules.map((/** @type {any} */ r) => { const n = here.filter((/** @type {any} */ f) => f.rule === r.id).length; return `<div class="fk-rule${n ? ' is-found' : ''}"><h5>${icon('braces')}<b>${esc(r.id)}</b><small>${esc(n ? fill(W.foundN, { n }) : W.none)}</small></h5><pre class="sej-out">${paint(D, null, JSON.stringify(r, null, 2))}</pre></div>`; }).join('');
    // Where each detection was written: the forms the edits made by now trace to this rule at this line.
    const made = historyOf(D, S).slice(0, S.at).flatMap((/** @type {any} */ b) => m.authored[b.id] ?? []);
    const dets = here.map((/** @type {any} */ d) => {
      const r = g.rules.find((/** @type {any} */ x) => x.id === d.rule), into = [...new Set(made.flatMap((/** @type {any} */ e) => e.forms.filter((/** @type {any} */ f) => f.by === 'rule' && f.of === d.of && f.rule === d.rule && f.line === d.line).map(() => `${e.source} › ${e.names[0] ?? ''}`)))];
      const forms = [...(r?.sej?.op ?? []), ...(r?.sej?.provider ?? []).map((/** @type {string} */ x) => `provider ${x}`), ...(r?.sej?.field ?? []).map((/** @type {string} */ x) => `field ${x}`), ...(r?.sej?.when ? ['when'] : []), ...(r?.sej?.failure ? ['failure'] : []), ...(r?.sej?.commit ? ['commit'] : []), ...(r?.sej?.out ? ['out port'] : [])];
      return `<li class="rp-item fk-det"><div class="tb-row">${icon(g.glyph)}<b>${esc(d.rule)}</b><small>${esc(fill(W.at, { line: d.line, col: d.col + 1 }))}${d.in ? ` · ${esc(d.in)}` : ''}</small></div><pre class="sej-out fk-excerpt">${paint(D, languageOf(D.languages, m.file), d.text)}</pre><small class="fk-became">${icon('arrow-right')}<span>${esc(forms.join(', '))}</span>${into.length ? `<span class="fk-into">${icon('braces')}${esc(into.join(' · '))}</span>` : ''}</small></li>`;
    }).join('');
    detail = `<div class="fk-two fk-mechdetail"><div><h4>${icon('braces')}<span>${esc(W.rules)}</span><small>${esc(g.becomes)}</small></h4>${rules}</div><div><h4>${icon('inspect')}<span>${esc(W.found)}</span><small>${esc(fill(W.foundN, { n: here.length }))}</small></h4>${here.length ? `<ol class="rp-list fk-dets">${dets}</ol>` : note(W.none)}</div></div>`;
  }
  const line = fill(W.parsed, { parser: M.parser.word, version: M.parser.version, nodes: R.nodes, found: R.found.length, plain: R.plain, model: R.model.length });
  return `<section class="fk-mechanics">${lens('violet', 'inspect', W.head, W.about, `<p class="rp-proof">${icon('digest')}<span>${esc(line)}</span>${guide('info', M.parser.word, M.parser.says, 'icon-only')}</p><div class="tiles fk-mechs">${tiles}</div>${detail}`)}</section>`;
}
/** A file's code in colour, each line its own row, the lines a picked mechanic was found on lit. @param {any} D @param {string | null} lang @param {string} text @param {number} from @param {Map<number, string>} lit */
function paintLines(D, lang, text, from, lit) {
  const html = paint(D, lang, text), open = html.slice(0, html.indexOf('>') + 1), body = html.slice(open.length, html.lastIndexOf('</code>'));
  return `${open}${body.split('\n').map((l, i) => { const t = lit.get(from + i); return `<span class="fk-l${t ? ' is-lit' : ''}"${t ? ` title="${esc(t)}"` : ''}>${l || ' '}</span>`; }).join('')}</code>`;
}
/** Who wrote an edit's forms, as guides: each rule that wrote some, the plain reads, and the model's names and forms. @param {any} D @param {any} a */
function byHtml(D, a) {
  const W = D.surface.mechanics, rules = new Map();
  for (const f of a.forms.filter((/** @type {any} */ x) => x.by === 'rule')) { const k = `${f.of}/${f.rule}`; rules.set(k, [...(rules.get(k) ?? []), f]); }
  const chips = [...rules.values()].map((fs) => { const g = D.mechanics ? mechOf(D, fs[0].of) : null; return guide(g?.glyph ?? 'info', `${g?.word ?? fs[0].of} · ${fs[0].rule}`, fill(W.byRule, { line: fs[0].line, forms: fs.map((/** @type {any} */ f) => f.form).join(', ') }), 'icon-only'); });
  const read = a.forms.filter((/** @type {any} */ x) => x.by === 'read'), model = a.forms.filter((/** @type {any} */ x) => x.by === 'model');
  if (read.length) chips.push(guide('eye', W.read, read.map((/** @type {any} */ f) => f.form).join(', '), 'icon-only'));
  const modelSays = [...a.names, ...model.map((/** @type {any} */ f) => f.form), ...(a.spec ? [W.spec] : [])];
  if (modelSays.length) chips.push(guide('sparkle', W.model, modelSays.join(', '), `icon-only${model.length ? ' tone-violet' : ''}`));
  return `<span class="fk-marks fk-by">${chips.join('')}</span>`;
}

// ------------------------------------------------------------------ the view bar

/** The view's bar: Files, Kernel and the file open, under the view's own place in the coding agent's. @param {any} D @param {any} S */
function viewbar(D, S) {
  const H = D.surface.shell.here, m = S.screen === 'file' ? moduleOf(D, S) : null;
  const views = D.surface.shell.views.map((/** @type {any} */ v) => btn(`view:${v.id}`, `${icon(v.glyph)}<span>${esc(v.label)}</span>`, `seg-b${S.screen === v.id ? ' on' : ''}`, v.about)).join('');
  const file = m ? `<span class="seg-b on">${icon('file')}<span>${esc(m.file.split('/').at(-1))}</span></span>` : '';
  return `<div class="viewbar"><div class="seg" role="tablist" aria-label="${esc(H.label)}"><span class="seg-b on" title="${esc(H.about)}">${icon(H.glyph)}<span>${esc(H.label)}</span></span></div><div class="seg">${views}${file}</div><p class="hint">${esc(H.about)}</p></div>`;
}

// ------------------------------------------------------------------ Files

/** @param {any} D @param {any} S */
function files(D, S) {
  const W = D.surface.files, I = D.inventory;
  const states = I.files.map((/** @type {any} */ f) => stateOf(D, S, f.id));
  const done = I.files.filter((/** @type {any} */ f, /** @type {number} */ i) => states[i] === 'replaced' || states[i] === 'sej');
  const replacedBytes = I.files.filter((/** @type {any} */ f, /** @type {number} */ i) => states[i] === 'replaced').reduce((/** @type {number} */ a, /** @type {any} */ f) => a + f.bytes, 0);
  const tiles = I.folders.map((/** @type {any} */ f) => {
    const n = I.files.filter((/** @type {any} */ x, /** @type {number} */ i) => x.folder === f.id && states[i] !== 'code').length;
    return `<button type="button" class="tile fk-folder${S.folder === f.id ? ' on' : ''} tone-${n ? 'ok' : 'plain'}" data-t="folder:${esc(f.id)}">${icon(f.glyph)}<span class="tile-l">${esc(f.word)}</span><span class="tile-v">${esc(f.total.files)}</span><span class="tile-s">${esc(fill(W.folder, { files: f.total.files, bytes: size(D, f.total.bytes) }))}${n ? ` · ${n} ✓` : ''}</span></button>`;
  }).join('');
  const folder = folderOf(D, S);
  const modFiles = new Set(Object.values(D.modules).map((/** @type {any} */ m) => m.file));
  const rows = I.files.filter((/** @type {any} */ f) => f.folder === folder.id).map((/** @type {any} */ f) => {
    const st = W.states[stateOf(D, S, f.id)], read = D.read[f.id];
    const name = modFiles.has(f.id) ? btn(`file:${f.id}`, `${icon('file')}<span>${esc(f.name)}</span>`, 'fk-link') : `<span class="fk-name">${icon('file')}<span>${esc(f.name)}</span></span>`;
    const marks = read && D.mechanics ? markGuides(D, read.found) : `<span class="fk-quiet" title="${esc(W.unreadAbout)}">${esc(W.unread)}</span>`;
    return `<tr data-file="${esc(f.id)}"><td>${name}</td><td class="num">${esc(size(D, f.bytes))}</td><td class="fk-quiet">${esc(f.listed)}</td><td><span class="fk-marks">${marks}</span></td><td><span class="fk-st tone-${st.tone}" title="${esc(st.about)}">${icon(st.glyph)}<span>${esc(st.label)}</span></span></td></tr>`;
  }).join('');
  const lit = moduleOf(D, S)?.scene ?? null;
  const plan = D.uses.map((/** @type {any} */ u, /** @type {number} */ i) => `<li class="tile fk-use tone-${u.scene && u.scene === lit ? 'ok' : u.scene ? 'blue' : 'plain'}" tabindex="0">${icon(u.glyph)}<span class="tile-l">${i + 1}. ${esc(u.title)}</span><span class="tile-v">${esc(u.files.length)}</span><span class="tile-s">${esc(u.hosts.join(' · ') || '—')}</span><span class="pop" role="tooltip"><b>${esc(u.title)}</b><span>${esc(u.teaches)}</span></span></li>`).join('');
  return `<div class="fk-page">`
    + lens('blue', 'folders', W.head, fill(W.line, { files: I.total.files, bytes: size(D, I.total.bytes), listed: I.given }), `<p class="rp-proof">${icon('check-circle')}<span>${esc(fill(W.progress, { done: done.length, files: I.total.files, bytes: size(D, replacedBytes) }))}</span></p><div class="tiles fk-folders">${tiles}</div>`)
    + lens('plain', folder.glyph, folder.word, `${folder.path || I.root} · ${fill(W.folder, { files: folder.total.files, bytes: size(D, folder.total.bytes) })}`, `<table class="lk-table fk-table"><thead><tr>${W.cols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`)
    + lens('violet', 'route', W.plan, W.planAbout, `<ol class="tiles fk-plan">${plan}</ol>`)
    + `</div>`;
}

// ------------------------------------------------------------------ a file

/** @param {any} D @param {any} S */
function fileScreen(D, S) {
  const W = D.surface.file, m = moduleOf(D, S), src = sourcesAt(D, S), cur = currentSource(D, S);
  const st = D.surface.files.states[stateOf(D, S, m.file)];
  // The code, each member the reading found marked by what it does, the one picked lit; not read yet, its absence.
  let codePane;
  if (m.code != null && m.reading) {
    const lines = m.code.split('\n');
    const segs = [];
    let at = 1;
    for (const x of [...m.members].sort((a, b) => a.line - b.line)) {
      if (x.line > at) segs.push({ from: at, to: x.line - 1, member: null });
      segs.push({ from: x.line, to: x.end, member: x });
      at = x.end + 1;
    }
    if (at <= lines.length) segs.push({ from: at, to: lines.length, member: null });
    const pick = S.mech && D.mechanics ? mechOf(D, S.mech) : null, lit = new Map();
    if (pick) for (const d of m.reading.found.filter((/** @type {any} */ f) => f.of === pick.id)) for (let l = d.line; l <= d.end; l++) lit.set(l, `${pick.word} · ${d.rule}`);
    const code = segs.map((g) => `<div class="fk-seg${g.member && g.member.name === S.member ? ' on' : ''}"${g.member ? ` data-member="${esc(g.member.name)}"` : ''}><span class="fk-ln">${g.from}</span>${paintLines(D, languageOf(D.languages, m.file), lines.slice(g.from - 1, g.to).join('\n'), g.from, lit)}</div>`).join('');
    const members = m.members.map((/** @type {any} */ x) => `<li class="fk-member${x.name === S.member ? ' is-open' : ''}" tabindex="0" data-t="member:${esc(x.name)}"><b>${esc(x.name)}</b><small>${esc(fill(W.member, { from: x.line, to: x.end }))}</small><span class="fk-marks">${D.mechanics ? markGuides(D, countsOf(m.reading.found.filter((/** @type {any} */ f) => f.member === x.name))) : ''}</span></li>`).join('');
    codePane = `<section class="fk-code fk-pane">${paneHead('file', W.code, W.codeAbout, `<small>${esc(size(D, m.bytes))}</small>`)}<ol class="fk-members">${members}</ol><div class="fk-src">${code}</div></section>`;
  } else codePane = `<section class="fk-code fk-pane">${paneHead('file', W.code, W.codeAbout, `<small>${esc(size(D, m.bytes))}</small>`)}${note(D.surface.files.unread)}</section>`;

  // The SEJ, as it stands: the sources, the one shown in colour, and the strip of the last step's change.
  const tabs = Object.keys(src).map((id) => btn(`source:${id}`, `${icon('braces')}<span>${esc(id)}</span>`, `seg-b${cur?.id === id ? ' on' : ''}`)).join('');
  const le = lastEdit(D, S);
  let strip = '';
  if (le) {
    const before = sourcesAtBeat(D, S.scene, le.i), after = sourcesAtBeat(D, S.scene, le.i + 1);
    const ids = [...new Set(le.beat.sej.map((/** @type {any} */ e) => e.source))];
    const withExample = (/** @type {any} */ x) => { const f = x && m.fixtures.find((/** @type {any} */ y) => y.source === x.id); return x && f ? { ...x, examples: [{ label: f.label, given: givenOf(m, f), answers: f.answers, expect: f.expect }] } : x; };
    strip = `<section class="sej-strip fk-strip" aria-label="${esc(W.edited)}">${ids.map((id) => stripHtmlOf(stripOfSources(withExample(before[id] ?? null), withExample(after[id] ?? null), { D: D.X.D }), { D: D.X.D, W: D.X.words.strip, paint: (/** @type {string} */ l, /** @type {string} */ t) => paint(D, l, t), icon })).join('')}</section>`;
  }
  const { examples, feature, ...shown } = cur ?? {};
  const sejPane = `<section class="fk-sej fk-pane">${paneHead('braces', W.sej, W.sejAbout)}${cur ? `<div class="seg fk-tabs">${tabs}</div>${strip}<pre class="sej-out fk-json">${paint(D, null, JSON.stringify(shown, null, 2))}</pre>` : note(W.noSej)}</section>`;
  // The circuit across the top, as Maintenance stands its canvas over the SEJ; a clicked part's SEJ and spec beside it.
  const circuitRow = `<section class="fk-circuitrow${cur && S.sel ? ' has-reveal' : ''}"><div class="fk-circuit fk-pane">${paneHead('route', W.circuit, W.circuitAbout, cur ? `<small>${esc(cur.id)}</small>` : '')}${cur ? circuitHtml(D, S, cur) : note(W.noCircuit)}</div>${cur ? revealHtml(D, S, cur) : ''}</section>`;

  const head = lens(st.tone === 'plain' ? 'blue' : 'green', 'file', m.file, `${size(D, m.bytes)} · ${m.digest.slice(0, 19)}… · ${st.label}`, '');
  return `<div class="fk-page fk-filepage">${head}${mechanicsHtml(D, S, m)}${circuitRow}<div class="fk-panes">${codePane}${sejPane}</div>${lower(D, S)}</div>`;
}

/** Under the panes: parity when it has run, else the file's ports. @param {any} D @param {any} S */
function lower(D, S) {
  const W = D.surface.parity, m = moduleOf(D, S);
  const rev = S.parity ? parityOf(D, S, S.parity) : null;
  if (!rev) {
    const P = D.surface.file;
    const rows = Object.entries(m.app.ports).map(([id, p]) => `<tr><td>${icon(/** @type {any} */ (p).out ? 'arrow-right' : 'signal')} <b>${esc(id)}</b></td><td>${esc(/** @type {any} */ (p).says)}</td><td>${esc(/** @type {any} */ (p).source ?? '')}</td><td>${esc(/** @type {any} */ (p).out ? '' : /** @type {any} */ (p).commit === '' ? 'state' : /** @type {any} */ (p).commit)}</td></tr>`).join('');
    return `<section class="fk-parity">${lens('cyan', 'binding', P.ports, P.portsAbout, `${runBtn(D, S)}<table class="lk-table"><tbody>${rows}</tbody></table>`)}</section>`;
  }
  const r = m.revisions.find((/** @type {any} */ x) => x.n === S.parity);
  const name = (/** @type {any} */ a) => W.actions[a.do ?? a.method ?? a.get] ?? a.method ?? a.get ?? a.do;
  const ex = rev.examples.map((/** @type {any} */ e, /** @type {number} */ i) => {
    const same = e.steps.filter((/** @type {any} */ s) => s.same).length;
    const marks = e.steps.filter((/** @type {any} */ s) => s.action).map((/** @type {any} */ s) => `<i class="fk-step ${s.same ? 'ok' : 'no'}" title="${esc(name(s.action))}">${icon(s.same ? 'check' : 'x')}</i>`).join('');
    return `<li class="rp-item fk-ex ${e.holds ? 'is-done' : ''}" data-ex="${i}"><div class="tb-row">${icon(e.holds ? 'check-circle' : 'difference')}<b>${esc(e.label)}</b><span class="fk-st tone-${e.holds ? 'ok' : 'red'}">${esc(e.holds ? W.holds : W.differs)}</span></div><small>${esc(fill(W.steps, { same, steps: e.steps.length }))}</small><span class="fk-steps">${marks}</span></li>`;
  }).join('');
  let diff = '';
  if (S.diff && !rev.holds) {
    const e = rev.examples.find((/** @type {any} */ x) => !x.holds), s = e.steps.find((/** @type {any} */ x) => !x.same);
    const lang = D.look.parting[m.original.kind ?? 'view'];
    const part = s.drew?.parting ?? s.out?.parting;
    const fault = s.faults?.[0];
    diff = `<div class="fk-diff">${lens('red', 'difference', W.diff, `${e.label} · ${name(s.action)}`,
      (part ? `<div class="fk-two"><div><h4>${icon('file')}<span>${esc(W.file)}</span></h4><pre class="sej-out">${paint(D, lang, part.a)}</pre></div><div><h4>${icon('braces')}<span>${esc(W.kernel)}</span></h4><pre class="sej-out">${paint(D, lang, part.b)}</pre></div></div>` : '')
      + (fault ? `<p class="ed-note">${icon('refused')}<span><b>${esc(W.fault)}</b> ${esc(fault.source ?? '')} · ${esc(fault.caught?.step ?? '')} · ${esc(fault.caught?.errors?.[0]?.message ?? fault.outcome ?? '')}</span></p>` : ''))}</div>`;
  }
  const live = holdsNow(D, S) ? fixturesHtml(D, S) + liveHtml(D, S) : '';
  return `<section class="fk-parity">${lens(rev.holds ? 'green' : 'red', 'comparison', `${W.head} · ${fill(W.revision, { n: S.parity })}`, `${fill(W.after, { beat: r?.beat ?? '' })} · ${fill(W.line, { ran: m.parity.ran.slice(0, 16).replace('T', ' ') })}`,
    `<span class="opts">${runBtn(D, S)}${!rev.holds && !S.diff ? btn('parity:diff', `${icon('difference')}<span>${esc(W.showDiff)}</span>`, 'act') : ''}</span><p class="rp-proof">${icon('digest')}<span>${esc(fill(W.digests, { file: m.parity.copy.digest.slice(7, 19), sources: rev.digest.slice(7, 19) }))}</span></p><ol class="rp-list fk-exs">${ex}</ol>${diff}${live}`)}</section>`;
}
/** Its fixtures, each run through the kernel with every host's answer mocked; the one picked drawn whole. @param {any} D @param {any} S */
function fixturesHtml(D, S) {
  const W = D.surface.parity, runs = fixtureRuns(D, S);
  const rows = runs.map((x) => `<li class="rp-item fk-fx${S.fixture === x.key ? ' is-open' : ''}${x.run?.holds ? ' is-done' : ''}" tabindex="0" data-t="fixture:${esc(x.key)}"><div class="tb-row">${icon('fixture')}<b>${esc(x.f.label)}</b><span class="fk-st tone-${x.run?.holds ? 'ok' : 'red'}">${icon(x.run?.holds ? 'check-circle' : 'refused')}${esc(x.f.expect.outcome)}</span></div><small>${esc(x.f.source)} · ${esc(fill(W.fixtureBy, { kernel: D.kernel.kernel.word }))}</small></li>`).join('');
  const open = runs.find((x) => x.key === S.fixture);
  const all = runs.filter((x) => x.run?.holds).length;
  return `<div class="fk-fixtures"><h4>${icon('fixture')}<span>${esc(W.fixtures)}</span><small>${esc(fill(W.fixturesHold, { holds: all, of: runs.length }))}</small></h4><ol class="rp-list fk-fxs">${rows}</ol>${open?.run ? fixtureHtmlOf(open.run, { D: D.X.D, W: D.X.words.fixture, paint: (/** @type {string} */ l, /** @type {string} */ t) => paint(D, l, t), icon, kernels: D.X.kernels.kernels }) : ''}</div>`;
}
/** Run parity on the SEJ as it stands, offered once there is a revision to run and it hasn't run. @param {any} D @param {any} S */
const runBtn = (D, S) => { const r = revisionNow(D, S); return r && S.parity !== r.n ? btn('parity:run', `${icon('comparison')}<span>${esc(fill(D.surface.parity.runRevision, { n: r.n }))}</span>`, 'act primary') : ''; };
/** The live panes: the file and the kernel side by side, with the module's controls; the page keeps them in place across redraws. @param {any} D @param {any} S */
function liveHtml(D, S) {
  const W = D.surface.parity, m = moduleOf(D, S);
  return `<div class="fk-livebox"><h4>${icon('play')}<span>${esc(W.live)}</span><small>${esc(m.original.kind === 'machine' ? W.liveClock : W.liveAbout)}</small></h4><span class="opts">${m.live.controls.map((/** @type {any} */ c) => btn(`live:${c.id}`, `${icon(c.glyph)}<span>${esc(W.controls[c.id])}</span>`, 'act')).join('')}</span><div class="fk-live fk-live-${esc(m.original.kind ?? 'view')}" data-live="${esc(m.id)}" data-preserve-children></div></div>`;
}

// ------------------------------------------------------------------ Kernel

/** @param {any} D @param {any} S */
function kernelScreen(D, S) {
  const W = D.surface.kernel, K = D.kernel;
  const loop = K.loop.map((/** @type {any} */ x, /** @type {number} */ i) => `<li class="tile tone-blue" tabindex="0">${icon(x.glyph)}<span class="tile-l">${i + 1}</span><span class="tile-v">${esc(x.word)}</span><span class="pop" role="tooltip"><b>${esc(x.word)}</b><span>${esc(x.says)}</span></span></li>`).join('');
  const hosts = K.hosts.map((/** @type {any} */ h) => `<li class="tile tone-green fk-host" tabindex="0" data-t="host:${esc(h.id)}">${icon(h.glyph)}<span class="tile-l">${esc(h.id)}</span><span class="tile-v">${esc(h.word)}</span><span class="tile-s">${esc(h.effect)}</span><span class="pop" role="tooltip"><b>${esc(h.word)}</b><span>${esc(h.says)}${h.api ? `\n${W.api}: ${h.api}` : ''}\n${W.request}: ${Object.keys(h.request.properties ?? {}).join(', ')}\n${W.answer}: ${Object.keys(h.answer.properties ?? {}).join(', ')}</span></span></li>`).join('');
  const shapes = K.shapes.map((/** @type {any} */ s) => `<tr><td>${icon(s.glyph)} <b>${esc(s.effect)}</b></td><td>${esc(s.becomes)}</td></tr>`).join('');
  const ops = K.operators.map((/** @type {any} */ o) => `<tr><td><code>${esc(o.op)}</code></td><td>${esc(o.says)}</td><td>${guide('proposal', o.need, D.needs.find((/** @type {any} */ n) => n.id === o.need)?.what ?? '', 'icon-only')}</td></tr>`).join('');
  // The manifest: every source pinned, by digest, with the file it replaced; in a scene, the module's once its replacement is approved.
  const m = moduleOf(D, S);
  const pinned = S.scene ? (S.approved ? Object.keys(sourcesAt(D, S)).map((id) => ({ id, digest: m.revisions.at(-1).digest, file: m.file })) : [])
    : (D.manifest?.sources ?? []).map((/** @type {any} */ s) => ({ id: s.id, digest: s.digest, file: s.replaced?.file ?? '' }));
  const manifest = pinned.map((/** @type {any} */ s) => `<tr><td>${icon('braces')} ${esc(s.id)}</td><td class="fk-quiet">${esc(String(s.digest).slice(0, 19))}…</td><td>${esc(s.file)}</td></tr>`).join('');
  return `<div class="fk-page">`
    + lens('green', K.kernel.glyph, `${W.head} · ${K.kernel.word}`, W.line, `<p class="rp-proof">${icon('digest')}<span>${esc(K.evaluator.says)} · kernel.js ${esc(K.digests.kernel.slice(7, 19))} · hosts.js ${esc(K.digests.hosts.slice(7, 19))}</span></p><h4>${icon('loop')}<span>${esc(W.loop)}</span></h4><ol class="tiles fk-loop">${loop}</ol>`)
    + lens('green', 'plug', W.hosts, W.hostsAbout, `<ol class="tiles fk-hosts">${hosts}</ol>`)
    + detectHtml(D)
    + lens('violet', 'derive', W.shapes, W.shapesAbout, `<table class="lk-table"><tbody>${shapes}</tbody></table><h4>${icon('braces')}<span>${esc(W.operators)}</span></h4><table class="lk-table"><tbody>${ops}</tbody></table>`)
    + lens('blue', 'ledger', W.manifest, W.manifestAbout, manifest ? `<table class="lk-table"><tbody>${manifest}</tbody></table>` : note('—'))
    + `</div>`;
}

/** How mechanics are detected: the parser, each mechanic with what it becomes and its rules, the kinds read plainly, and what the model does. @param {any} D */
export function detectHtml(D) {
  const W = D.surface.mechanics, M = D.mechanics;
  if (!M) return lens('violet', 'inspect', W.detect, '', note(D.surface.files.unread));
  const rows = M.mechanics.map((/** @type {any} */ g) => `<tr><td>${icon(g.glyph)} <b>${esc(g.word)}</b></td><td>${esc(g.says)}</td><td>${esc(g.becomes)}</td><td><span class="fk-marks">${g.rules.map((/** @type {any} */ r) => guide('braces', r.id, `${r.says}\n${r.node.join(', ')}`)).join('')}</span></td></tr>`).join('');
  const reads = M.reads.map((/** @type {any} */ r) => `<tr><td><code>${esc(r.node.join(', '))}</code></td><td>${esc(r.becomes)}</td></tr>`).join('');
  return lens('violet', 'inspect', W.detect, fill(W.detectLine, { parser: M.parser.word, version: M.parser.version }),
    `<p class="rp-proof">${icon('digest')}<span>${esc(M.parser.says)}</span></p><table class="lk-table fk-mtable"><thead><tr>${W.cols.map((/** @type {string} */ c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`
    + `<h4>${icon('eye')}<span>${esc(W.plain)}</span></h4><table class="lk-table"><tbody>${reads}</tbody></table>`
    + `<h4>${icon('sparkle')}<span>${esc(W.modelDoes)}</span></h4><ol class="rp-list">${M.model.map((/** @type {string} */ x) => `<li class="rp-item tb-row">${icon('sparkle')}<span>${esc(x)}</span></li>`).join('')}</ol>`);
}

// ------------------------------------------------------------------ the dock: the coding agent's conversation about the file

/**
 * The dock's body (the shell's panel agent): the coding agent's conversation about the file open. Before it is asked, what the agent does
 * and the ask; then the ask, the plan's four steps with their counts, each turn of the agent with its edits and their marks, the needs as
 * they are reached and the replacement. On the live page the conversion's rounds are not served yet (the plan's step 5): the ask is drawn
 * as not available yet. @param {any} D @param {any} S @param {{ unavailable?: string }} [o]
 */
export function dockHtml(D, S, o = {}) {
  const W = D.surface.dock, m = moduleOf(D, S);
  const head = `<header class="tb-row">${icon('sparkle')}<div><b>${esc(W.title)}</b><small>${esc(W.ask)}</small></div></header>`;
  if (!S.asked) {
    const off = !S.scene;
    return `<aside class="ag-dock fk-dock" aria-label="${esc(W.title)}">${head}${note(W.about)}<textarea class="fk-ask" data-t="input:ask" data-form="ask" rows="3" placeholder="${esc(W.ask)}"${off ? ' disabled' : ''}>${esc(S.form.ask ?? '')}</textarea><span class="opts">${btn('ask:go', `${icon('arrow-up')}<span>${esc(W.send)}</span>`, 'act primary', off ? o.unavailable ?? '' : '', off)}</span>${off && o.unavailable ? note(o.unavailable) : ''}</aside>`;
  }
  const beats = historyOf(D, S).slice(0, S.at);
  const rev = revisionNow(D, S), held = holdsNow(D, S);
  const t = tallyOf(D, S);
  const step = (/** @type {string} */ id, /** @type {boolean} */ done, /** @type {string} */ g) => `<li class="rp-item tb-row${done ? ' is-done' : ''}">${icon(done ? 'check-circle' : g)}<span>${esc(fill(W.steps[id], { found: m.reading?.found.length ?? 0, model: m.reading?.model.length ?? 0, rule: t.rule, read: t.read, byModel: t.model }))}</span></li>`;
  const plan = `<ol class="rp-list">${step('read', !!m.reading, 'eye')}${step('sej', !!rev, 'braces')}${step('parity', held, 'comparison')}${step('replace', S.approved, 'verified')}</ol>`;
  const turns = beats.filter((/** @type {any} */ b) => b.by === 'agent').map((/** @type {any} */ b) => `<li class="rp-item fk-turn">${icon(b.sej?.length ? 'braces' : 'sparkle')}<div><span>${esc(b.say)}</span>${(b.sej ?? []).map((/** @type {any} */ e, /** @type {number} */ i) => `<small class="fk-edit">${icon('pencil')} ${esc(e.source)}${e.note ? ` · ${esc(e.note)}` : ''}</small>${m.authored[b.id]?.[i] ? byHtml(D, m.authored[b.id][i]) : ''}`).join('')}</div></li>`).join('');
  const needs = needsShown(D, S).map((/** @type {any} */ n) => `<span class="chips fk-g"><span class="chip tone-violet" tabindex="0" data-t="need:${esc(n.id)}">${icon('proposal')}<span class="chip-w">${esc(W.need)}: ${esc(n.title)}</span><span class="pop" role="tooltip"><b>${esc(n.title)}</b><span>${esc(n.what)}</span></span></span></span>`).join('');
  const R = D.surface.replace;
  const replace = held ? `<div class="rp-item fk-replace">${icon('verified')}<div><b>${esc(R.head)}</b><small>${esc(fill(R.says, { sources: m.sources.length }))}</small></div>${S.approved ? `<span class="rp-done">${icon('check')}${esc(R.replaced)}</span>` : `<span class="opts">${btn('approve:replace', `${icon('check')}<span>${esc(R.approve)}</span>`, 'act primary')}</span>`}</div>` : '';
  return `<aside class="ag-dock fk-dock" aria-label="${esc(W.title)}">${head}<div class="rp-item tb-row">${icon('chat')}<div><b>${esc(S.form.ask ?? '')}</b></div></div><h4>${icon('checklist')}<span>${esc(W.plan)}</span></h4>${plan}<ol class="rp-list fk-turns">${turns}</ol>${needs ? `<div class="fk-needs">${needs}</div>` : ''}${replace}</aside>`;
}

/** The view: its bar, and the screen open on its stage. @param {any} D @param {any} S */
export function viewHtml(D, S) {
  const page = S.screen === 'file' && moduleOf(D, S) ? fileScreen(D, S) : S.screen === 'kernel' ? kernelScreen(D, S) : files(D, S);
  return `${viewbar(D, S)}<main class="stage fk-stage">${page}</main>`;
}
