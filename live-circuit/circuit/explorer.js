// The shared capability console consumes published reads. The
// console (maintenance.js) draws the scenario circuit and opens each part one
// level beneath it. The circuit runtime (circuit-runtime.js) supplies live and
// replayed evidence, run controls, Observe and declared detail. This module
// owns the reads, the selection and the address.
import { createMaintenance } from './maintenance.js';
import { workspaceUrl } from './workspace-url.mjs';
import { $, json, session, signOut, release, footerRelease } from './site.js';
import { el } from './dom.js';
import { createCircuitRuntime } from './circuit-runtime.js';
import { workspace, selectionForScene } from './explorer-model.mjs';
import { createObjectiveRun, admissionBody, OBJECTIVE_CAPABILITY } from './objective-run.js';
import { mountPane, headerSlots, consoleSlots } from './explorer-shell.js';
import { mountSprite } from './console-blocks.js';
import { C } from './console-data.js';
import { mountFooter } from './footer.js';
import { keptRead } from './workspace-reads.js';
import kinds from './experience/data/kinds.json' with { type: 'json' };
import { createLiveWatch } from './live-watch.js';
import { ended, retainedCapability } from './estate-runs.mjs';

const initialUrl = new URL(location.href);
const initialExperience = initialUrl.pathname === '/circuit/experience';
const params = initialExperience && history.state?.circuit ? new URL(history.state.circuit, location.origin).searchParams : initialUrl.searchParams;
const requestedFrom = p => ({ detail: p.get('detail'), pointer: p.get('pointer') ?? '', run: p.get('run'), child: p.get('child') });
const state = { capability: params.get('capability') ?? (params.has('run') ? '' : params.get('cap') ?? ''), namespace: params.get('namespace') ?? '', scenario: params.get('scenario') ?? '',
  catalog: [], catalogAt: null, catalogError: null, catalogRetry: null, document: null, ws: null, detailsError: null, detailsMs: null, sceneError: null,
  serial: 0, sceneSerial: 0, health: null };
// The unavailable state belongs to the reader that failed.
const read = path => json(path).catch(() => ({ ok: false, status: 0 }));
const readError = result => result.body?.error?.code ?? (typeof result.body?.error === 'string' ? result.body.error : result.status ? `HTTP ${result.status}` : 'connection unavailable');

// Mount the landmarks and every control before reading workspace data.
mountSprite();
mountPane($('region-header'), 'header', headerSlots());
mountPane($('region-console'), 'main', consoleSlots());
mountFooter();

let maintenance, watch, pendingSelection = null, signedIn = true;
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
    if (url.href !== ordinary.href) {
      promise.then(result => {
        if (declarations.get(url.href) !== promise) return;
        declarations.delete(url.href);
        if (result.ok) declarations.set(ordinary.href, promise);
      });
    }
  }
  return declarations.get(url.href);
}
async function bodyOf(reading) {
  const r = await reading;
  if (!r.ok) throw new Error(readError(r));
  return r.body;
}
// The universal capability's objective composer, always in the run strip. Run
// admits it, then Explorer opens that capability's Runs level and follows the run.
const objective = createObjectiveRun({
  words: C.runs,
  changed: () => maintenance?.surfaces(),
  admit: objective => json('/workspace/runs', { method: 'POST',
    headers: { 'idempotency-key': crypto.randomUUID() }, body: JSON.stringify(admissionBody(objective)) }),
  follow: followObjectiveRun,
  signIn: () => { location.assign('/circuit/login?return=' + encodeURIComponent(location.pathname + location.search)); },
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
  frame: (...args) => { maintenance?.frame(...args); watch?.frame(); if (lagText() !== statusLag) renderStatus(); },
  prepareReplay: playback => maintenance?.prepareReplay(playback),
  openRun: (row, options) => openRun(row, options),
  runsChanged: () => maintenance?.runsChanged(),
  authenticationRequired: () => identity($('identity')).catch(() => {})
});
maintenance = createMaintenance({ state, runtime, scenario: () => scenario(), sync: syncUrl, openCapability, openChild, readScene: readExecutedScene,
  objective, openRun, openRecordedRun, changeScenario, scenarios: scenarioChoices, signedIn: () => signedIn });
maintenance.restore(params);
objective.refresh();

// A navigation owns its run and child identity while the scene is loading.
// A known run can be observed while its declaration is still in flight.
watch = createLiveWatch({ runtime, maintenance, declaration: (path, refresh) => bodyOf(declaration(path, refresh)),
  read: path => bodyOf(read(path)), requestedRun: () => pendingSelection?.run, render });
watch.show(initialUrl);
function syncUrl(push = false) {
  const url = watch.circuitUrl(), circuit = pendingSelection ?? runtime.selection();
  for (const key of ['node', 'row', 'page', 'detailPage', 'view', 'nestedLayout', 'display']) url.searchParams.delete(key);
  for (const [key, value] of [['capability', state.capability], ['namespace', state.namespace], ['scenario', state.scenario],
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
  Object.assign(state, { document: null, ws: null, detailsError: null, detailsMs: null });
  render();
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
    if (!r.ok) state.detailsError = readError(r);
    else try { state.document = r.body; state.ws = workspace(r.body); state.namespace ||= r.body.namespaceId ?? ''; }
    catch (error) { state.detailsError = error.message; }
    render();
  });
  await Promise.allSettled([details, readScene(refresh, requested)]);
}
async function readScene(refresh = false, requested = {}) {
  const serial = ++state.sceneSerial;
  pendingSelection = requested;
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
    state.sceneError = readError(r); runtime.clear(`Circuit unavailable (${state.sceneError}).`);
    runtime.selectInput({ capabilityId: state.capability, namespaceId: state.namespace }, requested.run);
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
  if (r.ok && requested.replay) runtime.replay();
  render(); runtime.render();
}
function changeScenario(id) {
  maintenance.reset();
  state.scenario = id;
  syncUrl(true); render(); readScene(false, {});
}
function openCapability(item, requested = {}) {
  const id = item.capabilityId;
  if (id !== state.capability || requested.run !== runtime.state.apiId) { declarations.clear(); retainedSince = null; }
  maintenance.reset(requested.at, requested.n, requested.look);
  if (id !== state.capability || (item.namespaceId ?? '') !== state.namespace || requested.run) runtime.reset();
  Object.assign(state, { capability: id, namespace: item.namespaceId ?? '', scenario: requested.scenario ?? '' });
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
  if (!watch?.active) renderHeader();
  renderStatus();
  watch?.frame();
}
function renderHeader() {
  document.title = `${state.capability ? state.capability + ' · ' : ''}Capability console · SFX`;
}
// The open capability's scenarios for the run strip's choice, offered where it
// declares more than one or a called scenario is open.
function scenarioChoices() {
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
  if (state.health) parts.push(el('span', { text: `${state.health.release} · kernel ${state.health.kernelLanguage ?? ''} ${String(state.health.kernelDigest ?? '').replace('sha256:', '').slice(0, 12)}` }));
  if (d) parts.push(el('span', { text: `Details read ${new Date(d.readAt).toLocaleTimeString()} · ${state.detailsMs} ms · reading ${String(d.readingDefinitionSha256 ?? '').slice(0, 12)} · estate ${d.estateModelPk}` }));
  else if (state.detailsError) parts.push(el('span', { class: 'error', text: `Details: ${state.detailsError}` }));
  else if (state.capability) parts.push(el('span', { text: 'Reading capability details…' }));
  if (deck) parts.push(el('span', { text: `Circuit: database scene ${deck.snapshotDigest?.slice(0, 12) ?? ''} · read ${deck.readAt ? new Date(deck.readAt).toLocaleTimeString() : 'time not reported'}` }));
  else if (state.sceneError) parts.push(el('span', { class: 'error', text: `Circuit: ${state.sceneError}` }));
  if (!state.capability) parts.push(el('span', { text: 'Estate home · following runs across the estate' }));
  const lag = maintenance?.lagSaid();
  statusLag = lag?.text ?? '';
  if (lag) parts.push(el('span', { class: 'status-lag status-lag-' + lag.state, title: lag.about, text: lag.text }));
  $('status').replaceChildren(...(parts.length ? parts : [el('span', { text: 'Ready to read a capability.' })]));
}

// Identity, catalogue and controls.
async function identity(node) {
  if (!node) return;
  const s = (await session()).body;
  // Running a capability needs a session where the host says observing does.
  signedIn = Boolean(s?.authenticated) || !s?.observeRequiresSession;
  maintenance?.surfaces();
  if (s?.authenticated) {
    const out = el('button', { type: 'button', class: 'button secondary small', text: 'Sign out' });
    out.addEventListener('click', async () => { out.disabled = true; await signOut(); location.reload(); });
    node.replaceChildren(el('span', { class: 'who', text: `Signed in as ${s.identifier ?? 'principal ' + s.principalId.slice(0, 8)}` }), out);
  } else {
    const parts = [el('a', { class: 'button secondary small', href: `/circuit/login?return=${encodeURIComponent(location.pathname + location.search)}`, text: 'Sign in' })];
    if (s?.observeRequiresSession) parts.push(el('small', { class: 'who', text: 'Observe requires sign-in' }));
    node.replaceChildren(...parts);
  }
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
  Object.assign(state, { capability: p.get('capability') ?? '', namespace: p.get('namespace') ?? '', scenario: p.get('scenario') ?? '' });
  if (state.capability !== previous.capability || state.namespace !== previous.namespace || (requested.child ?? null) !== circuit.child) {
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
  if (initialExperience && requested.run) {
    const generation = state.serial;
    try {
      const path = '/workspace/runs/' + encodeURIComponent(requested.run);
      const cached = await keptRead(path);
      const reuse = cached && ended(cached.body);
      const run = reuse ? cached.body : await bodyOf(read(path));
      if (generation !== state.serial) return;
      if (run.runId !== requested.run) throw new Error('Run identity is invalid.');
      if (!requested.child || !state.capability) {
        state.capability = run.capability?.subject ?? state.capability;
        state.namespace = run.capability?.namespace ?? state.namespace;
      }
      if (ended(run)) retainedSince = Date.parse(run.startedAt);
      requested.initial = { run, endedAtRead: reuse ? cached.at : new Date().toISOString() };
    } catch (error) {
      if (generation === state.serial) watch.failed(error.message);
      return;
    }
  }
  return open(false, requested);
}
void openInitial();
void loadCatalog();
// Explorer never preselects a capability: without one it is the estate home.
read('/workspace/home').then(host => {
  if (!host.ok) return;
  const env = $('env');
  if (env && host.body?.environment) { env.textContent = host.body.environment; env.hidden = false; }
});
release().catch(() => null).then(health => {
  state.health = health;
  footerRelease($('release'), health);
  renderStatus();
});
identity($('identity')).catch(() => { if ($('identity')) $('identity').textContent = 'Session details unavailable'; });
