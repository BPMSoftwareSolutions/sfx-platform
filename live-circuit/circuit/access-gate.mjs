import { validateSession, sessionCookie, expiredCookie, onSessionEnded } from './identity-session.mjs';
import { loginLocation } from './access-policy.mjs';

export async function requireCircuitSession(req, res, { page = false } = {}) {
  const checked = await validateSession(req);
  if (checked.session) return checked.session;
  const { status, disposition, clear } = checked.refusal;
  const headers = { 'cache-control': 'no-store', ...(clear ? { 'set-cookie': expiredCookie() } : {}) };
  if (page && status === 401) { res.writeHead(303, { ...headers, location: loginLocation(req.url) }).end(); return null; }
  res.writeHead(status, { ...headers, 'content-type': 'application/json' });
  res.end(JSON.stringify({ disposition }));
  return null;
}

// End open responses at expiry, immediately on local logout/replacement, and
// when identity validation fails. Global observation also validates each batch
// before delivering it. No session validation cache grants access to a read.
export function guardSessionStream(req, res, session, bearer = sessionCookie(req)) {
  const end = () => { if (!res.destroyed) res.end(); };
  const off = onSessionEnded(bearer, end);
  const expiry = setTimeout(end, Math.max(0, Math.min(2147483647, Date.parse(session.expiresAt) - Date.now())));
  let checking = false;
  const interval = setInterval(async () => {
    if (checking) return;
    checking = true;
    try { if (!(await validateSession(req, bearer)).session) end(); }
    finally { checking = false; }
  }, 5000);
  expiry.unref(); interval.unref();
  res.once('close', () => { clearTimeout(expiry); clearInterval(interval); off(); });
}
