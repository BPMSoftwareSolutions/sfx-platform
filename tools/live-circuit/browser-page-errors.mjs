// Retain where/when a page failed, but redact only at publication time: a
// session credential may become known after the browser first emits an error.
export function recordBrowserPageErrors(page, phase) {
  let count = 0;
  const records = [];
  page.on('pageerror', error => {
    count++;
    if (records.length >= 10) return;
    let path = '';
    try { path = new URL(page.url()).pathname; } catch {}
    records.push({ at: new Date().toISOString(), phase: phase() ?? 'Opening browser', path,
      name: error.name, message: error.message, stack: error.stack ?? '' });
  });
  return {
    get count() { return count; },
    snapshot(redact) { return records.map(record => Object.fromEntries(Object.entries(record).map(([key, value]) => [key, redact(value)]))); },
  };
}
