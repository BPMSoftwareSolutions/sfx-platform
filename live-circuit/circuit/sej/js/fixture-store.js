// @ts-check
// One collection per signed-in person. Each change set includes every board
// touched by Apply. Preserve unrelated rows, even from a later device read.
import { canonical } from './declaration.js';

const url = '/workspace/fixture-drafts', path = 'explorer-v1', contractId = 'explorer-fixture-drafts.v1';
const options = /** @type {const} */ ({ credentials: 'same-origin', cache: 'no-store', redirect: 'error' });
const limit = 8 * 1024 * 1024;

/** @param {any[]} drafts */
async function pack(drafts) {
  const body = new Blob([JSON.stringify({ contractId, drafts })]);
  const bytes = new Uint8Array(await new Response(body.stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  if (bytes.length > limit) throw Error();
  let binary = '';
  for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(binary);
}

/** @param {typeof fetch} send @returns {Promise<Map<string,any>>} */
async function read(send) {
  const response = await send(url, { ...options, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw Error();
  const data = await response.json();
  if (data?.contractId !== 'fixture-draft.v1' || data.path !== path) throw Error();
  const rows = new Map();
  if (data.kept === null) return rows;
  const content = data.kept?.content;
  if (typeof content !== 'string' || content.length > 11184812) throw Error();
  const bytes = Uint8Array.from(atob(content), c => c.charCodeAt(0));
  const body = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const doc = await new Response(body).json();
  if (doc?.contractId !== contractId || !Array.isArray(doc.drafts)) throw Error();
  for (const row of doc.drafts) {
    if (!row?.id || typeof row.id !== 'string' || typeof row.board !== 'string' || rows.has(row.id) ||
        !(row.evidence || row.fixture || row.fromRun)) throw Error();
    rows.set(row.id, row);
  }
  return rows;
}

/** @param {typeof fetch} [send] */
export function fixtureStore(send = (...args) => fetch(...args)) {
  /** @type {Promise<Map<string,any>> | undefined} */ let initial;
  /** @type {Map<string,any>} */ let known = new Map();
  /** @type {Map<string,any>} */ const pending = new Map();
  const changes = new EventTarget();
  let saving = false, failed = false;
  const tell = () => changes.dispatchEvent(new Event('change'));
  /** @param {BeforeUnloadEvent} e */
  const warn = e => { e.preventDefault(); e.returnValue = true; };
  async function load() {
    initial ??= read(send).then(rows => known = rows).catch(error => { initial = undefined; throw error; });
    await initial;
    const rows = new Map(known);
    for (const [id, row] of pending) row ? rows.set(id, row) : rows.delete(id);
    return [...rows.values()];
  }
  async function write() {
    await load();
    const rows = await read(send), batch = new Map(pending);
    let dirty = false;
    for (const [id, row] of batch) {
      if (canonical(rows.get(id)) === canonical(row)) continue;
      if (canonical(rows.get(id)) !== canonical(known.get(id))) throw Error();
      dirty = true;
      row ? rows.set(id, row) : rows.delete(id);
    }
    if (dirty) {
      const body = JSON.stringify({ path, content: await pack([...rows.values()]) });
      const response = await send(url, { ...options, method: 'POST', headers: { 'Content-Type': 'application/json' },
        body, signal: AbortSignal.timeout(60000) });
      if (!response.ok) throw Error();
      const receipt = await response.json();
      if (receipt?.contractId !== 'fixture-draft-kept.v1' || receipt.path !== path) throw Error();
      const verified = await read(send);
      for (const [id, row] of batch) if (canonical(verified.get(id)) !== canonical(row)) throw Error();
    }
    for (const [id, row] of batch) {
      row ? known.set(id, row) : known.delete(id);
      if (pending.get(id) === row) pending.delete(id);
    }
  }
  async function flush() {
    if (saving || !pending.size) return;
    saving = true;
    failed = false;
    tell();
    try {
      while (pending.size) {
        if (globalThis.navigator?.locks) await navigator.locks.request('explorer-fixture-drafts', write);
        else await write();
      }
      globalThis.removeEventListener?.('beforeunload', warn);
    } catch { failed = true; }
    finally { saving = false; tell(); }
  }
  return {
    load, flush,
    get status() { return failed ? 'unsaved' : saving ? 'saving' : 'saved'; },
    /** @param {any[]} rows @param {string[]} [remove] */
    change(rows, remove = []) {
      for (const row of rows) pending.set(row.id, row);
      for (const id of remove) pending.set(id, null);
      if (pending.size) globalThis.addEventListener?.('beforeunload', warn);
      return flush();
    },
    /** @param {()=>void} fn @param {AbortSignal} signal */
    watch(fn, signal) { changes.addEventListener('change', fn, { signal }); fn(); },
  };
}

// A direct fixture link can start reading the collection while the shared
// inspector modules load. All later reads and edits use this same store.
export const savedFixtures = fixtureStore();
