import { el } from './dom.js';
import { evidenceModel, componentEvidence, milliseconds, runLink, traceCsv } from './run-evidence.mjs';
import { summaryPlayer } from './objective-run.js';
import { DAY, activityRows, activityCoverage, activityWindow, mergeRuns, executed, ended, utc } from './estate-runs.mjs';

const $ = id => document.getElementById(id);
const p = (text, cls = 'note') => el('p', { text, class: cls });
const runDuration = ms => Number.isFinite(ms) ? (ms / 1000).toFixed(3) + ' s' : milliseconds(ms);
const heading = text => el('h3', { text });
const button = (text, run) => { const b = el('button', { type: 'button', class: 'button secondary small', text }); b.addEventListener('click', run); return b; };
const missing = text => el('div', { class: 'not-captured' }, [el('strong', { text: 'Not captured' }), p(text)]);
const detail = (label, content) => el('details', {}, [el('summary', { text: label }), content]);
const json = value => el('pre', { text: JSON.stringify(value, null, 2) });
function download(name, body, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([body], { type })), a = el('a', { href: url, download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function values(value, depth = 0) {
  if (value == null) return p('No value returned.');
  if (typeof value !== 'object') return p(String(value), 'answer');
  if (depth > 3 || Array.isArray(value)) return json(value);
  return el('dl', { class: 'answer-fields' }, Object.entries(value).flatMap(([key, v]) => [el('dt', { text: key }), el('dd', {}, [values(v, depth + 1)])]));
}

const when = value => { const t = utc(value); return Number.isFinite(t) ? new Date(t).toLocaleString() : 'time not reported'; };
const stateText = row => row.joined ? 'running · joined after it started'
  : row.state === 'ended' ? `ended · exit ${row.exitCode ?? 'not reported'}` : row.state;

export function createRunContext(hooks) {
  let current = null, model = null, key = '', selectedKey = '', runsSerial = 0;
  // Runs across the estate: the live channel since this page subscribed, and
  // the estate's retained activity for one 24-hour window (ending now unless
  // the reader steps back). The capability filter is the reader's, never a
  // condition of either read.
  let windowEnd = null, retained = { state: 'idle', rows: [] };
  async function loadRuns() {
    const serial = ++runsSerial, span = activityWindow(windowEnd ?? Date.now());
    retained = { state: 'reading', rows: [], span }; renderRuns();
    try {
      const response = await fetch('/workspace/estate-execution/activity?' + new URLSearchParams(span));
      const body = await response.json().catch(() => null);
      if (serial !== runsSerial) return;
      const code = body?.error?.code ?? (typeof body?.error === 'string' ? body.error : `HTTP ${response.status}`);
      retained = !response.ok ? { state: 'error', rows: [], span, error: response.status === 401 ? 'Sign in to read retained runs.' : `Retained runs are unavailable (${code}).` }
        : body?.contractId !== 'estate-activity-result.v1' || !['READ', 'PARTIAL'].includes(body.status)
          ? { state: 'error', rows: [], span, error: `Retained runs are unavailable (${body?.status ?? 'unexpected answer'}).` }
          : { state: 'read', rows: activityRows(body), span, coverage: activityCoverage(body, span) };
    } catch {
      if (serial !== runsSerial) return;
      retained = { state: 'error', rows: [], span, error: 'Retained runs could not be read (connection unavailable).' };
    }
    renderRuns();
  }
  function step(to) { windowEnd = to; loadRuns(); }
  function renderRuns() {
    const root = $('runs-list'), note = $('runs-storage');
    if (!root || !note) return;
    const capability = hooks.capability(), all = !capability || $('runs-all').checked;
    $('runs-all').closest('label').hidden = !capability;
    $('runs-later').disabled = windowEnd === null;
    const live = hooks.liveRuns?.() ?? [];
    const rows = mergeRuns(live, retained.rows).filter(row => all || executed(row, capability));
    const { span, coverage } = retained, parts = [];
    parts.push(`Live: ${live.length} run${live.length === 1 ? '' : 's'} since this page opened, from every client.`);
    if (span) parts.push(`Retained: ${when(span.start)} to ${when(span.end)}.`);
    if (retained.state === 'reading') parts.push('Reading retained runs…');
    else if (retained.state === 'error') parts.push(retained.error);
    else if (coverage?.through) parts.push(`The estate's retained activity covers runs through ${when(coverage.through)}${coverage.complete ? '' : ' (partial)'}${coverage.behind ? '; later runs are not listed from it' : ''}.`);
    else if (coverage) parts.push('The estate did not report how far its retained activity reaches.');
    note.textContent = parts.join(' ');
    note.className = retained.state === 'error' || coverage?.behind ? 'cm-note warning' : 'cm-note';
    const items = rows.slice(0, 100).map(row => {
      const action = !ended(row) && !capability && row.held ? 'Show' : ended(row) ? 'Replay' : 'Follow';
      const link = el('a', { class: 'run-row', href: runLink(row, location.href), 'data-run-id': row.runId, 'data-run-source': row.source,
        title: `${action} run ${row.runId}` }, [
        el('strong', { text: row.capabilityId ?? 'Capability not named' }),
        el('time', { text: row.startedAt ? when(row.startedAt) : `seen ${when(row.seenAt)}`, datetime: row.startedAt ?? row.seenAt ?? '' }),
        el('small', { text: `${row.runId} · ${stateText(row)} · ${row.source === 'live' ? 'live channel' : 'retained activity'}${(row.capabilities?.length ?? 0) > 1 ? ` · ${row.capabilities.length} capabilities` : ''}` }),
        el('span', { class: 'run-action', text: action })]);
      link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault(); hooks.open?.(row, { replay: ended(row) });
      });
      return link;
    });
    root.replaceChildren(...items);
    if (!rows.length) root.append(p(retained.state === 'reading' ? 'Reading runs…'
      : all ? 'No run in this window. Live runs appear here as they start.' : 'No run of this capability in this window. Choose All capabilities to list every run.'));
    if (rows.length > 100) root.append(p(`Showing the newest 100 of ${rows.length} runs.`));
    if (coverage?.before) root.append(button(`Show the 24 hours before ${when(coverage.through)}`, () => step(utc(coverage.through))));
  }
  $('runs-all')?.addEventListener('change', renderRuns); $('runs-refresh')?.addEventListener('click', loadRuns);
  $('runs-earlier')?.addEventListener('click', () => step((windowEnd ?? Date.now()) - DAY));
  $('runs-later')?.addEventListener('click', () => { const next = (windowEnd ?? Date.now()) + DAY; step(next >= Date.now() ? null : next); });

  function report() {
    const root = $('run-report'); root.replaceChildren();
    if (!model) { root.append(p(current?.outputError ?? 'Run this capability from its input contract, or open an earlier run below.', current?.outputError ? 'warning' : 'note')); return; }
    const outcome = model.terminal?.kind === 'variant' ? model.terminal.variantId : null;
    root.append(el('div', { class: 'report-summary' }, [el('strong', { class: 'run-outcome', text: outcome ?? model.state }),
      el('strong', { text: (model.timeline?.coverage ? 'Captured interval · ' : current.childRoot ? 'Whole run · ' : '') + runDuration(model.duration), 'data-run-duration': model.duration ?? '' })]),
      p(`${model.runId} · ${model.state} · exit ${model.exitCode ?? 'not reported'}`),
      p(model.endedAt ? `${model.timeline?.window.completed ? 'Completed' : 'Observer ended'} ${model.endedAt}` : `Started ${model.startedAt}`));
    if (model.timeline?.coverage) root.append(p(model.timeline.coverage, 'warning'));
    if (model.partial) root.append(missing('This capture is incomplete. Playback and conclusions are held.'));
    root.append(p(`Evidence persistence: ${current.api?.persistence ?? current.api?.evidencePersistence ?? 'not confirmed'}. Trust: not evaluated.`, 'warning'));
    if (model.held && current.run.ended) root.append(p(`Replay held: ${model.held}`, 'warning'));
    root.append(heading('Asked'), missing('Input is not retained in the run API. The input at the Given level is a draft, not a record of this run.'), heading(current.childRoot ? 'Owning run output' : 'Answered'));
    if (current.output !== undefined) root.append(values(current.output));
    else root.append(missing(current.outputError ?? 'No retained API output is available for this capture.'));
    const summary = current.output && typeof current.output === 'object' ? current.output.summary : null;
    if (typeof summary === 'string' && summary.trim()) root.append(summaryPlayer(summary));
    root.append(heading('Providers called'));
    for (const call of model.providers) root.append(button(`${call.label} · ${milliseconds(call.duration)} · ${call.outcomeVariant ?? call.disposition ?? 'observed'}`, () => hooks.select(call.nodeId)),
      p(`${call.operation} · owning operation. Exchange: ${milliseconds(call.exchangeDuration)}.`));
    if (!model.providers.length) root.append(p('No provider call could be joined to this capture. A declared provider alone does not establish execution.'));
    const replay = button('Replay this run', hooks.replay); replay.disabled = !model.timeline;
    const copy = button('Copy link', async () => {
      try { await navigator.clipboard.writeText(runLink({...model,childRoot:current.childRoot}, location.href)); copy.textContent = 'Link copied'; }
      catch { copy.textContent = 'Copy unavailable'; }
    }); copy.disabled = !current.api?.runId;
    root.append(el('div', { class: 'evidence-actions' }, [replay, copy, button('Download captured evidence', () => {
      download('run-evidence.json', JSON.stringify({ format: 'sfx-run-evidence-export.v1', basis: 'Browser capture; no ledger disposition',
        run: current.api ?? { runId: current.run.id }, childRoot: current.childRoot ?? undefined, output: current.output, sceneDigest: current.deck.snapshotDigest,
        limitations: ['Input not retained', 'Provider bodies not captured', 'No trust disposition evaluated', ...(model.held ? [model.held] : [])],
        records: [current.run.startRecord, ...current.run.events.map(e => e.record)] }, null, 2));
    })]));
    root.append(p('Run links require access to the original run. History and traces remain subject to server retention.'));
  }
  function timing() {
    const root = $('invocation-timeline'); root.replaceChildren();
    $('run-steps').replaceChildren();
    if (!model?.timing || !Number.isFinite(model.duration) || model.duration <= 0) { root.hidden = true; return; }
    root.hidden = false;
    root.append(heading(`${model.timeline?.window.scope === 'whole-run' ? 'Admission to completion' : 'Captured interval'} · ${runDuration(model.duration)}`));
    const bar = el('div', { class: 'invocation-track', 'aria-label': 'Captured invocation intervals' });
    const spans = [...model.timing.phases.map(s => ({ ...s, kind: 'phase' })), ...model.operations.map(s => ({ ...s, kind: model.providers.some(p => p.operationId === s.nodeId) ? 'provider' : 'operation' })), ...model.timing.gaps.map(s => ({ ...s, kind: 'gap', label: 'No timed record' }))];
    for (const span of spans) {
      const node = el('button', { type: 'button', class: `timing-span ${span.kind}`, title: `${span.label} · ${milliseconds(span.to - span.from)}`, 'aria-label': `${span.label} · ${milliseconds(span.to - span.from)}` });
      node.style.left = `${Math.max(0, span.from) / model.duration * 100}%`; node.style.width = `${Math.max(0, Math.min(model.duration, span.to) - Math.max(0, span.from)) / model.duration * 100}%`;
      node.addEventListener('click', () => { if (span.nodeId) hooks.select(span.nodeId); if (model.timeline) hooks.seek(Math.max(0, Math.min(model.timeline.duration, span.from))); }); bar.append(node);
    }
    bar.append(el('span', { id: 'invocation-playhead', class: 'invocation-playhead' })); root.append(bar);
    root.append(p('Captured operation and provider intervals. Hatched spans have no timed record. Replay includes the available startup and finalization intervals. The circuit follows recorded operations, including nested executions. Seek with the slider beside Replay.'));
    $('run-steps').replaceChildren(heading('Execution steps'), ...model.operations.map(i => {
      const b = button(`${i.label} · ${milliseconds(i.to - i.from)}`, () => { hooks.seek(i.from); hooks.select(i.nodeId); });
      b.dataset.stepNode = i.nodeId; b.dataset.stepFrom = i.from; b.dataset.stepTo = i.to; return b;
    }));
  }
  function evidence(nodeId) {
    const root = $('component-evidence'); root.replaceChildren();
    const data = componentEvidence(current?.deck, current?.run, model, nodeId);
    if (!data) { root.append(p('Select a circuit component to inspect its captured evidence.')); return; }
    root.append(el('h2', { text: data.node.label }), p(data.node.id), p(data.basis, 'warning'));
    if (data.ambiguous) root.append(missing('Overlapping operations contain some of these receipts. Their owner is not verified.'));
    root.append(heading(data.node.kind === 'provider' ? 'Request and response' : 'In and out'), missing('Values and provider bodies are not captured in this evidence lane.'),
      heading('Time'), ...data.intervals.map(i => p(`${i.label}: ${milliseconds(i.to - i.from)} · ${i.fact.outcomeVariant ?? i.fact.disposition ?? 'observed'}`)), heading('Called'));
    for (const call of data.calls) root.append(button(`${call.label} · ${milliseconds(call.exchangeDuration)} exchange`, () => hooks.select(call.nodeId)));
    if (!data.calls.length) root.append(p('No provider call matched this selection.'));
    root.append(heading('Trace'), p(`${data.receipts.length} receipts in the selected operation intervals. ${data.own.length} receipts directly address this component.`));
    const table = el('table', {}, [el('thead', {}, [el('tr', {}, ['Receipt', 'Cell / edge', 'Duration', 'Outcome', 'Owners'].map(t => el('th', { text: t })))]),
      el('tbody', {}, data.receipts.map(r => el('tr', { 'data-receipt-id': r.record.observationKey }, [r.record.observationKey, r.record.payload.semanticAddress ?? r.record.payload.cellId ?? r.record.payload.edgeId,
        milliseconds(r.to - r.from), r.record.payload.outcomeVariant ?? r.record.payload.disposition, r.candidates.length].map(v => el('td', { text: v ?? 'Not captured' })))))]);
    root.append(detail('Open trace', el('div', { class: 'trace-table' }, [table])), button('Download trace CSV', () => download('trace.csv', traceCsv(data.receipts), 'text/csv;charset=utf-8')),
      detail('Own testimony', json(data.own)));
  }
  return {
    // Retained runs are read when the Runs level or the estate home opens, or on
    // request, never on a timer. Live rows follow the channel as runs start and end.
    runs: loadRuns,
    refreshLive: renderRuns,
    model: () => model,
    update(snapshot) {
      current = snapshot;
      const next = `${snapshot.childRoot ?? ''}:${snapshot.deck?.snapshotDigest}:${snapshot.deck?.scenarioId}:${snapshot.run?.id}:${snapshot.run?.events.length}:${snapshot.run?.ambiguous}:${snapshot.api?.state}:${snapshot.api?.admittedAt}:${snapshot.api?.completedAt}:${snapshot.api?.persistence ?? snapshot.api?.evidencePersistence}:${snapshot.output !== undefined}:${snapshot.outputError ?? ''}`;
      if (next !== key) {
        key = next; model = evidenceModel(snapshot.deck, snapshot.run, snapshot.api); report(); timing(); selectedKey = '';
      }
      if (selectedKey !== `${key}:${snapshot.selected}`) { selectedKey = `${key}:${snapshot.selected}`; evidence(snapshot.selected); }
      const position = snapshot.playback ? snapshot.playback.clock.position : null;
      if ($('invocation-playhead')) { $('invocation-playhead').hidden = position === null; $('invocation-playhead').style.left = `${position / model.duration * 100}%`; }
      for (const b of document.querySelectorAll('[data-step-node]')) b.setAttribute('aria-current', String(position !== null && position >= Number(b.dataset.stepFrom) && position < Number(b.dataset.stepTo)));
    }
  };
}
