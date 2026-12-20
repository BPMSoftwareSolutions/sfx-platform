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
hint.textContent = 'Drag shapes into a container or back out';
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
  item.setAttribute('transform', `translate(${x}, ${y})`);
}

function shape(kind) {
  count = count + 1;
  const item = make('g', { 'data-name': kind + ' ' + count, cursor: 'grab', 'stroke-width': 3 });
  if (kind === 'Circle') {
    item.append(make('circle', { r: 33, fill: '#ee9556' }));
  } else if (kind === 'Triangle') {
    item.append(make('polygon', { points: '0,-35 38,30 -38,30', fill: '#9875da' }));
  } else if (kind === 'Diamond') {
    item.append(make('polygon', { points: '0,-35 37,0 0,35 -37,0', fill: '#14ad98' }));
  } else {
    item.append(make('rect', { x: -38, y: -29, rx: 8, width: 76, height: 58, fill: 'steelblue' }));
  }
  place(item, 84 + ((count - 1) % 3) * 113, 85 + (Math.floor((count - 1) / 3) % 3) * 94);
  loose.append(item);
  select(item);
}

function container() {
  containers = containers + 1;
  const name = 'Container ' + containers;
  const frame = make('g', { 'data-name': name, 'data-container': name, cursor: 'grab', 'stroke-width': 2 });
  const label = make('text', { x: -127, y: -83, fill: '#315f91', stroke: 'none', 'font-weight': 600, 'font-size': 15 });
  label.textContent = name;
  frame.append(make('rect', { x: -144, y: -110, width: 288, height: 220, rx: 14, fill: '#deebfb' }),
    make('rect', { x: -144, y: -110, width: 288, height: 220, rx: 14, fill: 'none', stroke: '#6b94c4', 'stroke-dasharray': '7 5' }), label);
  place(frame, containers % 2 ? 568 : 188, 152 + ((containers - 1) % 3) * 34);
  frames.append(frame);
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
  offsetX = e.clientX - matrix.e;
  offsetY = e.clientY - matrix.f;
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

function drag(e) {
  if (pointer !== e.pointerId) return;
  const box = board.getScreenCTM();
  const x = (e.clientX - offsetX - box.e) / box.a;
  const y = (e.clientY - offsetY - box.f) / box.d;
  if (selected.getAttribute('data-container')) {
    frames.append(selected);
    place(selected, Math.max(148, Math.min(612, x)), Math.max(114, Math.min(248, y)));
  } else {
    loose.append(selected);
    selected.setAttribute('pointer-events', 'none');
    place(selected, Math.max(42, Math.min(718, x)), Math.max(39, Math.min(323, y)));
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    highlight(hit && board.contains(hit) ? hit.closest('[data-container]') : null);
  }
}

function finish(e) {
  if (pointer !== e.pointerId) return;
  board.removeEventListener('pointermove', drag);
  pointer = null;
  if (e.type !== 'pointerup') {
    parent.append(selected);
    selected.setAttribute('transform', original);
  } else if (over) {
    const pos = selected.getScreenCTM();
    const box = over.getScreenCTM();
    over.append(selected);
    place(selected, Math.max(-102, Math.min(102, (pos.e - box.e) / box.a)),
      Math.max(-32, Math.min(70, (pos.f - box.f) / box.d)));
  }
  highlight(null);
  selected.setAttribute('pointer-events', 'auto');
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
  const limit = layer === frames ? 612 : layer === loose ? 718 : 102;
  const box = layer.getScreenCTM();
  const x = (selected.getScreenCTM().e - box.e) / box.a;
  if (x < limit - 0.001) translate(selected, Math.min(20, limit - x), 0);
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
