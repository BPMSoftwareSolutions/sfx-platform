// Presentation preferences only; no credentials, captured evidence or objectives.
const key = 'sidefx.estate-session-view.v1';
export function sessionViewScope(session) {
  return session?.principalId && session?.sessionId ? JSON.stringify([session.principalId, session.sessionId]) : null;
}
export function normalizeEstateView(value = {}) {
  const text = v => typeof v === 'string' && v.length <= 4096 ? v : '';
  const camera = value.canvas?.camera ?? {};
  return {
    activity: ['running', 'invoked', 'all'].includes(value.activity) ? value.activity : 'running',
    search: text(value.search), declared: value.declared !== false, observed: value.observed !== false, grouping: value.grouping === true,
    window: ['15', '60'].includes(value.window) ? value.window : '15',
    view: value.view === 'paged' ? 'paged' : 'linear', layout: value.layout === 'separate' ? 'separate' : 'combined',
    canvas: {
      defaultView: value.canvas?.defaultView === 'trace' ? 'trace' : 'compact',
      camera: { fitted: camera.fitted !== false, scale: Number.isFinite(camera.scale) ? Math.max(.05, Math.min(8, camera.scale)) : 1,
        x: Number.isFinite(camera.x) ? Math.max(-1e6, Math.min(1e6, camera.x)) : 16, y: Number.isFinite(camera.y) ? Math.max(-1e6, Math.min(1e6, camera.y)) : 24 },
      choices: Array.isArray(value.canvas?.choices) ? value.canvas.choices.slice(0, 500).filter(v => Array.isArray(v) && text(v[0])).map(([id, choice]) =>
        [text(id), { ...(typeof choice?.expanded === 'boolean' ? { expanded: choice.expanded } : {}), execution: text(choice?.execution) }]) : []
    }
  };
}
export function readEstateView(storage, session) {
  try {
    const scope = sessionViewScope(session), saved = JSON.parse(storage.getItem(key) ?? 'null');
    if (!scope || saved?.scope !== scope) { storage.removeItem(key); return null; }
    return normalizeEstateView(saved.view);
  } catch { return null; }
}
export function writeEstateView(storage, session, view) {
  try {
    const scope = sessionViewScope(session); if (!scope) return;
    const value = JSON.stringify({ scope, view: normalizeEstateView(view) });
    if (storage.getItem(key) !== value) storage.setItem(key, value);
  } catch { /* Private browsing/quota limits do not block the live feed. */ }
}
export function clearEstateView(storage) { try { storage.removeItem(key); } catch { /* Storage can be disabled. */ } }
