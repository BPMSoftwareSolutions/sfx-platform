import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import { createReaderTelemetry, readerFailure } from './reader-telemetry.mjs';
import { readerFixture, startReaderApiFixture } from './estate-reader-fixture.mjs';
import { createEstateService } from './estate-reader-service.mjs';
import { startAuthenticatedFixtureObserver } from './fixture-observer.mjs';

const decode = items => Object.fromEntries(items.map(a => [a.key, a.value.stringValue]));
assert.equal(createReaderTelemetry({ env: {} }).start('estate.activity'), null);
assert.equal(readerFailure(new DOMException('secret', 'TimeoutError')).type, 'READ_TIMEOUT');
assert.equal(readerFailure(new Error('secret')).type, 'READ_FAILED');
let calls = [], warnings = [], tick = 0;
const telemetry = createReaderTelemetry({ env: { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318', OTEL_SERVICE_NAME: 'fixture' },
  monotonic: () => tick, queueLimit: 2, intervalMs: 60000, diagnostic: code => warnings.push(code),
  request: async (url, options) => { calls.push({ url, body: JSON.parse(options.body) }); return Response.json({}); } });
const parent = telemetry.start('estate.snapshot'), child = telemetry.start('estate.activity', parent);
const runId = '12345678-1234-1234-1234-123456789abc';
child.setRunId(runId); child.setPhase('poll'); tick = 250;
child.end(new DOMException('private exception text', 'TimeoutError')); child.end(); parent.end();
telemetry.start('estate.coverage').end();
await telemetry.flush(); await telemetry.shutdown();
const spans = calls.find(c => c.url.endsWith('/traces')).body.resourceSpans[0].scopeSpans[0].spans;
assert.equal(spans.length, 2); assert.equal(spans[0].traceId, spans[1].traceId); assert.equal(spans[0].parentSpanId, spans[1].spanId);
assert.equal(decode(spans[0].attributes)['sfx.run.id'], runId);
assert.equal(decode(spans[0].attributes)['sfx.reader.phase'], 'poll'); assert.equal(spans[0].status.code, 2);
assert.match(spans[0].traceId, /^[a-f0-9]{32}$/); assert.match(spans[0].spanId, /^[a-f0-9]{16}$/);
assert.equal(BigInt(spans[0].endTimeUnixNano) - BigInt(spans[0].startTimeUnixNano), 250000000n);
const points = calls.find(c => c.url.endsWith('/metrics')).body.resourceMetrics[0].scopeMetrics[0].metrics[0].histogram.dataPoints;
assert.equal(points.reduce((n, p) => n + Number(p.count), 0), 3, 'Span queue drops cannot lose aggregate measurements');
assert(points.every(p => p.bucketCounts.reduce((n, c) => n + Number(c), 0) === Number(p.count)));
assert(!JSON.stringify(points).includes(runId)); assert(!JSON.stringify(calls).includes('private exception text'));
assert.deepEqual(warnings, ['OTEL_SPAN_QUEUE_FULL']);

// An unavailable exporter cannot delay a reader or change its error object.
const exportsToRelease = []; let holdExport = true;
const unavailable = createReaderTelemetry({ env: { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://localhost:4318' }, diagnostic: () => {},
  request: () => holdExport ? new Promise(resolve => { exportsToRelease.push(() => resolve(Response.json({}, { status: 503 }))); }) : Promise.resolve(Response.json({})) });
const one = unavailable.start('estate.activity'); one.end();
const flushing = unavailable.flush();
assert(unavailable.start('estate.coverage'), 'Readers remain available during export');
holdExport = false; for (const releaseExport of exportsToRelease) releaseExport();
await flushing; await unavailable.shutdown();
const failing = createReaderTelemetry({ env: { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://localhost:4318' }, diagnostic: () => {},
  request: async () => { throw new Error('private endpoint detail'); } });
const fixture = readerFixture(); fixture.state.malformed = true;
const service = createEstateService({ getConnection: () => ({ endpoint: 'http://fixture.invalid', token: 'private-session' }),
  request: fixture.request, telemetry: failing });
await assert.rejects(service.handle(new URL('http://fixture.invalid/api/circuit/v1/estate-execution/scopes')), /ESTATE_READ_UNQUALIFIED/);
await failing.shutdown();

// Exercise the real hosted session, reader adapter, run ownership and OTLP HTTP
// boundary together. The test receiver is isolated; deployed telemetry goes to Azure.
const received = [];
let receivedTrace;
const traceArrived = new Promise(resolve => { receivedTrace = resolve; });
const receiver = http.createServer(async (req, res) => {
  let raw = ''; for await (const b of req) raw += b;
  assert.equal(req.headers['content-type'], 'application/json');
  const body = JSON.parse(raw); received.push({ route: req.url, body });
  res.writeHead(200, { 'content-type': 'application/json' }); res.end('{}');
  const spans = received.filter(r => r.route === '/v1/traces').flatMap(r => r.body.resourceSpans[0].scopeSpans[0].spans);
  if (['estate.scopes', 'estate.topology'].every(name => spans.some(s => s.name === name))) receivedTrace();
});
receiver.listen(0, '127.0.0.1'); await once(receiver, 'listening');
const api = await startReaderApiFixture();
const observer = await startAuthenticatedFixtureObserver({ SDA_API_ENDPOINT: api.endpoint, SDA_API_TOKEN: api.token,
  OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${receiver.address().port}`, OTEL_EXPORTER_OTLP_PROTOCOL: 'http/json',
  OTEL_SERVICE_NAME: 'staging-test', SFX_DEPLOYMENT_ENVIRONMENT: 'staging', SFX_RELEASE_ID: 'qualified-test' });
try {
  const response = await fetch(observer.base + '/api/circuit/v1/estate-execution/scopes', { headers: { cookie: observer.cookie } });
  assert.equal(response.status, 200); const scopes = await response.json();
  const timeout = setTimeout(() => receivedTrace(new Error('OTLP trace did not arrive')), 10000);
  const result = await traceArrived; clearTimeout(timeout); if (result instanceof Error) throw result;
  const hosted = received.filter(r => r.route === '/v1/traces').flatMap(r => r.body.resourceSpans[0].scopeSpans[0].spans);
  assert(hosted.some(s => s.name === 'estate.scopes'));
  assert(hosted.some(s => s.name === 'estate.topology' && decode(s.attributes)['sfx.run.id'] === scopes.readerRunId));
  for (const privateValue of [api.token, observer.cookie.split('=')[1], observer.session.principalId]) assert(!JSON.stringify(received).includes(privateValue));
  console.log('PASS OpenTelemetry: hosted reader correlation, fixed labels, accurate timing, failure signals, bounded queue and credential exclusion.');
} finally { observer.stop(); api.stop(); receiver.closeAllConnections(); receiver.close(); }
