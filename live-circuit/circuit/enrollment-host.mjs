// Platform adapter to the existing operator-authorized enrollment ingress.
// A user session identifies a browser; only the existing machine credential
// can admit that particular session. No user role or identity schema is added.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { sameOriginJson, validateSession, sessionCookie, onSessionEnded } from './identity-session.mjs';

const prefix = '/api/operator/v1/';
const contractId = 'ide-enrollment-result.v1';
const outcomes = new Map([[201, 'ENROLLED'], [409, 'ALREADY_ENROLLED'], [422, 'ENROLLMENT_REJECTED'], [503, 'IDENTITY_UNAVAILABLE']]);
const digest = value => createHash('sha256').update(value).digest();
const send = (res, status, disposition, extra = {}) => {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(JSON.stringify({ disposition, ...extra }));
};
async function input(req, limit = 8192) {
  const chunks = []; let size = 0;
  const deadline = setTimeout(() => req.destroy(), 10000); deadline.unref();
  try {
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      size += chunk.length;
      if (size > limit) return null;
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch { return null; }
  finally { clearTimeout(deadline); for (const chunk of chunks) chunk.fill(0); }
}
const exact = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
export function validEnrollment(value) {
  return exact(value, ['identifier', 'password']) && typeof value.identifier === 'string' &&
    value.identifier.length <= 254 && value.identifier.trim().length > 0 && !/[\x00-\x1f\x7f-\x9f]/.test(value.identifier) &&
    typeof value.password === 'string' && value.password.length >= 12 && value.password.length <= 1024 && !value.password.includes('\0');
}
function configuredEndpoint(value) {
  try {
    const url = new URL(value);
    if (url.username || url.password || url.search || url.hash || url.pathname !== '/' ||
      !(url.protocol === 'https:' || url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) return null;
    return url.origin;
  } catch { return null; }
}

export function createEnrollmentHost({ endpoint = process.env.SFX_IDENTITY_ENDPOINT, token = process.env.SDA_API_TOKEN,
  request = fetch, now = Date.now, timeoutMilliseconds = 120000 } = {}) {
  const upstream = configuredEndpoint(endpoint), machineHash = token ? digest(token) : null;
  const pending = new Map(), grants = new Map(), rates = new Map(), enrolling = new Set();
  let active = 0;
  const ready = Boolean(upstream && machineHash);
  function prune() {
    for (const [key, value] of pending) if (value.expires <= now()) { value.off(); pending.delete(key); }
    for (const [key, value] of grants) if (value.expires <= now()) { value.off(); grants.delete(key); }
    for (const [key, value] of rates) if (value.until <= now()) rates.delete(key);
  }
  function allowed(key, max) {
    prune();
    const entry = rates.get(key) ?? { until: now() + 60000, count: 0 };
    if (rates.size >= 512 && !rates.has(key)) return false;
    rates.set(key, entry); return ++entry.count <= max;
  }
  function authorized(session) {
    prune();
    const grant = grants.get(session.sessionId);
    return Boolean(grant && grant.principalId === session.principalId && grant.expires > now());
  }
  async function handle(req, res, url) {
    if (!url.pathname.startsWith(prefix)) return false;
    const route = url.pathname.slice(prefix.length);
    if (route === 'admission/authorize' && req.method === 'POST') {
      // This endpoint is for the operator CLI. It never accepts a cookie or
      // browser request, nor treats a user bearer as machine authority.
      const bearer = /^Bearer (\S{1,4096})$/.exec(req.headers.authorization ?? '')?.[1];
      if (!machineHash || !bearer || !timingSafeEqual(machineHash, digest(bearer)) || req.headers.origin || req.headers['sec-fetch-site'] || req.headers.cookie) {
        send(res, 401, 'OPERATOR_AUTHORIZATION_REQUIRED'); return true;
      }
      if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) { send(res, 400, 'ADMISSION_INPUT_INVALID'); return true; }
      if (!allowed('machine', 30)) { send(res, 429, 'THROTTLED'); return true; }
      const value = await input(req, 1024);
      if (!exact(value, ['requestId']) || !/^[a-f0-9]{48}$/.test(value.requestId)) { send(res, 400, 'ADMISSION_INPUT_INVALID'); return true; }
      const entry = pending.get(value.requestId);
      if (!entry) { send(res, 409, 'ADMISSION_EXPIRED'); return true; }
      if (grants.size >= 128 && !grants.has(entry.sessionId)) { send(res, 429, 'THROTTLED'); return true; }
      pending.delete(value.requestId); entry.off();
      // Bound to the already validated browser session and principal, and
      // never lasting beyond that session's expiry. This is host admission.
      const expires = Math.min(now() + 10 * 60000, entry.sessionExpires);
      const off = onSessionEnded(entry.bearer, () => { grants.delete(entry.sessionId); off(); });
      grants.get(entry.sessionId)?.off();
      grants.set(entry.sessionId, { principalId: entry.principalId, expires, off });
      send(res, 200, 'OPERATOR_ADMITTED', { expiresAt: new Date(expires).toISOString() }); return true;
    }
    const checked = await validateSession(req);
    if (!checked.session) { send(res, checked.refusal.status, checked.refusal.disposition); return true; }
    const session = checked.session;
    if (req.method === 'POST' && !sameOriginJson(req)) { send(res, 403, 'SAME_ORIGIN_JSON_REQUIRED'); return true; }
    if (route === 'admission' && req.method === 'GET') {
      send(res, 200, authorized(session) ? 'OPERATOR_ADMITTED' : 'OPERATOR_AUTHORIZATION_REQUIRED', { configured: ready }); return true;
    }
    if (route === 'admission' && req.method === 'POST') {
      if (!ready) { send(res, 503, 'ENROLLMENT_NOT_CONFIGURED'); return true; }
      if (!allowed(session.sessionId, 5) || pending.size >= 64) { send(res, 429, 'THROTTLED'); return true; }
      if (!exact(await input(req, 256), [])) { send(res, 400, 'ADMISSION_INPUT_INVALID'); return true; }
      for (const [id, entry] of pending) if (entry.sessionId === session.sessionId) { entry.off(); pending.delete(id); }
      const requestId = randomBytes(24).toString('hex'), expires = now() + 5 * 60000;
      const bearer = sessionCookie(req);
      const off = onSessionEnded(bearer, () => { pending.delete(requestId); off(); });
      pending.set(requestId, { sessionId: session.sessionId, principalId: session.principalId,
        sessionExpires: Date.parse(session.expiresAt), expires, bearer, off });
      send(res, 201, 'OPERATOR_AUTHORIZATION_REQUIRED', { requestId, expiresAt: new Date(expires).toISOString() }); return true;
    }
    if (route === 'admission/end' && req.method === 'POST') {
      grants.get(session.sessionId)?.off(); grants.delete(session.sessionId);
      for (const [id, entry] of pending) if (entry.sessionId === session.sessionId) { entry.off(); pending.delete(id); }
      send(res, 200, 'OPERATOR_ENDED'); return true;
    }
    if (route !== 'enrollment' || req.method !== 'POST') { send(res, 405, 'UNSUPPORTED_OPERATOR_OPERATION'); return true; }
    if (!authorized(session)) { send(res, 403, 'OPERATOR_AUTHORIZATION_REQUIRED'); return true; }
    if (!ready) { send(res, 503, 'ENROLLMENT_NOT_CONFIGURED'); return true; }
    if (enrolling.has(session.sessionId)) { send(res, 409, 'ENROLLMENT_PENDING'); return true; }
    if (!allowed('enroll:' + session.sessionId, 10) || active >= 4) { send(res, 429, 'THROTTLED'); return true; }
    enrolling.add(session.sessionId); active++;
    let value;
    try {
      value = await input(req);
      if (!validEnrollment(value)) { send(res, 400, 'ENROLLMENT_INPUT_INVALID'); return true; }
      if (!authorized(session)) { send(res, 403, 'OPERATOR_AUTHORIZATION_REQUIRED'); return true; }
      const body = JSON.stringify({ identifier: value.identifier, password: value.password }); value.password = '';
      const response = await request(upstream + '/auth/v1/enroll', { method: 'POST', redirect: 'error',
        signal: AbortSignal.timeout(timeoutMilliseconds), headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body });
      // Never forward an upstream body: only the declared, matched outcome.
      let data = null;
      const chunks = []; let bytes = 0;
      for await (const chunk of response.body ?? []) {
        bytes += chunk.length; if (bytes > 4096) throw new Error('RESPONSE_BOUND'); chunks.push(chunk);
      }
      try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { /* ingress refusals can be empty */ }
      const disposition = outcomes.get(response.status);
      if (disposition && exact(data, ['contractId', 'disposition']) && data.contractId === contractId && data.disposition === disposition)
        send(res, response.status, disposition, { contractId });
      else if ([400, 401, 429].includes(response.status)) send(res, response.status, { 400: 'ENROLLMENT_INPUT_INVALID', 401: 'OPERATOR_AUTHORIZATION_REQUIRED', 429: 'THROTTLED' }[response.status]);
      else send(res, 502, 'ENROLLMENT_UNCONFIRMED');
    } catch { send(res, 502, 'ENROLLMENT_UNCONFIRMED'); }
    finally { if (value && typeof value === 'object') value.password = ''; active--; enrolling.delete(session.sessionId); }
    return true;
  }
  return { handle, authorized };
}
