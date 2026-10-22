// Linux CI qualification of the exact collector/config shipped to Azure.
// Synthetic backend proves OTLP decoding and Application Insights translation.
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';
import { createReaderTelemetry } from '../../live-circuit/circuit/reader-telemetry.mjs';
const records = []; let complete;
const observed = new Promise(resolve => { complete = resolve; });
const backend = http.createServer(async (req, res) => {
  const buffers = []; for await (const b of req) buffers.push(b);
  const bytes = Buffer.concat(buffers), text = (req.headers['content-encoding'] === 'gzip' ? gunzipSync(bytes) : bytes).toString();
  const batch = text.trim().startsWith('[') ? JSON.parse(text) : text.trim().split('\n').map(line => JSON.parse(line));
  records.push(...batch);
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ itemsReceived: batch.length, itemsAccepted: batch.length, errors: [] }));
  if (records.some(r => r.data?.baseType === 'RemoteDependencyData') && records.some(r => r.data?.baseType === 'MetricData')) complete();
});
backend.listen(0, '127.0.0.1'); await once(backend, 'listening');
const collector = spawn(path.resolve(process.argv[2], 'otelcol-contrib'), ['--config', 'deploy/sda-kernel/otel-collector.yaml'], {
  env: { PATH: process.env.PATH, APPLICATIONINSIGHTS_CONNECTION_STRING: `InstrumentationKey=00000000-0000-0000-0000-000000000001;IngestionEndpoint=http://127.0.0.1:${backend.address().port}/` },
  stdio: ['ignore', 'ignore', 'pipe'] });
let errorText = ''; collector.stderr.on('data', b => { errorText = (errorText + b).slice(-4000); });
const telemetry = createReaderTelemetry({ env: { OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:4318', OTEL_SERVICE_NAME: 'sidefx-staging' }, intervalMs: 60000 });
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
  const span = telemetry.start('estate.activity');
  span.setRunId('12345678-1234-1234-1234-123456789abc'); span.setPhase('poll');
  span.end(new DOMException('private test text', 'TimeoutError')); await telemetry.flush();
  const timer = setTimeout(() => complete(new Error('Collector did not deliver both signals: ' + errorText)), 20000);
  const result = await observed; clearTimeout(timer); if (result instanceof Error) throw result;
  const dependency = records.find(r => r.data?.baseType === 'RemoteDependencyData').data.baseData;
  assert.equal(dependency.name, 'estate.activity'); assert.equal(dependency.success, false);
  assert.equal(dependency.properties['sfx.run.id'], '12345678-1234-1234-1234-123456789abc');
  assert.equal(dependency.properties['error.type'], 'READ_TIMEOUT');
  assert(!JSON.stringify(records).includes('private test text'));
  assert(records.some(r => r.data?.baseData?.metrics?.some(m => m.name === 'sfx.reader.duration')));
  console.log('PASS pinned collector: OTLP traces and metrics accepted and translated to Application Insights with run correlation.');
} finally { await telemetry.shutdown(); collector.kill('SIGTERM'); backend.closeAllConnections(); backend.close(); }
