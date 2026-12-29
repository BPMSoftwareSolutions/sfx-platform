// @ts-check
/**
 * The page's interface contracts, held as it runs (frontend/contracts/interface): what the engineer's press asks, what a provider answers,
 * and what the press came to. Each contract is loaded when it is first needed and kept, so opening the page reads none of them.
 *
 *   holding({ files, loaded, read, told })   one page's holding of its contracts:
 *     request(doc)          a request that doesn't hold stops its press before anything is admitted: { ok, says }
 *     answer(id, doc)       the answer, or a throw that names its code, so it is never drawn
 *     read(reply)           a read's reply, its body held by the contract it names
 *     command(id, receipt)  a command's receipt: an answer that doesn't hold names its code and its run, and is never offered to be sent
 *                           again; one that still says it was kept stays kept
 *     outcome(doc)          what a press came to. One that doesn't hold is told, and changes nothing the engineer sees
 *     ends(work, compose)   the same work, its outcome composed and held once it ends either way
 *     look(what, key, compose)   what a look asked and showed. A look admits nothing, so nothing waits for it: it is held once drawn, and
 *                           again only when its key changes, never on a repaint
 *
 * A contract that can't be loaded holds nothing up: the page goes on as its own checks allow, and asks for the contract again the next time.
 * The composers below are pure: each writes the request or the outcome of one feature from what the page already knows.
 */
import { problems, inlined, unknown } from '../../contract-check.js';
// Whether a document holds, and what is said when it doesn't: SEJ, compiled from data/interface/hold-document.v1.feature.
import { heldDocument } from './held-document.js';

/** What departs is said in the console, by its places alone. @param {any} h a held-document.v1 */
export const told = (h) => console.error(h.code, h.contract, h.places.join(' '));
/** What an agent command writes. */
const OCCURRENCE = 'agent-occurrence.v1';
/** The reads whose reply is held by the contract its body names. */
const READS = new Set(['circuit-catalog.v1', 'capability-operations.v1']);
/** The members of an occurrence the page reads as an id or as words. */
const NAMED = ['conversationId', 'projectId', 'code', 'detail'];
/** An admitted command whose result can't be told: it may have been kept, so it is never sent again without the engineer's word. */
const UNTOLD = new Set(['RUN_UNFINISHED', 'AGENT_OCCURRENCE_INVALID', 'ANSWER_DEPARTS_FROM_CONTRACT']);

/**
 * @param {{ files: Record<string, string>, answers?: Record<string, string>, loaded: Map<string, any>, read: (file: string) => Promise<any>, told?: (departure: { code: string, contract: string, places: string[] }) => void, patience?: number }} io
 *   files: each contract's file by its id. answers: the contract each command's receipt is held to; a command it doesn't name passes as it came. loaded: the contracts the page read at its start, by file. read: one more contract, by its file.
 *   told: where a departure nothing on the page shows is said. patience: how long a press waits for a contract, in milliseconds.
 */
export function holding({ files, answers = {}, loaded, read, told = () => {}, patience = 4000 }) {
  /** Each contract once loaded, with those it names drawn in. @type {Map<string, any>} */
  const ready = new Map();
  /** @type {Map<string, Promise<any>>} */
  const coming = new Map();
  /** What each document already held came to, by contract, so a repaint or a second use never holds it again. @type {WeakMap<any, Map<string, string[]>>} */
  const before = new WeakMap();
  /** The contracts still coming after a press waited for them: the next press doesn't wait again. @type {Set<string>} */
  const late = new Set();
  /** What each look was last held for. @type {Map<string, any[]>} */
  const looked = new Map();
  let last = '';

  /** The contract, or null where it can't be loaded now. @param {string} id @returns {Promise<any>} */
  async function contractOf(id) {
    if (ready.has(id)) return ready.get(id);
    const file = files[id];
    if (!file) return null;
    if (!coming.has(id)) coming.set(id, Promise.resolve().then(() => loaded.get(file) ?? read(file)).then((schema) => {
      const whole = inlined(schema, loaded.values());
      // A contract this check can't read holds nothing: it is found here, not at the press it would stop.
      if (typeof whole?.properties !== 'object' || unknown(whole).length) throw Error('No contract in ' + file);
      ready.set(id, whole);
      return whole;
    }).catch(() => null).finally(() => { coming.delete(id); late.delete(id); }));
    if (late.has(id)) return null;
    /** @type {any} */ let timer;
    const waited = new Promise((ok) => { timer = setTimeout(() => { late.add(id); ok(null); }, patience); });
    try { return await Promise.race([coming.get(id), waited]); } finally { clearTimeout(timer); }
  }
  /** Each place a document departs from its contract, or null where the contract can't hold it now. @param {string} id @param {any} doc */
  async function departures(id, doc) {
    const known = doc && typeof doc === 'object' ? before.get(doc)?.get(id) : null;
    if (known) return known;
    const schema = await contractOf(id);
    if (!schema) return null;
    let found;
    try { found = problems(schema, doc); } catch { return null; }
    if (doc && typeof doc === 'object') before.set(doc, (before.get(doc) ?? new Map()).set(id, found));
    return found;
  }
  /** Whether a document holds now (held-document.v1). @param {'request' | 'answer' | 'outcome'} kind @param {string} id @param {any} doc */
  const holds = async (kind, id, doc) => heldDocument(kind, id, await departures(id, doc));
  // Only the places are told: a reason can carry the first characters of a value.
  const tell = (/** @type {any} */ h) => told({ code: h.code, contract: h.contract, places: h.places });

  /** @param {any} doc @returns {Promise<{ ok: boolean, held: boolean, code: string | null, says: string | null }>} */
  async function request(doc) {
    if (!doc) return { ok: true, held: false, code: null, says: null };
    const { status, code, says } = await holds('request', doc.contractId, doc);
    return { ok: status !== 'DEPARTS', held: status !== 'NOT_CHECKED', code, says };
  }
  /** @param {string} id @param {any} doc */
  async function answer(id, doc) {
    const h = await holds('answer', id, doc);
    if (h.status !== 'DEPARTS') return doc;
    tell(h);
    throw Error(h.code);
  }
  /** @param {any} reply a read's { status, body } @returns {Promise<any>} */
  async function readReply(reply) {
    if (reply?.status === 200 && READS.has(reply.body?.contractId)) await answer(reply.body.contractId, reply.body);
    return reply;
  }
  /** @param {string} id the command @param {any} receipt what its run came to: { runId, output } or { runId?, code } @returns {Promise<any>} */
  async function command(id, receipt) {
    const contract = Object.hasOwn(answers, id) ? answers[id] : null, out = receipt?.output;
    if (!contract || !receipt || !('output' in receipt)) return receipt;
    const h = await holds('answer', contract, out);
    if (h.status !== 'DEPARTS') return receipt;
    tell(h);
    // Kept or refused is what the command decided. A member that departs is dropped, and never turns one into the other.
    if (contract === OCCURRENCE && (out?.status === 'KEPT' && (out.command ?? id) === id || out?.status === 'REFUSED'))
      return { ...receipt, output: { ...out, ...Object.fromEntries(NAMED.filter((k) => out[k] != null && typeof out[k] !== 'string').map((k) => [k, null])) } };
    const { output: _, ...rest } = receipt;
    return { ...rest, code: h.code };
  }
  /** @param {any} doc @returns {Promise<{ ok: boolean, held: boolean }>} */
  async function outcome(doc) {
    try {
      const said = JSON.stringify(doc);
      if (!doc || said === last) return { ok: true, held: false };
      last = said;
      const h = await holds('outcome', doc.contractId, doc);
      if (h.status === 'DEPARTS') tell(h);
      return { ok: h.status !== 'DEPARTS', held: h.status !== 'NOT_CHECKED' };
    } catch { return { ok: false, held: false }; }
  }
  /** @template T @param {Promise<T>} work @param {(error: unknown, value?: T) => any} compose @returns {Promise<T>} */
  function ends(work, compose) {
    const held = (/** @type {unknown} */ error, /** @type {T | undefined} */ value = undefined) => {
      try { void outcome(compose(error, value)); } catch { /* An outcome that can't be composed changes nothing of the work. */ }
    };
    return work.then((value) => { held(null, value); return value; }, (error) => { held(error); throw error; });
  }
  /** @param {string} what @param {any[]} key what the look depends on @param {() => [any, any]} compose its request and its outcome @returns {Promise<string[]>} the codes told */
  async function look(what, key, compose) {
    const was = looked.get(what), codes = /** @type {string[]} */ ([]);
    if (was && was.length === key.length && was.every((v, i) => v === key[i])) return codes;
    looked.set(what, key);
    // The page draws first.
    await new Promise((ok) => setTimeout(ok, 0));
    if (looked.get(what) !== key) return codes;
    try {
      for (const [i, doc] of compose().entries()) {
        const h = await holds(i ? 'outcome' : 'request', doc.contractId, doc);
        if (h.status === 'DEPARTS') { tell(h); codes.push(h.code); }
      }
    } catch { /* A look that can't be composed changes nothing of what is drawn. */ }
    return codes;
  }
  return { request, answer, read: readReply, command, outcome, ends, look };
}

/** A failure's code or words, never empty. @param {any} code */
const named = (code) => String((code instanceof Error ? code.message : code) || 'NOT_NAMED');
/** A thing a press names, or null. @param {any} v */
const orNull = (v) => (v == null || v === '' ? null : String(v));

// ------------------------------------------------------------------ start-project.v1

/** @param {any} asked what the form says (ide.js startRequest) */
export const startAsked = (asked) => ({ contractId: 'project-start-request.v1', ...asked });
/** Where each start opens: Build for software a user reaches, the debugger for the estate's circuits, Transform for the rest. @param {any} asked */
const opensOf = (asked) => (asked.start === 'software' || asked.interface ? 'build' : asked.start === 'estate' || asked.start === 'run' ? 'debugger' : 'transform');
/** @param {any} asked @param {string | null} project @param {any} [code] why there is no project to open */
export const startEnded = (asked, project, code = null) => ({ contractId: 'project-start-result.v1', status: code || !project ? 'REFUSED' : 'OPENED',
  project: orNull(project), opens: code || !project ? null : opensOf(asked), code: code || !project ? named(code) : null });
/**
 * Why a project was not made, from its command's receipt, or null. One whose result can't be told may have been made: it is opened, and
 * what is written to it finds out, so nothing offers to make it twice. @param {any} receipt
 */
export function notMade(receipt) {
  if (receipt?.output?.status === 'REFUSED') return named(receipt.output.code);
  return receipt?.code && !UNTOLD.has(receipt.code) ? receipt.code : null;
}

/** What a run left, as its published reads answered it (workbench/js/reads.js runRead). @param {any} run its record @param {any[]} events */
export const runLeft = (run, events) => ({ contractId: 'run-evidence.v1', runId: run?.runId, state: run?.state, capability: run?.capability, events });

// ------------------------------------------------------------------ converse-with-agent.v1

/** The message a press sends, from its commands (app.js messageOf), or null where it sends none. @param {{ command: string, request: any }[]} send */
export function pressAsked(send) {
  const message = send.find((s) => typeof s.request.text === 'string')?.request, file = send.find((s) => s.command === 'keep-agent-attachment')?.request;
  return message ? { contractId: 'agent-conversation-press.v1', conversationId: message.conversationId ?? null, project: message.project ?? null, text: message.text,
    attachment: file ? { name: file.name, digest: file.digest, size: file.size, type: file.mediaType ?? null } : null, as: message.as ?? 'turn' } : null;
}
/** @param {string | null} conversation @param {{ command: string, ok: boolean, code?: string | null }} sent app.js sentOf @param {string | null} run */
export const pressEnded = (conversation, sent, run) => ({ contractId: 'agent-conversation-view.v1',
  status: sent.ok ? 'DRAWN' : run && UNTOLD.has(String(sent.code)) ? 'UNCONFIRMED' : 'NOT_SENT', conversationId: orNull(conversation), command: sent.command, run: orNull(run),
  code: sent.ok ? null : named(sent.code) });
/** @param {string | null} conversation @param {any} [code] why it could not be read */
export const readEnded = (conversation, code = null) => ({ contractId: 'agent-conversation-view.v1', status: code ? 'UNREAD' : 'DRAWN', conversationId: orNull(conversation), command: null, run: null, code: code ? named(code) : null });

// ------------------------------------------------------------------ convert-console-files.v1

/** @param {string | null} path @param {string | null} digest @param {string | null} [pattern] */
export const convertAsked = (path, digest, pattern = null) => ({ contractId: 'console-file-conversion-request.v1', path, digest, pattern });
/** What one file's conversion came to, from the document the page holds for it. @param {string} path @param {any} doc */
export function convertEnded(path, doc) {
  const circuits = doc?.order?.length ?? 0, state = doc?.kept?.state ?? null;
  const left = [...(doc?.holes ?? []).map((/** @type {any} */ h) => ({ line: h.line ?? null, why: named(h.node ?? h.kind) })),
    ...(doc?.unresolved ?? []).map((/** @type {any} */ u) => ({ line: null, why: named(u.reason) + ' · ' + named(u.dependency) }))];
  const status = !doc || doc.failed || !circuits ? 'FAILED' : state !== 'kept' ? 'NOT_KEPT' : left.length ? 'PARTIAL' : 'CONVERTED';
  return { contractId: 'console-file-conversion.v1', status, path, digest: doc?.digest ?? null, circuits, left: status === 'CONVERTED' ? [] : left,
    code: status === 'FAILED' ? named(doc?.failed ?? doc?.kept?.code ?? 'NO_CIRCUIT') : status === 'NOT_KEPT' ? named(doc.kept?.code ?? 'NOT_KEPT') : null };
}

// ------------------------------------------------------------------ inspect-conversion.v1

/** @param {string} file @param {string} address the inspection's address, which names the pair and the selection */
export function inspectAsked(file, address) {
  const q = new URL(address, 'https://page.invalid').searchParams;
  return { contractId: 'conversion-inspection-request.v1', file, pair: orNull(q.get('pair')), selection: orNull(q.get('at')) };
}
/** @param {string} file @param {any} insp the inspection as it stands when a review of it is kept */
export const reviewAsked = (file, insp) => ({ contractId: 'conversion-inspection-request.v1', file, pair: orNull(insp.pair), selection: orNull(insp.sel?.line) });
/** @param {any} asked @param {'SHOWN' | 'REVIEWED' | 'ABSENT' | 'NOT_KEPT'} status @param {string | null} [says] */
export const inspectEnded = (asked, status, says = null) => ({ contractId: 'conversion-inspection.v1', status, file: asked.file, pair: asked.pair, selection: asked.selection,
  says: status === 'ABSENT' || status === 'NOT_KEPT' ? named(says) : null });

// ------------------------------------------------------------------ work-in-project.v1

/** @param {string | null} project @param {string | null} view @param {string | null} [press] */
export const placeAsked = (project, view, press = null) => ({ contractId: 'project-place-request.v1', project: orNull(project), view: orNull(view), press });
/**
 * What opening a project or pressing in it came to: the commands it waits for, the answer that differs from what the page expected, the
 * code that stands where an answer would, why its workspace couldn't be drawn, or the project shown.
 * @param {any} asked @param {{ code?: any, unopened?: any, lacks?: string[], differs?: { command: string, expected: any, answered: any } | null }} [end]
 */
export function placeEnded(asked, { code = null, unopened = null, lacks = [], differs = null } = {}) {
  const waits = [...new Set(lacks.filter((x) => /^[a-z][a-z0-9-]*$/.test(x)))], why = code ?? lacks.find((x) => !waits.includes(x)) ?? null;
  const status = unopened !== null ? 'UNOPENED' : differs ? 'DIFFERS' : code ? 'UNREAD' : waits.length ? 'WAITING' : why ? 'UNREAD' : 'SHOWN';
  return { contractId: 'project-place.v1', status, project: asked.project, view: asked.view, code: status === 'UNOPENED' ? named(unopened) : status === 'UNREAD' ? named(why) : null, waits: status === 'WAITING' ? waits : [], differs };
}

// ------------------------------------------------------------------ run-page.v1, view-project-file.v1

/** @param {string} project @param {string | null | undefined} run @param {{ outcome?: string | null, says?: any }} end */
export const pageEnded = (project, run, { outcome = null, says = null }) => ({ contractId: 'page-run.v1', status: outcome ? 'SHOWN' : 'UNAVAILABLE', project, run: orNull(run),
  outcome: orNull(outcome), says: outcome ? null : named(says) });
/** @param {any} file the file open, as its buffer reads (project-files.js bufferOf) @param {boolean} circuit whether its circuit is shown */
export function fileShown(file, circuit) {
  const wrong = !!file.error;
  return [{ contractId: 'project-file.v1', path: file.path, text: file.text },
    { contractId: 'project-file-view.v1', status: wrong ? 'NEEDS_EDIT' : 'SHOWN', path: file.path, view: wrong ? 'json' : circuit ? 'circuit' : file.kind === 'feature' ? file.language : 'json', error: wrong ? String(file.error) : null }];
}

// ------------------------------------------------------------------ run-project.v1, executive-report-ui

/** @param {any} origin the run a project was made from @param {'open' | 'fixtures' | 'assemble' | 'live'} action @param {any} [issue] */
export const runWorkEnded = (origin, action, issue = null) => ({ contractId: 'run-project-result.v1', status: issue ? 'BLOCKED' : 'READY', runId: origin.runId, action, says: issue ? named(issue) : null });
/** @param {string} ticker */
export const reportAsked = (ticker) => ({ contractId: 'executive-report-page-request.v1', ticker });
/** @param {string} ticker @param {any} document report-page.js reportDocument's @param {any} [failure] */
export function reportEnded(ticker, document, failure = null) {
  const status = document?.answer?.status, content = document?.answer?.delivery?.content;
  const made = !failure && !document?.issue && (status === 'GENERATED' || status === 'PARTIAL') && typeof content === 'string';
  return { contractId: 'executive-report-page-result.v1', status: made ? status : 'NOT_RETAINED', ticker, document: made ? content : null, says: made ? null : named(failure || document?.issue || status) };
}
