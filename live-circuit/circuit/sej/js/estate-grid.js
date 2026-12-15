// @ts-check
// The same chip positions and separate routing lanes in the console and in
// fixture playback. Inputs are the capabilities and calls reached so far.
/** @param {any} G @param {string[]} caps @param {(cap:string)=>{h:number}} sizeOf
 * @param {Map<string,{from:string,to:string}>} pairs */
export function estateGrid(G, caps, sizeOf, pairs) {
  const C = G.chip, Pn = G.pin;
  // As many columns as make the grid nearest the screen's shape (grid aspect).
  const shapeOf = (/** @type {number} */ n) => {
    const rh = Array.from({ length: Math.ceil(caps.length / n) }, (_, r) => Math.max(...caps.slice(r * n, r * n + n).map((c) => sizeOf(c).h)) + G.grid.gapY + Pn.length);
    return Math.abs(Math.log((n * (C.width + G.grid.gapX)) / rh.reduce((a, b) => a + b, 0) / G.grid.aspect));
  };
  const cols = Array.from({ length: caps.length }, (_, n) => n + 1).reduce((best, n) => (shapeOf(n) < shapeOf(best) ? n : best), 1), rows = Math.ceil(caps.length / cols);
  const at = (/** @type {string} */ c) => { const i = caps.indexOf(c); return { r: Math.floor(i / cols), c: i % cols }; };
  const hLanes = Array(rows).fill(0), vLanes = Array(cols).fill(0);
  for (const p of pairs.values()) { hLanes[at(p.from).r]++; vLanes[at(p.to).c]++; }
  const gutH = hLanes.map((n) => Math.max(G.grid.gapY, Pn.length + (n + 1) * G.grid.lane + 10));
  const gutV = vLanes.map((n) => Math.max(G.grid.gapX, (n + 1) * G.grid.lane + 10));
  const colX = (/** @type {number} */ c) => G.edge + gutV.slice(0, c + 1).reduce((a, b) => a + b, 0) + c * C.width;
  const rowHeight = Array.from({ length: rows }, (_, r) => Math.max(...caps.slice(r * cols, r * cols + cols).map((c) => sizeOf(c).h)));
  const rowTop = (/** @type {number} */ r) => G.top + gutH.slice(0, r + 1).reduce((a, b) => a + b, 0) + rowHeight.slice(0, r).reduce((a, b) => a + b + Pn.length, 0);
  const width = colX(cols - 1) + C.width + G.edge, height = rowTop(rows - 1) + rowHeight[rows - 1] + Pn.length + G.edge;
  const hUsed = Array(rows).fill(0), vUsed = Array(cols).fill(0);
  function lane(/** @type {string} */ from, /** @type {string} */ to) {
    const ra = at(from).r, cb = at(to).c;
    return { yl: rowTop(ra) - Pn.length - G.grid.lane * (1 + hUsed[ra]++),
      xl: colX(cb) - G.grid.lane * (1 + vUsed[cb]++) };
  }
  return { width, height, at, colX, rowTop, lane };
}
