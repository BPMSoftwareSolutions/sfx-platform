// @ts-check
/**
 * The Run document's model, for one run, from what the console reads of it and nothing else: the run read, its events page by page with
 * the graph each marker names (the page's `run:` read), and the rows the runs, requests and attempts grains hold for it. Its executions are
 * the console's (experience-timeline.js timelineOf, nested-execution.js), so a run opened here and in Explorer is the same record. Each
 * operation is drawn as its testimony says: completed, refused or failed; skipped where its execution returned without it and the cursors
 * hold no hole; unknown where a hole in the cursors could hold its testimony; running or not reached while its execution works. Each
 * milestone is evidenced on its own by the read and the record that shows it, or by none. Each page of events is digested in the page
 * (api-catalogue/js/sha256.js) beside the digest the identity database keeps for it, which no published read serves yet. Pure.
 *
 * Adopted from the run analysis design's js/inspect.js as the platform's own. Its departure: the design reads a world of identity rows made
 * from its fixture; the platform reads the API host's answers, so what no read serves is drawn as not read, never made.
 *
 *   inspectOf(A, o)            → the run as the document draws it, or null with no run read
 *     A  the `run:` read's answer: { run, events, graphs }
 *     o  { circuits: { [capability]: circuit document }, row, request, attempts, digest } where row, request and attempts are grain rows
 *        (or null while not answered), and digest(text) the page's SHA-256
 *   builtOf(A)                 → the run's executions as the console builds them (timelineOf), once per answer
 *   lightsOfExec(I, ex, c, upTo) → the lights one execution gives its circuit at a cursor, in Maintenance's classes (workbench/js/lights.js)
 *   covered(intervals)         → the length their union covers
 */
import { recordsOf, timelineOf, admittedOf } from '../../experience-timeline.js';
import { ticksOf } from './time.js';
import { kernelOfProvider } from '../../sej/js/kernels.js';

/** The union of intervals, as covered length. @param {(number | null)[][]} xs */
export function covered(xs) {
  const s = /** @type {number[][]} */ (xs.filter((x) => x[0] != null && x[1] != null && /** @type {number} */ (x[1]) > /** @type {number} */ (x[0]))).sort((a, b) => a[0] - b[0]);
  let total = 0, a = /** @type {number | null} */ (null), b = 0;
  for (const [x, y] of s) {
    if (a == null || x > b) { if (a != null) total += b - a; a = x; b = y; } else b = Math.max(b, y);
  }
  if (a != null) total += b - a;
  return total;
}

/** An instant the API wrote, in ticks, or null. @param {any} v */
const tk = (v) => (typeof v === 'string' && v ? ticksOf(v) : null);
const CELL = /^cell:[a-z]+:/;
/** A testimony's state. @param {any} p */
const stateOfTestimony = (p) => {
  const s = String(p.status ?? p.disposition ?? (p.completedAt || p.endedAt ? 'completed' : 'failed')).toLowerCase();
  return s === 'completed' || s === 'succeeded' || s === 'ok' ? 'ok' : s === 'refused' ? 'refused' : 'failed';
};

const BUILT = new WeakMap();
/**
 * The run's executions as the console builds them from the `run:` read's answer, once per answer: the inspection draws them, and the page
 * asks for the circuit of each capability among them as Maintenance asks (experience-timeline.js capabilitiesOf).
 * @param {{ events?: any[], graphs?: [string, any][] }} A
 */
export function builtOf(A) {
  const hit = BUILT.get(A);
  if (hit) return hit;
  const events = [...(A.events ?? [])].filter((e) => e && Number.isFinite(e.cursor)).sort((a, b) => a.cursor - b.cursor);
  const built = events.length ? timelineOf(recordsOf(events, new Map(A.graphs ?? [])), { admitted: admittedOf(events) }) : { refused: true };
  BUILT.set(A, built);
  return built;
}

/**
 * @param {{ run: any, events: any[], graphs?: [string, any][] }} A
 * @param {{ circuits?: Record<string, any>, row?: any, request?: any, attempts?: any[] | null, digest?: (text: string) => string }} [o]
 */
export function inspectOf(A, o = {}) {
  if (!A?.run) return null;
  const run = A.run;
  const circuits = o.circuits ?? {};
  const events = [...(A.events ?? [])].filter((e) => e && Number.isFinite(e.cursor)).sort((a, b) => a.cursor - b.cursor);
  const at = (/** @type {string} */ kind) => events.find((e) => e.kind === kind) ?? null;
  const admittedEv = at('run.admitted'), startedEv = at('run.started'), exitedEv = at('run.exited');
  const cap = String(run.capability?.subject ?? admittedEv?.payload?.capability?.subject ?? o.row?.capability ?? '');
  // The cursors the run holds, and the holes between them: a cursor no read answered is drawn unread, never guessed.
  const last = events.length ? events[events.length - 1] : null;
  const have = new Set(events.map((e) => e.cursor));
  const unread = [];
  for (let k = 1; k <= (last?.cursor ?? 0); k += 1) if (!have.has(k)) unread.push(k);
  const admitted = tk(admittedEv?.payload?.admittedAt) ?? tk(admittedEv?.at) ?? tk(o.row?.at);
  const started = tk(startedEv?.payload?.startedAt) ?? tk(run.startedAt);
  const ended = tk(exitedEv?.payload?.endedAt) ?? tk(run.endedAt);
  const state = String(o.row?.state ?? (run.state === 'running' ? 'active' : run.state ?? 'unknown'));
  const working = state === 'active';

  // The executions, as the console builds them.
  const built = builtOf(A);
  const T = /** @type {any} */ (built).timeline;
  const roots = /** @type {Map<string, string>} */ (/** @type {any} */ (built).roots ?? new Map());
  const xs = T?.executions ?? [];
  const byCell = new Map(), invoked = new Map(), returned = new Map();
  for (const e of events) {
    const p = e.payload ?? {};
    if (p.testimonyType === 'cell-execution-testimony.v1' && p.rootExecutionId && p.cellId) byCell.set(`${p.rootExecutionId}|${p.cellId}`, e);
    if (e.kind === 'nested-capability-invocation.v1' || p.observationType === 'nested-capability-invocation.v1') invoked.set(p.rootExecutionId, e);
    if (e.kind === 'execution-outcome-returned.v1' || p.observationType === 'execution-outcome-returned.v1') if (!returned.has(p.rootExecutionId)) returned.set(p.rootExecutionId, e);
  }
  const index = new Map(xs.map((/** @type {any} */ x, /** @type {number} */ i) => [x.key, i]));
  const execs = xs.map((/** @type {any} */ x, /** @type {number} */ i) => {
    const id = roots.get(x.key) ?? null;
    const c = circuits[x.capability] ?? null;
    const inv = id ? invoked.get(id) : null, ret = id ? returned.get(id) : null;
    const own = [...byCell.values()].filter((e) => e.payload.rootExecutionId === id);
    const names = c?.operations?.length ? c.operations.map((/** @type {any} */ d) => d.name) : [...new Set(own.map((e) => String(e.payload.cellId).replace(CELL, '').replace(`${x.capability}.`, '')))];
    const first = own.length ? Math.min(...own.map((e) => e.cursor)) : inv?.cursor ?? null;
    const lastOwn = ret?.cursor ?? (own.length ? Math.max(...own.map((e) => e.cursor)) : null);
    const holed = first != null && lastOwn != null && unread.some((k) => k > first && k < lastOwn) || (lastOwn == null && unread.length > 0);
    const ops = names.map((/** @type {string} */ name) => {
      const d = c?.operations?.find((/** @type {any} */ y) => y.name === name) ?? null;
      const ev = id ? byCell.get(`${id}|cell:mechanic:${x.capability}.${name}`) ?? null : null;
      const p = ev?.payload;
      const st = p ? stateOfTestimony(p) : ret ? (holed ? 'unknown' : 'skipped') : !working && holed ? 'unknown' : 'pending';
      return {
        name, kind: d?.kind ?? null, slot: d?.slot ?? null, provider: d?.provider ?? p?.providerBinding ?? null, child: null, state: st,
        start: tk(p?.startedAt), end: tk(p?.completedAt ?? p?.endedAt), cursor: ev?.cursor ?? null, event: ev,
        contact: p?.providerEvidence ?? null, refusal: p?.refusal ?? null,
      };
    });
    const known = ops.filter((/** @type {any} */ op) => op.start != null);
    const start = x.parent == null ? started : tk(inv?.payload?.observedAt) ?? tk(inv?.at) ?? known[0]?.start ?? null;
    const end = ret ? tk(ret.payload?.occurredAt) ?? tk(ret.at) : null;
    return {
      i, key: x.key, cap: x.capability, depth: x.depth, parent: x.parent == null ? null : index.get(x.parent) ?? null, viaOp: x.by, id,
      start, end, outcome: ret ? { variant: ret.payload?.outcomeVariant ?? null, disposition: ret.payload?.disposition ?? null, contract: ret.payload?.outcomeContractId ?? null, cursor: ret.cursor } : null,
      ops, invokedAt: inv?.cursor ?? null,
    };
  });
  for (const ex of execs) {
    const span = ex.end != null && ex.start != null ? ex.end - ex.start : null;
    const kids = execs.filter((/** @type {any} */ k) => k.parent === ex.i && k.start != null).map((/** @type {any} */ k) => [k.start, k.end ?? ended ?? k.start]);
    ex.total = span;
    ex.exclusive = span == null ? null : span - covered(kids);
    ex.overlap = kids.length > 1 && covered(kids) < kids.reduce((/** @type {number} */ s, /** @type {number[]} */ k) => s + (k[1] - k[0]), 0);
    ex.unaccounted = span == null ? null : Math.max(0, span - covered(ex.ops.filter((/** @type {any} */ op) => op.start != null && op.end != null).map((/** @type {any} */ op) => [op.start, op.end])));
  }

  // The calls the run made, each with the operation that made it, its parent call and what it returned.
  const calls = execs.filter((/** @type {any} */ x) => x.parent != null).map((/** @type {any} */ x) => ({
    cursor: x.invokedAt, depth: x.depth, capabilityId: x.cap, operationId: x.viaOp, parent: execs[x.parent]?.invokedAt ?? null,
    returned: x.outcome ? { outcomeVariant: x.outcome.variant, disposition: x.outcome.disposition } : null, at: x.start,
  }));

  // The pages the events were read in, each digested here; the stored digest is the identity database's, which no read serves yet.
  const pages = [];
  for (let i = 0; i < events.length; i += 40) {
    const part = events.slice(i, i + 40), text = JSON.stringify(part);
    pages.push({ first: part[0].cursor, last: part[part.length - 1].cursor, count: part.length, received: tk(part[part.length - 1].at), stored: null, recomputed: o.digest ? o.digest(text) : null, bytes: new TextEncoder().encode(text).length });
  }

  const firstObserved = events.find((e) => e.payload?.testimonyType || e.payload?.observationType) ?? null;
  const done = state === 'completed' || state === 'failed';
  const req = o.request ?? null;
  const milestones = [
    { id: 'requested', at: req ? tk(req.at) : null, source: req ? { read: 'request', key: String(req.request ?? req.key) } : null },
    { id: 'admitted', at: admitted, source: admittedEv ? { read: 'events', key: `${admittedEv.kind} · ${admittedEv.cursor}` } : o.row ? { read: 'row', key: cap } : null },
    { id: 'dispatched', at: started, source: startedEv ? { read: 'events', key: `${startedEv.kind} · ${startedEv.cursor}` } : null },
    { id: 'observed', at: firstObserved ? tk(firstObserved.at) : null, source: firstObserved ? { read: 'events', key: `${firstObserved.kind} · ${firstObserved.cursor}` } : null },
    { id: 'persisted', at: done ? ended : null, source: done && exitedEv ? { read: 'events', key: `${exitedEv.kind} · ${exitedEv.cursor}` } : done ? { read: 'run', key: run.runId ?? '' } : null },
    { id: 'fulfilled', at: done && state === 'completed' && run.output?.available ? ended : null, source: done && state === 'completed' && run.output?.available ? { read: 'run', key: 'output' } : null },
  ];
  const evidence = unread.length ? 'gaps' : working ? 'arriving' : state === 'never' || state === 'incomplete' ? 'partial' : 'whole';
  const outcome = execs[0]?.outcome ?? null;
  const v = outcome ? (circuits[cap]?.then?.variants ?? []).find((/** @type {any} */ y) => y.id === outcome.variant) : null;
  return {
    id: String(run.runId ?? o.row?.run ?? ''), cap, state, run, row: o.row ?? null, request: req, attempts: o.attempts ?? null,
    r: {
      id: String(run.runId ?? ''), cap, version: o.row?.version ?? null, ns: run.capability?.namespace ?? null, admitted, started, ended,
      principal: o.row?.principal ?? null, writer: o.row?.writer ?? null, origin: o.row?.origin ?? null, session: o.row?.session ?? null,
      outcome: outcome ? { variant: outcome.variant, classification: v?.classification ?? (outcome.disposition === 'completed' ? 'success' : 'failure') } : null,
    },
    evidence: { word: evidence, complete: evidence === 'whole' && done },
    events, arrived: events.length, unread, last: last ? { cursor: last.cursor, t: tk(last.at) } : null, calls, execs, pages, milestones,
    queue: admitted != null && started != null ? started - admitted : null, elapsed: admitted != null && ended != null ? ended - admitted : null,
    declaration: { capability: cap, held: !!circuits[cap] && !circuits[cap].unread?.['/'] },
  };
}

/**
 * The lights a run's execution gives its circuit, at a cursor (all of it when null): the input from admission, each operation as its
 * testimony says (passed green, failed or refused red, unknown amber), what it went through violet, the event busy until the outcome, and
 * the outcome it reached. Class names are Maintenance's (workbench/js/lights.js), and lt-unknown for a testimony no read holds.
 * Each provider a step reached lights the runtime kernel that runs it (its profile's, else the run's), done, and it stays lit.
 * @param {any} I @param {any} ex @param {any} c @param {number | null} upTo @param {any} [kernels] the kernels the circuit is drawn with
 * @param {string | null} [kernel] the run's kernel: the first of kernels while the evidence records none @returns {Map<string, string>}
 */
export function lightsOfExec(I, ex, c, upTo, kernels = null, kernel = null) {
  /** @type {Map<string, string>} */
  const m = new Map();
  const at = (/** @type {number | null} */ cur) => upTo == null || (cur != null && cur <= upTo);
  if (ex.start == null) return m;
  m.set('given', 'lt-in');
  for (const f of c?.given?.fields ?? []) m.set(`field:${f.name}`, 'lt-in-field');
  m.set('event', 'lt-busy');
  let current = null;
  for (const o of ex.ops) {
    const t = `operation:${o.name}`;
    if (o.state === 'skipped' || o.state === 'pending') continue;
    if (o.state === 'unknown') { m.set(t, 'lt-unknown'); continue; }
    if (o.state === 'running') { m.set(t, 'lt-current'); continue; }
    if (!at(o.cursor)) { if (current == null && upTo != null) current = t; continue; }
    if (o.slot) m.set(`slot:${o.slot}`, 'lt-via');
    const d = c?.operations?.find((/** @type {any} */ x) => x.name === o.name);
    for (const p of [d?.provider, d?.calls]) if (p && (c.providers ?? []).some((/** @type {any} */ x) => x.id === p)) {
      m.set(`provider:${p}`, 'lt-via');
      // The call went on into the runtime kernel that runs the provider, lit with what it did.
      const k = kernels ? kernelOfProvider(kernels, p, kernel)?.kernel : null;
      if (k) m.set(`kernel:${k}`, 'lt-ok');
    }
    m.set(t, o.state === 'ok' ? 'lt-ok' : 'lt-fail');
  }
  if (current) m.set(current, 'lt-current');
  if (ex.outcome && at(ex.outcome.cursor)) {
    const v = (c?.then?.variants ?? []).find((/** @type {any} */ x) => x.id === ex.outcome.variant);
    const cls = v?.classification === 'success' ? 'lt-out-ok' : v?.classification === 'failure' ? 'lt-out-fail' : 'lt-out-unmatched';
    m.set('then', cls);
    m.set(v ? `variant:${v.id}` : 'unmatched', cls);
    m.set('event', cls === 'lt-out-ok' ? 'lt-ok' : 'lt-fail');
  }
  return m;
}
