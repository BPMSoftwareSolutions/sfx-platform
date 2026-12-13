import { workspaceUrl } from './workspace-url.mjs';
// Circuit runtime: the live and replay evidence, run controls, declared detail
// and Observe for the selected database scene. Explorer draws the scene with the
// capability console and owns capability, scenario and level selection. This
// module draws no circuit: each frame hands the traversal state to the console
// (shell.frame), which lights its own drawing.
//
// Page contract ids: #inspector and #declaration-detail (component levels), and
// the Observe and run-context panels. The run strip and the Runs level are the
// console's pages (run-surfaces.js): they act through the methods returned here
// (replayLatest, togglePause, step, seekFraction, speed, live).
import { el } from './dom.js';
import { newRun, applyRecord, observeRecord } from './deck-trace.js';
import { runReplayTimeline } from './run-evidence.mjs';
import { bootModule } from './kernel/js/boot.js';
import { buildTraversal, traversalState, LiveMotion } from './traversal.js';
import { createObservePanel } from './observe-panel.js';
import { createRunContext } from './run-context.js';
import { createViewRuntime, readView } from './view-runtime.js';
import { executionGraph, scopeExecution } from './nested-execution.js';
import { liveRow, joinedRow, bareRunId } from './estate-runs.mjs';

// A missing or stale writing holds only the control that asks for it.
const load = id => bootModule(id).then(standIn => ({ standIn }), error => ({ error }));
const [replayClock, navigation] = await Promise.all([load('playback-clock'), load('navigation')]);

const $ = id => document.getElementById(id);
const json = async (url, signal) => { const response = await fetch(url, { signal }); const body = await response.json(); if (!response.ok) throw new Error(body.error ?? `Read failed (${response.status})`); return body; };
const paragraph = (text, className = '') => el('p', { text, class: className });
// A failed declared view is a named, visible state: the refusal code stays on
// the node, and nothing renders in its place.
const namedRefusal = (code, text) => { const node = paragraph(text, 'warning'); node.dataset.refusal = code; return node; };
const details = (title, value) => el('details', {}, [el('summary', { text: title }), el('pre', { text: JSON.stringify(value, null, 2) })]);
const glyphsOf = slide => [...(slide.blueprint?.glyphs ?? []), ...(slide.blueprint?.boundaryGlyphs ?? [])];

// shell: selection() → { capabilityId, namespaceId }; loadRoot() → reads the root
// scenario; scenario(id) → switches the selected scenario; location(push) → writes
// the URL; component(id) → opens a component's level; frame(deck, view, run) →
// lights the drawing; message(text) → the circuit's read state; openRun(row,
// options) → opens a run on the capability it executed; runsChanged() → the live
// channel carried a run's start or end.
//
// The observer keeps every run the channel carries, whatever its capability.
// With no capability selected the console is the estate home: it follows the
// latest run across the estate, or the run the reader picked (pinned).
export function createCircuitRuntime(shell) {
  const state = { deck: null, selectedNode: null, detailId: null, detailPointer: '', childRoot: null,
    runs: [], joined: new Map(), pinned: null, following: null, lag: null, lastSeq: 0, instance: null, connection: 'connecting', playback: null,
    apiOwned: false, apiRun: null, apiGap: false, apiId: null, apiResult: null, output: undefined, outputError: null,
    replayError: null, rate: 1, message: 'Choose a capability to read its circuit.' };
  const root = $('cm-map');
  let detailRequest, detailSerial = 0, replaySerial = 0, frame = 0, source, reconnect = 0;
  let globalObserver = false;
  let liveTraversal = { key: null, model: null }, lastView = null;
  const liveMotion = new LiveMotion();
  const capability = () => shell.selection().capabilityId;
  const estateWide = () => !capability();
  // A run's identity as the channel names it, without the observer's prefix.
  const runIdOf = run => run?.startRecord?.api?.runId ?? bareRunId(run?.startRecord?.runId ?? run?.id);
  // A run this page holds from its run-start, whole enough to draw and replay.
  const heldRun = id => id ? state.runs.find(run => !run.ambiguous && runIdOf(run) === id) ?? null : null;
  // Where the channel placed a run's end: runs that ended are ordered by it.
  const endOf = run => run.events.findLast(e => e.record?.kind === 'run-end')?.record?.seq ?? -1;
  // The run the estate home follows: the one it is following, until that run ends; else the newest run still
  // running; once none is running, the run that ended last. A run starting meanwhile is listed, not followed. Only
  // a run the page holds whole is followed: one whose records the channel cannot tell apart from another's
  // (ambiguous, deck-trace.js) draws nothing, and is listed only.
  function followed() {
    const whole = state.runs.filter(run => !run.ambiguous);
    const now = state.following ? whole.find(run => runIdOf(run) === state.following) : null;
    if (now && !now.ended) return now;
    const next = whole.filter(run => !run.ended).at(-1)
      ?? whole.reduce((last, run) => run.ended && (!last || endOf(run) > endOf(last)) ? run : last, null);
    state.following = next ? runIdOf(next) : null;
    return next;
  }
  // Every run the channel carried since this page subscribed, newest last.
  const liveRuns = () => [...state.runs.map(liveRow),
    ...[...state.joined.values()].filter(row => !state.runs.some(run => runIdOf(run) === row.runId))];
  const seek = position => {
    if (!state.playback) startReplay(latestRun());
    const playback = state.playback;
    if (playback) playback.preparing = false;
    playback?.clock.seek(position, () => { playback.run = newRun(playback.source.startRecord); playback.run.graph = playback.source.graph; });
  };
  const context = createRunContext({ select: id => { focus(id); shell.component(id); } });
  // Traversal follows the reader's single linear scene where one is declared,
  // otherwise its scenario pages. The console draws its own views of the same nodes.
  let viewCache = { deck: null, value: null };
  function viewDeck() {
    const deck = state.deck;
    if (!deck) return null;
    if (viewCache.deck !== deck) {
      const linear = deck.slides.some(slide => slide.blueprint?.role === 'scenario-linear');
      viewCache = { deck, value: linear
        ? { ...deck, linear: true, slides: deck.slides.filter(slide => slide.blueprint?.role !== 'scenario-blueprint') }
        : { ...deck, slides: deck.slides.filter(slide => slide.blueprint?.role !== 'scenario-linear') } };
    }
    return viewCache.value;
  }
  const hasComponent = id => Boolean(state.deck?.nodes?.some(node => node.id === id) ||
    viewDeck()?.slides.some(slide => glyphsOf(slide).some(g => g.nodeId === id)));

  function closeDetail() {
    ++detailSerial; detailRequest?.abort(); state.detailId = null; state.detailPointer = '';
    $('declaration-detail')?.replaceChildren();
  }
  // Declared authority for one navigation item, read on request into the level
  // that asked for it. A declared provider view renders first; the generic
  // authority browser stays below it.
  async function openDetail(id, push = true, pointer = '') {
    const host = $('declaration-detail');
    if (!state.deck?.navigation?.items.some(item => item.id === id)) {
      host.replaceChildren(paragraph('Declaration unavailable: this target is not part of the selected scenario.', 'warning')); return;
    }
    detailRequest?.abort(); detailRequest = new AbortController(); const serial = ++detailSerial, deck = state.deck;
    state.detailId = id; state.detailPointer = pointer; shell.location(push);
    host.replaceChildren(paragraph('Reading the declaration…'));
    const query = new URLSearchParams({ capabilityId: deck.capabilityId, namespaceId: deck.namespaceId, scenarioId: deck.scenarioId,
      detailId: id, detailPointer: pointer, expectedSnapshotDigest: deck.snapshotDigest });
    try {
      const response = await json(workspaceUrl('/workspace/circuits/{capabilityId}/scenario', query), detailRequest.signal);
      if (serial !== detailSerial || deck !== state.deck) return;
      if (navigation.error) throw navigation.error;
      const renderDetail = navigation.standIn;
      if (response.detail.kind === 'provider' && response.detail.status === 'DECLARED') {
        const inspection = el('section', { 'aria-label': 'Provider database inspection' }, [paragraph('Loading the declared provider view…', 'muted')]);
        const authorityBody = el('div');
        const authority = el('details', { class: 'declared-authority' }, [el('summary', { text: 'Declared authority (raw)' }), authorityBody]);
        host.replaceChildren(inspection, authority);
        renderDetail(authorityBody, { navigation: deck.navigation }, response.detail, selectTarget);
        const viewSelection = { capabilityId: deck.capabilityId, namespaceId: deck.namespaceId, scenarioId: deck.scenarioId,
          detailId: id, expectedSnapshotDigest: deck.snapshotDigest };
        let declared;
        try { declared = await readView({ viewId: 'provider-profile', selection: viewSelection }); }
        catch (error) { declared = { ok: false, status: 0, body: null, error: error?.message ?? String(error) }; }
        if (serial !== detailSerial || deck !== state.deck) return;
        if (declared.ok && declared.body?.status === 'READ' && Array.isArray(declared.body?.sections)) {
          try {
            const runtime = await createViewRuntime({ root: inspection, document: declared.body, selection: viewSelection });
            await runtime.render();
          }
          catch (error) {
            const code = 'PROVIDER_VIEW_RENDER_FAILED';
            inspection.replaceChildren(namedRefusal(code, `The declared provider view could not render: ${error.message}.`));
          }
        } else {
          const code = typeof declared.body?.error === 'string' && declared.body.error
            ? declared.body.error
            : declared.status ? `PROVIDER_VIEW_HTTP_${declared.status}` : 'PROVIDER_VIEW_UNREADABLE';
          inspection.replaceChildren(namedRefusal(code, `The declared provider view is not published for this selection (${code}).`));
        }
      } else {
        renderDetail(host, { navigation: deck.navigation }, response.detail, selectTarget);
      }
    } catch (error) {
      if (serial === detailSerial && error.name !== 'AbortError') host.replaceChildren(
        paragraph(`Declaration unavailable: ${error.message}. Refresh the selected scenario if its authority changed.`, 'warning'));
    }
  }
  // A returned relationship opens the component's level where the scene draws
  // it, and otherwise reads that declaration in place.
  function selectTarget(target, push = true) {
    if (target.kind === 'detail' && !target.pointer && hasComponent(target.id)) { focus(target.id); return shell.component(target.id); }
    if (target.kind === 'detail') return openDetail(target.id, push, target.pointer ?? '');
    if (target.kind === 'scenario' && state.deck?.scenarios.some(s => s.id === target.id)) { closeDetail(); return shell.scenario(target.id); }
  }
  function focus(id) {
    if (!hasComponent(id)) return false;
    state.selectedNode = id; render();
    return true;
  }
  function install(deck, requested = {}) {
    closeDetail(); stopReplay();
    state.childRoot = typeof requested.child === 'string' && requested.child ? requested.child : null;
    state.deck = deck; state.selectedNode = null; state.message = deck.slides.length ? null
      : `Circuit held: ${deck.findings?.map(f => f.code).join(', ') ?? deck.status}. Select another declared scenario.`;
    observePanel.select(deck, requested.run);
    // The flow policy's rates, by its own names: its normal rate until the reader chooses another.
    const rates = Object.values(deck.observationMap?.flowPolicy?.replayRates ?? {}).filter(v => Number.isFinite(v) && v > 0);
    state.rate = deck.observationMap?.flowPolicy?.replayRates?.normal ?? rates[0] ?? 1;
    render();
    if (requested.detail) return openDetail(requested.detail, false, requested.pointer ?? '');
  }
  function clear(message) {
    stopReplay(); closeDetail(); state.deck = null; state.selectedNode = null; state.childRoot = null; state.message = message;
    render();
  }
  // Keep the owning run, and scope the overlay to this capability's own graph
  // in it. A child capability is scoped by its retained root execution, so
  // repeated calls never replace one another by name.
  // A run the reader picked stays in view until another is opened or the reader
  // returns to live; the estate home otherwise follows the newest run anywhere.
  const owningRun = () => state.apiOwned ? state.apiRun
    : state.pinned ? heldRun(state.pinned)
    : estateWide() ? followed()
    : state.runs.filter(item => executionGraph(item, capability())).at(-1);
  function latestRun() {
    if (estateWide()) return owningRun();
    const owner=owningRun(), graph=executionGraph(owner,capability(),state.childRoot ?? undefined);
    // A missing child graph must never inherit the owning invocation's testimony.
    return state.childRoot && !graph ? null : scopeExecution(owner,graph);
  }
  function stopReplay() { state.playback?.clock.cancel(); state.playback = null; }
  function startReplay(run, previous = null) {
    if (!run || !state.deck) return;
    stopReplay();
    try {
      const deck = viewDeck(), timeline = runReplayTimeline(deck, run, state.apiResult);
      const playback = { id: ++replaySerial, source: run, allSource: owningRun(), run: newRun(run.startRecord), timeline, model: buildTraversal(deck, run, timeline) };
      playback.run.graph = run.graph;
      if (replayClock.error) throw replayClock.error;
      // Receipts stay with the run. Only the offset and a reference back to
      // the frame need to cross the clock's state boundary on every tick.
      const offsets = { duration: timeline.duration, frames: timeline.frames.map(({ at }, index) => ({ at, index })) };
      playback.clock = new replayClock.standIn(offsets, frame => {
        for (const record of timeline.frames[frame.index].records) applyRecord(playback.run, record);
      },
        schedule, { frameMilliseconds: state.deck.observationMap?.flowPolicy?.continuousPath?.frameMilliseconds ?? 100 });
      state.playback = playback; state.replayError = null;
      playback.clock.rate = state.rate || 1;
      // Prepare the evidence panels before starting the captured clock.
      // Initial DOM work is not scenario execution time.
      if (previous) {
        // A stored boundary can arrive while the user is inspecting the trace.
        // Keep the same instant, rate and pause state on the expanded clock.
        playback.clock.rate = previous.clock.rate;
        seek(previous.timeline.start + previous.clock.position - timeline.start);
      }
      const play = !previous || previous.preparing || !(previous.clock.paused || previous.clock.done);
      const pending = play && shell.prepareReplay?.(playback);
      playback.preparing = Boolean(pending);
      render();
      if (pending) pending.then(() => {
        if (state.playback !== playback || !playback.preparing) return;
        playback.preparing = false;
        playback.clock.resume();
      }).catch(error => {
        if (state.playback !== playback || !playback.preparing) return;
        stopReplay(); state.replayError = error.message; render();
      });
      else if (play) playback.clock.resume();
    } catch (error) { stopReplay(); state.replayError = error.message; render(); }
  }
  // Live receipts rebuild the traversal model only when new evidence arrives.
  function traversalView(deck, playback, run) {
    if (playback) { liveMotion.reset(); return traversalState(playback.model, { position: playback.clock.position, run: playback.run }); }
    const key = [deck.id, deck.snapshotDigest, run?.id ?? '', run?.events.length ?? 0, run?.ended ?? false, run?.graph?.rootExecutionId ?? ''].join('|');
    if (liveTraversal.key !== key || liveTraversal.model.deck !== deck) liveTraversal = { key, model: buildTraversal(deck, run) };
    const view = liveMotion.update(liveTraversal.model, traversalState(liveTraversal.model, { run }), performance.now(),
      matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (liveMotion.moving) schedule();
    return view;
  }
  // Session expiry clears the console before redirecting. A queued receipt or
  // replay frame must retire with that mounted circuit.
  function mounted() {
    if (root?.isConnected) return true;
    cancelAnimationFrame(frame); frame = 0;
    disconnect(); stopReplay();
    return false;
  }
  function render() {
    if (!mounted()) return;
    const expanded = new Set([...document.querySelectorAll('#inspector details[open]')].map(node => node.querySelector('summary').textContent.replace(/(d+)/g, '')));
    const deck = viewDeck(), playback = state.playback, run = playback?.run ?? latestRun(), clock = playback?.clock;
    context.update({ deck, childRoot:state.childRoot, run: latestRun(), api: state.apiResult, output: state.output, outputError: state.outputError, selected: state.selectedNode, playback });
    const view = deck ? traversalView(deck, playback, run) : null;
    lastView = view;
    $('inspector')?.replaceChildren();
    if ($('inspector')) $('inspector').hidden = true;
    shell.frame?.(state.deck, view, { run, playback, clock });
    if (!deck) return;
    const current = [...view.current], busy = [...view.busy];
    Object.assign(root.dataset, { currentLocation: current.join(' '), busy: busy.join(' '), terminal: view.terminal?.kind ?? '',
      replayPosition: String(clock?.position ?? ''), replayDuration: String(playback?.timeline.duration ?? ''),
      replayWall: String(clock?.wallElapsed ?? ''), replayRate: String(clock?.rate ?? ''), replayPaused: String(clock?.paused ?? false) });
    const evidence = view.evidence;
    const selected = [...deck.nodes, ...deck.slides.flatMap(slide => glyphsOf(slide)).map(glyph => ({ ...glyph, id: glyph.nodeId }))]
      .find(node => node.id === state.selectedNode);
    if (selected && $('inspector')) {
      const facts = evidence.nodes.get(selected.id) ?? [], activity = view.phases.get(selected.id);
      const where = [view.current.has(selected.id) && 'current location', view.busy.has(selected.id) && 'busy (owns outstanding work)',
        view.visited.has(selected.id) && 'visited'].filter(Boolean).join(' · ');
      $('inspector').hidden = false;
      $('inspector').append(el('h3', { text: 'Observed here' }),
        paragraph(activity ? `${activity.phase.toUpperCase()} · ${activity.basis}${activity.fact?.outcomeVariant ? ` · ${activity.fact.outcomeVariant}` : ''}` : 'Unobserved. A declaration or provider binding does not establish execution.', 'observation'),
        ...(where ? [paragraph(`Traversal: ${where}`)] : []),
        details('Latest activity evidence', activity?.fact ?? null), details('Declared component', selected), details('Own cell testimony', facts));
      if (deck.navigation) {
        // The inspector needs only the links of the same declaration view.
        try {
          if (navigation.error) throw navigation.error;
          const links = navigation.standIn.part(el('nav'), { navigation: deck.navigation }, { id: selected.id }, selectTarget);
          $('inspector').append(links);
        } catch (error) { $('inspector').append(paragraph(error.message, 'warning')); }
      }
    }
    for (const node of document.querySelectorAll('#inspector details'))
      node.open = expanded.has(node.querySelector('summary').textContent.replace(/(d+)/g, ''));
  }
  function schedule() { if (mounted() && !frame) frame = requestAnimationFrame(() => { frame = 0; render(); }); }
  function disconnect() { clearTimeout(reconnect); reconnect = 0; source?.close(); source = null; }
  function connect(replay = false) {
    disconnect();
    if (!mounted() || state.apiOwned || !globalObserver) return;
    if (replay) { state.runs = []; state.lastSeq = 0; }
    // Replay the latest run of this circuit's graph; interleaved reader runs are skipped.
    // Each stream acts only while it is current: a superseded stream's end or an
    // earlier stream's pending reconnect must never close the stream replacing it.
    const stream = source = new EventSource(replay ? `/events?run=current&graphId=${encodeURIComponent(`graph:${capability()}`)}` : state.lastSeq ? `/events?since=${state.lastSeq}` : '/events');
    stream.onopen = () => { if (source !== stream) return; state.connection = 'connected'; schedule(); };
    stream.onmessage = message => {
      if (source !== stream || state.apiOwned) return;
      try {
        const record = JSON.parse(message.data);
        const instance = record.observationKey?.split(':').slice(0, -1).join(':');
        if (state.instance && state.instance !== instance) { state.runs = []; state.lastSeq = 0; state.following = null; state.lag = null; stopReplay(); }
        state.instance = instance;
        if (record.seq <= state.lastSeq) return;
        state.lastSeq = record.seq;
        // How far behind the channel delivers: from when the API host received the record to when it reached this
        // page. A replay of a run the page asked for is old by design and says nothing of the channel.
        const received = Date.parse(record.receivedAt);
        if (!replay && Number.isFinite(received)) state.lag = { seconds: Math.max(0, (Date.now() - received) / 1000), at: Date.now() };
        const observed = observeRecord(state.runs, record);
        // Let the oldest run that ended go first, never the run followed or picked while another can go.
        if (state.runs.length > 20) {
          const kept = new Set([state.following, state.pinned]);
          const i = state.runs.findIndex(run => run.ended && !kept.has(runIdOf(run)));
          state.runs.splice(i < 0 ? 0 : i, 1);
        }
        // A run that started before this page subscribed is still named on
        // every record: list it, with its evidence here beginning part-way.
        const id = record.api?.runId ?? bareRunId(record.runId), admission = record.api?.kind === 'run.admitted';
        if (!observed && id && record.api?.subject && !admission) {
          const known = state.joined.get(id);
          state.joined.set(id, known ? { ...known, state: record.kind === 'run-end' ? 'ended' : known.state } : joinedRow(record));
          if (!known || record.kind === 'run-end') shell.runsChanged?.();
          if (state.joined.size > 50) state.joined.delete(state.joined.keys().next().value);
        }
        else if (!observed && !admission) state.connection = 'connected · incomplete retained run; waiting for run-start';
        if (observed && (record.kind === 'run-start' || record.kind === 'run-end')) { state.joined.delete(id); shell.runsChanged?.(); }
        schedule();
        if (replay && record.kind === 'run-end') { startReplay(latestRun()); connect(); }
      } catch (error) { state.connection = `invalid observation: ${error.message}`; schedule(); }
    };
    stream.onerror = () => {
      if (source !== stream || state.apiOwned) return;
      state.connection = 'reconnecting'; schedule(); disconnect(); reconnect = setTimeout(() => connect(), 1500);
    };
  }
  const observePanel = createObservePanel({
    execution(config) {
      globalObserver = config.globalObserver === true;
      if (globalObserver) {
        connect();
      } else {
        disconnect();
        if (!state.apiOwned) state.connection = 'requires a run ID';
        schedule();
      }
    },
    selection: shell.selection,
    // Show the root scenario while the run executes. A capability whose
    // circuit cannot be read is still admitted: its run is followed in Runs.
    prepare: async () => {
      stopReplay(); closeDetail();
      await shell.loadRoot();
    },
    admitted: (id, initial) => { disconnect(); stopReplay(); Object.assign(state, { apiOwned: true, apiRun: null, apiGap: false, apiId: id, apiResult: initial ?? null, output: undefined, outputError: null, pinned: null }); state.connection = `API run ${id}`; shell.location(false); schedule(); },
    output: (id, value) => {
      if (id === state.apiId) { state.output = value; state.outputError = null; schedule(); }
    },
    completed: (result, output, error) => {
      if (result.runId !== state.apiId) return;
      const previous = state.apiResult;
      state.apiResult = result; state.output = output; state.outputError = error;
      if (state.playback && (previous?.admittedAt !== result.admittedAt || previous?.completedAt !== result.completedAt))
        startReplay(latestRun(), state.playback);
      schedule();
    },
    failed: message => { state.outputError = message; schedule(); },
    authenticationRequired: () => shell.authenticationRequired?.(),
    record: record => {
      if (record.kind === 'run-start') { state.apiRun = newRun(record); state.apiRun.ambiguous = Boolean(state.apiGap); }
      else if (state.apiRun) applyRecord(state.apiRun, record);
      else state.apiGap = true;
      schedule();
    },
    gap: () => { state.apiGap = true; if (state.apiRun) state.apiRun.ambiguous = true; schedule(); },
    release: () => {
      if (!state.apiOwned) return;
      stopReplay(); state.apiOwned = false; state.apiRun = null; state.apiId = null; state.apiResult = null; state.output = undefined; state.outputError = null; state.runs = []; state.lastSeq = 0; state.instance = null; connect(); schedule();
    }
  });
  // The run strip's controls (run-surfaces.js). Each acts only while the console's circuit is mounted.
  // Replay: the open run from its admission once it has ended; with no run held, the newest run of this
  // capability the live channel keeps. The estate home has no scenario clock of its own: an ended run
  // replays on the capability it executed, with every capability it reached drawn.
  function replayLatest() {
    if (!root) return;
    const run = latestRun();
    if (estateWide()) { if (run?.ended) shell.openRun?.(liveRow(run), { replay: true }); return; }
    if (run?.ended) startReplay(run); else if (!run) connect(true);
  }
  // Publish a chosen position to both views before another control or view switch can
  // observe the preceding animation frame. Continuous playback still batches its frames.
  function showPosition() {
    if (!frame) return;
    cancelAnimationFrame(frame); frame = 0;
    render();
  }
  function togglePause() {
    const clock = state.playback?.clock;
    if (!clock) return;
    if (clock.paused) clock.resume(); else clock.pause();
    showPosition();
  }
  // Seek to a share of the run's clock; the whole of it is the exact end.
  function seekFraction(f) {
    const duration = (state.playback?.timeline ?? context.model()?.timeline)?.duration;
    if (!root || !Number.isFinite(duration)) return;
    seek(f >= 1 ? duration : Math.max(0, f) * duration);
    showPosition();
  }
  function live() {
    stopReplay();
    if (state.pinned && !state.apiOwned) { state.pinned = null; shell.location(false); }
    render();
  }
  return {
    state, install, clear, render, openDetail, closeDetail, focus, hasComponent, viewDeck,
    // Every capability can be run from its input, even when its circuit read failed.
    selectInput: (selection, runId) => observePanel.select(selection, runId),
    owningRun, latestRun, evidence: () => context.model(), snapshot: () => context.snapshot(),
    replayLatest, togglePause, step: () => { state.playback?.clock.next(); showPosition(); },
    seek: position => { if (root) { seek(position); showPosition(); } }, seekFraction, live,
    speed: rate => { if (!Number.isFinite(rate) || rate <= 0) return; state.rate = rate; state.playback?.clock.speed(rate); render(); },
    // What the latest frame testified, for Download evidence: the traversal's evidence and the replay clock.
    testimony: () => ({ evidence: lastView?.evidence ?? null, playback: state.playback }),
    liveRuns, runIdOf, held: id => Boolean(heldRun(id)),
    // The run the estate home draws: the one picked, else the one it follows; and how far behind the channel is.
    following: () => estateWide() && !state.apiOwned ? runIdOf(owningRun()) ?? null : null,
    lag: () => state.apiOwned || !globalObserver ? null : state.lag,
    // Keep a run this page holds in view: in the estate home, or on the
    // capability it executed, where it replays from the records held here.
    pin: id => { if (!heldRun(id)) return false; stopReplay(); state.pinned = id; shell.location(false); render(); return true; },
    // Replay the open run from its admission once it has ended.
    replay: () => { const run = latestRun(); if (run?.ended) startReplay(run); },
    reset: () => { state.pinned = null; observePanel.reset(); }, openRun: (id, initial) => observePanel.open(id, initial),
    selection: () => ({ detail: state.detailId, pointer: state.detailPointer, run: state.apiId ?? state.pinned, child: state.childRoot })
  };
}
