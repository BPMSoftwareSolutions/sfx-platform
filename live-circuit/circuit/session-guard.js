// Mounted only by the protected page host. Server authorization remains the
// access boundary; this also removes stale private views after session end.
import { loginLocation } from './access-policy.mjs';
// A session that has run out ends here on time, and every read is refused without one, so the server is asked again only once a minute, and
// only by a page the person is looking at: one behind another asks when it is looked at again.
const EVERY = 60000;
let timer, expiryTimer, checking = false, stopped = false, asked = 0;
function ended() {
  stopped = true;
  clearTimeout(timer); clearTimeout(expiryTimer);
  document.querySelector('main')?.replaceChildren();
  location.replace(loginLocation(location.pathname + location.search));
}
async function check() {
  if (checking || stopped) return;
  checking = true; asked = Date.now(); clearTimeout(timer);
  try {
    const response = await fetch('/workspace/session', { credentials: 'same-origin', redirect: 'error', cache: 'no-store' });
    if (stopped) return;
    if (response.status === 401) return ended();
    if (!response.ok) throw new Error('SESSION_CHECK_UNAVAILABLE');
    const state = await response.json();
    if (stopped) return;
    if (state.authenticated === false) return ended();
    const remaining = Date.parse(state.expiresAt) - Date.now();
    if (state.authenticated !== true || !Number.isFinite(remaining)) throw new Error('SESSION_CHECK_INVALID');
    if (remaining <= 0) return ended();
    clearTimeout(expiryTimer);
    expiryTimer = setTimeout(ended, remaining);
    timer = setTimeout(due, EVERY);
  } catch {
    // A transient connection failure grants no new data access. Server streams
    // fail closed; retry the status check without repeating any mutation.
    if (!stopped) timer = setTimeout(due, 5000);
  } finally { checking = false; }
}
function due() { if (document.hidden) asked = 0; else void check(); }
/** Looked at again: asked where the last answer is as old as that. */
const seen = () => { if (!document.hidden && Date.now() - asked >= EVERY) void check(); };
window.addEventListener('focus', seen);
document.addEventListener('visibilitychange', seen);
window.addEventListener('pageshow', () => { stopped = false; void check(); });
window.addEventListener('pagehide', () => { stopped = true; clearTimeout(timer); });
// The server checked the session before it sent this page, and refuses every read without one, so the page doesn't wait for this first check.
void check();
