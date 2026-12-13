// @ts-check
/**
 * The parity bench's page side (parity.html): one converted file's original, the console's own file, and its SEJ run by the frontend
 * kernel, loaded side by side and driven the same way. tools/frontend-kernel/parity.mjs hands it a job, asks where to press (the browser's
 * own mouse presses there, on each side in turn), and reads back what each side drew, what each handed out of its ports, and every fault.
 * Opened at ?module=<id>&example=<n> (n from 0), it loads that example itself from what the client serves (bench, below).
 *
 *   P.load(job)              the original module imported, the kernel made over the job's app, sources, profiles and contracts
 *   P.open()                 a view module's call (the original function on region A) and the kernel's open port, on the same data
 *   P.call(step)             a machine module's step: the same method on the original and the same port on the kernel, with the same
 *                            time and timer ids handed to both (step.now, the clock reads in order)
 *   P.where(side, action)    the point to press for an action on one side, scrolled into view, or null when it isn't drawn
 *   P.settled()              true when the kernel has nothing left to run
 *   P.snapshot()             { a, b, outA, outB, faults, href } what each side shows now
 */
import { verifiedSources } from './boot.js';
import { createKernel } from './kernel.js';
import { hostsOf } from './hosts.js';

/** @type {any} */ let job = null;
/** @type {any} */ let kernel = null;
/** @type {any} */ let mod = null;
/** @type {HTMLElement} */ let A;
/** @type {HTMLElement} */ let B;
/** @type {any[]} */ let outA = [];
/** @type {any[]} */ let outB = [];
/** @type {any[]} */ let faults = [];
/** @type {any} */ let machine = null;
/** @type {{ now: number[], timers: any[] }} what both sides are handed, in order */
const handed = { now: [], timers: [] };

/** The tree at a path of member labels, from the root tree of a region. @param {Element} root @param {string[]} at */
function treeAt(root, at) {
  let t = root.querySelector(':scope > details.authority-tree');
  for (const label of at) {
    if (!t) return null;
    t = [...t.querySelectorAll(':scope > .authority-children > details.authority-tree')].find((d) => (d.querySelector(':scope > summary')?.textContent ?? '').startsWith(`${label} · `)) ?? null;
  }
  return t;
}
/** The element an action presses on one side. @param {Element} root @param {any} a */
function elementOf(root, a) {
  if (a.do === 'toggle') return treeAt(root, a.at)?.querySelector(':scope > summary') ?? null;
  if (a.do === 'more') return treeAt(root, a.at)?.querySelector(':scope > button') ?? null;
  if (a.do === 'json') return [...root.querySelectorAll(':scope > details:not(.authority-tree)')].at(-1)?.querySelector(':scope > summary') ?? null;
  if (a.do === 'link') return [...root.querySelectorAll(':scope > nav a')].at(a.n) ?? null;
  return null;
}

/** @type {any} */ (window).P = {
  /** @param {any} j */
  async load(j) {
    job = j; outA = []; outB = []; faults = []; handed.now = []; handed.timers = [];
    A = document.createElement('div'); B = document.createElement('div');
    /** @type {HTMLElement} */ (document.getElementById('a')).replaceChildren(A);
    /** @type {HTMLElement} */ (document.getElementById('b')).replaceChildren(B);
    mod = await import(j.original);
    const hosts = { ...hostsOf(document), ...(j.kind === 'machine' ? scripted() : {}) };
    kernel = createKernel({ app: j.app, sources: j.sources, profiles: j.profiles, hosts, contracts: j.contracts });
    for (const port of Object.keys(j.app.ports).filter((p) => j.app.ports[p].out)) kernel.on(port, (/** @type {any} */ d) => outB.push({ port, with: d ?? null }));
    kernel.on('fault', (/** @type {any} */ f) => faults.push({ side: 'b', ...f }));
    if (j.kind === 'view') await kernel.mount(j.region, B);
    return true;
  },
  async open() {
    const [region, ...rest] = job.args;
    const args = job.args.map((/** @type {string} */ name) => name === region ? A : job.out[name]
      ? (/** @type {any} */ x) => outA.push({ port: job.out[name], with: x ?? null }) : job.example[name]);
    try { mod[job.call](...args); } catch (e) { faults.push({ side: 'a', threw: String(/** @type {any} */ (e).message) }); }
    const data = rest.filter((/** @type {string} */ name) => !job.out[name]);
    await kernel.raise('open', Object.fromEntries(data.map((/** @type {string} */ name) => [name, job.example[name]])));
  },
  /** @param {any} step */
  async call(step) {
    // The time each side reads is the same list, read in order; a timer each sets answers the same id.
    if (step.method === 'new') machine = original(step.with);
    else {
      machine.nowList = [...(step.now ?? [])];
      const args = (step.args ?? []).map((/** @type {any} */ a) => (typeof a === 'string' && a.startsWith('@') ? () => outA.push({ port: a.slice(1), with: null }) : a));
      try {
        if (step.get) outA.push({ port: step.out, with: machine.clock[step.get] });
        else machine.clock[step.method](...args);
      } catch (e) { const m = String(/** @type {any} */ (e).message); outA.push({ failed: job.throws?.[m] ?? m }); }
    }
    handed.now = [...(step.now ?? [])];
    const r = await kernel.raise(step.port, step.with ?? null);
    if (r?.failed) outB.push({ failed: r.run.outcome });
    return true;
  },
  /** The timer each side set last fired, as the browser fires it when its delay runs out, with the time it reads then. @param {any} step */
  async fire(step) {
    const a = machine.timers.at(-1), b = scriptedTimers.at(-1);
    machine.nowList = [...(step.now ?? [])];
    handed.now = [...(step.now ?? [])];
    if (a && !a.cleared) { a.cleared = true; a.fn(); }
    if (b && !b.cleared) { b.cleared = true; await kernel.raise(b.port, null); }
    return true;
  },
  /** @param {'a' | 'b'} side @param {any} action */
  where(side, action) {
    const el = elementOf(side === 'a' ? A : B, action);
    if (!el) return null;
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.left + Math.min(r.width / 2, 40)), y: Math.round(r.top + r.height / 2) };
  },
  settled: () => kernel.idle(),
  snapshot() {
    const state = job.kind === 'machine' ? { a: machine ? fieldsOf(machine.clock) : null, b: kernel.state()[job.stateAt] ?? null } : null;
    return { a: job.kind === 'view' ? A.innerHTML : sorted(state?.a), b: job.kind === 'view' ? B.innerHTML : sorted(state?.b), outA: structuredClone(outA), outB: structuredClone(outB), timersA: machine ? machine.timers.map((/** @type {any} */ t) => ({ id: t.id, after: t.after, cleared: t.cleared })) : [], timersB: scriptedTimers.map((t) => ({ id: t.id, after: t.after, cleared: t.cleared })), faults: structuredClone(faults), href: location.href.endsWith('#') };
  },
};

/** @type {{ id: number, port: string, after: number, cleared: boolean }[]} the timers the kernel's side set, by the scripted timer host */
let scriptedTimers = [];
/** The clock and timer hosts on the kernel's side, handed the same time and ids as the original's injected now, set and clear. */
function scripted() {
  scriptedTimers = [];
  return {
    clock: () => ({ now: handed.now.shift() ?? NaN }),
    timer: (/** @type {any} */ req) => {
      if (req.set) { const t = { id: scriptedTimers.length + 1, port: req.set.port, after: req.set.after, cleared: false }; scriptedTimers.push(t); return { id: t.id }; }
      const t = scriptedTimers.find((x) => x.id === req.clear);
      if (t) t.cleared = true;
      return { cleared: req.clear ?? null };
    },
  };
}
/** The original class made with the same injected time and timers. @param {any} w what the kernel's load port is handed */
function original(w) {
  /** @type {any} */
  const m = { nowList: [], timers: [] };
  const Class = mod[job.call];
  const injected = /** @type {Record<string, any>} */ ({
    clock: { _: () => m.nowList.shift() ?? NaN },
    timer: {
      set: (/** @type {any} */ fn, /** @type {number} */ after) => { const t = { id: m.timers.length + 1, fn, after, cleared: false }; m.timers.push(t); return t.id; },
      clear: (/** @type {any} */ id) => { const t = m.timers.find((/** @type {any} */ x) => x.id === id); if (t) t.cleared = true; },
    },
  });
  const args = job.construct.map((/** @type {any} */ c) => {
    if (c.data) return w[c.param];
    if (c.port) return (/** @type {any} */ x) => outA.push({ port: c.port, with: x ?? null });
    return Object.fromEntries(c.options.flatMap((/** @type {any} */ x) => x.data
      ? (w[x.key] == null ? [] : [[x.key, w[x.key]]]) : [[x.key, injected[x.host.provider][x.host.request ?? '_']]]));
  });
  m.clock = new Class(...args);
  return m;
}
/** The fields of an instance, as a document: what the kernel keeps in its state instead. @param {any} o */
const fieldsOf = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v !== 'function'));
/** A document as text with its keys in order, so two sides that keep the same fields compare equal. @param {any} v @returns {string} */
const sorted = (v) => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));

/**
 * The bench opened at an address: the module, its sources as the manifest will pin them, the kernel's host profiles and contracts, and the
 * input the example ran on in the browser (the module's kept parity), all read where the client serves them. A view is opened on both
 * sides for a person to press; a machine's steps are replayed, each listed with what both sides keep, handed out and set as timers.
 * @param {string} id @param {number} e
 */
async function bench(id, e) {
  const get = (/** @type {string} */ p) => fetch(new URL(p, new URL('../', import.meta.url))).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${p}: ${r.status}`))));
  const [module, written, parity, K, KS] = await Promise.all([get(`modules/${id}.json`), get(`written/${id}.json`), get(`parity/${id}.json`), get('data/kernel.json'), get('../sej/data/kernels.json')]);
  const m = { ...module, ...written };
  const loaded = Object.fromEntries(await Promise.all(m.sources.map(async (/** @type {string} */ s) => [s, await get(`sources/${s}.json`)])));
  const sources = verifiedSources(await get('manifest.json'), written, parity, loaded);
  const ran = parity.revisions.find((/** @type {any} */ r) => r.digest === m.revision.digest).examples[e], ex = m.examples[e];
  if (!ran?.input || !ex) throw new Error(`${id} keeps no example ${e}`);
  const profiles = Object.fromEntries(K.hosts.map((/** @type {any} */ h) => [h.id, KS.profiles[h.id]]));
  const contracts = Object.fromEntries(K.hosts.map((/** @type {any} */ h) => [h.id, { request: h.request, answer: h.answer }]));
  const kind = m.original.kind ?? 'view';
  await P.load({ kind, original: new URL(`../../${m.copy}`, import.meta.url).pathname, call: m.original.call, construct: m.original.construct, args: m.original.open ?? [], out: m.original.out ?? {}, region: m.original.region, stateAt: m.original.state, throws: m.original.throws ?? {}, app: m.app, sources, profiles, contracts, example: kind === 'view' ? ran.input : null });
  if (kind === 'view') { await P.open(); return; }
  const list = /** @type {HTMLElement} */ (document.getElementById('steps'));
  const code = (/** @type {any} */ v) => { const c = document.createElement('code'); c.textContent = typeof v === 'string' ? v : JSON.stringify(v); return c; };
  for (const a0 of ex.actions) {
    const a = a0.method === 'new' ? { ...a0, with: { ...a0.with, timeline: ran.input.timeline } } : a0;
    if (a.method || a.get) await P.call(a); else if (a.do === 'fire') await P.fire(a);
    while (!P.settled()) await new Promise((r) => setTimeout(r, 10));
    const s = P.snapshot();
    const same = s.a === s.b && JSON.stringify(s.outA) === JSON.stringify(s.outB) && JSON.stringify(s.timersA) === JSON.stringify(s.timersB) && !s.faults.length;
    const li = document.createElement('li'), sides = document.createElement('div');
    li.dataset.same = String(same);
    sides.className = 'sides';
    for (const side of /** @type {const} */ (['a', 'b'])) {
      const d = document.createElement('div');
      d.append(code(s[side]), document.createElement('br'), code(side === 'a' ? s.outA : s.outB), document.createElement('br'), code(side === 'a' ? s.timersA : s.timersB));
      sides.append(d);
    }
    li.append(code(a0), sides);
    list.append(li);
  }
}

const q = new URLSearchParams(location.search);
const P = /** @type {any} */ (window).P;
if (q.get('module')) await bench(/** @type {string} */ (q.get('module')), Number(q.get('example') ?? 0));
