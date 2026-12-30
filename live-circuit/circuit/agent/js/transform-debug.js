// @ts-check
// The cursor belongs to the observer. It never controls or repeats a remote effect.
import { retainedRows } from '../../estate-runs.mjs';
import { validRun, matches } from '../../sej/js/fixture-drafts.js';
import { runEvents } from '../../sej/js/estate-fixtures.js';
import { followInvocation, inspectionPanel } from './request-debug.js';

/** @param {any} scope @param {(path:string)=>Promise<any>} read */
export async function providerHistory(scope, read) {
  const query = new URLSearchParams({ capabilityId:scope.capabilityId, limit:'30' });
  const rows = retainedRows(await read('/workspace/retained-runs?' + query));
  if (!rows) throw Error('Run history unavailable');
  return rows.filter(r => validRun(r.runId) && r.capabilityId === scope.capabilityId && r.namespaceId === scope.namespaceId);
}

/** A failure can be useful even when it could never qualify as a passing fixture.
 * @param {any} scope @param {string} id @param {(path:string)=>Promise<any>} read */
export async function recordedRun(scope, id, read, request = false) {
  if (!validRun(id)) throw Error('Check the run identifier');
  const row = await read('/workspace/retained-runs/' + id);
  const run = row?.run, cap = run?.capability;
  if (row?.status !== 'READ' || row.runId !== id || run?.runId !== id || row.capabilityId !== scope.capabilityId ||
      row.namespaceId !== scope.namespaceId || cap?.subject !== scope.capabilityId || cap.namespace !== scope.namespaceId ||
      (row.output?.runId != null && row.output.runId !== id)) throw Error('This run does not belong to the selected provider');
  if (row.captureStatus !== 'complete' || row.traceComplete !== true || run.partial !== false)
    throw Error('The recorded trace is incomplete');
  const events = await runEvents(id, read);
  const start = events[0], end = events.at(-1), admitted = start?.payload?.capability;
  if (start?.kind !== 'run.admitted' || admitted?.subject !== cap.subject || admitted.namespace !== cap.namespace ||
      !/^sha256:[0-9a-f]{64}$/.test(cap.inputDigest) || admitted.inputDigest !== cap.inputDigest ||
      end?.kind !== 'run.exited' || end.payload?.state !== run.state || row.latestCursor !== events.length)
    throw Error('The admission or trace does not match this run');
  const outcome = [row.output?.payload?.status, row.output?.status, row.output?.code].find(x =>
    typeof x === 'string' && /^[A-Z][A-Z0-9_]{1,95}$/.test(x));
  const phase = [run.state, outcome].filter(Boolean).join(' · ');
  const live = /** @type {any} */ ({ id, provider:cap.subject, namespace:cap.namespace, phase, recorded:true, trace:traceOf(),
    ...(request ? { request:true, evidence:events } : {}) });
  for (const event of events) observeProvider(live,event);
  if (!live.trace.rows.length) throw Error('No provider operations were recorded for this run');
  stepTrace(live.trace, live.failed ? String(live.failed.index) : 'start');
  // @capability:view-project-file.v1 @scenario:rerun-repair @scenario:debug-prior-run
  // The estate may keep only the input's digest. Its value stands where the first operation read it, and only the admitted digest admits it.
  const first = events.find((/** @type {any} */ e) => e.payload?.inputShape && e.payload.cellId?.startsWith('cell:mechanic:'));
  const input = [cap.probeInput, first?.payload.inputShape.payload].find(x => matches(x, cap.inputDigest)) ?? null;
  return { live, events, input, output:row.output, admission:cap.inputDigest };
}

/** The digests one call of an operation recorded as its input. A finished rule's own testimony carries its answer, so what the rule was given is
 * read from the first part inside it to run: a later part can hold a value the rule had made. @param {any[]} events @param {any} row */
const inputsOf = (events, row) => [events[row.cursor - 1], events.slice(0,row.cursor).find(e => e.payload?.rootExecutionId === row.root &&
  e.payload?.cellId?.startsWith('cell:mechanic:' + row.operation + ':'))].map(e => e?.payload?.inputShape?.payloadRef?.digest);

// @capability:view-project-file.v1 @scenario:debug-prior-run
/** Rehydrate what an operation was given, from the project's digest-checked documents and a recorded request ID.
 * Only the admission digest AND the selected operation's input can confirm an exact reproduction. A provider takes the request alone, or the
 * evidence plan beside it: the recorded digest says which.
 * @param {any[]} events @param {any} row @param {any} binding @param {any} payload */
export function recordedProposal(events, row, binding, payload) {
  const { project } = JSON.parse(payload.reading).request, digest = events[0].payload.capability.inputDigest;
  // The ID may be recorded after this call. It is only a hint: the admission digest decides.
  const ids = binding.candidate ? new Set(events.map(e => e.payload?.outcomeShape?.payload)
    .filter(x => typeof x === 'string' && x !== project && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(x))) : new Set();
  const withId = (/** @type {string} */ id) => {
    const reading = JSON.parse(payload.reading), evidence = JSON.parse(payload.evidence);
    reading.request.requestId = evidence.request.requestId = id;
    return { ...payload, reading:JSON.stringify(reading), evidence:JSON.stringify(evidence) };
  };
  if (ids.size > 32) return null;
  const sent = [payload, ...[...ids].map(withId)].find(p => matches({ contractId:binding.inputContract, payload:p },digest));
  if (!sent) return null;
  const { request } = JSON.parse(sent.reading), inputs = inputsOf(events,row);
  return [{ request }, { request, evidence:sent.evidence }].find(given => inputs.some(d => matches(given,d))) ?? null;
}

/** @returns {any} */
export const traceOf = () => ({ visible: true, rows: [], roots: new Map(), follow: true, index: -1, after: 0 });

/** @param {any} trace @param {string} action */
export function stepTrace(trace, action) {
  const { rows, index } = trace;
  trace.notice = '';
  trace.wait = '';
  if (action === 'hide' || action === 'show') { trace.visible = action === 'show'; return; }
  trace.follow = action === 'live';
  if (trace.follow) trace.index = rows.length - 1;
  else if (action === 'start') trace.index = rows.length ? 0 : -1;
  else if (/^\d+$/.test(action) && rows[Number(action)]) trace.index = Number(action);
  else if (['into','over','out'].includes(action)) {
    const row = rows[index];
    const next = rows.findIndex((/** @type {any} */ r, /** @type {number} */ i) =>
      i > index && (!row || (action === 'into' ? r.type === 'Call' && r.parent === row.root
        : action === 'over' ? r.root === row.root : r.root === row.parent)));
    if (next >= 0) trace.index = next;
    else if (!trace.ended) trace.wait = action;
    else trace.notice = action === 'into' ? 'No further child call here' : action === 'out' ? 'No later caller event' : 'No later step in this call';
  }
}

/** Keep only the public call identities and outcomes. Arguments and expression spans stay out of the list.
 * @param {any} live @param {any} event */
export function observeProvider(live, event) {
  const t = live.trace, p = event.payload, root = p?.rootExecutionId;
  if (!Number.isSafeInteger(event.cursor) || event.cursor <= t.after) return;
  t.after = event.cursor;
  // Include mechanic observations even when the overview only lists calls and returns.
  if (event.kind !== 'nested-capability-invocation.v1') followInvocation(live,event);
  if (event.kind === 'run.exited') { t.ended = true; t.wait = ''; return; }
  if (!root) return;
  let operation, type, status, reason;
  if (event.kind === 'nested-capability-invocation.v1' && p.kind === 'admission') {
    const parent = t.roots.get(p.parentRootExecutionId);
    t.roots.set(root, { name: p.capabilityId, namespace: p.namespaceId, scenario: p.scenarioId,
      parent: p.parentRootExecutionId, stack: [...(parent?.stack ?? [live.provider]), p.capabilityId] });
    type = 'Call';
    followInvocation(live,event);
    operation = p.invokingCellId?.replace(/^cell:mechanic:/, '');
    status = 'Admitted';
  } else if (live.request && p.testimonyType === 'cell-execution-testimony.v1' && p.cellAltitude === 'scenario') {
    type = 'Scenario';
    operation = p.semanticAddress?.split('/scenario/')[1] || p.cellId?.replace(/^cell:scenario:/, '');
    status = p.outcomeVariant || p.disposition;
  } else if (!live.request && event.kind === 'observation' && /^cell:mechanic:[^:]+$/.test(p.cellId)) {
    type = 'Step';
    operation = p.cellId.slice('cell:mechanic:'.length);
    status = p.disposition;
    live.operation = operation;
    if (status === 'failed') {
      const payload = p.outcomeShape?.payload;
      reason = [payload?.message, payload?.code].find(s => typeof s === 'string' && /^[A-Z][A-Z0-9_]{2,95}$/.test(s)) ?? 'Operation failed';
      live.failed ??= { operation, reason, index: t.rows.length };
    }
  } else if (event.kind === 'execution-outcome-returned.v1') {
    type = 'Return';
    operation = p.outcomeVariant;
    status = p.disposition;
  } else return;
  if (!t.roots.has(root)) t.roots.set(root, { name: live.provider, namespace: live.namespace ?? 'sidefx:capabilities', parent: null, stack: [live.provider] });
  t.rows.push({ ...t.roots.get(root), root, type, operation, status, reason, cursor: event.cursor, duration: p.durationMilliseconds });
  if (t.follow || t.index < 0) t.index = t.rows.length - 1;
  else if (t.wait) stepTrace(t, t.wait);
}

/** An answer as far as a person reads it here; the run keeps all of it. @param {any} answer */
export function answerText(answer) {
  const text = JSON.stringify(answer, null, 2) ?? 'null';
  return text.length > 20000 ? text.slice(0, 20000) + '\n… ' + (text.length - 20000) + ' more characters are in the run.' : text;
}

/** @param {any} D @param {(x:any)=>string} esc */
export function providerPanel(D, esc) {
  const b = D.bindingEditor;
  if (b?.history) {
    const options = b.scopes.map((/** @type {any} */ pin, /** @type {number} */ i) =>
      `<button class="tb" type="button" data-t="history:scope:${i}" aria-pressed="${i===b.index}">${esc(pin.capabilityId)}</button>`).join('');
    return `<section class="sr-bind" aria-label="Run history">
      <button class="tb" type="button" data-t="history:close">Close</button>
      <h2>Run history</h2><p>Recorded calls across projects · Open a run to inspect it without running it again.</p>
      <div class="sr-scope">${options}</div>
      <label>Run ID <input data-run-id autocomplete="off" value="${esc(b.id || '')}"></label>
      <button type="button" class="tb" data-t="history:open">Open evidence</button>
      ${b.error ? `<p role="alert">${esc(b.error)}</p>` : ''}
      ${b.busy ? `<p role="status">${esc(b.busy)}</p>` : b.runs?.length === 0 ? '<p>No retained runs for this capability.</p>' :
        (b.runs ?? []).map((/** @type {any} */ r) => `<button type="button" class="sr-record" data-t="history:run:${esc(r.runId)}">
          <strong>${esc(r.runId)}</strong><span>${esc(r.startedAt ? new Date(r.startedAt).toLocaleString() : '')}</span>
          <span>${esc(r.state)} · ${esc(r.captureStatus)}</span></button>`).join('')}
    </section>`;
  }
  if (b) {
    const pin = b.review?.binding, build = b.verb === 'build';
    const commit = (D.imported ?? D).project.from?.commit;
    const choices = b.choices?.map((/** @type {any} */ c) => `<option value="${esc(c.pin.capabilityId)}">${esc(c.name)}</option>`).join('') ?? '';
    return `<section class="sr-bind" aria-label="${build ? 'Build assembler' : 'Transform provider'}">
      <button type="button" data-t="provider:close" class="tb">Close</button>
      <h2>${build ? 'Bind assembler' : 'Bind Transform'}</h2><p>${esc(D.project.name)}${commit ? ' · ' + esc(commit.slice(0,12)) : ''}</p>
      <label>Estate capability <input data-provider-name list="transform-providers" autocomplete="off" value="${esc(b.name)}" ${pin || b.busy ? 'disabled' : ''}></label>
      <datalist id="transform-providers">${choices}</datalist>
      ${!b.busy && b.choices ? `<button type="button" class="tb" data-t="provider:${pin ? 'change' : 'review'}">${pin ? 'Change' : 'Review'}</button>` : ''}
      ${b.error ? `<p role="alert">${esc(b.error)}</p>` : ''}
      ${b.busy ? `<p role="status">${esc(b.busy)}</p>` : ''}
      ${pin ? `<dl><dt>Source revision</dt><dd>${esc((D.imported ?? D).project.revisions[0].id)}</dd>
        <dt>Declaration</dt><dd>sha256:${esc(pin.definitionDigest)}</dd><dt>Input</dt><dd>${esc(pin.inputContract)}</dd>
        <dt>Result</dt><dd>${esc(pin.resultContract)}</dd><dt>Evidence</dt><dd>${esc(b.review.summary)}</dd></dl>
        <p>Bind saves this choice for the current revision. ${build ? 'Assemble' : 'Transform'} starts a separate estate run.</p>
        ${b.busy ? '' : '<button type="button" data-t="provider:bind" class="tb sr-go">Bind</button>'}` : ''}
    </section>`;
  }
  return tracePanel(D.verbRun, esc, 'trace', D.checkpoint);
}

/** One trace and one set of stepping controls per admission, including multiple calls in a page.
 * @param {any} live @param {(x:any)=>string} esc @param {string} scope @param {any} [checkpoint] @param {any} [project] @param {string} [camera] */
export function tracePanel(live, esc, scope, checkpoint,project,camera) {
  const t = live?.trace;
  if (!t?.visible) return '';
  if (live.request && t.inspect) return inspectionPanel(project,live,scope,esc,undefined,camera);
  const selected = t.rows[t.index], btn = (/** @type {string} */ id, /** @type {string} */ label) =>
    `<button type="button" class="tb" data-t="${scope}:${id}">${label}</button>`;
  const status = t.wait ? 'Waiting for ' + t.wait : live.fixture ? 'Fixture replay' : live.recorded ? 'Recorded' : live.pending ? t.follow ? 'Live' : 'Held · estate continues' : 'Ended';
  const message = live.drawingError || (live.pending ? 'Waiting for circuit evidence' : 'No circuit evidence available');
  return `<section class="sr-trace" aria-label="Provider trace">
    <header><strong>${esc(status)} · ${t.index + 1} / ${t.rows.length}</strong>
      ${live.request && selected ? btn('inspect-open','Inspect SEJ') : ''}
      ${btn('start','First') + btn('into','Step into') + btn('over','Step over') + btn('out','Step out')}
      ${live.failed ? btn(String(live.failed.index),'First failure') : ''}
      ${live.pending ? t.follow ? btn('hold','Hold') : btn('live',live.fixture ? 'Follow replay' : 'Follow live') : btn('live','Last')}
      ${!live.pending && selected?.type === 'Step' ? btn('repair','Repair provider') : ''}
      ${live.recorded && !live.pending && live.verb === 'transform' && (!checkpoint?.run || checkpoint.run === live.id)
        ? '<button type="button" class="tb" data-t="checkpoint:recover">Recover checkpoint</button>' : ''}
      ${live.request ? esc(t.rows.filter((/** @type {any} */ r) => r.type === 'Scenario').length + ' scenario visits') : ''}
      ${btn('hide','Close trace')}</header>
    <div class="sr-trace-summary" role="status"><div>Run ${esc(live.id)} · ${esc(live.outcome || live.error || live.phase)}</div>
      ${live.progress ? live.progress.split('\n').map((/** @type {string} */ l) => `<div>${esc(l)}</div>`).join('') : ''}
      ${t.notice ? `<p role="status">${esc(t.notice)}</p>` : ''}${selected ? `<strong>${esc(selected.stack.join(' → '))}</strong>
      <div>${esc([selected.type,selected.operation,selected.status,selected.reason,Number.isFinite(selected.duration) ? selected.duration.toFixed(1) + ' ms' : ''].filter(Boolean).join(' · '))}</div>` : 'Waiting for operation evidence'}
      ${live.error ? `<p role="alert">${esc([live.error,live.failed?.operation,live.failed?.reason].filter(Boolean).join(' · '))}</p>` : ''}</div>
    <div class="sr-trace-body"><div class="sr-steps">${t.rows.map((/** @type {any} */ r, /** @type {number} */ i) =>
      `<button type="button" data-t="${scope}:${i}" aria-current="${i === t.index}"><small>${i+1} · ${r.type} · ${esc(r.name)}</small><br>${esc(r.operation || r.status)}${r.type === 'Scenario' ? ' · ' + esc(r.status) : ''}${r.reason ? `<br><strong>${esc(r.reason)}</strong>` : ''}</button>`).join('')}</div>
      <div class="ca-circuit wb-surface sr-live-provider" role="group" aria-label="Estate circuit">
        ${live.svg ? String(live.svg).replace(/ data-cmd="[^"]*"/g, '') : `<p role="status">${esc(message)}</p>`}
      </div>
    </div>
    ${Object.hasOwn(live, 'answer') ? `<details open class="sr-trace-answer"><summary>Its answer</summary><pre>${esc(answerText(live.answer))}</pre></details>` : ''}</section>`;
}
