// @ts-check
/**
 * The frontend kernel, node-page: the Node kernel's law hosted in the browser. It is part of the SFX platform, not the SDA kernel, whose law
 * it takes by design. It evaluates SEJ with the shared engine's evaluator (sej/js/sej.js, held to the kernels' vectors) and the declared operators, runs a
 * capability's steps in order, resolves every call through the profile of the provider it names (a host provider of this kernel: its
 * entry, its code verified by digest before it is loaded), holds each request and each answer to that provider's contract, and selects the
 * outcome. Its loop is the invariant every converted file runs on:
 *
 *   an event at a port  →  the scenario the port starts, given the state and the event (an SEJ expression over both)
 *                       →  its steps, each host call resolved by profile          →  its outcome
 *                       →  the answer committed into the state (only the kernel writes the state)
 *                       →  what it raises, delivered in order                     →  every view drawn again from the state (embody)
 *
 * Events are run one at a time, in the order they arrive. Nothing converted holds a function, a timer, a listener or a field: what it
 * keeps is the state document, what it waits on is a host provider's answer, what it hands on is a port and its data.
 *
 *   runSource(source, given, o)  one run of a source: o.resolve(step, request, item) answers a call ({ answer } or { unmocked: true }),
 *                                o.contractsOf(provider), o.resolutionOf(provider), o.world (scenarios a `runs` step enters).
 *                                → { steps, caught, outcome, result } in fixtureRunOf's shape, so a fixture run here and there compare
 *   fixtureRun(source, example, o)   the same run with every provider answered from the example, as the shared engine's fixture law says
 *   createKernel({ app, sources, profiles, hosts })   the loop: raise(port, data), mount(region, el), on(port, fn), state(), runs
 */
// Entering the shared engine at declaration.js, as its own pages do, lets the evaluator stand before the operators it declares are registered.
import '../../sej/js/declaration.js';
import { preview, evaluate } from '../../sej/js/sej.js';
import { validate } from '../../sej/js/schema.js';
import './operators.js';

/** @param {any} v */
const plain = (v) => (v === undefined ? null : structuredClone(v));

/**
 * One run of a source, the kernel's way: the same steps, holds and outcome as the shared engine's fixtureRunOf, with each call answered by
 * whatever resolves it (a host provider live, the example's answer in a fixture).
 * @param {any} src @param {Record<string, any>} given
 * @returns {Generator<any, any, any>}
 * @param {{ resolve: (step: any, request: any, item?: any) => Promise<{ answer?: any, unmocked?: boolean, mocked?: boolean }> | { answer?: any, unmocked?: boolean, mocked?: boolean }, enter?: (step: any) => any, expect?: any, contractsOf?: (p: string) => { request: any, answer: any }, resolutionOf?: (p: string) => any, world?: Record<string, any>, now?: () => number }} o
 */
function* runSteps(src, given, o) {
  const named = Object.fromEntries((src.named ?? []).map((/** @type {any} */ t) => [t.id, t]));
  /** @type {Record<string, any>} */
  const input = plain(given ?? {});
  /** @type {any[]} */
  const steps = [];
  /** @type {any} */
  let caught = null;
  const contractsOf = o.contractsOf ?? (() => ({ request: null, answer: null }));
  for (const st of src.steps ?? []) {
    if (st.runs) {
      // A scenario of its own capability, entered through the same kernel: never mocked, only that scenario's own calls are resolved.
      const r = st.expression ? preview(st.expression, { input }, named) : { value: { ...input } };
      const inner = o.world?.[st.runs];
      if ('refused' in r || !inner) {
        steps.push({ name: st.name, kind: 'scenario', scenario: st.runs, ...('refused' in r ? { refused: r.refused } : { unread: true }) });
        caught = { step: st.name, side: 'refused' in r ? 'refused' : 'unread', errors: [{ at: '', message: 'refused' in r ? String(r.refused) : `no source of scenario ${st.runs}` }] };
        break;
      }
      // Entered with its own resolution where the caller gives one (a fixture's answers for this step), else the caller's.
      const into = o.enter ? { ...o, ...o.enter(st) } : o;
      const run = yield* runSteps(inner, r.value, into);
      steps.push({ name: st.name, kind: 'scenario', scenario: st.runs, run });
      if (run.caught || run.outcome === null || (into.expect && run.outcome !== into.expect.outcome)) { caught = { step: st.name, side: 'scenario', errors: run.caught?.errors ?? [{ at: '', message: `${st.runs} ended at ${run.outcome ?? 'no outcome'}` }] }; break; }
      input[st.name] = run.result;
      continue;
    }
    if (!st.provider) {
      const r = preview(st.expression, { input }, named);
      steps.push({ name: st.name, kind: 'value', ...('refused' in r ? { refused: r.refused } : { value: r.value }) });
      if ('refused' in r) { caught = { step: st.name, side: 'refused', errors: [{ at: '', message: String(r.refused) }] }; break; }
      input[st.name] = r.value;
      continue;
    }
    // A call made only when its condition holds: when it doesn't, the provider is not called and the step answers nothing.
    if (st.when && preview(st.when, { input }, named).value !== true) { steps.push({ name: st.name, kind: 'call', provider: st.provider, skipped: true, calls: [] }); input[st.name] = null; continue; }
    const c = contractsOf(st.provider);
    /** @returns {Generator<any, any, any>} */
    const call = function* (/** @type {any} */ scope, /** @type {any} */ item) {
      const r = preview(st.expression, scope, named);
      if ('refused' in r) return { ...(item !== undefined ? { item } : {}), refused: r.refused, holds: [] };
      const holds = c.request ? validate(c.request, r.value) : [];
      const one = { ...(item !== undefined ? { item } : {}), request: r.value, holds };
      if (holds.length) return one;
      const got = yield o.resolve(st, r.value, item);
      if (got.unmocked) return { ...one, unmocked: true };
      return { ...one, ...(got.mocked ? { mocked: true } : {}), answer: got.answer, answerHolds: c.answer ? validate(c.answer, got.answer) : [] };
    };
    /** @type {any[]} */
    let calls = [];
    if (st.each) {
      const items = preview(st.each, { input }, named);
      const list = Array.isArray(items.value) ? items.value : [];
      if (list.length > st.limit) {
        steps.push({ name: st.name, kind: 'call', provider: st.provider, each: true, limit: st.limit, contracts: c, calls: [] });
        caught = { step: st.name, side: 'limit', errors: [{ at: '', message: `${list.length} > ${st.limit}` }] };
        break;
      }
      for (const item of list) calls.push(yield* call({ input, [st.as ?? 'item']: item }, item));
    } else calls = [yield* call({ input }, undefined)];
    steps.push({ name: st.name, kind: 'call', provider: st.provider, ...(st.each ? { each: true, limit: st.limit } : {}), contracts: c, calls, resolution: o.resolutionOf?.(st.provider) ?? null });
    const bad = calls.find((x) => x.refused !== undefined || x.holds.length || x.unmocked || x.answerHolds?.length);
    if (bad) {
      const side = bad.refused !== undefined ? 'refused' : bad.holds.length ? 'request' : bad.unmocked ? 'unmocked' : 'answer';
      caught = { step: st.name, side, errors: side === 'request' ? bad.holds : side === 'answer' ? bad.answerHolds : [{ at: '', message: String(bad.refused ?? '') }] };
      break;
    }
    input[st.name] = st.each ? calls.map((x) => x.answer) : calls[0]?.answer;
  }
  const outcome = caught ? null : ((src.outcomes ?? []).find((/** @type {any} */ x) => preview(x.when, { input }, named).value === true)?.id ?? null);
  const last = steps.filter((x) => !x.skipped).at(-1);
  return { steps, caught, outcome, result: last ? input[last.name] ?? null : null };
}

// One interpreter. A machine with synchronous callers must finish its turn before
// returning. Only the driver differs when a host can suspend a run.
/** @param {Generator<any, any, any>} steps */
async function finish(steps) {
  let next = steps.next();
  while (!next.done) next = steps.next(await next.value);
  return next.value;
}
/** @param {Generator<any, any, any>} steps */
function finishNow(steps) {
  let next = steps.next();
  while (!next.done) {
    if (typeof next.value?.then === 'function') throw new Error('Asynchronous provider on a synchronous port');
    next = steps.next(next.value);
  }
  return next.value;
}

/** @param {Parameters<typeof runSteps>} args */
export function runSource(...args) { return finish(runSteps(...args)); }

/**
 * A source run on one of its fixtures through this kernel: every call answered by the example (one answer per call for a step made once per
 * item), so the run is the kernel's and only the providers' answers are the fixture's. It holds only at the outcome the example expects.
 * @param {any} src @param {any} ex @param {{ contractsOf?: (p: string) => any, resolutionOf?: (p: string) => any, world?: Record<string, any> }} [o]
 */
export async function fixtureRun(src, ex, o = {}) {
  /** The answers of one scenario's calls, and of each scenario a step of it enters ({ answers, expect } under that step's name). @param {Record<string, any>} answers @param {any} expect @returns {any} */
  const resolutionFrom = (answers, expect) => {
    /** @type {Record<string, number>} */
    const n = {};
    return {
      expect,
      resolve: (/** @type {any} */ st) => {
        const a = answers?.[st.name];
        if (a === undefined) return { unmocked: true };
        if (st.each) { const i = n[st.name] ?? 0; n[st.name] = i + 1; return { mocked: true, answer: Array.isArray(a) ? a[i] : undefined }; }
        return { mocked: true, answer: a };
      },
      enter: (/** @type {any} */ st) => resolutionFrom(answers?.[st.name]?.answers ?? {}, answers?.[st.name]?.expect ?? null),
    };
  };
  const run = await runSource(src, ex.given ?? {}, { ...o, ...resolutionFrom(ex.answers ?? {}, null) });
  const holds = !run.caught && run.outcome !== null && run.outcome === ex.expect?.outcome;
  return { label: ex.label, given: ex.given ?? {}, ...run, expect: ex.expect ?? null, holds };
}

/** The value at a slash-free dotted path. @param {any} v @param {string | null | undefined} p */
const at = (v, p) => (!p ? v : String(p).split('.').reduce((x, k) => (x && typeof x === 'object' ? x[k] ?? null : null), v));
/** The state with the value set at a dotted path, a new document; the old one is left as it was. @param {any} s @param {string} p @param {any} v */
function setAt(s, p, v) {
  const keys = String(p).split('.');
  const out = structuredClone(s ?? {});
  let cur = out;
  for (const k of keys.slice(0, -1)) { if (!cur[k] || typeof cur[k] !== 'object') cur[k] = {}; cur = cur[k]; }
  cur[keys[keys.length - 1]] = structuredClone(v);
  return out;
}

/**
 * The kernel's loop over an app declaration (a module's app, contracts/module.schema.json): its first state, the views it draws into regions, and its
 * ports: each port starts one source with what its `given` expression composes from the state and the event, commits what the source
 * answers at `commit` (from the answer at `answer`), and delivers each event the answer raises (at `raises`) in order. A port marked `out`
 * is the page's: it is handed to whoever listens (on), as a caller's callback was.
 * @param {{ app: any, sources: Record<string, any>, profiles: Record<string, any>, hosts: Record<string, (request: any, ctx: any) => any>, contracts?: Record<string, any>, retainRuns?: boolean, synchronous?: boolean, now?: () => number }} k
 */
export function createKernel(k) {
  const { app, sources } = k;
  let state = structuredClone(app.state ?? {});
  /** @type {{ port: string, data: any, done: (v: any) => void, reject: (e: any) => void }[]} */
  const queue = [];
  /** @type {Map<string, Set<(data: any, port: string) => void>>} */
  const listeners = new Map();
  /** @type {any[]} every run, with how each call was resolved: the kernel's evidence */
  const runs = [];
  /** @type {Map<string, Element>} */
  const regions = new Map();
  let busy = false;
  const now = k.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const contractsOf = (/** @type {string} */ p) => k.contracts?.[p] ?? { request: null, answer: null };
  const resolutionOf = (/** @type {string} */ p) => {
    const pr = k.profiles[p];
    return pr ? { kernel: pr.kernel, profile: pr.profile, entry: pr.entry, digest: pr.digest } : { kernel: null, unresolved: true };
  };
  const ctx = { raise: (/** @type {string} */ port, /** @type {any} */ data) => k.synchronous ? raiseSync(port, data) : raise(port, data), region: (/** @type {string} */ id) => regions.get(id) ?? null };
  const resolve = (/** @type {any} */ st, /** @type {any} */ request) => {
    const host = k.hosts[st.provider];
    if (!host || !k.profiles[st.provider]) return { unmocked: true };
    const answer = host(request, ctx);
    return typeof answer?.then === 'function' ? Promise.resolve(answer).then(value => ({ answer: value })) : { answer };
  };
  const emit = (/** @type {string} */ port, /** @type {any} */ data) => { for (const f of listeners.get(port) ?? []) f(data, port); };

  /** Run one source on what it is given, recording the run. @param {string} why @param {string} id @param {any} given */
  function* runOne(why, id, given) {
    const src = sources[id];
    if (!src) throw new Error(`the kernel holds no source ${id}`);
    const t0 = now();
    const run = yield* runSteps(src, given, { resolve, contractsOf, resolutionOf, world: sources });
    if (k.retainRuns !== false) runs.push({ why, source: id, given, ...run, ms: now() - t0 });
    if (run.caught || run.outcome === null) emit('fault', { source: id, why, caught: run.caught, outcome: run.outcome });
    return run;
  }
  /** Every view drawn again from the state: each view's source composes its tree and its embody step draws it. */
  function* draw() {
    for (const v of app.views ?? []) {
      if (!regions.has(v.region)) continue;
      // A view draws only while its condition holds over the state (nothing to draw before its first event, say).
      if (v.when && evaluate(v.when, { state }) !== true) continue;
      yield* runOne(`view:${v.region}`, v.source, evaluate(v.given, { state }));
    }
  }
  /** @param {{ port: string, data: any }} ev */
  function* handle(ev) {
    const b = app.ports?.[ev.port];
    if (!b || b.out) { emit(ev.port, ev.data); return { port: ev.port, out: true }; }
    const run = yield* runOne(`port:${ev.port}`, b.source, evaluate(b.given, { state, event: ev.data ?? null }));
    if (run.caught || run.outcome === null) return { port: ev.port, run };
    // A failure outcome the source declares is handed back as it is (as code threw): nothing is committed, raised or drawn.
    const failed = sources[b.source].outcomes?.find((/** @type {any} */ x) => x.id === run.outcome)?.classification === 'failure';
    if (failed) { emit('failed', { port: ev.port, outcome: run.outcome }); return { port: ev.port, run, failed: true }; }
    // The answer is committed at its path; at the empty path its members are merged into the state.
    const answer = at(run.result, b.answer);
    if (b.commit === '') state = { ...state, ...structuredClone(answer ?? {}) };
    else if (b.commit) state = setAt(state, b.commit, answer);
    const raised = b.raises ? at(run.result, b.raises) ?? [] : [];
    if (b.draws !== false) yield* draw();
    return { port: ev.port, run, raised };
  }
  /** Finish this event and its raised ports before the next external event.
   * @param {string} port @param {any} data */
  function* turn(port, data) {
    const first = yield* handle({ port, data });
    const pending = [...(first.raised ?? [])].reverse();
    while (pending.length) {
      const event = pending.pop();
      const result = yield* handle({ port: event.port, data: event.with ?? null });
      if (result.raised) for (let i = result.raised.length - 1; i >= 0; --i) pending.push(result.raised[i]);
    }
    return first;
  }
  /** @param {string} port @param {any} [data] */
  function raiseSync(port, data = null) {
    if (busy) throw new Error('A kernel turn is in progress');
    busy = true;
    try { return finishNow(turn(port, data)); }
    finally { busy = false; if (queue.length) void drain(); }
  }
  async function drain() {
    if (busy) return;
    busy = true;
    try {
      while (queue.length) {
        const ev = /** @type {any} */ (queue.shift());
        try { ev.done(await finish(turn(ev.port, ev.data))); }
        catch (error) { ev.reject(error); }
      }
    } finally { busy = false; }
  }
  /** Raise an event at a port; resolves when it and everything it raised have run. @param {string} port @param {any} [data] */
  function raise(port, data = null) {
    return new Promise((done, reject) => { queue.push({ port, data, done, reject }); void drain(); });
  }
  return {
    raise, raiseSync,
    /** A direct assignment to an existing scalar field is silent, like its original.
     * @param {string} key @param {string} field @param {any} value */
    assign(key, field, value) {
      if (busy || !Object.hasOwn(state, key) || !Object.hasOwn(state[key], field) ||
          typeof value !== typeof state[key][field] || !['string', 'boolean', 'number'].includes(typeof value))
        throw new Error(`${key}.${field}`);
      state = { ...state, [key]: { ...state[key], [field]: value } };
    },
    /** The region a view draws into, and the first draw. @param {string} id @param {Element} el */
    async mount(id, el) { regions.set(id, el); await finish(draw()); },
    /** Mount a synchronous view before its first event. @param {string} id @param {Element} el */
    mountSync(id, el) { regions.set(id, el); finishNow(draw()); },
    /** @param {string} port @param {(data: any, port: string) => void} f */
    on(port, f) { if (!listeners.has(port)) listeners.set(port, new Set()); /** @type {any} */ (listeners.get(port)).add(f); return () => listeners.get(port)?.delete(f); },
    state: () => state,
    idle: () => !busy && !queue.length,
    runs,
  };
}
