// @ts-check
// Only the steps reached by this verification join its estate. The recorded
// list can include later calls that a changed or failed fixture never makes.
import { estateGrid } from './estate-grid.js';
import { fill } from './model.js';

/** @param {any} root */
export function fixtureJourney(root) {
  const cards = new Map(), links = new Map(), runs = new Set();
  const state = { cards, links, runs, active: root, link: '', returning: false, step: '', revision: 0 };
  /** @param {any} drawing @param {any} [frame] */
  function visit(drawing, frame) {
    const { cap } = drawing;
    const { step, caller, returning } = frame ?? {};
    if (!cards.has(cap)) {
      cards.set(cap, { drawing, count: 0 });
      state.revision++;
    }
    const card = cards.get(cap);
    card.drawing = state.active = drawing;
    state.step = step?.operation ?? step?.path[0] ?? '';
    state.returning = !!returning;
    state.link = '';
    if (!step) return;
    const occurrence = step.invocation ?? root;
    if (!runs.has(occurrence)) {
      runs.add(occurrence);
      card.count++;
    }
    if (!caller?.capability || caller.invocation === step.invocation || !cards.has(caller.capability)) return;
    const from = caller.capability, by = caller.operation;
    state.link = JSON.stringify([from, by, cap]);
    if (!links.has(state.link)) {
      links.set(state.link, { from, by, to: cap });
      state.revision++;
    }
  }
  visit(root);
  return { state, visit };
}

/** @param {string} tag @param {Record<string, string|number>} attrs @param {string} [text] */
function element(tag, attrs, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  if (text) node.textContent = text;
  return node;
}

/** Keep the mounted scenario SVGs. Switching view just moves them between
 * their chip and the canvas, so the same trace, cancellation and provider
 * lights survive a switch. The camera frames the grid only when it changes.
 * @param {Element} canvas @param {any} root @param {any} G @param {any} words
 * @param {(reset:boolean)=>void} frame @param {boolean} estate */
export function fixtureDisplay(canvas, root, G, words, frame, estate) {
  const C = G.chip, body = C.width - 2 * C.pad, height = G.body + C.head + C.foot + C.pad;
  const map = element('svg', { class: 'estate fixture-estate', role: 'group', 'aria-label': words.estate });
  const tiles = new Map(), edges = new Map();
  let journey = fixtureJourney(root), revision = -1, visible = root;
  canvas.append(map);
  const total = element('text', { x: G.edge, y: G.head, class: 'fx-total' });

  // Park a previously reached scenario without detaching its live trace.
  function hide(/** @type {any} */ drawing) {
    drawing.svg.setAttribute('hidden', '');
    if (drawing.svg.parentNode !== canvas) canvas.append(drawing.svg);
  }
  function layout() {
    const { cards, links } = journey.state;
    const grid = estateGrid(G, [...cards.keys()], () => ({ h: height }), links);
    map.setAttribute('width', String(grid.width));
    map.setAttribute('height', String(grid.height));
    const marker = element('marker', { id: 'fixture-arrow', viewBox: '0 0 10 10', refX: 9, refY: 5,
      markerWidth: 6, markerHeight: 6, orient: 'auto' });
    marker.append(element('path', { d: 'M0 0 L10 5 L0 10 Z', class: 'arrow-head' }));
    map.replaceChildren(marker, total);
    tiles.clear();
    edges.clear();
    for (const cap of cards.keys()) {
      const { r, c } = grid.at(cap), x = grid.colX(c), y = grid.rowTop(r);
      const chip = element('g', { class: 'chip', transform: `translate(${x} ${y})`, role: 'group', 'aria-label': cap });
      const plate = element('g', {});
      const name = element('text', { x: C.pad, y: C.head, class: 'chip-name' }, cap);
      const count = element('text', { x: C.width - C.pad, y: C.head, 'text-anchor': 'end', class: 'chip-n' });
      const label = element('text', { x: C.pad, y: height - C.pad, class: 'chip-end' });
      chip.append(element('title', {}, cap), element('rect', { class: 'chip-box', width: C.width, height, rx: C.rx }),
        name, count, plate, label);
      map.append(chip);
      tiles.set(cap, { x, y, chip, plate, count, label });
    }
    const pins = new Map();
    for (const [key, { from, to, by }] of links) {
      const a = tiles.get(from), b = tiles.get(to), { yl, xl } = grid.lane(from, to);
      const n = pins.get(from) ?? 0;
      pins.set(from, n + 1);
      const sx = a.x + G.pin.inset + (n + 1) * (C.width - 2 * G.pin.inset) /
        (1 + [...links.values()].filter(l => l.from === from).length);
      const line = element('path', { class: 'inv', 'marker-end': 'url(#fixture-arrow)',
        d: `M${sx} ${a.y}V${yl}H${xl}V${b.y + height / 2}H${b.x - 3}` });
      line.append(element('title', {}, from + ' › ' + by + ' → ' + to));
      map.append(line, element('circle', { class: 'pin', cx: sx, cy: a.y, r: G.pin.width }));
      edges.set(key, line);
    }
    revision = journey.state.revision;
  }

  function paint(reset = false) {
    const { state } = journey;
    const { active, cards, links, runs, step } = state;
    map.toggleAttribute('hidden', !estate);
    if (!estate) {
      if (reset || visible !== active) {
        hide(visible);
        canvas.append(active.svg);
        active.svg.removeAttribute('hidden');
        frame(true);
      }
      visible = active;
      return;
    }
    const changed = revision !== state.revision;
    if (changed) layout();
    const title = cards.size === 1 ? words.one + ' · ' + (!runs.size ? words.ready : runs.size === 1 ? words.once : fill(words.visits, { n: runs.size }))
      : fill(words.totals, { count: cards.size, runs: runs.size });
    if (total.textContent !== title) total.textContent = title;
    for (const [cap, { drawing, count }] of cards) {
      const { chip, plate, label, count: visits } = tiles.get(cap);
      if (drawing.svg.parentNode !== plate) {
        const w = Number(drawing.svg.getAttribute('width')), h = Number(drawing.svg.getAttribute('height'));
        const scale = Math.min(body / w, G.body / h);
        drawing.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
        drawing.svg.removeAttribute('hidden');
        plate.setAttribute('transform', `translate(${(C.width - w * scale) / 2} ${C.head + C.pad + (G.body - h * scale) / 2}) scale(${scale})`);
        plate.append(drawing.svg);
      }
      const here = drawing === active && !!step;
      chip.classList.toggle('is-on', here);
      const n = !count ? '' : count === 1 ? words.once : fill(words.visits, { n: count });
      const caption = here ? words.here + ' · ' + drawing.scenario + ' › ' + step : drawing.scenario;
      if (visits.textContent !== n) visits.textContent = n;
      if (label.textContent !== caption) label.textContent = caption;
    }
    for (const key of links.keys()) {
      const edge = edges.get(key);
      edge.classList.toggle('is-on', key === state.link);
      edge.classList.toggle('is-return', key === state.link && state.returning);
    }
    visible = active;
    if (reset || changed) frame(reset);
  }

  function park() {
    for (const { drawing } of journey.state.cards.values()) hide(drawing);
    map.replaceChildren();
    revision = -1;
  }
  paint(true);
  return {
    /** @param {any} drawing @param {any} [position] */
    show(drawing, position) {
      const prior = journey.state.cards.get(drawing.cap)?.drawing;
      if (prior && prior !== drawing) hide(prior);
      journey.visit(drawing, position);
      paint();
      return drawing.svg;
    },
    setEstate(/** @type {boolean} */ on) {
      if (estate === on) return;
      park();
      estate = on;
      paint(true);
    },
    finish() {
      journey.state.step = journey.state.link = '';
      paint();
    },
    reset() {
      park();
      journey = fixtureJourney(root);
      paint(true);
    },
  };
}
