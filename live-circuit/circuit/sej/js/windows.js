// @ts-check
/**
 * The windows of an IDE, arranged as the person likes, as Visual Studio Professional arranges its windows: the one layout engine every
 * IDE of the application shares (Project code and SideFX Foundry alike; docs/scenario-driven-architecture.md, "Every IDE holds the same
 * experience contracts"). Circuit maintenance's js/windows.js, taken as sfx-platform's own at the revision the adoption commit names.
 * It reads a page's windows document (its windows.json, contract sej/contracts/windows.schema.json): every
 * window with its kind (a tool window or a document), its least size and the page's own press that shows and hides it where it has one
 * (its toggle: the page answers lay:hide and lay:show of that window with it, and the window then is or isn't among those drawn),
 * each mode's default arrangement, and the Window menu's words and keys. A view hands it the windows it draws; it lays them out from the
 * arrangement the state holds, and the view decides nothing about where a window stands.
 *
 * An arrangement ($defs/arrangement): a tree of splits, each laid across (side by side) or down (one above the next), each part a share
 * of its split and its leaves groups of tabs; the windows floating over it, each by its box in fractions of the workspace; the tool windows
 * folded to an edge (auto hide); the windows hidden; where each window out of the tree last stood; and the one maximized. Every press is a
 * pure function of it, and each mode keeps one of its own:
 *
 *   layStart()                              the layout slice a state starts with: { modes, saved, moving, menu, peek, naming }
 *   settled(L, lay, mode, present, active)  the mode's arrangement (the state's, else the default) with every window drawn placed: one the
 *                                           arrangement doesn't hold yet opens in the mode's home group, a window of many that closed leaves
 *   pressWindows(L, lay, mode, t, o)        the slice after a lay:… press (o: { present, active }), or null for a press it doesn't own
 *   windowsHtml(L, lay, mode, wins, o)      the workspace drawn: splits with their sashes and flips, groups with their tabs and commands, the
 *                                           edges' folded tabs and the one slid out, the floating windows, the dock guides while a window is
 *                                           moved, the one maximized and the Window menu (o: { icon, active, present })
 *   menuButton(L, lay, o)                   the Window menu's button, for the design's bar
 *   rectsOf(L, a, present, w, h)            each window's box at a size; underOf, the windows under their least size there
 *   slidOf(L, a, peek, present)             the arrangement as drawn: the window slid out from its edge stands beside the work, in the room
 *                                           it folded from, the rest giving way
 *   placedOf(L, a0, a1, present)            the windows an arrangement moved, resized or brought back: what a person would have dragged
 *   dragPresses(a) / keyPress(L, lay, mode, key, o)   the presses a drag (a tab onto a guide, a sash to a share, a floating window
 *                                           to a box) and a key make
 *
 * Presses (lay:…): share:<split>:<i>:<j>:<f> (part i takes f of the two), flip:<split>, tab:<window>, grip:<window> (picked up: the dock
 * guides show), guide:<group|root>:<edge> (dropped there: left, right, top, bottom or centre), float:<window>, place:<window>:<x>:<y>:<w>:<h>,
 * dock:<window> (back where it stood), pin:<window> (auto hide, and back), peek:<window>, max:<window>, hide:<window>, show:<window>,
 * group:<window>:<across|down> (a new vertical or horizontal document group), tabbed:<window>, pos:<window> (its Window position menu),
 * menu, naming, save, apply:<layout>, reset, cancel. The owner, 2026-12-23: “I want the ability to resize split views, change the
 * orientation of windows and panels just like I'm used to in Visual Studio Profressional. As an engineer, I don't want to be limited to some
 * fixed view of my project windows.”
 */
import { sha256, canonical } from './declaration.js';

/** @param {any} x */
const esc = (x) => String(x ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
/** @param {string} t @param {Record<string, any>} o */
const fill = (t, o) => String(t).replace(/\{(\w+)\}/g, (_, k) => String(o[k] ?? ''));
/** @template T @param {T} x @returns {T} */
const copy = (x) => JSON.parse(JSON.stringify(x));
/** @param {number} x */
const r3 = (x) => Math.round(x * 1000) / 1000;
const same = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) === JSON.stringify(b);

/** A window's declaration: its own, or that of the windows it is one of. @param {any} L @param {string} id */
export function windowOf(L, id) {
  return L.windows.find((/** @type {any} */ w) => w.id === id) ?? L.windows.find((/** @type {any} */ w) => w.many && w.id === id.split(':')[0]) ?? null;
}
/** The layout slice a state starts with. */
export function layStart() { return { modes: /** @type {Record<string, any>} */ ({}), saved: /** @type {any[]} */ ([]), moving: /** @type {string|null} */ (null), menu: /** @type {string|null} */ (null), peek: /** @type {string|null} */ (null), naming: /** @type {string|null} */ (null) }; }

// ------------------------------------------------------------------ the tree

/** @param {any} n @param {any} [parent] @param {number} [index] @returns {Generator<{ n: any, parent: any, index: number }>} */
function* nodes(n, parent = null, index = -1) { yield { n, parent, index }; if (n.split) for (const [i, p] of n.parts.entries()) yield* nodes(p.node, n, i); }
/** @param {any} a @param {string} id */
const find = (a, id) => { for (const x of nodes(a.root)) if (x.n.id === id) return x; return null; };
/** @param {any} a @param {string} win */
const holding = (a, win) => { for (const x of nodes(a.root)) if (x.n.group?.includes(win)) return x; return null; };
/** Every window the tree holds. @param {any} a @returns {string[]} */
export const docked = (a) => [...nodes(a.root)].flatMap((x) => x.n.group ?? []);
/** Every window the arrangement holds anywhere. @param {any} a */
const held = (a) => new Set([...docked(a), ...a.floating.map((/** @type {any} */ f) => f.window), ...a.auto.map((/** @type {any} */ f) => f.window), ...a.hidden]);
/** Shares of a split summing to one, the last taking what rounding leaves. @param {any} split */
function norm(split) {
  const t = split.parts.reduce((/** @type {number} */ s, /** @type {any} */ p) => s + p.share, 0);
  let left = 1;
  split.parts.forEach((/** @type {any} */ p, /** @type {number} */ i) => { p.share = i === split.parts.length - 1 ? r3(left) : r3(p.share / t); left -= p.share; });
}
/** A split's part taken away: the others share its room, and a split of one part gives way to that part. @param {any} a @param {any} split @param {number} i */
function prune(a, split, i) {
  split.parts.splice(i, 1);
  norm(split);
  if (split.parts.length > 1) return;
  const only = split.parts[0].node, at = find(a, split.id);
  if (!at?.parent) a.root = only; else at.parent.parts[at.index].node = only;
}
/** A window out of wherever it stands, its group remembered; a group it leaves empty closes, but the home group. @param {any} a @param {string} win @param {string} home */
function detach(a, win, home) {
  const at = holding(a, win);
  if (at) {
    const g = at.n;
    g.group = g.group.filter((/** @type {string} */ w) => w !== win);
    if (g.on === win) g.on = g.group[0] ?? null;
    a.was[win] = g.id;
    if (!g.group.length && g.id !== home && at.parent) prune(a, at.parent, at.index);
  }
  a.floating = a.floating.filter((/** @type {any} */ f) => f.window !== win);
  a.auto = a.auto.filter((/** @type {any} */ f) => f.window !== win);
  a.hidden = a.hidden.filter((/** @type {string} */ w) => w !== win);
  if (a.maxed === win) a.maxed = null;
}
/**
 * A window put at an edge of a node, or in the middle of a group as its tab: an edge of a split laid the same way adds a part beside, any
 * other wraps the node in a new split. A tool window takes a strip of the room, a document half. @param {any} L @param {any} a @param {string} win
 * @param {string} target a group or split, or root @param {string} edge
 */
function put(L, a, win, target, edge) {
  const at = target === 'root' ? { n: a.root, parent: null, index: -1 } : find(a, target);
  if (!at) return false;
  if (edge === 'centre') { if (!at.n.group) return false; at.n.group.push(win); at.n.on = win; return true; }
  const dir = edge === 'left' || edge === 'right' ? 'across' : 'down', after = edge === 'right' || edge === 'bottom';
  const g = { id: `n${a.next++}`, group: [win], on: win }, part = windowOf(L, win)?.kind === 'tool' ? 0.28 : 0.5;
  if (!at.parent && at.n.split === dir) {
    for (const p of at.n.parts) p.share *= 1 - part;
    at.n.parts.splice(after ? at.n.parts.length : 0, 0, { share: part, node: g });
    norm(at.n);
  } else if (at.parent && at.parent.split === dir) {
    const p = at.parent.parts[at.index], take = p.share * part;
    p.share -= take;
    at.parent.parts.splice(at.index + (after ? 1 : 0), 0, { share: take, node: g });
    norm(at.parent);
  } else {
    const parts = [{ share: r3(1 - part), node: at.n }, { share: r3(part), node: g }];
    const split = { id: `n${a.next++}`, split: dir, parts: after ? parts : parts.reverse() };
    if (!at.parent) a.root = split; else at.parent.parts[at.index].node = split;
  }
  return true;
}
/** A window back where it last stood: the group it left, else the home group for a document and the right edge for a tool window. @param {any} L @param {any} a @param {string} win @param {string} home */
function restore(L, a, win, home) {
  const was = a.was[win], g = was ? find(a, was) : null;
  delete a.was[win];
  if (g?.n.group) return put(L, a, win, was, 'centre');
  if (windowOf(L, win)?.kind === 'document' && find(a, home)) return put(L, a, win, home, 'centre');
  return put(L, a, win, 'root', 'right');
}

// ------------------------------------------------------------------ boxes

/** Is any window of the node drawn. @param {any} n @param {Set<string>} present @returns {boolean} */
const shown = (n, present) => n.group ? n.group.some((/** @type {string} */ w) => present.has(w)) : n.parts.some((/** @type {any} */ p) => shown(p.node, present));
/**
 * Each docked window's box at a size: a split gives each part it draws its share of the room, renormalized over the parts drawn.
 * @param {any} L @param {any} a @param {Set<string>} present @param {number} w @param {number} h @returns {Record<string, { x: number, y: number, w: number, h: number }>}
 */
export function rectsOf(L, a, present, w, h) {
  /** @type {Record<string, any>} */ const out = {};
  const lay = (/** @type {any} */ n, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ bw, /** @type {number} */ bh) => {
    if (!shown(n, present)) return;
    if (n.group) { for (const win of n.group) out[win] = { x, y, w: bw, h: bh }; return; }
    const parts = n.parts.filter((/** @type {any} */ p) => shown(p.node, present)), t = parts.reduce((/** @type {number} */ s, /** @type {any} */ p) => s + p.share, 0);
    let at = 0;
    for (const p of parts) {
      const f = p.share / t;
      if (n.split === 'across') lay(p.node, x + at * bw, y, f * bw, bh); else lay(p.node, x, y + at * bh, bw, f * bh);
      at += f;
    }
  };
  if (a.maxed && present.has(a.maxed)) out[a.maxed] = { x: 0, y: 0, w, h };
  else lay(a.root, 0, 0, w, h);
  for (const f of a.floating) if (present.has(f.window)) out[f.window] = { x: f.box.x * w, y: f.box.y * h, w: f.box.w * w, h: f.box.h * h };
  return out;
}
/**
 * The arrangement as drawn: the tool window slid out from its edge stands beside the work, back in the room it folded from (else a strip at
 * its edge), the rest giving way, so it covers nothing. Over a maximized window there is no room beside, and it is drawn over it.
 * @param {any} L @param {any} a @param {string|null} peek @param {Set<string>} present
 */
export function slidOf(L, a, peek, present) {
  const f = peek && !(a.maxed && present.has(a.maxed)) ? a.auto.find((/** @type {any} */ x) => x.window === peek && present.has(x.window)) : null;
  if (!f) return a;
  const d = copy(a), g = a.was[f.window] ? find(d, a.was[f.window])?.n : null;
  if (g?.group) { g.group.push(f.window); g.on = f.window; } else put(L, d, f.window, 'root', f.edge);
  return d;
}
/** The windows drawn under their least size at a size. @param {any} L @param {any} a @param {Set<string>} present @param {number} w @param {number} h */
export function underOf(L, a, present, w, h) {
  const r = rectsOf(L, a, present, w, h);
  return Object.entries(r).filter(([win, b]) => { const d = windowOf(L, win); return d && (b.w + 0.5 < d.least.w || b.h + 0.5 < d.least.h); }).map(([win]) => win);
}
/** The workspace edge a window's box is nearest. @param {any} L @param {any} a @param {string} win @param {Set<string>} present */
function edgeOf(L, a, win, present) {
  const { w, h } = L.frame, b = rectsOf(L, a, present, w, h)[win];
  if (!b) return 'left';
  const d = { left: b.x, right: w - (b.x + b.w), top: b.y, bottom: h - (b.y + b.h) };
  return /** @type {'left'|'right'|'top'|'bottom'} */ (Object.entries(d).sort((p, q) => p[1] - q[1])[0][0]);
}

// ------------------------------------------------------------------ the arrangement each press leaves

/**
 * The mode's arrangement with every window drawn placed: a window it doesn't hold yet opens in the home group, a window of many no longer
 * drawn leaves it, and the active window is the tab in front of its group. @param {any} L @param {any} lay @param {string} mode
 * @param {string[]} present @param {string|null} [active]
 */
export function settled(L, lay, mode, present, active = null) {
  const M = L.modes[mode], a = copy(lay.modes[mode] ?? M.arrangement), drawn = new Set(present);
  for (const win of [...held(a)]) if (windowOf(L, win)?.many && !drawn.has(win)) { detach(a, win, M.home); delete a.was[win]; }
  const have = held(a);
  // A window added since the engineer arranged this mode goes to the group the mode gives it, or under the first one where that group is gone.
  for (const win of present) if (!have.has(win)) {
    const given = holding(M.arrangement, win)?.n.id, home = !!find(a, M.home)?.n.group;
    if (given && find(a, given)?.n.group) put(L, a, win, given, 'centre');
    else put(L, a, win, home ? M.home : 'root', home ? (given && given !== M.home ? 'bottom' : 'centre') : 'right');
  }
  if (active) { const g = holding(a, active)?.n; if (g) g.on = active; }
  for (const x of nodes(a.root)) if (x.n.group && (!x.n.on || !drawn.has(x.n.on))) x.n.on = x.n.group.find((/** @type {string} */ w) => drawn.has(w)) ?? x.n.group[0] ?? null;
  return a;
}

/** The arrangement after one press on it, or null for a press that isn't the arrangement's. @param {any} L @param {any} a0 @param {string} home @param {string} t @param {Set<string>} present */
function arrange(L, a0, home, t, present) {
  const [, cmd, ...rest] = t.split(':'), a = copy(a0);
  const win = rest.join(':');
  switch (cmd) {
    case 'share': {
      const [id, i, j, f] = rest, at = find(a, id)?.n;
      if (!at?.split) return a0;
      const p = at.parts[Number(i)], q = at.parts[Number(j)], total = p.share + q.share, v = Math.min(0.95, Math.max(0.05, Number(f)));
      p.share = r3(total * v); q.share = r3(total - p.share);
      return a;
    }
    case 'flip': { const at = find(a, win)?.n; if (!at?.split) return a0; at.split = at.split === 'across' ? 'down' : 'across'; return a; }
    case 'tab': { const g = holding(a, win)?.n; if (!g) return a0; g.on = win; return a; }
    case 'float': {
      const g = holding(a, win)?.n.id, n = a.floating.length;
      detach(a, win, home);
      if (g) a.was[win] = g;
      a.floating.push({ window: win, box: { x: r3(L.float.x + 0.03 * n), y: r3(L.float.y + 0.03 * n), w: L.float.w, h: L.float.h } });
      return a;
    }
    case 'place': {
      const [x, y, w, h] = rest.slice(-4).map(Number), id = rest.slice(0, -4).join(':'), f = a.floating.find((/** @type {any} */ v) => v.window === id);
      if (!f) return a0;
      const bw = Math.min(1, Math.max(0.1, w)), bh = Math.min(1, Math.max(0.1, h));
      f.box = { x: r3(Math.min(1 - bw, Math.max(0, x))), y: r3(Math.min(1 - bh, Math.max(0, y))), w: r3(bw), h: r3(bh) };
      return a;
    }
    case 'dock': { if (!a.floating.some((/** @type {any} */ f) => f.window === win)) return a0; const was = a.was[win]; detach(a, win, home); if (was) a.was[win] = was; restore(L, a, win, home); return a; }
    case 'pin': {
      if (a.auto.some((/** @type {any} */ f) => f.window === win)) { const was = a.was[win]; detach(a, win, home); if (was) a.was[win] = was; restore(L, a, win, home); return a; }
      if (!holding(a, win)) return a0;
      const edge = edgeOf(L, a0, win, present);
      detach(a, win, home);
      a.auto.push({ window: win, edge });
      return a;
    }
    case 'max': a.maxed = a.maxed === win ? null : win; return a;
    case 'hide': { if (a.hidden.includes(win)) return a0; const g = holding(a, win)?.n.id; detach(a, win, home); if (g) a.was[win] = g; a.hidden.push(win); return a; }
    case 'show': { if (!a.hidden.includes(win)) return a0; const was = a.was[win]; detach(a, win, home); if (was) a.was[win] = was; restore(L, a, win, home); return a; }
    case 'group': {
      const dir = rest.at(-1), id = rest.slice(0, -1).join(':'), g = holding(a, id)?.n;
      if (!g || g.group.length < 2) return a0;
      detach(a, id, home);
      put(L, a, id, g.id, dir === 'across' ? 'right' : 'bottom');
      delete a.was[id];
      return a;
    }
    case 'tabbed': { if (holding(a, win)?.n.id === home) return a0; detach(a, win, home); delete a.was[win]; put(L, a, win, home, 'centre'); return a; }
    default: return null;
  }
}

/**
 * The layout slice after a press, or null for a press it doesn't own. @param {any} L @param {any} lay @param {string} mode @param {string} t
 * @param {{ present: string[], active?: string|null }} o
 */
export function pressWindows(L, lay, mode, t, o) {
  if (!t.startsWith('lay:')) return null;
  const M = L.modes[mode], present = new Set(o.present), a = settled(L, lay, mode, o.present, o.active ?? null);
  const [, cmd, ...rest] = t.split(':'), arg = rest.join(':');
  const keep = (/** @type {any} */ b, /** @type {any} */ more = {}) => ({ ...lay, modes: { ...lay.modes, [mode]: b }, moving: null, menu: null, ...more });
  switch (cmd) {
    case 'menu': return { ...lay, menu: lay.menu === 'window' ? null : 'window', moving: null };
    case 'pos': return { ...lay, menu: lay.menu === `pos:${arg}` ? null : `pos:${arg}`, moving: null };
    case 'grip': return { ...lay, moving: arg, menu: null, peek: null };
    case 'cancel': return { ...lay, moving: null, menu: null, peek: null, naming: null };
    case 'peek': return { ...lay, peek: lay.peek === arg ? null : arg, menu: null };
    // Naming a layout opens its field in the Window menu, which stays open for it; pressed again, the field closes.
    case 'naming': return { ...lay, naming: lay.naming == null ? fill(L.words.defaultName, { n: lay.saved.filter((/** @type {any} */ x) => x.mode === mode).length + 1 }) : null, menu: 'window' };
    case 'guide': {
      if (!lay.moving) return lay;
      const [target, edge] = [rest.slice(0, -1).join(':'), rest.at(-1)], b = copy(a);
      detach(b, lay.moving, M.home);
      if (!put(L, b, lay.moving, target, /** @type {string} */ (edge))) return { ...lay, moving: null };
      delete b.was[lay.moving];
      return keep(b);
    }
    case 'save': {
      const name = String(lay.naming ?? '').trim() || fill(L.words.defaultName, { n: lay.saved.filter((/** @type {any} */ x) => x.mode === mode).length + 1 });
      const mine = lay.saved.filter((/** @type {any} */ x) => x.mode === mode), id = `${mode}-${mine.length + 1}`, arrangement = copy(a);
      arrangement.maxed = null;
      const kept = { id, name, mode, key: fill(L.keys.apply, { n: mine.length + 1 }), digest: sha256(canonical(arrangement)), arrangement };
      return { ...lay, saved: [...lay.saved, kept], naming: null, menu: null, moving: null };
    }
    case 'apply': {
      const x = lay.saved.find((/** @type {any} */ v) => v.id === arg && v.mode === mode);
      return x ? keep(copy(x.arrangement), { peek: null }) : { ...lay, menu: null };
    }
    case 'reset': return keep(copy(M.arrangement), { peek: null });
    default: {
      const b = arrange(L, a, M.home, t, present);
      if (!b) return null;
      return keep(b, cmd === 'pin' || cmd === 'hide' || cmd === 'float' || cmd === 'dock' ? { peek: null } : { peek: lay.peek });
    }
  }
}

/**
 * The windows an arrangement moved, resized or brought back from the one before it: each a drag or a menu pick a person makes by hand.
 * A window shown or hidden by the design's own toggle changes the windows drawn: present1 is those drawn after it.
 * @param {any} L @param {any} a0 @param {any} a1 @param {string[]} present @param {string[]} [present1]
 */
export function placedOf(L, a0, a1, present, present1 = present) {
  const p = new Set(present), p1 = new Set(present1), { w, h } = L.frame, r0 = rectsOf(L, a0, p, w, h), r1 = rectsOf(L, a1, p1, w, h);
  present = [...new Set([...present, ...present1])];
  const where = (/** @type {any} */ a, /** @type {string} */ win) => a.auto.find((/** @type {any} */ f) => f.window === win)?.edge ?? (a.hidden.includes(win) ? 'hidden' : '');
  return present.filter((win) => {
    const b0 = r0[win], b1 = r1[win];
    if (!!b0 !== !!b1 || where(a0, win) !== where(a1, win)) return true;
    return b0 && b1 && ['x', 'y', 'w', 'h'].some((k) => Math.abs(/** @type {any} */ (b0)[k] - /** @type {any} */ (b1)[k]) >= 1);
  });
}

/**
 * The presses a drag makes: a tab picked up and dropped on a guide (to: the guide's press), a sash dragged to the share it gives the part
 * before it (to: the share), or a floating window moved by its title to a box of the workspace (to: x:y:w:h, in fractions).
 * @param {{ drag: string, to: string|number }} a
 */
export function dragPresses(a) {
  if (a.drag.startsWith('window:')) return [`lay:grip:${a.drag.slice(7)}`, String(a.to)];
  if (a.drag.startsWith('sash:')) return [`lay:share:${a.drag.slice(5)}:${a.to}`];
  if (a.drag.startsWith('float:')) return [`lay:place:${a.drag.slice(6)}:${a.to}`];
  throw new Error(`${a.drag}: a drag starts at a window's tab (window:<id>), a sash (sash:<split>:<i>:<j>) or a floating window's title (float:<id>)`);
}
/**
 * The press a key makes in the workspace, as Visual Studio answers it: maximize or restore the active window, apply the n-th saved layout
 * of the mode, cancel a move. @param {any} L @param {any} lay @param {string} mode @param {string} key @param {{ active?: string|null }} o
 */
export function keyPress(L, lay, mode, key, o) {
  const norm = (/** @type {string} */ k) => k.split('+').map((x) => x.toLowerCase()).sort().join('+');
  if (norm(key) === norm(L.keys.maximize)) { const m = lay.modes[mode]?.maxed; return m ? `lay:max:${m}` : o.active ? `lay:max:${o.active}` : null; }
  if (norm(key) === norm(L.keys.cancel) && (lay.moving || lay.menu || lay.peek || lay.naming != null)) return 'lay:cancel';
  const mine = lay.saved.filter((/** @type {any} */ x) => x.mode === mode), n = mine.findIndex((/** @type {any} */ x) => norm(x.key) === norm(key));
  return n >= 0 ? `lay:apply:${mine[n].id}` : null;
}

// ------------------------------------------------------------------ the workspace drawn

/**
 * @param {any} L @param {any} lay @param {string} mode
 * @param {{ id: string, title: string, glyph: string, sub?: string, html: string, press?: string, close?: string }[]} wins the windows the view draws
 * @param {{ icon: (g: string) => string, active?: string|null }} o
 */
export function windowsHtml(L, lay, mode, wins, o) {
  const W = L.words, G = L.glyphs, I = o.icon, by = new Map(wins.map((w) => [w.id, w])), present = new Set(by.keys());
  const a = settled(L, lay, mode, [...present], o.active ?? null), M = L.modes[mode];
  const b = (/** @type {string} */ t, /** @type {string} */ inner, /** @type {string} */ label, cls = '') => `<button type="button" class="wl-b ${cls}" data-t="${esc(t)}" aria-label="${esc(label)}" title="${esc(label)}">${inner}</button>`;
  const name = (/** @type {string} */ id) => by.get(id)?.title ?? windowOf(L, id)?.word ?? id;
  const hide = (/** @type {string} */ id) => `lay:hide:${id}`;
  const least = (/** @type {any} */ n, /** @type {'w'|'h'} */ k) => {
    if (n.group) return Math.max(0, ...n.group.filter((/** @type {string} */ w) => present.has(w)).map((/** @type {string} */ w) => windowOf(L, w)?.least[k] ?? 0));
    const parts = n.parts.filter((/** @type {any} */ p) => shown(p.node, present)).map((/** @type {any} */ p) => least(p.node, k));
    return (n.split === 'across') === (k === 'w') ? parts.reduce((/** @type {number} */ s, /** @type {number} */ x) => s + x, 0) : Math.max(0, ...parts);
  };
  /** A window's commands: its position menu, pin, maximize and hide, as its kind has them. @param {string} id @param {boolean} [floating] @param {boolean} [folded] */
  const commands = (id, floating = false, folded = false) => {
    const d = windowOf(L, id), maxed = a.maxed === id;
    return (floating ? b(`lay:dock:${id}`, I(G.dock), `${W.dock} · ${name(id)}`) : '')
      + b(`lay:pos:${id}`, I(G.position), `${W.position} · ${name(id)}`, lay.menu === `pos:${id}` ? 'on' : '')
      + (d?.kind === 'tool' && !floating && !maxed ? b(`lay:pin:${id}`, I(folded ? G.pin : G.autoHide), `${folded ? W.pin : W.autoHide} · ${name(id)}`) : '')
      + (!floating && !folded ? b(`lay:max:${id}`, I(maxed ? G.restore : G.maximize), `${maxed ? W.restore : W.maximize} · ${name(id)} · ${L.keys.maximize.replaceAll('+', ' ')}`) : '')
      + (d?.kind === 'tool' ? b(hide(id), I(G.hide), `${W.hide} · ${name(id)}`) : '');
  };
  /** The Window position menu of a window, as Visual Studio drops it from the title bar. @param {string} id */
  const position = (id) => {
    if (lay.menu !== `pos:${id}`) return '';
    const d = windowOf(L, id), g = holding(a, id)?.n, floating = a.floating.some((/** @type {any} */ f) => f.window === id), folded = a.auto.some((/** @type {any} */ f) => f.window === id);
    const item = (/** @type {string} */ t, /** @type {string} */ glyph, /** @type {string} */ word) => `<button type="button" class="wl-item" data-t="${esc(t)}">${I(glyph)}<span>${esc(word)}</span></button>`;
    return `<div class="wl-menu wl-pos" role="menu" aria-label="${esc(`${W.position} · ${name(id)}`)}">`
      + (floating ? item(`lay:dock:${id}`, G.dock, W.dock) : item(`lay:float:${id}`, G.float, W.float))
      + (d?.kind === 'tool' && g?.id !== M.home ? item(`lay:tabbed:${id}`, G.tabbed, W.tabbed) : '')
      + (d?.kind === 'tool' && !floating ? item(`lay:pin:${id}`, folded ? G.pin : G.autoHide, folded ? W.pin : W.autoHide) : '')
      + (g && g.group.filter((/** @type {string} */ w) => present.has(w)).length > 1 ? item(`lay:group:${id}:across`, G.across, W.newVertical) + item(`lay:group:${id}:down`, G.down, W.newHorizontal) : '')
      + item(`lay:max:${id}`, a.maxed === id ? G.restore : G.maximize, a.maxed === id ? W.restore : W.maximize)
      + item(hide(id), G.hide, W.hide) + '</div>';
  };
  /** A group: its tabs, the front one's commands and body. @param {any} g @param {string} [cls] */
  const group = (g, cls = '') => {
    const ids = g.group.filter((/** @type {string} */ w) => present.has(w)), on = ids.includes(g.on) ? g.on : ids[0], w = by.get(on);
    if (!w) return '';
    const folded = a.auto.some((/** @type {any} */ f) => f.window === on);
    const tabs = ids.map((/** @type {string} */ id) => { const x = /** @type {any} */ (by.get(id)), front = id === on;
      return `<span class="wl-tabw${front ? ' on' : ''}"><button type="button" class="wl-tab seg-b${front ? ' on' : ''}" data-t="${esc(x.press ?? `lay:tab:${id}`)}" data-window="${esc(id)}" title="${esc(x.sub ? `${x.title} · ${x.sub}` : x.title)}">${I(x.glyph)}<span class="wl-tab-w">${esc(x.title)}</span>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</button>${x.close ? b(x.close, I(G.hide), `${W.close} · ${x.title}`, 'wl-x') : ''}</span>`; }).join('');
    return `<section class="wl-group${cls}${folded ? ' wl-slid' : ''}${lay.moving === on ? ' is-moving' : ''}" data-group="${esc(g.id)}" data-kind="${esc(windowOf(L, on)?.kind ?? '')}">`
      + `<header class="wl-head"><div class="wl-tabs" role="tablist">${tabs}</div><span class="wl-acts">${commands(on, false, folded)}</span>${position(on)}</header>`
      + `<div class="wl-body" data-window="${esc(on)}">${w.html}</div></section>`;
  };
  /** @param {any} n @returns {string} */
  const node = (n) => {
    if (!shown(n, present)) return '';
    if (n.group) return group(n);
    const parts = n.parts.map((/** @type {any} */ p, /** @type {number} */ i) => ({ ...p, i })).filter((/** @type {any} */ p) => shown(p.node, present));
    if (parts.length === 1) return node(parts[0].node);
    const total = parts.reduce((/** @type {number} */ s, /** @type {any} */ p) => s + p.share, 0), k = n.split === 'across' ? 'w' : 'h', dim = k === 'w' ? 'width' : 'height';
    return `<div class="wl-split wl-${n.split}" data-split="${esc(n.id)}">${parts.map((/** @type {any} */ p, /** @type {number} */ x) => {
      const sash = x === 0 ? '' : (() => { const q = parts[x - 1], label = fill(W.sash, { a: name(firstOf(q.node)), b: name(firstOf(p.node)) });
        return `<div class="wl-sash" role="separator" tabindex="0" data-sash="${esc(`${n.id}:${q.i}:${p.i}`)}" aria-orientation="${n.split === 'across' ? 'vertical' : 'horizontal'}" aria-valuenow="${Math.round((q.share / (q.share + p.share)) * 100)}" aria-valuemin="5" aria-valuemax="95" aria-label="${esc(label)}" title="${esc(label)}">${b(`lay:flip:${n.id}`, I(n.split === 'across' ? G.down : G.across), `${W.flip} · ${n.split === 'across' ? W.down : W.across}`, 'wl-flip')}</div>`; })();
      return `${sash}<div class="wl-part" style="flex: ${r3(p.share / total)} 1 0px; min-${dim}: ${least(p.node, k)}px">${node(p.node)}</div>`;
    }).join('')}</div>`;
  };
  /** @param {any} n @returns {string} */
  const firstOf = (n) => n.group ? (n.group.find((/** @type {string} */ w) => present.has(w)) ?? n.group[0]) : firstOf(n.parts.find((/** @type {any} */ p) => shown(p.node, present))?.node ?? n.parts[0].node);
  // The tool windows folded to an edge, each a tab there. The one pressed slides out beside the work (slidOf), or over a maximized window.
  const edges = ['left', 'right', 'top', 'bottom'].map((e) => { const xs = a.auto.filter((/** @type {any} */ f) => f.edge === e && present.has(f.window));
    return xs.length ? `<nav class="wl-edge wl-edge-${e}" aria-label="${esc(W.edges[/** @type {'left'} */ (e)])}">${xs.map((/** @type {any} */ f) => b(`lay:peek:${f.window}`, `${I(by.get(f.window)?.glyph ?? '')}<span>${esc(name(f.window))}</span>`, `${lay.peek === f.window ? W.fold : W.slide} · ${name(f.window)}`, `wl-edgetab${lay.peek === f.window ? ' on' : ''}`)).join('')}</nav>` : ''; }).join('');
  const peek = lay.peek && a.auto.find((/** @type {any} */ f) => f.window === lay.peek && present.has(f.window));
  const maxed = a.maxed && present.has(a.maxed) ? a.maxed : null;
  const slid = peek && maxed ? (() => { const w = /** @type {any} */ (by.get(peek.window));
    return `<section class="wl-group wl-peek wl-peek-${peek.edge}" data-window="${esc(peek.window)}"><header class="wl-head"><div class="wl-tabs"><span class="wl-tabw on"><span class="wl-tab seg-b on">${I(w.glyph)}<span class="wl-tab-w">${esc(w.title)}</span></span></span></div><span class="wl-acts">${commands(peek.window, false, true)}</span>${position(peek.window)}</header><div class="wl-body" data-window="${esc(peek.window)}">${w.html}</div></section>`; })() : '';
  const floats = a.floating.filter((/** @type {any} */ f) => present.has(f.window)).map((/** @type {any} */ f) => { const w = /** @type {any} */ (by.get(f.window));
    const d = windowOf(L, f.window);
    // Nothing is drawn under its least size: a part of a split holds its own, and so does a floating window, however small its box.
    return `<section class="wl-group wl-float" data-float="${esc(f.window)}" style="left: ${f.box.x * 100}%; top: ${f.box.y * 100}%; width: ${f.box.w * 100}%; height: ${f.box.h * 100}%${d ? `; min-width: ${d.least.w}px; min-height: ${d.least.h}px` : ''}"><header class="wl-head wl-grab" data-place="${esc(f.window)}"><div class="wl-tabs"><span class="wl-tabw on"><span class="wl-tab seg-b on" data-window="${esc(f.window)}">${I(w.glyph)}<span class="wl-tab-w">${esc(w.title)}</span></span></span></div><span class="wl-acts">${commands(f.window, true)}</span>${position(f.window)}</header><div class="wl-body" data-window="${esc(f.window)}">${w.html}</div><span class="wl-corner" data-size="${esc(f.window)}" aria-hidden="true"></span></section>`; }).join('');
  // While a window is moved: a guide on every edge of the workspace and on every group it can land in, and the rest of the workspace floats it.
  let guides = '';
  if (lay.moving && present.has(lay.moving)) {
    const mv = lay.moving, { w: fw, h: fh } = L.frame, r = rectsOf(L, a, present, fw, fh), at = new Map();
    const lands = (/** @type {string} */ t) => !same(pressWindows(L, lay, mode, t, { present: [...present], active: o.active })?.modes[mode], a);
    const guide = (/** @type {string} */ target, /** @type {string} */ edge) => { const t = `lay:guide:${target}:${edge}`;
      return lands(t) ? b(t, '<span class="wl-gmark"></span>', fill(W.guide, { window: name(mv), where: W.edges[/** @type {'left'} */ (edge)] }), `wl-guide wl-guide-${edge}`) : ''; };
    for (const x of nodes(a.root)) if (x.n.group && shown(x.n, present)) { const id = x.n.group.find((/** @type {string} */ w) => present.has(w)); at.set(x.n.id, r[id]); }
    const outer = ['left', 'right', 'top', 'bottom'].map((e) => guide('root', e)).join('');
    const inner = [...at].map(([id, box]) => { const gs = ['top', 'left', 'centre', 'right', 'bottom'].map((e) => guide(id, e)).join('');
      return gs ? `<div class="wl-diamond" style="left: ${((box.x + box.w / 2) / fw) * 100}%; top: ${((box.y + box.h / 2) / fh) * 100}%">${gs}</div>` : ''; }).join('');
    guides = `<div class="wl-guides" role="dialog" aria-label="${esc(fill(W.moving, { window: name(mv) }))}"><button type="button" class="wl-cover" data-t="lay:float:${esc(mv)}" aria-label="${esc(fill(W.drop, { window: name(mv) }))}" title="${esc(fill(W.drop, { window: name(mv) }))}"></button><p class="wl-moving">${I(G.move)}<span>${esc(fill(W.moving, { window: name(mv) }))}</span>${b('lay:cancel', I(G.hide), W.cancel)}</p><div class="wl-outer">${outer}</div>${inner}</div>`;
  }
  const body = maxed ? group({ id: 'maxed', group: [maxed], on: maxed }, ' wl-maxed') : node(slidOf(L, a, lay.peek, present).root);
  return `<div class="wl${maxed ? ' is-maxed' : ''}${lay.moving ? ' is-moving' : ''}" data-mode="${esc(mode)}" data-arrangement="${esc(sha256(canonical(a)).slice(7, 19))}">${edges}<div class="wl-root">${body}</div>${slid}${floats}${guides}${lay.menu === 'window' ? menuHtml(L, lay, mode, a, present, o) : ''}</div>`;
}

/** The Window menu: every window of the mode shown or hidden, new document groups, and the layouts saved, applied and reset. @param {any} L @param {any} lay @param {string} mode @param {any} a @param {Set<string>} present @param {any} o */
function menuHtml(L, lay, mode, a, present, o) {
  const W = L.words, G = L.glyphs, I = o.icon;
  const item = (/** @type {string} */ t, /** @type {string} */ glyph, /** @type {string} */ word, key = '', on = false) => `<button type="button" class="wl-item${on ? ' on' : ''}" data-t="${esc(t)}" role="menuitemcheckbox" aria-checked="${on}">${I(glyph)}<span>${esc(word)}</span>${key ? `<kbd>${esc(key.replaceAll('+', ' '))}</kbd>` : ''}</button>`;
  const mine = lay.saved.filter((/** @type {any} */ x) => x.mode === mode);
  const mode0 = L.modes[mode].arrangement, wins = [...new Set([...docked(mode0), ...mode0.auto.map((/** @type {any} */ f) => f.window), ...present, ...a.hidden])].filter((w) => present.has(w) || a.hidden.includes(w) || windowOf(L, w)?.toggle);
  const rows = wins.map((w) => { const d = windowOf(L, w), on = present.has(w) && !a.hidden.includes(w);
    return item(on ? `lay:hide:${w}` : `lay:show:${w}`, d?.glyph ?? G.window, present.has(w) ? (o.title?.(w) ?? d?.word ?? w) : d?.word ?? w, '', on); }).join('');
  const act = o.active && holding(a, o.active)?.n.group.filter((/** @type {string} */ w) => present.has(w)).length > 1 ? item(`lay:group:${o.active}:across`, G.across, W.newVertical) + item(`lay:group:${o.active}:down`, G.down, W.newHorizontal) : '';
  const naming = lay.naming != null ? `<div class="wl-name"><input type="text" data-t="input:lay-name" data-form="lay-name" value="${esc(lay.naming)}" aria-label="${esc(W.name)}" spellcheck="false" autocomplete="off"><button type="button" class="act primary" data-t="lay:save">${I(G.save)}<span>${esc(W.keep)}</span></button><button type="button" class="act" data-t="lay:naming">${esc(W.cancel)}</button></div>` : item('lay:naming', G.save, W.save);
  return `<div class="wl-menu wl-window" role="menu" aria-label="${esc(W.menu)}"><h4>${esc(W.windows)}</h4>${rows}${act ? `<hr>${act}` : ''}<hr>${naming}<h4>${esc(W.apply)}</h4>${mine.length ? mine.map((/** @type {any} */ x) => item(`lay:apply:${x.id}`, G.apply, `${x.name} · ${x.digest.slice(7, 15)}`, x.key)).join('') : `<p class="wl-none">${esc(W.none)}</p>`}<hr>${item('lay:reset', G.reset, W.reset)}</div>`;
}

/** The Window menu's button, for the design's own bar. @param {any} L @param {any} lay @param {{ icon: (g: string) => string }} o */
export function menuButton(L, lay, o) {
  return `<button type="button" class="tb wl-menub${lay.menu === 'window' ? ' on' : ''}" data-t="lay:menu" aria-haspopup="menu" aria-expanded="${lay.menu === 'window'}" title="${esc(L.words.menuAbout)}">${o.icon(L.glyphs.menu)}<span>${esc(L.words.menu)}</span></button>`;
}
