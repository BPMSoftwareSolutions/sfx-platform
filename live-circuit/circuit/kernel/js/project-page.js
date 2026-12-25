import { controllerFactory } from './controller.js';
import { pageEvents, pagePolicy } from './page-policy.js';

/** What a page opened in a window holds, for a fixture run there: its entry's exports and its policy. @type {WeakMap<any, any>} */
export const opened = new WeakMap();
export async function openPage(page, win, observe) {
  const policy = pagePolicy(win), modules = new Map();
  for (const name of pageEvents) win.addEventListener(name, policy.reset, true);
  for (const { path, written } of page.modules) {
    const open = controllerFactory(written, {
      registry: policy.registry, policy, modules, window: win, url: import.meta.url,
      contracts: page.contracts, profiles: page.profiles,
      observe: (port, run, given) => observe(written.app.ports[port].source, run, given),
    });
    modules.set(path, await open());
  }
  const api = modules.get(page.entry);
  if (!win.document.body.childElementCount && !win.document.body.textContent.trim()) libraryControls(win.document, api);
  opened.set(win, { api, policy });
  // The project has no access to the port or project files. Only the enclosing
  // IDE may request a snapshot or pass a checked drawing to the converted entry.
  if (typeof api?.saveDrawing === 'function' && typeof api?.openDrawing === 'function') {
    return (action, rows) => {
      const restore = action === 'open' && Array.isArray(rows) && rows.length > 0 && rows.length <= 64;
      policy.reset(null, restore ? rows.length : 0);
      try {
        if (action === 'save') return api.saveDrawing();
        return restore && api.openDrawing(rows) === true;
      } finally { policy.reset(); }
    };
  }
}

/**
 * One scenario fixture (docs/frontend-kernel/project-scenarios.md), run in this frame on the revision it opened: its given steps set the page
 * up, each expectation's probe is read, its do steps make the Event happen as a person would (a press is a click on the element, a pointer
 * step a pointer event at its centre, a press with times that many clicks), and each probe is read again. Each step stands for pace
 * milliseconds so the person sees it. Only raw values leave: what each probe read before and after, and the circuits that completed
 * meanwhile. Nothing here decides a result.
 * @param {any} fx @param {{ win: any, api: any, drawing: any, policy: any, completed: any[], pace: number, repeat: number }} ctx
 */
export async function runFixture(fx, ctx) {
  const doc = ctx.win.document, wait = ms => new Promise(ok => setTimeout(ok, ms));
  const named = t => t.selector ? doc.querySelector(t.selector)
    : [...doc.querySelectorAll('button')].find(b => b.textContent.trim() === t.text) ?? [...doc.body.querySelectorAll('*')].find(e => !e.children.length && e.textContent.trim() === t.text) ?? null;
  const found = t => { const e = named(t); if (!e) throw Error('NO_ELEMENT ' + (t.text ?? t.selector)); return e; };
  const call = (name, args = []) => {
    // The drawing's own exports go the way the IDE's Save and Open go: a restore is checked and allowed its rows.
    if (ctx.drawing && name === 'openDrawing') { if (ctx.drawing('open', args[0]) !== true) throw Error('NOT_OPENED'); return true; }
    if (ctx.drawing && name === 'saveDrawing') return ctx.drawing('save');
    if (typeof ctx.api?.[name] !== 'function') throw Error('NO_EXPORT ' + name);
    ctx.policy.reset(null);
    try { return ctx.api[name](...args); } finally { ctx.policy.reset(); }
  };
  const clone = v => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  const probe = p => p.selector ? [...doc.querySelectorAll(p.selector)].map(e => ({ text: e.textContent.trim(), attributes: Object.fromEntries([...e.attributes].map(a => [a.name, a.value])) }))
    : clone(call(p.call, p.args ?? []));
  const step = async s => {
    if (s.call) call(s.call, s.args);
    else if (s.press) {
      // A press made times over goes as a person's would: each once the circuit it started has completed, or its interval has passed.
      for (let n = s.times ?? 1; n > 0; n--) {
        const last = ctx.completed.at(-1);
        found(s.press).click();
        await wait(0);
        if (n > 1) for (let t = 0; t < ctx.repeat && ctx.completed.at(-1) === last; t += 10) await wait(10);
      }
    } else {
      const e = found(s.on), r = e.getBoundingClientRect();
      e.dispatchEvent(new ctx.win.PointerEvent('pointer' + s.pointer, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0,
        clientX: r.left + r.width / 2 + (s.dx ?? 0), clientY: r.top + r.height / 2 + (s.dy ?? 0) }));
    }
    await wait(0);
    await wait(ctx.pace);
  };
  let before = null;
  try {
    for (const s of fx.given) await step(s);
    before = fx.expect.map(e => probe(e.of));
    ctx.completed.length = 0;
    for (const s of fx.do) await step(s);
    const after = fx.expect.map(e => probe(e.of));
    return { ran: true, before, after, completed: [...ctx.completed], error: null };
  } catch (error) {
    return { ran: true, before, after: null, completed: [...ctx.completed], error: String(error?.message ?? error) };
  }
}

/**
 * What the page shows, read by rule for the agent's proposal (docs/frontend-kernel/project-scenarios.md): each element under the body in
 * document order but a script or a style, by its tag, its text where it holds no element (trimmed, as a fixture's probe reads it) and its
 * attributes no longer than long, the first most that hold either. @param {any} doc @param {number} most @param {number} long
 */
export function shownOf(doc, most, long) {
  const out = [];
  for (const e of doc.body.querySelectorAll('*')) {
    if (out.length >= most) break;
    const tag = String(e.tagName).toLowerCase();
    if (tag === 'script' || tag === 'style') continue;
    const attributes = Object.fromEntries([...e.attributes].filter(a => a.value.length <= long).map(a => [a.name, a.value]));
    const text = e.children.length ? '' : e.textContent.trim();
    if (!text && !Object.keys(attributes).length) continue;
    out.push({ tag, ...(text ? { text } : {}), attributes });
  }
  return out;
}

// A library can expose a callable interface without drawing a page. The only
// callable values here are exports of the entry module opened by node-page.
export function libraryControls(doc, api) {
  const names = Object.keys(api).filter(name => typeof api[name] === 'function');
  const element = tag => doc.createElement(tag);
  const result = element('output');
  if (!names.length) {
    result.textContent = 'The entry drew no page and exports no functions.';
    doc.body.append(result);
    return;
  }
  const controls = element('section'), select = element('select'), input = element('input');
  controls.className = 'exports';
  select.setAttribute('aria-label', 'Export');
  for (const name of names) {
    const opt = element('option');
    opt.textContent = name;
    opt.value = name;
    select.append(opt);
  }
  input.placeholder = 'Arguments as a JSON array';
  input.setAttribute('aria-label', input.placeholder);
  const call = element('button');
  call.textContent = 'Call';
  const label = element('label'), box = element('input');
  box.type = 'checkbox';
  label.append(box, 'Pass an SVG rectangle first');
  // Only create a target on request. It persists across calls inside this frame.
  let rect, canvas;
  box.addEventListener('change', () => {
    if (!box.checked) { canvas?.remove(); return; }
    if (!rect) {
      const svg = name => doc.createElementNS('http://www.w3.org/2000/svg', name);
      canvas = svg('svg');
      canvas.setAttribute('height', '80');
      rect = svg('rect');
      for (const [key, value] of Object.entries({ width: '48', height: '32', x: '8', y: '8' })) rect.setAttribute(key, value);
      canvas.append(rect);
    }
    doc.body.append(canvas);
  });
  const invoke = () => {
    try {
      const args = input.value.trim() ? JSON.parse(input.value) : [];
      if (!Array.isArray(args)) throw Error('Enter arguments as a JSON array.');
      if (box.checked) args.unshift(rect);
      const value = api[select.value](...args);
      result.textContent = JSON.stringify(value) ?? 'undefined';
    } catch (error) { result.textContent = error.message; }
  };
  call.addEventListener('click', invoke);
  input.addEventListener('keydown', event => { if (event.key === 'Enter') invoke(); });
  controls.append(select, input, call, label, result);
  doc.body.append(controls);
}

if (typeof window !== 'undefined' && window.parent !== window && window.origin === 'null') {
  const receive = async event => {
    if (event.source !== parent || event.origin !== new URL(location.href).origin || !event.ports[0]) return;
    window.removeEventListener('message', receive);
    const channel = event.ports[0];
    const fail = () => {
      document.body.replaceChildren();
      channel.postMessage({ failed: true });
    };
    window.addEventListener('error', fail);
    window.addEventListener('unhandledrejection', fail);
    try {
      if (event.data?.build) {
        const { openBuildPage } = await import('./build-page.js');
        // A progress acknowledgement is separate from a bound estate call.
        // The frame has no network authority and receives only the port answer.
        const exchange = message => new Promise(resolve => {
          channel.onmessage = ({ data }) => { channel.onmessage = null; resolve(data); };
          channel.postMessage(message);
        });
        const observe = progress => exchange({ progress });
        const invoke = async call => (await exchange({ call })).answer;
        channel.postMessage(await openBuildPage(event.data.build, document, observe, invoke));
        return;
      }
      // Only report the outermost completed circuit. Live objects and arguments stay here.
      let report, queued = false, moving = false, previous, requested = false;
      const visits = [];
      const completed = [];
      for (const name of pageEvents) window.addEventListener(name, () => { moving = name === 'pointermove'; }, true);
      const drawing = await openPage(event.data, window, (source, run) => {
        // Project code follows nested callbacks as well as the outer call.
        // Send only identifiers of steps that ran. Values stay in the frame.
        if (event.data.tracePage) {
          if (!visits.length) queueMicrotask(() => channel.postMessage({ visits: visits.splice(0) }));
          visits.push({ source, outcome: run.outcome, steps: run.steps.filter(s => !s.skipped).map(s => s.name) });
          return;
        }
        report = { source, outcome: run.outcome, requested };
        completed.push({ source, outcome: run.outcome });
        if (completed.length > 256) completed.shift();
        if (!queued) queueMicrotask(() => {
          queued = false;
          // Each pointer event still runs its circuit. Repainting the same
          // board for each sample can interrupt the gesture in the frame.
          if (moving && previous?.source === report.source && previous.outcome === report.outcome) return;
          previous = report;
          channel.postMessage(report);
        });
        queued = true;
      });
      const { api, policy } = opened.get(window);
      channel.onmessage = async ({ data }) => {
        // A scenario fixture the IDE runs here on the person's Run fixtures, in this fresh frame: its report is raw values only.
        if (data?.fixture) {
          requested = true;
          try { channel.postMessage({ fixture: data.fixture.id, report: await runFixture(data.fixture, { win: window, api, drawing, policy, completed, pace: Number(data.pace) || 0, repeat: Number(data.repeat) || 0 }) }); }
          finally { requested = false; }
          return;
        }
        // A look the IDE takes, in this fresh frame, before the agent proposes scenarios: what the page shows on opening, nothing pressed.
        if (data?.look) return void channel.postMessage({ shown: shownOf(document, Number(data.most) || 0, Number(data.long) || 0) });
        if (!drawing) return;
        const { id, action, rows } = data;
        try {
          requested = true;
          const result = drawing(action, rows);
          channel.postMessage({ drawing: id, result });
        } catch { channel.postMessage({ drawing: id, result: false }); }
        finally { requested = false; }
      };
      // The IDE hears when the page has opened, so a fixture is sent only to a page ready for it.
      channel.postMessage({ opened: true });
      if (drawing) channel.postMessage({ drawings: true });
    } catch { fail(); }
  };
  window.addEventListener('message', receive);
}
