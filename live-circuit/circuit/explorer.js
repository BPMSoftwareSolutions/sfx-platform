// The shared capability console consumes published reads. The
// console (maintenance.js) draws the scenario circuit and opens each part one
// level beneath it. The circuit runtime (circuit-runtime.js) supplies live and
// replayed evidence, run controls, Observe and declared detail. This module
// owns the reads, the selection and the address.
import { createMaintenance } from './maintenance.js';
import { workspaceUrl } from './workspace-url.mjs';
import { $, json, session, release } from './site.js';
import { el } from './dom.js';
import { createCircuitRuntime } from './circuit-runtime.js';
import { workspace, selectionForScene } from './explorer-model.mjs';
import { createObjectiveRun, admissionBody, OBJECTIVE_CAPABILITY } from './objective-run.js';
import { mountPane, consoleSlots } from './explorer-shell.js';
import { mountSprite } from './console-blocks.js';
import { C } from './console-data.js';
import { fileCircuit, observedCircuit, readRecordedCircuit, resolveCircuit } from './console-sources.js';
import { client, mountShell } from './shell.js';
import { bindAttempts } from './verification/js/attempts.js';
import { keptRead } from './workspace-reads.js';
import kinds from './experience/data/kinds.json' with { type: 'json' };
import navigation from './shell/data/navigation.json' with { type: 'json' };
import { createLiveWatch } from './live-watch.js';
import { ended, retainedCapability } from './estate-runs.mjs';

const initialUrl = new URL(location.href);
const initialExperience = initialUrl.pathname === '/circuit/experience';
const params = initialExperience && history.state?.circuit ? new URL(history.state.circuit, location.origin).searchParams : initialUrl.searchParams;
const requestedFrom = p => ({ detail: p.get('detail'), pointer: p.get('pointer') ?? '', run: p.get('run'), child: p.get('child') });
const state = { capability: params.get('capability') ?? (params.has('run') ? '' : params.get('cap') ?? ''), namespace: params.get('namespace') ?? '', scenario: params.get('scenario') ?? '',
  catalog: [], catalogAt: null, catalogError: null, catalogRetry: null, document: null, ws: null, detailsError: null, detailsMs: null, sceneError: null,
  serial: 0, sceneSerial: 0, command: null, doc: params.get('doc'), health: null };
// The unavailable state belongs to the reader that failed.
const read = path => json(path).catch(() => ({ ok: false, status: 0 }));
const readError = result => result.body?.error?.code ?? (typeof result.body?.error === 'string' ? result.body.error : result.status ? `HTTP ${result.status}` : 'connection unavailable');

// Mount the landmarks and every control before reading workspace data: the one shell both apps draw (its bar, rail,
// trail with Explorer's two views, and status bar), then the console and the experience in the shell's page.
let maintenance, watch, pendingSelection = null, signedIn = true, consoleSteps = [], experienceSteps = [], experienceSubject = null;
// The live channel as the strip last said it: declared before Maintenance first draws its strip, which says it.
let channelSaid = '';
mountSprite();
// The shell's dock (its panel `agent`) goes to the view that shows: the experience draws the repair agent's dock in it, and the
// Live circuit view its own (console-dock.js, over the circuits the console has read), loaded once the console stands. A body
// handed to it before then is drawn as it loads.
let consoleDock = null, consoleDockBody = null, consoleDockFailed = null;
function circuitDock(body) {
  consoleDockBody = body;
  if (consoleDock) return consoleDock.dock(body);
  if (body && consoleDockFailed) body.replaceChildren(el('pre', { role: 'alert', text: consoleDockFailed }));
  return undefined;
}
const shell = mountShell({ place: 'explorer', view: initialExperience ? 'experience' : 'circuit', reload: () => reload(),
  dock: body => watch ? watch.dock(body) : circuitDock(body) });
mountPane($('region-console'), 'main', consoleSlots());
shell.page.append($('region-console'), $('experience-body'));
bindAttempts(shell);

// Declarations requested by either drawing share the same in-flight promise, including a refused read.
const declarations = new Map(), queued = [];
let reading = 0, retainedSince = null;
function pump() {
  while (reading < kinds.reads.atOnce && queued.length) {
    const i = queued.findIndex(item => item.url.pathname.endsWith('/scenario'));
    const [{ url, resolve }] = queued.splice(i < 0 ? 0 : i, 1);
    reading++;
    read(url.pathname + url.search).then(resolve).finally(() => { reading--; pump(); });
  }
}
function declaration(path, refresh = false) {
  const url = new URL(path, location.origin);
  if (refresh) url.searchParams.set('refresh', '1');
  url.searchParams.sort();
  const ordinary = new URL(url);
  ordinary.searchParams.delete('refresh');
  if (!declarations.has(url.href)) {
    const promise = (async () => {
      if (retainedSince && !url.searchParams.has('refresh')) {
        const cached = await keptRead(path);
        if (cached && Date.parse(cached.sent) >= retainedSince) return { ok: true, body: cached.body };
      }
      return new Promise(resolve => { queued.push({ url, resolve }); pump(); });
    })();
    declarations.set(url.href, promise);
    promise.then(result => {
      if (declarations.get(url.href) !== promise) return;
      if (!result.ok || url.href !== ordinary.href) declarations.delete(url.href);
      if (result.ok && url.href !== ordinary.href) declarations.set(ordinary.href, promise);
    });
  }
  return declarations.get(url.href);
}
async function bodyOf(reading) {
  const r = await reading;
  if (!r.ok) throw new Error(readError(r));
  return r.body;
}
const workspaceRead = path => bodyOf(read(path));
async function assetText(path) {
  const r = await fetch(path, { redirect: 'error' });
  if (!r.ok) throw new Error('SEJ_DOCUMENT_UNREAD');
  return r.text();
}
// The universal capability's objective composer, always in the run strip. Run
// admits it, then Explorer opens that capability's Runs level and follows the run.
const objective = createObjectiveRun({
  words: C.runs,
  changed: () => maintenance?.surfaces(),
  admit: objective => json('/workspace/runs', { method: 'POST',
    headers: { 'idempotency-key': crypto.randomUUID() }, body: JSON.stringify(admissionBody(objective)) }),
  follow: followObjectiveRun,
  signIn: () => shell.signIn(),
  currentCapability: () => state.capability,
  runState: () => ({ id: runtime.state.apiId, result: runtime.state.apiResult, output: runtime.state.output, error: runtime.state.outputError,
    run: runtime.state.apiRun, observedRun: runtime.state.apiRun }),
  showChild: invocation => openChild({ capabilityId: invocation.capabilityId, rootExecutionId: invocation.rootExecutionId, runId: runtime.state.apiId })
});
const runtime = createCircuitRuntime({
  selection: () => ({ capabilityId: state.capability, namespaceId: state.namespace }),
  loadRoot: async () => { state.scenario = ''; syncUrl(false); await readScene(false, {}); },
  scenario: id => changeScenario(id),
  location: push => syncUrl(push),
  component: id => maintenance?.component(id),
  frame: (...args) => { maintenance?.frame(...args); watch?.frame(); shellSoon(); if (lagText() !== statusLag) renderStatus(); },
  prepareReplay: playback => maintenance?.prepareReplay(playback),
  openRun: (row, options) => openRun(row, options),
  runsChanged: () => maintenance?.runsChanged(),
  authenticationRequired: () => identity().catch(() => {})
});
maintenance = createMaintenance({ state, runtime, scenario: () => scenario(), sync: syncUrl, openCapability, openChild, readScene: readExecutedScene,
  readRecording: selection => readRecordedCircuit(workspaceRead,selection),
  objective, openRun, openRecordedRun, changeScenario, scenarios: scenarioChoices, signedIn: () => signedIn,
  trail: steps => { consoleSteps = steps; renderShell(); }, channel, agent: () => consoleDock?.agent() ?? null });
maintenance.restore(params);
objective.refresh();

// A navigation owns its run and child identity while the scene is loading.
// A known run can be observed while its declaration is still in flight.
watch = createLiveWatch({ runtime, maintenance, declaration: (path, refresh) => bodyOf(declaration(path, refresh)),
  read: path => bodyOf(read(path)), requestedRun: () => pendingSelection?.run, render,
  trail: (steps, subject) => { experienceSteps = steps; experienceSubject = subject; renderShell(); },
  dock: { docked: () => shell.docked(), redock: () => shell.redock(),
    open: () => { if (!shell.docked()) shell.command('agent'); }, close: () => { if (shell.docked()) shell.command('agent'); } },
  catalogue: () => state.catalogAt ? state.catalog : null, circuitDock });
watch.show(initialUrl);
// The console's dock: its world the circuits the console has read, on the page it stands on, for the run it holds. The Agent in the
// console's toolbar opens and closes the shell's dock, as Agent in the shell's bar does.
import('./console-dock.js').then(({ createConsoleDock }) => {
  consoleDock = createConsoleDock({ circuits: ask => maintenance.circuits(ask), subject: () => maintenance.subject(), run: heldRun,
    entries: () => state.catalogAt ? state.catalog.length : null, surface: $('region-console'),
    close: () => { if (shell.docked()) shell.command('agent'); } });
  if (consoleDockBody) consoleDock.dock(consoleDockBody);
  render();
}, error => { consoleDockFailed = error.message ?? String(error); if (consoleDockBody) circuitDock(consoleDockBody); });
$('cm-bar').addEventListener('click', event => {
  const a = event.target.closest('a[href="#agent"]');
  if (!a || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault(); shell.command('agent');
});
function syncUrl(push = false) {
  const url = watch.circuitUrl(), circuit = pendingSelection ?? runtime.selection();
  for (const key of ['node', 'row', 'page', 'detailPage', 'view', 'nestedLayout', 'display']) url.searchParams.delete(key);
  for (const [key, value] of [['capability', state.capability], ['namespace', state.namespace], ['scenario', state.scenario], ['doc', state.doc],
    ['detail', circuit.detail], ['pointer', circuit.pointer], ['run', circuit.run], ['child', circuit.child]])
    if (value !== null && value !== undefined && value !== '') url.searchParams.set(key, value); else url.searchParams.delete(key);
  maintenance?.write(url);
  watch.writeCircuit(url, push);
}
// The selected scenario: the requested one, or the root when none is requested.
// A called scenario of another capability selects no section scenario.
function scenario() {
  return !state.ws ? null : state.scenario ? state.ws.scenarios.find(s => s.id === state.scenario) ?? null
    : state.ws.scenarios.find(s => s.root) ?? state.ws.scenarios[0] ?? null;
}

// Reads: details and scene in parallel; the circuit draws as soon as its scene arrives.
async function open(refresh = false, requested = {}) {
  if (refresh) { declarations.clear(); retainedSince = null; }
  const serial = ++state.serial;
  Object.assign(state, { document: null, ws: null, command: null, detailsError: null, detailsMs: null });
  render();
  if (state.doc) {
    ++state.sceneSerial;
    state.sceneError = null;
    runtime.clear(C.words['circuit-reading']);
    try {
      const scene = await fileCircuit(state.doc, { capabilityId:state.capability, namespaceId:state.namespace,
        scenarioId:state.scenario, runId:requested.run, child:requested.child }, assetText);
      if (serial !== state.serial) return;
      Object.assign(state, { capability:scene.capabilityId, namespace:scene.namespaceId, command:scene });
      syncUrl();
    } catch (error) {
      if (serial !== state.serial) return;
      state.sceneError = error.message;
    }
    render();
    return;
  }
  // No capability selected: the estate home follows every run the API host
  // publishes, whatever capability it executes.
  if (!state.capability) { ++state.sceneSerial; runtime.clear('Waiting for the next run anywhere in the estate.'); render(); return; }
  const q = new URLSearchParams({ capabilityId: state.capability });
  if (state.namespace) q.set('namespaceId', state.namespace);
  if (refresh) q.set('refresh', '1');
  const started = performance.now();
  const details = declaration(workspaceUrl('/workspace/circuits/{capabilityId}/details', q)).then(r => {
    if (serial !== state.serial) return;
    state.detailsMs = Math.round(performance.now() - started);
    if (!r.ok) {
      // Wait for the scenario before reporting a missing estate entry. Another
      // source may already be resolving this same selection.
      if (r.status === 404 && readError(r) === 'CAPABILITY_NOT_FOUND') return r;
      state.detailsError = readError(r);
    }
    else try { state.document = r.body; state.ws = workspace(r.body); state.namespace ||= r.body.namespaceId ?? ''; }
    catch (error) { state.detailsError = error.message; }
    render();
    return r;
  });
  const [result] = await Promise.allSettled([details, readScene(refresh, requested, details)]);
  if (serial === state.serial && !state.command && result.value?.status === 404 && !state.detailsError) {
    state.detailsError = readError(result.value);
    render();
  }
}
// Preserve a successful estate read and every refusal. Only a confirmed pair
// of misses can select another source, pinned to the requested run if present.
async function readOtherSource(result, details, requested, serial, following) {
  if (result.status !== 404 || !['CELL_EXECUTION_FAILED', 'CAPABILITY_NOT_FOUND'].includes(readError(result)) ||
      requested.detail || requested.pointer) return null;
  const missing = await details;
  if (serial !== state.sceneSerial || missing?.status !== 404 || readError(missing) !== 'CAPABILITY_NOT_FOUND') return null;
  const selection = { capabilityId: state.capability, namespaceId: state.namespace, scenarioId: state.scenario,
    runId: requested.run || requested.pin, child: requested.child };
  state.detailsError = null;
  runtime.clear(C.words['circuit-reading']); render();
  if (ended(requested.initial?.run)) await following;
  if (serial !== state.sceneSerial) return null;
  return resolveCircuit(workspaceRead, selection, runtime.owningRun());
}
async function readScene(refresh = false, requested = {}, details) {
  const serial = ++state.sceneSerial;
  pendingSelection = requested;
  state.command = null;
  state.sceneError = null;
  runtime.clear('Reading the circuit…'); render();
  const q = new URLSearchParams({ capabilityId: state.capability });
  if (state.namespace) q.set('namespaceId', state.namespace);
  if (state.scenario) q.set('scenarioId', state.scenario);
  if (refresh) q.set('refresh', '1');
  const follow = () => runtime.openRun(requested.run, requested.initial).catch(error => {
    if (serial === state.sceneSerial) watch.failed(error.message);
  });
  const following = requested.run && !requested.pin && requested.run !== runtime.selection().run ? follow() : null;
  const r = await declaration(workspaceUrl('/workspace/circuits/{capabilityId}/scenario', q));
  if (serial !== state.sceneSerial) return;
  if (!r.ok) {
    let command, reason = readError(r);
    try { command = await readOtherSource(r, details, requested, serial, following); }
    catch (error) { reason = error.message; }
    if (serial !== state.sceneSerial) return;
    if (command) {
      state.command = command;
      state.namespace ||= command.namespaceId;
      runtime.clear('');
      runtime.state.childRoot = requested.child || null;
      if (command.recorded && !requested.run) requested.run = command.recorded.runId;
      if (requested.pin) runtime.pin(requested.pin);
    } else {
      state.sceneError = reason;
      runtime.clear(`Circuit unavailable (${reason}).`);
    }
    runtime.selectInput(state.command ?? { capabilityId: state.capability, namespaceId: state.namespace }, requested.run);
    render();
  }
  else {
    state.namespace ||= r.body.namespaceId ?? '';
    await runtime.install(r.body, requested);
    if (serial !== state.sceneSerial) return;
    runtime.state.selectedNode = maintenance.selected();
    // Show the declaration immediately, even if the selected stream stays open.
    render();
    // A run this page holds from the live channel replays from its own records;
    // any other run is read by its ID.
    if (requested.pin) runtime.pin(requested.pin);
  }
  pendingSelection = null;
  if (following) await following;
  else if (requested.run && requested.run !== runtime.selection().run) await follow();
  if (serial !== state.sceneSerial) return;
  // Admit no job to refresh a live circuit. Its own stream supplies the
  // remaining steps and the returned outcome when the run ends.
  if (state.command?.recorded?.model.state === 'running' && runtime.owningRun()?.ended) {
    const selection = {capabilityId:state.capability, namespaceId:state.namespace, scenarioId:state.scenario,
      runId:requested.run, child:requested.child};
    try { state.command = observedCircuit(runtime.owningRun(),selection) ?? state.command; }
    catch (error) { state.command = null; state.sceneError = error.message; }
  }
  if (r.ok && requested.replay) runtime.replay();
  render(); runtime.render();
}
function changeScenario(id) {
  if (state.doc) {
    if (state.command?.sources?.includes(id)) openCapability({ capabilityId:id, namespaceId:state.namespace, doc:state.doc });
    return;
  }
  maintenance.reset();
  state.scenario = id;
  syncUrl(true); render(); readScene(false, {});
}
function openCapability(item, requested = {}) {
  const id = item.capabilityId;
  if (id !== state.capability || requested.run !== runtime.state.apiId) { declarations.clear(); retainedSince = null; }
  maintenance.reset(requested.at, requested.n, requested.look);
  if (id !== state.capability || (item.namespaceId ?? '') !== state.namespace || requested.run) runtime.reset();
  Object.assign(state, { capability: id, namespace: item.namespaceId ?? '', scenario: requested.scenario ?? '', doc:item.doc ?? null });
  pendingSelection = requested;
  syncUrl(true); open(false, requested);
}
// A capability a run invoked opens on its own circuit, scoped to its retained
// root execution in the same run. Reading it never starts another run.
function openChild({ capabilityId, namespaceId, rootExecutionId, runId, at, n }) {
  openCapability({ capabilityId, namespaceId }, { run: runId, pin: runtime.held(runId) ? runId : null, child: rootExecutionId ?? null, at, n });
}
// Any run, of any capability, opens on the capability it executed, at Runs.
// In the estate home a running run the page holds is shown in place; from
// there the estate look stays, so every capability the run reaches is drawn.
// An ended run replays from its admission. Opening a run never admits one.
function openRun(row, { replay = ended(row) } = {}) {
  if (!row?.runId) return;
  if (!row.capabilityId) return openRecordedRun(row.runId);
  const held = runtime.held(row.runId);
  if (!state.capability && held && !ended(row)) { runtime.pin(row.runId); return; }
  openCapability({ capabilityId: row.capabilityId, namespaceId: row.namespaceId ?? '' },
    { run: row.runId, pin: held ? row.runId : null, replay, at: 'observe', look: state.capability ? undefined : 'estate' });
}
// A run ID alone: the live channel or the run's retained record names the
// capability it executed. A run this session cannot read is named, not guessed:
// the run list says what became of it.
async function openRecordedRun(runId) {
  const live = runtime.liveRuns().find(row => row.runId === runId && row.capabilityId);
  if (live) { maintenance.opening(null); return openRun(live); }
  maintenance.opening({ state: 'reading', id: runId });
  const r = await read('/workspace/retained-runs/' + encodeURIComponent(runId));
  const found = r.ok ? retainedCapability(r.body, runId) : null;
  if (!found) {
    maintenance.opening(r.ok ? { state: 'unnamed', id: runId } : { state: 'refused', id: runId, code: readError(r).replace(/[^A-Za-z0-9_.:-]+/g, '_') });
    return;
  }
  maintenance.opening(null);
  openRun({ runId, ...found }, { replay: true });
}
// The published scenario of a capability the open run executed, for its chip
// in the estate look. A read only: it never admits a run.
async function readExecutedScene({ capabilityId, namespaceId, scenarioId }) {
  const q = new URLSearchParams({ capabilityId });
  if (namespaceId) q.set('namespaceId', namespaceId);
  if (scenarioId) q.set('scenarioId', scenarioId);
  const r = await declaration(workspaceUrl('/workspace/circuits/{capabilityId}/scenario', q));
  if (!r.ok) throw new Error(readError(r));
  if (r.body?.capabilityId !== capabilityId || scenarioId && r.body.scenarioId !== scenarioId || !r.body.slides?.length)
    throw new Error('the scenario read returned another capability or no circuit');
  return r.body;
}

function render() {
  maintenance.render();
  renderShell();
  renderStatus();
  watch?.frame();
  if (watch && !watch.active) consoleDock?.draw();
}
// The run the page holds: the one it follows or replays, or the one its address names.
function heldRun() {
  const owning = runtime.state.playback?.allSource ?? runtime.owningRun?.() ?? null;
  return runtime.state.apiId ?? runtime.state.pinned ?? (owning ? runtime.runIdOf(owning) : null) ?? watch.circuitUrl().searchParams.get('run');
}
// An agent message is itself a run. Hold the circuit the person asked
// about before that message can replace it on the live channel.
$('region-console').addEventListener('sej-fixture-request', event => {
  const id = heldRun();
  if (!id) return;
  const row = runtime.liveRuns().find(r => r.runId === id);
  if (row?.capabilityId === event.detail.capability && !event.detail.nested) event.detail.runId = id;
  if (!runtime.state.apiOwned && !runtime.state.pinned && !runtime.state.playback && runtime.held(id)) runtime.pin(id);
});
// The shell's trail and title follow the open view: on Live circuit the console's own steps (the capability, then each
// level opened beneath it) and the capability as the subject; on Experience the experience's steps and the run. The
// switch between the views links the same run, or the same capability, either way.
let shellKey = '', shellAt = 0;
// Explorer's views this page does not draw (Verify and Ledger, the verification page's), each opening the capability that is open here.
const elsewhere = navigation.places.find(p => p.id === 'explorer').views.items.filter(v => !['circuit', 'experience'].includes(v.id));
const elsewhereOf = capability => {
  const q = new URLSearchParams();
  if (capability) {
    q.set('capability', capability);
    if (state.namespace) q.set('namespace', state.namespace);
    if (state.scenario) q.set('scenario', state.scenario);
    if (state.doc) q.set('doc', state.doc);
    if (state.command?.generation) q.set('source', 'catalogue');
    if (state.command?.recorded) {
      q.set('run', state.command.recorded.runId);
      if (runtime.state.childRoot) q.set('child', runtime.state.childRoot);
    }
  }
  return Object.fromEntries(elsewhere.map(v => [v.id, q.size ? `${v.address}?${q}` : v.address]));
};
// From the run's frames, at most twice a second: the run the switch links may change as the live channel delivers.
function shellSoon() { const now = performance.now(); if (now - shellAt > 500) { shellAt = now; renderShell(); } }
function renderShell() {
  if (!watch) return;
  const experience = watch.active, circuit = watch.circuitUrl(), run = heldRun();
  const views = { circuit: circuit.pathname + circuit.search, experience: watch.experienceHref(run, state.capability), ...elsewhereOf(state.capability) };
  const next = experience ? { view: 'experience', subject: experienceSubject, steps: experienceSteps, views }
    : { view: 'circuit', subject: state.capability || null, steps: consoleSteps, views };
  const key = JSON.stringify(next);
  if (key !== shellKey) { shellKey = key; shell.update(next); }
}
// A console step in the shell's trail opens its level in place, as the console's own links do; any other click, or one
// with a modifier, follows its address.
shell.root.addEventListener('click', event => {
  const a = event.target.closest('a[data-pp-step][href]');
  if (!a || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || watch.active) return;
  const step = consoleSteps.find(s => s.route && s.href === a.getAttribute('href'));
  if (step) { event.preventDefault(); maintenance.follow(step.route); }
});
// The live channel, as the run strip says it, in the shell's status bar.
function channel({ label, tone }) {
  if (label === channelSaid) return;
  channelSaid = label;
  shell.status('channel', { value: label, tone });
}
// Reload reads the open capability and the catalogue again, past any copy kept.
function reload() {
  void loadCatalog();
  return open(true, requestedFrom(watch.circuitUrl().searchParams));
}
// The open capability's scenarios for the run strip's choice, offered where it
// declares more than one or a called scenario is open.
function scenarioChoices() {
  if (state.command?.file) return state.command.sources.map(id=>({id,label:id,selected:id===state.capability}));
  const scenarios = state.ws?.scenarios ?? [], current = scenario();
  if (scenarios.length < 2 && !(state.scenario && !current)) return [];
  const names = new Map((runtime.state.deck?.scenarios ?? []).map(s => [s.id, s.name]));
  const said = (key, name) => C.words[key].replace('{name}', name).slice(0, 200);
  const choices = scenarios.map(s => ({ id: s.id, label: said(s.root ? 'strip-scenario-root' : 'strip-scenario-one', names.get(s.id) || s.id), selected: s.id === current?.id }));
  if (state.scenario && !current) choices.push({ id: state.scenario, label: said('strip-scenario-called', names.get(state.scenario) || state.scenario), selected: true });
  return choices;
}
// How far behind the live channel delivers, said in the status line as the strip says it.
let statusLag = '';
const lagText = () => maintenance?.lagSaid()?.text ?? '';
function renderStatus() {
  const d = state.document, deck = runtime.state.deck, parts = [];
  if (state.health) parts.push(el('span', { text: [String(state.health.release).slice(0, 12), state.health.kernelLanguage || state.health.kernelDigest
    ? `kernel ${state.health.kernelLanguage ?? ''} ${String(state.health.kernelDigest ?? '').replace('sha256:', '').slice(0, 12)}`.trim() : null].filter(Boolean).join(' · ') }));
  if (d) parts.push(el('span', { text: `Details read ${new Date(d.readAt).toLocaleTimeString()} · ${state.detailsMs} ms · reading ${String(d.readingDefinitionSha256 ?? '').slice(0, 12)} · estate ${d.estateModelPk}` }));
  else if (state.detailsError) parts.push(el('span', { class: 'error', text: `Details: ${state.detailsError}` }));
  else if (state.command) {
    const count = state.command.operationBindings.length;
    const c = state.command;
    const source = c.recorded ? C.words['circuit-run-source'].replace('{id}', c.recorded.runId.slice(0,8)) +
      (c.recorded.outcome ? ' · ' + c.recorded.outcome : '') : c.file ?? `API catalogue · generation ${c.generation}`;
    parts.push(el('span', { text: [source,c.definition?.slice(7,19),`${count} ${count === 1 ? 'operation' : 'operations'}`].filter(Boolean).join(' · ') }));
  }
  else if (state.capability && !state.sceneError) parts.push(el('span', { text: 'Reading capability details…' }));
  if (deck) parts.push(el('span', { text: `Circuit: database scene ${deck.snapshotDigest?.slice(0, 12) ?? ''} · read ${deck.readAt ? new Date(deck.readAt).toLocaleTimeString() : 'time not reported'}` }));
  else if (state.sceneError) parts.push(el('span', { class: 'error', text: `Circuit: ${state.sceneError}` }));
  if (!state.capability) parts.push(el('span', { text: 'Estate home · following runs across the estate' }));
  const lag = maintenance?.lagSaid();
  statusLag = lag?.text ?? '';
  if (lag) parts.push(el('span', { class: 'status-lag status-lag-' + lag.state, title: lag.about, text: lag.text }));
  $('status').replaceChildren(...(parts.length ? parts : [el('span', { text: 'Ready to read a capability.' })]));
}

// Whether the reader may run a capability: the shell's account menu and sign-in sheet hold the session itself.
async function identity() {
  const s = (await session()).body;
  // Running a capability needs a session where the host says observing does.
  signedIn = Boolean(s?.authenticated) || !s?.observeRequiresSession;
  maintenance?.surfaces();
}
// The objective composer's run: open the universal capability's Runs level and follow it.
async function followObjectiveRun(runId) {
  if (state.capability !== OBJECTIVE_CAPABILITY) return openCapability({ capabilityId: OBJECTIVE_CAPABILITY }, { run: runId, at: 'observe' });
  maintenance.open('observe');
  await runtime.openRun(runId);
}
window.addEventListener('popstate', () => {
  const url = new URL(location.href), previousCircuit = watch.circuitUrl();
  watch.show(url, false);
  const target = watch.circuitUrl();
  if (target.href === previousCircuit.href) { render(); return; }
  const p = target.searchParams, previous = { ...state }, requested = requestedFrom(p), circuit = runtime.selection();
  pendingSelection = null;
  maintenance.restore(p);
  Object.assign(state, { capability: p.get('capability') ?? '', namespace: p.get('namespace') ?? '', scenario: p.get('scenario') ?? '', doc:p.get('doc') });
  if (state.capability !== previous.capability || state.namespace !== previous.namespace || (requested.child ?? null) !== circuit.child ||
      state.doc !== previous.doc || ((requested.run ?? null) !== circuit.run && !runtime.state.deck)) {
    runtime.reset(); open(false, requested); return;
  }
  if (state.scenario !== previous.scenario) { render(); readScene(false, requested); return; }
  if ((requested.run ?? null) !== circuit.run) {
    if (requested.run) runtime.openRun(requested.run);
    else { runtime.reset(); readScene(false, requested); }
  }
  if (requested.detail && requested.detail !== circuit.detail) runtime.openDetail(requested.detail, false, requested.pointer);
  else if (!requested.detail && circuit.detail) runtime.closeDetail();
  runtime.state.selectedNode = maintenance.selected();
  render(); runtime.render();
});

async function loadCatalog() {
  state.catalogRetry = null; state.catalogError = null;
  const catalog = await read('/workspace/circuits');
  if (catalog.ok && Array.isArray(catalog.body?.capabilities)) { state.catalog = catalog.body.capabilities; state.catalogAt = new Date().toISOString(); }
  else {
    const reason = catalog.body?.causeCode || (catalog.ok ? 'unexpected response' : readError(catalog));
    state.catalogError = catalog.status === 401 ? 'Sign in to your workspace to load the capability catalogue.' : `Capability catalogue unavailable (${reason}).`;
    if (catalog.status !== 401) state.catalogRetry = () => { loadCatalog(); };
  }
  maintenance.render();
}
async function openInitial() {
  const requested = requestedFrom(params);
  if (initialExperience) requested.run = initialUrl.searchParams.get('run');
  if (requested.run && (initialExperience || (!state.capability && !state.doc))) {
    const generation = state.serial;
    try {
      const path = '/workspace/runs/' + encodeURIComponent(requested.run);
      const cached = await keptRead(path);
      const reuse = cached && ended(cached.body);
      const run = reuse ? cached.body : await bodyOf(read(path));
      if (generation !== state.serial) return;
      if (run.runId !== requested.run) throw new Error('Run identity is invalid.');
      if (!requested.child || !state.capability) {
        // The run read can name no capability (staging answers an API catalogue run with its ID alone): its retained record names it
        // then, as it names a run's ID opened from the estate home (openRecordedRun).
        const named = run.capability?.subject ? { capabilityId: run.capability.subject, namespaceId: run.capability.namespace ?? null }
          : await read('/workspace/retained-runs/' + encodeURIComponent(requested.run)).then(r => r.ok ? retainedCapability(r.body, requested.run) : null, () => null);
        if (generation !== state.serial) return;
        state.capability = named?.capabilityId ?? state.capability;
        state.namespace = named?.namespaceId ?? state.namespace;
      }
      if (ended(run)) retainedSince = Date.parse(run.startedAt);
      requested.initial = { run, endedAtRead: reuse ? cached.at : new Date().toISOString() };
    } catch (error) {
      if (generation === state.serial) {
        if (initialExperience) watch.failed(error.message);
        else maintenance.opening({ state:'refused', id:requested.run, code:error.message });
      }
      return;
    }
  }
  return open(false, requested);
}
void openInitial();
void loadCatalog();
// Explorer never preselects a capability: without one it is the estate home.
// Only the web gateway supplies kernel details. Desktop already has the
// installed version in the shell's status read.
const healthRead = client === 'desktop'
  ? shell.release().then(version => version ? { release: version } : null)
  : release();
healthRead.catch(() => null).then(health => {
  state.health = health;
  renderStatus();
});
identity().catch(() => {});
