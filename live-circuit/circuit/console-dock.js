// @ts-check
/**
 * The repair agent's dock on the console (Explorer's Live circuit view): the shell's panel `agent` beside the circuit, as the capability
 * maintenance design rolls the dock out on every view. On a capability's page it opens on that capability's findings, each with its proved
 * repair; on the catalogue and the estate home, on Repair across the estate. The Agent in the console's toolbar says how many findings there
 * are, and opens and closes the shell's dock.
 *
 * The console keeps only this adapter. Its world is the circuits the console has read: each the capability document its published reads
 * make (console-documents.js capabilityDocument), the open capability's and, with a run open, every capability the run executed. The
 * capability experience's adapter (experience-dock.js worldOf, dockFor) makes it into the dock's world and lays the dock out state by state,
 * and the shared engine (sej/js/) finds, repairs and proves; the experience's own blocks draw it (experience/data/blocks repair-dock and
 * dock-estate), in the dock's body. Nothing of it is copied here. Worked out in memory as the dock opens and as the console's reads land;
 * nothing is stored, served or written, in either client.
 *
 * No published read serves a capability's feature spec yet, so every circuit stands out of the world: the dock's head says so in the shared
 * surface's words, nothing is said to need no repair, and the Agent counts nothing it did not check.
 *
 * Walking the dock admits nothing. A link that moves it (open, written, estate, closed) moves it in place; an approval is the experience's
 * own address for it, the capability's alignment page or the run's page, where only the person's press admits author-capability.
 *
 *   consoleDockOf(documents, { cap, entries, specs }) → { cap, world, unread, dock, opens, state(id), agent: { label, found, about } }
 *       cap: the capability open, or null on the catalogue and the estate home; entries: how many entries the catalogue lists, or null while
 *       unread; specs: each capability's feature spec where a read serves one (none does yet)
 *   drawConsoleDock(host, c, state, base)   one state of the dock, drawn by the experience's blocks
 *   baseOf(cap, run)    the experience's address up to the state a link leads to
 *   moveOf(href)        the state a link of the dock moves it to in place, or null: an approval, or a link that is not the dock's
 *   createConsoleDock({ circuits, subject, run, entries, surface, close }) → { dock(body), draw(), agent() }   the console's dock (browser)
 */
import { worldOf, dockFor } from './experience-dock.js';
import { walk, blocks, sizes, pages, W, K, fill } from './experience-data.js';
import { W as M } from './workbench/js/data.js';
import { withBlocks, workspaceBlock, redraw } from './console-blocks.js';

/** The shared surface's words for the dock. */
const R = M.surface.agent.repair;
const [CLOSED, OPEN, WRITTEN, , ESTATE] = walk.states.map((/** @type {any} */ s) => s.id);
/** The states a link moves the dock to in place: every one but the person's two approvals. */
const MOVES = new Set([CLOSED, OPEN, WRITTEN, ESTATE]);
/** The experience's blocks that draw the agent's part of a page, in the dock's one column: the dock, then Repair across the estate. */
const DRAWN = pages.run.blocks.filter((/** @type {any} */ b) => JSON.stringify(b).includes('"@agent/'))
  .sort((/** @type {any} */ a, /** @type {any} */ b) => Number(b.block === W.dock.block) - Number(a.block === W.dock.block));
/** The wrapper the experience's stylesheet is scoped to (experience.css @scope (.xp-surface)), and the console's column of it (maintenance.css). */
const SURFACE = 'xp-surface cm-agent';

/**
 * The console's dock over the circuits it has read. @param {any[]} documents
 * @param {{ cap?: string | null, entries?: number | null, specs?: Record<string, any> }} [o]
 */
export function consoleDockOf(documents, { cap = null, entries = null, specs = {} } = {}) {
  const { world, unread } = worldOf(documents, specs);
  const dock = dockFor(world, cap ?? '', { unread, entries });
  /** @type {Record<string, any>} */
  const states = {};
  // On the catalogue and the estate home the dock names no capability: its title is the panel's.
  const state = (/** @type {string} */ id) => (states[id] ??= cap ? dock.state(id) : { ...dock.state(id), title: R.panel });
  const opens = cap ? OPEN : ESTATE;
  // How many findings stand: the capability's, or every one across the estate; none where the world lacks it, for nothing was checked.
  const counted = cap ? (world[cap] ? state(OPEN).items.length : null)
    : Object.keys(world).length ? state(ESTATE).across.rows.reduce((/** @type {number} */ n, /** @type {any} */ r) => n + Number(r.cells[0]), 0) : null;
  const agent = { label: R.open, found: counted === null ? null : String(counted), about: (cap ? !world[cap] : !Object.keys(world).length) && unread ? unread : R.ask };
  return { cap, world, unread, dock, opens, state, agent };
}

/** One state of the dock in host, drawn by the experience's blocks. @param {any} host @param {any} c @param {string} id @param {string} base */
export function drawConsoleDock(host, c, id, base) {
  const agent = { view: c.state(id), codes: c.dock.codes, walk: walk.words, base };
  withBlocks({ blocks, sizes }, () => { for (const b of DRAWN) workspaceBlock(host, b, { words: W, kinds: K, notes: {}, agent }); });
}

/** The experience's address up to the state a link leads to: the capability's alignment page, else the run's page. @param {string | null} cap @param {string | null} run */
export const baseOf = (cap, run) => (cap ? fill(W.dock.cap, { capability: cap, run }) : run ? fill(W.dock.run, { run }) : `${W.switch.home}?${W.dock.param}=`);

/** The state a link of the dock moves it to in place, or null. @param {string} href */
export function moveOf(href) {
  const to = new URL(href, 'https://console.invalid/').searchParams.get(W.dock.param);
  return to && MOVES.has(to) ? to : null;
}

/**
 * The console's dock, in the shell's dock body while the Live circuit view shows (live-watch.js hands it the body). Drawn as it opens, again
 * as the console's reads land or what it shows changes, on the state the person moved it to.
 * @param {{ circuits: (ask: boolean) => { documents: any[], pending: Promise<any>[] }, subject: () => string | null, run: () => string | null,
 *   entries: () => number | null, surface: HTMLElement, close: () => void }} o
 */
export function createConsoleDock({ circuits, subject, run, entries, surface, close }) {
  /** @type {HTMLElement | null} */
  let host = null;
  /** @type {any} */
  let made = null, shown = null;
  /** The reads the dock has asked for, each drawing it again as it lands. */
  const waiting = new WeakSet();
  let state = OPEN, at = /** @type {string | null | undefined} */ (undefined);
  // The dock over what the console has read: worked out again only when that, the page or the catalogue changes. With ask, the circuits of
  // the run still to be read are asked for (reads only), and the dock is drawn again once they land.
  function viewOf(/** @type {boolean} */ ask) {
    const { documents, pending } = circuits(ask), cap = subject(), n = entries();
    if (!made || made.cap !== cap || made.entries !== n || made.documents.length !== documents.length || made.documents.some((/** @type {any} */ d, /** @type {number} */ i) => d !== documents[i]))
      made = { ...consoleDockOf(documents, { cap, entries: n }), documents, entries: n };
    if (ask) for (const p of pending) if (!waiting.has(p)) { waiting.add(p); p.then(() => draw(), () => draw()); }
    return made;
  }
  function draw() {
    if (!host) return;
    const c = viewOf(true);
    // A page newly shown opens the dock where it stands: on its capability's findings, or across the estate.
    if (c.cap !== at) { at = c.cap; state = c.opens; }
    if (shown?.c === c && shown.state === state) return;
    shown = { c, state };
    redraw(host, (/** @type {HTMLElement} */ h) => {
      const w = document.createElement('div');
      w.className = SURFACE;
      w.dataset.theme = surface.dataset.theme ?? '';
      h.append(w);
      drawConsoleDock(w, c, state, baseOf(c.cap, run()));
    });
  }
  // A link of the dock that moves it does so in place; an approval is followed to the experience's address for it.
  function press(/** @type {MouseEvent} */ event) {
    const a = /** @type {HTMLElement | null} */ (event.target instanceof Element ? event.target.closest('a[href]') : null);
    if (!a || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const to = moveOf(a.getAttribute('href') ?? '');
    if (!to) return;
    event.preventDefault();
    if (to === CLOSED) { close(); return; }
    state = to; draw();
  }
  // The console's theme reaches the dock as it reaches the console.
  new MutationObserver(() => { const w = /** @type {HTMLElement | null} */ (host?.firstElementChild ?? null); if (w && w.dataset.theme !== surface.dataset.theme) w.dataset.theme = surface.dataset.theme ?? ''; })
    .observe(surface, { attributes: true, attributeFilter: ['data-theme'] });
  return {
    /** The shell's dock body as it opens, or null as it closes. @param {HTMLElement | null} body */
    dock(body) {
      if (host !== body) { host?.removeEventListener('click', press); body?.addEventListener('click', press); }
      host = body; shown = null; at = undefined;
      draw();
      return undefined;
    },
    draw,
    /** The Agent in the console's toolbar: its name, how many findings stand, and what it does or why it counts none. */
    agent: () => viewOf(false).agent,
  };
}
