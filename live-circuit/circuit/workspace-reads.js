// Short-lived JSON copies for reopening a retained run. Switching views uses the mounted session directly.
// Session changes and unauthorized responses discard the copies. Streams are consumed once by the observer.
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
      else if (method === 'GET' && response.status === 200 && /^\/workspace\/(runs|circuits)\//.test(url.pathname)
          && !/event-stream/i.test(response.headers.get('content-type') ?? '')) {
        void store(url, sent, response.clone().text()).catch(() => {});
      }
    } catch { /* a copy not kept is read again */ }
    return response;
  };
  void prune().catch(() => {});
}

async function store(url, sent, text) {
  const body = await text;
  // Reopening a run must see the corrected declaration under its ordinary read address.
  if (/^\/workspace\/circuits\/[^/]+\/(scenario|details)$/.test(url.pathname)) url.searchParams.delete('refresh');
  await (await caches.open(STORE)).put(keyOf(url.pathname + url.search),
    new Response(body, { headers: { 'content-type': 'application/json', [SENT]: sent, [AT]: new Date().toISOString() } }));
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
