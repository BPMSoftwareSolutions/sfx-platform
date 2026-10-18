// Read-only adapter over the existing run API and canonical circuit renderer.
import { el, renderCircuitViewer, surface } from './circuit-viewer.js';
import { apiRecord } from './observe-panel.js';
import { newRun, applyRecord } from './deck-trace.js';
import { executionGraph, scopeExecution, completeGraph } from './nested-execution.js';
import { createNestedCircuit } from './nested-circuit.js';
import { buildTraversal, traversalState } from './traversal.js';
export const disclosure = (title, value) => el('details', {}, [el('summary', { text: title }), el('pre', { text: JSON.stringify(value, null, 2) })]);
async function read(url, signal) {
  const response = await fetch(url, { signal, credentials: 'same-origin', cache: 'no-store', redirect: 'error' });
  if (!response.ok) { const error = new Error(response.status === 403 || response.status === 404 ? 'Execution evidence is restricted or unavailable.' : `Evidence read unavailable (${response.status}).`); error.status = response.status; throw error; }
  return response.json();
}

export async function readExecution(execution, signal, previous = null) {
  if (!/^[a-zA-Z0-9-]+$/.test(execution.runId)) throw new Error('Run reference is not supported by the current run transport.');
  const base = `/api/circuit/v1/runs/${encodeURIComponent(execution.runId)}`;
  const records = [...(previous?.records ?? [])], graphs = new Map(previous?.graphs ?? []);
  let cursor = previous?.cursor ?? 0, gap = previous?.gap ?? false;
  for (let page = 0; page < 80; page++) {
    const batch = await read(`${base}/events?after=${cursor}`, signal);
    if (batch.runId !== execution.runId || !Array.isArray(batch.events) || !Number.isSafeInteger(batch.latestCursor) || batch.latestCursor < cursor) throw new Error('Run evidence identity mismatch.');
    gap ||= Boolean(batch.gap);
    for (const event of batch.events) {
      if (event.eventId !== `urn:sda-api:run-event:${execution.runId}:${event.cursor}` || event.cursor !== cursor + 1 || event.runId && event.runId !== execution.runId) throw new Error('Run evidence cursor gap.');
      cursor = event.cursor; gap ||= Boolean(event.truncated);
      let graph;
      if (event.kind === 'graph.captured') {
        const root = event.payload?.rootExecutionId;
        if (!root) { gap = true; continue; }
        if (!graphs.has(root)) {
          try {
            const value = await read(`${base}/graph?rootExecutionId=${encodeURIComponent(root)}`, signal);
            if (value.rootExecutionId !== root) throw new Error('Graph identity mismatch.');
            graphs.set(root, value);
          } catch (error) { if (error.status !== 409) throw error; graphs.set(root, event.payload); }
        }
        graph = graphs.get(root);
      }
      const record = apiRecord(event, graph);
      if (record) records.push(record);
    }
    if (cursor >= batch.latestCursor) return { records, graphs, cursor, gap };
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

export function createEstateCircuit(root, onSelection, { compact = false } = {}) {
  let input, deck, capture, failure, abort, generation = 0, node = '', page = '', renderFrame, loading = false;
  const authority = new Map();
  const viewer = el('div', { class: 'estate-circuit-viewer' });
  const message = el('p', { class: 'notice', role: 'status' });
  const viewport = el('div', { class: 'estate-circuit-viewport' }, [viewer]);
  const nestedRoot = el('section', { class: 'nested-execution' });
  const inspector = el('section', { class: 'panel estate-inspector' });
  const pages = el('select', { 'aria-label': 'Circuit page' });
  pages.onchange = () => { page = pages.value; render(); };
  root.append(message, pages, viewport, nestedRoot, inspector);
  const schedule = () => { if (!renderFrame) renderFrame = requestAnimationFrame(() => { renderFrame = null; if (root.isConnected) render(); }); };
  const nested = createNestedCircuit(nestedRoot, { schedule, location: () => {}, surface: root,
    focus: id => { node = id; onSelection(id); render(); } });
  const resize = new ResizeObserver(schedule); resize.observe(viewport);
  function render() {
    if (!input) return;
    if (input.streamCapture) capture = input.streamCapture;
    message.textContent = failure ?? (!deck ? 'Reading the current declaration and this execution’s captured evidence…' :
      `Current declaration scene · ${deck.snapshotDigest ?? 'revision not reported'}. Execution authority · ${input.execution.authorityRevision}. Historical scene recovery is unavailable.`);
    viewport.hidden = !deck || !capture || Boolean(failure); pages.hidden = compact || viewport.hidden;
    nestedRoot.hidden = true; inspector.replaceChildren();
    if (viewport.hidden) return;
    if (capture.gap) {
      viewport.hidden = true; message.textContent = 'The live trace is incomplete or outside the buffer. Inspect this execution for captured evidence.'; nested.reset(); return;
    }
    const prefix = evidencePrefix(capture, input.at), graph = executionGraph(prefix, input.execution.capabilityId, input.execution.rootExecutionId);
    const run = graph && scopeExecution(prefix, graph);
    if (!run || !completeGraph(graph) || run.ambiguous) {
      viewport.hidden = true; message.textContent += ' Execution graph or complete testimony is unavailable at the selected instant. Overlay held.'; nested.reset(); return;
    }
    const linear = input.view !== 'paged' && deck.slides.some(s => s.blueprint?.role === 'scenario-linear');
    const shown = { ...deck, linear, slides: deck.slides.filter(s => s.blueprint?.role !== (linear ? 'scenario-blueprint' : 'scenario-linear')) };
    try {
      const model = buildTraversal(shown, run), view = traversalState(model, { run });
      const slide = shown.slides.find(s => s.id === page) ?? shown.slides.find(s => ['scenario-linear', 'scenario-blueprint'].includes(s.blueprint?.role)) ?? shown.slides[0];
      if (!slide) throw new Error('No circuit scene available.');
      pages.replaceChildren(...shown.slides.map(s => new Option(s.title, s.id))); pages.value = slide.id;
      const size = surface(slide), width = compact ? viewport.clientWidth || 320 : Math.max(viewport.clientWidth || 900, linear ? 1200 : 0);
      Object.assign(viewer.style, { width: `${width}px`, height: `${width * size.h / size.w}px` });
      renderCircuitViewer(viewer, shown, slide, view, { run, overlay: true, selectedNode: node,
        selectNode: id => { if (!compact) { node = id; onSelection(id); render(); } }, selectSlide: id => { if (!compact) { page = id; render(); } },
        selectTarget: target => { if (!compact) { node = target.id; onSelection(node); render(); } }, mode: input.mode === 'retained' ? 'Retained instant' : 'Live capture', paused: true,
        playbackId: String(input.at), executionState: input.execution.state });
      if (compact) { message.textContent = 'Execution trace · zoom the canvas for detail'; inspector.hidden = true; return; }
      nested.update({ deck, source: prefix, observedRun: prefix, runId: input.execution.runId, parentGraph: graph, parentTerminal: view.terminal,
        layout: input.layout, view: input.view, overlay: true,
        ...(input.mode === 'retained' ? { playback: { id: String(input.at), allSource: prefix, timeline: { start: 0 }, clock: { position: input.at, paused: true, done: prefix.ended, rate: 1 } } } : {}) });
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
            try { const result = await read(`/api/circuit/v1/provider-inspection?${q}`, abort.signal); if (current === generation) authority.set(selected, result); }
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
      const q = new URLSearchParams({ capabilityId: execution.capabilityId, namespaceId: execution.namespaceId });
      const scene = deck ?? await read(`/api/circuit/v1/scenario?${q}`, abort.signal);
      if (scene.capabilityId !== execution.capabilityId || scene.namespaceId !== execution.namespaceId) throw new Error('Scene identity mismatch.');
      const evidence = input.streamCapture ?? await readExecution(execution, abort.signal, capture);
      if (current !== generation) return;
      if (deck?.snapshotDigest !== scene.snapshotDigest) authority.clear();
      deck = scene; capture = evidence;
    } catch (error) { if (current !== generation) return; failure = error.message; }
    loading = false;
    render();
  }
  return { update(next) {
    const changed = input?.execution.key !== next.execution.key, refreshed = input?.snapshotId !== next.snapshotId;
    input = next; node = next.cell || '';
    if (changed) { deck = null; capture = null; page = ''; authority.clear(); nested.reset(); }
    // A slow authorized read must finish; a faster snapshot poll must not
    // repeatedly abort it. Subsequent refreshes resume at the retained cursor.
    if (changed || !next.streamCapture && refreshed && !loading) void load(); else render();
  }, destroy() { ++generation; abort?.abort(); nested.reset(); resize.disconnect(); cancelAnimationFrame(renderFrame); } };
}
