// Linux CI qualification of the exact collector/config shipped to Azure.
// Synthetic backend proves OTLP decoding and Application Insights translation.
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';
import { createReaderTelemetry } from '../../live-circuit/circuit/reader-telemetry.mjs';
import { startGrafanaLive } from '../sda-kernel/grafana-live.mjs';
const liveRecords = [];
const live = await startGrafanaLive({ origin:'https://grafana.example', token:'qualification-only',
  request: async (_url, options) => { liveRecords.push(options.body); return new Response('',{status:200}); } });
const records = []; let notify = () => {};
function waitForRecords(predicate) {
  if (predicate()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { notify = () => {}; reject(new Error('Collector did not deliver expected signals: ' + errorText)); }, 20000);
    notify = () => { if (predicate()) { clearTimeout(timer); notify = () => {}; resolve(); } };
  });
}
const dependencies = () => records.filter(r => r.data?.baseType === 'RemoteDependencyData');
const metrics = () => records.filter(r => r.data?.baseType === 'MetricData');
const backend = http.createServer(async (req, res) => {
  const buffers = []; for await (const b of req) buffers.push(b);
  const bytes = Buffer.concat(buffers), text = (req.headers['content-encoding'] === 'gzip' ? gunzipSync(bytes) : bytes).toString();
  const batch = text.trim().startsWith('[') ? JSON.parse(text) : text.trim().split('\n').map(line => JSON.parse(line));
  records.push(...batch);
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ itemsReceived: batch.length, itemsAccepted: batch.length, errors: [] }));
  notify();
});
backend.listen(0, '127.0.0.1'); await once(backend, 'listening');
const collector = spawn(path.resolve(process.argv[2], 'otelcol-contrib'), ['--config', 'deploy/sda-kernel/otel-collector.yaml'], {
  env: { PATH: process.env.PATH, APPLICATIONINSIGHTS_CONNECTION_STRING: `InstrumentationKey=00000000-0000-0000-0000-000000000001;IngestionEndpoint=http://127.0.0.1:${backend.address().port}/` },
  stdio: ['ignore', 'ignore', 'pipe'] });
let errorText = ''; collector.stderr.on('data', b => { errorText = (errorText + b).slice(-4000); });
let telemetry;
try {
  // Readiness requires a successful OTLP response.
  const deadline = Date.now() + 15000;
  for (;;) {
    if (collector.exitCode !== null) throw new Error('COLLECTOR_EXITED: ' + errorText);
    try {
      const response = await fetch('http://127.0.0.1:4318/v1/traces', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(1000) });
      await response.body?.cancel(); if (response.status === 200) break;
    } catch {}
    assert(Date.now() < deadline, 'Collector did not become ready');
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  let timestamp = Date.now();
  telemetry = createReaderTelemetry({ env: { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318',
    OTEL_SERVICE_NAME: 'sidefx-staging', SFX_RELEASE_ID: 'collector-qualification' }, intervalMs: 60000,
    // Distinct boot/export times even when the synthetic operation takes <1 ms.
    clock: () => timestamp = Math.max(Date.now(), timestamp + 1) });
  for (let count = 1; count <= 2; count++) {
    const span = telemetry.start('estate.activity');
    span.setRunId('12345678-1234-1234-1234-123456789abc'); span.setPhase('poll');
    span.end(new DOMException('private test text', 'TimeoutError')); await telemetry.flush();
    await waitForRecords(() => dependencies().length >= count && metrics().length >= count);
  }
  const dependency = dependencies()[0].data.baseData;
  assert.equal(dependency.name, 'estate.activity'); assert.equal(dependency.success, false);
  assert.equal(dependency.properties['sfx.run.id'], '12345678-1234-1234-1234-123456789abc');
  assert.equal(dependency.properties['error.type'], 'READ_TIMEOUT');
  assert(!JSON.stringify(records).includes('private test text'));
  const points = metrics().flatMap(r => r.data.baseData.metrics);
  assert(points.every(m => m.name === 'sfx.reader.duration'));
  assert.equal(points.reduce((total, point) => total + point.count, 0), 2, 'Repeated exports must count each reader operation once');
  assert(records.every(r => r.tags['ai.application.ver'] === 'collector-qualification' && r.tags['ai.cloud.role'] === 'sidefx-staging'));
  assert.equal(liveRecords.join('\n').split('\n').length, 2, 'Collector must also deliver both real OTLP spans to the live stream');
  assert(liveRecords.every(r => r.includes('release="collector-qualification"') && r.includes('outcome="timeout"')));
  console.log('PASS pinned collector: correlated traces, exact release tags and nonduplicated interval counts delivered to Application Insights.');
} finally { await telemetry?.shutdown(); collector.kill('SIGTERM'); await live.close(); backend.closeAllConnections(); backend.close(); }
