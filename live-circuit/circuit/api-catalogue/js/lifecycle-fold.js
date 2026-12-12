// @ts-check
/**
 * The Lifecycle's circuit folded to the width it is drawn at (the capability foundation design's js/fold.js at sfx-website 5bc7d284): the
 * engine's own parts (workbench/js/layout.js layoutCircuit), its operations in rows that turn back on themselves, and the open operation's
 * port and provider placed beneath it, the runtime kernel that runs the provider above it. Every wire it draws is one the circuit has: a wire the layout does not hold stops the fold. The full
 * blueprint stays the layout's. Pure, but for connect, which links the invocations' boxes once the page has measured them.
 */

/**
 * @param {any} layout layoutCircuit's answer @param {any} c the circuit @param {string | null} focus the operation open @param {string | null} provider
 * the provider it called @param {number} width @param {any} L the Lifecycle's look.fold
 */
export function fold(layout, c, focus, provider, width, L) {
  const mobile = width < L.breakpoint, n = mobile ? L.mobileColumns : L.columns, g = L.gap, p = L.pad;
  const w = Math.max(width, 320), cell = (w - 2 * p - (n - 1) * g) / n, h = L.height;
  const parts = /** @type {any[]} */ ([]), wires = /** @type {any[]} */ ([]), source = new Map(layout.parts.map((/** @type {any} */ x) => [x.t, x]));
  /** @param {string} t @param {number} x @param {number} y @param {number} pw @param {number} ph */
  function place(t, x, y, pw, ph) {
    if (!source.has(t)) throw Error(t);
    const part = { ...source.get(t), x, y, w: pw, h: ph };
    parts.push(part);
    return part;
  }
  /** @param {any} a @param {any} b @param {string} d @param {string} [kind] */
  function wire(a, b, d, kind = 'flow') {
    if (!layout.wires.some((/** @type {any} */ x) => x.from === a.t && x.to === b.t)) throw Error('Missing circuit wire ' + a.t + ' / ' + b.t);
    wires.push({ from: a.t, to: b.t, d, kind, tone: kind });
  }
  const selected = c.operations.find((/** @type {any} */ o) => o.name === focus);
  let y = p, prev = /** @type {any} */ (null);
  for (let start = 0; start < c.operations.length; start += n) {
    const row = c.operations.slice(start, start + n), reverse = (start / n) % 2 === 1;
    for (const [i, op] of row.entries()) {
      const a = place('operation:' + op.name, p + (reverse ? n - i - 1 : i) * (cell + g), y, cell, h);
      if (prev) {
        if (i) wire(prev, a, 'M' + (reverse ? prev.x : prev.x + cell) + ' ' + (y + h / 2) + ' H' + (reverse ? a.x + cell : a.x));
        else {
          const side = reverse ? w - p / 2 : p / 2;
          wire(prev, a, 'M' + (reverse ? prev.x + cell : prev.x) + ' ' + (prev.y + h / 2) + ' H' + side + ' V' + (y + h / 2) + ' H' + (reverse ? a.x + cell : a.x));
        }
      }
      prev = a;
    }
    y += h + g;
    if (selected && row.includes(selected)) {
      const op = parts.find((x) => x.t === 'operation:' + focus), mid = op.x + op.w / 2;
      const sw = Math.min(L.portWidth, (w - 2 * p - g) * 0.31), pw = Math.min(L.callWidth, w - 2 * p - g - sw);
      const right = mid > w / 2, x = Math.max(p, Math.min(w - p - sw - pw - g, mid - (right ? pw + g : 0) - sw / 2));
      const destKey = 'provider:' + (provider || selected.provider), dx = right ? x : x + sw + g, jog = y - g / 2, runs = source.get(destKey)?.kernel;
      // The runtime kernel that runs the provider stands above it, as the full blueprint stands it; the step's wire passes beside it.
      let kern = null;
      if (runs) {
        const kh = source.get('kernel:' + runs).h;
        kern = place('kernel:' + runs, dx, y, pw, kh);
        y += kh + g;
      }
      const slot = place('slot:' + selected.slot, right ? x + pw + g : x, y + (L.callHeight - 36) / 2, sw, 36);
      const dest = place(destKey, dx, y, pw, L.callHeight);
      wire(op, slot, 'M' + mid + ' ' + (op.y + h) + ' V' + jog + ' H' + (slot.x + sw / 2) + ' V' + slot.y, 'call');
      wire(slot, dest, 'M' + (right ? slot.x : slot.x + sw) + ' ' + (y + L.callHeight / 2) + ' H' + (right ? dest.x + pw : dest.x), 'call');
      if (kern) wire(dest, kern, 'M' + (dest.x + pw / 2) + ' ' + dest.y + ' V' + (kern.y + kern.h), 'kernel');
      y += L.callHeight + g;
    }
  }
  return { ...layout, w, h: y - g + p, parts, wires, frames: [], lanes: [] };
}

/** Link the invocations' measured boxes, each to the one that called it, repeated calls to one capability included. @param {HTMLElement} tree */
export function connect(tree) {
  const svg = /** @type {SVGSVGElement} */ (tree.querySelector('svg.lc-links')), base = tree.getBoundingClientRect();
  const boxes = new Map([...tree.querySelectorAll('[data-key]')].map((el) => [/** @type {HTMLElement} */ (el).dataset.key, /** @type {HTMLElement} */ (el)]));
  svg.setAttribute('viewBox', '0 0 ' + base.width + ' ' + base.height);
  svg.querySelectorAll('path[data-parent]').forEach((x) => x.remove());
  for (const [key, el] of boxes) {
    const parent = el.dataset.parent;
    if (!parent || !boxes.has(parent)) continue;
    const a = /** @type {HTMLElement} */ (boxes.get(parent)).getBoundingClientRect(), b = el.getBoundingClientRect();
    const x = a.left - base.left + 10, y = a.bottom - base.top, end = b.left - base.left - 3;
    const edge = document.createElementNS(svg.namespaceURI, 'path');
    edge.dataset.parent = parent;
    edge.dataset.child = key;
    edge.setAttribute('marker-end', 'url(#lc-arrow)');
    edge.setAttribute('d', 'M' + x + ' ' + y + ' V' + (b.top - base.top + b.height / 2) + ' H' + end);
    svg.append(edge);
  }
}
