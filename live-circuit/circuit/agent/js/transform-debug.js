// @ts-check
// The cursor belongs to the observer. It never controls or repeats a remote effect.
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
  if (event.kind === 'run.exited') { t.ended = true; t.wait = ''; return; }
  if (!root) return;
  let operation, type, status, reason;
  if (event.kind === 'nested-capability-invocation.v1' && p.kind === 'admission') {
    const parent = t.roots.get(p.parentRootExecutionId);
    t.roots.set(root, { name: p.capabilityId, namespace: p.namespaceId, scenario: p.scenarioId,
      parent: p.parentRootExecutionId, stack: [...(parent?.stack ?? [live.provider]), p.capabilityId] });
    type = 'Call';
    operation = p.invokingCellId?.replace(/^cell:mechanic:/, '');
    status = 'Admitted';
  } else if (event.kind === 'observation' && /^cell:mechanic:[^:]+$/.test(p.cellId)) {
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
  if (!t.roots.has(root)) t.roots.set(root, { name: live.provider, namespace: 'sidefx:capabilities', parent: null, stack: [live.provider] });
  t.rows.push({ ...t.roots.get(root), root, type, operation, status, reason, cursor: event.cursor, duration: p.durationMilliseconds });
  if (t.follow || t.index < 0) t.index = t.rows.length - 1;
  else if (t.wait) stepTrace(t, t.wait);
}

/** @param {any} D @param {(x:any)=>string} esc */
export function providerPanel(D, esc) {
  const b = D.bindingEditor;
  if (b) {
    const pin = b.review?.binding;
    const choices = b.choices?.map((/** @type {any} */ c) => `<option value="${esc(c.pin.capabilityId)}">${esc(c.name)}</option>`).join('') ?? '';
    return `<section class="sr-bind" aria-label="Transform provider">
      <button type="button" data-t="provider:close" class="tb">Close</button>
      <h2>Bind Transform</h2><p>${esc(D.project.name)} · ${esc((D.imported ?? D).project.from.commit.slice(0,12))}</p>
      <label>Estate capability <input data-provider-name list="transform-providers" autocomplete="off" value="${esc(b.name)}" ${pin || b.busy ? 'disabled' : ''}></label>
      <datalist id="transform-providers">${choices}</datalist>
      ${!b.busy && b.choices ? `<button type="button" class="tb" data-t="provider:${pin ? 'change' : 'review'}">${pin ? 'Change' : 'Review'}</button>` : ''}
      ${b.error ? `<p role="alert">${esc(b.error)}</p>` : ''}
      ${b.busy ? `<p role="status">${esc(b.busy)}</p>` : ''}
      ${pin ? `<dl><dt>Source revision</dt><dd>${esc((D.imported ?? D).project.revisions[0].id)}</dd>
        <dt>Declaration</dt><dd>sha256:${esc(pin.definitionDigest)}</dd><dt>Input</dt><dd>${esc(pin.inputContract)}</dd>
        <dt>Result</dt><dd>${esc(pin.resultContract)}</dd><dt>Evidence</dt><dd>${esc(b.review.summary)}</dd></dl>
        <p>Bind saves this choice for the current revision. Transform starts a separate estate run.</p>
        ${b.busy ? '' : '<button type="button" data-t="provider:bind" class="tb sr-go">Bind</button>'}` : ''}
    </section>`;
  }
  const live = D.verbRun, t = live?.trace;
  if (!t?.visible) return '';
  const selected = t.rows[t.index], btn = (/** @type {string} */ id, /** @type {string} */ label) =>
    `<button type="button" class="tb" data-t="trace:${id}">${label}</button>`;
  const status = t.wait ? 'Waiting for ' + t.wait : live.pending ? t.follow ? 'Live' : 'Held · estate continues' : 'Recorded';
  return `<section class="sr-trace" aria-label="Provider trace">
    <header><strong>${esc(status)} · ${t.index + 1} / ${t.rows.length}</strong>
      ${btn('start','First') + btn('into','Step into') + btn('over','Step over') + btn('out','Step out')}
      ${live.failed ? btn(String(live.failed.index),'First failure') : ''}
      ${live.pending ? t.follow ? btn('hold','Hold') : btn('live','Follow live') : btn('live','Last')}
      ${!live.pending && selected?.type === 'Step' ? btn('repair','Repair provider') : ''}
      ${btn('hide','Close trace')}</header>
    <div class="sr-call">${t.notice ? `<p role="status">${esc(t.notice)}</p>` : ''}${selected ? `<strong>${esc(selected.stack.join(' → '))}</strong>
      <div>${esc([selected.type,selected.operation,selected.status,selected.reason,Number.isFinite(selected.duration) ? selected.duration.toFixed(1) + ' ms' : ''].filter(Boolean).join(' · '))}</div>` : 'Waiting for operation evidence'}
      ${live.error ? `<p role="alert">${esc([live.error,live.failed?.operation,live.failed?.reason].filter(Boolean).join(' · '))}</p>` : ''}</div>
    <div class="sr-trace-body"><div class="sr-steps">${t.rows.map((/** @type {any} */ r, /** @type {number} */ i) =>
      `<button type="button" data-t="trace:${i}" aria-current="${i === t.index}"><small>${i+1} · ${r.type} · ${esc(r.name)}</small><br>${esc(r.operation || r.status)}${r.reason ? `<br><strong>${esc(r.reason)}</strong>` : ''}</button>`).join('')}</div>
      ${live.svg ? `<div class="ca-circuit wb-surface sr-live-provider" aria-label="Estate circuit">${String(live.svg).replace(/ data-cmd="[^"]*"/g, '')}</div>` : ''}
    </div></section>`;
}
