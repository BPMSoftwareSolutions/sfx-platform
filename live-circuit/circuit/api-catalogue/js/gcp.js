// @ts-check
/**
 * Google Cloud as the screens manage it, as one model: the platform sfx-api runs on (D.platform, what read-gcp-platform answers) under the
 * strategy for being reliable at scale (data/scale.json): each tier with every setting a person can change and its value now, the Pods each
 * tier runs and the kernels in each, what a tier costs, the findings a setting raises (each with the repair that clears it), the plan a change
 * makes (every object it would create, change or destroy, with each setting before and after), the change applied and read back, the stages
 * of the roadmap and whether each one's exit holds, the classes of service and what each measures, and the declared load test at its three
 * loads. Every tier, setting, rule, class, stage and load is data; nothing here names one. Pure.
 *
 * Adopted from the API catalogue maintenance design (sfx-website designs/api-catalogue-maintenance/js/gcp.js, at the revision the adoption
 * commit names). Its departure: a plan, an apply and a load test take `ran`, the answer of the command the page admitted on the person's word
 * (js/engineering-runs.js ranOf); without it each is the design's simulation, a run's ID the digest of what ran, which only the scene replays use.
 */
import { sha256 } from './sha256.js';
import { runIdOf, clockOf } from './engineering.js';

/** A value at a dotted path. @param {any} o @param {string} p */
const at = (o, p) => p.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o);
/** Gibibytes in a Kubernetes quantity. @param {string | number | null} q */
export const gib = (q) => { const s = String(q ?? 0); const n = parseFloat(s); return /Mi$/.test(s) ? n / 1024 : /Gi$/.test(s) ? n : n; };
/** vCPU in a Kubernetes quantity. @param {string | number | null} q */
export const vcpu = (q) => { const s = String(q ?? 0); return /m$/.test(s) ? parseFloat(s) / 1000 : parseFloat(s); };

/** What the screens start from: nothing changed on Google Cloud, no load test run. @param {any} D */
export const gcpOf = (D) => ({ set: {}, receipts: {}, load: null, at: null, cost: D.scale.load.costs[0].id });

/** One tier. @param {any} D @param {string} id */
export const tierOf = (D, id) => D.scale.tiers.find((/** @type {any} */ t) => t.id === id) ?? null;
/** The tiers, each in its column of the platform. @param {any} D */
export const tiersOf = (D) => D.scale.tiers;

/** A setting's value now, as sfx-api's files hold it: read where it names, else as the record states it. @param {any} D @param {any} s */
export function todayOf(D, s) {
  if (!s.read) return s.today ?? null;
  const v = at(D.platform, s.read);
  const hit = s.choices.find((/** @type {any} */ c) => c.value === v || String(c.value) === String(v));
  return hit ? hit.value : v ?? null;
}

/** Every setting of a tier as it stands: as read, then as applied here. @param {any} S @param {any} D @param {string} id @returns {Record<string, any>} */
export function valuesOf(S, D, id) {
  const t = tierOf(D, id);
  const base = Object.fromEntries((t?.settings ?? []).map((/** @type {any} */ s) => [s.id, todayOf(D, s)]));
  return { ...base, ...(S.G.set[id] ?? {}) };
}

/** The platform's values, every tier, with one tier's replaced (what an editor would make). @param {any} S @param {any} D @param {string} [tier] @param {Record<string, any>} [over] */
export function platformOf(S, D, tier, over) {
  /** @type {Record<string, Record<string, any>>} */
  const P = {};
  for (const t of D.scale.tiers) P[t.id] = valuesOf(S, D, t.id);
  if (tier && over) P[tier] = { ...P[tier], ...over };
  return P;
}

/** Is a setting shown and in force? (A worker's floor is only once workers run in their own Pods.) @param {any} s @param {Record<string, any>} v */
export const inForce = (s, v) => !s.only || ('not' in s.only ? v[s.only.setting] !== s.only.not : v[s.only.setting] === s.only.value);

// ------------------------------------------------------------------ conditions: the rules' and the stages' one grammar

/**
 * Does a condition hold? A setting compared (tier, setting, op, value), a fact of the state, or all, any and not of them.
 * @param {any} c @param {Record<string, Record<string, any>>} P @param {Record<string, boolean>} F
 * @returns {boolean}
 */
export function holds(c, P, F) {
  if (c.all) return c.all.every((/** @type {any} */ x) => holds(x, P, F));
  if (c.any) return c.any.some((/** @type {any} */ x) => holds(x, P, F));
  if (c.not) return !holds(c.not, P, F);
  if (c.fact) return !!F[c.fact];
  const v = P[c.tier]?.[c.setting];
  const a = typeof c.value === 'number' ? Number(v ?? 0) : v, b = c.value;
  switch (c.op) {
    case '=': return a === b;
    case '!=': return a !== b;
    case '<': return a < b;
    case '<=': return a <= b;
    case '>': return a > b;
    case '>=': return a >= b;
    default: throw new Error(`no op ${c.op}`);
  }
}

/** The facts of a state the stages hold to: a load test run, its peak met, a service declared and active; and the work only another repository delivers, which never holds here. @param {any} S */
export function gcpFactsOf(S) {
  const L = S.G.load;
  const peak = L?.phases.at(-1);
  const active = S.snaps?.[S.pointer]?.commands ?? [];
  return {
    'load-run': !!L,
    'load-met': !!peak && Object.values(peak.classes).every((/** @type {any} */ c) => c.verdict !== 'missed'),
    'service-active': active.some((/** @type {any} */ c) => c.service),
    elsewhere: false,
  };
}

/** The findings on a tier: each rule that names it and holds, with the values it would hold on (an editor's). @param {any} S @param {any} D @param {string} tier @param {Record<string, any>} [over] */
export function findingsOn(S, D, tier, over) {
  const P = platformOf(S, D, tier, over), F = gcpFactsOf(S);
  return D.scale.rules.filter((/** @type {any} */ r) => r.on.includes(tier) && holds(r.when, P, F));
}

/** Every finding on the platform, the most severe first, each once. @param {any} S @param {any} D */
export function findingsAll(S, D) {
  const P = platformOf(S, D), F = gcpFactsOf(S), order = ['danger', 'warn', 'info'];
  return D.scale.rules.filter((/** @type {any} */ r) => holds(r.when, P, F)).sort((/** @type {any} */ a, /** @type {any} */ b) => order.indexOf(a.severity) - order.indexOf(b.severity));
}

/** Where a stage stands: met when its exit's condition holds here, else open. @param {any} S @param {any} D @param {any} st */
export const stageMet = (S, D, st) => holds(st.met, platformOf(S, D), gcpFactsOf(S));

// ------------------------------------------------------------------ the Pods each tier runs, and the kernels in each

/** Each kernel of a role, by language, as the host runs it. @param {any} D @param {string} role @param {string} [lang] */
const kernelsOf = (D, role, lang) => {
  const r = D.platform.roles.find((/** @type {any} */ x) => x.role === role);
  return Object.entries(r?.instances ?? {}).filter(([l]) => !lang || l === lang).flatMap(([l, n]) => Array.from({ length: Number(n) }, () => ({ role, lang: l })));
};

/** The roles a request Pod runs: its own, and every tier's that does not run in Pods of its own. @param {any} D @param {Record<string, Record<string, any>>} P */
function requestRoles(D, P) {
  const roles = [...tierOf(D, 'request').roles];
  for (const t of D.scale.tiers.filter((/** @type {any} */ x) => x.split)) if (P[t.id].split !== 'own') roles.push(...t.roles);
  return roles;
}

/**
 * The Pods a tier runs now: at rest its floor (a fixed count when nothing scales it), or as many as the load test's phase open holds. Each
 * Pod has its zone (spread round the zones its tier is spread over) and every kernel it runs, by role and language.
 * @param {any} S @param {any} D @param {string} id
 * @returns {{ id: string, zone: number, kernels: { role: string, lang: string }[], lang?: string, cpu: number, memory: number }[]}
 */
export function podsOf(S, D, id) {
  const t = tierOf(D, id), P = platformOf(S, D);
  if (!t?.pods) return [];
  const phase = S.G.load && S.G.at != null ? S.G.load.phases[S.G.at] : null;
  const zones = Math.max(1, Number(P.request.zones ?? 1));
  if (id === 'request') {
    const n = phase ? phase.pods : Number(P.request.floor ?? 0);
    const kernels = requestRoles(D, P).flatMap((r) => kernelsOf(D, r));
    return Array.from({ length: n }, (_, i) => ({ id: `request-${i + 1}`, zone: i % zones, kernels, cpu: vcpu(P.request.cpu), memory: gib(P.request.memory) }));
  }
  if (P[id].split !== 'own') return [];
  const W = D.scale.load.workerPod;
  if (id === 'workers') {
    return t.languages.flatMap((/** @type {string} */ lang) => {
      const n = phase && lang === 'csharp' ? phase.workers.pods : Number(P.workers[lang] ?? 0);
      const kernels = t.roles.flatMap((/** @type {string} */ r) => kernelsOf(D, r, lang));
      return Array.from({ length: n }, (_, i) => ({ id: `worker-${lang}-${i + 1}`, zone: i % zones, lang, kernels, cpu: W.cpu, memory: W.memory }));
    });
  }
  return [{ id: `${id}-1`, zone: 0, kernels: t.roles.flatMap((/** @type {string} */ r) => kernelsOf(D, r)), cpu: W.cpu, memory: W.memory }];
}

/** Every kernel the host runs, by role. @param {any} D */
export const allKernels = (D) => D.platform.roles.flatMap((/** @type {any} */ r) => kernelsOf(D, r.role));

// ------------------------------------------------------------------ what it costs

/** A Pod's price an hour, for what it requests (Autopilot bills requests per second). @param {any} D @param {number} cpu @param {number} memory @param {boolean} [health] */
export function podHour(D, cpu, memory, health = false) {
  const Pr = D.scale.prices, H = D.scale.health;
  return (cpu + (health ? H.cpu : 0)) * Pr.vcpuHour + (memory + (health ? H.memory : 0)) * Pr.gibHour;
}

/** What a tier costs a month at rest, or null where the record prices it elsewhere. @param {any} S @param {any} D @param {string} id */
export function monthOf(S, D, id) {
  const t = tierOf(D, id), Pr = D.scale.prices, P = platformOf(S, D);
  if (t.pods) {
    const rest = { ...S, G: { ...S.G, at: null } };
    return podsOf(rest, D, id).reduce((a, p) => a + podHour(D, p.cpu, p.memory, id === 'request') * Pr.hoursMonth, 0);
  }
  if (t.cost?.month === 'edge') return Pr.edgeMonth;
  if (t.cost?.month === 'databases') return Pr.databasesMonth;
  if (t.cost?.month === 'storage') return P.vault.storage === 'filestore-zonal' ? Pr.filestoreZonalMonth : P.vault.storage === 'filestore-regional' ? Pr.filestoreRegionalMonth : null;
  return null;
}

// ------------------------------------------------------------------ changes: planned, staged, applied

/** A choice's words. @param {any} s @param {any} v */
export const wordOf = (s, v) => s.choices.find((/** @type {any} */ c) => c.value === v)?.word ?? (v == null ? '—' : String(v));

/**
 * The plan of a tier's change: each object it would create, change or destroy, with every setting that changes on it, before and after. An
 * object stands while any setting on it is other than its `none`; a setting with no `none` stands always.
 * @param {any} D @param {string} tier @param {Record<string, any>} was @param {Record<string, any>} now
 * @returns {{ op: string, addr: string, settings: [string, string, string][] }[]}
 */
export function tierPlanOf(D, tier, was, now) {
  const t = tierOf(D, tier);
  /** @type {Map<string, any[]>} */
  const by = new Map();
  for (const s of t.settings) { if (!by.has(s.object)) by.set(s.object, []); /** @type {any[]} */ (by.get(s.object)).push(s); }
  const rows = [];
  for (const [addr, ss] of by) {
    const stands = (/** @type {Record<string, any>} */ v) => ss.some((s) => !('none' in s) || (v[s.id] !== s.none && v[s.id] != null && inForce(s, v)));
    const a = stands(was), b = stands(now);
    const changed = ss.filter((s) => was[s.id] !== now[s.id] && (inForce(s, now) || inForce(s, was)));
    if (!changed.length && a === b) continue;
    const op = !a && b ? 'create' : a && !b ? 'destroy' : 'update';
    if (op === 'update' && !changed.length) continue;
    rows.push({ op, addr, settings: changed.map((s) => /** @type {[string, string, string]} */ ([s.field, wordOf(s, was[s.id]), wordOf(s, now[s.id])])) });
  }
  return rows;
}

/** A tier's change from an editor's values. @param {any} S @param {any} D @param {string} tier @param {Record<string, any>} values */
export function scaleChange(S, D, tier, values) {
  const t = tierOf(D, tier), was = valuesOf(S, D, tier);
  const now = Object.fromEntries(t.settings.map((/** @type {any} */ s) => [s.id, values[s.id] === undefined ? was[s.id] : values[s.id]]));
  const digest = sha256(JSON.stringify({ tier, now }));
  return { id: `x${S.X.n + 1}`, area: 'gcp', verb: t.verb, key: tier, full: t.word, was, now, digest, pre: null };
}

/** A tier's change as its command reads it: each setting that changes, on the object and field it sets, before and after. @param {any} D @param {any} c */
export const changesOf = (D, c) => tierOf(D, c.key).settings.filter((/** @type {any} */ s) => c.was[s.id] !== c.now[s.id]).map((/** @type {any} */ s) => ({ setting: s.id, object: s.object, field: s.field, before: c.was[s.id] ?? null, after: c.now[s.id] ?? null }));

/** A plan's rows as the model draws them, from a command's answer: each object it would create, change or destroy, with its settings. @param {any} a */
const planFrom = (a) => (a.changes ?? []).map((/** @type {any} */ x) => ({ op: x.op, addr: x.address, settings: (x.settings ?? []).map((/** @type {any} */ s) => /** @type {[string, string, string]} */ ([s.name, String(s.before ?? '—'), String(s.after ?? '—')])) }));

/**
 * A change's plan: a dry run that keeps nothing, with the findings the change would stand on. Given `ran` (the plan command's answer), its
 * plan and digest are the answer's; else the design's simulation.
 * @param {any} S @param {any} D @param {any} c @param {{ run: string, ms: number, answer: any } | null} [ran]
 */
export function planRun(S, D, c, ran = null) {
  const found = findingsOn(S, D, c.key, c.now);
  const ok = !found.some((/** @type {any} */ f) => f.severity === 'danger');
  if (ran) return { digest: c.digest, run: ran.run, ms: ran.ms, ok, plan: planFrom(ran.answer), planDigest: ran.answer.planDigest ?? null, found: found.map((/** @type {any} */ f) => f.id), simulated: false };
  const plan = tierPlanOf(D, c.key, c.was, c.now);
  return { digest: c.digest, run: runIdOf(`plan|${c.key}|${c.digest}`), ms: 240 + (c.digest.charCodeAt(0) % 9) * 37, ok, plan, planDigest: sha256(JSON.stringify(plan)), found: found.map((/** @type {any} */ f) => f.id), simulated: true };
}

/**
 * Apply a staged change by its plan's digest: refused when its plan is not of this change, or would stand on a danger; else applied and read
 * back. Given `ran` (the apply command's answer, or ok false with the code it refused with), the gate and the receipt are the command's; else
 * the design's simulation.
 * @param {any} S @param {any} D @param {string} id @param {{ ok: boolean, run: string, at: string, code?: string | null, answer?: any } | null} [ran]
 */
export function applyScale(S, D, id, ran = null) {
  const c = S.X.staged.find((/** @type {any} */ x) => x.id === id);
  if (!c) return { S, receipt: null };
  const at_ = ran?.at ?? clockOf(D, S.X.n + 1), run = ran?.run ?? runIdOf(`apply|${c.key}|${c.digest}`);
  const X = { ...S.X, n: S.X.n + 1, staged: S.X.staged.filter((/** @type {any} */ x) => x.id !== id) };
  const refuse = (/** @type {string} */ code) => { const receipt = { ok: false, code, run, at: at_ }; return { S: { ...S, X: { ...S.X, n: S.X.n + 1 }, G: { ...S.G, receipts: { ...S.G.receipts, [c.key]: receipt } } }, receipt }; };
  if (ran && !ran.ok) return refuse(String(ran.code ?? ''));
  if (!ran) {
    const danger = findingsOn(S, D, c.key, c.now).filter((/** @type {any} */ f) => f.severity === 'danger');
    if (!c.pre || c.pre.digest !== c.digest) return refuse(D.surface.engineering.codes.plan);
    if (danger.length) return refuse(danger[0].id);
  }
  const receipt = { ok: true, run, at: at_, plan: ran?.answer?.changes ? planFrom(ran.answer) : c.pre?.plan ?? [], read: ran?.answer?.digest ?? sha256(JSON.stringify(c.now)) };
  return { S: { ...S, X, G: { ...S.G, set: { ...S.G.set, [c.key]: c.now }, receipts: { ...S.G.receipts, [c.key]: receipt }, load: null, at: null } }, receipt };
}

// ------------------------------------------------------------------ the classes of service

/** What a class measures now: as staging measured it, or as the load test's phase open did; with its verdict against its objective. @param {any} S @param {any} D @param {any} k */
export function classNow(S, D, k) {
  const phase = S.G.load && S.G.at != null ? S.G.load.phases[S.G.at] : null;
  if (phase?.classes[k.id]) return { ...phase.classes[k.id], by: 'load' };
  if (!k.today) return { value: null, verdict: 'unobserved', by: 'none' };
  if (k.today.kind === 'named') return { value: null, verdict: 'derived', by: 'record' };
  const v = at(D.platform, k.today.read);
  if (v == null) return { value: null, verdict: 'unobserved', by: 'none' };
  const met = k.goal.kind === 'ratio' ? v >= k.goal.value : v <= k.goal.value;
  return { value: v, verdict: met ? 'met' : 'missed', by: 'staging' };
}

// ------------------------------------------------------------------ the load test

/** Requests a second at a load. @param {any} D @param {any} l */
export function rpsOf(D, l) {
  const U = D.scale.load.users, busy = D.platform.traffic.busiest.requests / 3600;
  if (l.from === 'busiest') return busy;
  if (l.times) return busy * l.times;
  return (l.users * U.perMinute / 60) * U.peak;
}

/** The cost of a request a profile names: measured (read from the replay) or the stage's target. @param {any} D @param {string} id */
export function costOf(D, id) {
  const c = D.scale.load.costs.find((/** @type {any} */ x) => x.id === id) ?? D.scale.load.costs[0];
  const v = (/** @type {any} */ x) => (typeof x === 'number' ? x : at(D.platform, x.read));
  return { id: c.id, word: c.word, kind: c.kind, seconds: v(c.seconds), cpuSeconds: v(c.cpuSeconds) };
}

/**
 * The declared load test, played on the platform as it stands, at each of its loads, with a request's cost as a profile names it. Each phase:
 * the requests a second, what one request Pod serves (its kernels are serial, and its CPU bounds it), the Pods the autoscaler asks for and
 * holds, how busy they run, the kernel wait and the p95 it gives, the requests refused busy, what it uses and costs an hour, the runs in
 * flight and the worker Pods they need, how long the autoscaler takes to get there, and each class's verdict. Given `ran` (the answer of
 * run-declared-load-test, admitted on the person's word), every phase is what it measured; else the model, the design's simulation, which
 * only the scene replays use.
 * @param {any} S @param {any} D @param {string} costId @param {{ run: string, answer: any } | null} [ran]
 */
export function loadTest(S, D, costId, ran = null) {
  if (ran) { const a = ran.answer; return { cost: a.cost ?? costOf(D, costId), run: ran.run, phases: a.phases, measured: true }; }
  const L = D.scale.load, P = platformOf(S, D), cost = costOf(D, costId), Pr = D.scale.prices;
  const cpu = vcpu(P.request.cpu), mem = gib(P.request.memory), k = L.kernelsPerPod;
  const cap = Math.min(k / cost.seconds, cpu / cost.cpuSeconds);
  const floor = Number(P.request.floor ?? 0), scales = P.request.scalesOn !== 'none';
  const most = scales ? Number(P.request.most ?? floor) : floor;
  const zones = Number(P.request.zones ?? 1);
  const runShare = D.platform.traffic.classes[L.runsFrom].share;
  const goal = (/** @type {string} */ id) => D.scale.classes.find((/** @type {any} */ x) => x.id === id).goal.value;
  const phases = L.loads.map((/** @type {any} */ l) => {
    const rps = rpsOf(D, l);
    const aim = Number(P.request.target ?? L.utilization);
    const need = Math.max(1, Math.ceil(rps / (cap * aim)));
    const pods = scales ? Math.min(most, Math.max(floor, need)) : floor;
    const served = Math.min(rps, pods * cap);
    const u = pods ? rps / (pods * cap) : Infinity;
    const busy = u >= 1;
    const wait = busy ? L.busySeconds : (L.waitTail * cost.seconds * u) / (k * (1 - u));
    const p95 = cost.seconds * L.tail + wait;
    const refused = Math.max(0, rps - served);
    // The autoscaler adds the larger of 100% or its step of Pods a period; a Pod beyond the floor waits for a node.
    let p = Math.max(1, floor), secs = 0;
    while (scales && p < pods) { p += Math.max(p, L.hpaStepPods); secs += L.hpaPeriodSeconds; }
    if (scales && pods > floor) secs += L.nodeStartSeconds;
    // Runs: at the 10K load the builders' runs; otherwise the share of requests that admit a run today.
    const runsPerSecond = l.users ? (l.users * L.users.builders) / L.users.runEverySeconds : rps * runShare;
    const inFlight = runsPerSecond * L.users.runSeconds;
    const own = P.workers.split === 'own';
    const wNeed = Math.ceil(inFlight / L.runsPerWorkerPod);
    const wPods = own ? (P.workers.scalesOn === 'queue' ? Math.max(Number(P.workers.csharp ?? 0), wNeed) : Number(P.workers.csharp ?? 0)) : 0;
    const slots = own ? wPods * L.runsPerWorkerPod : pods * L.runsPerWorkerPod;
    const hour = pods * podHour(D, cpu, mem, true) + wPods * podHour(D, L.workerPod.cpu, L.workerPod.memory);
    const avail = rps ? served / rps : 1;
    /** @param {number} v @param {number} goal */
    const under = (v, goal) => (v <= goal ? 'met' : 'missed');
    // Each class the load test measures, against its own goal: availability needs two Pods across two zones as well.
    const spread = pods >= 2 && zones >= 2;
    /** @type {Record<string, { value: number, verdict: string }>} */
    const measured = { A: { value: avail, verdict: spread && avail >= goal('A') ? 'met' : 'missed' }, L1: { value: p95, verdict: under(p95, goal('L1')) }, L3: { value: p95, verdict: under(p95, goal('L3')) }, C: { value: wait, verdict: !busy && wait <= goal('C') ? 'met' : 'missed' }, R: { value: inFlight, verdict: slots >= inFlight ? 'met' : 'missed' } };
    const classes = Object.fromEntries(L.measures.map((/** @type {string} */ id) => [id, measured[id]]));
    return { id: l.id, word: l.word, glyph: l.glyph, rps, cap, need, pods, u, busy, wait, p95, refused, used: served * cost.cpuSeconds, hour, secs, workers: { runsPerSecond, inFlight, need: wNeed, pods: wPods, slots }, classes };
  });
  return { cost, run: runIdOf(`load|${cost.id}|${sha256(JSON.stringify(P))}`), phases, measured: false };
}
