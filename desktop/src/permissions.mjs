import { pageAllowed } from './addresses.mjs';
// The renderer permissions the packaged pages need, asked by one of the app's own pages at its address: user-initiated
// fullscreen, and writing to the clipboard (Copy link). Keep automatic fullscreen, reading the clipboard, device access
// and other origins denied.
const PERMITTED = new Set(['fullscreen', 'clipboard-sanitized-write']);
export function permits(origin, topUrl, permission, requestingUrl) {
  if (!PERMITTED.has(permission) || !pageAllowed(origin, topUrl)) return false;
  try { return new URL(requestingUrl).origin === origin; } catch { return false; }
}

// The screen capture the frontend kernel's `capture` host asks for, answered by the operating system's own picker: the
// person chooses which screen or window, and the client chooses nothing. Only one of the app's own pages may ask, and
// only for video. A frame of another origin, or none, is refused.
export function capturesScreen(origin, frameUrl) {
  return pageAllowed(origin, frameUrl);
}

// The only download is a file a packaged page makes itself, as a blob of its
// own origin (a run's evidence, an estate playback export, a PDF), saved where the
// reader chooses. Every other download is refused.
export function savesDownload(origin, url) {
  return typeof url === 'string' && url.startsWith('blob:' + origin + '/');
}
