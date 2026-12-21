// @ts-check
/**
 * The camera over a board's circuit, browser only, on circuit maintenance's camera (js/camera.js) and its look (look.json camera): the whole
 * circuit fits its canvas, and fits again as a panel is resized; what is open is framed (the part with what it touches, a pressed tie's two
 * ends with what opened over them), gliding to it. A manual view stays put on redraw. Selecting another step or choosing Focus resumes tracking.
 * The view says what to frame on the canvas itself (data-cam the drawing, data-frame what is open, data-parts its parts, data-band whether a
 * tie's band is open, data-follow whether opening something else resumes tracking), so a redraw never moves a camera the person holds.
 *
 *   const cam = boardCamera(app, look, speed)   cam.draw() after every redraw · cam.tool('in'|'out'|'fit'|'focus') · await cam.see(el) before a
 *                                                press on a part the frame may not show
 */
import { boxesOf, frameOf, setBox, unionOf } from '../../workbench/js/camera.js';

/** @param {HTMLElement} app @param {any} L look.json's camera @param {() => number} speed */
export function boardCamera(app, L, speed) {
  const cam = { drawing: '', key: '', box: /** @type {any} */ (null), to: /** @type {any} */ (null), own: false, glide: 0, scale: 0, overview: false };
  /** @param {SVGSVGElement} svg @param {any} b */
  function paint(svg, b) {
    setBox(svg, b);
    if (svg.clientWidth && b.w) cam.scale = svg.clientWidth / b.w;
  }
  const canvasOf = () => /** @type {HTMLElement | null} */ (app.querySelector('.fk-cam'));
  const svgOf = () => /** @type {SVGSVGElement | null} */ (canvasOf()?.querySelector(':scope > svg') ?? null);
  const wholeOf = (/** @type {SVGSVGElement} */ svg) => { const [x, y, w, h] = String(svg.dataset.whole).split(' ').map(Number); return { x, y, w, h }; };
  /** A wide diagram is an overview. Open at a readable scale on the actual
   * operation and its request. Keep the whole selection when it fits.  @param {HTMLElement} cv @param {SVGSVGElement} svg */
  function want(cv, svg) {
    const whole = wholeOf(svg), cw = cv.clientWidth, ch = cv.clientHeight, parts = (cv.dataset.parts ?? '').split(' ').filter(Boolean);
    const fit = Math.min(cw / whole.w, ch / whole.h);
    if (cv.dataset.stack) {
      const [x,y,w,h] = cv.dataset.stack.split(' ').map(Number);
      const focus = { x,y,w,h };
      const notes = [...svg.querySelectorAll('foreignObject')].map(el => {
        const b = el.getBBox();
        return { x:b.x, y:b.y, w:b.width, h:b.height };
      });
      const target = unionOf([focus, ...notes], L.margin) ?? focus;
      return frameOf(target, whole, cw, ch, L.most);
    }
    if (!parts.length && (!cv.dataset.focus || fit >= L.most)) return frameOf(whole, whole, cw, ch, Math.min(fit, L.most));
    const boxes = boxesOf(svg, parts.map((p) => `part:${p}`));
    if (cv.dataset.band) for (const f of svg.querySelectorAll('.fk-tlayer foreignObject')) { const b = /** @type {SVGGraphicsElement} */ (f).getBBox(); boxes.push({ x: b.x, y: b.y, w: b.width, h: b.height }); }
    const selection = unionOf(boxes, L.margin) ?? whole;
    const step = cv.dataset.focus;
    if (step && !cv.dataset.band && Math.min(cw / selection.w, ch / selection.h) < L.most) {
      const target = 'part:operation:' + step;
      const [op, request] = boxesOf(svg, [target, target + '-request']);
      if (op) {
        const both = request && unionOf([op, request]);
        const focus = both && both.w * L.most <= cw ? both : op;
        return frameOf(focus, whole, cw, ch, L.most);
      }
    }
    return frameOf(selection, whole, cw, ch, L.most);
  }
  /** Keep a box's centre and scale, at the canvas's shape. @param {any} b @param {HTMLElement} cv */
  function shaped(b, cv) {
    const s = cv.dataset.focus && !cam.overview && cam.scale || Math.min(cv.clientWidth / b.w, cv.clientHeight / b.h);
    const w = cv.clientWidth / s, h = cv.clientHeight / s;
    return { x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - h / 2, w, h };
  }
  /** @param {any} to @param {number} [ms] @returns {Promise<void>} */
  function glideTo(to, ms = L.glide) {
    const from = cam.box ?? to, id = ++ids, t0 = performance.now();
    cam.glide = id;
    cam.to = to;
    return new Promise((done) => {
      const tick = (/** @type {number} */ now) => {
        if (cam.glide !== id) return done();
        const k = Math.min(1, (now - t0) / Math.max(1, ms / speed())), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
        cam.box = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e, h: from.h + (to.h - from.h) * e };
        const svg = svgOf();
        if (svg) paint(svg, cam.box);
        if (k < 1) requestAnimationFrame(tick); else { cam.glide = 0; done(); }
      };
      requestAnimationFrame(tick);
    });
  }
  let ids = 0;
  const take = () => { cam.own = true; cam.overview = false; cam.glide = 0; };
  const watch = new ResizeObserver(() => { const cv = canvasOf(), svg = svgOf(); if (!cv || !svg || !cv.clientWidth || !cv.clientHeight || cam.glide) return; cam.box = cam.own && cam.box ? shaped(cam.box, cv) : want(cv, svg); paint(svg, cam.box); });
  let watched = /** @type {Element | null} */ (null);

  /** The canvas after a redraw: the same drawing keeps its camera, gliding when what is open changed; another drawing is framed afresh. */
  function draw() {
    const cv = canvasOf(), svg = svgOf();
    if (cv !== watched) { if (watched) watch.unobserve(watched); watched = cv; if (cv) watch.observe(cv); }
    if (!cv || !svg || !cv.clientWidth || !cv.clientHeight) return;
    const drawing = cv.dataset.cam ?? '', key = `${drawing}|${cv.dataset.frame}`, same = drawing === cam.drawing && !!cam.box, changed = key !== cam.key;
    cam.drawing = drawing; cam.key = key;
    if ((cv.dataset.focus || cv.dataset.stack || cv.dataset.follow) && changed) cam.own = false;
    if (cam.own) { cam.box = same ? shaped(cam.box, cv) : frameOf(wholeOf(svg), wholeOf(svg), cv.clientWidth, cv.clientHeight, L.most); paint(svg, cam.box); return; }
    if (same && changed) { paint(svg, cam.box); void glideTo(want(cv, svg)); return; }
    if (same && cam.glide) { paint(svg, cam.box); return; }
    cam.glide = 0;
    cam.box = want(cv, svg);
    paint(svg, cam.box);
  }
  /** @param {string} id */
  function tool(id) {
    const cv = canvasOf(), svg = svgOf();
    if (!cv || !svg) return;
    if (id === 'focus') { cam.own = false; void glideTo(want(cv, svg)); return; }
    if (id === 'fit') {
      cam.overview = !!cv.dataset.focus || (!cam.own && !!cv.dataset.parts);
      cam.own = cam.overview;
      const whole = wholeOf(svg);
      void glideTo(cam.overview ? frameOf(whole, whole, cv.clientWidth, cv.clientHeight, L.most) : want(cv, svg));
      return;
    }
    // A press while the camera glides goes on from where it was going, so presses in quick succession each count a whole step.
    const b = (cam.glide && cam.to) || cam.box || wholeOf(svg), f = id === 'in' ? 1 / L.step : L.step;
    take();
    void glideTo({ x: b.x + (b.w - b.w * f) / 2, y: b.y + (b.h - b.h * f) / 2, w: b.w * f, h: b.h * f }, L.glide / 2);
  }
  /** The camera at rest with a part in view, before a press on it. @param {Element} el */
  async function see(el) {
    const cv = canvasOf(), svg = svgOf();
    if (!cv || !svg || !cv.contains(el)) return;
    for (let i = 0; cam.glide && i < 60; i++) await new Promise((ok) => setTimeout(ok, 30));
    const r = el.getBoundingClientRect(), c = cv.getBoundingClientRect();
    if (r.left >= c.left && r.right <= c.right && r.top >= c.top && r.bottom <= c.bottom) return;
    const whole = wholeOf(svg);
    await glideTo(frameOf(whole, whole, cv.clientWidth, cv.clientHeight, L.most));
  }

  // The person's hands: the wheel zooms about the pointer, a drag moves the circuit, and neither presses what it ends on.
  let drag = /** @type {any} */ (null), swallow = false;
  app.addEventListener('pointerdown', (ev) => { const cv = /** @type {HTMLElement} */ (ev.target).closest('.fk-cam'); if (cv && ev.button === 0 && cam.box) drag = { x: ev.clientX, y: ev.clientY, box: cam.box, moved: false }; });
  addEventListener('pointermove', (ev) => {
    const cv = canvasOf(), svg = svgOf();
    if (!drag || !cv || !svg) return;
    const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < L.drag) return;
    if (!drag.moved) { drag.moved = true; take(); cv.classList.add('is-dragging'); }
    const k = drag.box.w / cv.clientWidth;
    cam.box = { ...drag.box, x: drag.box.x - dx * k, y: drag.box.y - dy * k };
    paint(svg, cam.box);
  });
  addEventListener('pointerup', () => { if (drag?.moved) { swallow = true; setTimeout(() => { swallow = false; }, 0); } drag = null; canvasOf()?.classList.remove('is-dragging'); });
  app.addEventListener('click', (ev) => { if (swallow) { ev.preventDefault(); ev.stopImmediatePropagation(); } }, true);
  app.addEventListener('wheel', (ev) => {
    const cv = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (ev.target).closest('.fk-cam')), svg = svgOf();
    if (!cv || !svg) return;
    ev.preventDefault();
    take();
    const b = cam.box ?? wholeOf(svg), r = cv.getBoundingClientRect(), f = Math.exp(ev.deltaY * L.wheel);
    const px = b.x + ((ev.clientX - r.left) / r.width) * b.w, py = b.y + ((ev.clientY - r.top) / r.height) * b.h;
    cam.box = { x: px - (px - b.x) * f, y: py - (py - b.y) * f, w: b.w * f, h: b.h * f };
    paint(svg, cam.box);
  }, { passive: false });
  return { draw, tool, see };
}
