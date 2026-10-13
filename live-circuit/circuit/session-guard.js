// Mounted only by the protected page host. Server authorization remains the
// access boundary; this also removes stale private views after session end.
import { loginLocation } from './access-policy.mjs';
let timer, checking = false, stopped = false;
async function check() {
  if (checking || stopped) return;
  checking = true; clearTimeout(timer);
  try {
    const response = await fetch('/api/circuit/v1/session', { credentials: 'same-origin', redirect: 'error', cache: 'no-store' });
    const state = response.ok ? await response.json() : null;
    if (!state?.authenticated) {
      stopped = true;
      document.querySelector('main')?.replaceChildren();
      location.replace(loginLocation(location.pathname + location.search)); return;
    }
    timer = setTimeout(check, Math.max(250, Math.min(15000, Date.parse(state.expiresAt) - Date.now())));
  } catch {
    // A transient connection failure grants no new data access. Server streams
    // fail closed; retry the status check without repeating any mutation.
    timer = setTimeout(check, 5000);
  } finally { checking = false; }
}
window.addEventListener('focus', check);
window.addEventListener('pageshow', () => { stopped = false; void check(); });
window.addEventListener('pagehide', () => { stopped = true; clearTimeout(timer); });
await check();
