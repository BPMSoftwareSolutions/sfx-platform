// Mounted only by the protected page host. Server authorization remains the
// access boundary; this also removes stale private views after session end.
import { loginLocation } from './access-policy.mjs';
let timer, expiryTimer, checking = false, stopped = false;
function ended() {
  stopped = true;
  clearTimeout(timer); clearTimeout(expiryTimer);
  document.querySelector('main')?.replaceChildren();
  location.replace(loginLocation(location.pathname + location.search));
}
async function check() {
  if (checking || stopped) return;
  checking = true; clearTimeout(timer);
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
    timer = setTimeout(check, 15000);
  } catch {
    // A transient connection failure grants no new data access. Server streams
    // fail closed; retry the status check without repeating any mutation.
    if (!stopped) timer = setTimeout(check, 5000);
  } finally { checking = false; }
}
window.addEventListener('focus', check);
window.addEventListener('pageshow', () => { stopped = false; void check(); });
window.addEventListener('pagehide', () => { stopped = true; clearTimeout(timer); });
await check();
