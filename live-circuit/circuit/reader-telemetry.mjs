// Bounded operational projection only. No inputs, outputs, credentials, user
// identities or arbitrary exception text enter OTLP. SDA evidence is unchanged.
// OTLP/HTTP JSON keeps the circuit host dependency-free; the Azure collector
// owns backend authentication and backend delivery policy.
import { randomBytes, randomUUID } from 'node:crypto';

const readers = new Set(['estate.scopes', 'estate.snapshot', 'estate.topology', 'estate.activity', 'estate.coverage', 'estate.provenance', 'estate.revision',
  'circuit.capabilities', 'circuit.scenario', 'circuit.capability-details', 'circuit.page', 'circuit.crosswalk', 'circuit.provider-inspection']);
const phases = new Set(['admission', 'poll', 'output']);
const bounds = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60, 120];
const attributes = values => Object.entries(values).map(([key, value]) => ({ key, value: { stringValue: String(value) } }));
const ns = ms => (BigInt(Math.floor(ms)) * 1000000n).toString();
const scope = { name: 'sidefx.platform.readers', version: '1.0.0' };
export function readerFailure(error) {
  if (!error) return { outcome: 'success' };
  if (error.name === 'TimeoutError' || error.code === 'CIRCUIT_READ_TIMEOUT') return { outcome: 'timeout', type: 'READ_TIMEOUT' };
  if (error.name === 'AbortError') return { outcome: 'cancelled', type: 'READ_CANCELLED' };
  const code = error.code ?? error.message;
  // These families are host-authored contract codes, never exception messages.
  const type = /^(ESTATE|CIRCUIT|PROCEDURE|INSTALLED_KERNEL|CAPABILITY|SCENARIO)_[A-Z_]{1,64}$/.test(code ?? '') ? code : 'READ_FAILED';
  return { outcome: 'error', type };
}

export function createReaderTelemetry({ env = process.env, request = fetch, clock = Date.now, monotonic = () => performance.now(),
  queueLimit = 512, intervalMs = 5000, timeoutMs = 2000, diagnostic = code => console.error(code) } = {}) {
  const disabled = { start: () => null, flush: async () => {}, shutdown: async () => {} };
  if (!env.OTEL_EXPORTER_OTLP_ENDPOINT || env.OTEL_SDK_DISABLED === 'true') return disabled;
  let endpoint;
  try {
    endpoint = new URL(env.OTEL_EXPORTER_OTLP_ENDPOINT);
    if (endpoint.username || endpoint.password || endpoint.search || endpoint.hash ||
      !(endpoint.protocol === 'https:' || endpoint.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(endpoint.hostname)) ||
      env.OTEL_EXPORTER_OTLP_PROTOCOL && env.OTEL_EXPORTER_OTLP_PROTOCOL !== 'http/json') throw new Error();
  } catch { diagnostic('OTEL_CONFIGURATION_INVALID'); return disabled; }
  const base = endpoint.href.replace(/\/$/, ''), boot = ns(clock()), instance = randomUUID();
  const resource = { attributes: attributes({ 'service.name': env.OTEL_SERVICE_NAME || 'sidefx-platform',
    'service.version': env.SFX_RELEASE_ID || 'unversioned', 'service.instance.id': instance,
    'deployment.environment.name': env.SFX_DEPLOYMENT_ENVIRONMENT || 'unspecified' }) };
  let queue = [], sending, spanSending, scheduled = false, stopped = false;
  const metrics = new Map();
  let lastWarning = -Infinity;
  const warn = code => { if (clock() - lastWarning >= 60000) { lastWarning = clock(); diagnostic(code); } };
  async function send(signal, body) {
    try {
      const response = await request(base + '/v1/' + signal, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(timeoutMs),
        headers: { 'content-type': 'application/json', 'user-agent': 'sidefx-otlp-http-json/1.0.0' }, body: JSON.stringify(body) });
      if (response.status !== 200) { await response.body?.cancel(); warn('OTEL_EXPORT_FAILED'); return; }
      // A partial success is not full delivery. Never log collector response text.
      const result = await response.json();
      if (Object.values(result.partialSuccess ?? {}).some(value => value !== '' && value !== 0 && value !== '0')) warn('OTEL_EXPORT_PARTIAL');
    } catch { warn('OTEL_EXPORT_FAILED'); }
  }
  function flushSpans() {
    if (spanSending) return spanSending;
    const spans = queue; queue = [];
    if (!spans.length) return Promise.resolve();
    spanSending = send('traces', { resourceSpans: [{ resource, scopeSpans: [{ scope, spans }] }] })
      .finally(() => { spanSending = null; if (queue.length && !stopped) scheduleSpans(); });
    return spanSending;
  }
  function scheduleSpans() {
    if (scheduled || spanSending || stopped) return;
    scheduled = true;
    // Coalesce only the current turn. Completed spans never wait for a timer.
    queueMicrotask(() => { scheduled = false; void flushSpans(); });
  }
  function flush() {
    const traces = flushSpans();
    if (sending) return Promise.all([traces, sending]);
    const end = ns(clock()), points = [...metrics.values()].map(m => ({ ...m, startTimeUnixNano: boot, timeUnixNano: end,
      count: String(m.count), bucketCounts: m.bucketCounts.map(String) }));
    const work = [traces];
    if (points.length) work.push(send('metrics', { resourceMetrics: [{ resource, scopeMetrics: [{ scope, metrics: [{
      name: 'sfx.reader.duration', description: 'Reader operations by reader and outcome; includes queueing and transport', unit: 's',
      histogram: { aggregationTemporality: 2, dataPoints: points }
    }] }] }] }));
    sending = Promise.all(work).finally(() => { sending = null; });
    return sending;
  }
  const timer = setInterval(() => { void flush(); }, intervalMs); timer.unref();
  return {
    start(name, parent) {
      if (stopped || !readers.has(name)) return null;
      const start = clock(), tick = monotonic(), traceId = parent?.traceId || randomBytes(16).toString('hex'), spanId = randomBytes(8).toString('hex');
      let ended = false, runId, phase;
      return { traceId, spanId,
        setRunId(value) { if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value ?? '')) runId = value; },
        setPhase(value) { if (phases.has(value)) phase = value; },
        end(error) {
          if (ended || stopped) return; ended = true;
          const seconds = Math.max(0, monotonic() - tick) / 1000, failure = readerFailure(error);
          const labels = { 'sfx.reader.name': name, 'sfx.reader.outcome': failure.outcome }, key = name + ':' + failure.outcome;
          let m = metrics.get(key);
          if (!m) { m = { attributes: attributes(labels), count: 0, sum: 0, min: seconds, max: seconds,
            explicitBounds: bounds, bucketCounts: Array(bounds.length + 1).fill(0) }; metrics.set(key, m); }
          m.count++; m.sum += seconds; m.min = Math.min(m.min, seconds); m.max = Math.max(m.max, seconds);
          const bucket = bounds.findIndex(b => seconds <= b); m.bucketCounts[bucket < 0 ? bounds.length : bucket]++;
          if (queue.length >= queueLimit) { warn('OTEL_SPAN_QUEUE_FULL'); return; }
          queue.push({ traceId, spanId, ...(parent?.spanId ? { parentSpanId: parent.spanId } : {}), name, kind: 1,
            startTimeUnixNano: ns(start), endTimeUnixNano: ns(start + seconds * 1000),
            attributes: attributes({ ...labels, ...(runId ? { 'sfx.run.id': runId } : {}), ...(phase ? { 'sfx.reader.phase': phase } : {}),
              ...(failure.type ? { 'error.type': failure.type } : {}) }), status: { code: error ? 2 : 1 } });
          scheduleSpans();
        }
      };
    },
    flush,
    async shutdown() { stopped = true; clearInterval(timer); await flush(); if (queue.length) await flush(); }
  };
}

export const readerTelemetry = createReaderTelemetry();
