// User-initiated fullscreen is the only renderer permission the packaged UI
// needs. Keep automatic fullscreen, device access and other origins denied.
export function permitsFullscreen(origin, topUrl, permission, requestingUrl) {
  if (permission !== 'fullscreen' || topUrl !== origin + '/') return false;
  try { return new URL(requestingUrl).origin === origin; } catch { return false; }
}

// The only download is a file the packaged UI makes itself, as a blob of its
// own origin (a run's evidence, an estate playback export), saved where the
// reader chooses. Every other download is refused.
export function savesDownload(origin, url) {
  return typeof url === 'string' && url.startsWith('blob:' + origin + '/');
}
