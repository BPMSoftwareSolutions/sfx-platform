// @ts-check
/**
 * The camera over a drawing: a viewBox on the canvas's svg. It frames what is open (the open part and the parts it touches) and follows the
 * run, until the person moves it (wheel, drag, zoom): then it is theirs, and only Fit gives the following back. Its limits are look.json's
 * (camera.margin, camera.most, camera.glide). Browser only: the pages call it; the review page frames each screen with it once.
 */

/** @typedef {{ x: number, y: number, w: number, h: number }} Box */

/** The union of boxes, grown by a margin. @param {Box[]} boxes @param {number} m @returns {Box | null} */
export function unionOf(boxes, m = 0) {
  if (!boxes.length) return null;
  const x0 = Math.min(...boxes.map((b) => b.x)), y0 = Math.min(...boxes.map((b) => b.y));
  const x1 = Math.max(...boxes.map((b) => b.x + b.w)), y1 = Math.max(...boxes.map((b) => b.y + b.h));
  return { x: x0 - m, y: y0 - m, w: x1 - x0 + 2 * m, h: y1 - y0 + 2 * m };
}

/** The drawing's whole box, from its own size. @param {SVGSVGElement} svg @returns {Box} */
export function wholeOf(svg) {
  return { x: 0, y: 0, w: Number(svg.getAttribute('width')) || svg.viewBox.baseVal.width, h: Number(svg.getAttribute('height')) || svg.viewBox.baseVal.height };
}

/**
 * The viewBox that shows a box in a canvas of a size: never closer than `most` screen pixels to a drawing unit, never wider than the whole
 * drawing needs to be seen, the box centred.
 * @param {Box} want @param {Box} whole @param {number} cw @param {number} ch @param {number} most
 * @returns {Box}
 */
export function frameOf(want, whole, cw, ch, most) {
  const fit = Math.min(cw / whole.w, ch / whole.h);
  let s = Math.min(cw / want.w, ch / want.h, most);
  s = Math.max(s, Math.min(fit, most));
  const w = cw / s, h = ch / s;
  return { x: want.x + want.w / 2 - w / 2, y: want.y + want.h / 2 - h / 2, w, h };
}

/** Set a viewBox. @param {SVGSVGElement} svg @param {Box} b */
export const setBox = (svg, b) => svg.setAttribute('viewBox', `${b.x} ${b.y} ${b.w} ${b.h}`);

/** The parts' boxes, in the drawing's units, by their targets. @param {SVGSVGElement} svg @param {string[]} targets @returns {Box[]} */
export function boxesOf(svg, targets) {
  /** @type {Box[]} */
  const out = [];
  for (const t of targets) {
    const el = /** @type {SVGGraphicsElement | null} */ (svg.querySelector(`[data-t="${CSS.escape(t)}"]`));
    if (!el) continue;
    const b = el.getBBox();
    out.push({ x: b.x, y: b.y, w: b.width, h: b.height });
  }
  return out;
}

/**
 * Frame the drawing on what is open: the open part and the parts it touches. With nothing open, the whole drawing, unless the whole is too
 * small to read (closer than camera.least): then the page of steps the run stopped on (or the first), the drawing's full height, the boundary's
 * column beside it when it is the first or last page; the rest is a drag away.
 * @param {SVGSVGElement} svg @param {number} cw @param {number} ch @param {any} cam the look's camera
 */
export function framing(svg, cw, ch, cam) {
  const whole = wholeOf(svg);
  const fit = Math.min(cw / whole.w, ch / whole.h);
  if (svg.querySelector(':scope > .is-sel')) {
    const lit = [...svg.querySelectorAll(':scope > .is-sel, :scope > .is-rel')].map((e) => /** @type {HTMLElement} */ (/** @type {unknown} */ (e)).dataset.t).filter(Boolean);
    return frameOf(unionOf(boxesOf(svg, /** @type {string[]} */ (lit)), cam.margin) ?? whole, whole, cw, ch, cam.most);
  }
  const pages = [...svg.querySelectorAll(':scope > g.page > rect')].map((r) => /** @type {SVGGraphicsElement} */ (/** @type {unknown} */ (r)).getBBox());
  if (fit >= cam.least || !pages.length) return frameOf(whole, whole, cw, ch, fit);
  const hot = /** @type {SVGGraphicsElement | null} */ (/** @type {unknown} */ (svg.querySelector(':scope > .part.k-operation.lt-fail, :scope > .part.k-operation.lt-current')));
  let i = 0;
  if (hot) { const b = hot.getBBox(); i = Math.max(0, pages.findIndex((p) => b.x >= p.x && b.x <= p.x + p.width)); }
  const p = pages[i];
  const x0 = i === 0 ? 0 : p.x - cam.margin, x1 = i === pages.length - 1 ? whole.w : p.x + p.width + cam.margin;
  return frameOf({ x: x0, y: 0, w: x1 - x0, h: whole.h }, whole, cw, ch, cam.most);
}
