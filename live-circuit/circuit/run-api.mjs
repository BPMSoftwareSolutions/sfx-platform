// HTTP transport for the host's configured SDA API. No local capability execution.
import { targetRoute, targetEndpoints } from './kernel-targets.mjs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { readFile } from 'node:fs/promises';
import { createHash, timingSafeEqual } from 'node:crypto';
import { deployedRunDelivery, serveMachineSnapshot } from './run-delivery.mjs';
import { validateSession, observeRequiresSession, attributeRun, ownsRun, sessionCookie } from './identity-session.mjs';
import { evidenceConfigured, captureRun, captureStatus, storedRun, serveStoredRun } from './evidence-store.mjs';
import { guardSessionStream } from './access-gate.mjs';
import { captureEstateRun } from './estate-fact-capture.mjs';

const policy = JSON.parse(await readFile(new URL('./circuit-host.json', import.meta.url), 'utf8')).api;
const prefix = '/api/circuit/v1/runs';
const cliPrefix = '/v1/runs';
const send = (res, status, body) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };

export async function serveRunApi(req, res, url, configuration = {}) {
  let route;
  try { route = targetRoute(url.pathname); }
  catch { send(res, 503, { error: 'HOST_TARGET_NOT_CONFIGURED' }); return true; }
  const endpoints = configuration.targets ?? process.env.SDA_API_TARGETS;
  let endpoint = configuration.endpoint ?? process.env.SDA_API_ENDPOINT;
  if (route.explicit) {
    try { endpoint = targetEndpoints(endpoints)[route.target]; }
    catch { send(res, 503, { error: 'HOST_TARGET_NOT_CONFIGURED', target: route.target }); return true; }
    url = new URL(url); url.pathname = route.pathname;
  }
  const token = configuration.token ?? process.env.SDA_API_TOKEN;
  const defaultNamespace = configuration.defaultNamespace ?? policy.defaultNamespace;
  const cli = url.pathname === cliPrefix || url.pathname.startsWith(cliPrefix + '/');
  const supplied = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '')?.[1] ?? '';
  const machine = cli && Boolean(token) && timingSafeEqual(createHash('sha256').update(supplied).digest(), createHash('sha256').update(token).digest());
  const requireSession = !machine && (cli || (configuration.observeRequiresSession ?? observeRequiresSession()));
  const deliveries = configuration.deliveries ?? deployedRunDelivery();
  if (url.pathname === '/api/circuit/v1/execution' && req.method === 'GET') {
    send(res, 200, { configured: Boolean(endpoint && token), defaultNamespace, observeRequiresSession: requireSession }); return true;
  }
  if (!cli && url.pathname !== prefix && !url.pathname.startsWith(prefix + '/')) return false;
  const suffix = url.pathname.slice((cli ? cliPrefix : prefix).length);
  const bearer = cli ? /^Bearer ([A-Za-z0-9+/]{43}=)$/i.exec(req.headers.authorization ?? '')?.[1] ?? null : sessionCookie(req);
  const read = /^\/[a-zA-Z0-9-]+(?:\/(?:events(?:\/stream)?|graph|output|delivery))?$/.test(suffix);
  if (!(req.method === 'POST' && suffix === '' || req.method === 'GET' && read)) { send(res, 405, { error: 'Unsupported run operation.' }); return true; }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), policy.timeoutMilliseconds);
  res.on('close', () => controller.abort());
  let session = null, subject = {}, choice = null, deliveryRecord = null;
  try {
    let body;
    const existingRunId = suffix.split('/')[1];
    if (req.method === 'GET' && machine && deliveries) {
      deliveryRecord = deliveries.lookup(existingRunId, 'machine');
      if (deliveryRecord) endpoint = deliveryRecord.endpoint;
      if (suffix.endsWith('/delivery')) { send(res, deliveryRecord ? 200 : 404, deliveryRecord?.delivery ?? { error: 'RUN_NOT_FOUND' }); return true; }
      const retained = serveMachineSnapshot(deliveryRecord, suffix, url);
      if (retained !== undefined) { res.setHeader('x-sfx-kernel-target', deliveryRecord.delivery.target); send(res, 200, retained); return true; }
    }
    if (req.method === 'GET' && requireSession) {
      const checked = await validateSession(req, bearer);
      if (!checked.session) { send(res, checked.refusal.status, { disposition: checked.refusal.disposition, error: 'Sign in to read your runs.' }); return true; }
      session = checked.session;
      deliveryRecord = deliveries?.lookup(existingRunId, session.principalId);
      if (deliveryRecord) endpoint = deliveryRecord.endpoint;
      if (suffix.endsWith('/delivery')) { send(res, deliveryRecord ? 200 : 404, deliveryRecord?.delivery ?? { error: 'Run not found.' }); return true; }
      if (suffix.endsWith('/events/stream')) guardSessionStream(req, res, session, bearer);
      const runId = suffix.split('/')[1];
      let stored = null;
      if (evidenceConfigured()) {
        try { stored = await storedRun(runId, session); }
        catch (error) { if (!ownsRun(runId, checked.session.principalId)) throw error; }
        if (stored && await serveStoredRun(res, suffix, url, stored, session)) return true;
        if (stored?.captureStatus === 'capturing' && endpoint && token) captureRun(runId, { capabilityId: stored.capabilityId, namespaceId: stored.namespaceId }, session, { endpoint, token });
      }
      if (!stored && !ownsRun(runId, checked.session.principalId)) { send(res, 404, { error: 'Run not found.' }); return true; }
    }
    if (!endpoint || !token) { send(res, 503, { error: 'The circuit host has no SDA API connection configured.' }); return true; }
    if (req.method === 'POST') {
      const origin = req.headers.origin;
      const host = req.headers['x-forwarded-host'] || req.headers.host;
      let originHost;
      try { originHost = new URL(origin).host; } catch { /* Invalid origins are refused. */ }
      if ((!cli && (!originHost || originHost !== host)) || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) {
        send(res, 403, { error: cli ? 'Observe requires a JSON request.' : 'Observe requires a same-origin JSON request.' }); return true;
      }
      const chunks = []; let bytes = 0;
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        bytes += chunk.length;
        if (bytes > (machine ? policy.maximumMachineBodyBytes : policy.maximumBodyBytes)) {
          // Resume after iterator cleanup pauses the stream. Drain without
          // retaining rejected bytes so keep-alive can carry the next request.
          setImmediate(() => req.resume());
          send(res, 413, { error: 'Payload exceeds the configured request limit.' }); return true;
        }
        chunks.push(chunk);
      }
      let submission;
      try { submission = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
      catch { send(res, 400, { error: 'Payload must be valid JSON.' }); return true; }
      if (submission?.object !== 'capability' || submission?.operation !== 'observe' || typeof submission?.subject !== 'string') {
        send(res, 400, { error: 'A capability observe request is required.' }); return true;
      }
      // The API's default namespace is host data. Other identities pass through
      // unchanged to API admission; no selected namespace is silently guessed.
      subject = { capabilityId: submission.subject, namespaceId: submission.namespace ?? defaultNamespace };
      if (submission.namespace === defaultNamespace) delete submission.namespace;
      // Browser cookies and CLI bearers use the same identity-host session.
      // Validate it before admission and retain the run for that principal.
      // The API still receives only the host's machine credential.
      if (requireSession) {
        const checked = await validateSession(req, bearer);
        if (!checked.session) {
          const { status, disposition, clear } = checked.refusal;
          res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store',
            ...(clear && !cli ? { 'set-cookie': '__Host-sfx-session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0' } : {}) });
          const message = status === 401 ? (cli ? 'Sign in with sfx login.' : 'Sign in to observe: open /circuit/login.') : 'Sign-in is unavailable, so Observe is refused.';
          res.end(JSON.stringify({ disposition, error: cli ? { code: disposition, message } : message }));
          return true;
        }
        session = checked.session;
      }
      if (deliveries) {
        choice = await deliveries.prepare(submission, { target: route.explicit ? route.target : undefined,
          owner: session?.principalId ?? 'machine', key: req.headers['idempotency-key'] });
        endpoint = choice.endpoint;
      }
      body = JSON.stringify(submission);
    }
    const upstream = await fetch(endpoint.replace(/\/+$/, '') + '/v1/runs' + suffix + url.search, {
      method: req.method, body, redirect: 'error', signal: controller.signal,
      headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}),
        // The SDA API authenticates the host. Both clients scope retry keys
        // to the principal whose run is retained by the platform.
        ...(req.headers['idempotency-key'] ? { 'idempotency-key': session
          ? createHash('sha256').update(JSON.stringify([session.principalId, req.headers['idempotency-key']])).digest('hex')
          : req.headers['idempotency-key'] } : {}) }
    });
    if (upstream.headers.has('x-sfx-kernel-target')) res.setHeader('x-sfx-kernel-target', upstream.headers.get('x-sfx-kernel-target'));
    if ((session || deliveries) && req.method === 'POST') {
      // Admission responses are small JSON; read it to attribute the run to the principal.
      const text = await upstream.text();
      if (upstream.ok) {
        if (choice && upstream.headers.get('x-sfx-kernel-target') !== choice.target)
          throw Object.assign(new Error('Configured API delivered a different target'), { code: 'HOST_DELIVERY_MISMATCH' });
        const admitted = JSON.parse(text);
        const delivery = choice ? deliveries.admit(admitted.runId, choice) : undefined;
        if (machine) {
          deliveries.capture(admitted.runId, token);
          send(res, upstream.status, { ...admitted, delivery }); return true;
        }
        let attributed = false;
        try { attributed = attributeRun(JSON.parse(text)?.runId, session, subject); } catch { /* Refuse an unattributable admission body. */ }
        if (!attributed) { send(res, 502, { error: 'Run attribution unavailable. Check your runs before submitting again.' }); return true; }
        const runId = JSON.parse(text).runId;
        captureRun(runId, subject, session, { endpoint, token });
        // Both captures are asynchronous: the admission response never waits on them.
        const estateCapture = process.env.SFX_ESTATE_CAPTURE_DIR ? 'queued' : 'not-configured';
        captureEstateRun(runId, subject).catch(() => {});
        send(res, upstream.status, { ...JSON.parse(text), ...(delivery ? { delivery } : {}), evidencePersistence: evidenceConfigured() ? captureStatus(runId) : 'not-configured', estateCapture });
        return true;
      }
      res.writeHead(upstream.status, { 'content-type': upstream.headers.get('content-type') || 'application/json', 'cache-control': 'no-store' });
      res.end(text);
      return true;
    }
    if (req.method === 'GET' && /^\/[a-zA-Z0-9-]+$/.test(suffix) && upstream.ok) {
      const body = await upstream.json();
      send(res, upstream.status, { ...body, ...(deliveryRecord ? { delivery: deliveryRecord.delivery } : {}),
        evidencePersistence: machine && deliveryRecord ? (deliveryRecord.captureError ? 'failed' : 'capturing')
          : evidenceConfigured() ? captureStatus(suffix.slice(1)) : 'not-configured' }); return true;
    }
    res.writeHead(upstream.status, { 'content-type': upstream.headers.get('content-type') || 'application/json',
      'cache-control': 'no-store', 'x-accel-buffering': 'no' });
    if (upstream.body) await pipeline(Readable.fromWeb(upstream.body), res); else res.end();
  } catch (error) {
    if (!res.destroyed && !res.headersSent && /^(HOST_|INVALID_EVENT_CURSOR)/.test(error.code ?? '')) {
      const status = error.code === 'HOST_ADMISSION_CONFLICT' ? 409 : error.code === 'INVALID_EVENT_CURSOR' ? 400 : 503;
      send(res, status, { error: { code: error.code, message: error.code + ': platform delivery unavailable (X14).' } });
    } else if (!res.destroyed) {
      if (!res.headersSent) send(res, 502, { error: 'SDA API connection interrupted. Check the run before submitting again.' });
      else res.destroy();
    }
  } finally { clearTimeout(timeout); }
  return true;
}
