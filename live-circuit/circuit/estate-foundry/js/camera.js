// @ts-check
/**
 * The camera over the drawing a view stands on (the estate, the repository's group, a circuit, the modules board, the verification board),
 * with circuit maintenance's framing (its js/camera.js framing): a tie pressed with what opened over its ends, else what is open and the
 * parts it touches, else the whole drawing, fitted
 * again whenever the canvas changes size (a panel resized, the window, Expand); a circuit too wide to read whole opens on the page of steps
 * the run stopped on, the rest a drag away, and Fit always gives the whole back. Until the person moves it: the wheel zooms
 * about the pointer, a drag moves it, Zoom in and Zoom out step it; then it is theirs, and Fit gives the whole drawing back. Expand lays the
 * lens holding it over the page area, to the pixel, and back. Its numbers are look.json's camera. Browser only.
 *
 *   const cam = camera(app, D.look.camera)
 *   cam.frame() · cam.command('zoom-out' | 'zoom-in' | 'fit' | 'expand') · cam.dragged()
 */
import { boxesOf, frameOf, framing, setBox, unionOf, wholeOf } from '../../workbench/js/camera.js';

/** @typedef {{ x: number, y: number, w: number, h: number }} Box */

/** @param {HTMLElement} app @param {any} C look.json camera */
export function camera(app, C) {
  /** @type {{ drawing: string, focus: string, follow: boolean, whole: boolean, box: Box | null }} */
  const cam = { drawing: '', focus: '', follow: true, whole: false, box: null };
  const canvasOf = () => /** @type {HTMLElement | null} */ (app.querySelector('.fy-canvas'));
  const svgOf = () => /** @type {SVGSVGElement | null} */ (app.querySelector('.fy-canvas > svg'));
  const sized = new ResizeObserver(() => frame());
  let drag = /** @type {{ x: number, y: number, box: Box, moved: boolean } | null} */ (null), wasDrag = false;
  const shaped = (/** @type {Box} */ b, /** @type {number} */ cw, /** @type {number} */ ch) => { const s = cw / b.w, h = ch / s; return { x: b.x, y: b.y + b.h / 2 - h / 2, w: b.w, h }; };

  /** The lens holding the drawing laid over the stage while expanded. */
  function layOver() {
    const run = /** @type {HTMLElement | null} */ (canvasOf()?.closest('.fy-run, .fy-circuit') ?? null), stage = app.querySelector('.fy-stage');
    const on = document.body.classList.contains('fy-expanded') && !!run && !!stage;
    if (!on) { if (!run) document.body.classList.remove('fy-expanded'); return; }
    const r = /** @type {Element} */ (stage).getBoundingClientRect();
    run.classList.add('fy-over');
    Object.assign(/** @type {HTMLElement} */ (run).style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  }

  function frame() {
    layOver();
    const svg = svgOf(), cv = canvasOf();
    for (const b of app.querySelectorAll('[data-t="cam:fit"]')) b.classList.toggle('on', cam.follow);
    for (const b of app.querySelectorAll('[data-t="cam:expand"]')) b.classList.toggle('on', document.body.classList.contains('fy-expanded'));
    if (!svg || !cv) { cam.drawing = ''; return; }
    sized.observe(cv);
    const cw = cv.clientWidth, ch = cv.clientHeight;
    if (!cw || !ch) return;
    const whole = wholeOf(svg), drawing = cv.dataset.drawing ?? '';
    if (drawing !== cam.drawing) { cam.drawing = drawing; cam.box = null; cam.follow = true; cam.whole = false; }
    // A new selection is framed again, unless the person has the camera; Fit's whole view lasts until something new is opened.
    const focus = cv.dataset.focus ?? '';
    if (focus !== cam.focus) { cam.focus = focus; cam.whole = false; }
    // Following, circuit maintenance's framing: what is open and the parts it touches, else the whole drawing, else (too small to read
    // whole) the page of steps the run stopped on. Else the person's view, at the canvas's shape.
    cam.box = cam.follow || !cam.box ? (cam.whole ? frameOf(whole, whole, cw, ch, Math.min(cw / whole.w, ch / whole.h)) : tied(svg, whole, cw, ch) ?? framing(svg, cw, ch, C)) : shaped(cam.box, cw, ch);
    setBox(svg, cam.box);
  }
  /** A tie pressed: its ends with what opened over them, and the part open with what it touches. @param {SVGSVGElement} svg @param {Box} whole @param {number} cw @param {number} ch */
  function tied(svg, whole, cw, ch) {
    const open = /** @type {SVGGraphicsElement | null} */ (svg.querySelector(':scope > .fy-tieon'));
    if (!open) return null;
    const b = open.getBBox(), lit = [...svg.querySelectorAll(':scope > .is-sel, :scope > .is-rel')].map((e) => /** @type {HTMLElement} */ (/** @type {unknown} */ (e)).dataset.t).filter(Boolean);
    return frameOf(/** @type {Box} */ (unionOf([{ x: b.x, y: b.y, w: b.width, h: b.height }, ...boxesOf(svg, /** @type {string[]} */ (lit))], C.margin)), whole, cw, ch, C.most);
  }
  const takeOver = () => { cam.follow = false; cam.whole = false; for (const b of app.querySelectorAll('[data-t="cam:fit"]')) b.classList.remove('on'); };
  /** @param {number} f @param {number} [px] @param {number} [py] */
  function zoom(f, px, py) {
    const svg = svgOf();
    if (!svg) return;
    const b = cam.box ?? wholeOf(svg), x = px ?? b.x + b.w / 2, y = py ?? b.y + b.h / 2;
    takeOver();
    cam.box = { x: x - (x - b.x) * f, y: y - (y - b.y) * f, w: b.w * f, h: b.h * f };
    setBox(svg, cam.box);
  }
  /** @param {string} k */
  function command(k) {
    if (k === 'fit') { cam.follow = true; cam.whole = true; frame(); return; }
    if (k === 'expand') {
      const on = document.body.classList.toggle('fy-expanded');
      if (!on) for (const r of app.querySelectorAll('.fy-over')) { r.classList.remove('fy-over'); r.removeAttribute('style'); }
      frame();
      return;
    }
    zoom(k === 'zoom-in' ? 1 / C.step : C.step);
  }
  app.addEventListener('wheel', (ev) => {
    const cv = canvasOf(), svg = svgOf();
    if (!cv || !svg || !cv.contains(/** @type {Node} */ (ev.target))) return;
    ev.preventDefault();
    const r = cv.getBoundingClientRect(), b = cam.box ?? wholeOf(svg);
    zoom(Math.exp(ev.deltaY * C.wheel), b.x + ((ev.clientX - r.left) / r.width) * b.w, b.y + ((ev.clientY - r.top) / r.height) * b.h);
  }, { passive: false });
  app.addEventListener('pointerdown', (ev) => {
    const cv = canvasOf(), svg = svgOf();
    wasDrag = false;
    if (!cv || !svg || !cv.contains(/** @type {Node} */ (ev.target)) || ev.button !== 0) return;
    drag = { x: ev.clientX, y: ev.clientY, box: cam.box ?? wholeOf(svg), moved: false };
  });
  window.addEventListener('pointermove', (ev) => {
    const cv = canvasOf(), svg = svgOf();
    if (!drag || !cv || !svg) return;
    const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < C.drag) return;
    if (!drag.moved) { drag.moved = true; takeOver(); }
    const k = drag.box.w / cv.clientWidth;
    cam.box = { ...drag.box, x: drag.box.x - dx * k, y: drag.box.y - dy * k };
    setBox(svg, cam.box);
  });
  window.addEventListener('pointerup', () => { wasDrag = !!drag?.moved; drag = null; });
  return { frame, command, dragged: () => wasDrag };
}
