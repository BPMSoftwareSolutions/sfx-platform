// The page owns the drawing. The imported library applies its SVG changes.
import { setAttrs, translate } from './index.js';

const NS = 'http://www.w3.org/2000/svg';
function make(tag, attrs) {
  const node = document.createElementNS(NS, tag);
  setAttrs(node, attrs);
  return node;
}

const board = make('svg', { width: 940, viewBox: '0 0 760 412', 'aria-label': 'Drawing canvas' });
const frames = make('g', { id: 'containers' });
const loose = make('g', { id: 'shapes' });
const caption = make('text', { x: 20, y: 389, fill: '#344863', 'font-size': 15, 'font-weight': 600 });
const hint = make('text', { x: 740, y: 389, fill: '#526780', 'font-size': 14, 'text-anchor': 'end' });
hint.textContent = 'Drag shapes or containers inside or back out';
board.append(make('rect', { width: 760, height: 412, rx: 14, fill: '#f2f6fb' }),
  make('line', { x1: 18, y1: 362, x2: 742, y2: 362, stroke: '#d3ddea' }), frames, loose, caption, hint);

let selected = null;
let count = 0;
let containers = 0;
let pointer = null;
let offsetX = 0;
let offsetY = 0;
let original = '';
let parent = null;
let over = null;
let previousFill = '';

function select(item) {
  if (selected) selected.setAttribute('stroke', 'none');
  selected = item;
  item.setAttribute('stroke', '#173c68');
  const inside = item.parentElement.getAttribute('data-container');
  caption.textContent = item.getAttribute('data-name') + (inside ? '  /  ' + inside : '  /  Canvas');
}

function place(item, x, y) {
  const nested = item.getAttribute('data-container') && item.parentElement && item.parentElement.getAttribute('data-container');
  item.setAttribute('transform', `translate(${x}, ${y})` + (nested ? ' scale(0.64)' : ''));
}

function makeShape(kind, name) {
  count = count + 1;
  const item = make('g', { 'data-kind': kind, 'data-name': name, cursor: 'grab', 'stroke-width': 3 });
  if (kind === 'Circle') {
    item.append(make('circle', { r: 33, fill: '#ee9556' }));
  } else if (kind === 'Triangle') {
    item.append(make('polygon', { points: '0,-35 38,30 -38,30', fill: '#9875da' }));
  } else if (kind === 'Diamond') {
    item.append(make('polygon', { points: '0,-35 37,0 0,35 -37,0', fill: '#14ad98' }));
  } else {
    item.append(make('rect', { x: -38, y: -29, rx: 8, width: 76, height: 58, fill: 'steelblue' }));
  }
  return item;
}

function full() {
  if (count + containers < 64) return false;
  caption.textContent = 'Drawing full (64 items)';
  return true;
}

function shape(kind) {
  if (full() || pointer !== null) return;
  const item = makeShape(kind, kind + ' ' + (count + 1));
  loose.append(item);
  place(item, 84 + ((count - 1) % 3) * 113, 85 + (Math.floor((count - 1) / 3) % 3) * 94);
  select(item);
}

function makeContainer(name) {
  containers = containers + 1;
  const frame = make('g', { 'data-kind': 'Container', 'data-name': name, 'data-container': name, cursor: 'grab', 'stroke-width': 2 });
  const label = make('text', { x: -127, y: -83, fill: '#315f91', stroke: 'none', 'font-weight': 600, 'font-size': 15 });
  label.textContent = name;
  frame.append(make('rect', { x: -144, y: -110, width: 288, height: 220, rx: 14, fill: '#deebfb' }),
    make('rect', { x: -144, y: -110, width: 288, height: 220, rx: 14, fill: 'none', stroke: '#6b94c4', 'stroke-dasharray': '7 5' }), label);
  return frame;
}

function container() {
  if (full() || pointer !== null) return;
  const frame = makeContainer('Container ' + (containers + 1));
  frames.append(frame);
  place(frame, containers % 2 ? 568 : 188, 152 + ((containers - 1) % 3) * 34);
  select(frame);
}

function start(e) {
  if (pointer !== null || e.button !== 0) return;
  const item = e.target.closest('[data-name]');
  if (!item) return;
  select(item);
  parent = item.parentElement;
  original = item.getAttribute('transform');
  pointer = e.pointerId;
  const matrix = item.getScreenCTM();
  offsetX = (e.clientX - matrix.e) / matrix.a;
  offsetY = (e.clientY - matrix.f) / matrix.d;
  board.setPointerCapture(pointer);
  board.addEventListener('pointermove', drag);
  item.setAttribute('cursor', 'grabbing');
}

function highlight(frame) {
  if (frame === over) return;
  if (over) over.querySelector('rect').setAttribute('fill', previousFill);
  over = frame;
  if (over) {
    const background = over.querySelector('rect');
    previousFill = background.getAttribute('fill');
    background.setAttribute('fill', '#b9e7df');
  }
}

// Four levels fit the canvas. Count the whole moving branch, including its children.
function acceptsGroup(target, scale) {
  if (!target || selected.contains(target)) return false;
  const ratio = target.getScreenCTM().a / scale;
  if (ratio < 0.4) return false;
  if (selected.querySelector(':scope > g > g > g[data-container]')) return false;
  if (ratio < 0.9 && selected.querySelector(':scope > g > g[data-container]')) return false;
  if (ratio < 0.6 && selected.querySelector(':scope > g[data-container]')) return false;
  return true;
}

function drag(e) {
  if (pointer !== e.pointerId) return;
  const box = board.getScreenCTM();
  const x = (e.clientX - box.e) / box.a - offsetX;
  const y = (e.clientY - box.f) / box.d - offsetY;
  const group = selected.getAttribute('data-container');
  loose.append(selected);
  selected.setAttribute('pointer-events', 'none');
  if (group) {
    place(selected, Math.max(148, Math.min(612, x)), Math.max(114, Math.min(248, y)));
  } else {
    place(selected, Math.max(42, Math.min(718, x)), Math.max(39, Math.min(323, y)));
  }
  const hit = document.elementFromPoint(e.clientX, e.clientY);
  const target = hit && board.contains(hit) ? hit.closest('[data-container]') : null;
  highlight(group && !acceptsGroup(target, box.a) ? null : target);
}

function finish(e) {
  if (pointer !== e.pointerId) return;
  board.removeEventListener('pointermove', drag);
  pointer = null;
  if (e.type !== 'pointerup') {
    parent.append(selected);
    selected.setAttribute('transform', original);
  } else if (over) {
    const box = over.getScreenCTM();
    const group = selected.getAttribute('data-container');
    const scale = group ? 0.64 : 1;
    const x = (e.clientX - box.e) / box.a - offsetX * scale;
    const y = (e.clientY - box.f) / box.d - offsetY * scale;
    over.append(selected);
    if (group) place(selected, Math.max(-48, Math.min(48, x)), Math.max(0, Math.min(36, y)));
    else place(selected, Math.max(-102, Math.min(102, x)), Math.max(-32, Math.min(70, y)));
  } else if (selected.parentElement === loose && selected.getAttribute('data-container')) {
    frames.append(selected);
  }
  highlight(null);
  selected.setAttribute('pointer-events', 'inherit');
  selected.setAttribute('cursor', 'grab');
  select(selected);
}

function button(label, action) {
  const b = document.createElement('button');
  b.textContent = label;
  b.addEventListener('click', action);
  document.body.append(b);
}

function nudge() {
  const layer = selected.parentElement;
  const nested = layer !== frames && layer !== loose && selected.getAttribute('data-container');
  const limit = layer === frames ? 612 : layer === loose ? 718 : nested ? 48 : 102;
  const box = layer.getScreenCTM();
  const x = (selected.getScreenCTM().e - box.e) / box.a;
  if (x < limit - 0.001) translate(selected, Math.min(20, limit - x) / (nested ? 0.64 : 1), 0);
}

// Export geometry in parent coordinates so the drawing survives a change of viewport.
export function saveDrawing() {
  if (pointer !== null) return false;
  const rows = [];
  for (const item of board.querySelectorAll('[data-name]')) {
    const box = item.parentElement.getScreenCTM();
    const pos = item.getScreenCTM();
    const x = Math.round((pos.e - box.e) / box.a * 1000) / 1000;
    const y = Math.round((pos.f - box.f) / box.d * 1000) / 1000;
    rows.push([item.getAttribute('data-kind'), item.getAttribute('data-name'),
      item.parentElement.getAttribute('data-container') || '', x, y,
      item.querySelector('rect, circle, polygon').getAttribute('fill'), item === selected]);
  }
  return rows;
}

// The IDE checks the complete list before delivering it in parent-first order.
export function openDrawing(rows) {
  if (pointer !== null) return false;
  count = 0;
  containers = 0;
  frames.replaceChildren();
  loose.replaceChildren();
  selected = null;
  for (const row of rows) {
    const group = row[0] === 'Container';
    const item = group ? makeContainer(row[1]) : makeShape(row[0], row[1]);
    const layer = row[2] ? frames.querySelector('[data-container="' + row[2] + '"]') : group ? frames : loose;
    layer.append(item);
    place(item, row[3], row[4]);
    item.querySelector('rect, circle, polygon').setAttribute('fill', row[5]);
    if (row[6]) select(item);
  }
  return true;
}

button('+ Rectangle', () => shape('Rectangle'));
button('+ Circle', () => shape('Circle'));
button('+ Triangle', () => shape('Triangle'));
button('+ Diamond', () => shape('Diamond'));
button('+ Container', () => container());
button('Paint it red', () => setAttrs(selected.querySelector('rect, circle, polygon'), { fill: 'red' }));
button('Move right', nudge);
board.addEventListener('pointerdown', start);
board.addEventListener('pointerup', finish);
board.addEventListener('pointercancel', finish);
board.addEventListener('lostpointercapture', finish);
document.body.append(board);
container();
shape('Rectangle');
shape('Circle');
shape('Diamond');
select(loose.querySelector('[data-name]'));
