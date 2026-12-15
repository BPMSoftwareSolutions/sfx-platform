// @ts-check
// Console files share the single-file conversion and the caller's kept documents.
// Only an explicit action starts a queue. No browser checkpoint decides completion.
import { sha256 } from '../../sej/js/declaration.js';
import { unpackOf } from './kept.js';

/** A gap in the module can coexist with a working helper. A diagnostic with no
 * usable circuit is a failed conversion, even when it was saved. @param {any} doc */
export function writingOf(doc) {
  const usable = (/** @type {string} */ id) => {
    const src = doc.sources?.[id];
    return src?.id === id && src.steps?.length && !src.unread?.length &&
      src.outcomes?.some((/** @type {any} */ o) => o.classification === 'success') &&
      !doc.holes?.some((/** @type {any} */ h) => h.source === id);
  };
  if (!Array.isArray(doc.order) || !doc.order.some(usable)) return 'failed';
  if (doc.holes?.length !== 0 || doc.unresolved?.length !== 0 || doc.whole !== doc.functions ||
      !doc.order.every(usable) || Object.values(doc.ports ?? {}).some(p => p.source && !usable(p.source))) return 'partial';
  return 'converted';
}

/** State of a rule writing, independent of installation and parity. @param {any} doc */
export function statusOf(doc) {
  if (doc?.running) return 'running';
  const state = doc?.kept?.state;
  if (doc?.failed || state === 'refused') return 'failed';
  if (state === 'unread' || state === 'absent') return 'unread';
  if (state === 'reading' || state === 'keeping') return state;
  if (doc?.stale) return 'stale';
  if (!doc?.sources) return 'code';
  if (state !== 'opened' && state !== 'kept') return 'failed';
  return writingOf(doc);
}

/** Prefer a named dependency to the many downstream expressions that went
 * unread. For a standalone failure group by syntax, never by source text.
 * @param {any} doc @returns {string[]} */
export function patternKeys(doc) {
  if (doc?.failed === 'INVALID_SEJ_SOURCE' && doc.run && !doc.order?.length &&
      ['opened','kept'].includes(doc.kept?.state)) return [doc.failed];
  if (!doc?.sources || !['partial','failed'].includes(statusOf(doc)) ||
      !['opened','kept'].includes(doc.kept?.state) || doc.failed) return [];
  const keys = new Set();
  for (const { dependency, reason } of doc.unresolved ?? []) {
    if (typeof dependency === 'string' && /^[\w./-]+$/.test(dependency) &&
        typeof reason === 'string' && /^[a-z ]+$/.test(reason)) keys.add(reason + ' · ' + dependency);
  }
  if (!keys.size) for (const { node } of doc.holes ?? [])
    if (typeof node === 'string' && /^[A-Za-z]+$/.test(node)) keys.add(node);
  return [...keys].sort();
}

/** A lesson is only valid for the complete reading that passed its checks.
 * @param {any} doc */
export function lessonOf(doc) {
  const saved = doc?.lesson, before = saved?.before, after = saved?.after;
  if (statusOf(doc) !== 'converted' || !before?.run || !after?.run || before.run === after.run ||
      !['failed','partial'].includes(before.state) || !Number.isInteger(before.revision) ||
      !Number.isInteger(after.revision) || before.revision > after.revision ||
      after.run !== doc.run || after.revision !== doc.revision || saved.digest !== doc.digest ||
      !Number.isInteger(saved.fixtures) || saved.circuits !== doc.order.length ||
      saved.fixtures < saved.circuits || !Array.isArray(saved.patterns)) return null;
  return saved;
}

/** The only memory is in caller-owned conversions. Examples rank retries,
 * never supply forms, change a rule or establish another file's result.
 * @param {{id:string}[]} files @param {any} documents */
export function repairGroups(files, documents) {
  /** @type {Map<string,{key:string,ids:string[],failed:number,partial:number,examples:string[]}>} */
  const groups = new Map();
  const group = (/** @type {string} */ key) => {
    if (!groups.has(key)) groups.set(key, { key, ids: [], failed: 0, partial: 0, examples: [] });
    return /** @type {NonNullable<ReturnType<typeof groups.get>>} */ (groups.get(key));
  };
  for (const { id } of files) {
    const doc = documents[id], state = statusOf(doc);
    if (state === 'converted') {
      const saved = lessonOf(doc);
      if (!saved) continue;
      for (const key of new Set(saved.patterns)) if (typeof key === 'string') group(key).examples.push(id);
    } else for (const key of patternKeys(doc)) {
      const g = group(key);
      g.ids.push(id);
      if (state === 'failed') g.failed++;
      else g.partial++;
    }
  }
  return [...groups.values()].filter(g => g.ids.length > 1 || g.examples.length)
    .sort((a,b) => Number(!!b.examples.length && !!b.ids.length) - Number(!!a.examples.length && !!a.ids.length)
      || b.ids.length - a.ids.length || a.key.localeCompare(b.key));
}

/** Never replace a saved answer on a transport or integrity failure.
 * @param {string} path @param {(url:string)=>Promise<any>} get
 * @param {(path:string)=>Promise<string|null>} source @param {(code:string)=>boolean} [absent] */
export async function readConversion(path, get, source, absent = () => false) {
  let received = false;
  try {
    const { status, body, code } = await get('/workspace/sej-conversions?' + new URLSearchParams({ path }));
    received = true;
    if (status !== 200 || body?.contractId !== 'sej-conversion.v1' || body.path !== path)
      return { kept: { state: absent(code) ? 'absent' : 'unread', code: code ?? (status === 200 ? 'INVALID_RESPONSE' : 'HTTP_' + status),
        unavailable: absent(code) || !status || [401,403,429].includes(status) || status >= 500 } };
    if (body.kept === null) return { kept: { state: 'none' } };
    const doc = await unpackOf(body.kept, path);
    const diagnostic = doc.failed === 'INVALID_SEJ_SOURCE' && doc.run && doc.run === doc.review?.runs?.rules &&
      !doc.order.length && !Object.keys(doc.sources).length && Number.isInteger(doc.revision) && doc.code === undefined;
    if ((!diagnostic && (typeof doc.code !== 'string' || doc.digest !== sha256(doc.code))) ||
        !Array.isArray(doc.holes) || !Array.isArray(doc.unresolved)) throw Error('KEPT_CONVERSION_INVALID');
    const codeNow = await source(path);
    if (codeNow == null) throw Error('FILE_UNREADABLE');
    if (diagnostic && sha256(codeNow) === doc.digest) doc.code = codeNow;
    if (codeNow !== doc.code) return { stale: true, kept: { state: 'stale', at: doc.keptAt } };
    return { ...doc, kept: { state: 'opened', at: doc.keptAt ?? null } };
  } catch (err) {
    return { kept: { state: 'unread', code: /** @type {Error} */ (err).message, unavailable: !received } };
  }
}

/** Drain admitted files on stop. Recheck identity after the read, before any run.
 * @param {any} state @param {{id:string}[]} files
 * @param {{current:()=>boolean, change:()=>void, read:(id:string)=>Promise<any>, convert:(id:string)=>Promise<void>, pattern?:string, eligible?:(doc:any)=>boolean}} actions */
export async function runBatch(state, files, { current, change, read, convert, pattern, eligible }) {
  if (state.running || !files.length) return;
  Object.assign(state, { running: true, stop: false, paused: null, total: files.length, done: 0, active: [], errors: {} });
  let next = 0;
  const proceed = () => !state.stop && current();
  async function worker() {
    while (next < files.length && proceed()) {
      const { id } = files[next++];
      state.active.push(id);
      change();
      try {
        const doc = await read(id);
        if (!proceed()) return;
        const status = statusOf(doc);
        if (status === 'unread') {
          state.errors[id] = doc.kept.code;
          if (doc.kept.unavailable) {
            state.paused = doc.kept.code;
            state.stop = true;
          }
        }
        else if (!['converted', 'running', 'keeping'].includes(status) &&
            (!pattern || patternKeys(doc).includes(pattern)) && (!eligible || eligible(doc))) await convert(id);
        state.done++;
      } catch (err) {
        state.errors[id] = /** @type {Error} */ (err).message;
        state.done++;
      } finally {
        state.active.splice(state.active.indexOf(id), 1);
        change();
      }
    }
  }
  try { await Promise.all(Array.from({ length: Math.min(3, files.length) }, worker)); }
  finally { state.running = false; change(); }
}
