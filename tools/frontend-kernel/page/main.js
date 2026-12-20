// One shape and two controls, wired to the library the way its README uses it: by selector.
import { setAttrs, translate } from './index.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = document.createElementNS(NS, 'svg');
setAttrs(svg, { width: 240, height: 160 });
const rect = document.createElementNS(NS, 'rect');
setAttrs(rect, { id: 'shape', x: 20, y: 20, width: 60, height: 40, fill: 'steelblue' });
svg.append(rect);

const red = document.createElement('button');
red.textContent = 'Paint it red';
red.addEventListener('click', () => setAttrs('#shape', { fill: 'red' }));

const right = document.createElement('button');
right.textContent = 'Move right';
right.addEventListener('click', () => translate('#shape', 20, 0));

document.body.append(svg, red, right);
