// Collector OTLP -> Grafana Live. Loopback only; credentials never reach the
// observer/kernel. Delivery is bounded and best effort, independent of reads.
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';

const attributes = items => Object.fromEntries((items ?? []).map(a => [a.key, a.value?.stringValue]));
const safe = (value, pattern) => pattern.test(value ?? '') ? value : '';
const word = /^[A-Za-z0-9._-]{1,128}$/;
const id = /^[a-f0-9-]{32,36}$/i;
const quote = value => JSON.stringify(String(value));
export function readerEvents(body) {
  const events = [];
  for (const resource of body.resourceSpans ?? []) {
    const r = attributes(resource.resource?.attributes);
    if (r['service.name'] !== 'sidefx-staging') continue;
    for (const scope of resource.scopeSpans ?? []) {
      if (scope.scope?.name !== 'sidefx.platform.readers') continue;
      for (const span of scope.spans ?? []) {
        if (events.length >= 512) throw new Error('LIVE_BATCH_LIMIT');
        const a = attributes(span.attributes), reader = safe(a['sfx.reader.name'], /^(estate|circuit)\.[a-z-]{1,40}$/);
        const outcome = safe(a['sfx.reader.outcome'], /^(success|error|timeout|cancelled)$/);
        if (!reader || reader !== span.name || !outcome || !/^[a-f0-9]{32}$/i.test(span.traceId ?? '') ||
          !/^\d{1,20}$/.test(span.startTimeUnixNano ?? '') || !/^\d{1,20}$/.test(span.endTimeUnixNano ?? '')) continue;
        const start = BigInt(span.startTimeUnixNano), end = BigInt(span.endTimeUnixNano);
        if (end < start) continue;
        events.push({ time: end.toString(), duration_ms: Number(end - start) / 1e6, reader, outcome,
          phase: safe(a['sfx.reader.phase'], /^(admission|poll|output)$/), error: safe(a['error.type'], /^[A-Z_]{1,80}$/),
          trace_id: span.traceId, span_id: safe(span.spanId, /^[a-f0-9]{16}$/i), run_id: safe(a['sfx.run.id'], id),
          release: safe(r['service.version'], word), instance: safe(r['service.instance.id'], id) });
      }
    }
  }
  return events;
}

export async function startGrafanaLive({ origin, token, port = 4319, request = fetch, queueLimit = 512,
  timeoutMs = 2000, report = code => console.error(code) } = {}) {
  const enabled = Boolean(origin && token && !token.startsWith('@Microsoft.KeyVault('));
  let endpoint;
  if (enabled) {
    endpoint = new URL('/api/live/push/sidefx-staging', origin);
    if (endpoint.protocol !== 'https:' || endpoint.origin !== origin || endpoint.username || endpoint.password) throw new Error('GRAFANA_LIVE_ORIGIN_INVALID');
  }
  let queue = [], sending, closed = false, completed = 0, failed = 0, dropped = 0, lastWarning = 0;
  const streamId = randomUUID(), started = Date.now();
  const warn = code => { if (Date.now() - lastWarning >= 60000) { lastWarning = Date.now(); report(code); } };
  function drain() {
    if (sending || closed || !queue.length) return;
    const batch = queue.splice(0, 128);
    const lines = batch.map(event => {
      const { time, duration_ms, ...fields } = event;
      completed++; if (event.outcome !== 'success') failed++;
      return 'readers ' + Object.entries({ ...fields, stream_id: streamId }).map(([key, value]) => key + '=' + quote(value)).join(',') +
        `,duration_ms=${duration_ms},completed=${completed}i,failed=${failed}i,dropped=${dropped}i,stream_started=${started}i ${time}`;
    }).join('\n');
    sending = (async () => {
      try {
        const response = await request(endpoint.href, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(timeoutMs),
          headers: { authorization: 'Bearer ' + token, 'content-type': 'text/plain' }, body: lines });
        await response.body?.cancel();
        if (!response.ok) throw new Error('LIVE_PUSH_REFUSED');
      } catch { dropped += batch.length; warn('GRAFANA_LIVE_DELIVERY_FAILED'); }
    })().finally(() => { sending = null; drain(); });
  }
  const server = http.createServer({ requestTimeout: 5000 }, async (req, res) => {
    if (req.method !== 'POST' || req.url !== '/v1/traces' || req.headers['content-type'] !== 'application/json') {
      res.writeHead(404); res.end(); return;
    }
    try {
      let length = 0; const chunks = [];
      for await (const chunk of req) { length += chunk.length; if (length > 2 * 1024 * 1024) throw new Error('LIVE_BODY_LIMIT'); chunks.push(chunk); }
      const events = readerEvents(JSON.parse(Buffer.concat(chunks)));
      if (enabled) {
        const available = Math.max(0, queueLimit - queue.length);
        queue.push(...events.slice(0, available)); dropped += Math.max(0, events.length - available);
        if (events.length > available) warn('GRAFANA_LIVE_QUEUE_FULL');
        drain();
      }
      res.writeHead(200, { 'content-type': 'application/json' }); res.end('{}');
    } catch { res.writeHead(400); res.end(); }
  });
  server.maxConnections = 8;
  server.listen(port, '127.0.0.1'); await once(server, 'listening');
  return { port: server.address().port, async close() { closed = true; queue = []; server.closeAllConnections(); server.close(); await sending; } };
}
