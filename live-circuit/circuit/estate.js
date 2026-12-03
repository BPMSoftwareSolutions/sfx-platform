import { createFlightWorkspace } from './flight-workspace.js';
import { el } from './circuit-viewer.js';
import { validateSnapshot, projectEstate, filterEstateActivity, selectionFromUrl, selectionUrl, instant, executionTiming } from './estate-model.mjs';
import { READER_CONTRACT, readRetainedEstate, validateReaderSnapshot, projectReaderEstate } from './estate-readers-model.mjs';
import { createEstateCircuit, disclosure } from './estate-evidence.js';
import { createEstateSceneCache } from './circuit-scene.js';
import { loginLocation } from './access-policy.mjs';
import { admissionBody, OBJECTIVE_CAPABILITY } from './objective-run.js';
import { createLiveEstate, followLiveEstate } from './estate-live.mjs';
import { createEstateCanvas } from './estate-canvas.js';
import { readEstateView, writeEstateView, clearEstateView, sessionViewScope, normalizeEstateView } from './estate-session-view.mjs';
const $ = id => document.getElementById(id);
const state = selectionFromUrl(location.href);
const titles = { 'flight-plans': 'Flight plans', recordings: 'Flight recordings', flight: 'Flight recording', estate: 'Estate execution topology', capability: 'Capability activity', execution: 'Execution blueprint', provenance: 'Invocation provenance', sessions: 'Session activity', coverage: 'Observation coverage', interval: 'Estate activity over time' };
const labels = { 'outcome-unconfirmed': 'Outcome unconfirmed', 'observed-activity': 'Observed activity', returned: 'Returned', failed: 'Failure captured', connected: 'Connected', disconnected: 'Disconnected', restricted: 'Access limited', partial: 'Partial', 'not-captured': 'Not captured', 'unresolved-identity': 'Unresolved identity', 'revision-gap': 'Revision gap', 'missing-return': 'Missing return' };
let snapshot, scopes = [], principalId, failure = '', busy = false, seekTimer, request, serial = 0, pageIndex = 0, search = '', readerDelivery = false;
let live, liveRequest, liveFrame, catalog = [], catalogPending = false;
const liveSnapshot = () => snapshot?.delivery === 'remote-event-stream';
Object.assign(labels, { 'reader-returned': 'Returned (reader report)', 'reader-failed': 'Failed (reader report)' });
const readerSnapshot = () => snapshot?.contractId === READER_CONTRACT;
const projection = (doc, options) => doc.contractId === READER_CONTRACT ? projectReaderEstate(doc, options) : projectEstate(doc, options);
let declared = true, observed = true, grouping = false, circuit, circuitRoot, circuitKey;
let estateCanvas, estateRoot, flightWorkspace;
const scenes = createEstateSceneCache();
let sceneScope, sceneCapabilities = [];
const sceneRevisionOf = selection => sceneCapabilities.find(c => c.namespaceId === selection.namespaceId && c.capabilityId === selection.capabilityId)?.revision;
const readScene = (selection, signal) => scenes.read(selection, signal, sceneRevisionOf(selection));
let viewSession, canvasView;
function saveView() {
  if (!viewSession) return;
  writeEstateView(sessionStorage, viewSession, { activity: state.activity, search, declared, observed, grouping,
    window: $('window').value, view: state.view, layout: state.layout, canvas: canvasView });
}
function bindView(session) {
  if (viewSession && sessionViewScope(session) === sessionViewScope(viewSession)) return;
  const saved = readEstateView(sessionStorage, session) ?? normalizeEstateView();
  const explicit = new URL(location.href).searchParams;
  for (const key of ['activity', 'view', 'layout']) if (!explicit.has(key)) state[key] = saved[key];
  ({ search, declared, observed, grouping } = saved); $('window').value = saved.window;
  if (explicit.get('chips') === 'blueprint') {
    search = '';
    canvasView = { defaultView:'trace', camera:{fitted:true}, choices:[] };
  } else canvasView = saved.canvas;
  viewSession = session;
}
let objectivePending = false, followedRunId = null, followedExecution = null;
function objectiveButtons() {
  $('estate-objective-run').disabled = objectivePending || !principalId || !scopes.some(s => s.id === state.estate && s.read) || !$('estate-objective-input').value.trim();
  $('estate-open-run').hidden = !followedRunId;
  $('estate-open-run').disabled = !followedExecution;
}
$('estate-objective-input').addEventListener('input', objectiveButtons);
$('estate-objective-form').addEventListener('submit', async event => {
  event.preventDefault();
  if ($('estate-objective-run').disabled) return;
  const submittingPrincipal = principalId;
  objectivePending = true; objectiveButtons();
  const status = $('estate-objective-status'); status.textContent = 'Submitting objective…';
  try {
    if (state.mode !== 'live') {
      navigate({ screen: 'estate', mode: 'live', activity: 'running' });
      status.textContent = 'Connecting to the live feed before submitting…';
      if (!await openLive({ waitForFeed: true }) || principalId !== submittingPrincipal) {
        status.textContent = 'Live feed unavailable. Objective was not submitted.'; return;
      }
    }
    const response = await fetch('/workspace/runs', { method: 'POST', credentials: 'same-origin', redirect: 'error',
      headers: { 'content-type': 'application/json', 'idempotency-key': crypto.randomUUID() },
      body: JSON.stringify(admissionBody($('estate-objective-input').value)) });
    const body = await response.json();
    if (principalId !== submittingPrincipal) return;
    if (response.status === 401) { lostSession(); return; }
    if (!response.ok) throw new Error(typeof body.error === 'string' ? body.error : body.error?.message ?? `Admission unavailable (${response.status})`);
    if (!/^[0-9a-f-]{36}$/i.test(body.runId ?? '')) throw new Error('Admission returned no usable run identity');
    followedRunId = body.runId; followedExecution = null;
    status.textContent = `Run ${followedRunId} admitted. Watching its execution in Estate.`;
    search = ''; navigate({ screen: 'estate', mode: 'live', activity: 'running', source: '', capability: '', execution: '', cell: '', session: '' });
  } catch (error) { status.textContent = `${error.message}. Check the run before submitting again.`; }
  finally { objectivePending = false; objectiveButtons(); }
});
$('estate-open-run').addEventListener('click', () => { if (followedExecution) openExecution(followedExecution); });
const button = (text, action, attrs = {}) => el('button', { type: 'button', text, onclick: action, ...attrs });
const link = (text, patch) => el('a', { href: selectionUrl({ ...state, ...patch }), text, onclick: event => { event.preventDefault(); navigate(patch); } });
const paragraph = (text, className = '') => el('p', { text, class: className });
const panel = (title, children = []) => el('section', { class: 'panel' }, [el('h2', { text: title }), ...children]);
const badge = value => el('span', { class: 'state' }, [el('i', { class: `dot ${value}`, 'aria-hidden': 'true' }), labels[value] ?? value]);
const fields = rows => el('dl', { class: 'fields' }, rows.flatMap(([name, value]) => [el('dt', { text: name }), el('dd', { text: value ?? 'Not captured' })]));
const table = (head, rows) => el('div', { class: 'table-scroll' }, [el('table', {}, [el('thead', {}, [el('tr', {}, head.map(text => el('th', { text, scope: 'col' })))]),
  el('tbody', {}, rows.map(row => el('tr', {}, row.map(value => el('td', {}, [value ?? 'Not captured'])))))])]);
function navigate(patch, push = true) {
  Object.assign(state, patch); pageIndex = 0;
  history[push ? 'pushState' : 'replaceState'](null, '', selectionUrl(state)); render();
  if (state.mode === 'live' && state.activity === 'all') void readCatalog();
}
function clearCircuits() {
  scenes.clear(); sceneScope = null; sceneCapabilities = [];
  estateCanvas?.destroy(); estateCanvas = null; estateRoot = null;
  circuit?.destroy(); circuit = null; circuitRoot = null; circuitKey = null;
}
function clearPrivate() { flightWorkspace?.destroy(); flightWorkspace = null; liveRequest?.abort(); liveRequest = null; live = null; catalog = []; cancelAnimationFrame(liveFrame); liveFrame = null;
  clearCircuits(); snapshot = null; followedExecution = null; $('review-label').hidden = true; }
async function read(path, signal) {
  const response = await fetch(path, { signal, credentials: 'same-origin', redirect: 'error', cache: 'no-store' });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) { const error = new Error(body.error?.code ?? body.error ?? `Read unavailable (${response.status})`); error.status = response.status; throw error; }
  return body;
}
function lostSession() { clearPrivate(); clearEstateView(sessionStorage); viewSession = null; canvasView = null; principalId = null; followedRunId = null; $('estate-objective-input').value = ''; $('estate-objective-status').textContent = ''; $('screen').replaceChildren(); location.replace(loginLocation(selectionUrl(state))); }
async function readScopes(signal, principal) {
  const result = await read('/workspace/estate-execution/scopes', signal);
  if (result.contractId !== 'estate-scopes.v1' || result.status !== undefined && result.status !== 'READ' || result.principalId !== principal || !Array.isArray(result.estates))
    throw new Error('ESTATE_SCOPE_UNQUALIFIED');
  return result;
}
function renderLive() {
  if (!live || state.mode !== 'live' || !principalId) return;
  snapshot = live.snapshot({ principalId, namespaceId: scopes.find(scope => scope.id === state.estate)?.scopeId, estateId: state.estate, minutes: Number($('window').value) });
  if (catalog.length) {
    const seen = new Set(snapshot.capabilities.map(c => JSON.stringify([c.namespaceId, c.capabilityId])));
    snapshot.capabilities.push(...catalog.filter(c => !seen.has(JSON.stringify([c.namespaceId, c.capabilityId]))));
  }
  Object.assign(state, { ...snapshot.interval, at: snapshot.asOf });
  render();
}
function scheduleLive() { if (!liveFrame) liveFrame = requestAnimationFrame(() => { liveFrame = null; renderLive(); }); }
async function readCatalog() {
  if (catalog.length || catalogPending || !liveRequest) return;
  const selected = liveRequest; catalogPending = true;
  try {
    const result = await read('/workspace/circuits', selected.signal);
    if (selected !== liveRequest) return;
    catalog = (result.capabilities ?? []).filter(c => c.namespaceId === scopes.find(scope => scope.id === state.estate)?.scopeId)
      .map(c => ({ ...c, revision: c.revision ?? 'Current catalog' }));
    scheduleLive();
  } catch (error) { if (selected === liveRequest && error.name !== 'AbortError') { failure = `Catalog unavailable: ${error.message}`; renderConnection(); } }
  finally { catalogPending = false; }
}
async function openLive({ reuse = false, waitForFeed = false, resume } = {}) {
  const existing = reuse && liveRequest && !liveRequest.signal.aborted ? live : null;
  const previousSession = sessionViewScope(viewSession), previousScope = scopes.find(s => s.id === state.estate);
  if (!existing) { clearPrivate(); scopes = []; }
  request?.abort(); clearTimeout(seekTimer);
  request = new AbortController(); const current = ++serial;
  busy = true; failure = ''; readerDelivery = false; render();
  try {
    const session = await read('/workspace/session', request.signal);
    if (current !== serial) return;
    if (session.authenticated === false) { lostSession(); return; }
    if (session.authenticated !== true || !session.principalId) throw new Error('SESSION_CHECK_UNAVAILABLE');
    if (principalId && session.principalId !== principalId) { followedRunId = null; $('estate-objective-input').value = ''; $('estate-objective-status').textContent = ''; }
    if (existing && previousSession !== sessionViewScope(session)) clearPrivate();
    bindView(session); principalId = session.principalId; $('identity').textContent = 'Signed in';
    const result = await readScopes(request.signal, principalId);
    if (current !== serial) return;
    scopes = result.estates.filter(scope => scope.read === true);
    if ((!state.estate || state.estate.startsWith('remote:')) && scopes.length) state.estate = scopes[0].id;
    if (!scopes.some(scope => scope.id === state.estate && typeof scope.scopeId === 'string')) throw new Error('ESTATE_RESTRICTED');
    if (result.live?.available !== true || result.live.stream !== '/sfx/v1/estate-execution/stream')
      throw new Error('ESTATE_STREAM_NOT_DECLARED');
    if (state.source && state.source !== 'remote-execution-stream') state.source = '';
    if (existing && existing === live) {
      if (previousScope?.scopeId === scopes.find(s => s.id === state.estate)?.scopeId) { busy = false; renderLive(); return; }
      clearPrivate();
    }
    const scope = scopes.find(s => s.id === state.estate);
    const sessionKey = sessionViewScope(session);
    live = resume && sessionKey && resume.sessionKey === sessionKey && resume.estate === scope.id && resume.scopeId === scope.scopeId
      ? resume.store : createLiveEstate();
    liveRequest = new AbortController(); busy = false;
    renderLive();
    const store = live, signal = liveRequest.signal;
    const ready = waitForFeed ? Promise.withResolvers() : null;
    if (ready) signal.addEventListener('abort', () => ready.resolve(false), { once: true });
    void followLiveEstate({ store, signal, changed: () => {
      const { connection } = store.status();
      if (connection === 'connected' || connection === 'disconnected') ready?.resolve(connection === 'connected');
      scheduleLive();
    }, ended: reason => {
      if (signal.aborted) return;
      if (reason === 'unauthenticated') { lostSession(); return; }
      ++serial; request?.abort(); busy = false;
      clearPrivate(); scopes = [];
      if (reason === 'restricted') { failure = 'ESTATE_RESTRICTED'; render(); return; }
      // The publisher also ends a stream when its identity recheck is unavailable.
      // Hide private views and verify the session and scope before resuming its cursor.
      store.connection('connecting');
      failure = 'Verifying live feed access'; render();
      clearTimeout(seekTimer);
      seekTimer = setTimeout(() => openLive({ resume: { store, sessionKey, estate: scope.id, scopeId: scope.scopeId } }), 1000);
    }, record: value => flightWorkspace?.accept(value) });
    if (state.activity === 'all') void readCatalog();
    return ready?.promise;
  } catch (error) {
    if (current !== serial || error.name === 'AbortError') return;
    if (error.status === 401) { lostSession(); return; }
    if (existing) { clearPrivate(); scopes = []; }
    failure = error.message; busy = false; render();
    if (resume && (error instanceof TypeError || error.status >= 500 || error.message === 'SESSION_CHECK_UNAVAILABLE'))
      seekTimer = setTimeout(() => openLive({ resume }), 5000);
  }
}
async function refresh({ reset = false } = {}) {
  if (state.mode === 'live') return openLive({ reuse: !reset });
  liveRequest?.abort(); liveRequest = null; live = null;
  clearTimeout(seekTimer); request?.abort(); request = new AbortController(); const current = ++serial;
  if (reset) clearPrivate(); busy = true; if (reset) render(); else renderConnection();
  try {
    const session = await read('/workspace/session', request.signal);
    if (current !== serial) return;
    if (session.authenticated === false) { lostSession(); return; }
    if (session.authenticated !== true || !session.principalId) throw new Error('SESSION_CHECK_UNAVAILABLE');
    if (viewSession && (session.principalId !== principalId || sessionViewScope(session) !== sessionViewScope(viewSession))) { clearPrivate(); scopes = []; followedRunId = null; $('estate-objective-input').value = ''; $('estate-objective-status').textContent = ''; }
    bindView(session); principalId = session.principalId; $('identity').textContent = 'Signed in';
    const result = await readScopes(request.signal, principalId);
    if (current !== serial) return;
    scopes = result.estates;
    readerDelivery = result.retained?.available === true;
    if (!readerDelivery && result.delivery !== 'snapshot') throw new Error('ESTATE_RETAINED_UNAVAILABLE');
    if ((!state.estate || state.estate.startsWith('remote:')) && scopes.length) state.estate = scopes[0].id;
    if (!scopes.some(s => s.id === state.estate && s.read === true)) { clearPrivate(); throw new Error(scopes.length ? 'ESTATE_RESTRICTED' : 'NO_AUTHORIZED_ESTATES'); }
    const { start, end } = state;
    const q = new URLSearchParams({ estate: state.estate, start, end });
    if (snapshot && !reset && !readerDelivery) q.set('after', snapshot.cursor);
    const at = new Date(Math.max(instant(start), Math.min(instant(state.at), instant(end), Date.now()))).toISOString();
    if (readerDelivery) q.set('at', at);
    const value = readerDelivery
      ? await readRetainedEstate(result, state.estate, { start, end }, at, read, request.signal)
      : await read(`/workspace/estate-execution/snapshot?${q}`, request.signal);
    const doc = (value.contractId === READER_CONTRACT ? validateReaderSnapshot : validateSnapshot)(value,
      { principalId, estate: state.estate, start, end, ...(readerDelivery ? { at } : {}) });
    if (current !== serial) return;
    snapshot = doc; failure = ''; Object.assign(state, { start, end });
    if (readerDelivery) state.at = doc.asOf;
    history.replaceState(null, '', selectionUrl(state));
  } catch (error) {
    if (current !== serial || error.name === 'AbortError') return;
    if (error.status === 401) { lostSession(); return; }
    // Denial and invalid contracts remove private data; connectivity failures
    // preserve the last authorized snapshot with its original capture cutoff.
    if ([403, 404].includes(error.status) || /MISMATCH|AUTHORIZATION|RESTRICTED|UNQUALIFIED/.test(error.message)) { clearPrivate(); scopes = []; }
    failure = error.message;
  } finally {
    if (current === serial) {
      busy = false; render();
    }
  }
}
function renderConnection() {
  $('refresh').disabled = busy;
  if (state.mode === 'live' && live) {
    const status = live.status(), connected = status.connection === 'connected';
    const description = { connecting: 'Connecting to remote execution feed', replaying: 'Replaying remote execution feed',
      connected: 'Connected to remote execution feed', disconnected: 'Disconnected. Reconnecting to remote execution feed' }[status.connection];
    const node = $('connection'); node.className = `notice ${connected && !status.gap && !status.unsupported ? 'ok' : 'warn'}`;
    node.textContent = `${description} · event cursor ${status.cursor} · last event ${status.lastReceivedAt ?? 'awaiting first event'}.` +
      (status.interruption ? ' ' + status.interruption : '') +
      (status.gap ? ' ' + status.gap : '') + (status.unsupported ? ' The remote publisher is missing execution identity metadata; those circuits cannot be resolved.' : '') + ' Covers runs executed by this API host.' + (failure ? ' ' + failure : '');
    return;
  }
  const stale = snapshot && state.mode === 'live' && (!snapshot.coverage.through || instant(snapshot.coverage.through) < instant(snapshot.interval.start));
  const node = $('connection'); node.className = `notice ${failure || stale ? 'warn' : snapshot ? 'ok' : ''}`;
  node.textContent = busy ? 'Reading authorized estate evidence…' : failure === 'ESTATE_STREAM_NOT_DECLARED' ?
    'This API streams individual runs. An estate-wide live feed is unavailable.' : failure === 'ESTATE_READ_NOT_DECLARED' ?
    'This API has not published the authorized Estate read for this view.' : failure ?
    `${failure.replaceAll('_', ' ')}.${snapshot ? ` Disconnected from updates. Last authorized capture: ${snapshot.asOf}. States remain unconfirmed beyond that capture.` : ' Estate activity is unavailable. No counts or circuit activity are inferred.'}` :
    snapshot ? `${state.mode === 'live' ? 'Live observation' : 'Retained observation'} · ${snapshot.coverage.complete ? 'Source reports complete capture' : 'Partial capture'} · captured through ${snapshot.coverage.through ?? 'unknown'}.${snapshot.reads?.activity?.method === 'GET' ? ' Retained activity currently excludes runs executed by the new API.' : ''}${stale ? ' No capture in this live window; this does not prove that nothing is executing.' : ''}` : 'Choose an authorized estate to begin.';
}
function render() {
  objectiveButtons();
  renderConnection();
  $('title').textContent = titles[state.screen]; document.title = `${titles[state.screen]} · SideFX`;
  $('navigation').replaceChildren(...[['estate', '▦', 'Estate'], ['flight-plans', '◇', 'Flight plans'], ['recordings', '◉', 'Recordings'], ['sessions', '◎', 'Sessions'], ['coverage', '◌', 'Coverage'], ['interval', '◷', 'Intervals']].map(([screen, icon, name]) => {
    const node = link('', { screen }); node.append(el('span', { class: 'nav-icon', text: icon, 'aria-hidden': 'true' }), name);
    if (screen === state.screen || screen === 'recordings' && state.screen === 'flight' || screen === 'estate' && ['capability', 'execution', 'provenance'].includes(state.screen)) node.setAttribute('aria-current', 'page');
    return node;
  }), el('a', { href: '/circuit/explorer' }, [el('span', { class: 'nav-icon', text: '⌕', 'aria-hidden': 'true' }), 'Explorer']));
  const emptyScope = busy ? 'Reading estate scope…' : failure === 'NO_AUTHORIZED_ESTATES' || failure === 'ESTATE_RESTRICTED'
    ? 'No authorized scope available' : 'Estate scope unavailable';
  $('estate').replaceChildren(...(scopes.length ? scopes.map(s => new Option(s.label, s.id)) : [new Option(emptyScope, '')])); $('estate').value = state.estate;
  $('mode').value = state.mode; $('return-live').hidden = state.mode === 'live'; $('window-label').hidden = state.mode !== 'live'; $('retained-inputs').hidden = state.mode !== 'retained';
  if (document.activeElement !== $('start')) $('start').value = state.start;
  if (document.activeElement !== $('end')) $('end').value = state.end;
  $('boundary').textContent = scopes.find(s => s.id === state.estate)?.label ?? 'No authorized estate selected';
  $('breadcrumbs').replaceChildren(link('Estate', { screen: 'estate' }));
  const screen = $('screen');
  const isFlight = ['flight-plans', 'recordings', 'flight'].includes(state.screen);
  $('scope-controls').hidden = isFlight; $('estate-objective-form').hidden = isFlight; $('connection').hidden = isFlight && state.screen !== 'flight';
  if (isFlight) {
    circuit?.destroy(); circuit = null; circuitRoot = null;
    flightWorkspace ??= createFlightWorkspace({ navigate, expired: lostSession, initialView: canvasView,
      viewChanged: view => { canvasView = view; saveView(); } });
    flightWorkspace.update({ state: { ...state }, principalId, snapshot, live, sessionApi: viewSession?.sessionApi });
    if (screen.firstElementChild !== flightWorkspace.element) screen.replaceChildren(flightWorkspace.element);
    $('basis').textContent = 'Flight membership is established by the host. Recording, run outcome, capture coverage, assessment and human review remain separate.';
    return;
  }
  if (flightWorkspace) { flightWorkspace.destroy(); flightWorkspace = null; }
  if (!snapshot) {
    circuit?.destroy(); circuit = null; circuitRoot = null;
    screen.replaceChildren(el('div', { class: 'panel' }, [el('div', { class: 'empty' }, [el('span', { class: 'empty-symbol', text: '◇' }),
      el('h2', { text: busy ? 'Opening the estate workspace' : failure === 'ESTATE_STREAM_NOT_DECLARED' ? 'Estate-wide live activity is unavailable' : failure === 'ESTATE_READ_NOT_DECLARED' ? 'Retained estate activity is unavailable' : 'An authorized estate read is needed' }),
      paragraph('Topology, execution activity and coverage appear here when the estate projection is available. Existing capability and run inspection remains available in Explorer.'),
      el('a', { href: '/circuit/explorer', text: 'Open Capability Explorer →' })])]),
      panel('Observation contract', [paragraph('Declared relationships identify their admitted revision. Observed calls require a parent, call site and child admission. Session references group independent executions without creating causal edges.', 'subtle')]));
    $('basis').textContent = 'Estate read unavailable · Invocation authority is a separate resource decision · No inspected target is invoked';
    $('source').replaceChildren(new Option('All authorized sources', '')); return;
  }
  const model = projection(snapshot, { at: state.mode === 'live' ? snapshot.asOf : state.at, source: state.source });
  const scope = JSON.stringify([sessionViewScope(viewSession), snapshot.authorization.principalId, snapshot.authorization.scopeId,
    snapshot.estate.id, snapshot.estate.revision, live?.status().instance]);
  if (scope !== sceneScope) { clearCircuits(); sceneScope = scope; }
  sceneCapabilities = model.capabilities;
  followedExecution = model.executions.find(e => e.runId === followedRunId && e.capabilityId === OBJECTIVE_CAPABILITY && !e.parent) ?? null;
  objectiveButtons();
  const cap = model.capabilities.find(c => c.key === state.capability), execution = model.executions.find(e => e.key === state.execution);
  $('source').replaceChildren(new Option('All authorized sources', ''), ...model.sources.map(s => new Option(s.label ?? s.id, s.id))); $('source').value = state.source;
  if (cap) $('breadcrumbs').append(' / ', link(cap.label ?? cap.capabilityId, { screen: 'capability' }));
  if (execution) $('breadcrumbs').append(' / ', link(execution.rootExecutionId, { screen: 'execution' }));
  $('basis').replaceChildren(...[`${snapshot.estate.label ?? snapshot.estate.id} · ${readerSnapshot() ? 'owner estate selection' : 'current topology revision'} ${snapshot.estate.revision}`,
    `Snapshot ${snapshot.snapshotId} · ${snapshot.authorization.scopeId}`, `${snapshot.interval.start} ≤ admission${readerSnapshot() ? ' available' : ''} < ${snapshot.interval.end}`,
    `${readerSnapshot() ? 'Activity cutoff' : 'Evidence visible through'} ${new Date(model.cutoff).toISOString()} · ${model.complete ? 'Complete interval' : 'Partial / bounded coverage'}`,
    ...(readerSnapshot() ? ['Retained declared reads · ACTIVE is not proof of liveness · outcomes are reader reports, not individual receipts'] : [])].map(text => el('span', { text })));
  if (snapshot.reviewFixture === true) { $('review-label').hidden = false; $('review-label').textContent = 'LOCAL SYNTHETIC REVIEW · Simulated identity and captures. This is not live estate evidence or user acceptance.'; }
  else $('review-label').hidden = true;
  if (state.screen !== 'execution') { circuit?.destroy(); circuit = null; circuitRoot = null; circuitKey = null; }
  const content = ({ estate: () => estate(model), capability: () => capability(model, cap), execution: () => executionView(model, execution),
    provenance: () => provenance(model, execution), sessions: () => sessions(model), coverage: () => coverage(model), interval: () => interval(model) })[state.screen]();
  if (screen.firstElementChild !== content) screen.replaceChildren(content);
  if (state.screen === 'execution' && execution && circuit) {
    const trace = liveSnapshot() ? live?.trace(execution.runId) : null;
    circuit.update({ execution, sceneRevision: sceneRevisionOf(execution),
      at: model.cutoff, mode: state.mode, view: state.view, layout: state.layout, cell: state.cell, snapshotId: snapshot.snapshotId,
      ...(trace && !trace.gap ? { streamCapture: trace } : {}) });
  }
  if (state.screen === 'estate') requestAnimationFrame(() => drawEdges(model));
  saveView();
}
const metrics = counts => el('div', { class: 'metrics' }, Object.entries(counts).map(([label, value]) => el('div', { class: 'metric' }, [el('strong', { text: String(value) }), el('span', { text: label })])));
function runTimes(execution) {
  const timing = executionTiming(execution);
  const timestamp = value => value ? el('time', { class: 'run-time', datetime: value, title: value },
    [value.slice(0, 10), el('br'), value.slice(11, 23) + ' UTC']) : el('span', { class: 'subtle', text: 'Not captured' });
  const ms = timing.durationMs;
  const duration = ms === null ? 'Not captured' : ms < 1000 ? ms + ' ms' : ms < 60000 ? (ms / 1000).toFixed(3) + ' s' :
    (ms >= 3600000 ? Math.floor(ms / 3600000) + 'h ' : '') + Math.floor(ms % 3600000 / 60000) + 'm ' + (ms % 60000 / 1000).toFixed(1) + 's';
  return [timestamp(timing.startedAt), timestamp(timing.finishedAt), el('span', { class: 'run-duration', text: duration,
    title: ms === null ? 'Both admission and outcome timestamps are required.' : ms + ' ms from admission to outcome' })];
}
const empty = text => el('div', { class: 'empty' }, [el('span', { class: 'empty-symbol', text: '◇' }), paragraph(text)]);
const policy = () => disclosure('Counting and capture policy', readerSnapshot() ? { membership: 'Owner counts distinct instances by admission availability in [start,end).',
  outcome: 'ACTIVE remains unconfirmed; RETURNED/FAILED are owner reports at the requested cutoff, without per-outcome timestamps or receipts.',
  reads: 'Fixed declared read capabilities run under the signed-in user. They never invoke the inspected target.',
  playback: 'Each changed instant requires an owner activity read. Current correlation/source summaries are not historical evidence.',
  continuation: 'Owner cursor is a watermark. Full replacement reads; no resumable delta is claimed.', completeness: snapshot.coverage.basis } : { membership: 'Admissions in [start,end); executions admitted before this interval are outside these counts.',
  distinctIdentity: '(runId, rootExecutionId)', deliveryDeduplication: 'eventId; conflicting event identity withheld', lateEvents: 'Visible no earlier than max(occurredAt, recordedAt); refreshed snapshots may add late facts.',
  completeness: 'Bounded authorized capture only. Missing returns, restricted sources and disconnected reads never imply failure or inactivity.',
  declarationBasis: 'Current topology at its source revision; historical execution authority stays on each instance.' });
function estate(model) {
  const total = model.capabilities.length;
  model = filterEstateActivity(model, state.activity);
  const root = el('div');
  root.append(el('div', { class: 'actions activity-filter', role: 'group', 'aria-label': 'Capability activity filter' },
    [['running', 'Running'], ['invoked', 'Invoked'], ['all', 'All capabilities']].map(([value, label]) => button(label, () => navigate({ activity: value }), { 'aria-pressed': String(state.activity === value) }))));
  root.append(paragraph(state.activity === 'running' ? liveSnapshot() ? 'Watching new invocations on the live feed. An open invocation shows its call tree until its outcome arrives or its run ends.' : 'Invocations awaiting an outcome, with their nested invocation trees. Completed parents and children stay for context; missing outcomes do not prove continued activity.' :
    state.activity === 'invoked' ? 'Capabilities invoked in the selected interval, including completed invocations and their nested children.' : 'All capabilities declared in this estate.', 'subtle'));
  const basis = liveSnapshot() && !catalog.length ? 'invoked capabilities' : 'capabilities';
  root.append(paragraph(`Showing ${model.capabilities.length} of ${total} ${basis}`, 'activity-summary subtle'));
  root.append(metrics({ 'visible capabilities': model.capabilities.length, 'distinct executions': model.counts.distinct, [readerSnapshot() ? 'returns reported' : 'returns captured']: model.counts.returned, [readerSnapshot() ? 'failures reported' : 'failures captured']: model.counts.failed, 'outcomes unconfirmed': model.counts.unconfirmed }));
  if (liveSnapshot() && state.activity === 'running') {
    const recent = projection(snapshot).executions.filter(e => e.terminal).sort((a, b) => availableTime(b.terminal) - availableTime(a.terminal)).slice(0, 12);
    if (recent.length) root.append(panel('Recently completed', [paragraph('Short executions remain available here after they finish.', 'subtle'),
      table(['Capability', 'Outcome', 'Started (UTC)', 'Finished (UTC)', 'Duration', 'Run / execution'], recent.map(e => [button(e.capabilityId, () => openExecution(e)), labels[e.state], ...runTimes(e), el('div', {}, [el('div', { text: e.runId }), el('small', { text: e.rootExecutionId })])]))]));
  }
  const filter = el('input', { class: 'search', type: 'search', 'aria-label': 'Filter capabilities', placeholder: 'Find a capability in this estate', value: search });
  filter.oninput = () => { search = filter.value; const focused = document.activeElement === filter; render(); if (focused) { const next = document.querySelector('.search'); next.focus(); next.setSelectionRange(search.length, search.length); } };
  const toggles = el('div', { class: 'graph-controls' });
  for (const [label, checked, change] of [['Declared links', declared, v => declared = v], [readerSnapshot() ? 'Reported calls' : 'Observed calls', observed, v => observed = v], ['Session grouping', grouping, v => grouping = v]]) {
    const input = el('input', { type: 'checkbox', 'aria-label': label }); input.checked = checked; input.onchange = () => { change(input.checked); render(); }; toggles.append(el('label', {}, [input, label]));
  }
  root.append(filter, toggles, el('div', { class: 'sources' }, model.sources.length ? model.sources.map(s => el('span', { class: 'source' }, [badge(s.state), ` ${s.label ?? s.id}`])) : [paragraph('Source coverage not reported.')]));
  const cards = model.capabilities.filter(c => `${c.label} ${c.capabilityId}`.toLowerCase().includes(search.toLowerCase()));
  estateCanvas ??= createEstateCanvas({ inspect: c => navigate({ screen: 'capability', capability: c.key, execution: '', cell: '' }),
    initialView: canvasView, readScene, changed: view => { canvasView = view; saveView(); } });
  estateCanvas.update({ capabilities: cards, live: liveSnapshot() ? live : null, mode: state.mode, at: model.cutoff, snapshotId: snapshot.snapshotId, layoutChanged: () => drawEdges(model) });
  const footer = el('div');
  if (!cards.length) footer.append(empty(search ? 'No capabilities match this search within the selected activity filter.' : state.activity === 'running' ?
    'No running invocations are visible in the available capture. Use Invoked to review completed work, or All capabilities to browse the estate.' :
    'No invocations are visible in the selected interval.'));
  footer.append(el('div', { class: 'legend' }, [el('span', {}, [el('i'), 'Declared relationship']), el('span', {}, [el('i', { class: 'observed-line' }), readerSnapshot() ? 'Reported invocation (current provenance)' : 'Observed invocation']), el('span', {}, [el('i', { class: 'session-line' }), 'Session context'])]));
  if (grouping) footer.append(sessions(model));
  footer.append(policy());
  if (!estateRoot) estateRoot = el('div', {}, [root, estateCanvas.element, footer]);
  else { estateRoot.firstElementChild.replaceWith(root); estateRoot.lastElementChild.replaceWith(footer); }
  return estateRoot;
}
function drawEdges(model) {
  model = filterEstateActivity(model, state.activity);
  const graph = $('topology'); if (!graph) return;
  graph.querySelector('.graph-lines')?.remove(); const bounds = graph.getBoundingClientRect(), scale = bounds.width / graph.offsetWidth || 1;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'graph-lines'); svg.setAttribute('aria-hidden', 'true');
  const cards = new Map([...graph.querySelectorAll('[data-capability]')].map(n => [n.dataset.capability, (() => { const b = n.getBoundingClientRect(); return { left: (b.left - bounds.left) / scale, right: (b.right - bounds.left) / scale, top: (b.top - bounds.top) / scale, bottom: (b.bottom - bounds.top) / scale, width: b.width / scale, height: b.height / scale }; })()]));
  const lines = [...(declared ? model.relationships.map(r => ({ from: r.from, to: r.to, color: '#47687e' })) : []),
    ...(observed ? model.calls.map(c => ({ from: c.parent.capabilityKey, to: c.child.capabilityKey, color: '#60d9f1', call: true })) : [])];
  for (const edge of lines) {
    const from = cards.get(edge.from), to = cards.get(edge.to); if (!from || !to || edge.from === edge.to) continue;
    const down = to.top > from.top + from.height / 2, right = to.left > from.left;
    const x1 = (down ? from.left + from.width / 2 : right ? from.right + 5 : from.left - 5), y1 = (down ? from.bottom + 5 : from.top + from.height / 2);
    const x2 = (down ? to.left + to.width / 2 : right ? to.left - 5 : to.right + 5), y2 = (down ? to.top - 5 : to.top + to.height / 2);
    const path = document.createElementNS(svg.namespaceURI, 'path'); path.setAttribute('d', `M${x1},${y1} L${x1},${(y1 + y2) / 2} L${x2},${(y1 + y2) / 2} L${x2},${y2}`);
    path.setAttribute('stroke', edge.color); path.setAttribute('fill', 'none'); path.setAttribute('stroke-width', edge.call ? '2' : '1'); svg.append(path);
    if (edge.call) { const arrow = document.createElementNS(svg.namespaceURI, 'path'); arrow.setAttribute('d', down ? `M${x2 - 5},${y2 - 8} L${x2},${y2} L${x2 + 5},${y2 - 8}` : `M${x2 + (right ? -8 : 8)},${y2 - 5} L${x2},${y2} L${x2 + (right ? -8 : 8)},${y2 + 5}`); arrow.setAttribute('stroke', edge.color); arrow.setAttribute('fill', 'none'); svg.append(arrow); }
  }
  graph.prepend(svg);
}
function openExecution(e, screen = 'execution') { navigate({ screen, execution: e.key, capability: e.capabilityKey, cell: '' }); }
function instanceTable(items) {
  return items.length ? table(['Execution instance', 'Captured source', 'State', 'Started (UTC)', 'Finished (UTC)', 'Duration', ''], items.map(e => [button(e.rootExecutionId, () => openExecution(e)), e.sourceId ?? 'Not captured', badge(e.state), ...runTimes(e), button('Provenance →', () => openExecution(e, 'provenance'))])) : empty('No matching executions in the available capture. Missing telemetry does not establish inactivity.');
}
function capability(model, cap) {
  if (!cap) return empty('The selected capability is unavailable in this authorized snapshot. Return to Estate to choose a visible capability.');
  $('title').textContent = cap.label ?? cap.capabilityId;
  const items = cap.executions, consumers = new Map();
  for (const e of items) { const client = e.ingress?.authenticatedClientRef; if (client) consumers.set(client, (consumers.get(client) ?? 0) + 1); }
  return el('div', {}, [metrics({ 'distinct executions': items.length, 'authenticated consumers captured': consumers.size, 'outcomes unconfirmed': items.filter(e => !e.terminal && !e.ownerOutcome).length }),
    el('div', { class: 'grid-2' }, [el('div', { class: 'stack' }, [panel('One canonical capability', [fields([['Capability', cap.capabilityId], ['Namespace', cap.namespaceId], ['Current source revision', cap.revision]]), paragraph('Each execution keeps its captured authority revision and its own testimony.', 'subtle')]),
      panel('Captured consumers', [consumers.size ? table(['Authenticated reference', 'Distinct executions'], [...consumers].map(([client, count]) => [client, String(count)])) : paragraph('Authenticated consumer attribution is not captured.', 'subtle')])]),
      panel('Execution instances', [instanceTable(items.slice(pageIndex * 8, (pageIndex + 1) * 8)), el('div', { class: 'section-tail' }, [paragraph(`Showing ${Math.min(items.length, pageIndex * 8 + 1)}–${Math.min(items.length, (pageIndex + 1) * 8)} of ${items.length}`, 'subtle'),
        button('Previous', () => { pageIndex--; render(); }, { ...(pageIndex === 0 ? { disabled: '' } : {}) }), button('Next', () => { pageIndex++; render(); }, { ...((pageIndex + 1) * 8 >= items.length ? { disabled: '' } : {}) })])])]), policy()]);
}
function executionView(model, execution) {
  if (!execution) { circuit?.destroy(); circuit = null; circuitRoot = null; return empty('This execution has no visible admission at the selected instant or is outside the authorized interval.'); }
  if (!circuitRoot || circuitKey !== execution.key) {
    circuit?.destroy(); circuitRoot = el('div', { class: 'estate-circuit' }); circuitKey = execution.key;
    circuit = createEstateCircuit(circuitRoot, cell => navigate({ cell: cell ?? '' }, false), { readScene, sceneRevisionOf });
  }
  const controls = el('div', { class: 'actions' }, [button('← Back to capability', () => navigate({ screen: 'capability' })), button('Provenance', () => navigate({ screen: 'provenance' })),
    ...['linear', 'paged'].map(view => button(view === 'linear' ? 'Linear' : 'Paged', () => navigate({ view }, false), { 'aria-pressed': String(state.view === view) })),
    ...['combined', 'separate'].map(layout => button(layout === 'combined' ? 'Combined' : 'Separate', () => navigate({ layout }, false), { 'aria-pressed': String(state.layout === layout) }))]);
  return el('div', {}, [controls, panel('Selected execution', [fields([['Root execution', execution.rootExecutionId], ['Owning run', execution.runId], ['Captured authority', execution.authorityRevision], ['State', labels[execution.state]], ...runTimes(execution).map((value, i) => [['Started (UTC)', 'Finished (UTC)', 'Duration'][i], value]), ['Scene basis', 'Current declaration; historical scene unavailable']])]), circuitRoot,
    disclosure(readerSnapshot() ? 'Declared reader evidence for this instance' : 'Captured instance facts at this instant', execution.readerEvidence ?? execution.facts), paragraph('Inspection performs reads only. Permission to read this execution does not grant permission to invoke a capability.', 'subtle')]);
}
function provenance(model, execution) {
  if (!execution) return empty('Select an execution with a visible admission to inspect its provenance.');
  const ingress = execution.ingress ?? {}, calls = model.calls.filter(c => c.parent.key === execution.key), parent = model.calls.find(c => c.child.key === execution.key);
  return el('div', {}, [el('div', { class: 'actions' }, [button('← Execution blueprint', () => navigate({ screen: 'execution' }))]), el('div', { class: 'grid-2' }, [panel('Execution boundary', [el('div', { class: 'provenance-boundary' }, [
    el('div', { class: 'outside' }, [paragraph('Outside SideFX'), paragraph('External-only activity is not observed.', 'subtle'), el('div', { class: 'provenance-node' }, [ingress.authenticatedClientRef ?? 'Caller attribution unavailable', el('small', { text: ingress.callerSuppliedLabel ? `Caller-supplied label: ${ingress.callerSuppliedLabel}` : 'No inferred external agent internals' })])]),
    el('div', { class: 'inside' }, [paragraph('Captured inside the selected estate', 'subtle'), el('div', { class: 'provenance-node' }, [execution.capabilityId, el('small', { text: execution.rootExecutionId })]),
      ...calls.flatMap(c => [el('div', { class: 'call-arrow', text: readerSnapshot() ? '↓ Reported invocation' : '↓ Observed invocation' }), button(c.child.capabilityId, () => openExecution(c.child), { class: 'provenance-node' })])])])]),
    panel(readerSnapshot() ? 'Current reader provenance' : 'Recorded provenance', [...(readerSnapshot() ? [paragraph('The owner reports admission provenance for these visible instances. These fields have no individual capture times and do not reconstruct provenance at the selected instant.', 'subtle')] : []), fields([['Entry surface', ingress.surface], ['Ingress receipt', ingress.receiptRef], ['Authenticated client', ingress.authenticatedClientRef], ['Caller classification', ingress.classificationBasis],
      ['Parent execution', parent?.parent.rootExecutionId ?? (execution.parent ? 'Recorded parent unavailable in this interval' : execution.rootKind === 'independent' ? 'Independent root recorded at ingress' : 'Not captured')],
      ['Call-site cell', execution.parent?.invokingCellId], ['Call-site execution', execution.parent?.invokingCellExecutionId], ['Session correlation', execution.correlation ?? 'Not captured'], ['Child admission', execution.admissionRef]]),
      disclosure('Ingress and admission evidence', { ingress, parent: execution.parent ?? null, admissionRef: execution.admissionRef }), paragraph('Correlation is context. It does not establish invocation parentage.', 'subtle')])])]);
}
function sessions(model) {
  const groups = [...model.sessions].filter(([id]) => !state.session || state.session === id);
  return panel('Correlated observations', [paragraph('Only captured correlation references group these executions. Each independent root remains distinct.', 'subtle'),
    ...groups.map(([id, items]) => el('section', { class: 'session-group' }, [el('h3', { text: id }), table(['Execution', 'Evidence', 'Relationship'], items.map(e => [button(e.capabilityId + ' · ' + e.rootExecutionId, () => openExecution(e)), 'Capability admission captured', model.calls.some(c => c.child.key === e.key) ? 'Observed child (inspect call site)' : e.parent ? 'Parent evidence incomplete or outside interval' : e.rootKind === 'independent' ? 'Independent root recorded' : 'Parentage not captured']))])),
    ...(!groups.length ? [empty('No authorized correlation references are captured at this instant.')] : []),
    ...(model.interactions.length ? [el('h3', { text: 'Separately captured interaction events' }), table(['Interaction', 'Correlation', 'Evidence'], model.interactions.map(e => [e.label ?? e.eventId, e.correlationRef ?? 'Not captured', e.evidenceRef ?? 'Not captured']))] : []),
    paragraph('Local UI navigation is not a capability invocation. Interaction events do not illuminate a circuit.', 'subtle')]);
}
function coverage(model) {
  return el('div', { class: 'grid-2 coverage-grid' }, [panel('Coverage by source', [el('div', { class: `notice ${model.complete ? 'ok' : 'warn'}`, text: model.complete ? 'Complete captured interval for this authorized scope' : 'Partial capture coverage' }),
    table(['Source', 'Capture state', 'Consequence'], model.sources.map(s => [s.label ?? s.id, badge(s.state), s.detail ?? 'Coverage detail not reported'])),
    paragraph('External-only activity falls outside this observation boundary. Restricted information stays withheld.', 'subtle'), policy()]),
    panel('Evidence gaps', [model.diagnostics.length ? table(['State', 'Detail'], model.diagnostics.map(d => [labels[d.state] ?? d.state, d.detail])) : paragraph('No additional gap records in this bounded snapshot. This alone does not certify complete capture.', 'subtle'),
      disclosure('Capture basis', snapshot.coverage)])]);
}
const availableTime = fact => Math.max(instant(fact.occurredAt), instant(fact.recordedAt));
function interval(model) {
  const slider = el('input', { class: 'scrubber', type: 'range', 'aria-label': 'Selected instant', min: String(instant(snapshot.interval.start)), max: String(readerSnapshot() ? instant(snapshot.interval.end) : Math.min(instant(snapshot.interval.end), instant(snapshot.asOf))), step: '1', value: String(model.cutoff) });
  slider.oninput = () => { clearTimeout(seekTimer); liveRequest?.abort(); if (readerSnapshot()) { ++serial; request?.abort(); busy = false; } state.mode = 'retained'; state.at = new Date(Number(slider.value)).toISOString(); navigate({}, false); $('screen').querySelector('.scrubber')?.focus(); if (readerSnapshot()) seekTimer = setTimeout(() => refresh(), 250); };
  const range = instant(snapshot.interval.end) - instant(snapshot.interval.start);
  return el('div', { class: 'grid-2' }, [panel('Captured execution timeline', [paragraph(readerSnapshot() ? 'Selecting an instant reads the owner again. Bars end at the selected cutoff; the reader does not return exact outcome times.' : 'Only evidence available at the selected instant is displayed.', 'subtle'), slider,
    paragraph(new Date(model.cutoff).toISOString(), 'timestamp'), el('div', { class: 'timeline' }, model.executions.map(e => {
      const left = (instant(e.occurredAt) - instant(snapshot.interval.start)) / range * 100;
      const right = ((e.terminal ? Math.max(instant(e.terminal.occurredAt), instant(e.terminal.recordedAt)) : model.cutoff) - instant(snapshot.interval.start)) / range * 100;
      const inspect = button(e.capabilityId, () => openExecution(e)); inspect.append(el('small', { text: e.rootExecutionId }));
      return el('div', { class: 'time-row' }, [inspect, el('div', { class: 'time-track', 'aria-label': `${e.rootExecutionId}: ${labels[e.state]}` }, [el('span', { class: 'time-bar', style: `left:${Math.max(0, left)}%;width:${Math.max(.3, right - left)}%` })])]); })),
    ...(!model.executions.length ? [empty('No admissions captured at this instant.')] : [])]), panel('At the selected instant', [metrics({ 'distinct executions': model.counts.distinct, [readerSnapshot() ? 'returns reported' : 'returns captured']: model.counts.returned }),
      fields([['Mode', state.mode === 'live' ? 'Live observation' : 'Retained interval'], ['Capture basis', snapshot.coverage.basis ?? 'Not reported'], ['Completeness', model.complete ? 'Complete' : 'Partial / bounded'], [readerSnapshot() ? 'Owner watermark (full reads)' : 'Resume cursor', snapshot.cursor]]),
      paragraph('Later admissions and outcomes remain hidden. Returning to live refreshes authorization and coverage.', 'subtle'), button('Return to live', returnLive, { class: 'primary' })])]);
}
function returnLive() { navigate({ mode: 'live' }); void refresh({ reset: true }); }
$('return-live').onclick = returnLive;
$('refresh').onclick = () => { if (state.mode === 'retained') clearCircuits(); return refresh({ reset: /CURSOR|RETENTION/.test(failure) }); };
$('estate').onchange = () => { navigate({ estate: $('estate').value, capability: '', execution: '', cell: '', session: '' }); void refresh({ reset: true }); };
$('mode').onchange = () => { state.mode = $('mode').value; navigate({}); void refresh({ reset: true }); };
$('window').onchange = renderLive;
$('source').onchange = () => navigate({ source: $('source').value });
$('scope-controls').onsubmit = event => {
  event.preventDefault(); const start = $('start').value, end = $('end').value;
  if (!Number.isFinite(instant(start)) || !(instant(end) > instant(start)) || instant(end) - instant(start) > 86400000) { failure = 'Choose a valid interval of at most 24 hours using ISO timestamps.'; renderConnection(); return; }
  navigate({ start: new Date(instant(start)).toISOString(), end: new Date(instant(end)).toISOString(), at: new Date(instant(end)).toISOString(), mode: 'retained' }); void refresh({ reset: true });
};
window.addEventListener('popstate', () => { const old = { ...state }; Object.assign(state, selectionFromUrl(location.href));
  if (old.mode !== state.mode || old.estate !== state.estate || state.mode === 'retained' && (old.start !== state.start || old.end !== state.end)) void refresh({ reset: true });
  else if (state.mode === 'live' && live) renderLive(); else if (readerSnapshot() && old.at !== state.at) void refresh(); else render(); });
window.addEventListener('resize', () => { if (snapshot && state.screen === 'estate') drawEdges(projection(snapshot, { at: state.mode === 'live' ? snapshot.asOf : state.at, source: state.source })); });
window.addEventListener('pagehide', () => { ++serial; request?.abort(); liveRequest?.abort(); clearTimeout(seekTimer); clearCircuits(); });
window.addEventListener('pageshow', event => { if (event.persisted) void refresh({ reset: true }); });
render(); await refresh();
