import { controllerFactory } from './controller.js';
import { pagePolicy } from './page-policy.js';

export async function openPage(page, win, observe) {
  const policy = pagePolicy(win), modules = new Map();
  win.addEventListener('click', policy.reset, true);
  for (const { path, written } of page.modules) {
    const open = controllerFactory(written, {
      registry: policy.registry, policy, modules, window: win, url: import.meta.url,
      contracts: page.contracts, profiles: page.profiles,
      observe: (port, run, given) => observe(written.app.ports[port].source, run, given),
    });
    modules.set(path, await open());
  }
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
      let report, queued = false;
      await openPage(event.data, window, (source, run) => {
        report = { source, outcome: run.outcome };
        if (!queued) queueMicrotask(() => { queued = false; channel.postMessage(report); });
        queued = true;
      });
    } catch { fail(); }
  };
  window.addEventListener('message', receive);
}
