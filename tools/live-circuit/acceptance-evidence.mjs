// Evidence custody shared by live acceptance gates. Never re-invoke a run.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

export function acceptanceEvidence(directory, { secrets = () => [], write: publish } = {}) {
  if (directory) fs.mkdirSync(directory, { recursive: true });
  const redact = value => secrets().filter(Boolean).reduce((text, secret) => text
    .replaceAll(JSON.stringify(secret).slice(1, -1), '[private]').replaceAll(secret, '[private]'), String(value))
    .replace(/Bearer\s+[A-Za-z0-9+/_=-]+/g, 'Bearer [private]');
  const write = (name, value) => {
    const clean = JSON.stringify(value, (_, item) => typeof item === 'string' ? redact(item) : item, 2);
    if (publish) publish(name, JSON.parse(clean));
    else fs.writeFileSync(path.join(directory, name), clean + '\n');
  };
  const checks = [];
  return {
    directory, redact, write,
    async check(boundary, name, work) {
      const record = { boundary, name, result: 'running', startedAt: new Date().toISOString() };
      checks.push(record); write('boundaries.json', checks);
      try { const value = await work(); record.result = 'passed'; return value; }
      catch (error) {
        record.result = 'failed'; record.message = redact(error.message);
        record.classification = error.classification ?? (error.code === 'ERR_ASSERTION' ? 'product' : 'unclassified');
        error.boundary ??= boundary; throw error;
      } finally { record.endedAt = new Date().toISOString(); write('boundaries.json', checks); }
    },
    failure(error, detail = {}) {
      write('failed.json', { ...detail, boundary: error.boundary ?? 'setup',
        classification: error.classification ?? (error.code === 'ERR_ASSERTION' ? 'product' : 'unclassified'),
        error: error.name, message: redact(error.message) });
    },
  };
}

// Decode arbitrary network chunks, including CRLF split across chunks. A closed
// stream without an explicit end is incomplete, never a successful execution.
export async function consumeSSE(response, accept, { signal } = {}) {
  const decoder = new TextDecoder(); let pending = '';
  const drain = () => {
    let match;
    while ((match = /\r?\n\r?\n/.exec(pending))) {
      const block = pending.slice(0, match.index); pending = pending.slice(match.index + match[0].length);
      const data = block.split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n');
      if (data) accept({ kind: block.match(/^event:\s*(.+)$/m)?.[1]?.trim() ?? 'message', value: JSON.parse(data) });
    }
  };
  const reader = response.body.getReader();
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    if (signal?.aborted) cancel();
    while (true) {
      const { value, done } = await reader.read(); if (done) break;
      pending += decoder.decode(value, { stream: true }); drain();
    }
    signal?.throwIfAborted();
    pending += decoder.decode(); drain();
    assert(!pending.trim() || pending.trim().startsWith(':'), 'EXECUTION_STREAM_TRUNCATED');
  } finally {
    signal?.removeEventListener('abort', cancel);
    await reader.cancel().catch(() => {}); reader.releaseLock();
  }
}

// Starts as soon as admission is known and runs independently of browser state.
// done always settles with evidence; require() propagates the original failure.
export function observeExecution({ origin, runId, cookie, evidence, timeout = 360000 }) {
  assert(typeof runId === 'string' && /^[a-zA-Z0-9-]+$/.test(runId), 'ADMITTED_RUN_ID_REQUIRED');
  const base = origin + '/workspace/runs/' + encodeURIComponent(runId);
  const events = [], reads = []; let terminal, run, output, failure;
  const startedAt = new Date().toISOString();
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(new Error('EXECUTION_OBSERVATION_TIMEOUT')), timeout);
  const save = () => evidence.write('execution.json', { runId, startedAt, result: failure ? 'unconfirmed' : terminal ? 'observed' : 'observing',
    events: events.length, terminal: terminal ?? null, reads, ...(failure ? { error: evidence.redact(failure.message) } : {}) });
  evidence.write('admission.json', { origin, runId, admittedAt: startedAt }); save();
  const get = async (suffix, signal = controller.signal) => {
    const response = await fetch(base + suffix, { headers: { cookie }, redirect: 'error', signal });
    reads.push({ suffix, status: response.status, at: new Date().toISOString() }); save();
    if (!response.ok) { await response.body?.cancel(); throw new Error(`RUN_EVIDENCE_HTTP_${response.status}: ${suffix || 'state'}`); }
    return response;
  };
  const done = (async () => {
    try {
      fs.writeFileSync(path.join(evidence.directory, 'execution.sse'), '');
      await consumeSSE(await get('/events/stream'), ({ kind, value }) => {
        fs.appendFileSync(path.join(evidence.directory, 'execution.sse'), evidence.redact(`event: ${kind}\ndata: ${JSON.stringify(value)}\n\n`));
        if (kind === 'end') {
          assert.equal(value.runId, runId, 'EXECUTION_TERMINAL_RUN_MISMATCH');
          assert.equal(value.cursor, events.length, 'EXECUTION_TERMINAL_CURSOR_MISMATCH'); terminal = value;
        } else {
          assert(!terminal, 'EXECUTION_EVENT_AFTER_END');
          assert.equal(value.cursor, events.length + 1, 'EXECUTION_EVENT_GAP');
          assert.equal(value.eventId, `urn:sfx-api:run-event:${runId}:${value.cursor}`, 'EXECUTION_EVENT_IDENTITY');
          events.push(value);
        }
      }, { signal: controller.signal });
      assert(terminal && events.length, 'EXECUTION_TERMINAL_MISSING');
    } catch (error) { failure = error; }
    finally { clearTimeout(timer); controller.abort(); }
    // Even when live observation fails, retain independent exact-run reads.
    // These corroborate state; they cannot repair missing live testimony.
    await Promise.allSettled(['', '/output'].map(async suffix => {
      try {
        const value = await (await get(suffix, AbortSignal.timeout(30000))).json();
        if (suffix) output = value; else run = value;
      } catch (error) { reads.push({ suffix, error: evidence.redact(error.message) }); failure ??= error; }
      finally { evidence.write('run.json', { runId, run: run ?? null, output: output ?? null, reads }); }
    }));
    save(); return { runId, run, output, events, terminal, failure };
  })().catch(error => { failure = error; save(); return { runId, run, output, events, terminal, failure }; });
  return {
    done,
    async require() {
      return evidence.check('execution', 'Observed exact run and terminal outcome', async () => {
        const result = await done;
        if (result.failure) throw result.failure;
        assert.equal(result.terminal.state, 'completed', 'Observed execution must complete');
        assert.equal(result.run?.state, 'completed', 'Retained execution must complete');
        assert(result.events.some(event => event.kind === 'run.started'), 'EXECUTION_START_TESTIMONY_REQUIRED');
        assert(result.events.some(event => event.kind === 'run.exited'), 'EXECUTION_EXIT_TESTIMONY_REQUIRED');
        return result;
      });
    },
  };
}

export async function requireCliExecution(record, evidence) {
  // The installed CLI consumed the producer's cursor pages during this call.
  // Save first, so a failed outcome or a later delivery check cannot erase it.
  evidence.write('command-evidence.json', record);
  evidence.write('run.json', { runId: record?.runId, run: record?.state, output: record?.output });
  return evidence.check('execution', 'Installed CLI observed the exact run', async () => {
    assert.equal(record?.contractId, 'sfx-api-run-evidence.v1');
    assert(record.runId, 'COMMAND_RUN_ID_REQUIRED'); assert.deepEqual(record.gaps, [], 'EXECUTION_EVENT_GAP');
    assert(record.events?.length, 'EXECUTION_TESTIMONY_REQUIRED');
    for (const [i, event] of record.events.entries()) {
      assert.equal(event.cursor, i + 1, 'EXECUTION_EVENT_GAP');
      assert.equal(event.eventId, `urn:sfx-api:run-event:${record.runId}:${i + 1}`, 'EXECUTION_EVENT_IDENTITY');
    }
    assert(record.events.some(event => event.kind === 'run.exited'), 'EXECUTION_EXIT_TESTIMONY_REQUIRED');
    assert(record.events.some(event => event.kind === 'run.started'), 'EXECUTION_START_TESTIMONY_REQUIRED');
    assert.equal(record.state.state, 'completed', 'Observed execution must complete');
    return record;
  });
}

// The independent observer feed proves delivery, not execution completion.
export async function observeDelivery({ origin, cookie, evidence }) {
  const controller = new AbortController(), records = [], waiters = new Set(); let failure, closed = false;
  const timer = setTimeout(() => controller.abort(), 30000);
  let response;
  try { response = await fetch(origin + '/events', { headers: { cookie }, signal: controller.signal }); assert.equal(response.status, 200); }
  finally { clearTimeout(timer); }
  fs.writeFileSync(path.join(evidence.directory, 'capture.sse'), '');
  const collect = consumeSSE(response, ({ value }) => {
    records.push(value);
    fs.appendFileSync(path.join(evidence.directory, 'capture.sse'), evidence.redact('data: ' + JSON.stringify(value) + '\n\n'));
    for (const notify of waiters) notify();
  }, { signal: controller.signal }).catch(error => { if (!controller.signal.aborted) failure = error; })
    .finally(() => { closed = true; for (const notify of waiters) notify(); });
  return {
    records,
    async requireRun(runId, timeout = 90000) {
      return evidence.check('delivery', 'Observer delivered exact run start and end', async () => {
        assert(typeof runId === 'string' && /^[a-zA-Z0-9-]+$/.test(runId), 'ADMITTED_RUN_ID_REQUIRED');
        const matchesRun = record => record.api?.runId === runId;
        await new Promise((resolve, reject) => {
          let deadline;
          const check = () => {
            const selected = records.filter(matchesRun);
            const complete = selected.some(record => record.kind === 'run-start') && selected.some(record => record.kind === 'run-end');
            if (complete || failure || closed) { clearTimeout(deadline); waiters.delete(check); complete ? resolve() : reject(failure ?? new Error('DELIVERY_STREAM_CLOSED')); }
          };
          deadline = setTimeout(() => { waiters.delete(check); reject(new Error('DELIVERY_TERMINAL_MISSING')); }, timeout);
          waiters.add(check); check();
        });
        evidence.write('delivery.json', { runId, result: 'passed', records: records.filter(matchesRun).length });
      });
    },
    async close() { controller.abort(); await collect; },
  };
}
