// User-initiated fullscreen is the only renderer permission the packaged UI
// needs. Keep automatic fullscreen, device access and other origins denied.
export function permitsFullscreen(origin, topUrl, permission, requestingUrl) {
  if (permission !== 'fullscreen' || topUrl !== origin + '/') return false;
  try { return new URL(requestingUrl).origin === origin; } catch { return false; }
}
