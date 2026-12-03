import { workspaceUrl } from './workspace-url.mjs';
// Circuit runtime: the live and replay evidence, run controls, declared detail
// and Observe for the selected database scene. Explorer draws the scene with the
// capability console and owns capability, scenario and level selection. This
// module draws no circuit: each frame hands the traversal state to the console
// (shell.frame), which lights its own drawing.
//
// Page contract ids: #mode, #replay, #pause, #step, #speed and #live (run strip),
// #observer-status, #run, #cursor and #flow-basis (run lines), #verification,
// #inventory, #inspector and #declaration-detail (Runs and component levels),
// and the Observe and run-context panels. The staging browser acceptance drives them.
import { el } from './dom.js';
import { newRun, applyRecord, observeRecord } from './deck-trace.js';
import { runReplayTimeline, replayPhase } from './run-evidence.mjs';
import { PlaybackClock } from './playback-clock.js';
import { relatedLinks, renderDetail } from './navigation.js';
import { buildTraversal, traversalState, LiveMotion } from './traversal.js';
import { createObservePanel } from './observe-panel.js';
import { createRunContext } from './run-context.js';
import { createViewRuntime, readView } from './view-runtime.js';
import { executionGraph, scopeExecution } from './nested-execution.js';
import { liveRow, joinedRow, bareRunId } from './estate-runs.mjs';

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
// options) → opens a run on the capability it executed.
//
// The observer keeps every run the channel carries, whatever its capability.
// With no capability selected the console is the estate home: it follows the
// latest run across the estate, or the run the reader picked (pinned).
export function createCircuitRuntime(shell) {
  const state = { deck: null, selectedNode: null, detailId: null, detailPointer: '', childRoot: null,
    runs: [], joined: new Map(), pinned: null, lastSeq: 0, instance: null, connection: 'connecting', playback: null,
    apiOwned: false, apiRun: null, apiGap: false, apiId: null, apiResult: null, output: undefined, outputError: null,
    replayError: null, message: 'Choose a capability to read its circuit.' };
  const root = $('cm-map');
  let detailRequest, detailSerial = 0, replaySerial = 0, frame = 0, source, reconnect = 0;
  let globalObserver = false;
  let liveTraversal = { key: null, model: null };
  const liveMotion = new LiveMotion();
  const capability = () => shell.selection().capabilityId;
  const estateWide = () => !capability();
  // A run's identity as the channel names it, without the observer's prefix.
  const runIdOf = run => run?.startRecord?.api?.runId ?? bareRunId(run?.startRecord?.runId ?? run?.id);
  // A run this page holds from its run-start, whole enough to draw and replay.
  const heldRun = id => id ? state.runs.find(run => !run.ambiguous && runIdOf(run) === id) ?? null : null;
  // Every run the channel carried since this page subscribed, newest last.
  const liveRuns = () => [...state.runs.map(liveRow),
    ...[...state.joined.values()].filter(row => !state.runs.some(run => runIdOf(run) === row.runId))];
  const seek = position => {
    if (!state.playback) startReplay(latestRun());
    const playback = state.playback;
    if (playback) playback.preparing = false;
    playback?.clock.seek(position, () => { playback.run = newRun(playback.source.startRecord); playback.run.graph = playback.source.graph; });
  };
  const context = createRunContext({ capability, replay: () => startReplay(latestRun()),
    select: id => { focus(id); shell.component(id); }, seek, liveRuns, open: (row, options) => shell.openRun?.(row, options) });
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
      if (response.detail.kind === 'provider' && response.detail.status === 'DECLARED') {
        const inspection = el('section', { 'aria-label': 'Provider database inspection' }, [paragraph('Loading the declared provider view…', 'muted')]);
        const authorityBody = el('div');
        const authority = el('details', { class: 'declared-authority' }, [el('summary', { text: 'Declared authority (raw)' }), authorityBody]);
        host.replaceChildren(inspection, authority);
        renderDetail(authorityBody, deck, response.detail, selectTarget);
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
        renderDetail(host, deck, response.detail, selectTarget);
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
    observePanel.select(deck);
    const rates = deck.observationMap?.flowPolicy?.replayRates ?? {};
    $('speed').replaceChildren(...Object.entries(rates).map(([name, rate]) => new Option(`${name[0].toUpperCase() + name.slice(1)} · ${rate}×`, String(rate), name === 'normal', name === 'normal')));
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
    : estateWide() ? state.runs.at(-1) ?? null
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
      playback.clock = new PlaybackClock(timeline, frame => { for (const record of frame.records) applyRecord(playback.run, record); },
        schedule, { frameMilliseconds: state.deck.observationMap?.flowPolicy?.continuousPath?.frameMilliseconds ?? 100 });
      state.playback = playback; state.replayError = null;
      playback.clock.rate = Number($('speed').value) || 1;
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
  const labelOf = (deck, id) => deck.nodes.find(node => node.id === id)?.label ??
    deck.slides.flatMap(slide => glyphsOf(slide)).find(glyph => glyph.nodeId === id)?.label ?? id;
  function terminalText(terminal) {
    if (!terminal) return null;
    if (terminal.kind === 'variant') return `Returned declared outcome ${terminal.variantId} (${terminal.classification}).`;
    if (terminal.code === 'OUTCOME_RETURN_NOT_OBSERVED') return 'Outcome defect: the run ended without the scenario’s own return receipt. No declared outcome is lit.';
    if (terminal.code === 'OUTCOME_CONTRACT_MISMATCH') return `Outcome defect: returned contract “${terminal.reported ?? '(missing)'}” does not match declared “${terminal.declared}”. No declared outcome is lit.`;
    return `Outcome defect: returned variant “${terminal.reported ?? '(missing)'}” has no exact declared match (declared: ${(terminal.declared ?? []).join(', ')}). It is testimony, not a domain outcome; declared alternatives remain unlit.`;
  }
  // Session expiry clears the console before redirecting. A queued receipt or
  // replay frame must retire with that mounted circuit.
  function mounted() {
    if (root?.isConnected) return true;
    cancelAnimationFrame(frame); frame = 0;
    disconnect(); stopReplay();
    return false;
  }
  function controls(deck, playback, run, clock) {
    $('mode').textContent = playback ? `Replay · ${clock.rate}× · ${clock.done ? 'finished · ' : clock.paused ? 'paused · ' : ''}${(clock.position / 1000).toFixed(3)} / ${(playback.timeline.duration / 1000).toFixed(3)} s` : 'Live receipts';
    if (playback?.timeline.coverage) $('mode').textContent += ' · partial timing';
    $('mode').className = playback ? 'mode replay' : 'mode live';
    $('pause').disabled = !clock || clock.done || playback.preparing;
    $('pause').setAttribute('aria-pressed', String(Boolean(clock?.paused)));
    $('pause').querySelector('.cm-run-label').textContent = clock?.paused ? 'Resume' : 'Pause';
    $('step').disabled = !clock || clock.done || playback.preparing;
    // In the estate home, Return to live follows the newest run again, and
    // Replay opens the followed run on its capability once it has ended.
    $('live').disabled = !playback && !state.pinned;
    $('replay').disabled = estateWide() ? !run?.ended
      : !deck?.observationMap?.flowPolicy || Boolean(!playback && run && !run.ended);
    // Map the final integer slider tick back to the exact fractional endpoint.
    const duration = playback?.timeline.duration ?? context.model()?.timeline?.duration ?? 0, slider = $('replay-seek');
    slider.max = String(Math.round(duration)); slider.disabled = !duration;
    slider.value = String(Math.round(clock?.position ?? 0));
  }
  function render() {
    if (!mounted()) return;
    const expanded = new Set([...document.querySelectorAll('#verification details[open],#inspector details[open],#inventory details[open]')]
      .map(node => node.querySelector('summary').textContent.replace(/\(\d+\)/g, '')));
    const deck = viewDeck(), playback = state.playback, run = playback?.run ?? latestRun(), clock = playback?.clock;
    context.update({ deck, childRoot:state.childRoot, run: latestRun(), api: state.apiResult, output: state.output, outputError: state.outputError, selected: state.selectedNode, playback });
    $('observer-status').textContent = `Observer ${state.connection} · ${state.apiOwned ? Number(Boolean(state.apiRun)) : state.runs.length} run(s) seen`;
    const view = deck ? traversalView(deck, playback, run) : null;
    controls(deck, playback, run, clock);
    $('flow-basis').textContent = playback && view?.tokens.length ? `${view.disclosure ?? ''} ${view.tokens[0].basis ?? ''}`.trim() : deck?.observationMap?.flowPolicy?.continuousPath
      ? 'Live admission immediately shows the selected callee; its own return closes the call. Other path motion is schematic, not measured transport timing.' : '';
    const named = run && estateWide() ? ` · ${liveRow(run).capabilityId ?? 'capability not named'} · ${state.pinned ? 'selected run' : 'latest run across the estate'}` : '';
    $('run').textContent = run
      ? `${playback ? clock.done ? 'Replay complete' : 'Captured run prefix' : run.ended ? `Run ended · exit ${run.exitCode ?? '?'}` : 'Run in progress'} · ${run.id}${named} · ${run.cells.size} cell / ${run.edges.size} edge observations${run.ambiguous ? ' · ambiguous capture: overlay held' : ''}`
      : estateWide() ? 'Waiting for the next run anywhere in the estate. Every run the API host publishes appears here as it starts, whatever its capability.'
      : `Waiting for testimony for ${capability() || 'a selected capability'}. The circuit shows declarations until execution evidence arrives.`;
    $('verification').replaceChildren(el('h3', { text: 'Verification evidence' }));
    $('inventory').replaceChildren(el('h3', { text: 'Execution testimony' }));
    $('inspector').replaceChildren(); $('inspector').hidden = true;
    shell.frame?.(state.deck, view, { run, playback, clock });
    if (!deck) {
      $('cursor').textContent = !estateWide() ? 'Waiting for the selected circuit and execution evidence'
        : state.pinned ? 'Showing the selected run · Return to live follows the newest run' : 'Following the newest run across the estate';
      return;
    }
    const current = [...view.current], busy = [...view.busy];
    $('cursor').textContent = view.tokens.length || current.length
      ? `${playback ? 'Replay position' : 'Latest receipt'} · ${current.length ? current.map(id => labelOf(deck, id)).join(', ') : 'on a route'} · ${view.status}${busy.length ? ` · busy: ${busy.map(id => labelOf(deck, id)).join(', ')}` : ''}`
      : 'Waiting for execution evidence';
    const phase = playback?.preparing ? 'Loading the recorded run’s circuits before playback…' : playback && replayPhase(playback.timeline, clock.position);
    if (phase) $('cursor').textContent = phase;
    $('cursor').title = $('cursor').textContent;
    Object.assign(root.dataset, { currentLocation: current.join(' '), busy: busy.join(' '), terminal: view.terminal?.kind ?? '',
      replayPosition: String(clock?.position ?? ''), replayDuration: String(playback?.timeline.duration ?? ''),
      replayWall: String(clock?.wallElapsed ?? ''), replayRate: String(clock?.rate ?? ''), replayPaused: String(clock?.paused ?? false) });
    const map = deck.observationMap, evidence = view.evidence;
    for (const finding of view.findings) $('verification').append(paragraph(`Flow evidence gap: ${finding.code} · ${finding.nodeId ?? finding.from ?? ''}`, 'warning'));
    if (view.terminal) $('verification').append(paragraph(terminalText(view.terminal), view.terminal.kind === 'variant' ? 'observation' : 'warning'));
    if (state.replayError) $('verification').append(paragraph(`Replay held: ${state.replayError}`, 'error'));
    if (playback) {
      const { timeline } = playback;
      $('verification').append(paragraph(`Replay clock: ${timeline.duration.toFixed(3)} ms captured · ${(timeline.duration / clock.rate).toFixed(3)} ms at ${clock.rate}× · ${clock.wallElapsed.toFixed(3)} ms active playback wall time${clock.stepped ? ' · manually stepped' : ''}`),
        paragraph(`Playback includes ${timeline.window.from.toFixed(3)} ms before the first mapped operation, ${(timeline.window.to - timeline.window.from).toFixed(3)} ms through the final return and ${(timeline.duration - timeline.window.to).toFixed(3)} ms after it.`),
        details('Run timing', timeline.invocation),
        details('Records outside circuit animation', timeline.outsideRecords));
    }
    $('verification').append(
      paragraph(`Snapshot ${deck.snapshotDigest}`),
      paragraph(map ? `${map.declarationStatus} · ${map.mappedNodes}/${map.declaredNodes} nodes have direct testimony addresses` : 'Observation mapping unavailable; overlays held.', map ? '' : 'error'),
      paragraph(map?.executionGenerationStatus ?? 'NOT CHECKED', 'warning'),
      paragraph(map?.verificationScope ?? deck.mapError ?? 'No declared mapping returned.'),
      paragraph(deck.verificationScope ?? ''),
      details('Selected operation bindings', deck.operationBindings ?? []), details('Circuit loading findings', deck.findings ?? []),
      details('Observation mapping findings', deck.mappingFindings ?? []), details('Navigation findings', deck.navigation?.findings ?? []));
    const selected = [...deck.nodes, ...deck.slides.flatMap(slide => glyphsOf(slide)).map(glyph => ({ ...glyph, id: glyph.nodeId }))]
      .find(node => node.id === state.selectedNode);
    if (selected) {
      const facts = evidence.nodes.get(selected.id) ?? [], activity = view.phases.get(selected.id);
      const where = [view.current.has(selected.id) && 'current location', view.busy.has(selected.id) && 'busy (owns outstanding work)',
        view.visited.has(selected.id) && 'visited'].filter(Boolean).join(' · ');
      $('inspector').hidden = false;
      $('inspector').append(el('h3', { text: 'Observed here' }),
        paragraph(activity ? `${activity.phase.toUpperCase()} · ${activity.basis}${activity.fact?.outcomeVariant ? ` · ${activity.fact.outcomeVariant}` : ''}` : 'Unobserved. A declaration or provider binding does not establish execution.', 'observation'),
        ...(where ? [paragraph(`Traversal: ${where}`)] : []),
        details('Latest activity evidence', activity?.fact ?? null), details('Declared component', selected), details('Own cell testimony', facts));
      if (deck.navigation) $('inspector').append(relatedLinks(deck.navigation, selected.id, selectTarget));
    }
    if (run) $('inventory').append(
      paragraph(`${evidence.nodes.size} mapped components observed · ${evidence.unaddressed.length} observations outside direct deck addresses · ${evidence.unmatched.length} observations unmatched to the compiled graph`),
      details(`All cell testimony (${run.cells.size})`, [...run.cells.values()]),
      details(`All edge testimony (${run.edges.size})`, [...run.edges.values()]),
      details(`Unmatched testimony (${evidence.unmatched.length})`, evidence.unmatched),
      details(`Rejected edge testimony (${evidence.rejectedEdges.length})`, evidence.rejectedEdges),
      details(`Other failure observations (${run.other.length})`, run.other),
      ...evidence.boundaryFindings.filter(finding => finding.code === 'INPUT_FIELD_PRESENCE_NOT_PUBLISHED').map(() =>
        paragraph('Gold input lights show the input boundary participated. Dashed fields mean field presence and values were not published.', 'warning')),
      details(`Boundary evidence findings (${evidence.boundaryFindings.length})`, evidence.boundaryFindings));
    else $('inventory').append(paragraph('No invocation selected. Replay the latest observer run or start an observed invocation.'));
    for (const node of document.querySelectorAll('#verification details,#inspector details,#inventory details'))
      node.open = expanded.has(node.querySelector('summary').textContent.replace(/\(\d+\)/g, ''));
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
        if (state.instance && state.instance !== instance) { state.runs = []; state.lastSeq = 0; stopReplay(); }
        state.instance = instance;
        if (record.seq <= state.lastSeq) return;
        state.lastSeq = record.seq;
        const observed = observeRecord(state.runs, record);
        if (state.runs.length > 20) state.runs.shift();
        // A run that started before this page subscribed is still named on
        // every record: list it, with its evidence here beginning part-way.
        const id = record.api?.runId ?? bareRunId(record.runId), admission = record.api?.kind === 'run.admitted';
        if (!observed && id && record.api?.subject && !admission) {
          const known = state.joined.get(id);
          state.joined.set(id, known ? { ...known, state: record.kind === 'run-end' ? 'ended' : known.state } : joinedRow(record));
          if (!known || record.kind === 'run-end') context.refreshLive();
          if (state.joined.size > 50) state.joined.delete(state.joined.keys().next().value);
        }
        else if (!observed && !admission) state.connection = 'connected · incomplete retained run; waiting for run-start';
        if (observed && (record.kind === 'run-start' || record.kind === 'run-end')) { state.joined.delete(id); context.refreshLive(); }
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
    admitted: id => { disconnect(); stopReplay(); Object.assign(state, { apiOwned: true, apiRun: null, apiGap: false, apiId: id, apiResult: null, output: undefined, outputError: null, pinned: null }); state.connection = `API run ${id}`; shell.location(false); schedule(); },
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
  // The console owns these controls. When its mount is absent (a named region
  // failure), the runtime still returns and callers guard; it registers no
  // listeners and starts no stream against a missing circuit.
  if (root) {
    $('replay').addEventListener('click', () => {
      const run = latestRun();
      // The estate home has no scenario clock of its own: the run replays on
      // the capability it executed, with every capability it reached drawn.
      if (estateWide()) { if (run?.ended) shell.openRun?.(liveRow(run), { replay: true }); return; }
      if (run?.ended) startReplay(run); else if (!run) connect(true);
    });
    $('pause').addEventListener('click', () => { const clock = state.playback?.clock; if (!clock) return; if (clock.paused) clock.resume(); else clock.pause(); });
    $('step').addEventListener('click', () => state.playback?.clock.next());
    $('replay-seek').addEventListener('input', event => {
      const { value, max } = event.target;
      seek(value === max ? (state.playback?.timeline ?? context.model().timeline).duration : Number(value));
    });
    $('speed').addEventListener('change', () => state.playback?.clock.speed(Number($('speed').value)));
    $('live').addEventListener('click', () => {
      stopReplay();
      if (state.pinned && !state.apiOwned) { state.pinned = null; shell.location(false); }
      render();
    });
  }
  return {
    state, install, clear, render, openDetail, closeDetail, focus, hasComponent, viewDeck,
    // Every capability can be run from its input, even when its circuit read failed.
    selectInput: selection => observePanel.select(selection),
    owningRun, latestRun, runs: () => context.runs(), evidence: () => context.model(),
    liveRuns, runIdOf, held: id => Boolean(heldRun(id)),
    // Keep a run this page holds in view: in the estate home, or on the
    // capability it executed, where it replays from the records held here.
    pin: id => { if (!heldRun(id)) return false; stopReplay(); state.pinned = id; shell.location(false); render(); return true; },
    // Replay the open run from its admission once it has ended.
    replay: () => { const run = latestRun(); if (run?.ended) startReplay(run); },
    reset: () => { state.pinned = null; observePanel.reset(); }, openRun: id => observePanel.open(id),
    selection: () => ({ detail: state.detailId, pointer: state.detailPointer, run: state.apiId ?? state.pinned, child: state.childRoot })
  };
}
