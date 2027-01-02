// @ts-check
/**
 * The frontend kernel's host providers: what only a browser can do, each a provider of the kernel with its own
 * port and contract (data/kernel.json `hosts`), resolved through its profile and loaded by the digest of this file. The kernel is opaque to
 * all of it: it hands a host its request and is handed its answer. The two scenes the owner tries first call three of them; the rest are
 * declared in data/kernel.json with their contracts, and each is written here with the first use case that calls it.
 *
 *   embody   { region, view }            draws a view tree into a region of the page, in place (an element kept where its tag stays), and
 *                                        binds each element's `on` to the port it names: a browser event becomes that port's event, with the
 *                                        data the view gave it and the element properties it asks to read. → { drawn, digest }
 *   clock    { read: "now" }             the time, handed to the scenario that asks for it.                  → { now }
 *   timer    { set: { port, after } }    the port raised after that many milliseconds.                       → { id }
 *            { clear: id | null }        a timer set earlier, cleared.                                       → { cleared }
 *   walk     { address, ready, presses,   another page of this application, opened in a window beside this one where the person watches
 *              settle, browser }          it, its controls pressed, its fields filled and its files read in order, and what it then offers
 *                                         read back after each. Same origin only, and only the browser this page is already in.
 *                                                                    → { answered, ready, at, opened, steps, code, ranIn }
 *
 *   import { hostsOf } from './hosts.js';   hostsOf(document) → { embody, clock, timer, walk }
 */
import { sha256, canonical } from '../../sej/js/declaration.js';
import { walkOffering, walkStep, upOn, waitFor } from './walking.js';
import K from '../data/kernel.json' with { type: 'json' };

/** An independent region for an exported part of a view. @param {string} tag */
export const regionOf = tag => document.createElement(tag);

/** Resolve an existing region at call time. @param {string} id */
export const regionById = id => document.getElementById(id);

const SVG = 'http://www.w3.org/2000/svg';
const { embody: drawing, address: routing, exchange: transport } = Object.fromEntries(
  K.hosts.filter(host => 'bindings' in host).map(host => [host.id, host.bindings]),
);
const CIRCUIT = new URL('../../', import.meta.url);

/** Only paths and export names from the host's registered contract reach this loader.
 * @param {{ path: string, exports: string[] }} binding */
async function load(binding) {
  if (!/^[a-z][a-z0-9-]*(\/[a-z][a-z0-9-]*)*\.m?js$/.test(binding.path)) throw Error('Unsupported client module');
  const source = await import(new URL(binding.path, CIRCUIT).href);
  return Object.fromEntries(binding.exports.map(name => {
    if (!Object.hasOwn(source, name)) throw Error('Missing client export');
    return [name, source[name]];
  }));
}

/** @param {Record<string, any>} entries @param {string} key */
const own = (entries, key) => Object.hasOwn(entries, key) ? entries[key] : undefined;

/** @param {Document} doc @param {Record<string, Record<string, Function>>} [bindings]
 * @param {{ part?: boolean, signal?: AbortSignal, hold?: (task: Promise<any>) => void }} [mount] */
export function hostsOf(doc, bindings = {}, mount = {}) {
  /** @type {WeakMap<Element, any>} what each drawn element binds */
  const bound = new WeakMap();
  /** @type {WeakSet<Element>} the regions already heard */
  const heard = new WeakSet();

  /** A view node made an element or a text. @param {any} n @param {boolean} svg */
  const make = (n, svg) => {
    if (typeof n === 'string') return doc.createTextNode(n);
    const inSvg = svg || n.tag === 'svg';
    const el = inSvg ? doc.createElementNS(SVG, n.tag) : doc.createElement(n.tag);
    fill(el, n, inSvg);
    return el;
  };
  /** An element brought to its node: its attributes in the node's order, its text or its children, what it binds. @param {Element} el @param {any} n @param {boolean} svg */
  const fill = (el, n, svg) => {
    const attrs = n.attrs ?? {};
    for (const a of [...el.attributes]) if (!(a.name in attrs)) el.removeAttribute(a.name);
    for (const [k, v] of Object.entries(attrs)) if (el.getAttribute(k) !== String(v)) el.setAttribute(k, String(v));
    if (n.on) bound.set(el, n.on); else bound.delete(el);
    if (n.text !== undefined && n.text !== null) { if (el.textContent !== String(n.text) || el.childNodes.length !== 1) el.textContent = String(n.text); return; }
    patch(el, n.children ?? [], svg);
  };
  /** A parent's children brought to the nodes, in place. @param {Element} parent @param {any[]} nodes @param {boolean} svg */
  const patch = (parent, nodes, svg) => {
    nodes.forEach((n, i) => {
      const cur = parent.childNodes[i];
      if (typeof n === 'string') {
        if (cur && cur.nodeType === 3) { if (cur.nodeValue !== n) cur.nodeValue = n; }
        else if (cur) parent.replaceChild(doc.createTextNode(n), cur);
        else parent.appendChild(doc.createTextNode(n));
        return;
      }
      const inSvg = svg || n.tag === 'svg';
      if (cur && cur.nodeType === 1 && /** @type {Element} */ (cur).localName === n.tag && (/** @type {Element} */ (cur).namespaceURI === SVG) === inSvg) fill(/** @type {Element} */ (cur), n, inSvg);
      else if (cur) parent.replaceChild(make(n, svg), cur);
      else parent.appendChild(make(n, svg));
    });
    while (parent.childNodes.length > nodes.length) /** @type {ChildNode} */ (parent.lastChild).remove();
  };
  /** How many elements a view draws. @param {any[]} nodes @returns {number} */
  const count = (nodes) => nodes.reduce((s, n) => s + (typeof n === 'string' ? 0 : 1 + count(n.children ?? [])), 0);

  /** A region heard once: a browser event on an element that binds it becomes the port's event. @param {Element} root @param {any} ctx */
  const hear = (root, ctx) => {
    if (heard.has(root)) return;
    heard.add(root);
    const on = (/** @type {Event} */ ev) => {
      for (let el = /** @type {Element | null} */ (ev.target); el && el !== root.parentElement; el = el.parentElement) {
        const b = bound.get(el)?.[ev.type];
        if (!b) continue;
        if (b.prevent) ev.preventDefault();
        const read = Object.fromEntries((b.read ?? []).map((/** @type {string} */ p) => [p, /** @type {any} */ (el)[p] ?? null]));
        ctx.raise(b.port, { ...(b.with ?? {}), ...read });
        return;
      }
    };
    for (const t of drawing.events.bubble) root.addEventListener(t, on, { signal: mount.signal });
    for (const t of drawing.events.capture) root.addEventListener(t, on, { capture: true, signal: mount.signal });
  };

  // Completion goes back through an event, so a later navigation can be
  // handled before this read or render finishes. Only the scenario decides
  // whether the answer still applies.
  /** @param {any} q @param {any} ctx @param {Promise<any>} task */
  function defer(q, ctx, task) {
    const done = task.then(response => ctx.raise(q.reply, { local: q.local, response: response ?? null }));
    mount.hold?.(done);
  }

  /** @param {HTMLElement} node @param {any} q @param {any} ctx */
  async function present(node, q, ctx) {
    const binding = drawing.present;
    const renderer = await load(drawing.modules[binding.renderer]);
    if (q.action === 'render') {
      defer(q, ctx, renderer[binding.render]({ root: node, document: q.value }).then((/** @type {any} */ view) => view.render()));
    } else {
      const children = [];
      for (const item of q.value) {
        if (!binding.tags.includes(item.tag) || typeof item.text !== 'string') throw Error('Unsupported content');
        const child = doc.createElement(item.tag);
        for (const [key, value] of Object.entries(item.attrs)) {
          if (value == null) continue;
          if (!binding.attrs.includes(key)) throw Error('Unsupported attribute');
          if (key !== 'href') child.setAttribute(key, String(value));
        }
        if (item.tag === 'a') {
          const url = renderer[binding.safeUrl](item.attrs.href);
          if (!url) continue;
          child.setAttribute('href', url);
        }
        child.textContent = item.text;
        children.push(child);
      }
      if (binding.insert[q.action] === 'prepend') node.prepend(...children);
      else node.replaceChildren(...children);
    }
    return { value: true };
  }

  // Factory calls return the actual objects the caller uses. The writing
  // distinguishes a fresh subtree from a closure returning a captured node.
  /** @param {any} result */
  function deliver(result) {
    const { argument, deliver } = bindings.calls;
    if (result.kind === 'element') deliver(make(result.node, false));
    else if (result.kind === 'factories') {
      const pairs = Object.entries(/** @type {Record<string,any>} */ (result.entries));
      deliver(Object.fromEntries(pairs.map(([name, entry]) => {
        const build = () => entry.nodes.map((/** @type {any} */ node) => make(node, false));
        const retained = entry.retain ? build() : null;
        return [name, () => retained ? retained.slice() : build()];
      })));
    } else if (result.kind === 'mount') {
      const root = argument(result.root, 'region'), slots = argument(result.slots, 'slots');
      const pane = make({ ...result.pane, children: [] }, false), hosts = new Map();
      for (const child of result.pane.children) {
        if (!Object.hasOwn(slots, child.slot)) throw Error('Unknown slot');
        const node = make(child, false);
        node.append(...(0, slots[child.slot])());
        pane.append(node);
        hosts.set(child.slot, node);
      }
      root.replaceChildren(pane);
      deliver(hosts);
    } else throw Error('Unknown factory result');
    return { value: true };
  }

  // The view host mounts the registered frame and its declared callbacks.
  /** @type {any} */
  let shellTarget;
  /** @param {string} action @param {any} value @param {any} ctx */
  async function frame(action, value, ctx) {
    const binding = drawing.frame;
    const modules = Object.fromEntries(await Promise.all(binding.load.map(
      async (/** @type {string} */ name) => [name, await load(drawing.modules[name])],
    )));
    const frameModule = modules[binding.mount.module];
    const { navigation, shells, blocks, sizes } = modules[binding.data];
    const { client } = frameModule;
    if (action === 'shell-data') return { value: { navigation, shells, client } };
    if (action === 'shell') {
      const options = { ...value.options };
      for (const [kind, port] of Object.entries(value.ports)) {
        if (!binding.callbacks.includes(kind)) throw Error('Unsupported callback');
        options[kind] = (/** @type {any} */ held) => { ctx.raise(port, { kind, value: held ?? null }); };
      }
      const shell = frameModule[binding.mount.export](options);
      if (value.child) {
        shellTarget = make(value.child, false);
        shell.page.append(shellTarget);
      }
      if (binding.commands.includes(value.invoke)) shell[value.invoke]();
    } else if (action === 'redraw' && shellTarget) {
      if (!binding.links.includes(value.links)) throw Error('Unsupported link rule');
      const { withBlocks, redraw, block } = await load(drawing.modules[binding.redraw]);
      withBlocks({ blocks, sizes, links: new RegExp(value.links) },
        () => redraw(shellTarget, (/** @type {any} */ node) => block(node, value.block, value.slots)));
    } else throw Error('No shell target');
    return { value: true };
  }

  // Existing markup is addressed by a serializable selector. Never return a
  // DOM node, an input value or the text of a keystroke to a scenario.
  /** @param {any} q @param {any} ctx */
  function element(q, ctx) {
    const { action, target, name, value } = q;
    const win = doc.defaultView;
    if (!win) throw Error('Missing window');
    if (action === 'locale-time') return { value: new Date(value).toLocaleString() };
    if (['shell-data', 'shell', 'redraw'].includes(action)) return frame(action, value, ctx);
    if (action === 'dataset') return { value: bindings.calls.argument(value.arg, 'region').dataset[value.key] ?? null };
    if (action === 'slot-names') return { value: Object.keys(bindings.calls.argument(value.arg, 'slots')) };
    if (action === 'deliver') return deliver(value);
    if (action === 'select') return { value: Array.from(doc.querySelectorAll(target.css),
      (_, index) => ({ css: target.css, index })) };
    const node = target.window ? null : target.id !== undefined ? doc.getElementById(target.id)
      : doc.querySelectorAll(target.css)[target.index ?? 0];
    if (action === 'exists') return { value: !!node };
    if (action === 'mount' && target.window && own(drawing.mounts, name)) {
      const binding = drawing.mounts[name];
      return load(drawing.modules[binding.module]).then(exports => {
        exports[binding.export]();
        return { value: true };
      });
    }
    if (action === 'listen') {
      if (!drawing.events.listen.includes(name)) throw Error('Unsupported event');
      const owner = target.window ? win : node;
      if (owner) owner.addEventListener(name, (/** @type {Event} */ ev) => {
        const data = { target, ...(ev instanceof win.PageTransitionEvent ? { persisted: ev.persisted } : {}),
          ...(ev instanceof win.KeyboardEvent ? { key: drawing.events.keys.includes(ev.key) ? ev.key : null } : {}) };
        ctx.raise(q.port, data);
      }, { signal: mount.signal });
      return { value: !!owner };
    }
    if (!(node instanceof win.HTMLElement)) throw Error('Missing element');
    if (action === 'render' || own(drawing.present.insert, action)) return present(node, q, ctx);
    const elements = drawing.elements;
    if (action === 'read') {
      const field = own(elements.read, name);
      if (field && (!field.tag || node.localName === field.tag))
        return { value: field.attribute ? node.getAttribute(name) : /** @type {any} */ (node)[name] };
    }
    const field = action === 'set' ? own(elements.set, name) : null;
    if (action === 'focus') node.focus();
    else if (field && (!field.tag || node.localName === field.tag) && (!field.type || typeof value === field.type)
      && (!field.allowed || field.allowed.includes(value))) /** @type {any} */ (node)[name] = value;
    else if (action === 'attribute' && elements.attributes.includes(name)) node.setAttribute(name, String(value));
    else if (action === 'toggle' && elements.toggles.includes(name)) node.toggleAttribute(name, value);
    else throw Error('Unsupported element operation');
    return { value: true };
  }

  return {
    /** @param {{ read?: boolean, reload?: boolean, returnKey?: string, assign?: string }} q */
    address(q) {
      const win = doc.defaultView;
      if (!win) throw Error('Missing window');
      if (q.returnKey || q.assign) {
        if (q.returnKey && q.returnKey !== routing.returnKey) throw Error('Unsupported return key');
        return load(routing.policy).then(exports => {
          const href = exports[routing.action](q.assign ?? new URLSearchParams(win.location.search).get(q.returnKey ?? ''));
          if (q.assign) win.location.assign(href);
          return { href, pathname: new URL(href, win.location.origin).pathname };
        });
      }
      if (q.reload) win.location.reload();
      else if (!q.read) throw Error('Unsupported address operation');
      return { host: win.location.host, pathname: win.location.pathname };
    },
    /** @param {{ operation: string, path?: any, reply?: string, local?: any }} q @param {any} ctx */
    async exchange(q, ctx) {
      const binding = own(transport.operations, q.operation);
      if (binding?.kind === 'read' && q.reply && typeof q.path?.path === 'string' && new RegExp(binding.pathPattern).test(q.path.path) &&
          Object.keys(q.path).every(key => binding.query.includes(key))) {
        const url = q.operation + '?' + new URLSearchParams(q.path);
        const read = load(binding.module)
          .then(exports => exports[binding.export](url))
          .catch(() => ({ ok: false, status: 0, body: null }));
        defer(q, ctx, read);
        return { pending: true };
      }
      if (binding?.kind !== 'fetch') throw Error('Unsupported public read');
      try {
        const response = await fetch(q.operation, { credentials: 'omit', redirect: 'error' });
        return { ok: response.ok, status: response.status, body: response.ok ? await response.json() : null };
      } catch (error) {
        return { ok: false, status: 0, message: error instanceof Error ? error.message : String(error) };
      }
    },
    /** @param {any} req @param {any} ctx */
    embody(req, ctx) {
      if (req.action) return element(req, ctx);
      const root = ctx.region(req.region);
      if (!root) return { drawn: 0, digest: sha256(canonical(req.view)) };
      hear(root, ctx);
      // Some callers mount only one top-level element of the generated view.
      // Bind its events on that element so they still work after it is appended.
      if (mount.part) {
        const matches = req.view.filter((/** @type {any} */ node) => node.tag === root.localName);
        if (matches.length !== 1) throw new Error(`${req.region}/${root.localName}`);
        fill(root, matches[0], root.namespaceURI === SVG);
        return { drawn: count(matches), digest: sha256(canonical(matches)) };
      }
      patch(root, req.view, root.namespaceURI === SVG);
      return { drawn: count(req.view), digest: sha256(canonical(req.view)) };
    },
    /** @param {{ address: string, ready: string, presses?: any[], settle?: number, browser?: string }} q */
    async walk(q) {
      const win = doc.defaultView;
      if (!win) throw Error('Missing window');
      const nothing = (/** @type {string} */ code) => ({ answered: false, ready: false, at: null, opened: null, steps: [], code, ranIn: null });
      const wants = q.browser ?? 'mine';
      if (!['mine', 'fresh', 'desktop'].includes(wants)) return nothing('WALK_BROWSER_NOT_REALIZED');
      // In the desktop client the walk's window is the client's to open: a page there may not open one at all, and
      // only the client can keep a window nobody is watching or photograph the screen. It answers in this same shape.
      const client = /** @type {any} */ (win).sidefx;
      if (typeof client?.walk === 'function') {
        const answered = await client.walk({ address: q.address, ready: q.ready, presses: q.presses ?? [], settle: q.settle, browser: wants }).catch(() => null);
        if (!answered) return nothing('WALK_PAGE_NOT_REACHED');
        return answered.ok ? answered.value : nothing(answered.error ?? 'WALK_PAGE_NOT_REACHED');
      }
      // Otherwise this host is the browser it is already in, and that is the only one it can be.
      if (wants !== 'mine') return nothing('WALK_BROWSER_NOT_REALIZED');
      let target;
      try { target = new URL(q.address, win.location.href); } catch { return nothing('WALK_PAGE_NOT_REACHED'); }
      // A page may only read a page of its own origin: a window it opens anywhere else answers nothing it asks. A page
      // that is not this application's is walked from outside the page, in a window a client opens and drives, which
      // only the desktop client has. Asked for here, the honest answer is that no browser that could do it was had.
      if (target.origin !== win.location.origin) return nothing('WALK_BROWSER_NOT_REALIZED');
      const settle = Math.min(Math.max(Math.trunc(Number(q.settle)) || 1, 1), 180) * 1000;
      // Opened before anything is awaited, so the person's press still stands behind it.
      const walked = win.open(target.href, 'sfx-walk');
      if (!walked) return nothing('WALK_WINDOW_REFUSED');
      const rest = (/** @type {number} */ ms) => new Promise(resolve => setTimeout(resolve, ms));
      const at = () => { try { return walked.location.href; } catch { return null; } };
      // Read afresh every time: the window answers for about:blank first, and the page it is sent to replaces that document.
      const live = () => { try { return walked.document?.readyState === 'complete' && walked.location.href !== 'about:blank' ? walked.document : null; } catch { return null; } };
      try {
        const page = await waitFor(live, Math.max(settle, 30000));
        if (!page) return nothing('WALK_PAGE_NOT_REACHED');
        await rest(settle);
        // Nothing is pressed before the control that says the screen is up is there, so no press lands on the wrong page.
        // Read afresh each time, and named the way every other control in a walk is named: the same rule the client
        // applies to a window of its own, so one `ready` answers the same in either browser.
        const up = await waitFor(() => { const now = live(); return now ? upOn(now, q.ready) : null; }, settle * 4);
        if (!up) return { answered: true, ready: false, at: at(), opened: walkOffering(live() ?? page), steps: [], code: null, ranIn: wants };
        const opened = walkOffering(live()), steps = [];
        for (const press of q.presses ?? []) {
          // The same step the desktop makes when it walks a window of its own: one rule, wherever the walk happens.
          const step = { ...walkStep(live() ?? page, press), at: at(), controls: [], words: '' };
          if (step.offered) await rest(settle);
          Object.assign(step, { at: at() }, walkOffering(live() ?? page));
          steps.push(step);
          // What the screen does not offer, and a step that did not do what was asked, stop the walk here and are named
          // with the controls the screen did offer. Nothing after it is pressed, so no effect follows a step that failed.
          if (!step.done) break;
        }
        return { answered: true, ready: true, at: at(), opened, steps, code: null, ranIn: wants };
      } catch {
        return nothing('WALK_PAGE_NOT_REACHED');
      } finally {
        // The walk keeps nothing.
        walked.close();
      }
    },
    /** @param {{ read: 'now' }} _req */
    clock(_req) { return { now: bindings.clock?.now ? bindings.clock.now() : performance.now() }; },
    /** @param {{ set?: { port: string, after: number }, clear?: any }} req @param {any} ctx */
    timer(req, ctx) {
      if (req.set) { const { port, after } = req.set; const set = bindings.timer?.set ?? setTimeout; return { id: set(() => ctx.raise(port), after) }; }
      if (bindings.timer?.clear) bindings.timer.clear(req.clear);
      else clearTimeout(req.clear ?? undefined);
      return { cleared: req.clear ?? null };
    },
  };
}
