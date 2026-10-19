// Circuit Host facade. Identity Host owns persistence and resource authorization.
// The adapter protocol is documented in docs/flight-service-integration.md.
import { validateSession, sessionCookie } from './identity-session.mjs';
import { evidenceRequest } from './evidence-store.mjs';
const prefix = '/api/circuit/v1/flights/';
export const flightReads = ['capabilities', 'plan.current', 'plan.revisions', 'flight.list', 'flight.detail', 'flight.observe', 'evaluation.read', 'review.history', 'write.status'];
export const flightWrites = ['flight.record', 'review.save', 'task.linkEvidence'];
const send = (res, status, body) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
export async function serveFlightApi(req, res, url, { session = validateSession, request = evidenceRequest } = {}) {
  if (!url.pathname.startsWith(prefix)) return false;
  const operation = url.pathname.slice(prefix.length);
  if (!(req.method === 'GET' && flightReads.includes(operation) || req.method === 'POST' && flightWrites.includes(operation))) { send(res, 405, { error: 'FLIGHT_OPERATION_UNSUPPORTED' }); return true; }
  try {
    const bearer = sessionCookie(req), checked = await session(req, bearer);
    if (!checked.session) { send(res, checked.refusal.status, { error: 'FLIGHT_SESSION_REQUIRED' }); return true; }
    let body;
    if (req.method === 'POST') {
      let origin; try { origin = new URL(req.headers.origin).host; } catch { /* Refuse absent origin. */ }
      if (origin !== (req.headers['x-forwarded-host'] || req.headers.host) || !origin || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) { send(res, 403, { error: 'FLIGHT_SAME_ORIGIN_REQUIRED' }); return true; }
      const chunks = []; let length = 0;
      for await (const chunk of req) { if ((length += chunk.length) > 65536) { send(res, 413, { error: 'FLIGHT_REQUEST_TOO_LARGE' }); return true; } chunks.push(chunk); }
      try { body = JSON.parse(Buffer.concat(chunks).toString()); } catch { send(res, 400, { error: 'FLIGHT_JSON_REQUIRED' }); return true; }
      if (!body || Array.isArray(body) || typeof body !== 'object' || ['principalId', 'actor', 'recordedBy', 'reviewer', 'memberships', 'runs'].some(k => k in body)) { send(res, 400, { error: 'FLIGHT_ACTOR_AND_MEMBERSHIP_ARE_HOST_OWNED' }); return true; }
      const key = req.headers['idempotency-key'];
      if (!/^[a-zA-Z0-9-]{16,128}$/.test(key ?? '')) { send(res, 400, { error: 'FLIGHT_IDEMPOTENCY_REQUIRED' }); return true; }
      body = { ...body, idempotencyKey: key };
      if (operation === 'flight.record' && (!['planId','agentId','reviewedPlanDigest'].every(k => typeof body[k] === 'string' && body[k].length > 0 && body[k].length <= 4096) || !Number.isSafeInteger(body.reviewedPlanRevision) || body.reviewedPlanRevision < 1)) { send(res, 400, { error: 'FLIGHT_REVIEWED_PLAN_REQUIRED' }); return true; }
    }
    const result = await request('/flights/' + operation + (req.method === 'GET' ? url.search : ''), { method: req.method, bearer, body });
    if (result?.contractId !== 'flight-service.v1' || result.principalId !== checked.session.principalId || result.operation !== operation) throw new Error('FLIGHT_SERVICE_CONTRACT_MISMATCH');
    send(res, 200, result);
  } catch (error) {
    const status = [400, 401, 403, 404, 409, 422].includes(error.status) ? error.status : 503;
    // Never substitute a local plan, recording, review or successful receipt.
    send(res, status, { error: status === 503 || status === 404 ? 'FLIGHT_SERVICE_UNAVAILABLE' : status === 409 ? 'FLIGHT_WRITE_CONFLICT' : 'FLIGHT_REQUEST_REFUSED',
      detail: status === 503 || status === 404 ? 'The hosted flight service is not available. Existing Estate monitoring remains available.' : 'The owner refused this operation. Refresh the saved revision before retrying.' });
  }
  return true;
}
