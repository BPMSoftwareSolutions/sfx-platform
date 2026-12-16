// @ts-check
/**
 * Every panel and sidebar a design draws can be resized, hidden and brought back, and keeps its size: the one splitter the designs share.
 * A design declares its panels as data (its look data's `panels`, contract sej/contracts/panels.schema.json): which element, which of its
 * edges is dragged, its least and greatest size and the CSS variable its layout reads the size from. This module puts a handle on that edge,
 * drags it (pointer and keyboard), collapses and restores it on a double click or Enter, and keeps each size in the browser under the
 * design's key, so a redraw or a reload keeps it. The owner, 2026-12-11: “the UI should never have frozen panels or frozen sidebars that the
 * user can't resize. Our designs should never suggest such a rigid interface.”
 *
 *   resizable(root, panels, { key, words })   panels: [{ id, selector, edge: 'left'|'right'|'top'|'bottom', variable, min, max, size }];
 *                                              words: { handle (title, {panel}), collapsed } → call it again after every redraw: it
 *                                              re-attaches handles to new elements and re-applies the kept sizes
 */

/** @param {string} key */
const kept = (key) => { try { return JSON.parse(localStorage.getItem(key) ?? '{}'); } catch { return {}; } };
/** @param {string} key @param {any} v */
const keep = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage refused: the size holds until reload */ } };

/**
 * @param {HTMLElement} root
 * @param {{ id: string, selector: string, edge: 'left'|'right'|'top'|'bottom', variable: string, min: number, max: number, size: number }[]} panels
 * @param {{ key: string, words: { handle: string, collapsed: string } }} o
 */
export function resizable(root, panels, o) {
  const sizes = kept(o.key);
  for (const p of panels) {
    const s = sizes[p.id];
    root.style.setProperty(p.variable, (s?.collapsed ? 0 : s?.size ?? p.size) + 'px');
    // Every element the selector matches gets its handle: a page that shows several of one panel resizes each, all to the one size.
    for (const el of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll(p.selector))) handleOn(root, el, p, o);
  }
}

/**
 * One panel's handle, on the edge it drags, unless it has one already.
 * @param {HTMLElement} root @param {HTMLElement} el @param {any} p @param {{ key: string, words: { handle: string } }} o
 */
function handleOn(root, el, p, o) {
    const s = kept(o.key)[p.id];
    // A redraw may rewrite the panel's classes: its collapsed state is put back every time.
    el.classList.toggle('is-collapsed', !!s?.collapsed);
    if (el.querySelector(':scope > .split-handle[data-panel="' + p.id + '"]')) return;
    const across = p.edge === 'left' || p.edge === 'right';
    const grow = p.edge === 'right' || p.edge === 'bottom' ? 1 : -1;
    const h = document.createElement('div');
    h.className = 'split-handle split-' + p.edge;
    h.dataset.panel = p.id;
    h.tabIndex = 0;
    h.setAttribute('role', 'separator');
    h.setAttribute('aria-orientation', across ? 'vertical' : 'horizontal');
    h.title = o.words.handle.replace('{panel}', p.id);
    const set = (/** @type {number} */ px, /** @type {boolean} */ collapsed = false) => {
      const v = collapsed ? 0 : Math.max(p.min, Math.min(p.max, Math.round(px)));
      root.style.setProperty(p.variable, v + 'px');
      el.classList.toggle('is-collapsed', collapsed);
      const all = kept(o.key);
      all[p.id] = collapsed ? { ...(all[p.id] ?? {}), collapsed: true } : { size: v };
      keep(o.key, all);
      h.setAttribute('aria-valuenow', String(v));
    };
    const now = () => el.getBoundingClientRect()[across ? 'width' : 'height'];
    h.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      h.focus({ preventScroll: true });
      h.setPointerCapture(e.pointerId);
      const start = across ? e.clientX : e.clientY, from = now();
      const move = (/** @type {PointerEvent} */ m) => set(from + grow * ((across ? m.clientX : m.clientY) - start));
      const up = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); document.body.classList.remove('is-resizing'); };
      document.body.classList.add('is-resizing');
      h.addEventListener('pointermove', move);
      h.addEventListener('pointerup', up);
    });
    h.addEventListener('dblclick', () => { const c = !el.classList.contains('is-collapsed'); set(c ? 0 : (kept(o.key)[p.id]?.size ?? p.size), c); });
    h.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 64 : 16;
      const dir = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
      if (dir) { e.preventDefault(); set(now() + grow * dir * step); }
      if (e.key === 'Enter') { e.preventDefault(); h.dispatchEvent(new MouseEvent('dblclick')); }
    });
    if (s?.collapsed) el.classList.add('is-collapsed');
    el.appendChild(h);
    // A panel that clips what overflows it would cut in half a handle standing astride its edge: there the handle stands whole, just inside.
    const style = getComputedStyle(el);
    if ((across ? style.overflowX : style.overflowY) !== 'visible') h.classList.add('split-inside');
    // A sticky separator already follows its scrollport. Translating it a
    // second time pushes it outside the panel and increases the scroll range.
    if (getComputedStyle(h).position === 'sticky') return;
    el.addEventListener('scroll', () => { h.style.transform = `translate(${el.scrollLeft}px, ${el.scrollTop}px)`; }, { passive: true });
}
