// @ts-check
/**
 * A repository's explorer, as VS Code draws its tree, from its contract (contracts/explorer.draft.schema.json): the one engine every
 * design and sfx-platform draw it with. It names no repository, file, view, mark or glyph: what it shows, how it orders, compacts, filters,
 * marks and lights its rows, what a press and each key does, and what a press shows, are the explorer document's (X), and every reach
 * into the page's data (D) is a selector; a mark or the open file the document says is the state's (of: state) reads the page's state the
 * same way, so what a working copy changed or a build found marks the rows it names. Pure: a page draws the row models it gives with its own parts, and applies the state it gives.
 *
 *   select(D, sel, key)          a selector over the page's data, for a key → a list
 *   explorerOf(D, X)             the tree, each file's area and marks, the folders holding a mark (kept for the page's data)
 *   activeOf(D, X, s)            the open file (the page's editor), the files lit, the folders they open
 *   shownOf(X, s)                whether the panel stands: the page has a listing and the person hasn't hidden it
 *   explorerViewOf(D, X, s, roles)       what the panel draws: the head's tools, the listing's root, the filter, the row models, the counts
 *   targetsOf(D, X, s)           every target the panel draws
 *   pressOf(D, X, s, t)          a press of the panel's target → { state, select, open } (select: the target whose record shows, or
 *                                null; open: the file the page's editor opens), else null
 *   keyOf(X, rows, at, key)      a key on row at → { move: index } | { press: target } | null
 *   chordOf(X, ev)               whether a key event is the chord that shows or hides the panel
 *   recordOf(D, X, t)            what a row's press shows: its title, glyph, pointer, members, content, and the listing's record
 *   explorerFindings(D, X, o)    the explorer held to its contract over the page's data: o: { panels: [ids], roles: glyphs.json }
 */

/** @param {any} v */
const listOf = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
/** @param {any} o @param {string} p */
const at = (o, p) => p.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o);
/** @type {Map<string, RegExp>} */
const patterns = new Map();
/** @param {string} p */
const pattern = (p) => { let r = patterns.get(p); if (!r) { r = new RegExp(p); patterns.set(p, r); } return r; };
/** @param {string} p */
export const explorerBaseOf = (p) => p.slice(p.lastIndexOf('/') + 1);
/** The folders a path stands in, outermost first. @param {string} p */
export const foldersOf = (p) => { const out = []; for (let i = p.indexOf('/'); i >= 0; i = p.indexOf('/', i + 1)) out.push(p.slice(0, i)); return out; };
/** @param {string} s @param {Record<string, any>} v */
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (v[k] == null ? m : String(v[k])));

/**
 * A selector over the page's data, for a key: the key itself; the value at a path; or the items of the lists named that match, have or
 * test the key, each taken whole, as one member or as an object of members. Always a list.
 * @param {any} D @param {any} sel @param {any} [key]
 * @returns {any[]}
 */
export function select(D, sel, key) {
  if (sel.key) return key == null ? [] : [key];
  if (sel.path) return listOf(at(D, sel.path));
  const items = listOf(sel.list).flatMap((/** @type {string} */ p) => listOf(at(D, p)));
  return items
    .filter((x) => (sel.match == null || at(x, sel.match) === key) && (sel.has == null || listOf(at(x, sel.has)).includes(key)) && (sel.test == null || pattern(at(x, sel.test)).test(String(key))))
    .flatMap((x) => (sel.take == null ? [x] : typeof sel.take === 'string' ? listOf(at(x, sel.take)) : [Object.fromEntries(Object.entries(sel.take).map(([k, p]) => [k, at(x, /** @type {string} */ (p))]))]));
}

/** @type {WeakMap<any, WeakMap<any, any>>} */
const memo = new WeakMap();
/**
 * The tree, ordered and compacted as the contract says, each file's area and marks, and the folders holding a marked file.
 * @param {any} D @param {any} X
 */
export function explorerOf(D, X) {
  const byX = memo.get(D) ?? new WeakMap();
  memo.set(D, byX);
  if (byX.has(X)) return byX.get(X);
  const paths = /** @type {string[]} */ (select(D, X.source.paths));
  const root = { name: '', path: '', dirs: new Map(), files: /** @type {string[]} */ ([]) };
  for (const p of paths) {
    const parts = p.split('/');
    let n = root;
    parts.slice(0, -1).forEach((part, i) => { if (!n.dirs.has(part)) n.dirs.set(part, { name: part, path: parts.slice(0, i + 1).join('/'), dirs: new Map(), files: [] }); n = n.dirs.get(part); });
    n.files.push(p);
  }
  const C = X.order.collation, by = new Intl.Collator(C.locale, { sensitivity: C.sensitivity, numeric: C.numeric });
  /** @param {any} n @returns {any} */
  const nodeOf = (n) => {
    const dirs = [...n.dirs.values()].map((d) => {
      let x = d, name = d.name;
      while (X.compact && !x.files.length && x.dirs.size === 1) { x = [...x.dirs.values()][0]; name += `/${x.name}`; }
      return { ...nodeOf(x), name };
    });
    const files = n.files.map((/** @type {string} */ p) => ({ kind: 'file', name: explorerBaseOf(p), path: p }));
    const kids = X.order.folders === 'first'
      ? [...dirs.sort((a, b) => by.compare(a.name, b.name)), ...files.sort((a, b) => by.compare(a.name, b.name))]
      : [...dirs, ...files].sort((a, b) => by.compare(a.name, b.name));
    return { kind: 'folder', name: n.name, path: n.path, kids };
  };
  /** @type {Map<string, { id: string, text: string, tone: string }[]>} */
  const marks = new Map();
  const lettered = new Set();
  for (const m of X.marks) {
    if (m.of === 'state') continue;
    if (m.letter) {
      for (const p of select(D, m.files)) if (!lettered.has(p)) { lettered.add(p); marks.set(p, [...(marks.get(p) ?? []), { id: m.id, text: m.letter, tone: m.tone }]); }
    } else {
      /** @type {Map<string, number>} */ const n = new Map();
      for (const p of select(D, m.count)) n.set(p, (n.get(p) ?? 0) + 1);
      for (const [p, k] of n) marks.set(p, [...(marks.get(p) ?? []), { id: m.id, text: String(k), tone: m.tone }]);
    }
  }
  // A file's marks stand in the contract's order, its letter first.
  for (const [p, ms] of marks) marks.set(p, X.marks.flatMap((/** @type {any} */ m) => ms.filter((x) => x.id === m.id)));
  /** @type {Map<string, any>} */ const areas = new Map();
  const areaOf = (/** @type {string} */ p) => { if (!areas.has(p)) areas.set(p, select(D, X.row.area, p)[0] ?? null); return areas.get(p); };
  const out = { paths, tree: nodeOf(root), marks, under: new Set(X.dot ? [...marks.keys()].flatMap(foldersOf) : []), areaOf };
  byX.set(X, out);
  return out;
}

/** The page's focus as <kind>:<key>. @param {any} s */
const focusOf = (s) => { const f = String(s.focus ?? ''), i = f.indexOf(':'); return i < 0 ? { kind: f, key: '' } : { kind: f.slice(0, i), key: f.slice(i + 1) }; };

/** The open file (the page's editor), the files lit by what is pressed, and the folders they open. @param {any} D @param {any} X @param {any} s */
export function activeOf(D, X, s) {
  const F = focusOf(s);
  /** @type {string[]} */ const lit = [];
  for (const L of X.lights) {
    if (L.on.focus && s.focus && F.kind === L.on.focus) lit.push(...select(D, L.files, F.key));
    if (L.on.state && s[L.on.state] != null) lit.push(...select(D, L.files, s[L.on.state]));
  }
  const E = X.editor.find((/** @type {any} */ e) => e.views.includes(s.view) && (!e.state || select(D, e.state.through, s[e.state.member]).some(Boolean)));
  const editor = E ? select(E.of === 'state' ? s : D, E.file)[0] ?? null : null;
  const shown = [...(editor ? [editor] : []), ...(lit.length <= X.reveal.most ? lit : [])];
  return { editor, lit: new Set(lit), reveal: new Set(shown.flatMap(foldersOf)) };
}
/** Whether a folder is open: opened by the person, or holding what is lit and not closed by the person. @param {any} s @param {any} A @param {string} p */
export const isOpen = (s, A, p) => (s.open ?? []).includes(p) || (A.reveal.has(p) && !(s.shut ?? []).includes(p));
/** Whether the panel stands. @param {any} X @param {any} s */
export const shownOf = (X, s) => !!s[X.panel.when] && !!s[X.panel.shown];

/** @param {any} X @param {any} s */
const queryOf = (X, s) => { const q = String(s.form?.[X.targets.filter] ?? '').trim(); return X.filter.case === 'insensitive' ? q.toLowerCase() : q; };
/** Whether a path holds the filter's text. @param {any} X @param {string} q @param {string} p */
const matches = (X, q, p) => { const v = X.filter.on === 'name' ? explorerBaseOf(p) : p, t = X.filter.case === 'insensitive' ? v.toLowerCase() : v; return X.filter.match === 'prefix' ? t.startsWith(q) : t.includes(q); };

/**
 * What the panel draws: its tools (each while it would change something), the listing's root, the filter, and a model for every row in
 * sight, in order: { kind, target, path, name, depth, glyph, word, marks, dot, states, title }.
 * @param {any} D @param {any} X @param {any} s @param {Record<string, string>} roles the design's data/glyphs.json
 */
export function explorerViewOf(D, X, s, roles) {
  const E = explorerOf(D, X), A = activeOf(D, X, s), T = X.targets, q = queryOf(X, s), S = stateMarks(X, s), under = new Set([...E.under, ...(X.dot ? [...S.keys()].flatMap(foldersOf) : [])]);
  const match = new Set(q ? E.paths.filter((p) => matches(X, q, p)) : []), within = new Set([...match].flatMap(foldersOf));
  /** @type {any[]} */ const rows = [];
  /** @param {any} node @param {number} depth */
  const walk = (node, depth) => {
    for (const k of node.kids) {
      if (k.kind === 'folder') {
        if (q && !within.has(k.path)) continue;
        const open = q ? true : isOpen(s, A, k.path), target = `${T.folder}:${k.path}`;
        rows.push({ kind: 'folder', target, path: k.path, name: k.name, depth, glyph: roles[X.row.folder], twistie: roles[open ? X.row.open : X.row.closed], marks: [], dot: under.has(k.path), states: { selected: s.focus === target, lit: false, editor: false, open }, title: [k.path] });
        if (open) walk(k, depth + 1);
      } else {
        if (q && !match.has(k.path)) continue;
        const target = `${T.file}:${k.path}`, area = E.areaOf(k.path), marks = ordered(X, [...(S.get(k.path) ?? []), ...(E.marks.get(k.path) ?? [])]);
        const title = X.row.title.flatMap((/** @type {string} */ part) => (part === 'path' ? [k.path] : part === 'word' ? listOf(area?.[X.row.word]) : marks.map((m) => m.id)));
        rows.push({ kind: 'file', target, path: k.path, name: k.name, depth, glyph: area?.[X.row.glyph] ?? roles[X.row.folder], twistie: null, word: area?.[X.row.word] ?? '', marks, dot: false, states: { selected: s.focus === target, lit: A.lit.has(k.path), editor: A.editor === k.path, open: false }, title });
      }
    }
  };
  walk(E.tree, 0);
  const anyOpen = (s.open ?? []).length > 0 || [...A.reveal].some((p) => !(s.shut ?? []).includes(p)), closedLit = [...A.reveal].some((p) => (s.shut ?? []).includes(p));
  const tools = X.tools.filter((/** @type {any} */ t) => (t.does === 'reveal' ? closedLit : t.does === 'collapse' ? anyOpen : true)).map((/** @type {any} */ t) => ({ id: t.id, does: t.does, glyph: roles[t.glyph], target: t.does === 'hide' ? T.toggle : `${T.tool}:${t.id}` }));
  const of = select(D, X.source.of)[0] ?? {};
  return { rows, tools, root: { target: `${T.root}:${of.id}`, id: of.id, commit: String(of.commit ?? '').slice(0, X.look.commit), selected: s.focus === `${T.root}:${of.id}` }, filter: { target: `input:${T.filter}`, form: T.filter, value: s.form?.[T.filter] ?? '', query: q }, count: q ? match.size : E.paths.length, all: E.paths.length, of };
}

/** The marks the state gives (of: state), by file: a letter mark for each file its selector gives, a count mark for each it gives more than none of. @param {any} X @param {any} s */
function stateMarks(X, s) {
  /** @type {Map<string, { id: string, text: string, tone: string }[]>} */ const out = new Map();
  const put = (/** @type {string} */ p, /** @type {any} */ m) => out.set(p, [...(out.get(p) ?? []), m]);
  for (const m of X.marks.filter((/** @type {any} */ x) => x.of === 'state')) {
    if (m.letter) { for (const p of new Set(select(s, m.files))) put(p, { id: m.id, text: m.letter, tone: m.tone }); continue; }
    /** @type {Map<string, number>} */ const n = new Map();
    for (const p of select(s, m.count)) n.set(p, (n.get(p) ?? 0) + 1);
    for (const [p, k] of n) put(p, { id: m.id, text: String(k), tone: m.tone });
  }
  return out;
}
/** A file's marks in the document's order, one letter at most (the first that holds). @param {any} X @param {{ id: string, text: string, tone: string }[]} ms */
function ordered(X, ms) {
  const out = X.marks.flatMap((/** @type {any} */ m) => ms.filter((x) => x.id === m.id).slice(0, 1));
  const letter = out.find((x) => X.marks.find((/** @type {any} */ m) => m.id === x.id)?.letter);
  return out.filter((x) => !X.marks.find((/** @type {any} */ m) => m.id === x.id)?.letter || x === letter);
}

/** Every target the panel draws. @param {any} D @param {any} X @param {any} s */
export function targetsOf(D, X, s) {
  const T = X.targets, out = new Set();
  if (!s[X.panel.when]) return out;
  out.add(T.toggle);
  if (!shownOf(X, s)) return out;
  const E = explorerOf(D, X), of = select(D, X.source.of)[0] ?? {};
  out.add(`${T.root}:${of.id}`); out.add(`input:${T.filter}`);
  for (const t of X.tools) out.add(t.does === 'hide' ? T.toggle : `${T.tool}:${t.id}`);
  for (const p of E.paths) { out.add(`${T.file}:${p}`); for (const f of foldersOf(p)) out.add(`${T.folder}:${f}`); }
  return out;
}

/**
 * A press of the panel's target: the panel shown or hidden, a tool, a folder opened or closed, a row selected. → { state, select }, where
 * select is the target whose record the page shows (null lets go; absent, the page's selection stays), or null when it isn't the panel's.
 * @param {any} D @param {any} X @param {any} s @param {string} t
 * @returns {{ state: Record<string, any>, select?: string | null, open?: string } | null}
 */
export function pressOf(D, X, s, t) {
  const T = X.targets, i = t.indexOf(':'), kind = i < 0 ? t : t.slice(0, i), id = i < 0 ? '' : t.slice(i + 1);
  if (t === T.toggle) return { state: { [X.panel.shown]: !s[X.panel.shown] } };
  const A = activeOf(D, X, s), open = s.open ?? [], shut = s.shut ?? [];
  if (kind === T.tool) {
    const tool = X.tools.find((/** @type {any} */ x) => x.id === id);
    if (!tool) return null;
    if (tool.does === 'hide') return { state: { [X.panel.shown]: false } };
    if (tool.does === 'collapse') return { state: { open: [], shut: [...new Set([...shut, ...A.reveal])] } };
    return { state: { shut: shut.filter((/** @type {string} */ p) => !A.reveal.has(p)) } };
  }
  if (kind === T.folder) {
    const was = isOpen(s, A, id), state = X.press.folder.includes('toggle') ? { open: was ? open.filter((/** @type {string} */ p) => p !== id) : [...open, id], shut: was ? [...shut, id] : shut.filter((/** @type {string} */ p) => p !== id) } : {};
    return X.press.folder.includes('select') ? { state, select: t } : { state };
  }
  // A file opens in the page's editor where the document says so (open), and its record shows where it says select.
  if (kind === T.file) return { state: {}, ...(X.press.file.includes('open') ? { open: id } : {}), ...(X.press.file.includes('select') ? { select: s.focus === t ? null : t } : {}) };
  if (t === `${T.root}:${select(D, X.source.of)[0]?.id}`) return { state: {}, select: s.focus === t ? null : t };
  return null;
}

/**
 * A key on the row with the keyboard's focus, as VS Code's tree. → { move: the row to focus } | { press: the target to press } | null.
 * @param {any} X @param {any[]} rows the row models in sight @param {number} i @param {string} key
 */
export function keyOf(X, rows, i, key) {
  const does = X.keys[key], r = rows[i];
  if (!does || !r) return null;
  if (does === 'next') return { move: Math.min(i + 1, rows.length - 1) };
  if (does === 'previous') return { move: Math.max(i - 1, 0) };
  if (does === 'first') return { move: 0 };
  if (does === 'last') return { move: rows.length - 1 };
  if (does === 'activate') return { press: r.target };
  if (does === 'expand') return r.kind !== 'folder' ? null : !r.states.open ? { press: r.target } : rows[i + 1]?.depth > r.depth ? { move: i + 1 } : null;
  // collapse: an open folder closes; any other row moves to the folder it stands in.
  if (r.kind === 'folder' && r.states.open) return { press: r.target };
  for (let j = i - 1; j >= 0; j--) if (rows[j].depth < r.depth) return { move: j };
  return null;
}
/** Whether a key event is the chord that shows or hides the panel. @param {any} X @param {{ key: string, ctrlKey: boolean, metaKey?: boolean, shiftKey: boolean }} ev */
export const chordOf = (X, ev) => ev.key.toLowerCase() === X.toggle.key.toLowerCase() && (ev.ctrlKey || !!ev.metaKey) === X.toggle.ctrl && ev.shiftKey === X.toggle.shift;

/**
 * What a row's press shows: a file's members (each from its selector over the path), its content when kept, and its pointer; a folder's
 * counts under it; with the listing's record (for the process that took it) and its pointer.
 * @param {any} D @param {any} X @param {string} t
 */
export function recordOf(D, X, t) {
  const T = X.targets, i = t.indexOf(':'), kind = t.slice(0, i), key = t.slice(i + 1), E = explorerOf(D, X), of = select(D, X.source.of)[0] ?? {};
  const listing = fill(X.source.folder, of);
  if (kind === T.file) {
    const area = E.areaOf(key);
    /** @type {Record<string, any>} */ const members = {};
    for (const m of X.record.file) { const v = select(D, m.from, key); if (m.one) { if (v.length) members[m.name] = v[0]; } else members[m.name] = v; }
    return { kind: 'file', key, title: explorerBaseOf(key), glyph: area?.[X.row.glyph] ?? null, pointer: fill(X.source.file, { ...of, index: E.paths.indexOf(key) }), members, content: select(D, X.record.content, key), of, listing };
  }
  if (kind === T.folder) {
    const under = E.paths.filter((p) => p.startsWith(`${key}/`));
    /** @type {Record<string, any>} */ const facts = {
      path: key,
      files: under.length,
      folders: new Set(under.map((p) => p.slice(key.length + 1)).filter((r) => r.includes('/')).map((r) => r.split('/')[0])).size,
      byArea: under.reduce((/** @type {Record<string, number>} */ m, p) => { const w = String(E.areaOf(p)?.[X.row.word] ?? ''); m[w] = (m[w] ?? 0) + 1; return m; }, {}),
    };
    return { kind: 'folder', key, title: explorerBaseOf(key), glyph: null, pointer: listing, members: Object.fromEntries(X.record.folder.map((/** @type {string} */ f) => [f, facts[f]])), content: [], of, listing };
  }
  return null;
}

/**
 * The explorer held to its contract over the page's data, with no browser: every path of the listing stands once in the tree; every
 * folder orders and compacts as the contract says; every file has an area; every mark, light and open file names only files of the
 * listing; every file's record and every kept content reads; the panel is one the look declares; and every role is the design's.
 * @param {any} D @param {any} X @param {{ panels: string[], roles: Record<string, string> }} o
 * @returns {string[]}
 */
export function explorerFindings(D, X, o) {
  const found = [], E = explorerOf(D, X), listed = new Set(E.paths);
  const C = X.order.collation, by = new Intl.Collator(C.locale, { sensitivity: C.sensitivity, numeric: C.numeric });
  /** @type {Map<string, number>} */ const seen = new Map();
  /** @param {any} node */
  const walk = (node) => {
    const kinds = node.kids.map((/** @type {any} */ k) => k.kind);
    if (X.order.folders === 'first' && kinds.lastIndexOf('folder') > kinds.indexOf('file') && kinds.includes('file')) found.push(`${node.path || '/'}: a folder stands after a file`);
    for (const kind of ['folder', 'file']) { const names = node.kids.filter((/** @type {any} */ k) => k.kind === kind).map((/** @type {any} */ k) => k.name); for (let i = 1; i < names.length; i++) if (by.compare(names[i - 1], names[i]) > 0) found.push(`${node.path || '/'}: ${names[i - 1]} stands before ${names[i]}`); }
    for (const k of node.kids) {
      if (k.kind === 'file') seen.set(k.path, (seen.get(k.path) ?? 0) + 1);
      else { if (X.compact && k.kids.length === 1 && k.kids[0].kind === 'folder') found.push(`${k.path}: holds one folder and no file, and stands as a row of its own`); walk(k); }
    }
  };
  walk(E.tree);
  for (const p of E.paths) { if (seen.get(p) !== 1) found.push(`${p}: stands ${seen.get(p) ?? 0} times in the tree`); if (!E.areaOf(p)) found.push(`${p}: no area holds it`); }
  if (seen.size !== listed.size) found.push(`the tree holds ${seen.size} files, the listing ${listed.size}`);
  for (const m of X.marks.filter((/** @type {any} */ x) => x.of !== 'state')) for (const p of select(D, m.letter ? m.files : m.count)) if (!listed.has(p)) found.push(`mark ${m.id}: ${p} is no file of the listing`);
  for (const e of X.editor.filter((/** @type {any} */ x) => x.of !== 'state')) for (const p of select(D, e.file)) if (!listed.has(p)) found.push(`the open file on ${e.views.join(', ')}: ${p} is no file of the listing`);
  for (const L of X.lights) if (L.files.key == null && L.files.path) for (const p of select(D, L.files)) if (!listed.has(p)) found.push(`a light on ${JSON.stringify(L.on)}: ${p} is no file of the listing`);
  for (const c of select(D, X.record.content.list ? { list: X.record.content.list } : X.record.content)) { const p = at(c, X.record.content.match ?? 'file'); if (p && !listed.has(p)) found.push(`kept content: ${p} is no file of the listing`); }
  for (const p of E.paths) if (!recordOf(D, X, `${X.targets.file}:${p}`)?.pointer.includes(String(E.paths.indexOf(p)))) found.push(`${p}: its record has no pointer to its place in the listing`);
  if (!o.panels.includes(X.panel.id)) found.push(`the panel ${X.panel.id} is none the look declares`);
  for (const r of [X.row.folder, X.row.open, X.row.closed, ...X.tools.map((/** @type {any} */ t) => t.glyph)]) if (!(r in o.roles)) found.push(`the role ${r} is none of data/glyphs.json`);
  // The filter's field is input:<filter>, so only the press targets must be told apart.
  const kinds = Object.entries(X.targets).filter(([k]) => k !== 'filter').map(([, v]) => v);
  if (new Set(kinds).size !== kinds.length) found.push('two of the panel\'s press targets share a name');
  return found;
}
