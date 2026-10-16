import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

// Observe the actual renderer input and HTTP requests without replacing them.
// Keep credentials, arbitrary headers, query strings and request bodies out.
export async function observeObjectiveInput({ page, estate, directory }) {
  const records = [], pending = new Set(), requests = new Map();
  await estate.locator('body').evaluate(() => {
    const events = [];
    const listener = event => {
      if ((event.type === 'click' && event.target.closest?.('#estate-objective-run')) ||
          (event.type === 'submit' && event.target.id === 'estate-objective-form')) {
        events.push({ type: event.type, at: new Date().toISOString(), trusted: event.isTrusted, detail: event.detail });
      }
    };
    document.addEventListener('click', listener, true); document.addEventListener('submit', listener, true);
    window.estateInputEvidence = { events, stop: () => { document.removeEventListener('click', listener, true); document.removeEventListener('submit', listener, true); return events; } };
  });
  const onRequest = request => {
    if (request.method() !== 'POST' || new URL(request.url()).pathname !== '/api/circuit/v1/runs') return;
    let subject; try { subject = request.postDataJSON()?.subject; } catch {}
    const row = { at: new Date().toISOString(), subject, framePath: new URL(request.frame().url()).pathname,
      keyDigest: createHash('sha256').update(request.headers()['idempotency-key'] ?? '').digest('hex') };
    requests.set(request, row); records.push(row);
  };
  const onResponse = response => {
    const row = requests.get(response.request()); if (!row) return;
    row.status = response.status();
    const job = response.json().then(body => { if (/^[0-9a-f-]{36}$/i.test(body.runId ?? '')) row.runId = body.runId; }).catch(() => {}).finally(() => pending.delete(job));
    pending.add(job);
  };
  page.on('request', onRequest); page.on('response', onResponse);
  return { records, async stop() {
    page.off('request', onRequest); page.off('response', onResponse); await Promise.all(pending);
    const events = await estate.locator('body').evaluate(() => window.estateInputEvidence?.stop() ?? []).catch(() => []);
    const result = { events, requests: records };
    await writeFile(path.join(directory, 'objective-input.json'), JSON.stringify(result, null, 2) + '\n');
    return result;
  } };
}
