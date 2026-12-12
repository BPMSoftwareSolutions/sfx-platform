// @ts-check
/**
 * How a run lights a circuit, by the platform's live circuit's rules: the input lights gold from admission and each field with it; the event
 * is busy until the outcome returns; the dot goes to each step, out through its slot to the provider that answers it (and to the model the step
 * dispatches), and from the provider into the runtime kernel that runs it (busy while it resolves and runs, then done, and lit after) and back; a passed step stays green, a failed one red, what it went through violet; the run ends at the outcome it reached (green
 * at success, red at a declared failure, amber where no declared variant matches). The route is the order the dot visits parts in; the lights
 * at any moment are the route folded up to there. Pure: the pages animate the route, the checks read the end.
 */
import { roleAt } from './model.js';
import { live } from '../../sej/js/model.js';
import { kernelOfProvider, kernelsOf } from '../../sej/js/kernels.js';
/**
 * The dot's route through one circuit for one run.
 * @param {any} E @param {any} D @param {string} cap @param {any} r a result of runOf
 * @param {{ kernels?: any, kernel?: string | null }} [opt] the kernels and the run's kernel, as the page gives layoutCircuit (sej/js/kernels.js)
 * @returns {{ t: string, cls: string | null, stop: boolean, ms?: number | null }[]}
 */
export function routeOf(E, D, cap, r, opt = {}) {
  const c = E.circuits[cap];
  const KS = opt.kernels ?? kernelsOf(E.providers?.ports), runKernel = opt.kernel ?? r?.kernel ?? null;
  /** @type {{ t: string, cls: string | null, stop: boolean, ms?: number | null }[]} */
  const out = [];
  if (!c) return out;
  out.push({ t: 'given', cls: 'lt-in', stop: true });
  for (const f of (c.given?.fields ?? []).filter(live)) out.push({ t: `field:${f.name}`, cls: 'lt-in-field', stop: false });
  out.push({ t: 'event', cls: 'lt-busy', stop: true });
  const ops = (c.operations ?? []).filter(live);
  for (const s of r.steps) {
    if (s.result === 'skip') continue;
    const op = ops.find((/** @type {any} */ o) => o.name === s.op);
    if (!op) continue;
    const t = `operation:${op.name}`;
    out.push({ t, cls: 'lt-current', stop: true, ms: s.ms });
    // A request a contract catches at its port goes no further: the port lights failed, and the provider is never reached.
    if (s.at === 'port') { if (op.slot) out.push({ t: `slot:${op.slot}`, cls: 'lt-fail', stop: true }); out.push({ t, cls: 'lt-fail', stop: false }); continue; }
    /** @type {string[]} */
    const via = [];
    if (op.slot && (c.slots ?? []).some((/** @type {any} */ x) => x.id === op.slot && live(x))) via.push(`slot:${op.slot}`);
    for (const p of [op.provider, op.calls]) if (p && (c.providers ?? []).some((/** @type {any} */ x) => x.id === p && live(x)) && !via.includes(`provider:${p}`)) via.push(`provider:${p}`);
    // Every provider is run by a kernel (sej/js/kernels.js kernelOfProvider): its profile's, else the run's, through the generic capability
    // invocation. The dot goes on from the provider it reaches into that kernel (busy while it resolves and runs), and back with its answer.
    const reached = [...via].reverse().find((v) => v.startsWith('provider:'));
    const kernel = reached ? kernelOfProvider(KS, reached.slice('provider:'.length), runKernel)?.kernel ?? null : null;
    if (kernel) via.push(`kernel:${kernel}`);
    for (const v of via) out.push({ t: v, cls: v.startsWith('kernel:') ? 'lt-busy' : 'lt-via', stop: true });
    if (kernel) out.push({ t: `kernel:${kernel}`, cls: 'lt-ok', stop: true });
    for (const v of via.slice(0, -1).reverse()) out.push({ t: v, cls: null, stop: true });
    if (via.length) out.push({ t, cls: null, stop: true });
    const role = roleAt(E, cap, op.name);
    if (role) { out.push({ t: `model:${role.id}`, cls: s.result === 'ok' ? 'lt-via' : 'lt-fail', stop: true }); out.push({ t, cls: null, stop: true }); }
    out.push({ t, cls: s.result === 'ok' ? 'lt-ok' : 'lt-fail', stop: false });
  }
  const o = r.outcome;
  const end = o.classification === 'unmatched' ? 'unmatched' : `variant:${o.id}`;
  const cls = o.classification === 'success' ? 'lt-out-ok' : o.classification === 'failure' ? 'lt-out-fail' : 'lt-out-unmatched';
  out.push({ t: 'then', cls, stop: true });
  out.push({ t: end, cls, stop: true });
  out.push({ t: 'event', cls: o.classification === 'success' ? 'lt-ok' : 'lt-fail', stop: false });
  return out;
}

/**
 * The lights at a moment of the route (the whole run when `upTo` is null): each part's last light, the part under the dot current.
 * @param {any} E @param {any} D @param {string} cap @param {any} r @param {number | null} upTo @param {{ kernels?: any, kernel?: string | null }} [opt] as routeOf
 * @returns {Map<string, string>}
 */
export function lightsOf(E, D, cap, r, upTo, opt = {}) {
  const route = routeOf(E, D, cap, r, opt);
  /** @type {Map<string, string>} */
  const m = new Map();
  const end = upTo == null ? route.length - 1 : Math.min(upTo, route.length - 1);
  for (let i = 0; i <= end; i += 1) {
    const s = route[i];
    // The step the dot left stays lit as what it did; a part passed on the way back keeps its light.
    if (s.cls) m.set(s.t, s.cls);
  }
  if (upTo != null && route[end]) {
    const here = route[end].t;
    if (here.startsWith('operation:') && m.get(here) !== 'lt-ok' && m.get(here) !== 'lt-fail') m.set(here, 'lt-current');
  }
  return m;
}
