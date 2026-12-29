// @ts-check
/**
 * What an engineer does to the windows of an IDE with the pointer and the keys. Only a browser can see it, so this is all this does: it tells
 * each thing done as the one thing it was (did, workspace-layout-request.v1), and shows a drag while it is still going. What it comes to is
 * decided by the feature's circuit (arrange-workspace.v1), and sej/js/windows.js draws the windows.
 *
 *   arranging(root, ask)   ask(did, room) → whether the workspace took it; room is the size of the workspace
 */
const NOTHING = { how: 'press', on: 'command', window: null, split: null, shows: null, command: null, key: null, travel: 0, onto: null, share: null, lays: null, box: null, name: null };
/** The commands the workspace draws, by the press each carries. @type {Record<string, string>} */
const COMMANDS = { peek: 'slide', pin: 'pin', hide: 'hide', show: 'show', flip: 'flip', group: 'new group', max: 'maximize', save: 'save', apply: 'apply', reset: 'reset' };
const ARROWS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
/** @param {number} x */
const r3 = (x) => Math.round(x * 1000) / 1000;

/** @param {HTMLElement} root @param {(did: any, room: { w: number, h: number }) => boolean} ask */
export function arranging(root, ask) {
  /** @param {Event} ev @param {string} css @returns {HTMLElement | null} */
  const at = (ev, css) => (ev.target instanceof Element ? ev.target.closest(css) : null);
  const find = (/** @type {string} */ css) => /** @type {HTMLElement | null} */ (root.querySelector(css));
  /** @param {any} did */
  const tell = (did) => { const r = find('.wl')?.getBoundingClientRect(); return !!r && ask({ ...NOTHING, ...did }, { w: Math.round(r.width), h: Math.round(r.height) }); };
  /** The same, with the keys still going where they went: a window drawn again elsewhere gets back the focus and the caret it had. @param {any} did */
  const tellAndStay = (did) => {
    const was = document.activeElement, id = (/** @type {string} */ name, /** @type {any} */ el = was) => { const v = el?.getAttribute?.(name); return v ? `[${name}="${CSS.escape(v)}"]` : null; };
    const caret = was instanceof HTMLTextAreaElement ? [was.selectionStart, was.selectionEnd, was.scrollTop, was.scrollLeft] : null, body = id('data-window', was?.closest('.wl-body'));
    const again = id('data-sash') ?? (caret && body ? `.wl-body${body} textarea` : id('data-t')), took = tell(did);
    if (took) requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return;
      const now = was?.isConnected ? /** @type {HTMLElement} */ (was) : again ? find(again) : null;
      now?.focus({ preventScroll: true });
      if (caret && now instanceof HTMLTextAreaElement) { now.setSelectionRange(caret[0], caret[1]); [now.scrollTop, now.scrollLeft] = [caret[2], caret[3]]; }
    });
    return took;
  };
  /** A drag from here until the button is let go. @param {PointerEvent} ev @param {(e: PointerEvent, travel: number) => void} go @param {(e: PointerEvent, travel: number) => void} end */
  const drag = (ev, go, end) => {
    const travel = (/** @type {PointerEvent} */ e) => Math.round(Math.hypot(e.clientX - ev.clientX, e.clientY - ev.clientY)), move = (/** @type {PointerEvent} */ e) => go(e, travel(e));
    addEventListener('pointermove', move);
    addEventListener('pointerup', (e) => { removeEventListener('pointermove', move); document.body.classList.remove('is-arranging'); end(e, travel(e)); }, { once: true });
  };

  root.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    const sash = at(ev, '.wl-sash'), tab = at(ev, '.wl-tab[data-window]'), grab = at(ev, '.wl-grab, .wl-corner');
    if (at(ev, '.wl-body .ed-code, .wl-body .sr-bfeature')) tell({ on: 'view', window: at(ev, '.wl-body')?.dataset.window ?? null });
    else if (sash && !at(ev, '.wl-flip')) splitter(ev, sash);
    else if (tab && !at(ev, '.wl-float')) carried(ev, tab);
    else if (grab && !at(ev, 'button')) floating(ev, grab);
  });

  /** The line between two windows follows the pointer, and each side shows the room it would get. @param {PointerEvent} ev @param {HTMLElement} sash */
  function splitter(ev, sash) {
    const [a, b] = /** @type {HTMLElement[]} */ ([sash.previousElementSibling, sash.nextElementSibling]), across = sash.getAttribute('aria-orientation') === 'vertical';
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(), start = across ? ra.left : ra.top, room = across ? ra.width + rb.width : ra.height + rb.height;
    const was = [a.style.flexGrow, b.style.flexGrow], grow = Number(was[0]) + Number(was[1]);
    let share = -1;
    ev.preventDefault(); sash.classList.add('is-dragging'); document.body.classList.add('is-arranging');
    drag(ev, (e) => {
      share = Math.min(1, Math.max(0, ((across ? e.clientX : e.clientY) - start) / room));
      a.style.flexGrow = String(grow * share); b.style.flexGrow = String(grow * (1 - share));
    }, (_, travel) => {
      sash.classList.remove('is-dragging');
      if (share >= 0 && !tell({ how: 'drop', on: 'splitter', split: sash.dataset.sash, share: Math.round(share * 1000), lays: across ? 'across' : 'down', travel })) [a.style.flexGrow, b.style.flexGrow] = was;
    });
  }

  /** A window carried by its tab: the dock guides show once it is picked up, and it lands on the one it is dropped on. @param {PointerEvent} ev @param {HTMLElement} tab */
  function carried(ev, tab) {
    const window = tab.dataset.window;
    let held = false;
    drag(ev, (_, travel) => { if (!held && (held = tell({ how: 'drag', on: 'tab', window, travel }))) document.body.classList.add('is-arranging'); }, (e, travel) => {
      if (!held) return;
      const under = document.elementFromPoint(e.clientX, e.clientY)?.closest('.wl-guide, .wl-cover'), guide = /^lay:guide:(.+):(\w+)$/.exec(under?.getAttribute('data-t') ?? '');
      // Dropped outside the workspace, the move is left, as Escape leaves it.
      tell(under ? { how: 'drop', on: 'tab', window, travel, onto: guide && { target: guide[1], edge: guide[2] } } : { how: 'key', on: 'workspace', key: 'Escape' });
    });
  }

  /** A floating window moved by its title or sized by its corner. It is drawn no smaller than its least size, so what it is dropped at is what is seen. @param {PointerEvent} ev @param {HTMLElement} grab */
  function floating(ev, grab) {
    const win = /** @type {HTMLElement} */ (grab.closest('.wl-float')), wl = /** @type {HTMLElement} */ (grab.closest('.wl')).getBoundingClientRect(), r = win.getBoundingClientRect(), sizing = grab.classList.contains('wl-corner');
    const { left, top, width, height } = win.style, from = { x: (r.left - wl.left) / wl.width, y: (r.top - wl.top) / wl.height, w: r.width / wl.width, h: r.height / wl.height };
    let box = from;
    ev.preventDefault(); document.body.classList.add('is-arranging');
    drag(ev, (e) => {
      const dx = (e.clientX - ev.clientX) / wl.width, dy = (e.clientY - ev.clientY) / wl.height;
      box = sizing ? { ...from, w: from.w + dx, h: from.h + dy } : { ...from, x: from.x + dx, y: from.y + dy };
      Object.assign(win.style, { left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` });
    }, (_, travel) => {
      if (box === from) return;
      const now = win.getBoundingClientRect(), kept = (/** @type {number} */ asked, /** @type {number} */ seen, /** @type {number} */ room) => (asked * room + 0.5 < seen ? Math.ceil((seen / room) * 1000) / 1000 : r3(asked));
      const dropped = { x: r3(box.x), y: r3(box.y), w: kept(box.w, now.width, wl.width), h: kept(box.h, now.height, wl.height) };
      if (!tell({ how: 'drop', on: sizing ? 'corner' : 'title', window: win.dataset.float, box: dropped, travel })) Object.assign(win.style, { left, top, width, height });
    });
  }

  root.addEventListener('dblclick', (ev) => { const title = at(ev, '.wl-grab'); if (title && !at(ev, 'button')) tell({ how: 'double press', on: 'title', window: title.dataset.place }); });

  // A command of a window's, a split's or the Window menu's. What only opens a menu or brings a tab forward moves nothing, and stays the page's.
  root.addEventListener('click', (ev) => {
    const [, verb, ...rest] = at(ev, '[data-t^="lay:"]')?.dataset.t?.split(':') ?? [], command = COMMANDS[verb];
    if (!command) return;
    ev.stopPropagation();
    const dir = verb === 'group' ? rest.pop() : null, on = rest.join(':') || null;
    tellAndStay({ command: dir ? (dir === 'across' ? 'new vertical group' : 'new horizontal group') : command, ...(verb === 'flip' ? { split: on } : verb === 'apply' ? { name: on } : { window: on }), ...(verb === 'save' ? { name: named() } : {}) });
  }, true);
  const named = () => /** @type {HTMLInputElement | null} */ (find('[data-form="lay-name"]'))?.value.trim().slice(0, 80) || null;

  /** @param {KeyboardEvent} ev */
  const keyed = (ev) => {
    const el = /** @type {HTMLElement} */ (ev.target), sash = el.matches('.wl-sash') && ARROWS.includes(ev.key), typed = el.tagName === 'INPUT';
    if (el.tagName === 'SELECT' || ['Shift', 'Alt', 'Control', 'Meta'].includes(ev.key)) return;
    const save = typed && el.dataset.form === 'lay-name' && ev.key === 'Enter';
    if (!sash && !save && ev.key !== 'Escape' && (typed || !(ev.altKey || ev.ctrlKey || ev.metaKey))) return;
    const k = ev.code.startsWith('Digit') ? ev.code.slice(5) : ev.code.startsWith('Key') ? ev.code.slice(3) : ev.key;
    const key = [ev.ctrlKey && 'Ctrl', ev.shiftKey && 'Shift', ev.altKey && 'Alt', ev.metaKey && 'Meta', k].filter(Boolean).join('+');
    const took = tellAndStay(sash ? { how: 'key', on: 'splitter', split: el.dataset.sash, share: Number(el.getAttribute('aria-valuenow')) * 10, lays: el.getAttribute('aria-orientation') === 'vertical' ? 'across' : 'down', key: ev.key }
      : save ? { command: 'save', name: named() } : { how: 'key', on: 'workspace', key });
    if (took) { ev.preventDefault(); if (sash) ev.stopPropagation(); }
  };
  root.addEventListener('keydown', keyed);
  // With nothing focused the keys go to the page itself. They are still the workspace's.
  document.addEventListener('keydown', (ev) => { if (ev.target === document.body) keyed(ev); });
}
