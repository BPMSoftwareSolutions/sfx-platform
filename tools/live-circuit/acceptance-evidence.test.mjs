// Failure controls for acceptance machinery, never kernel conformance evidence.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { acceptanceEvidence, observeExecution, observeDelivery, requireCliExecution } from './acceptance-evidence.mjs';
import { run } from './verification-support.mjs';
import { durableSnapshot } from './durable-snapshot.mjs';
import { estateEvidenceSnapshot } from './estate-evidence.mjs';

const runId = 'acceptance-run';
const event = (cursor, kind) => ({ cursor, eventId: `urn:sda-api:run-event:${runId}:${cursor}`, kind, payload: { note: 'private-canary' } });
const events = [event(1, 'run.started'), event(2, 'run.exited')];
const block = (kind, value) => `event: ${kind}\r\ndata: ${JSON.stringify(value)}\r\n\r\n`;
async function fixture(t, handler) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-acceptance-evidence-'));
  const server = http.createServer(handler);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); fs.rmSync(directory, { recursive: true, force: true }); });
  const proof = acceptanceEvidence(directory, { secrets: () => ['private-canary'] });
  return { proof, origin: 'http://127.0.0.1:' + server.address().port, read: name => JSON.parse(fs.readFileSync(path.join(directory, name))), directory };
}
function serveRun(req, res, stream) {
  if (req.url.endsWith('/events/stream')) { res.writeHead(200, { 'content-type': 'text/event-stream' }); stream(res); }
  else { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(req.url.endsWith('/output') ? { disposition: 'SUCCESS' } : { runId, state: 'completed' })); }
}

test('a UI failure cannot stop observation or discard the admitted run', async t => {
  let complete, ready; const streaming = new Promise(resolve => { ready = resolve; });
  const f = await fixture(t, (req, res) => serveRun(req, res, response => {
    response.write(block(events[0].kind, events[0]));
    complete = () => response.end(block(events[1].kind, events[1]) + block('end', { runId, state: 'completed', cursor: 2 })); ready();
  }));
  const observed = observeExecution({ origin: f.origin, runId, cookie: 'private-canary', evidence: f.proof });
  await streaming;
  await assert.rejects(f.proof.check('ui', 'Injected navigation', async () => { throw new Error('View lost private-canary'); }));
  assert.equal(f.read('admission.json').runId, runId);
  complete(); const result = await observed.require(); assert.equal(result.run.state, 'completed');
  assert.equal(f.read('run.json').output.disposition, 'SUCCESS');
  assert.deepEqual(f.read('boundaries.json').map(check => [check.boundary, check.result]), [['ui', 'failed'], ['execution', 'passed']]);
  for (const file of fs.readdirSync(f.directory)) assert(!fs.readFileSync(path.join(f.directory, file), 'utf8').includes('private-canary'));
});

for (const mode of ['no-end', 'wrong-run', 'gap', 'failed', 'unavailable']) test(`${mode} cannot be repaired by a completed state read`, async t => {
  const f = await fixture(t, (req, res) => {
    if (mode === 'unavailable' && req.url.endsWith('/events/stream')) { res.writeHead(503); res.end('{}'); return; }
    serveRun(req, res, response => {
      const selected = mode === 'gap' ? [events[1]] : events;
      const text = selected.map(e => block(e.kind, e)).join('') + (mode === 'no-end' ? '' : block('end', {
        runId: mode === 'wrong-run' ? 'someone-else' : runId, cursor: selected.length, state: mode === 'failed' ? 'failed' : 'completed' }));
      // Split a CRLF and JSON across actual TCP writes.
      response.write(text.slice(0, 17)); response.end(text.slice(17));
    });
  });
  const observed = observeExecution({ origin: f.origin, runId, cookie: 'private-canary', evidence: f.proof });
  await assert.rejects(observed.require(), error => error.boundary === 'execution');
  assert.equal(f.read('run.json').run.state, 'completed');
  assert.equal(f.read('boundaries.json').at(-1).result, 'failed');
});

test('delivery requires the exact admitted run; another completed run cannot satisfy it', async t => {
  const f = await fixture(t, (req, res) => {
    assert.equal(req.url, '/events'); res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.end(['run-start', 'run-end'].map(kind => block('message', { kind, runId: 'sda-api:another-run' })).join(''));
  });
  const delivery = await observeDelivery({ origin: f.origin, cookie: 'private-canary', evidence: f.proof });
  await assert.rejects(delivery.requireRun(runId), error => error.boundary === 'delivery');
  await delivery.close(); assert.equal(delivery.records.length, 2);
});

test('execution and delayed independent delivery settle separately without a sleep', async t => {
  let deliver, connected; const ready = new Promise(resolve => { connected = resolve; });
  const f = await fixture(t, (req, res) => {
    if (req.url === '/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream' }); res.flushHeaders();
      deliver = () => res.end(['run-start', 'run-end'].map(kind => block('message', { kind, runId: 'sda-api:' + runId })).join('')); connected();
    } else serveRun(req, res, response => response.end(events.map(e => block(e.kind, e)).join('') + block('end', { runId, state: 'completed', cursor: 2 })));
  });
  const delivery = await observeDelivery({ origin: f.origin, cookie: '', evidence: f.proof }); await ready;
  await observeExecution({ origin: f.origin, runId, cookie: '', evidence: f.proof }).require();
  assert.equal(f.read('boundaries.json').at(-1).boundary, 'execution');
  assert.equal(delivery.records.length, 0);
  const delivered = delivery.requireRun(runId); deliver(); await delivered; await delivery.close();
  assert.deepEqual(f.read('boundaries.json').map(check => check.result), ['passed', 'passed']);
});

test('CLI evidence survives later delivery failure and refuses mixed event identities', async t => {
  const f = await fixture(t, (_, res) => res.end());
  const record = { contractId: 'sfx-api-run-evidence.v1', runId, state: { state: 'completed' }, output: { disposition: 'SUCCESS' }, events, gaps: [] };
  await requireCliExecution(record, f.proof);
  await assert.rejects(f.proof.check('delivery', 'Wrong kernel', async () => assert.equal('csharp', 'node')));
  assert.equal(f.read('run.json').runId, runId);
  await assert.rejects(requireCliExecution({ ...record, runId: 'different' }, f.proof), /EXECUTION_EVENT_IDENTITY/);
});

test('a failed command retains explicit structured output without placing it on its error', async () => {
  let retained;
  await assert.rejects(run(process.execPath, ['-e', 'process.stdout.write(JSON.stringify({runId:"owned",private:"canary"}));process.exitCode=7'], {
    onOutput: value => { retained = value; },
  }), error => error.exitCode === 7 && !JSON.stringify(error).includes('canary'));
  assert.equal(JSON.parse(retained.stdout).runId, 'owned'); assert.equal(retained.code, 7);
});

for (const unavailable of [false, true]) test(`retention saves exact-run reads before UI or output failure (${unavailable})`, async t => {
  const requests = [];
  const f = await fixture(t, (req, res) => {
    requests.push(req.url);
    if (req.url.endsWith('/events/stream')) {
      res.end(events.map(e => block(e.kind, e)).join('') + block('end', { runId, state: 'completed', cursor: 2 })); return;
    }
    res.setHeader('content-type', 'application/json');
    if (req.url.endsWith('/output')) { res.statusCode = unavailable ? 503 : 200; res.end(JSON.stringify({ disposition: unavailable ? 'UNAVAILABLE' : 'SUCCESS' })); }
    else res.end(JSON.stringify(req.url.endsWith('/graph') ? { graphId: 'graph:fixture' } : { runId, state: 'completed', persistence: 'complete', graphs: [] }));
  });
  const snapshot = f.proof.check('retention', 'Confirmed restart readback', () => durableSnapshot(f.origin, runId, 'private-canary', { write: f.proof.write }));
  if (unavailable) await assert.rejects(snapshot, error => error.boundary === 'retention');
  else {
    assert.equal((await snapshot).events, 2);
    await assert.rejects(f.proof.check('ui', 'Injected lost browser', async () => { throw new Error('Page closed'); }));
  }
  assert.equal(f.read('retention.json').state.runId, runId);
  assert(f.read('retention-stream.json').stream.includes('run.exited'));
  assert(requests.every(request => request.startsWith('/api/circuit/v1/runs/' + runId)), 'No full history or new invocation');
});

for (const failure of [null, 'capturing', 'incomplete', 'wrong-run', 'missing-digest', 'cursor', 'output']) {
  test('estate retention owns the verdict and preserves observed proof: ' + (failure ?? 'complete'), async t => {
    const requests = [], admitted = new Map(); let sequence = 0;
    const f = await fixture(t, async (req, res) => {
      requests.push(req.url);
      // Legacy host replay and identity-provider evidence routes cannot satisfy this check.
      if (!req.url.startsWith('/v1/runs')) { res.writeHead(503); res.end(); return; }
      res.setHeader('content-type', 'application/json');
      if (req.method === 'POST') {
        let body = ''; for await (const chunk of req) body += chunk;
        const input = JSON.parse(body); const id = 'estate-proof-' + ++sequence;
        assert.deepEqual(input.input, { principalId: 'owner', runId }); admitted.set(id, input.subject);
        res.writeHead(202); res.end(JSON.stringify({ runId: id })); return;
      }
      const id = req.url.split('/')[3], subject = admitted.get(id);
      if (req.url.endsWith('/events/stream')) {
        const proofEvents = ['run.started', 'run.exited'].map((kind, i) => ({
          kind, runId: id, cursor: i + 1, eventId: `urn:sda-api:run-event:${id}:${i + 1}`
        }));
        res.end(proofEvents.map(e => block(e.kind, e)).join('') + block('end', { runId: id, state: 'completed', cursor: 2 })); return;
      }
      if (!req.url.endsWith('/output')) { res.end(JSON.stringify({ runId: id, state: 'completed' })); return; }
      if (failure === 'output' && subject === 'read-run-trace-chunks') { res.writeHead(502); res.end('{}'); return; }
      res.end(JSON.stringify(subject === 'read-run-evidence'
        ? { status: 'READ', runId: failure === 'wrong-run' ? 'other-run' : runId, captureStatus: failure === 'capturing' ? 'capturing' : 'complete',
            traceComplete: failure !== 'incomplete', latestCursor: 2, materialDigest: failure === 'missing-digest' ? null : 'estate-digest',
            run: { runId, state: 'completed' }, trust: 'NOT_EVALUATED' }
        : { status: 'READ', runId, lastCursor: failure === 'cursor' ? 1 : 2, chunkCount: 1 }));
    });
    const snapshot = estateEvidenceSnapshot(f.origin, runId, {
      principalId: 'owner', token: 'private-canary', write: f.proof.write, ...(failure === 'capturing' ? { timeout: 1000 } : {})
    });
    if (failure) await assert.rejects(snapshot);
    else {
      const before = await snapshot;
      assert.equal(before.materialDigest, 'estate-digest');
      assert.equal(before.traceComplete, true); assert.equal(before.latestCursor, 2);
      const after = await estateEvidenceSnapshot(f.origin, runId, { principalId: 'owner', token: 'private-canary', write: f.proof.write });
      assert.deepEqual(after, before, 'Proof invocation IDs do not change the estate snapshot');
    }
    const proof = f.read('estate-evidence-runs.json');
    assert(proof.calls.length > 0);
    assert(proof.calls.every(call => call.runId && call.events.length === 2 && call.terminal.state === 'completed'));
    assert(proof.calls.some(call => call.output?.status === 'READ'));
    if (failure === 'output') assert.equal(proof.calls.at(-1).failure.message, 'ESTATE_EVIDENCE_HTTP_502');
    assert(!JSON.stringify(proof).includes('private-canary'));
    assert(requests.every(request => request.startsWith('/v1/runs')), 'No host/private evidence verification route');
    assert([...admitted.values()].every(subject => ['read-run-evidence', 'read-run-trace-chunks'].includes(subject)), 'Only read the exact run; never re-execute it');
  });
}
