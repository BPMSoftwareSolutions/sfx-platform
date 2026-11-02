import { readCircuitScene } from './circuit-scene.js';
// Read-only adapter over the existing run API and canonical circuit renderer.
import { el, renderCircuitViewer, surface } from './circuit-viewer.js';
import { apiRecord, eventRunId, inlineGraph } from './observe-panel.js';
import { newRun, applyRecord, replayTimeline } from './deck-trace.js';
import { PlaybackClock } from './playback-clock.js';
import { executionGraph, scopeExecution, completeGraph } from './nested-execution.js';
import { createNestedCircuit } from './nested-circuit.js';
import { buildTraversal, traversalState } from './traversal.js';
export const disclosure = (title, value) => el('details', {}, [el('summary', { text: title }), el('pre', { text: JSON.stringify(value, null, 2) })]);
// Declaration-only preview uses the same scene renderer, without a fabricated
// admission, run, traversal or observed overlay.
export function createEstateDeclaration(root, { compact = false, readScene = readCircuitScene } = {}) {
  let abort, key, generation = 0;
  return { update(capability) {
    const next = JSON.stringify([capability.namespaceId, capability.capabilityId, capability.revision]);
    if (next === key) return; key = next;
    abort?.abort(); abort = new AbortController(); const current = ++generation;
    root.replaceChildren(el('p', { text: 'Reading declaration · not invoked', class: 'subtle' }));
    void (async () => {
      try {
        if (capability.declarationError) throw new Error(capability.declarationError);
        const deck = capability.scene ?? await readScene(capability, abort.signal);
        if (current !== generation) return;
        if (deck.capabilityId !== capability.capabilityId || deck.namespaceId !== capability.namespaceId) throw new Error('Declaration identity mismatch.');
        const slide = deck.slides.find(s => s.blueprint?.role === 'scenario-linear') ?? deck.slides[0];
        if (!slide) throw new Error('Declaration scene unavailable.');
        const canvas = el('div', { class: 'estate-circuit-viewer' }), size = surface(slide), width = compact ? 320 : 1000;
        Object.assign(canvas.style, { width: width + 'px', height: width * size.h / size.w + 'px' });
        renderCircuitViewer(canvas, deck, slide, { evidence: { nodes: new Map(), edges: new Map(), routes: new Map(), activity: new Map() }, liveRoutes: [] }, { overlay: false, selectedNode: '', mode: 'Declaration preview', paused: true, selectNode() {}, selectSlide() {}, selectTarget() {} });
        root.replaceChildren(el('p', { class: 'subtle', title: deck.snapshotDigest ?? 'Revision unavailable', text: compact ? 'Preloaded · not invoked' : `Preloaded · not invoked · current declaration ${deck.snapshotDigest ?? 'revision unavailable'}` }), canvas);
      } catch (error) { if (current === generation && error.name !== 'AbortError') root.replaceChildren(el('p', { class: 'notice warn', text: `Declaration unavailable or restricted: ${error.message}` })); }
    })();
  }, destroy() { generation++; abort?.abort(); } };
}
async function read(url, signal) {
  const response = await fetch(url, { signal, credentials: 'same-origin', cache: 'no-store', redirect: 'error' });
  if (!response.ok) { const error = new Error(response.status === 403 || response.status === 404 ? 'Execution evidence is restricted or unavailable.' : `Evidence read unavailable (${response.status}).`); error.status = response.status; throw error; }
  return response.json();
}

export async function readExecution(execution, signal, previous = null, request = read) {
  if (!/^[a-zA-Z0-9-]+$/.test(execution.runId)) throw new Error('Run reference is not supported by the current run transport.');
  const base = `/workspace/runs/${encodeURIComponent(execution.runId)}`;
  const records = [...(previous?.records ?? [])], graphs = new Map(previous?.graphs ?? []);
  let cursor = previous?.cursor ?? 0, gap = previous?.gap ?? false;
  for (let page = 0; page < 80; page++) {
    const batch = await request(`${base}/events?after=${cursor}`, signal);
    if (batch.runId !== execution.runId || !Array.isArray(batch.events) || !Number.isSafeInteger(batch.latestCursor) || batch.latestCursor < cursor) throw new Error('Run evidence identity mismatch.');
    gap ||= Boolean(batch.gap);
    for (const event of batch.events) {
      if (eventRunId(event) !== execution.runId || event.cursor !== cursor + 1) throw new Error('Run evidence cursor gap.');
      cursor = event.cursor; gap ||= Boolean(event.truncated || event.payload?.truncated);
      let graph = inlineGraph(event);
      if (graph) graphs.set(graph.rootExecutionId, graph);
      if (event.kind === 'graph.captured') {
        const root = event.payload?.rootExecutionId;
        if (!root) { gap = true; continue; }
        if (!graphs.has(root)) {
          try {
            const value = await request(`${base}/graph?rootExecutionId=${encodeURIComponent(root)}`, signal);
            if (value.rootExecutionId !== root) throw new Error('Graph identity mismatch.');
            graphs.set(root, value);
          } catch (error) { if (error.status !== 409) throw error; graphs.set(root, event.payload); }
        }
        graph = graphs.get(root);
      }
      const record = apiRecord(event, graph);
      if (record) records.push(record);
    }
    if (cursor >= batch.latestCursor) return { records, graphs, cursor, gap, version: cursor };
    if (!batch.events.length) throw new Error('Run evidence page is missing before its reported cursor.');
  }
  throw new Error('Evidence page limit reached. The capture is incomplete.');
}

export function evidencePrefix(capture, at) {
  let run;
  for (const record of capture.records) {
    const fact = record.payload ?? {};
    // Keep captured arrival as well as semantic completion within the prefix.
    const time = Math.max(Date.parse(record.receivedAt), Date.parse(fact.completedAt ?? fact.observedAt ?? fact.at ?? record.receivedAt));
    if (!Number.isFinite(time) || time > at) continue;
    if (record.kind === 'run-start') { if (run) run.ambiguous = true; else run = newRun(record); }
    else if (run) applyRecord(run, record);
  }
  if (run) run.ambiguous ||= capture.gap;
  return run;
}

let replaySequence = 0;
// The same captured scenario clock and traversal used by Live Explorer.
export function createEstatePlayback(deck, capture, execution, at, changed, clockOptions) {
  const allSource = evidencePrefix(capture, at);
  const source = scopeExecution(allSource, executionGraph(allSource, execution.capabilityId, execution.rootExecutionId));
  const timeline = replayTimeline(deck, source);
  const playback = { id: `estate:${++replaySequence}`, source, allSource, timeline, model: buildTraversal(deck, source, timeline) };
  const reset = () => { playback.run = newRun(source.startRecord); playback.run.graph = source.graph; };
  reset();
  playback.clock = new PlaybackClock(timeline, frame => { for (const record of frame.records) applyRecord(playback.run, record); }, changed, clockOptions);
  playback.seek = position => playback.clock.seek(position, reset);
  // A whole-flight clock drives every circuit at the same captured UTC instant.
  // Reuse the Explorer timeline/traversal, without starting a timer per chip.
  playback.follow = ({ id, at, paused, rate = 1 }) => {
    const clock = playback.clock, position = at - timeline.start;
    clock.cancel();
    if (position < clock.position) { reset(); clock.index = 0; }
    while (clock.index < timeline.frames.length && timeline.frames[clock.index].at <= position)
      for (const record of timeline.frames[clock.index++].records) applyRecord(playback.run, record);
    Object.assign(clock, { position, paused, rate, done: position >= timeline.duration });
    playback.id = id + ':' + execution.key;
  };
  return playback;
}

export function createEstateCircuit(root, onSelection, { compact = false, readScene = readCircuitScene, sceneRevisionOf } = {}) {
  let input, deck, capture, failure, abort, generation = 0, node = '', page = '', renderFrame, loading = false;
  let playback, replayError, playbackView;
  const authority = new Map();
  const viewer = el('div', { class: 'estate-circuit-viewer' });
  const message = el('p', { class: 'notice', role: 'status' });
  const viewport = el('div', { class: 'estate-circuit-viewport' }, [viewer]);
  const nestedRoot = el('section', { class: 'nested-execution' });
  const inspector = el('section', { class: 'panel estate-inspector' });
  const pages = el('select', { 'aria-label': 'Circuit page' });
  pages.onchange = () => { page = pages.value; render(); };
  const control = (label, action) => el('button', { type: 'button', text: label, onclick: action });
  const stopPlayback = () => { playback?.clock.cancel(); playback = null; replayError = null; };
  const replay = control('Replay run', () => {
    stopPlayback();
    try {
      playback = createEstatePlayback(viewDeck(), capture, input.execution, input.at, schedule);
      playbackView = input.view; playback.clock.rate = Number(speed.value); render(); playback.clock.resume();
    } catch (error) { replayError = error.message; render(); }
  });
  const pause = control('Pause replay', () => { if (playback?.clock.paused) playback.clock.resume(); else playback?.clock.pause(); });
  const step = control('Step', () => playback?.clock.next());
  const latest = control('Return to latest receipts', () => { stopPlayback(); render(); });
  const speed = el('select', { 'aria-label': 'Playback speed' });
  speed.onchange = () => playback?.clock.speed(Number(speed.value));
  const scrubber = el('input', { type: 'range', min: '0', max: '0', value: '0', step: '1', 'aria-label': 'Playback position' });
  scrubber.oninput = () => playback?.seek(Number(scrubber.value));
  const replayStatus = el('span', { class: 'estate-playback-status', role: 'status' });
  const playbackControls = el('div', { class: 'estate-playback', 'aria-label': 'Execution playback' }, [replay, pause, step,
    el('label', { text: 'Speed ' }, [speed]), latest, replayStatus, scrubber]);
  playbackControls.hidden = compact;
  root.append(message, playbackControls, pages, viewport, nestedRoot, inspector);
  const schedule = () => { if (!renderFrame) renderFrame = requestAnimationFrame(() => { renderFrame = null; if (root.isConnected) render(); }); };
  const nested = createNestedCircuit(nestedRoot, { schedule, location: () => {}, surface: root, readScene,
    focus: id => { node = id; onSelection(id); render(); } });
  const resize = new ResizeObserver(schedule); resize.observe(viewport);
  function viewDeck() {
    const linear = input.view !== 'paged' && deck.slides.some(s => s.blueprint?.role === 'scenario-linear');
    return { ...deck, linear, slides: deck.slides.filter(s => s.blueprint?.role !== (linear ? 'scenario-blueprint' : 'scenario-linear')) };
  }
  function render() {
    if (!input) return;
    if (input.streamCapture) capture = input.streamCapture;
    if (input.replay && deck && capture && !capture.gap) {
      try {
        if (!playback?.external || playback.capture !== capture || playback.captureVersion !== capture.version || playbackView !== input.view) {
          stopPlayback();
          playback = createEstatePlayback(viewDeck(), capture, input.execution, Infinity, () => {});
          Object.assign(playback, { external: true, capture, captureVersion: capture.version }); playbackView = input.view;
        }
        playback.follow(input.replay);
      } catch (error) { stopPlayback(); replayError = error.message; }
    } else if (playback?.external) stopPlayback();
    message.textContent = failure ?? (!deck ? 'Reading the current declaration and this execution’s captured evidence…' :
      `Current declaration scene · ${deck.snapshotDigest ?? 'revision not reported'}. Execution authority · ${input.execution.authorityRevision}. Historical scene recovery is unavailable.`);
    viewport.hidden = !deck || !capture || Boolean(failure); pages.hidden = compact || viewport.hidden;
    nestedRoot.hidden = true; inspector.replaceChildren();
    const clock = playback?.clock;
    playbackControls.hidden = compact || Boolean(input.replay);
    replay.disabled = viewport.hidden || capture?.gap || !evidencePrefix(capture, input.at)?.ended;
    pause.disabled = step.disabled = !clock || clock.done; latest.disabled = !clock;
    pause.textContent = clock?.paused ? 'Resume replay' : 'Pause replay';
    scrubber.disabled = !clock; scrubber.max = String(playback?.timeline.duration ?? 0); scrubber.value = String(clock?.position ?? 0);
    replayStatus.textContent = replayError ? `Replay held: ${replayError}` : clock ?
      `REPLAY · ${clock.rate}× · ${clock.done ? 'Finished' : clock.paused ? 'Paused' : 'Playing'} · ${(clock.position / 1000).toFixed(2)} / ${(playback.timeline.duration / 1000).toFixed(2)} s` :
      replay.disabled ? 'Playback needs a complete captured run.' : 'Captured run · playback available';
    Object.assign(root.dataset, { playback: String(!!playback), replayPosition: String(clock?.position ?? ''), replayDuration: String(playback?.timeline.duration ?? ''), replayPaused: String(clock?.paused ?? false) });
    if (viewport.hidden) return;
    if (input.replay && replayError) {
      viewport.hidden = true; message.textContent = `Replay held: ${replayError}`; nested.reset(); return;
    }
    if (capture.gap) {
      viewport.hidden = true; message.textContent = 'The live trace is incomplete or outside the buffer. Inspect this execution for captured evidence.'; nested.reset(); return;
    }
    const prefix = playback?.allSource ?? evidencePrefix(capture, input.at), graph = executionGraph(prefix, input.execution.capabilityId, input.execution.rootExecutionId);
    const run = playback?.run ?? (graph && scopeExecution(prefix, graph));
    if (!run || !completeGraph(graph) || run.ambiguous) {
      viewport.hidden = true; message.textContent += ' Execution graph or complete testimony is unavailable at the selected instant. Overlay held.'; nested.reset(); return;
    }
    const shown = viewDeck(), linear = shown.linear;
    try {
      if (playback && playbackView !== input.view) { playback.model = buildTraversal(shown, playback.source, playback.timeline); playbackView = input.view; }
      const model = playback?.model ?? buildTraversal(shown, run), view = traversalState(model, { run, ...(clock ? { position: clock.position } : {}) });
      const slide = shown.slides.find(s => s.id === page) ?? shown.slides.find(s => ['scenario-linear', 'scenario-blueprint'].includes(s.blueprint?.role)) ?? shown.slides[0];
      if (!slide) throw new Error('No circuit scene available.');
      pages.replaceChildren(...shown.slides.map(s => new Option(s.title, s.id))); pages.value = slide.id;
      const size = surface(slide), width = compact ? viewport.clientWidth || 320 : Math.max(viewport.clientWidth || 900, linear ? 1200 : 0);
      Object.assign(viewer.style, { width: `${width}px`, height: `${width * size.h / size.w}px` });
      renderCircuitViewer(viewer, shown, slide, view, { run, overlay: true, selectedNode: node,
        selectNode: id => { if (!compact) { node = id; onSelection(id); render(); } }, selectSlide: id => { if (!compact) { page = id; render(); } },
        selectTarget: target => { if (!compact) { node = target.id; onSelection(node); render(); } }, mode: clock ? `Replay ${clock.rate}×` : input.mode === 'retained' ? 'Retained instant' : 'Live capture', paused: clock?.paused ?? true,
        playbackId: playback?.id ?? String(input.at), scenarioComplete: clock?.done, executionState: input.execution.state });
      if (compact) { message.textContent = 'Execution trace · zoom the canvas for detail'; inspector.hidden = true; return; }
      nested.update({ deck, sceneRevisionOf, source: prefix, ...(!playback ? { observedRun: prefix } : {}), runId: input.execution.runId, parentGraph: graph, parentTerminal: view.terminal,
        layout: input.layout, view: input.view, overlay: true,
        ...(playback ? { playback } : input.mode === 'retained' ? { playback: { id: String(input.at), allSource: prefix, timeline: { start: 0 }, clock: { position: input.at, paused: true, done: prefix.ended, rate: 1 } } } : {}) });
      inspector.append(el('h3', { text: node ? 'Selected component' : 'Execution evidence' }),
        el('p', { text: node || 'Select a scenario cell or provider to inspect its own receipts.' }),
        el('p', { class: 'muted', text: `${run.cells.size} cell receipts · ${run.edges.size} edge receipts · root ${graph.rootExecutionId}` }));
      if (node) {
        const identity = deck.navigation?.items?.find(n => n.id === node);
        inspector.append(disclosure('Own component testimony', view.evidence.nodes.get(node) ?? []),
          disclosure('Current component declaration', deck.nodes.find(n => n.id === node) ?? { id: node }),
          disclosure('Current provider bindings', (deck.operationBindings ?? []).filter(b => b.nodeId === node || b.operationId === node || `provider:${b.providerId}` === node || b.providerId === node)),
          disclosure('Current semantic identity', identity ?? { availability: 'Not declared' }));
        if (identity?.kind === 'provider') {
          const inspect = el('button', { type: 'button', text: 'Read current provider contract' });
          inspect.onclick = async () => {
            const selected = node, revision = deck.snapshotDigest, current = generation;
            const q = new URLSearchParams({ capabilityId: deck.capabilityId, namespaceId: deck.namespaceId, detailId: selected, expectedSnapshotDigest: revision });
            inspect.disabled = true;
            try { const result = await read(`/workspace/provider-inspection?${q}`, abort.signal); if (current === generation) authority.set(selected, result); }
            catch (error) { if (current === generation) authority.set(selected, { availability: 'Unavailable', detail: error.message }); }
            if (current === generation) render();
          };
          inspector.append(inspect);
          if (authority.has(node)) inspector.append(disclosure('Current provider contract read', authority.get(node)));
        }
      }
    } catch (error) { viewport.hidden = true; nested.reset(); message.textContent = `Circuit evidence held: ${error.message}`; }
  }
  async function load() {
    const current = ++generation; abort?.abort(); abort = new AbortController(); failure = null; loading = true;
    const execution = input.execution;
    render();
    try {
      const scene = deck ?? await readScene({ capabilityId: execution.capabilityId, namespaceId: execution.namespaceId }, abort.signal);
      if (current !== generation) return;
      if (scene.namespaceId !== execution.namespaceId) throw new Error('Scene identity mismatch.');
      const evidence = input.streamCapture ?? await readExecution(execution, abort.signal, capture);
      if (current !== generation) return;
      if (deck?.snapshotDigest !== scene.snapshotDigest) authority.clear();
      deck = scene; capture = evidence;
      if (!speed.options.length) {
        const rates = deck.observationMap?.flowPolicy?.replayRates ?? { normal: 1 };
        speed.replaceChildren(...Object.entries(rates).map(([name, rate]) => new Option(`${name} · ${rate}×`, String(rate), rate === 1, rate === 1)));
      }
    } catch (error) { if (current !== generation) return; failure = error.message; }
    loading = false;
    render();
  }
  return { update(next) {
    const changed = input?.execution.key !== next.execution.key, sceneChanged = input?.sceneRevision !== next.sceneRevision;
    const refreshed = input?.snapshotId !== next.snapshotId;
    if (changed || sceneChanged || !next.replay && next.mode === 'retained' && input?.at !== next.at) stopPlayback();
    input = next; node = next.cell || '';
    if (changed) capture = null;
    if (changed || sceneChanged) { deck = null; page = ''; speed.replaceChildren(); authority.clear(); nested.reset(); }
    // A slow authorized read must finish; a faster snapshot poll must not
    // repeatedly abort it. Subsequent refreshes resume at the retained cursor.
    if (changed || sceneChanged || !next.streamCapture && refreshed && !loading) void load(); else render();
  }, destroy() { ++generation; stopPlayback(); abort?.abort(); nested.reset(); resize.disconnect(); cancelAnimationFrame(renderFrame); } };
}
