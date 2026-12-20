// The page project profile is deliberately smaller than the profile of installed controllers.
const allowed = {
  bind: null, raise: null, take: null, keep: null, record: null, each: null, import: null,
  global: ['document'], read: ['body', 0, 1], write: ['textContent'], operate: ['typeof'],
  static: ['Object.entries', 'String'],
  method: ['createElement', 'createElementNS', 'append', 'querySelector', 'getAttribute', 'setAttribute', 'trim', 'addEventListener'],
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
  'rx', 'ry', 'd', 'points', 'fill', 'opacity', 'stroke', 'stroke-width', 'transform', 'role', 'aria-label']);
const plain = value => ['string', 'number', 'boolean'].includes(typeof value);

export function pagePolicy(win) {
  const doc = win.document;
  const element = node => node instanceof win.Element && (node === doc.body ||
    (node.namespaceURI === svg ? shapes.has(node.localName) : node.localName === 'button'));
  let remaining = 4096;
  function check(q, decode, unpack, listeners) {
    if (--remaining < 0 || !accepts(q)) throw Error('PAGE_OPERATION');
    if (q.action === 'read') {
      const node = decode(q.receiver);
      if (q.name === 'body' ? node !== doc : !Array.isArray(node)) throw Error('PAGE_READ');
    }
    if (q.action === 'write' && (!element(decode(q.receiver)) || !plain(decode(q.value)))) throw Error('PAGE_WRITE');
    if (q.action !== 'method') return;
    const node = decode(q.receiver), args = unpack(q.args), [a, b] = args;
    if (node === doc) {
      if (q.name === 'createElement' && args.length === 1 && a === 'button') return;
      if (q.name === 'createElementNS' && args.length === 2 && a === svg && shapes.has(b)) return;
      if (q.name === 'querySelector' && args.length === 1 && typeof a === 'string') return;
    }
    if (typeof node === 'string' && q.name === 'trim' && !args.length) return;
    if (element(node)) {
      if (q.name === 'append' && args.every(element)) return;
      if (q.name === 'addEventListener' && args.length === 2 && a === 'click' && listeners.has(b)) return;
      if (q.name === 'getAttribute' && args.length === 1 && typeof a === 'string') return;
      if (q.name === 'setAttribute' && args.length === 2 && (attrs.has(a) || (typeof a === 'string' && /^data-[a-z0-9-]+$/.test(a))) && plain(b) &&
          (!['stroke', 'fill'].includes(a) || /^(?:[a-z]+|#[0-9a-f]{3,8})$/i.test(String(b)))) return;
    }
    throw Error('PAGE_METHOD');
  }
  return { check, reset() { remaining = 4096; }, registry: { globals: allowed.global, statics: allowed.static } };
}
