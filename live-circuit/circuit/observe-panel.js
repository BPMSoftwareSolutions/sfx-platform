import { keptRead } from './workspace-reads.js';
import { ended } from './estate-runs.mjs';
import { workspaceUrl } from './workspace-url.mjs';
// Same-origin API transport and input-contract guidance. The kernel owns execution.
export function payloadTemplate(schema, root = schema, depth = 0) {
  if (!schema || depth > 20) return null;
  if (schema.$ref?.startsWith('#/')) {
    const target = schema.$ref.slice(2).split('/').reduce((value, key) => value?.[key.replace(/~1/g, '/').replace(/~0/g, '~')], root);
    return payloadTemplate(target, root, depth + 1);
  }
  for (const key of ['const', 'default']) if (Object.hasOwn(schema, key)) return schema[key];
  if (schema.type === 'object' || schema.properties) return Object.fromEntries((schema.required ?? [])
    .map(key => [key, payloadTemplate(schema.properties?.[key], root, depth + 1)]));
  if (schema.type === 'array') return [];
  if (schema.type === 'string') return '';
  if (schema.type === 'boolean') return false;
  if (['number', 'integer'].includes(schema.type)) return schema.minimum ?? 0;
  return null;
}

// Input fields for the declared contract: one control per leaf of the schema, so
// one value can be set without editing JSON. The JSON input remains the value
// that is submitted; the fields read and write it.
const resolveRef = (ref, root) => ref.slice(2).split('/').reduce((value, key) => value?.[key.replace(/~1/g, '/').replace(/~0/g, '~')], root);
export function inputFields(schema, root = schema, path = [], required = true, depth = 0) {
  if (!schema || depth > 12) return [];
  if (schema.$ref?.startsWith('#/')) return inputFields(resolveRef(schema.$ref, root), root, path, required, depth + 1);
  if (schema.properties && !Object.hasOwn(schema, 'const'))
    return Object.entries(schema.properties).flatMap(([key, child]) => inputFields(child, root, [...path, key], (schema.required ?? []).includes(key), depth + 1));
  return [{ path, schema, required }];
}
export function fieldKind(s) {
  if (Object.hasOwn(s, 'const')) return 'const';
  if (Array.isArray(s.enum)) return 'enum';
  if (s.type === 'boolean') return 'boolean';
  if (s.type === 'integer' || s.type === 'number') return 'number';
  if (s.type === 'string') return (s.maxLength ?? Infinity) > 120 ? 'text-long' : 'text';
  if (s.type === 'array' && (!s.items || s.items.type === 'string')) return 'lines';
  return 'json';
}
const valueAt = (object, path) => path.reduce((value, key) => value == null ? undefined : value[key], object);
function setAt(object, path, value) {
  let target = object;
  for (const key of path.slice(0, -1)) { if (target[key] == null || typeof target[key] !== 'object') target[key] = {}; target = target[key]; }
  if (value === undefined) delete target[path.at(-1)]; else target[path.at(-1)] = value;
}
function fieldValue(field, control) {
  const kind = fieldKind(field.schema), text = control.value;
  if (kind === 'boolean') return control.checked;
  if (kind === 'number') return text === '' ? undefined : Number(text);
  if (kind === 'enum') return text === '' ? undefined : field.schema.enum.find(option => JSON.stringify(option) === text);
  if (kind === 'lines') { const items = text.split('\n').map(line => line.trim()).filter(Boolean); return items.length || field.required ? items : undefined; }
  if (kind === 'json') return text.trim() === '' ? undefined : JSON.parse(text);
  return text === '' && !field.required ? undefined : text;
}
function showValue(field, control, value) {
  const kind = fieldKind(field.schema);
  if (kind === 'const') control.textContent = JSON.stringify(field.schema.const);
  else if (kind === 'boolean') control.checked = value === true;
  else if (kind === 'enum') control.value = value === undefined ? '' : JSON.stringify(value);
  else if (kind === 'lines') control.value = Array.isArray(value) ? value.join('\n') : '';
  else if (kind === 'json') control.value = value === undefined ? '' : JSON.stringify(value, null, 2);
  else control.value = value ?? '';
}
function fieldControl(field, write) {
  const s = field.schema, kind = fieldKind(s), name = field.path.join('.');
  const make = (tag, attributes) => Object.assign(document.createElement(tag), attributes);
  let control;
  if (kind === 'const') control = make('code', {});
  else if (kind === 'enum') {
    control = make('select', {});
    control.append(new Option(field.required ? 'Choose…' : '(not set)', ''));
    for (const option of s.enum) control.append(new Option(typeof option === 'string' ? option : JSON.stringify(option), JSON.stringify(option)));
  } else if (kind === 'boolean') control = make('input', { type: 'checkbox' });
  else if (kind === 'number') control = make('input', { type: 'number', step: s.type === 'integer' ? '1' : 'any' });
  else if (kind === 'text') control = make('input', { type: 'text', autocomplete: 'off', spellcheck: false });
  else control = make('textarea', { rows: 3, spellcheck: false, placeholder: kind === 'lines' ? 'One item per line' : kind === 'json' ? 'JSON value' : '' });
  for (const [attribute, key] of [['min', 'minimum'], ['max', 'maximum'], ['maxLength', 'maxLength']]) if (s[key] != null && kind !== 'const') control[attribute] = s[key];
  control.dataset.path = name; control.id = `field-${name.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
  const hint = [s.description ?? s.title, s.pattern && `pattern ${s.pattern}`, s.format && `format ${s.format}`,
    s.minLength && `at least ${s.minLength} character${s.minLength === 1 ? '' : 's'}`].filter(Boolean).join(' · ');
  const label = make('label', { className: 'input-field', htmlFor: control.id });
  const head = make('span', { className: 'field-name', textContent: field.path.at(-1) ?? 'value', title: name });
  if (field.required && kind !== 'const') head.append(make('span', { className: 'required', textContent: ' *', title: 'Required' }));
  if (kind === 'const') head.append(make('span', { className: 'fixed', textContent: ' · fixed' }));
  label.append(head, control);
  if (hint) label.append(make('small', { textContent: hint }));
  if (kind !== 'const') control.addEventListener(kind === 'boolean' || kind === 'enum' ? 'change' : 'input', () => write(field, control));
  return { field, control, label };
}

export async function readEventStream(response, receive, { retry } = {}) {
  if (!response.ok) {
    const error = new Error(`Event stream unavailable (${response.status}).`);
    error.status = response.status; error.runRead = true;
    throw error;
  }
  const reader = response.body.getReader(), decoder = new TextDecoder(); let pending = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      pending += decoder.decode(value, { stream: !done }).replace(/\r\n/g, '\n');
      let end;
      while ((end = pending.indexOf('\n\n')) >= 0) {
        const frame = pending.slice(0, end); pending = pending.slice(end + 2);
        const lines = frame.split('\n'), data = lines.filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n');
        // The stream's reconnection time (the server-sent events `retry` field), for a reader that follows the stream again when it closes.
        const again = lines.find(line => /^retry:\s*\d+\s*$/.test(line));
        if (again && retry) retry(Number(again.slice(6).trim()));
        if (data) {
          const kind = lines.find(line => line.startsWith('event:'))?.slice(6).trim() ?? 'message';
          if (kind === 'session-ended') {
            await reader.cancel();
            throw new Error('The event stream ended during its session check.');
          }
          // A stream that resumes after the last ID it sent (the coding agent's) names each event's ID too.
          const id = lines.find(line => line.startsWith('id:'))?.slice(3).trim() ?? null;
          await receive(kind, JSON.parse(data), id);
        }
      }
      if (done) return;
    }
  } finally { reader.releaseLock(); }
}

export function eventRunId(event) {
  const identity = /^urn:(?:sda|sfx)-api:run-event:([a-zA-Z0-9-]+):(\d+)$/.exec(event.eventId ?? '');
  if (!Number.isSafeInteger(event.cursor) || identity?.[2] !== String(event.cursor) ||
      event.runId && event.runId !== identity?.[1]) return null;
  return identity?.[1] ?? null;
}

export function inlineGraph(event) {
  const graph = event.payload;
  return graph?.observationType === 'execution-graph-captured.v1' && graph.rootExecutionId &&
    Array.isArray(graph.cells) && Array.isArray(graph.edges) ? graph : null;
}

// A graph read's answer, by root. The API host answers with every graph the run captured, each under its own root
// ({ status, runId, graphs: [{ rootExecutionId, projection }] }); an answer that is one graph is that graph. Anything
// else holds none, and a marker it does not answer is a declared gap.
export function graphsRead(body) {
  if (inlineGraph({ payload: body })) return new Map([[body.rootExecutionId, body]]);
  const graphs = Array.isArray(body?.graphs) ? body.graphs : [];
  return new Map(graphs.filter(g => inlineGraph({ payload: g?.projection }) && g.projection.rootExecutionId === g.rootExecutionId)
    .map(g => [g.rootExecutionId, g.projection]));
}
// The graph a marker names, from what a graph read answered: its own root's, or the one graph where it names no root.
const graphFor = (graphs, root) => root ? graphs.get(root) ?? null : graphs.size === 1 ? [...graphs.values()][0] : null;

export function apiRecord(event, graph) {
  if (event.kind === 'run.admitted') return null;
  const kind = event.kind === 'run.started' ? 'run-start' : event.kind === 'run.exited' ? 'run-end' : 'observation';
  return { kind, seq: event.cursor, observationKey: event.eventId, receivedAt: event.at,
    runId: event.runId ?? eventRunId(event), apiEvent: event,
    payload: event.kind === 'graph.captured' ? graph : kind === 'run-start' ? { ...event.payload, at: event.at, processId: event.payload.pid }
      : kind === 'run-end' ? { ...event.payload, at: event.at } : event.payload };
}

export function createObservePanel(hooks) {
  const $ = id => document.getElementById(id), prefix = '/workspace/runs';
  let key = '', serial = 0, schema, template, ready = false, busy = false, authenticationNeeded = false, run = null, feed, controls = [];
  const drafts = new Map();
  let signInRun = null;
  const status = (text, error = false) => { $('observe-status').textContent = text; $('observe-status').className = error ? 'error' : 'muted'; };
  const buttons = () => { $('observe').disabled = !ready || !key || busy || authenticationNeeded; $('payload').disabled = busy; $('payload-template').disabled = busy || template === undefined;
    for (const { control } of controls) control.disabled = busy; };
  function signInLink(id) {
    const target = new URL(location.href);
    if (id) target.searchParams.set('run', id); else target.searchParams.delete('run');
    const link = $('observe-sign-in');
    link.href = '/circuit/login?return=' + encodeURIComponent(target.pathname + target.search);
    link.textContent = id ? 'Sign in to reopen this run' : 'Sign in to Observe';
  }
  $('observe-sign-in').addEventListener('click', () => signInLink(signInRun));
  function requireSignIn(id) {
    authenticationNeeded = true; busy = false; signInRun = id ?? null;
    signInLink(signInRun); $('observe-sign-in').hidden = false;
    $('observe-resume').hidden = true;
    const message = id
      ? `Sign in to read run ${id}. Your session is missing or has ended. Signing in returns to this run without submitting another execution.`
      : 'Sign in before observing. This request was not admitted.';
    hooks.failed?.(message); status(message, true); buttons();
    hooks.authenticationRequired?.();
  }
  // The fields write the JSON input; editing the JSON updates the fields.
  function writeField(field, control) {
    let input;
    try { input = JSON.parse($('payload').value || 'null'); } catch { input = null; }
    if (input === null || typeof input !== 'object') input = structuredClone(template ?? {});
    try { setAt(input, field.path, fieldValue(field, control)); } catch { control.classList.add('invalid'); return; }
    const pattern = field.schema.pattern && control.value !== '' ? new RegExp(field.schema.pattern) : null;
    control.classList.toggle('invalid', Boolean(pattern && !pattern.test(control.value)));
    $('payload').value = JSON.stringify(input, null, 2); drafts.set(key, $('payload').value); $('payload-fields').classList.remove('stale');
  }
  function syncFields() {
    let input;
    try { input = JSON.parse($('payload').value || '{}'); } catch { $('payload-fields').classList.add('stale'); return; }
    $('payload-fields').classList.remove('stale');
    for (const { field, control } of controls) if (control !== document.activeElement) showValue(field, control, valueAt(input, field.path));
  }
  function renderFields() {
    controls = schema ? inputFields(schema).map(field => fieldControl(field, writeField)) : [];
    $('payload-fields').replaceChildren(...controls.map(({ label }) => label));
    syncFields(); buttons();
  }
  async function request(path, options = {}) {
    const response = await fetch(path, options), text = await response.text();
    let body; try { body = JSON.parse(text); } catch { body = text; }
    if (!response.ok) {
      const error = new Error(body?.error?.message ?? body?.error ?? `API request failed (${response.status}).`);
      error.status = response.status; error.runRead = /^\/workspace\/runs\/[a-zA-Z0-9-]+$/.test(path);
      throw error;
    }
    return body;
  }
  async function follow() {
    const selected = run;
    if (!selected) return;
    authenticationNeeded = false; $('observe-sign-in').hidden = true;
    feed?.abort(); feed = new AbortController(); const signal = feed.signal;
    busy = true; buttons(); $('observe-resume').hidden = true;
    status(`Observing API run ${selected.id}`);
    const retained = ended(selected.initial?.run);
    const read = async path => {
      if (retained) {
        const cached = await keptRead(path);
        if (cached && (!path.includes('/events?') || cached.sent >= selected.initial.endedAtRead)) return cached.body;
      }
      return request(path, { signal });
    };
    const outputPath = `${prefix}/${encodeURIComponent(selected.id)}/output`;
    let terminal = false;
    try {
      const receive = async (kind, event) => {
        if (run !== selected || signal.aborted) return;
        if (kind === 'gap') { selected.gap = true; hooks.gap(); return; }
        if (kind === 'end') { if(event.runId !== selected.id) throw new Error('Run completion identity is invalid.'); terminal = true; return; }
        if (eventRunId(event) !== selected.id) throw new Error('Run event identity is invalid.');
        if (event.cursor <= selected.cursor) return;
        if (event.kind === 'run.admitted') {
          selected.admittedAt ??= event.payload?.admittedAt;
          selected.admission = event;
        }
        if (event.truncated || event.payload?.truncated || event.cursor !== selected.cursor + 1) { selected.gap = true; hooks.gap(); }
        const marker = event.kind === 'graph.captured' ? event.payload : null;
        const markerRoot = typeof marker?.rootExecutionId === 'string' && marker.rootExecutionId ? marker.rootExecutionId : null;
        let graph = inlineGraph(event);
        // One graph read answers every graph the run has captured so far; a later marker it did not answer reads again.
        if (marker && !graph) graph = graphFor(selected.graphs ??= new Map(), markerRoot);
        if (marker && !graph) {
          try {
            const answered = graphsRead(await read(`${prefix}/${encodeURIComponent(selected.id)}/graph${markerRoot ? `?rootExecutionId=${encodeURIComponent(markerRoot)}` : ''}`));
            if (signal.aborted || run !== selected) return;
            for (const [root, g] of answered) selected.graphs.set(root, g);
            graph = graphFor(answered, markerRoot) ?? marker;
          } catch (error) {
            // A nested graph the host cannot serve (a retained capture without
            // that projection) is a declared gap, not a run failure: the
            // admission identity and the rest of the run stay observable.
            if (error.status !== 409) throw error;
            graph = marker;
          }
        }
        const record = apiRecord(event, graph);
        if (record) hooks.record(record,selected.admission);
        selected.cursor = event.cursor;
        if (event.kind === 'run.exited') {
          selected.exit = event.payload;
          // The host can publish output before the stream closes for persistence.
          selected.outputRead = read(outputPath).then(value => {
            if (run === selected && !signal.aborted) hooks.output?.(selected.id, value);
            return { value };
          }, () => null);
        }
      };
      if (retained) terminal = true;
      else {
        const response = await fetch(`${prefix}/${encodeURIComponent(selected.id)}/events/stream?after=${selected.cursor}`, { signal });
        await readEventStream(response, receive);
      }
      if (signal.aborted || run !== selected) return;
      if (!terminal) throw new Error('Event connection ended before the run finished.');
      // An ended run may have left the host's live window. Reopen its
      // retained evidence by the same run id and resume at the observed cursor.
      if (!selected.exit) {
        let page;
        do {
          const after = selected.cursor;
          page = await read(`${prefix}/${encodeURIComponent(selected.id)}/events?after=${after}`);
          if (page.runId !== selected.id || !Array.isArray(page.events)) throw new Error('Retained run identity is invalid.');
          for (const event of page.events) await receive(event.kind, event);
          if (page.hasMore && selected.cursor <= after) throw new Error('Retained run cursor did not advance.');
        } while (page.hasMore);
        if (!selected.exit) { selected.gap = true; hooks.gap(); }
      }
      const result = retained ? selected.initial.run : await request(`${prefix}/${encodeURIComponent(selected.id)}`, { signal });
      if (signal.aborted || run !== selected) return;
      if (!result.state) {
        const observed = selected.exit?.state ? `Execution ${selected.exit.state}. ` : '';
        throw new Error(observed + 'The estate has not returned the stored run result.');
      }
      status(`API run ${selected.id} · ${result.state}${result.failure ? ` · ${result.failure.message}` : ''}${selected.gap ? ' · Event gap: circuit evidence held' : ''}`, result.state === 'failed' || selected.gap);
      try {
        const early = await selected.outputRead;
        const output = early ? early.value : await read(outputPath);
        if (signal.aborted || run !== selected) return;
        $('observe-output').textContent = typeof output === 'string' ? output : JSON.stringify(output, null, 2);
        $('observe-result').hidden = false;
        publish(selected, result, output);
        watchPersistence(selected, result, output, undefined, signal);
      } catch (error) { if (signal.aborted || run !== selected) return; if (error.status === 401) throw error; $('observe-output').textContent = error.message; $('observe-result').hidden = false; publish(selected, result, undefined, error.message); watchPersistence(selected, result, undefined, error.message, signal); }
      selected.finished = true;
      // Older state reads contain only observer times. Read the retained
      // envelope once, independently of the output and without delaying it.
      if (!result.completedAt || !(result.admittedAt ?? selected.admittedAt))
        readStoredTiming(selected, signal);
    } catch (error) {
      if (!signal.aborted && run === selected) {
        if (error.status === 401) { requireSignIn(selected.id); return; }
        selected.unavailable = error.status === 404 && error.runRead;
        const message = selected.unavailable
          ? `Run ${selected.id} is no longer available to this session. It may have expired or been lost during a server restart. Resume cannot recover it. Check Runs for a retained capture, or click Observe to start a new execution.`
          : `${error.message} Run ${selected.id}; resume observation before submitting again.`;
        hooks.failed?.(message); status(message, true); $('observe-resume').hidden = selected.unavailable;
      }
    } finally {
      if (run === selected && !signal.aborted) { busy = !selected.finished && !selected.unavailable && !authenticationNeeded; buttons(); }
    }
  }
  function publish(selected, result, output, error) {
    if (run !== selected || result.runId !== selected.id) return;
    selected.report = { result, output, error };
    hooks.completed?.({ ...result, admittedAt: result.admittedAt ?? selected.admittedAt,
      completedAt: result.completedAt ?? selected.completedAt }, output, error);
  }
  async function readStoredTiming(selected, signal) {
    try {
      const stored = await request('/workspace/retained-runs/' + encodeURIComponent(selected.id), { signal });
      if (signal.aborted || run !== selected || stored.status !== 'READ' || stored.runId !== selected.id ||
          (stored.run && stored.run.runId !== selected.id)) return;
      selected.admittedAt = stored.admittedAt ?? selected.admittedAt;
      selected.completedAt = stored.completedAt ?? stored.run?.completedAt;
      const { result, output, error } = selected.report;
      publish(selected, result, output, error);
    } catch (error) {
      // Missing bounds remain explicitly marked in the report.
      if (error.status === 401 && run === selected && !signal.aborted) requireSignIn(selected.id);
    }
  }
  // Execution can finish before its final durable write. Refresh the report's
  // capture status for a bounded period without reconnecting or rerunning it.
  async function watchPersistence(selected, initial, output, error, signal) {
    let result = initial;
    for (let attempt = 0; attempt < 15 && ['capturing', 'unconfirmed'].includes(result.persistence ?? result.evidencePersistence); attempt++) {
      await new Promise(resolve => setTimeout(resolve, 2000));
      if (run !== selected || signal.aborted) return;
      try { result = await request(`${prefix}/${encodeURIComponent(selected.id)}`, { signal }); }
      catch (error) { if (error.status === 401) requireSignIn(selected.id); return; }
      if (run !== selected || signal.aborted) return;
      publish(selected, result, output, error);
    }
  }
  $('observe').addEventListener('click', async () => {
    if (busy || !ready || !key || authenticationNeeded) return;
    let input;
    try { input = JSON.parse($('payload').value); }
    catch (error) { status(`Invalid JSON: ${error.message}`, true); $('payload').focus(); return; }
    const selection = hooks.selection(), admissionKey = crypto.randomUUID(), selectedKey = key, generation = serial;
    busy = true; buttons(); $('observe-result').hidden = true; $('observe-resume').hidden = true;
    status('Opening the live scenario and submitting to the SDA API…');
    try {
      await hooks.prepare();
      if (key !== selectedKey || serial !== generation) return;
      const admitted = await request(prefix, { method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': admissionKey },
        body: JSON.stringify({ object: 'capability', operation: 'observe', subject: selection.capabilityId, namespace: selection.namespaceId, input }) });
      if (!admitted.runId) throw new Error('API admission did not return a run ID.');
      if (key !== selectedKey || serial !== generation) {
        status(`API run ${admitted.runId} was submitted for ${selection.capabilityId}; select that capability to inspect its execution.`, true); return;
      }
      run = { id: admitted.runId, admittedAt: admitted.admittedAt, cursor: 0 }; $('observe-external').hidden = false;
      hooks.admitted(run.id); await follow();
    } catch (error) {
      if (key !== selectedKey || serial !== generation) return;
      if (error.status === 401) { requireSignIn(); return; }
      status(`${error.message} Admission key: ${admissionKey}. An interrupted response may already have admitted a run.`, true);
      busy = false; buttons();
    }
  });
  $('payload-template').addEventListener('click', () => { $('payload').value = JSON.stringify(template, null, 2); drafts.set(key, $('payload').value); syncFields(); });
  $('payload').addEventListener('input', () => { drafts.set(key, $('payload').value); syncFields(); });
  $('observe-resume').addEventListener('click', follow);
  function release() {
    feed?.abort(); run = null; signInRun = null; busy = false; $('observe-resume').hidden = true; $('observe-external').hidden = true;
    if (authenticationNeeded) signInLink();
    hooks.release(); buttons();
  }
  $('observe-external').addEventListener('click', () => { release(); status('Following externally observed runs. A submitted API execution continues on the server.'); });
  request('/workspace/execution').then(config => {
    ready = config.configured;
    hooks.execution?.(config);
    if (!ready) status('Observe unavailable: configure the circuit host’s SDA API connection.', true);
    buttons();
  }).catch(error => status(error.message, true));
  return {
    async open(id, initial = null) {
      if (!/^[a-zA-Z0-9-]+$/.test(id)) throw new Error('Invalid run identity.');
      feed?.abort();
      run = { id, cursor: 0, initial }; $('observe-external').hidden = false;
      hooks.admitted(id, initial?.run); await follow();
    },
    reset() {
      if (key) drafts.set(key, $('payload').value);
      ++serial; key = ''; template = undefined; release();
      $('payload').value = ''; $('payload-contract').textContent = 'Reading the selected capability…';
      $('payload-schema').textContent = ''; $('observe-result').hidden = true; status(''); schema = undefined; renderFields();
    },
    async select(deck, keepRun) {
      const next = JSON.stringify([deck.capabilityId, deck.namespaceId]);
      if (key === next) return;
      if (key) drafts.set(key, $('payload').value);
      const observing = run && run.id === keepRun;
      if (!observing) { release(); $('observe-result').hidden = true; }
      key = next; schema = undefined; template = undefined; const generation = ++serial;
      $('payload').value = drafts.get(key) ?? '';
      $('payload-contract').textContent = 'Reading the capability input contract…'; $('payload-schema').textContent = ''; renderFields();
      try {
        if (!deck.snapshotDigest) throw new Error(deck.inspect
          ? 'This circuit has no input form. Enter the capability’s JSON input directly.'
          : 'The circuit read failed, so its input contract is unavailable. Enter the capability’s JSON input directly.');
        const query = new URLSearchParams({ capabilityId: deck.capabilityId, namespaceId: deck.namespaceId });
        const root = deck.scenarioId === deck.rootScenarioId ? deck : await request(workspaceUrl('/workspace/circuits/{capabilityId}/scenario', query));
        const boundary = root.observationMap?.boundaries?.find(item => item.scenarioId === root.rootScenarioId);
        const link = root.navigation?.links?.find(item => item.sourceId === boundary?.inputNodeId && item.targetKind === 'detail' && root.navigation.items.some(target => target.id === item.targetId && target.kind === 'contract'));
        if (!link) throw new Error('No declared input contract link was returned. Enter the capability’s JSON input directly.');
        query.set('scenarioId', root.scenarioId); query.set('detailId', link.targetId); query.set('expectedSnapshotDigest', root.snapshotDigest);
        const detail = await request(workspaceUrl('/workspace/circuits/{capabilityId}/scenario', query));
        if (generation !== serial) return;
        schema = detail.detail.body; template = payloadTemplate(schema);
        $('payload-contract').textContent = `Input contract · ${boundary.inputContractId} · Fill the required values before observing.`;
        $('payload-schema').textContent = JSON.stringify(schema, null, 2);
        if (!drafts.has(key)) $('payload').value = JSON.stringify(template, null, 2);
        renderFields();
      } catch (error) { if (generation === serial) $('payload-contract').textContent = error.message; }
      if (generation === serial) buttons();
    }
  };
}
