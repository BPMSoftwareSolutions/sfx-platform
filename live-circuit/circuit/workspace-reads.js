// The workspace reads a page has received, kept in this browser for a while, so that the console and the capability
// experience read each once. Both pages call keepReads as they load: from then on each workspace read the page receives
// (a GET under /workspace/ answered 200) is copied into the origin's Cache Storage with when it was asked and when it
// arrived, and an event stream that reaches its end frame is kept as the records it carried. The page gets the response
// it asked for, unchanged. A copy is kept for the time the caller names and no longer. A sign-in or sign-out, through
// a kept page or through forgetReads, and any workspace read refused for the session (401) forget every copy. The
// desktop's browser session lives in memory for the app's life, so there the copies never reach the disk.
// Which copy may stand for a read is the caller's to decide (experience.js reuses only reads that cannot have changed).
//   keepReads(keep): keep, in milliseconds, how long a copy is kept
//   keptRead(path) → { sent, at, body } | null: a read's copy, when it was asked and when it arrived, and its body; a
//     kept stream's body is { events, gap }: the records it carried in order, and whether it said a gap
//   forgetReads(): forget every copy
import { readEventStream } from './observe-panel.js';

const STORE = 'sfx-workspace-reads', SENT = 'x-sfx-read-sent', AT = 'x-sfx-read-at';
// A read's key: its path, its query in one order, so that the same read asked two ways is one.
const keyOf = path => { const u = new URL(path, location.href); u.searchParams.sort(); return u.pathname + u.search; };
const usable = () => typeof caches !== 'undefined';
let keeping = false, kept = 0;

export function forgetReads() { return usable() ? caches.delete(STORE).catch(() => false) : Promise.resolve(false); }

export function keepReads(keep) {
  if (keeping || !usable()) return;
  keeping = true; kept = keep;
  const plain = globalThis.fetch.bind(globalThis);
  globalThis.fetch = async (input, init) => {
    const sent = new Date().toISOString(), response = await plain(input, init);
    try {
      const request = input instanceof Request ? input : null;
      const method = String(init?.method ?? request?.method ?? 'GET').toUpperCase();
      const url = new URL(request ? request.url : String(input), location.href);
      if (url.origin !== location.origin || !url.pathname.startsWith('/workspace/')) return response;
      if (response.status === 401 || (method !== 'GET' && /^\/workspace\/session(\/|$)/.test(url.pathname))) void forgetReads();
      else if (method === 'GET' && response.status === 200) {
        const copy = response.clone();
        void (/event-stream/i.test(response.headers.get('content-type') ?? '') ? keepStream(url, sent, copy) : store(url, sent, copy.text())).catch(() => {});
      }
    } catch { /* a copy not kept is read again */ }
    return response;
  };
  void prune().catch(() => {});
}

async function store(url, sent, text) {
  const body = await text;
  await (await caches.open(STORE)).put(keyOf(url.pathname + url.search),
    new Response(body, { headers: { 'content-type': 'application/json', [SENT]: sent, [AT]: new Date().toISOString() } }));
}
// A stream is kept once it has reached its end frame, as the records it carried; one cut off is not kept.
async function keepStream(url, sent, copy) {
  const events = []; let end = false, gap = false;
  await readEventStream(copy, (kind, event) => { if (kind === 'end') end = true; else if (kind === 'gap') gap = true; else events.push(event); });
  if (end) await store(url, sent, JSON.stringify({ events, gap }));
}

const fresh = copy => Date.now() - Date.parse(copy?.headers.get(AT) ?? '') <= kept;
async function prune() {
  const cache = await caches.open(STORE);
  for (const request of await cache.keys()) if (!fresh(await cache.match(request))) await cache.delete(request);
}

export async function keptRead(path) {
  if (!keeping) return null;
  try {
    const copy = await (await caches.open(STORE)).match(keyOf(path));
    return copy && fresh(copy) ? { sent: copy.headers.get(SENT), at: copy.headers.get(AT), body: await copy.json() } : null;
  } catch { return null; }
}
