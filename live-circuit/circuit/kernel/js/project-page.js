import { controllerFactory } from './controller.js';
import { pageEvents, pagePolicy } from './page-policy.js';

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
      // Only report the outermost completed circuit. Live objects and arguments stay here.
      let report, queued = false, moving = false, previous, requested = false;
      for (const name of pageEvents) window.addEventListener(name, () => { moving = name === 'pointermove'; }, true);
      const drawing = await openPage(event.data, window, (source, run) => {
        report = { source, outcome: run.outcome, requested };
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
      if (drawing) {
        channel.onmessage = ({ data }) => {
          const { id, action, rows } = data;
          try {
            requested = true;
            const result = drawing(action, rows);
            channel.postMessage({ drawing: id, result });
          } catch { channel.postMessage({ drawing: id, result: false }); }
          finally { requested = false; }
        };
        channel.postMessage({ drawings: true });
      }
    } catch { fail(); }
  };
  window.addEventListener('message', receive);
}
