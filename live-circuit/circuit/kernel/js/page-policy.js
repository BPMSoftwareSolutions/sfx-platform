// The page project profile is deliberately smaller than the profile of installed controllers.
const pointerFields = ['button', 'pointerId', 'clientX', 'clientY', 'target', 'type'];
const matrixFields = ['a', 'd', 'e', 'f'];
export const pageEvents = ['click', 'pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture'];
const allowed = {
  bind: null, raise: null, take: null, keep: null, list: null, record: null, each: null, import: null,
  global: ['document'], read: ['body', 0, 1, 2, 3, 4, 5, 6, 'parentElement', ...pointerFields, ...matrixFields],
  write: ['textContent'], operate: ['typeof', '+', '-', '*', '/', '%', '<'],
  static: ['Object.entries', 'String', 'Math.min', 'Math.max', 'Math.floor', 'Math.round'],
  method: ['createElement', 'createElementNS', 'push', 'querySelectorAll', 'replaceChildren', 'append', 'querySelector', 'getAttribute', 'setAttribute', 'trim',
    'addEventListener', 'removeEventListener', 'closest', 'getScreenCTM', 'setPointerCapture', 'elementFromPoint', 'contains'],
};
export const projectRequest = {
  type: 'object', required: ['action'], additionalProperties: false,
  properties: {
    action: { enum: Object.keys(allowed) }, args: { type: 'array' }, name: { type: ['string', 'integer'] },
    captures: { type: 'object' }, port: { type: 'string' }, parts: { type: 'array' }, optional: { type: 'boolean' },
    receiver: {}, value: {}, list: {}, handler: {}, catch: { const: true }, exits: { const: true },
  },
};
export const accepts = q => !!q && typeof q.action === 'string' && Object.hasOwn(allowed, q.action)
  && (!allowed[q.action] || allowed[q.action].includes(q.name)) && !q.waits;

const svg = 'http://www.w3.org/2000/svg';
const shapes = new Set(['svg', 'g', 'rect', 'circle', 'ellipse', 'path', 'line', 'polyline', 'polygon', 'text']);
const attrs = new Set(['id', 'class', 'width', 'height', 'viewBox', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r',
  'rx', 'ry', 'd', 'points', 'fill', 'opacity', 'stroke', 'stroke-width', 'transform', 'role', 'aria-label',
  'stroke-dasharray', 'cursor', 'pointer-events', 'font-weight', 'font-size', 'text-anchor']);
const plain = value => ['string', 'number', 'boolean'].includes(typeof value);

export function pagePolicy(win) {
  const doc = win.document;
  const element = node => node instanceof win.Element && (node === doc.body ||
    (node.namespaceURI === svg ? shapes.has(node.localName) : node.localName === 'button'));
  let remaining = 4096;
  let pressed = null;
  const graphic = node => element(node) && node.namespaceURI === svg;
  function readable(node, name) {
    if (name === 'body') return node === doc;
    if (Number.isInteger(name)) return Array.isArray(node);
    if (name === 'parentElement') return graphic(node) && element(node.parentElement);
    if (pointerFields.includes(name)) return node instanceof win.PointerEvent && graphic(node.target);
    if (matrixFields.includes(name)) return node instanceof win.DOMMatrixReadOnly ||
      (win.SVGMatrix && node instanceof win.SVGMatrix);
    return false;
  }
  function check(q, decode, unpack, listeners) {
    if (--remaining < 0 || !accepts(q)) throw Error('PAGE_OPERATION');
    if (q.action === 'read') {
      const node = decode(q.receiver);
      if (!readable(node, q.name)) throw Error('PAGE_READ');
    }
    if (q.action === 'write' && (!element(decode(q.receiver)) || !plain(decode(q.value)))) throw Error('PAGE_WRITE');
    if (q.action !== 'method') return;
    const node = decode(q.receiver), args = unpack(q.args), [a, b] = args;
    if (node === doc) {
      if (q.name === 'createElement' && args.length === 1 && a === 'button') return;
      if (q.name === 'createElementNS' && args.length === 2 && a === svg && shapes.has(b)) return;
      if (q.name === 'querySelector' && args.length === 1 && typeof a === 'string') return;
      if (q.name === 'elementFromPoint' && args.length === 2 && args.every(Number.isFinite)) return;
    }
    if (Array.isArray(node) && q.name === 'push' && args.length === 1 && Array.isArray(a) && a.every(plain)) return;
    if (typeof node === 'string' && q.name === 'trim' && !args.length) return;
    if (element(node)) {
      if (q.name === 'append' && args.every(element)) return;
      if (['addEventListener','removeEventListener'].includes(q.name) && args.length === 2 &&
          pageEvents.includes(a) && (a === 'click' || graphic(node)) && listeners.has(b)) return;
      if (graphic(node)) {
        if (q.name === 'replaceChildren' && node.localName === 'g' && !args.length) return;
        if (q.name === 'querySelectorAll' && args.length === 1 && typeof a === 'string') return;
        if (q.name === 'setPointerCapture' && args.length === 1 && Number.isInteger(a) && pressed === a) return;
        if (q.name === 'getScreenCTM' && !args.length && node instanceof win.SVGGraphicsElement) return;
        if (q.name === 'contains' && args.length === 1 && a instanceof win.Element) return;
        if (['closest','querySelector'].includes(q.name) && args.length === 1 && typeof a === 'string') return;
      }
      if (q.name === 'getAttribute' && args.length === 1 && typeof a === 'string') return;
      if (q.name === 'setAttribute' && args.length === 2 && (attrs.has(a) || (typeof a === 'string' && /^data-[a-z0-9-]+$/.test(a))) && plain(b) &&
          (a !== 'cursor' || ['auto','default','pointer','grab','grabbing','move'].includes(b)) &&
          (!['stroke', 'fill'].includes(a) || /^(?:[a-z]+|#[0-9a-f]{3,8})$/i.test(String(b)))) return;
    }
    throw Error('PAGE_METHOD');
  }
  function reset(event, items = 0) {
    // Only an explicit restore (project-page.js) can supply additional, checked records.
    remaining = 4096 + 256 * Math.min(items, 64);
    pressed = event?.type === 'pointerdown' && graphic(event.target) ? event.pointerId : null;
  }
  return { check, reset, registry: { globals: allowed.global, statics: allowed.static } };
}
