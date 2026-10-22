import assert from 'node:assert/strict';
import { startGrafanaLive, readerEvents } from './grafana-live.mjs';
import { createReaderTelemetry } from '../../live-circuit/circuit/reader-telemetry.mjs';

const pushes = [], warnings = []; let delivered;
const delivery = new Promise(resolve => { delivered = resolve; });
const bridge = await startGrafanaLive({ origin: 'https://grafana.example', token: 'private-live-token', port: 0,
  report: code => warnings.push(code), request: async (url, options) => {
    assert.equal(url, 'https://grafana.example/api/live/push/sidefx-staging');
    assert.equal(options.headers.authorization, 'Bearer private-live-token');
    pushes.push(options.body); delivered(); return new Response('', { status: 200 });
  } });
const telemetry = createReaderTelemetry({ env: { OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${bridge.port}`,
  OTEL_SERVICE_NAME: 'sidefx-staging', SFX_RELEASE_ID: 'test-release' }, intervalMs: 60000, diagnostic: () => {} });
try {
  const span = telemetry.start('estate.activity');
  span.setRunId('12345678-1234-1234-1234-123456789abc'); span.setPhase('poll');
  span.end(new DOMException('private exception text', 'TimeoutError'));
  // No flush or interval: the completed span itself must trigger delivery.
  let timer;
  try { await Promise.race([delivery, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Event was not pushed immediately')), 2000); })]); }
  finally { clearTimeout(timer); }
  assert.match(pushes[0], /^readers /);
  for (const field of ['reader="estate.activity"','outcome="timeout"','error="READ_TIMEOUT"','release="test-release"',
    'run_id="12345678-1234-1234-1234-123456789abc"','completed=1i','failed=1i']) assert(pushes[0].includes(field));
  assert(!pushes[0].includes('private')); assert.deepEqual(warnings, []);
  const before = pushes.length;
  const ignored = await fetch(`http://127.0.0.1:${bridge.port}/v1/traces`, { method: 'POST', headers: { 'content-type':'application/json' },
    body: JSON.stringify({ resourceSpans:[{resource:{attributes:[{key:'service.name',value:{stringValue:'other-service'}}]},scopeSpans:[]}] }) });
  assert.equal(ignored.status, 200); assert.equal(pushes.length, before);
  const malformed = await fetch(`http://127.0.0.1:${bridge.port}/v1/traces`, { method:'POST', headers:{'content-type':'application/json'},body:'{' });
  assert.equal(malformed.status, 400);
  assert.deepEqual(readerEvents({ resourceSpans:[] }), []);
} finally { await telemetry.shutdown(); await bridge.close(); }

// A stalled Grafana never blocks the OTLP acknowledgement and cannot grow memory.
let releasePush; const held = new Promise(resolve => { releasePush = resolve; });
const limitedWarnings = [];
const limited = await startGrafanaLive({ origin:'https://grafana.example',token:'private',port:0,queueLimit:1,
  request:()=>held,report:code=>limitedWarnings.push(code) });
const a = values => Object.entries(values).map(([key,value])=>({key,value:{stringValue:value}}));
const record = { resourceSpans:[{resource:{attributes:a({'service.name':'sidefx-staging'})},scopeSpans:[{
  scope:{name:'sidefx.platform.readers'},spans:[{name:'estate.activity',traceId:'a'.repeat(32),spanId:'b'.repeat(16),
    startTimeUnixNano:'1000000',endTimeUnixNano:'2000000',attributes:a({'sfx.reader.name':'estate.activity','sfx.reader.outcome':'success'})}]}]}] };
try {
  for (let i=0;i<4;i++) {
    const res=await fetch(`http://127.0.0.1:${limited.port}/v1/traces`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(record),signal:AbortSignal.timeout(1000)});
    assert.equal(res.status,200);
  }
  assert.deepEqual(limitedWarnings,['GRAFANA_LIVE_QUEUE_FULL']);
} finally { releasePush(new Response('',{status:503})); await limited.close(); }
console.log('PASS live telemetry: event-triggered delivery, fixed projection, credential exclusion, bounded queue and independent OTLP acknowledgement.');
