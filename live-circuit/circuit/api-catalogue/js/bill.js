// @ts-check
/**
 * What Google Cloud costs, line by line, for any configuration of the tiers (data/scale.json bill): each line a product on the bill, each term
 * a price times what it is paid for in a month (the Pods at rest and, for the hours a day at a peak, the Pods the load test holds there; the
 * requests and bytes the traffic brings; a setting's value an hour; a size the platform reads). The Google Cloud view's month for a tier and
 * the estimate are both this bill, so they cannot disagree. And the estimate: today's configuration beside one a person makes, from what
 * runs now, the staged changes or a stage of the roadmap with every stage before it, with their own changes over it. Every line, price,
 * stage and setting is data; nothing here names one. Each price with a SKU is the Cloud Billing Catalog's where read-gcp-sku-prices answered
 * it (D.prices, js/engineering-of.js pricesOf), once the active catalogue serves bill.reads.capability; any other price is as the bill
 * declares it, and says so. Pure: the page reads; nothing here does.
 *
 *   priceReadOf(S, D)       the price read as the bill stands on it: { served, answer, absent, reading }
 *   priceOf(D, id, answer)  one price: the answer's where it carries the SKU, else as declared (notCarried where the answer lacks it)
 *   billOf(D, P, o)         one configuration's bill: o = { load, hours, cost, commit, read }
 *   monthOf(S, D, tier)     what a tier costs a month at rest as it runs now, or null when no line of the bill is the tier's
 *   estimateOf(S, D)        the estimate as it stands: now, estimated, what changes, each load under both
 */
import { capOf } from './model.js';
import { costOf, gcpFactsOf, gib, holds, inForce, loadTestOn, platformOf, podsIn, tiersOf, vcpu } from './gcp.js';

/**
 * The price read as the bill stands on it: whether the active catalogue serves the capability that prices with Google's prices; once it
 * does, the read's answer (null until it answers 200), its absence (its command, code and why) and whether it is still being read.
 * @param {any} S @param {any} D
 */
export function priceReadOf(S, D) {
  const served = capOf(S, D, D.scale.bill.reads.capability)?.status === 'exists';
  return { served, answer: served ? D.prices?.answer ?? null : null, absent: served ? D.prices?.absent ?? null : null, reading: served && D.prices == null };
}

/**
 * One price as the bill takes it: a price with a SKU takes the answer's price for that service and SKU, read from the Cloud Billing Catalog;
 * one the answer lacks stays as the bill declares it and says the read did not carry it; one with no SKU, or with nothing read, is as declared.
 * @param {any} D @param {string} id @param {any} answer
 */
export function priceOf(D, id, answer) {
  const p = D.scale.bill.prices[id];
  if (!answer || !p.sku) return { id, ...p, read: false, notCarried: false };
  const x = answer.skus.find((/** @type {any} */ k) => k.service === p.sku.service && k.sku === p.sku.word);
  return x ? { id, ...p, value: x.price, read: true, notCarried: false, effective: x.effective } : { id, ...p, read: false, notCarried: true };
}

/** A value at a dotted path. @param {any} o @param {string} p */
const at = (o, p) => p.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o);
/** A setting's value as a number: a Kubernetes quantity of memory in GiB, else vCPU or a plain number. @param {any} v */
const amountOf = (v) => (typeof v === 'string' && /i$/.test(v) ? gib(v) : vcpu(v));

/**
 * The traffic a month: requests at today's average rate for the hours at rest, and at the peak's for its hours; bytes sent at today's
 * bytes a request, for the requests served. @param {any} D @param {any} phase @param {number} peakH
 */
function trafficOf(D, phase, peakH) {
  const T = D.platform.traffic, H = D.scale.bill.hoursMonth;
  const perHour = T.window.entries / T.window.hours, bytes = T.bytes.sent / T.window.entries;
  const requests = perHour * (H - peakH) + (phase ? phase.rps * 3600 * peakH : 0);
  const served = perHour * (H - peakH) + (phase ? (phase.rps - phase.refused) * 3600 * peakH : 0);
  return { requests, gib: (served * bytes) / 2 ** 30, perHour, bytes };
}

/**
 * One configuration's bill. Each line is on when its condition holds; each of its terms priced for a month. A committed use discount takes
 * the Pods that run all month (the floor); the Pods a peak adds run its hours only, at the list price.
 * @param {any} D @param {Record<string, Record<string, any>>} P
 * @param {{ load?: string, hours?: number, cost?: string, commit?: string, read?: any }} [o] read: the price read's answer, or null
 */
export function billOf(D, P, o = {}) {
  const B = D.scale.bill, H = B.hoursMonth, Hc = D.scale.health;
  const peakH = ((o.hours ?? 0) * H) / 24;
  const test = peakH > 0 ? loadTestOn(D, P, o.cost ?? D.scale.load.costs[0].id) : null;
  const phase = test ? test.phases.find((/** @type {any} */ p) => p.id === o.load) ?? null : null;
  const commit = B.commitments.find((/** @type {any} */ c) => c.id === (o.commit ?? B.commitments[0].id)) ?? B.commitments[0];
  const traffic = trafficOf(D, phase, peakH);
  const lines = B.lines.map((/** @type {any} */ l) => {
    const on = !l.when || holds(l.when, P, {});
    const v = P[l.tier] ?? {};
    const rest = on ? podsIn(D, P, l.tier, null) : [], peak = on && phase ? podsIn(D, P, l.tier, phase) : rest;
    /** The vCPU or GiB of a tier's Pods, the health sidecar's with each. @param {any[]} ps @param {'cpu' | 'memory'} k */
    const sum = (ps, k) => ps.reduce((a, p) => a + p[k] + (l.health ? Hc[k] : 0), 0);
    const terms = !on ? [] : l.terms.filter((/** @type {any} */ x) => !x.when || holds(x.when, P, {})).map((/** @type {any} */ x) => {
      const pid = typeof x.price === 'string' ? x.price : x.price.prices[v[x.price.setting]];
      const price = priceOf(D, pid, o.read ?? null);
      let qty = 0, listed = 0;
      if (x.per === 'month') qty = 1;
      else if (x.per === 'requests') qty = traffic.requests / 1e6;
      else if (x.per === 'egress') qty = traffic.gib;
      else if (x.per === 'gib-months') qty = gib(x.read ? at(D.platform, x.read) : v[x.setting]);
      else if (x.per === 'setting-hours') qty = Math.max(x.min ?? 0, amountOf(v[x.setting])) * (x.double && v[x.double.setting] === x.double.value ? 2 : 1) * H;
      else if (x.per === 'pod-vcpu' || x.per === 'pod-gib') {
        const k = x.per === 'pod-vcpu' ? 'cpu' : 'memory', base = sum(rest, k) * H, extra = Math.max(0, sum(peak, k) - sum(rest, k)) * peakH;
        qty = base + extra;
        listed = (l.committed ? base * (1 - commit.off) : base) + extra;
      }
      const by = (x.by ?? []).filter((/** @type {any} */ b) => holds(b.when, P, {}));
      const k = (x.share ?? 1) * (x.times ?? 1) * by.reduce((a, /** @type {any} */ b) => a * b.share, 1);
      qty *= k;
      const billed = x.per === 'pod-vcpu' || x.per === 'pod-gib' ? listed * k : qty;
      return { word: x.word, per: x.per, price, qty, by, amount: billed * price.value, off: l.committed && (x.per === 'pod-vcpu' || x.per === 'pod-gib') && rest.length ? commit.off : 0 };
    });
    return { id: l.id, word: l.word, tier: l.tier, art: l.art ?? null, glyph: l.glyph ?? null, on, terms, month: terms.reduce((a, x) => a + x.amount, 0), pods: { rest: rest.length, peak: peak.length } };
  });
  return { lines, month: lines.reduce((a, l) => a + l.month, 0), phase, peakH, traffic, commit, cost: test?.cost ?? costOf(D, o.cost ?? D.scale.load.costs[0].id) };
}

/** What a tier costs a month at rest as it runs now, or null when no line of the bill is the tier's. @param {any} S @param {any} D @param {string} id */
export function monthOf(S, D, id) {
  if (!D.scale.bill.lines.some((/** @type {any} */ l) => l.tier === id)) return null;
  return billOf(D, platformOf(S, D), { read: priceReadOf(S, D).answer }).lines.filter((l) => l.tier === id).reduce((a, l) => a + l.month, 0);
}

// ------------------------------------------------------------------ the estimate

/** Where an estimate starts: from what runs now, at rest, at today's cost of a request, with no commitment. @param {any} D */
export const estimateStart = (D) => ({ basis: 'now', what: {}, load: D.scale.load.loads[D.scale.load.loads.length - 1].id, hours: D.scale.bill.peaks.today, cost: null, commit: D.scale.bill.commitments[0].id });
/** The estimate's choices as they stand. @param {any} S @param {any} D */
export const estOf = (S, D) => S.G.est ?? estimateStart(D);

/** The stages an estimate can start from: those that put something in place. @param {any} D */
export const stagesSet = (D) => D.scale.stages.filter((/** @type {any} */ st) => st.set || st.cost);

/**
 * The settings a basis puts in place, tier by tier: nothing for what runs now; each staged change's settings; or every stage up to one,
 * in order, each over the last. @param {any} S @param {any} D @param {string} basis @returns {Record<string, Record<string, any>>}
 */
export function basisOf(S, D, basis) {
  /** @type {Record<string, Record<string, any>>} */
  const out = {};
  const put = (/** @type {Record<string, Record<string, any>>} */ set) => { for (const [t, v] of Object.entries(set ?? {})) out[t] = { ...(out[t] ?? {}), ...v }; };
  if (basis === 'staged') for (const c of S.X.staged.filter((/** @type {any} */ x) => x.area === 'gcp')) put({ [c.key]: c.now });
  const m = /^stage:(\d+)$/.exec(basis);
  if (m) for (const st of D.scale.stages.filter((/** @type {any} */ x) => x.n <= Number(m[1]))) put(st.set);
  return out;
}

/** The cost of a request the estimate takes: as chosen, else the last the basis's stages bring, else today's. @param {any} D @param {any} E */
export function costFor(D, E) {
  if (E.cost) return E.cost;
  const m = /^stage:(\d+)$/.exec(E.basis);
  const st = m ? [...D.scale.stages].reverse().find((/** @type {any} */ x) => x.n <= Number(m[1]) && x.cost) : null;
  return st?.cost ?? D.scale.load.costs[0].id;
}

/**
 * The estimate as it stands: today's configuration and the one estimated (the basis's settings, then the person's own over them), each
 * billed for the same peak; today's at today's cost of a request and no commitment, the estimate's at its own. With every setting that
 * differs, and each declared load under both, for the Pods, the cost an hour and the classes met.
 * @param {any} S @param {any} D
 */
export function estimateOf(S, D) {
  const E = estOf(S, D), now = platformOf(S, D), over = basisOf(S, D, E.basis);
  for (const [t, v] of Object.entries(E.what)) over[t] = { ...(over[t] ?? {}), .../** @type {any} */ (v) };
  /** @type {Record<string, Record<string, any>>} */
  const est = Object.fromEntries(Object.entries(now).map(([t, v]) => [t, { ...v, ...(over[t] ?? {}) }]));
  const today = D.scale.load.costs[0].id, cost = costFor(D, E), reads = priceReadOf(S, D), read = reads.answer;
  const a = billOf(D, now, { load: E.load, hours: E.hours, cost: today, commit: D.scale.bill.commitments[0].id, read });
  const b = billOf(D, est, { load: E.load, hours: E.hours, cost, commit: E.commit, read });
  const changed = tiersOf(D).flatMap((/** @type {any} */ t) => t.settings.filter((/** @type {any} */ s) => (inForce(s, est[t.id]) || inForce(s, now[t.id])) && est[t.id][s.id] !== now[t.id][s.id]).map((/** @type {any} */ s) => ({ tier: t.id, setting: s, was: now[t.id][s.id], now: est[t.id][s.id] })));
  const la = loadTestOn(D, now, today), lb = loadTestOn(D, est, cost);
  const loads = la.phases.map((/** @type {any} */ p, /** @type {number} */ i) => ({ id: p.id, word: p.word, glyph: p.glyph, now: p, est: lb.phases[i] }));
  // Each configuration scaled down (at rest, between peaks) and scaled up (at the peak's load): every tier's Pods, and what the whole platform
  // costs an hour held there (its bill with every hour at that end, over the hours of a month).
  const H = D.scale.bill.hoursMonth;
  /** @param {Record<string, Record<string, any>>} P @param {string} c @param {string} commit */
  const ends = (P, c, commit) => {
    const phase = loadTestOn(D, P, c).phases.find((/** @type {any} */ p) => p.id === E.load) ?? null;
    const pods = (/** @type {any} */ ph) => tiersOf(D).filter((/** @type {any} */ t) => t.pods).map((/** @type {any} */ t) => ({ tier: t.id, n: podsIn(D, P, t.id, ph).length }));
    return {
      down: { pods: pods(null), hour: billOf(D, P, { hours: 0, cost: c, commit, read }).month / H },
      up: { phase, pods: pods(phase), hour: billOf(D, P, { load: E.load, hours: 24, cost: c, commit, read }).month / H },
    };
  };
  const scaled = { now: ends(now, today, D.scale.bill.commitments[0].id), est: ends(est, cost, E.commit) };
  // The rules, held to the whole configuration estimated: what it would stand on, the most severe first.
  const order = ['danger', 'warn', 'info'], F = gcpFactsOf(S);
  const found = D.scale.rules.filter((/** @type {any} */ r) => holds(r.when, est, F)).sort((/** @type {any} */ x, /** @type {any} */ y) => order.indexOf(x.severity) - order.indexOf(y.severity));
  return { E, P: now, Q: est, now: a, est: b, changed, found, cost: costOf(D, cost), loads, scaled, read: !!read, reads };
}
