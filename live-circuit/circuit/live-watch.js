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
// The shell's dock (dock: { docked, redock, open, close }) goes to the view that shows. The experience draws the repair agent's
// dock in its body, and its state is the address's agent=<state> (words.json dock.param), left out while it is closed. The
// console's own dock (circuitDock(body), console-dock.js) draws it while Live circuit shows.
// catalogue() is the catalogue Explorer read, or null while unread.
export function createLiveWatch({ runtime, maintenance, declaration, read, requestedRun, render, trail = () => {}, dock = null, catalogue = () => null, circuitDock = null }) {
  const surface = document.getElementById('region-console');
  const strip = surface.querySelector('[data-slot="run-strip"]');
  const body = document.getElementById('experience-body');
  strip.after(body);
  const hosts = { top: body.querySelector('[data-slot=top]'), page: body.querySelector('[data-slot=page]'), surface: body };
  const consoleSlots = ['console-bar', 'circuit', 'lens'].map(name => surface.querySelector(`[data-slot="${name}"]`));
  const theme = () => surface.dataset.theme;
  let circuit = new URL(W.switch.console, location.origin), active = false, cap, requested, controller, selection, failure;
  let factory, loading, external, agent = null, dockBody = null;
  const path = url => url.pathname + url.search;
  const circuitHref = () => path(circuit);
  // The experience's address for a run, else a capability's UI/UX contract, else the experience alone.
  const experienceHref = (run, capability) => run ? fill(W.runPage, { run }) : capability ? fill(W.opensAlone, { capability }) : W.switch.home;
  const experienceUrl = run => {
    const url = new URL(W.switch.home, location.origin);
    if (cap) url.searchParams.set('cap', cap);
    if (run) url.searchParams.set('run', run);
    if (agent) url.searchParams.set(W.dock.param, agent);
    return url;
  };
  // An address that differs from the page's only in the walk's state: the dock moves, and nothing else is opened.
  const walkOnly = url => {
    const [a, b] = [new URL(url), new URL(location.href)];
    for (const u of [a, b]) u.searchParams.delete(W.dock.param);
    return a.pathname === b.pathname && a.search === b.search;
  };
  // The experience says where the walk is: the address carries it, as the page's own entry or a new one.
  const dockMoves = { open: () => dock?.open(), close: () => dock?.close(),
    walked(state, push = false) { agent = state; if (active) address(experienceUrl(requested), push); } };
  function address(url, push = false) {
    history[push ? 'pushState' : 'replaceState']({ circuit: circuitHref() }, '', url);
  }
  function show(url, update = true) {
    const was = active;
    active = url.pathname === W.switch.home;
    if (active) {
      cap = url.searchParams.get('cap'); requested = url.searchParams.get('run'); agent = url.searchParams.get(W.dock.param);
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
    // The view changed: the shell hands its dock to the view that shows (the experience's dock, or the console's).
    // Then the dock takes the state the address names, which handing it over does not change.
    const wanted = agent;
    if (was !== active) dock?.redock();
    if (active) controller?.walk(wanted);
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
      if (url.href === location.href) return;
      // A link of the dock's walk moves the dock in place: the address keeps the step, and the focus stays where it was.
      if (active && walkOnly(url)) { address(url, true); show(url, false); return; }
      switchTo(url);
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
      controller = factory({ hosts, runId: id, cap, read: declaration, trail, dock: dockMoves, agent, catalogue });
      // The shell's dock, open already, is handed to the new page; then the state the address names is the dock's: one it asks for is
      // opened, and closed closes it.
      if (dockBody) { if (controller.dock(dockBody) === false) { dockBody = null; dock?.redock(); } }
      else if (dock?.docked()) dock.redock();
      controller.asked();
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
    // The shell's dock adapter: its body as it opens and null as it closes. While the console shows, its own dock draws in it; false
    // where the experience has no capability to repair, or the console has no dock: the shell then says the dock has nothing here.
    dock(body) {
      if (!active) { dockBody = null; controller?.dock(null); return circuitDock ? circuitDock(body) : body ? false : undefined; }
      circuitDock?.(null);
      dockBody = body;
      const answer = controller?.dock(body);
      if (answer === false) dockBody = null;
      return answer;
    },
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
