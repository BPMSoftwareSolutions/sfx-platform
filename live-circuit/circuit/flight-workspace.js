import { workspaceUrl } from './workspace-url.mjs';
import { el } from './circuit-viewer.js';
import { createEstateCanvas } from './estate-canvas.js';
import { createEstateCircuit, createEstateDeclaration, disclosure } from './estate-evidence.js';
import { validateSnapshot, projectEstate } from './estate-model.mjs';
import { validatePlan, validateFlight, projectFlight, formatTime, timingCells, flightReplayTimeline } from './flight-model.mjs';
import { createFlightClient } from './flight-client.mjs';
import { PlaybackClock } from './playback-clock.js';

const p = (text, className = 'subtle') => el('p', { text, class: className });
const button = (text, action, disabled = false) => el('button', { type: 'button', text, onclick: action, ...(disabled ? { disabled: '' } : {}) });
const panel = (title, nodes) => el('section', { class: 'panel' }, [el('h2', { text: title }), ...nodes]);
const table = (headers, rows) => el('div', { class: 'table-scroll' }, [el('table', {}, [el('thead', {}, [el('tr', {}, headers.map(text => el('th', { text, scope: 'col' })))]), el('tbody', {}, rows.map(row => el('tr', {}, row.map(value => el('td', {}, [value ?? 'Not captured'])))))])]);
const tabs = entries => el('nav', { class: 'flight-tabs', 'aria-label': 'Flight view' }, entries.map(([text, action, active]) => { const b = button(text, action); b.setAttribute('aria-pressed', String(active)); return b; }));
const field = (label, input) => el('label', {}, [el('span', { text: label }), input]);
const textInput = (label, value = '', multiline = false) => el(multiline ? 'textarea' : 'input', { 'aria-label': label, value, ...(multiline ? { rows: '4' } : { type: 'text' }) });

export function createFlightWorkspace({ navigate, expired, initialView, viewChanged }) {
  const root = el('section', { class: 'flight-workspace', 'aria-label': 'Flight workspace' });
  let context, client, principal, route, controller, generation = 0, capabilities = [], plan, flight, listing, observation, evaluation, reviews;
  let error = '', notice = '', loading = false, pendingWrite = false, canvas, renderer, declaration, cutoff = null, clock, replaySequence = 0, refreshQueued = false, reviewFixture = false;
  let canvasView = initialView ?? {}, search = '', nextCursor = '', historyRows, selectedRevision, resourceKey, agentDraft = '', evidenceSection, playbackControls;
  const declarations = new Map(); let shownCalls = [], reviewDraft = { finding: 'Needs follow-up', reason: '', task: '' };
  const content = el('div'); root.append(content);
  const can = operation => capabilities.includes(operation);
  const go = patch => navigate({ ...patch, mode: 'live' });
  const flightGo = flightId => go({ screen: 'flight', flight: flightId, flightTab: 'monitor', execution: '', cell: '' });
  function clearRenderers() { canvas?.destroy(); canvas = null; renderer?.destroy(); renderer = null; evidenceSection = playbackControls = null; declaration?.destroy(); declaration = null; }
  function reset() { generation++; loading = false; clearRenderers(); stop(); clock = null; controller?.abort(); plan = flight = listing = observation = evaluation = reviews = historyRows = null; cutoff = null; error = notice = ''; selectedRevision = null; }
  async function preload(value, signal) {
    const unique = [...new Map(value.steps.map(s => [JSON.stringify([s.namespaceId,s.capabilityId]),s])).entries()];
    let index = 0;
    await Promise.all(Array.from({ length: Math.min(4,unique.length) }, async () => {
      while (index < unique.length) {
        const [key, step] = unique[index++]; if (declarations.has(key)) continue;
        try {
          const response = await fetch(workspaceUrl('/workspace/circuits/{capabilityId}/scenario', { namespaceId: step.namespaceId, capabilityId: step.capabilityId }), { credentials: 'same-origin', cache: 'no-store', redirect: 'error', signal });
          if ([401,403].includes(response.status)) { if (response.status === 401) expired(); throw new Error('Declaration restricted'); }
          if (!response.ok) throw new Error('Declaration unavailable');
          const scene = await response.json();
          if (signal.aborted) return;
          if (scene.capabilityId !== step.capabilityId || scene.namespaceId !== step.namespaceId) throw new Error('Declaration identity mismatch');
          declarations.set(key, { scene, readiness: 'Preloaded · current declaration' });
        } catch (e) { if (signal.aborted) return; declarations.set(key, { declarationError: e.message, readiness: e.message }); }
      }
    }));
  }
  async function load() {
    const current = ++generation; controller?.abort(); controller = new AbortController(); loading = true; error = ''; draw();
    const signal = controller.signal, requested = { ...context.state }, caller = client, actor = principal;
    const read = (op, args) => caller.read(op, args, signal);
    try {
      const service = await read('capabilities');
      if (current !== generation) return;
      const operations = service.operations ?? [];
      let loadedPlan, loadedList, loadedFlight, loadedObservation, loadedEvaluation, loadedReviews;
      if (requested.screen === 'flight-plans') {
        if (requested.agent) { loadedPlan = validatePlan(await read('plan.current', { agentId: requested.agent })); await preload(loadedPlan, signal); }
      } else if (requested.screen === 'recordings') {
        loadedList = await read('flight.list', { agentId: requested.agent, cursor: nextCursor, limit: 30 });
        if (!Array.isArray(loadedList.flights)) throw new Error('Recording list is invalid.');
      } else if (requested.flight) {
        const id = requested.flight;
        loadedFlight = validateFlight(await read('flight.detail', { flightId: id }), id);
        await preload(loadedFlight.planSnapshot, signal);
        if (operations.includes('flight.observe')) {
          loadedObservation = await read('flight.observe', { flightId: id });
          validateSnapshot(loadedObservation.snapshot, { principalId: actor });
        }
        if (requested.flightTab === 'evaluation') {
          loadedEvaluation = operations.includes('evaluation.read') ? await read('evaluation.read', { flightId: id }) : null;
          loadedReviews = operations.includes('review.history') ? await read('review.history', { flightId: id }) : null;
        }
      }
      if (current !== generation) return;
      capabilities = operations; reviewFixture = service.reviewFixture === true;
      plan = loadedPlan; listing = loadedList; flight = loadedFlight; observation = loadedObservation; evaluation = loadedEvaluation; reviews = loadedReviews;
    } catch (e) { if (current !== generation || e.name === 'AbortError') return; if ([401,403,404].includes(e.status)) { reset(); error = e.message; draw(); } else error = e.message; }
    finally { if (current === generation) { loading = false; draw(); } }
  }
  async function mutate(operation, body, reviewed) {
    if (pendingWrite) return;
    pendingWrite = true; error = ''; notice = 'Waiting for the capability result and saved recording…'; draw();
    try { const receipt = await client.write(operation, body, reviewed); await afterWrite(receipt); }
    catch (e) { error = e.message; notice = client.pending() ? 'Write outcome unconfirmed. Check its status before any retry.' : ''; }
    finally { pendingWrite = false; draw(); }
  }
  async function afterWrite(receipt) {
    notice = `Saved · ${receipt.receiptId}`;
    if (receipt.operation === 'flight.record') { flightGo(receipt.flightId); return; }
    await load();
  }
  function pendingNotice() {
    if (!client?.pending()) return [];
    return [el('div', { class: 'notice warn' }, [p('A write is awaiting confirmation. No duplicate request will be sent.'), button('Check write status', async () => {
      if (pendingWrite) return; pendingWrite = true;
      try { await afterWrite(await client.reconcile()); error = ''; } catch (e) { error = e.message; } finally { pendingWrite = false; draw(); }
    }, pendingWrite)])];
  }
  function planTable(value) {
    return table(['Step', 'Capability / scenario', 'Purpose', 'Repeat', 'Readiness'], value.steps.map(s => [s.stepId ?? s.occurrenceId, s.capabilityId, s.purpose ?? 'Not specified', s.repeat ?? 'Once', declarations.get(JSON.stringify([s.namespaceId,s.capabilityId]))?.readiness ?? 'Not loaded']));
  }
  function planIdentity(value, immutable = false) {
    return el('div', { class: 'flight-summary' }, [p(`Agent: ${value.agentId}`), p(`${immutable ? 'Pinned plan' : 'Saved plan'}: ${value.planId} · revision ${value.revision}`), p(`Saved: ${formatTime(value.savedAt)}`), p(`Digest: ${value.digest}`, 'flight-digest'), ...(value.header ? [disclosure('Saved plan metadata', value.header)] : [])]);
  }
  function planView() {
    const agent = textInput('Stable agent ID', agentDraft);
    agent.oninput = () => { agentDraft = agent.value; };
    const form = el('form', { class: 'flight-search', onsubmit: event => { event.preventDefault(); const previous = route; go({ screen: 'flight-plans', agent: agentDraft.trim() }); if (previous === route) void load(); } }, [field('Agent', agent), el('button', { type: 'submit', text: 'Load saved plan' })]);
    const nodes = [form];
    if (!plan) return [...nodes, p('Load the plan saved by your Frontier agent. Opening this view does not record or invoke capabilities.')];
    const shown = selectedRevision ?? plan;
    nodes.push(el('h2', { text: shown.objective }), planIdentity(shown), planTable(shown));
    nodes.push(el('div', { class: 'flight-actions' }, [button('Record', () => mutate('flight.record', { planId: plan.planId, agentId: plan.agentId, reviewedPlanRevision: plan.revision, reviewedPlanDigest: plan.digest }, plan),
      loading || pendingWrite || !!client.pending() || !can('flight.record') || !!selectedRevision),
      button('Compare revisions', async () => {
        try { historyRows = await client.read('plan.revisions', { planId: plan.planId }); draw(); } catch (e) { error = e.message; draw(); }
      }, !can('plan.revisions')), p('Record snapshots the current saved plan. The recording shows the revision actually saved. It does not run the planned capabilities.')]));
    if (historyRows) nodes.push(panel('Saved revisions', [table(['Revision', 'Saved (UTC)', 'Digest', ''], (historyRows.revisions ?? []).map(r => [r.revision, formatTime(r.savedAt), r.digest, button('Review revision', () => { selectedRevision = validatePlan(r); draw(); })])), button('Return to current plan', () => { selectedRevision = null; draw(); })]));
    const cards = shown.steps.map(s => ({ ...s, key: 'step:' + s.occurrenceId, label: s.capabilityId, annotation: `Step ${s.occurrenceId}`, declaration: true, executions: [] }));
    nodes.push(canvasElement(cards, [], Date.now()));
    return nodes;
  }
  function recordingsView() {
    const input = textInput('Find a flight recording', search), agent = textInput('Filter by agent', context.state.agent);
    const form = el('form', { class: 'flight-search', onsubmit: event => { event.preventDefault(); search = input.value; nextCursor = ''; const previous = route; go({ screen: 'recordings', agent: agent.value.trim() }); if (previous === route) void load(); } }, [field('Find a flight recording', input), field('Agent', agent), el('button', { text: 'Search', type: 'submit' })]);
    const list = (listing?.flights ?? []).filter(f => `${f.flightId} ${f.objective}`.toLowerCase().includes(search.toLowerCase()));
    const recordingId = textInput('Open recording ID');
    const direct = el('form', { class: 'flight-search', onsubmit: event => { event.preventDefault(); if (recordingId.value.trim()) flightGo(recordingId.value.trim()); } }, [field('Recording ID', recordingId), el('button', { type: 'submit', text: 'Open recording' })]);
    return [direct, form, table(['Flight', 'Objective', 'Plan', 'Flight closure', 'Capture', 'Started (UTC)', 'Finished (UTC)'], list.map(f => [button(f.flightId, () => flightGo(f.flightId)), f.objective, f.planRevision, f.closedAt ? f.closureReason ?? 'Closed' : 'Open', f.coverage?.complete === true ? 'Reported complete' : 'Partial / unknown', formatTime(f.startedAt), formatTime(f.closedAt)])),
      ...(!list.length && listing ? [p('No recordings match this authorized page.')] : []), button('Next recordings', () => { nextCursor = listing.nextCursor; void load(); }, !listing?.nextCursor)];
  }
  function basis() {
    let snapshot = observation?.snapshot;
    const current = context.snapshot?.delivery === 'remote-event-stream' ? context.snapshot : null;
    if (current) snapshot = snapshot ? { ...snapshot, asOf: current.asOf > snapshot.asOf ? current.asOf : snapshot.asOf,
      interval: { start: snapshot.interval.start < current.interval.start ? snapshot.interval.start : current.interval.start, end: snapshot.interval.end > current.interval.end ? snapshot.interval.end : current.interval.end },
      events: [...new Map([...snapshot.events, ...current.events].map(e => [e.eventId, e])).values()],
      capabilities: [...new Map([...snapshot.capabilities, ...current.capabilities].map(c => [JSON.stringify([c.namespaceId,c.capabilityId]),c])).values()] } : current;
    return snapshot;
  }
  function projection() {
    const snapshot = basis(), at = cutoff ?? (snapshot ? Date.parse(snapshot.asOf) : Date.now());
    return { at, model: projectFlight(flight, snapshot ? projectEstate(snapshot, { at }) : { executions: [], calls: [] }, at) };
  }
  function trace(runId) {
    const retained = observation?.traces?.get(runId), current = context.live?.trace(runId);
    return !current?.gap && (current?.records.at(-1)?.api?.cursor ?? 0) > (retained?.cursor ?? 0) ? current : retained ?? current;
  }
  const replayFrame = () => cutoff == null ? undefined : { id: `flight:${flight.flightId}:${replaySequence}`, at: cutoff, paused: clock?.paused ?? true, rate: clock?.rate ?? 1 };
  function canvasElement(cards, calls, at) {
    canvas ??= createEstateCanvas({ initialView: canvasView, changed: view => { canvasView = view; viewChanged?.(view); }, inspect: cap => {
      const e = cap.executions[0];
      if (e) go({ screen: 'flight', flightTab: 'evidence', execution: e.key });
      else { declaration?.destroy(); const section = panel('Capability declaration · not invoked', []); content.append(section); declaration = createEstateDeclaration(section); declaration.update(cap); section.scrollIntoView({ block: 'nearest' }); }
    } });
    shownCalls = calls;
    const edges = () => drawFlightEdges(canvas?.world, shownCalls);
    canvas.update({ capabilities: cards.map(c => ({ ...c, ...declarations.get(JSON.stringify([c.namespaceId,c.capabilityId])) })), live: { trace }, retainedEvidence: true, at, mode: cutoff == null ? 'live' : 'retained', replay: replayFrame(), snapshotId: flight?.flightId ?? plan?.digest, layoutChanged: edges });
    return canvas.element;
  }
  function stop() { if (clock) { clock.cancel(); clock.paused = true; } }
  function ensureClock(restart = false) {
    if (!clock || restart) {
      stop(); replaySequence++;
      clock = new PlaybackClock(flightReplayTimeline(flight, basis()), () => {}, () => { cutoff = clock.timeline.start + clock.position; draw(); });
      clock.rate = Number(playbackControls?.speed.value ?? 1);
    }
    return clock;
  }
  function playback() {
    const snapshot = basis(), timeline = clock?.timeline ?? flightReplayTimeline(flight, snapshot), start = timeline.start, end = start + timeline.duration;
    playbackControls ??= {
      seek: el('input', { type: 'range', step: 'any', 'aria-label': 'Flight playback position' }),
      speed: el('select', { 'aria-label': 'Flight playback speed' }, [.1,.25,1,2,4].map(rate => el('option', { value: String(rate), text: `${rate}×`, ...(rate === 1 ? { selected: '' } : {}) }))),
      play: button('Replay flight'), step: button('Step flight'), latest: button('Return to latest receipts'), time: p('')
    };
    const { seek } = playbackControls;
    seek.min = String(start); seek.max = String(Math.max(start,end)); seek.value = String(cutoff ?? end);
    if (clock) playbackControls.speed.value = String(clock.rate);
    seek.oninput = () => { ensureClock().seek(Number(seek.value)-start, () => {}); };
    const play = () => {
      if (clock && !clock.paused && !clock.done) { clock.pause(); return; }
      ensureClock(clock?.done).resume();
    };
    playbackControls.play.textContent = clock && !clock.paused && !clock.done ? 'Pause flight replay' : 'Replay flight'; playbackControls.play.onclick = play; playbackControls.play.disabled = !snapshot;
    playbackControls.step.onclick = () => ensureClock().next(); playbackControls.step.disabled = !snapshot;
    playbackControls.speed.onchange = () => { clock?.speed(Number(playbackControls.speed.value)); };
    playbackControls.latest.onclick = () => { stop(); clock = null; cutoff = null; draw(); };
    playbackControls.time.textContent = cutoff == null ? 'Latest captured receipts' : `Replay: ${formatTime(new Date(cutoff).toISOString())}`;
    playbackControls.element ??= el('div', { class: 'estate-playback flight-playback', 'aria-label': 'Whole flight playback' }, [playbackControls.play, playbackControls.step, playbackControls.speed, playbackControls.latest, seek, playbackControls.time]);
    return playbackControls.element;
  }
  function monitor() {
    const { model, at } = projection();
    const differences = model.differences;
    return [playback(), p(`${model.executions.length} observed executions · ${flight.closedAt && Date.parse(flight.closedAt) <= at ? 'Flight closed' : 'Flight open'} · ${flight.coverage?.complete === true ? 'Owner reports complete capture' : 'Partial / unknown capture'}`, 'notice'),
      ...(!model.executions.length ? [p('Waiting for associated admissions. Planned circuits have not been invoked.')] : []),
      ...(differences.length ? [el('div', { class: 'notice warn' }, [p('Plan differences are advisory; recording continues.'), ...differences.map(d => p(`${d.execution.capabilityId}: ${d.classification}${d.candidates.length ? ' · candidate occurrences ' + d.candidates.join(', ') : ''}`))])] : []),
      ...((flight.coverage?.gaps ?? []).map(g => p(`Capture gap: ${formatTime(g.start)} — ${formatTime(g.end)} · ${g.reason ?? 'Missing testimony limits conclusions.'}`, 'notice warn'))),
      ...(observation?.snapshot?.coverage?.basis ? [p(observation.snapshot.coverage.basis)] : []),
      canvasElement(model.cards, model.calls, at),
      panel('Executions', [table(['Capability', 'Step / scope', 'Outcome', 'Started (UTC)', 'Finished (UTC)', 'Duration', 'Run / execution'], model.executions.map(e => [button(e.capabilityId, () => go({ flightTab: 'evidence', execution: e.key })), e.stepOccurrenceId ?? e.flightClassification, e.state, ...timingCells(e), el('div', {}, [p(e.runId), p(e.rootExecutionId)])]))]),
      p('Independent roots have no causal arrows. Only observed parent and call-site admissions connect circuits. Other estate traffic stays outside this flight.')];
  }
  function evidenceView() {
    const { model, at } = projection(), execution = model.executions.find(e => e.key === context.state.execution);
    if (!execution) return [p('This execution is unavailable at the selected flight cursor.', 'notice warn'), button('Back to flight', () => go({ flightTab: 'monitor' }))];
    if (!renderer) { evidenceSection = el('section'); renderer = createEstateCircuit(evidenceSection, () => {}); }
    const capture = trace(execution.runId);
    renderer.update({ execution, at, mode: cutoff == null ? 'live' : 'retained', replay: replayFrame(), view: 'linear', layout: 'combined', snapshotId: flight.flightId, ...(capture && !capture.gap ? { streamCapture: capture } : {}) });
    return [button('Back to flight', () => go({ flightTab: 'monitor' })), ...(cutoff == null ? [] : [playback()]), table(['Run', 'Root execution', 'Started (UTC)', 'Finished (UTC)', 'Duration'], [[execution.runId, execution.rootExecutionId, ...timingCells(execution)]]), evidenceSection];
  }
  function evidenceLinks(label, refs = []) {
    return panel(label, refs.length ? refs.map(ref => button(ref.label ?? `${ref.runId} · ${ref.rootExecutionId}`, () => go({ flightTab: 'evidence', execution: JSON.stringify([ref.runId, ref.rootExecutionId]) }))) : [p('No evidence linked.')]);
  }
  function evaluationView() {
    if (cutoff != null) return [p('Evaluation uses the retained claim and review basis. Return to latest receipts to inspect those later records.', 'notice'), button('Return to latest receipts', () => { stop(); clock = null; cutoff = null; draw(); })];
    const { model } = projection(), basisData = { flightId: flight.flightId, planSnapshotDigest: flight.planSnapshot.digest, captureWatermark: flight.coverage?.through ?? null, evaluationRevision: evaluation?.revision ?? null };
    const finding = el('select', { 'aria-label': 'Finding' }, ['Needs follow-up','Supported','Unsubstantiated','Contradicted'].map(value => el('option', { value, text: value })));
    const reason = textInput('Review reason', '', true), task = textInput('Project task ID');
    finding.value = reviewDraft.finding; reason.value = reviewDraft.reason; task.value = reviewDraft.task;
    finding.onchange = () => { reviewDraft.finding = finding.value; };
    reason.oninput = () => { reviewDraft.reason = reason.value; };
    task.oninput = () => { reviewDraft.task = task.value; };
    const before = evaluation?.beforeRefs ?? [], after = evaluation?.afterRefs ?? [];
    const disabled = loading || pendingWrite || !!client.pending();
    const form = el('form', { class: 'flight-review', onsubmit: event => { event.preventDefault(); if (disabled || !can('review.save')) return; if (!reviewDraft.reason.trim()) { reason.focus(); return; }
      void mutate('review.save', { ...basisData, expectedRevision: reviews?.revision ?? 0, finding: reviewDraft.finding, reason: reviewDraft.reason, beforeRefs: before, afterRefs: after }); } }, [field('Finding', finding), field('Reason', reason),
      el('button', { type: 'submit', text: 'Save review', ...(!can('review.save') || disabled ? { disabled: '' } : {}) }),
      ...(!can('review.save') ? [p('Review persistence is unavailable from the hosted owner.')] : []), field('Project task', task),
      button('Link evidence to task', () => { if (reviewDraft.task.trim()) void mutate('task.linkEvidence', { ...basisData, taskId: reviewDraft.task.trim(), reviewRevision: reviews?.revision, beforeRefs: before, afterRefs: after }); }, !can('task.linkEvidence') || disabled || !reviews?.revision), p('Evidence linkage does not mark the task DONE or approve the result.')]);
    return [el('div', { class: 'flight-evaluation' }, [panel('Intended', [el('ol', { class: 'flight-steps' }, flight.planSnapshot.steps.map(s => el('li', {}, [el('strong', { text: `${s.occurrenceId} · ${s.purpose ?? s.capabilityId}` }), p(s.capabilityId)])))]), panel('Observed', [table(['Execution','Outcome'], model.executions.map(e => [button(e.capabilityId, () => go({ flightTab: 'evidence', execution: e.key })), e.state])),
      ...(flight.outputs ?? []).flatMap(o => [...(o.output?.objectiveFulfillment ? [p(`Outer objective: ${o.output.objectiveFulfillment}`, 'notice warn')] : []), ...(o.output?.childDisposition ? [p(`Child outcome: ${o.output.childDisposition}`)] : []), disclosure(`Captured output · ${o.runId} · ${o.rootExecutionId}`, o.output)]), p('A returned correction or resolved child does not establish the outer objective.')]), panel('Claimed', [p(flight.claim?.text ?? 'No agent claim text retained.'), disclosure('Retained agent response', flight.claim ?? { availability: 'No claim retained' })]), panel('Human review', [form])]),
      panel('Machine assessment', evaluation ? [p(`Revision ${evaluation.revision} · rule ${evaluation.ruleVersion ?? 'not reported'}`), table(['Claim','Assessment','Evidence basis'],(evaluation.assessments ?? []).map(a => [a.claim,a.verdict,a.basis])), disclosure('Assessment and exact evidence basis', evaluation)] : [p('No retained machine assessment is available. No verdict is inferred from run outcomes.')]),
      el('div', { class: 'grid-2' }, [evidenceLinks('Before-state evidence', before), evidenceLinks('After-state evidence', after)]),
      panel('Review history', [disclosure('Retained human findings', reviews ?? { availability: 'Review history unavailable' })])];
  }
  function flightView() {
    if (!flight) return [p('Choose a recording to inspect its immutable plan and observed runs.')];
    const tab = context.state.flightTab || 'monitor';
    const closure = cutoff != null && Date.parse(flight.closedAt) > cutoff ? 'Not observed at this cursor' : formatTime(flight.closedAt);
    return [el('h2', { text: flight.planSnapshot.objective }), planIdentity(flight.planSnapshot, true), p(`Flight ${flight.flightId} · recorded by ${flight.recordedBy ?? 'Not reported'} · started ${formatTime(flight.startedAt)} · closed ${closure}`),
      tabs(['monitor','plan','evaluation'].map(value => [value[0].toUpperCase()+value.slice(1), () => go({ flightTab: value, execution: '' }), tab === value])),
      ...(tab === 'plan' ? [planTable(flight.planSnapshot), disclosure('Immutable saved plan', flight.planSnapshot)] : tab === 'evaluation' ? evaluationView() : tab === 'evidence' ? evidenceView() : monitor())];
  }
  function draw() {
    if (!context || !client) return;
    const nodes = [...(reviewFixture ? [p('LOCAL SYNTHETIC QUALIFICATION · Simulated flight owner and execution evidence. Not live acceptance.', 'notice warn')] : []), ...pendingNotice(), ...(error ? [p(error, 'notice warn')] : []), ...(notice ? [p(notice, 'notice')] : []),
      el('div', { class: 'flight-actions' }, [button(loading ? 'Loading…' : 'Refresh flight data', () => void load(), loading)]),
      ...(context.state.screen === 'flight-plans' ? planView() : context.state.screen === 'recordings' ? recordingsView() : flightView())];
    // Preserve mounted canvas, evidence and playback controls during receipts.
    // Detaching them exits fullscreen, interrupts dragging and loses focus.
    for (const child of [...content.children]) if (!nodes.includes(child)) child.remove();
    let position = content.firstChild;
    for (const node of nodes) { if (node === position) position = position.nextSibling; else content.insertBefore(node, position); }
    drawFlightEdges(canvas?.world, shownCalls);
  }
  return { element: root, update(next) {
    const changed = next.principalId !== principal || next.sessionApi !== context?.sessionApi;
    context = next;
    if (changed) { reset(); declarations.clear(); principal = next.principalId; client = principal ? createFlightClient({ principalId: principal, sessionApi: next.sessionApi, expired }) : null; route = null; }
    if (!client) { content.replaceChildren(p('Sign in to review flight plans and recordings.')); return; }
    const key = JSON.stringify([next.state.screen,next.state.agent,next.state.flight,next.state.flightTab,next.state.execution]);
    if (route !== key) {
      const resource = JSON.stringify([next.state.screen,next.state.agent,next.state.flight]);
      if (resourceKey !== resource) { reset(); resourceKey = resource; agentDraft = next.state.agent ?? ''; reviewDraft = { finding: 'Needs follow-up', reason: '', task: '' }; } else { clearRenderers(); stop(); }
      route = key; void load();
    }
    else if (flight && next.state.flightTab !== 'evaluation' && next.state.flightTab !== 'plan') draw();
  }, accept(record) {
    // Existing capability completion on the shared feed prompts an association
    // read. No new publisher, membership event or SDA context is required.
    if (flight && record.kind === 'run-end' && ['attach-run-to-recording','complete-flight-recording'].includes(record.api?.subject?.capabilityId) && !refreshQueued) {
      refreshQueued = true; queueMicrotask(() => { refreshQueued = false; void load(); });
    }
  }, destroy() { generation++; reset(); root.remove(); } };
}

function drawFlightEdges(world, calls) {
  if (!world?.isConnected) return;
  world.querySelector('.graph-lines')?.remove();
  const bounds = world.getBoundingClientRect(), scale = bounds.width / world.offsetWidth || 1;
  const cards = new Map([...world.querySelectorAll('[data-capability]')].map(n => [n.dataset.capability,n.getBoundingClientRect()]));
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg'); svg.setAttribute('class','graph-lines'); svg.setAttribute('aria-hidden','true');
  for (const call of calls) {
    const a = cards.get(call.from), b = cards.get(call.to); if (!a || !b || call.from === call.to) continue;
    const x = (a.right-bounds.left)/scale, y = (a.top+a.height/2-bounds.top)/scale, tx = (b.left-bounds.left)/scale, ty = (b.top+b.height/2-bounds.top)/scale;
    const path = document.createElementNS(svg.namespaceURI,'path'); path.setAttribute('d',`M${x},${y} L${tx},${ty} l-7,-4 m7,4 l-7,4`); path.setAttribute('stroke','#60d9f1'); path.setAttribute('fill','none'); path.setAttribute('stroke-width','2'); svg.append(path);
  }
  world.prepend(svg);
}
