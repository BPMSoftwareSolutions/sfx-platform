// The page project profile is deliberately smaller than the profile of installed controllers.
const pointerFields = ['button', 'pointerId', 'clientX', 'clientY', 'target', 'type'];
const matrixFields = ['a', 'd', 'e', 'f'];
export const pageEvents = ['click', 'pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture'];
const allowed = {
  bind: null, raise: null, take: null, keep: null, list: null, record: null, each: null, import: null,
  global: ['document', 'location', 'globalThis'],
  read: ['body', 0, 1, 2, 3, 4, 5, 6, 'parentElement', 'detail', 'visibilityState', ...pointerFields, ...matrixFields],
  write: ['textContent'], operate: ['typeof', '+', '-', '*', '/', '%', '<'],
  static: ['Object.entries', 'String', 'Math.min', 'Math.max', 'Math.floor', 'Math.round', 'document.getElementById'],
  method: ['createElement', 'createElementNS', 'push', 'querySelectorAll', 'replaceChildren', 'append', 'querySelector', 'getAttribute', 'setAttribute', 'trim',
    'addEventListener', 'removeEventListener', 'closest', 'getScreenCTM', 'setPointerCapture', 'elementFromPoint', 'contains', 'showModal', 'close', 'reload'],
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
// A wait has nothing to decide: what it waits for was asked by an earlier step.
export const waitRequest = {
  type: 'object', required: ['operation', 'body'], additionalProperties: false,
  properties: { operation: { const: 'await' }, body: { type: 'object', required: ['action', 'value'], additionalProperties: false,
    properties: { action: { const: 'await' }, value: {}, catch: { const: true } } } },
};

/**
 * The steps of a circuit that the frame does not run, in order. Two kinds of name are the page's own, so they are followed to where they came
 * from: a field of what an event carries, and a library the page expects the browser to hold.
 * @param {any} source @param {(name: string) => boolean} [owns] whether the browser itself has that name
 */
export function refusedSteps(source, owns = name => typeof window !== 'undefined' && name in window) {
  const came = new Map(), from = x => typeof x?.path === 'string' ? came.get(x.path) : undefined;
  return source.steps.filter(({ name, provider, expression }) => {
    if (!provider) return false;
    const q = expression?.fields, answer = kind => { came.set(name + '.value.item', kind); return false; };
    if (provider === 'exchange') return q?.operation !== 'await' || q.body?.fields?.action !== 'await';
    if (provider !== 'embody') return true;
    const on = from(q?.receiver);
    if (q?.action === 'global' && q.name === 'globalThis') return answer('page');
    if (q?.action === 'read' && typeof q.name === 'string') {
      if (q.name === 'detail') return answer('detail');
      if (on === 'detail') return false;
      if (on === 'page') return owns(q.name) || answer('library');
    }
    if (q?.action === 'method' && on === 'library') return typeof q.name !== 'string';
    return !accepts(q);
  });
}
const svg = 'http://www.w3.org/2000/svg';
const shapes = new Set(['svg', 'g', 'rect', 'circle', 'ellipse', 'path', 'line', 'polyline', 'polygon', 'text']);
const attrs = new Set(['id', 'class', 'width', 'height', 'viewBox', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r',
  'rx', 'ry', 'd', 'points', 'fill', 'opacity', 'stroke', 'stroke-width', 'transform', 'role', 'aria-label',
  'stroke-dasharray', 'cursor', 'pointer-events', 'font-weight', 'font-size', 'text-anchor']);
const plain = value => ['string', 'number', 'boolean'].includes(typeof value);
// What a page's own markup may bring: words and boxes, and the controls a person presses. Nothing that loads, submits or runs.
const markup = new Set(['dialog', 'div', 'span', 'p', 'br', 'hr', 'button', 'label', 'output', 'progress', 'section', 'header', 'footer', 'main', 'nav', 'article', 'aside',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'strong', 'em', 'b', 'i', 'small', 'code', 'pre', 'table', 'thead', 'tbody', 'tr', 'th', 'td']);
const carried = name => ['id', 'class', 'role', 'title', 'hidden', 'type', 'for', 'open', 'disabled'].includes(name) || /^(?:data|aria)-[a-z0-9-]+$/.test(name);
// A page names its own events with a hyphen, which no event of the browser has.
const ownEvent = name => typeof name === 'string' && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/.test(name);

export function pagePolicy(win) {
  const doc = win.document;
  const placed = new WeakSet(), details = new WeakSet(), libraries = new Map();
  const element = node => node instanceof win.Element && (node === doc.body || placed.has(node) ||
    (node.namespaceURI === svg ? shapes.has(node.localName) : node.localName === 'button'));
  // What a case hands over and what the page asked for: the answers a library gives, every ask in order, what is listened for, what was refused.
  let answers = {}, asked = [], refusal = null;
  const listening = new Map();
  const refuse = (code, name) => { refusal ??= code + (name === undefined ? '' : ' ' + String(name)); throw Error(code); };
  const ask = name => {
    asked.push(name);
    if (!Object.hasOwn(answers, name)) refuse('NO_ANSWER', name);
    if (Object.hasOwn(answers[name], 'throws')) throw Error(answers[name].throws);
    return answers[name].value;
  };
  const location = Object.freeze({ reload: () => { asked.push('location.reload'); } });
  const library = name => {
    if (!libraries.has(name)) libraries.set(name, new Proxy({}, { get: (_, method) => typeof method === 'string' ? () => ask(name + '.' + method) : undefined }));
    return libraries.get(name);
  };
  // The page's window: the browser's own, but for its address and the libraries the case answers for.
  const page = new Proxy(win, { get: (at, name) => name === 'location' ? location
    : typeof name === 'string' && !(name in at) && Object.keys(answers).some(k => k.startsWith(name + '.')) ? library(name) : Reflect.get(at, name, at) });
  const target = node => node === doc ? 'document' : node.id ? '#' + node.id : node.localName;
  let remaining = 4096;
  let pressed = null;
  const graphic = node => element(node) && node.namespaceURI === svg;
  function readable(node, name) {
    if (name === 'body' || name === 'visibilityState') return node === doc;
    if (name === 'detail') return !!win.CustomEvent && node instanceof win.CustomEvent;
    if (Number.isInteger(name)) return Array.isArray(node);
    if (name === 'parentElement') return graphic(node) && element(node.parentElement);
    if (pointerFields.includes(name)) return node instanceof win.PointerEvent && graphic(node.target);
    if (matrixFields.includes(name)) return node instanceof win.DOMMatrixReadOnly ||
      (win.SVGMatrix && node instanceof win.SVGMatrix);
    return false;
  }
  function check(q, decode, unpack, listeners) {
    if (--remaining < 0) refuse('PAGE_OPERATION', q?.name);
    const on = ['read', 'method'].includes(q?.action) ? decode(q.receiver) : undefined;
    if (q?.action === 'read' && typeof q.name === 'string') {
      // Reading a missing element is the page's own error, not a refusal.
      if (on == null) return;
      if (details.has(on) && (!(q.name in on) || Object.hasOwn(on, q.name))) return;
      if (on === page && !(q.name in win)) return;
    }
    if (q?.action === 'method' && (on == null || [...libraries.values()].includes(on))) return;
    if (!accepts(q)) refuse('PAGE_OPERATION', q?.name);
    if (q.action === 'read' && !readable(on, q.name)) refuse('PAGE_READ', q.name);
    if (q.action === 'write' && (!element(decode(q.receiver)) || !plain(decode(q.value)))) refuse('PAGE_WRITE', q.name);
    if (q.action !== 'method') return;
    const node = on, args = unpack(q.args), [a, b] = args;
    if (node === location && q.name === 'reload' && !args.length) return;
    if (['addEventListener', 'removeEventListener'].includes(q.name) && args.length === 2 && listeners.has(b) &&
        (node === doc ? a === 'visibilitychange' || ownEvent(a) : element(node) && (ownEvent(a) || pageEvents.includes(a) && (a === 'click' || graphic(node))))) {
      const key = a + ' ' + target(node), had = listening.get(key) ?? new Set();
      had[q.name === 'addEventListener' ? 'add' : 'delete'](b);
      listening.set(key, had);
      return;
    }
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
      if (['showModal', 'close'].includes(q.name) && !args.length && win.HTMLDialogElement && node instanceof win.HTMLDialogElement) return;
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
    refuse('PAGE_METHOD', q.name);
  }
  function reset(event, items = 0) {
    // Only an explicit restore (project-page.js) can supply additional, checked records.
    remaining = 4096 + 256 * Math.min(items, 64);
    pressed = event?.type === 'pointerdown' && graphic(event.target) ? event.pointerId : null;
  }
  /** Draw the markup the page came with, before its code runs: its elements, their names and their words. @param {string} text */
  function place(text) {
    const copy = from => {
      if (from.nodeType === 3) return doc.createTextNode(from.data);
      if (from.nodeType !== 1 || !markup.has(from.localName)) return null;
      const to = doc.createElement(from.localName);
      placed.add(to);
      for (const { name, value } of from.attributes) if (carried(name)) to.setAttribute(name, value);
      to.append(...[...from.childNodes].map(copy).filter(Boolean));
      return to;
    };
    doc.body.append(...[...new win.DOMParser().parseFromString(text, 'text/html').body.childNodes].map(copy).filter(Boolean));
  }
  /** What an event carries, from the case that raises it. @param {any} value */
  const carry = value => { const own = Object.assign(Object.create(null), value); details.add(own); return own; };
  /** The answers a library gives from here on. @param {any} said */
  const answerWith = said => { answers = said ?? {}; asked = []; };
  const heard = () => [...listening].filter(([, on]) => on.size).map(([key]) => { const [event, ...on] = key.split(' '); return { event, on: on.join(' ') }; });
  return { check, reset, place, carry, answerWith, page, asked: () => [...asked], heard, refusal: () => refusal,
    registry: { globals: allowed.global, statics: allowed.static } };
}
