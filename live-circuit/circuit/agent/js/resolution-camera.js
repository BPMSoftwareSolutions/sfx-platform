// @ts-check
/**
 * The camera over every drawing the page stands on (the actions and obligations, the ties, the cells, the scenarios, the resolver), one for each canvas, with circuit
 * maintenance's framing (its js/camera.js): a tie pressed with what opened over its ends, else what is open and the parts it touches, else
 * the whole drawing, fitted again whenever the canvas changes size (a panel resized, the window, Expand). Until the person moves it: the
 * wheel zooms about the pointer, a drag moves it, Zoom in and Zoom out step it; then it is theirs, and Fit gives the whole drawing back.
 * Each canvas's bar sits in the lens that holds it. Expand lays that lens over the stage beside Explorer, to the pixel, and back. Its numbers are look.json's
 * camera. Browser only.
 *
 *   const cam = camera(app, D.look.camera)
 *   cam.frame() · cam.command('zoom-out' | 'zoom-in' | 'fit' | 'expand', button) · cam.dragged()
 */
import { boxesOf, frameOf, framing, setBox, unionOf, wholeOf } from '../../workbench/js/camera.js';

/** @typedef {{ x: number, y: number, w: number, h: number }} Box */

/** @param {HTMLElement} app the board's surface (.sr-surface), which carries the expanded lens as the design's document did @param {any} C look.json camera */
export function camera(app, C) {
  /** Each canvas's camera, by the lens it stands in. @type {Map<string, { drawing: string, focus: string, follow: boolean, whole: boolean, box: Box | null }>} */
  const cams = new Map();
  const sized = new ResizeObserver(() => frame());
  let drag = /** @type {{ cv: HTMLElement, x: number, y: number, box: Box, moved: boolean } | null} */ (null), wasDrag = false;
  const shaped = (/** @type {Box} */ b, /** @type {number} */ cw, /** @type {number} */ ch) => { const s = cw / b.w, h = ch / s; return { x: b.x, y: b.y + b.h / 2 - h / 2, w: b.w, h }; };
  const lensOf = (/** @type {Element} */ el) => /** @type {HTMLElement | null} */ (el.closest('.lens'));
  /** A canvas's camera is its lens's: the lens keeps its classes (the circuit's, the method's, the ledger's) while what it draws changes. */
  const lensKey = (/** @type {HTMLElement} */ cv) => [...(lensOf(cv)?.classList ?? [])].filter((c) => c !== 'sr-over').join(' ');
  const camOf = (/** @type {HTMLElement} */ cv) => { const k = lensKey(cv); if (!cams.has(k)) cams.set(k, { drawing: '', focus: '', follow: true, whole: false, box: null }); return /** @type {any} */ (cams.get(k)); };
  const svgOf = (/** @type {HTMLElement} */ cv) => /** @type {SVGSVGElement | null} */ (cv.querySelector(':scope > svg'));
  const canvases = () => /** @type {HTMLElement[]} */ ([...app.querySelectorAll('.sr-canvas')]);

  /** The lens expanded, laid over the stage. */
  function layOver() {
    const on = app.classList.contains('sr-expanded'), stage = app.querySelector('.sr-stage'), over = /** @type {HTMLElement | null} */ (app.querySelector('.sr-over'));
    if (!on || !stage || !over) { if (on && !over) app.classList.remove('sr-expanded'); return; }
    const r = stage.getBoundingClientRect();
    const left = stage.querySelector('.ed-explorer')?.getBoundingClientRect().right ?? r.left;
    Object.assign(over.style, { left: `${left}px`, top: `${r.top}px`, width: `${r.right-left}px`, height: `${r.height}px` });
  }

  function frame() {
    layOver();
    for (const cv of canvases()) {
      const cam = camOf(cv), svg = svgOf(cv), lens = lensOf(cv);
      for (const b of lens?.querySelectorAll('[data-t="cam:fit"]') ?? []) b.classList.toggle('on', cam.follow);
      for (const b of lens?.querySelectorAll('[data-t="cam:expand"]') ?? []) b.classList.toggle('on', !!lens?.classList.contains('sr-over'));
      if (!svg) continue;
      sized.observe(cv);
      const cw = cv.clientWidth, ch = cv.clientHeight;
      if (!cw || !ch) continue;
      const whole = wholeOf(svg), drawing = cv.dataset.drawing ?? '';
      if (drawing !== cam.drawing) { cam.drawing = drawing; cam.box = null; cam.follow = true; cam.whole = false; }
      const focus = cv.dataset.focus ?? '';
      if (focus !== cam.focus) { cam.focus = focus; cam.whole = false; }
      // In a file, selection marks the return point. Keep the other source
      // targets in reach and leave a manual pan or zoom untouched.
      if (cam.follow && lens?.matches('.ed-views, .sr-bcircuit')) cam.whole = true;
      cam.box = cam.follow || !cam.box ? (cam.whole ? frameOf(whole, whole, cw, ch, Math.min(cw / whole.w, ch / whole.h)) : tied(svg, whole, cw, ch) ?? framing(svg, cw, ch, C)) : shaped(cam.box, cw, ch);
      setBox(svg, cam.box);
    }
  }
  /** A tie pressed: its ends with what opened over them, and the part open with what it touches. @param {SVGSVGElement} svg @param {Box} whole @param {number} cw @param {number} ch */
  function tied(svg, whole, cw, ch) {
    const open = /** @type {SVGGraphicsElement | null} */ (svg.querySelector(':scope > .sr-tieon'));
    if (!open) return null;
    const b = open.getBBox(), lit = [...svg.querySelectorAll(':scope > .is-sel, :scope > .is-rel')].map((e) => /** @type {HTMLElement} */ (/** @type {unknown} */ (e)).dataset.t).filter(Boolean);
    return frameOf(/** @type {Box} */ (unionOf([{ x: b.x, y: b.y, w: b.width, h: b.height }, ...boxesOf(svg, /** @type {string[]} */ (lit))], C.margin)), whole, cw, ch, C.most);
  }
  /** @param {HTMLElement} cv */
  const takeOver = (cv) => { const cam = camOf(cv); cam.follow = false; cam.whole = false; for (const b of lensOf(cv)?.querySelectorAll('[data-t="cam:fit"]') ?? []) b.classList.remove('on'); };
  /** @param {HTMLElement} cv @param {number} f @param {number} [px] @param {number} [py] */
  function zoom(cv, f, px, py) {
    const svg = svgOf(cv), cam = camOf(cv);
    if (!svg) return;
    const b = cam.box ?? wholeOf(svg), x = px ?? b.x + b.w / 2, y = py ?? b.y + b.h / 2;
    takeOver(cv);
    cam.box = { x: x - (x - b.x) * f, y: y - (y - b.y) * f, w: b.w * f, h: b.h * f };
    setBox(svg, cam.box);
  }
  /** A camera control pressed: it works on the canvas of the lens it stands in. @param {string} k @param {Element | null} [from] */
  function command(k, from = null) {
    const lens = from ? lensOf(from) : null, cv = /** @type {HTMLElement | null} */ (lens?.querySelector('.sr-canvas') ?? canvases()[0] ?? null);
    if (!cv) return;
    const cam = camOf(cv);
    if (k === 'fit') { cam.follow = true; cam.whole = true; frame(); return; }
    if (k === 'expand') {
      const l = /** @type {HTMLElement} */ (lensOf(cv)), on = !l.classList.contains('sr-over');
      for (const r of app.querySelectorAll('.sr-over')) { r.classList.remove('sr-over'); r.removeAttribute('style'); }
      if (on) l.classList.add('sr-over');
      app.classList.toggle('sr-expanded', on);
      frame();
      return;
    }
    zoom(cv, k === 'zoom-in' ? 1 / C.step : C.step);
  }
  app.addEventListener('wheel', (ev) => {
    const cv = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest?.('.sr-canvas')), svg = cv ? svgOf(cv) : null;
    if (!cv || !svg) return;
    ev.preventDefault();
    const r = cv.getBoundingClientRect(), b = camOf(cv).box ?? wholeOf(svg);
    zoom(cv, Math.exp(ev.deltaY * C.wheel), b.x + ((ev.clientX - r.left) / r.width) * b.w, b.y + ((ev.clientY - r.top) / r.height) * b.h);
  }, { passive: false });
  app.addEventListener('pointerdown', (ev) => {
    const cv = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest?.('.sr-canvas')), svg = cv ? svgOf(cv) : null;
    wasDrag = false;
    if (!cv || !svg || ev.button !== 0) return;
    drag = { cv, x: ev.clientX, y: ev.clientY, box: camOf(cv).box ?? wholeOf(svg), moved: false };
  });
  window.addEventListener('pointermove', (ev) => {
    if (!drag) return;
    const svg = svgOf(drag.cv), dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    if (!svg) return;
    if (!drag.moved && Math.hypot(dx, dy) < C.drag) return;
    if (!drag.moved) { drag.moved = true; takeOver(drag.cv); }
    const k = drag.box.w / drag.cv.clientWidth, cam = camOf(drag.cv);
    cam.box = { ...drag.box, x: drag.box.x - dx * k, y: drag.box.y - dy * k };
    setBox(svg, cam.box);
  });
  window.addEventListener('pointerup', () => { wasDrag = !!drag?.moved; drag = null; });
  return { frame, command, dragged: () => wasDrag };
}
