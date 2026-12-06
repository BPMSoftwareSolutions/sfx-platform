// Two addresses for one mounted Explorer session. Changing the presentation never reopens the observer.
import W from './experience/data/words.json' with { type: 'json' };
import { fill } from './experience-fill.js';

// For runs followed on the estate channel, publish the stored output and
// summary independently. The shared observer already holds the events.
export function readEndedRun(id, read, update) {
  const base = '/workspace/runs/' + encodeURIComponent(id);
  const failed = error => update({ error: error.message });
  return Promise.all([
    read(base).then(run => update(run?.runId === id ? { run } : { error: W.reasons.runIdentity }), failed),
    read(base + '/output').then(output => update({ output }), failed),
  ]);
}

// The switch between the two is the shell's: its trail's views (a[data-pp-view]), Live circuit and Experience. The
// experience gives its steps and subject to trail(steps, subject), for the shell's trail and the window's title.
export function createLiveWatch({ runtime, maintenance, declaration, read, requestedRun, render, trail = () => {} }) {
  const surface = document.getElementById('region-console');
  const strip = surface.querySelector('[data-slot="run-strip"]');
  const body = document.getElementById('experience-body');
  strip.after(body);
  const hosts = { top: body.querySelector('[data-slot=top]'), page: body.querySelector('[data-slot=page]') };
  const consoleSlots = ['console-bar', 'circuit', 'lens'].map(name => surface.querySelector(`[data-slot="${name}"]`));
  const theme = () => surface.dataset.theme;
  let circuit = new URL(W.switch.console, location.origin), active = false, cap, requested, controller, selection, failure;
  let factory, loading, external;
  const path = url => url.pathname + url.search;
  const circuitHref = () => path(circuit);
  // The experience's address for a run, else a capability's UI/UX contract, else the experience alone.
  const experienceHref = (run, capability) => run ? fill(W.runPage, { run }) : capability ? fill(W.opensAlone, { capability }) : W.switch.home;
  const experienceUrl = run => {
    const url = new URL(W.switch.home, location.origin);
    if (cap) url.searchParams.set('cap', cap);
    if (run) url.searchParams.set('run', run);
    return url;
  };
  function address(url, push = false) {
    history[push ? 'pushState' : 'replaceState']({ circuit: circuitHref() }, '', url);
  }
  function show(url, update = true) {
    active = url.pathname === W.switch.home;
    if (active) {
      cap = url.searchParams.get('cap'); requested = url.searchParams.get('run');
      if (history.state?.circuit) circuit = new URL(history.state.circuit, location.origin);
      else {
        circuit = new URL(W.switch.console, location.origin);
        if (cap) circuit.searchParams.set('capability', cap);
        if (requested) circuit.searchParams.set('run', requested);
      }
    } else circuit = new URL(url);
    for (const slot of consoleSlots) slot.hidden = active;
    body.hidden = !active;
    if (active) {
      body.dataset.theme = theme();
      if (!loading) {
        hosts.page.textContent = W.page.reading;
        loading = import('./experience.js').then(module => { factory = module.createExperience; frame(); })
          .catch(error => {
            const alert = document.createElement('pre');
            alert.setAttribute('role', 'alert'); alert.textContent = error.message;
            hosts.page.replaceChildren(alert);
          });
      }
      controller?.draw();
      if (update) frame();
    }
  }
  function switchTo(url) {
    address(url, true);
    show(url);
    render();
    document.querySelector('a[data-pp-view][aria-current="page"]')?.focus({ preventScroll: true });
  }
  // Explicit links retain their real destinations for copy, modifier-click and opening another tab.
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const a = event.target.closest('a[href]');
    if (!a) return;
    const url = new URL(a.getAttribute('href'), location.href);
    if (url.origin !== location.origin || url.hash) return;
    if (url.pathname === W.switch.home && (active || a.closest('[data-pp-view]'))) {
      event.preventDefault();
      if (url.href !== location.href) switchTo(url);
    } else if (active && url.pathname === W.switch.console && a.closest('[data-pp-view]')) {
      event.preventDefault(); switchTo(circuit);
    }
  });
  // Strip actions that open a console level take the reader there with the same session.
  strip.addEventListener('click', event => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (active && event.target.closest('[data-strip-act=run],a.cm-strip-chip,a[data-strip-step]')) switchTo(circuit);
  }, true);
  // The shell's theme reaches the experience as it reaches the console.
  new MutationObserver(() => { if (active && body.dataset.theme !== theme()) { body.dataset.theme = theme(); controller?.draw(); } })
    .observe(surface, { attributes: true, attributeFilter: ['data-theme'] });
  function frame() {
    if (!active || !factory) return;
    const rs = runtime.state, playback = rs.playback;
    const source = playback?.allSource ?? runtime.owningRun();
    const id = requestedRun() ?? rs.apiId ?? runtime.runIdOf(source) ?? requested;
    if (id && id !== requested) {
      requested = id; cap = null; failure = null;
      address(experienceUrl(id));
    }
    const key = JSON.stringify([id, cap]);
    if (key !== selection) {
      controller?.dispose();
      selection = key;
      controller = factory({ hosts, runId: id, cap, read: declaration, trail });
    }
    if (body.dataset.theme !== theme()) {
      body.dataset.theme = theme();
      controller.draw();
    }
    // Global channel runs already have their records. Only their stored result and output are missing.
    const matches = source && runtime.runIdOf(source) === id;
    if (!rs.apiOwned && id && matches && source.ended && external?.id !== id) {
      const entry = external = { id };
      void readEndedRun(id, read, part => {
        if (external !== entry) return;
        Object.assign(entry, part);
        frame();
      });
    }
    const result = rs.apiOwned && rs.apiId === id ? { run: rs.apiResult, output: rs.output, error: rs.outputError }
      : external && external.id === id ? external : {};
    controller.update({ ...result, error: failure ?? result.error, playback: matches ? playback : null, source: matches ? source : null });
  }
  return {
    get active() { return active; }, show, frame, circuitUrl: () => new URL(circuit),
    experienceHref: (run, capability) => active ? location.pathname + location.search : experienceHref(run, capability),
    failed(message) { failure = fill(W.reasons.runFailed, { why: message }); frame(); },
    writeCircuit(url, push) {
      circuit = url;
      if (!active) { if (url.href !== location.href) address(url, push); return; }
      const id = url.searchParams.get('run');
      if (id && id !== requested) { cap = null; requested = id; failure = null; }
      address(experienceUrl(requested));
      controller?.draw(); frame();
    }
  };
}
