// @ts-check
/**
 * Publishing any number of capabilities, as the catalogue's store keeps them (D.active) and the publisher's runs left them (D.runs): the basis a person stages against (the pointer and the index, read; a document only when it is opened), what they stage
 * (D.staged: each document whole, its fixtures beside it), the request Publish sends (contracts/change-request: only the changes
 * picked, whole, named by a key so a retry makes the same candidate), the activation plan (contracts/plan: what is verified fresh and why,
 * what is reused and from which run and revision, what proves no success and is counted apart), the activation that runs it and moves the
 * pointer by a conditional write (every kernel then answers from it, each first request reading only the documents it changed), a rebase
 * when another person moved it, a roll back that checks before it moves it, and Read again, which reads the pointer, the index and the
 * outlines the page does not hold, and admits nothing. A run that ended with no receipt blocks nothing: it may still be writing until the
 * delivery limit has passed, and is settled after it (CAT-STATE). Every receipt (contracts/receipt) carries its cost, and every figure the
 * page shows is judged by the capability catalogue contract's objectives (publishing.json `objectives`) by one rule (judgeOf): holds,
 * misses, not verified or not available yet (CAT-SIGNALS), and what each objective can reach is computed from its feasibility (reachOf:
 * reachable, narrow, not reachable, unverified). The design admits no run: each is simulated from data/publishing.json's measured figures
 * (every publisher run from the floor today's Read again run measured, every read and request at a warm request and the host's cost per byte, the click before
 * admission) and named by the digest of what ran. Pure: it names nothing its data holds.
 *
 * The API catalogue maintenance design's own model, taken whole (sfx-website ef3ede04). In the platform its D is what app.js hands it
 * (publishingD): in the scene replays the store as the design's readers took it on 2026-12-17 (the tests' evidence, never served), and in the
 * page the store as the page reads it (js/publishing-of.js: the pointer, the index, the outlines and the receipts). The page never plays a
 * run here: Publish, Activate and Roll back admit publish-host-capabilities on the person's word (js/page.js), and Read again reads again and
 * admits nothing.
 */
import { sha256 } from './sha256.js';

const enc = new TextEncoder();
/** The UTF-8 size of a value as JSON (or of a text). @param {any} v */
export const sizeOf = (v) => enc.encode(typeof v === 'string' ? v : JSON.stringify(v)).length;
/** @param {any} v */
const dig = (v) => `sha256:${sha256(typeof v === 'string' ? v : JSON.stringify(v))}`;
const ACTIONS = ['add', 'revise', 'fixtures', 'route', 'retire'];

// ------------------------------------------------------------------ the store as read

/** Each generation the store keeps, as read, by number. @param {any} D */
const storeGens = (D) => new Map(D.active.generations.map((/** @type {any} */ g) => [g.generation, g]));

/**
 * The index of a generation the store keeps: the active one's commands, each change since undone back to it.
 * @param {any} D @param {number} n @returns {any[]}
 */
export function indexAt(D, n) {
  const byId = new Map(D.active.commands.map((/** @type {any} */ c) => [c.id, { ...c }]));
  for (const g of [...D.active.generations].reverse()) {
    if (g.generation <= n) break;
    for (const d of g.changed?.detail ?? []) {
      if (!d.before) { byId.delete(d.id); continue; }
      const e = byId.get(d.id);
      const out = new Set(d.added.map((/** @type {any} */ f) => f.digest));
      byId.set(d.id, { ...e, document: d.before, fixtures: [...e.fixtures.filter((/** @type {any} */ f) => !out.has(f.digest)), ...d.dropped] });
    }
    for (const id of g.changed?.retired ?? []) if (!byId.has(id)) byId.set(id, null);
  }
  return [...byId.values()].filter(Boolean);
}

/** The run that published or activated a generation the store keeps, from its receipt. @param {any} D @param {number} n @param {string} op */
const runOfGen = (D, n, op) => D.runs.runs.find((/** @type {any} */ r) => r.receipt?.generation === n && r.receipt.operation === op && r.receipt.status === (op === 'publish' ? 'PUBLISHED' : 'ACTIVATED')) ?? null;

/**
 * The evidence an activation left, by command, its observations in their order, each with the image it ran in. The store's v1 evidence
 * names no image: the simulation takes it to have run in the image catalogue.json's host serves, the one the store was read under.
 * @param {any} e @param {string} image
 */
const evidenceOf = (e, image) => {
  /** @type {Record<string, any[]>} */
  const obs = {};
  for (const o of [...e.observations].sort((a, b) => a.ordinal - b.ordinal)) (obs[o.capability] ??= []).push({ outcome: o.outcome, passed: o.passed, run: e.run, revision: o.revision, image });
  return { run: e.run, obs };
};

/** A generation's manifest: the index by digest (a document, its fixtures and its route per command), what Publish writes for it. @param {number} n @param {string | null} follows @param {any[]} index */
export const manifestOf = (n, follows, index) => ({ generation: n, follows, commands: index.map((e) => ({ id: e.id, document: e.document.digest, fixtures: e.fixtures.map((/** @type {any} */ f) => f.digest), route: e.route })) });

/** The index as read-index answers it: each command's entry (its route, callers and calls, its document and fixtures by digest and size, each fixture with what it expects and proves), never a body or an outline. @param {any[]} index */
const indexRead = (index) => sizeOf(index.map((e) => ({ id: e.id, route: e.route, callers: e.callers, document: e.document, fixtures: e.fixtures.map((/** @type {any} */ f) => ({ digest: f.digest, bytes: f.bytes, outcome: f.outcome, proves: f.proves })), calls: e.calls })));
/** The outlines read-outlines answers for the commands whose document's outline the page does not hold yet. @param {any[]} index @param {Set<string>} held */
const outlinesRead = (index, held) => { const want = index.filter((e) => e.outline && !held.has(e.document.digest)); return { n: want.length, bytes: want.length ? sizeOf(want.map((e) => e.outline)) : 0, digests: want.map((e) => e.document.digest) }; };
/** What one read of so many bytes takes: the read's fixed time, then its bytes. @param {any} R @param {number} bytes */
const readMsOf = (R, bytes) => Math.round(R.requestMs + bytes * R.hostPerByte);
/** What a kernel takes to read so many bytes from the store, inside the cluster: one object's own read and the bytes. @param {any} R @param {number} bytes */
const storeReadMs = (R, bytes) => Math.round(R.storeMs + bytes * R.hostPerByte);
/** What passes between the person's click and the run's admission: the request carried through the API host. @param {any} R @param {number} sent */
export const beforeMsOf = (R, sent) => readMsOf(R, sent);

/**
 * The image the cluster serves: catalogue.json's host, or, when a scene starts on a release, its next revision (a new image, named by the
 * digest of what it follows: the design builds none).
 * @param {any} D @param {{ release?: boolean }} start
 */
export function servingOf(D, start) {
  const H = D.catalogue.host;
  return start.release ? { image: dig({ follows: H.image, revision: H.revision + 1 }), revision: H.revision + 1, release: true } : { image: H.image, revision: H.revision, release: false };
}

/**
 * The reads Read again or the page's opening makes, each with its time, two in flight at a time by rank: the pointer and the active index
 * first (what the page's first draw waits on), then the outlines the page does not hold yet and the receipts the publisher's runs left.
 * @param {any} P @param {any} D @param {any[]} index @param {number} n
 */
function readsAt(P, D, index, n) {
  const R = ratesOf(D), O = outlinesRead(index, P.held), bytes = indexRead(index), receipts = sizeOf(D.runs.runs.map((/** @type {any} */ r) => r.receipt).filter(Boolean));
  const reads = [
    { what: 'pointer', key: null, bytes: D.active.pointer.bytes, ms: readMsOf(R, D.active.pointer.bytes) },
    { what: 'index', key: n, bytes, n: index.length, ms: readMsOf(R, bytes) },
    ...(O.n ? [{ what: 'outlines', key: n, bytes: O.bytes, n: O.n, ms: readMsOf(R, O.bytes) }] : []),
    { what: 'receipts', key: null, bytes: receipts, ms: readMsOf(R, receipts) },
  ];
  const rank = (/** @type {string[]} */ w) => Math.max(0, ...reads.filter((r) => w.includes(r.what)).map((r) => r.ms));
  const first = rank(['pointer', 'index']), rest = rank(['outlines', 'receipts']);
  return { reads, held: new Set([...P.held, ...O.digests]), first, ms: first + rest, overhead: R.shellMs + R.drawMs };
}

/**
 * The publishing state a scene or the page starts from: the pointer and the generation it names (the basis: a generation the store
 * keeps, the active one unless named), the generations up to it, each activation's evidence, the store's runs, the clock at the read,
 * the image the cluster serves, and the reads the page made to open (the pointer, the index, then every outline at once) with the time
 * the page took to draw from them.
 * @param {any} D @param {{ basis?: number, faults?: any[], release?: boolean }} [start]
 */
export function publishingOf(D, start = {}) {
  const all = storeGens(D), n = start.basis ?? D.active.generations.at(-1).generation, g = all.get(n);
  const act = runOfGen(D, n, 'activate');
  const version = n === D.active.generations.at(-1).generation ? D.active.pointer.version : act?.receipt.pointer.after;
  const gens = D.active.generations.filter((/** @type {any} */ x) => x.generation <= n).map((/** @type {any} */ x) => ({
    generation: x.generation, digest: x.digest, follows: x.follows, state: x.generation === n ? 'active' : 'kept', made: 'store',
    publish: runOfGen(D, x.generation, 'publish')?.run ?? null, activate: runOfGen(D, x.generation, 'activate')?.run ?? null,
    changes: x.changed ? ACTIONS.flatMap((a) => (x.changed[{ add: 'added', revise: 'revised', fixtures: 'fixtures', route: 'routes', retire: 'retired' }[a]] ?? []).map((/** @type {string} */ id) => ({ capability: id, action: a }))) : [],
    index: null, key: null, by: null,
  }));
  /** @type {Record<number, any>} */
  const ev = {};
  // The store's activations were run by the person the page opens for.
  for (const e of D.runs.evidence) if (e.generation <= n) ev[e.generation] = { ...evidenceOf(e, D.catalogue.host.image), by: D.publishing.people[0].id };
  const index = indexAt(D, n);
  // The store keeps every object of every generation it keeps, by digest.
  const kept = D.active.generations.filter((/** @type {any} */ x) => x.generation <= n).flatMap((/** @type {any} */ x) => indexAt(D, x.generation));
  const clock = Date.parse(act && n !== D.active.generations.at(-1).generation ? act.completed : D.active.source.read);
  const opened = D.liveCatalogue ? null : readsAt({ held: new Set() }, D, index, n);
  return {
    at: n, pointer: { generation: n, digest: g.digest, version: version == null ? null : String(version) }, gens, ev,
    staged: [], base: {}, person: D.publishing.people[0].id, runs: [], faults: [...(start.faults ?? [])],
    clock, open: null, moved: null, tie: null, serving: D.liveCatalogue ? null : servingOf(D, start), moves: [],
    // The page first draws after the shell, the pointer and the index; its history fills in as the rest of the reads arrive.
    reads: opened?.reads ?? [], held: opened?.held ?? new Set(), pages: opened ? [{ ms: opened.overhead + opened.first, whole: opened.overhead + opened.ms, reads: opened.reads.length }] : [],
    store: new Set(kept.flatMap((e) => [e.document.digest, ...e.fixtures.map((/** @type {any} */ f) => f.digest)])),
  };
}

/** A generation, by number. @param {any} P @param {number} n */
export const genAt = (P, n) => P.gens?.find((/** @type {any} */ g) => g.generation === n) ?? null;
/** The index of a generation: one the design made keeps its own; one the store keeps is read from it. @param {any} P @param {any} D @param {number} n */
export const indexOf = (P, D, n) => genAt(P, n)?.index ?? indexAt(D, n);
/** The active index. @param {any} P @param {any} D */
export const activeIndex = (P, D) => indexOf(P, D, P.pointer.generation);
/** The runs the store keeps for the publisher, newest last, with those the design played after them. @param {any} P @param {any} D */
export const runsOf = (P, D) => [...D.runs.runs.map((/** @type {any} */ r) => ({ ...r, store: true })), ...P.runs];

// ------------------------------------------------------------------ what is staged

/**
 * A command as the store holds it at a generation: its document and fixtures by digest, its route and outline, never its body (the design
 * keeps no document it did not draft; the store keeps it by digest).
 * @param {any} D @param {string} id @param {number} n
 */
export function revisionAt(D, id, n) {
  const e = indexAt(D, n).find((x) => x.id === id);
  return e ? { id, of: null, digest: e.document.digest, bytes: e.document.bytes, route: e.route, fixtures: e.fixtures, outline: e.outline, document: null, to: n } : null;
}

/** A draft, by its id: one the Foundry wrote, or a revision publishing.json names, as the store holds it at its generation. @param {any} D @param {string} id */
export const draftOf = (D, id) => D.staged.drafts.find((/** @type {any} */ d) => d.id === id) ?? (() => { const r = D.publishing.revisions.find((/** @type {any} */ x) => x.capability === id); return r ? revisionAt(D, id, r.generation) : null; })();

/**
 * The drafts the person can stage: each not staged by them, whose document the active index does not hold as written, or that carries a
 * fixture of its own it does not hold yet; a revision only while the basis is before its generation.
 * @param {any} P @param {any} D
 */
export function draftsOf(P, D) {
  const index = activeIndex(P, D), staged = new Set(mineOf(P).map((/** @type {any} */ x) => x.capability));
  const held = (/** @type {any} */ d) => index.find((e) => e.id === d.id && e.document.digest === d.digest);
  const revisions = D.publishing.revisions.filter((/** @type {any} */ r) => r.generation > P.pointer.generation).map((/** @type {any} */ r) => revisionAt(D, r.capability, r.generation));
  return [...D.staged.drafts, ...revisions].filter((d) => d && !staged.has(d.id) && (!held(d) || (carriedOf(D, d.id)?.fixtures ?? []).some((/** @type {any} */ f) => !held(d).fixtures.some((/** @type {any} */ x) => x.digest === f.digest))));
}
/** The fixture a draft can carry of its own (its twin's case), or null. @param {any} D @param {string} id */
export const carriedOf = (D, id) => D.staged.carried.find((/** @type {any} */ c) => c.id === id) ?? null;

/** An object without one key. @param {Record<string, any>} o @param {string} k */
const without = (o, k) => Object.fromEntries(Object.entries(o).filter(([x]) => x !== k));

/** A change's key in the staged set. @param {string} person @param {string} action @param {string} cap */
const keyOf = (person, action, cap) => `${person}:${action}:${cap}`;

/**
 * Stage a change: a draft as written (add, or revise when the basis holds it), a draft with its own fixture (or only that fixture, when the
 * basis holds the draft's document as it is), a revision to the document and fixtures the store holds for it at a generation, a retirement,
 * or a route. Staging is per person, against the generation active when they began.
 * @param {any} P @param {any} D @param {{ draft?: string, own?: boolean, revise?: string, to?: number, retire?: string, route?: { cap: string, method: string, path: string } }} c
 */
export function stageOf(P, D, c) {
  const me = P.person, index = activeIndex(P, D), held = (/** @type {string} */ id) => index.find((e) => e.id === id) ?? null;
  /** @type {any[]} */
  const add = [];
  const d = c.draft ? draftOf(D, c.draft) : c.revise ? revisionAt(D, c.revise, c.to ?? -1) : null;
  if (d) {
    const own = c.own ? carriedOf(D, d.id) : null, was = held(d.id);
    const want = [...d.fixtures, ...(own?.fixtures ?? [])];
    // A revision to a generation the store holds takes that generation's fixtures, and drops the ones it did not hold.
    const fixtures = { add: want.filter((f) => !was?.fixtures.some((/** @type {any} */ x) => x.digest === f.digest)), drop: d.to != null && was ? was.fixtures.filter((/** @type {any} */ f) => !d.fixtures.some((/** @type {any} */ x) => x.digest === f.digest)).map((/** @type {any} */ f) => f.digest) : [] };
    if (was && was.document.digest === d.digest) { if (fixtures.add.length || fixtures.drop.length) add.push({ action: 'fixtures', capability: d.id, fixtures, draft: d.id, own: !!own }); }
    else add.push({ action: was ? 'revise' : 'add', capability: d.id, document: { digest: d.digest, bytes: d.bytes, ...(d.document ? { body: d.document } : {}) }, fixtures, route: d.route, draft: d.id, own: !!own, outline: d.outline, of: d.of, ...(d.to != null ? { to: d.to } : {}) });
  }
  if (c.retire && held(c.retire)) add.push({ action: 'retire', capability: c.retire });
  if (c.route && held(c.route.cap)) add.push({ action: 'route', capability: c.route.cap, route: { method: c.route.method, path: c.route.path } });
  if (!add.length) return P;
  const keys = new Set(add.map((x) => x.capability));
  const kept = P.staged.filter((/** @type {any} */ x) => x.person !== me || !keys.has(x.capability));
  return { ...P, staged: [...kept, ...add.map((x) => ({ ...x, key: keyOf(me, x.action, x.capability), person: me, picked: true }))], base: { ...P.base, [me]: P.base[me] ?? P.pointer.generation } };
}

/** The staged changes of the person at the screen. @param {any} P */
export const mineOf = (P) => P.staged.filter((/** @type {any} */ x) => x.person === P.person);
/** Those of them picked to go together. @param {any} P */
export const pickedOf = (P) => mineOf(P).filter((/** @type {any} */ x) => x.picked);

/** A change as the request carries it (contracts/change-request): whole, nothing of any other command. @param {any} x */
const changeOf = (x) => ({
  action: x.action, capability: x.capability,
  ...(x.document ? { document: x.document } : {}),
  ...(x.fixtures ? { fixtures: { add: x.fixtures.add.map((/** @type {any} */ f) => ({ digest: f.digest, bytes: f.bytes, ...(f.body ? { body: f.body } : {}) })), drop: x.fixtures.drop } } : {}),
  ...(x.action === 'route' || ((x.action === 'add' || x.action === 'revise') && x.route !== undefined) ? { route: x.route ?? null } : {}),
});

/** What the request is named by: its basis and its changes, each by digest, in the order of their capabilities. @param {any} basis @param {any[]} changes */
const keyOfRequest = (basis, changes) => dig({ basis, changes: [...changes].sort((a, b) => (a.capability < b.capability ? -1 : 1)).map((c) => ({ action: c.action, capability: c.capability, document: c.document?.digest ?? null, fixtures: c.fixtures ? { add: c.fixtures.add.map((/** @type {any} */ f) => f.digest), drop: c.fixtures.drop } : null, route: c.route ?? null })) });

/**
 * What a request sends: itself, and every document and fixture it names by digest only that the store does not keep yet (the design holds
 * no body it did not draft, and the request sends each such body whole). One the store keeps is named by digest and never sent again.
 * @param {any} P @param {any} req
 */
export function sentOf(P, req) {
  let more = 0;
  for (const c of req.changes) {
    if (c.document && !c.document.body && !P.store.has(c.document.digest)) more += c.document.bytes;
    for (const f of c.fixtures?.add ?? []) if (!f.body && !P.store.has(f.digest)) more += f.bytes;
  }
  return { bytes: sizeOf(req) + more, held: more };
}

/** The request Publish sends for what is picked, against the person's basis. @param {any} P @param {any} D */
export function requestOf(P, D) {
  const n = P.base[P.person] ?? P.pointer.generation, g = genAt(P, n);
  const basis = { generation: n, catalog: g.digest, pointer: n === P.pointer.generation ? P.pointer.version : g.version ?? P.pointer.version };
  const changes = pickedOf(P).map(changeOf);
  return { contract: D.publishing.contracts.request, basis, by: P.person, changes, key: keyOfRequest(basis, changes) };
}

// ------------------------------------------------------------------ cost

/**
 * The rates the simulation takes, fitted to the measured activation and nothing else: a delivery's fixed time is its selections' time per
 * delivery; a byte's is what its fixture deliveries took past that, over the bytes those fixtures hold in the generation it activated. The
 * whole-catalogue delivery that failed is not a rate: it took far longer than its bytes, which is the whole form's cost, not the kernel's.
 * @param {any} D
 */
export function ratesOf(D) {
  // A store read apart from the measured one (the readiness view's generation) carries the rates fitted where they were measured.
  if (D.rates) return D.rates;
  const X = D.publishing.measured, M = X.activation, Z = D.publishing.simulate;
  const n = D.runs.runs.find((/** @type {any} */ r) => r.run === M.run).receipt.generation;
  const bytes = indexAt(D, n).reduce((a, e) => a + e.fixtures.reduce((/** @type {number} */ b, /** @type {any} */ f) => b + f.bytes, 0), 0);
  const delivery = M.selections.ms / M.selections.deliveries;
  // Every publisher operation pays what today's Read again run took, writing nothing; a read or a request through the API host pays a warm request and
  // the host's cost per byte, the slope between two answers it measured.
  const [a, b] = X.answers;
  return { delivery, perByte: (M.fixtures.ms - M.fixtures.deliveries * delivery) / bytes, fitted: { generation: n, bytes, deliveries: M.fixtures.deliveries, ms: M.fixtures.ms }, floorMs: runMsOf(D, X.floor.run), requestMs: X.request.ms, hostPerByte: (b.ms - a.ms) / (b.bytes - a.bytes), shellMs: X.shell.ms, ...Z };
}

/** A run the store keeps: its time from admission to completion. @param {any} D @param {string} id */
export const runMsOf = (D, id) => { const r = D.runs.runs.find((/** @type {any} */ x) => x.run === id); return r?.completed && r.receipt ? Date.parse(r.completed) - Date.parse(r.admitted) : null; };

/** What a delivery of so many bytes takes in the kernel. @param {any} R @param {number} bytes */
const deliveryMs = (R, bytes) => Math.round(R.delivery + bytes * R.perByte);

/** What the whole-catalogue form cost, as the runs measured it: the last whole publication, the last activation, the peak held and the delivery that failed. @param {any} D */
export function wholeOf(D) {
  const ms = (/** @type {any} */ r) => Date.parse(r.completed) - Date.parse(r.admitted);
  const done = D.runs.runs.filter((/** @type {any} */ r) => r.receipt && r.completed);
  const pub = done.filter((/** @type {any} */ r) => r.receipt.operation === 'publish' && !r.receipt.change).at(-1);
  const act = done.filter((/** @type {any} */ r) => r.receipt.operation === 'activate').at(-1);
  const L = D.publishing.limits;
  return { bytes: D.active.whole.manifest + D.active.whole.documents, publish: { ms: ms(pub), run: pub.run, generation: pub.receipt.generation }, activate: { ms: ms(act), run: act.run, generation: act.receipt.generation, fixtures: act.receipt.fixtures.ran }, memory: L.memory.peak, kernel: { ms: L.delivery.failed.ms, chars: L.delivery.failed.chars, runs: L.delivery.failed.runs } };
}

/**
 * The generation the store keeps that made the same change as a generation the design made (each command it changed, to the same document),
 * with the runs that published and activated it: what the same change cost in the whole-catalogue form. Null when the store made none.
 * @param {any} P @param {any} D @param {number} n
 */
export function sameChangeOf(P, D, n) {
  const g = genAt(P, n);
  if (!g?.index || !g.changes.length) return null;
  const want = new Map(g.changes.map((/** @type {any} */ c) => [c.capability, g.index.find((/** @type {any} */ e) => e.id === c.capability)?.document.digest ?? null]));
  const s = D.active.generations.find((/** @type {any} */ x) => (x.changed?.detail ?? []).length === want.size && x.changed.detail.every((/** @type {any} */ d) => want.get(d.id) === d.after.digest));
  if (!s) return null;
  const ms = (/** @type {any} */ r) => (r ? Date.parse(r.completed) - Date.parse(r.admitted) : null);
  const pub = runOfGen(D, s.generation, 'publish'), act = runOfGen(D, s.generation, 'activate');
  return { generation: s.generation, publish: pub ? { run: pub.run, ms: ms(pub) } : null, activate: act ? { run: act.run, ms: ms(act), fixtures: act.receipt.fixtures.ran } : null };
}

// ------------------------------------------------------------------ the candidate

/** A generation's index with a request's changes applied. @param {any[]} index @param {any[]} staged */
function applied(index, staged) {
  const byId = new Map(index.map((e) => [e.id, e]));
  for (const x of staged) {
    const e = byId.get(x.capability);
    const fixtures = (/** @type {any[]} */ was) => [...was.filter((f) => !(x.fixtures?.drop ?? []).includes(f.digest)), ...(x.fixtures?.add ?? []).map((/** @type {any} */ f) => ({ digest: f.digest, bytes: f.bytes, outcome: f.outcome, proves: f.proves }))];
    if (x.action === 'retire') byId.delete(x.capability);
    else if (x.action === 'add') byId.set(x.capability, { id: x.capability, route: x.route ?? null, callers: [], document: { digest: x.document.digest, bytes: x.document.bytes }, fixtures: fixtures([]), calls: [], since: null, outline: x.outline, of: x.of ?? null });
    else if (x.action === 'revise') byId.set(x.capability, { ...e, document: { digest: x.document.digest, bytes: x.document.bytes }, fixtures: fixtures(e.fixtures), ...(x.outline ? { outline: x.outline } : {}), ...(x.route !== undefined ? { route: x.route } : {}) });
    else if (x.action === 'fixtures') byId.set(x.capability, { ...e, fixtures: fixtures(e.fixtures) });
    else if (x.action === 'route') byId.set(x.capability, { ...e, route: x.route });
  }
  return [...byId.values()];
}

/** Where a route is already served, by another command than the one changing it. @param {any[]} index @param {any} x */
const takenBy = (index, x) => (x.route ? index.find((e) => e.id !== x.capability && e.route && e.route.method === x.route.method && e.route.path === x.route.path) ?? null : null);

/**
 * Publish what the person picked: refused before anything is written when the pointer moved since their basis (with what moved) or a route
 * is taken; the same request again answers the candidate it made; otherwise every document and fixture not kept yet is written by digest,
 * then the candidate's index, and the receipt names each. A lost connection (a fault the scene declares) ends the run with no receipt,
 * after what it wrote; its time is the delivery limit, the longest the page waits for it.
 * @param {any} P @param {any} D
 */
export function publishOf(P, D) {
  const me = P.person, picked = pickedOf(P);
  if (!picked.length) return { P, receipt: null };
  const R = ratesOf(D), W = D.publishing.contracts;
  const request = requestOf(P, D), sent = sentOf(P, request).bytes;
  const run = dig({ request: request.key, op: 'publish', n: P.runs.length });
  /** @param {any} entry */
  const done = (entry) => ranOf(P, R, sent, { run, by: me, ...entry });
  const base = { contract: W.receipt, run, operation: 'publish', generation: null, candidate: null, follows: request.basis.catalog, key: request.key, pointer: { before: P.pointer.version, after: P.pointer.version }, changes: picked.map((/** @type {any} */ x) => ({ capability: x.capability, action: x.action })), writes: [], fixtures: { fresh: 0, passed: 0, reused: 0, apart: 0 }, refusals: [] };
  // Every publication delivers its request to the kernel once, refused or not: that is how the publisher reads it.
  const cost = (/** @type {any} */ o) => ({ sent, written: 0, read: 0, ms: R.floorMs + deliveryMs(R, sent) + R.receiptMs, memory: sent, deliveries: 1, largest: sent, kernelMs: deliveryMs(R, sent), ...o });
  // The basis moved: someone else's generation is active now.
  if (request.basis.generation !== P.pointer.generation) {
    const moved = movedOf(P, D, request.basis.generation);
    const receipt = { ...base, status: 'REFUSED', refusals: [{ code: 'HOST_CATALOG_CHANGED', capability: null, because: String(P.pointer.generation) }], cost: cost({}) };
    const x = done({ ms: receipt.cost.ms, receipt });
    return { P: { ...P, runs: [...P.runs, x.run], clock: x.clock, moved, open: 'moved' }, receipt };
  }
  const index = activeIndex(P, D);
  const taken = picked.map((/** @type {any} */ x) => ({ x, e: takenBy(index, x) })).filter((t) => t.e);
  if (taken.length) {
    const receipt = { ...base, status: 'REFUSED', refusals: taken.map((t) => ({ code: 'ROUTE_TAKEN', capability: t.x.capability, because: t.e.id })), cost: cost({}) };
    const x = done({ ms: receipt.cost.ms, receipt });
    return { P: { ...P, runs: [...P.runs, x.run], clock: x.clock, open: `run:${run}` }, receipt };
  }
  // The same request again: the candidate it made.
  const made = P.gens.find((/** @type {any} */ g) => g.key === request.key);
  if (made) {
    const receipt = { ...base, status: 'ALREADY_PUBLISHED', generation: made.generation, candidate: made.digest, cost: cost({}) };
    const x = done({ ms: receipt.cost.ms, receipt });
    return { P: { ...P, runs: [...P.runs, x.run], clock: x.clock, staged: P.staged.filter((/** @type {any} */ x) => !(x.person === me && x.picked)), open: `gen:${made.generation}` }, receipt };
  }
  const n = Math.max(...P.gens.map((/** @type {any} */ g) => g.generation)) + 1;
  const next = applied(index, picked), manifest = manifestOf(n, request.basis.catalog, next), mtext = JSON.stringify(manifest), digest = dig(mtext);
  /** @type {any[]} */
  const objects = [];
  for (const c of request.changes) {
    if (c.document) objects.push({ object: 'document', digest: c.document.digest, bytes: c.document.bytes });
    for (const f of c.fixtures?.add ?? []) objects.push({ object: 'fixture', digest: f.digest, bytes: f.bytes });
  }
  objects.push({ object: 'manifest', digest, bytes: sizeOf(mtext) });
  const fault = P.faults.findIndex((/** @type {any} */ f) => f.on === 'publish');
  const cut = fault >= 0 ? P.faults[fault].after ?? 0 : objects.length;
  const writes = objects.slice(0, cut).map((o) => ({ ...o, status: P.store.has(o.digest) ? 'found' : 'written' }));
  const store = new Set([...P.store, ...writes.map((w) => w.digest)]);
  // The kernel receives the request once, as the run's input: one delivery of what is sent.
  const written = writes.filter((w) => w.status === 'written').reduce((a, w) => a + w.bytes, 0);
  const ms = Math.round(R.floorMs + (written / R.writeBytesPerSecond) * 1000 + deliveryMs(R, sent) + R.receiptMs);
  const c0 = cost({ written, ms, memory: sent + sizeOf(manifest), deliveries: 1, largest: sent, kernelMs: deliveryMs(R, sent) });
  const g = { generation: n, digest, follows: request.basis.catalog, state: 'candidate', made: 'design', publish: run, activate: null, changes: base.changes, index: next, key: request.key, by: me, version: null };
  if (fault >= 0) {
    // The connection is lost: the run ends with no receipt, after what it wrote, and the page waits out the delivery limit. What it staged
    // stays staged for the retry; when the index was written, the candidate is in the store and the retry answers it.
    const wait = D.publishing.limits.delivery.ms, made = cut >= objects.length, x = done({ ms: wait, receipt: null, lost: { op: 'publish', writes, request: request.key, generation: made ? n : null } });
    return { P: { ...P, gens: made ? [...P.gens, g] : P.gens, faults: P.faults.filter((/** @type {any} */ _f, /** @type {number} */ i) => i !== fault), store, runs: [...P.runs, x.run], clock: x.clock, open: `run:${run}` }, receipt: null };
  }
  const receipt = { ...base, status: 'PUBLISHED', generation: n, candidate: digest, writes, cost: c0 }, x = done({ ms, receipt });
  return { P: { ...P, gens: [...P.gens, g], store, runs: [...P.runs, x.run], clock: x.clock, staged: P.staged.filter((/** @type {any} */ x) => !(x.person === me && x.picked)), base: mineOf(P).some((/** @type {any} */ x) => !x.picked) ? P.base : without(P.base, me), open: `gen:${n}` }, receipt };
}

/**
 * A run the person started: clicked at the clock, admitted once its request crossed the API host, done its time after. The receipt counts
 * from admission; the person waits through both.
 * @param {any} P @param {any} R @param {number} sent @param {any} entry
 */
const ranOf = (P, R, sent, entry) => { const before = beforeMsOf(R, sent); return { run: { ...entry, clicked: P.clock, before, admitted: P.clock + before }, clock: P.clock + before + entry.ms }; };

/** What moved since a basis: each generation activated after it, what it changed, and which of the person's picked changes touch the same commands. @param {any} P @param {any} D @param {number} from */
export function movedOf(P, D, from) {
  const since = P.gens.filter((/** @type {any} */ g) => g.generation > from && g.generation <= P.pointer.generation && (g.state === 'active' || g.state === 'kept') && g.activate);
  const touched = new Map(since.flatMap((/** @type {any} */ g) => g.changes.map((/** @type {any} */ c) => [c.capability, { generation: g.generation, by: g.by, action: c.action }])));
  const conflicts = pickedOf(P).filter((/** @type {any} */ x) => touched.has(x.capability)).map((/** @type {any} */ x) => ({ capability: x.capability, mine: x.action, theirs: touched.get(x.capability) }));
  return { from, to: P.pointer.generation, since: since.map((/** @type {any} */ g) => g.generation), conflicts };
}

/**
 * Rebase the person's staged changes onto the active generation: refused with what conflicts (a change of theirs to a command another
 * generation since changed), the staged set kept whole; otherwise their basis is the active generation, and Publish goes again.
 * @param {any} P @param {any} D
 */
export function rebaseOf(P, D) {
  const m = P.moved ?? movedOf(P, D, P.base[P.person] ?? P.pointer.generation);
  if (m.conflicts.length) return { ...P, moved: m, open: 'moved' };
  return publishOf({ ...P, base: { ...P.base, [P.person]: P.pointer.generation }, moved: null }, D).P;
}

/** Drop a staged change of the person's own (it stays in no request). @param {any} P @param {string} key */
export const unstageOf = (P, key) => ({ ...P, staged: P.staged.filter((/** @type {any} */ x) => x.key !== key), moved: P.moved ? { ...P.moved, conflicts: P.moved.conflicts.filter((/** @type {any} */ c) => `${P.person}:${c.mine}:${c.capability}` !== key) } : null });

// ------------------------------------------------------------------ the activation plan

/** The catalogue commands an entry calls that the index holds, and whether any invocation of it names its target only at run time. @param {any} e @param {Set<string>} ids */
const callsOf = (e, ids) => ({ known: (e.calls ?? []).filter((/** @type {string} */ c) => ids.has(c)), unknown: (e.outline?.operations ?? []).some((/** @type {any} */ o) => o.kind === 'invocation' && !o.calls) });

/** Whether a fixture proves a success. @param {any} f */
const proves = (f) => f.proves === 'success';

/**
 * The activation plan for a candidate (contracts/plan), from its index and the one it follows, never the whole catalogue: a fixture is fresh
 * when its command changed (all of them) or only gained it, when its command calls one changed or retired, reads state one changed writes,
 * invokes a target named only at run time while any document changed or left, or when its last evidence is missing, empty, not passed or
 * other than it expects; every other fixture is reused from the evidence of the generation followed. A fixture that proves no success is
 * counted apart unless it runs; a changed command must be proven by a success fixture, its own or its twin's.
 * @param {any} P @param {any} D @param {number} n
 */
export function planOf(P, D, n) {
  const g = genAt(P, n), was = P.gens.find((/** @type {any} */ x) => x.digest === g.follows);
  const before = indexOf(P, D, was.generation), now = g.index ?? indexOf(P, D, n);
  const old = new Map(before.map((/** @type {any} */ e) => [e.id, e])), ids = new Set(now.map((/** @type {any} */ e) => e.id));
  const ev = P.ev[was.generation] ?? { run: null, obs: {} };
  const docChanged = new Set(now.filter((/** @type {any} */ e) => !old.has(e.id) || old.get(e.id).document.digest !== e.document.digest).map((/** @type {any} */ e) => e.id));
  const retired = before.filter((/** @type {any} */ e) => !ids.has(e.id)).map((/** @type {any} */ e) => e.id);
  const fxOnly = new Set(now.filter((/** @type {any} */ e) => old.has(e.id) && !docChanged.has(e.id) && old.get(e.id).fixtures.map((/** @type {any} */ f) => f.digest).join() !== e.fixtures.map((/** @type {any} */ f) => f.digest).join()).map((/** @type {any} */ e) => e.id));
  const moved = new Set([...docChanged, ...retired]);
  const routes = now.filter((/** @type {any} */ e) => old.has(e.id) && JSON.stringify(old.get(e.id).route) !== JSON.stringify(e.route)).map((/** @type {any} */ e) => e.id);
  const routed = new Set(routes);
  const writers = new Map(D.publishing.shared.map((/** @type {any} */ s) => [s.reader, s.writer]));
  // A fixture whose outcome is an authority's answer depends on who runs it: evidence another person observed is not reused for it.
  const auth = new Set(D.publishing.authority.outcomes), other = ev.by && ev.by !== P.person ? ev.by : null;
  const byAuthority = (/** @type {any} */ f) => auth.has(f.outcome);
  // Evidence observed in another image than the one the cluster serves proves nothing about this one: it runs fresh, with any that is missing.
  const image = P.serving.image, unproven = (/** @type {any} */ o, /** @type {any} */ f) => !o || !o.passed || o.outcome == null || o.outcome !== f.outcome;
  /** @type {any[]} */ const fresh = [];
  /** @type {any[]} */ const reused = [];
  /** @type {any[]} */ const apart = [];
  /** @type {any[]} */ const refusals = [];
  /** The evidence a fixture last left: the observation of the same fixture, by digest, in the generation followed. @param {any} e @param {number} i */
  const lastOf = (e, i) => { const j = old.get(e.id)?.fixtures.findIndex((/** @type {any} */ f) => f.digest === e.fixtures[i].digest) ?? -1; return j >= 0 ? ev.obs[e.id]?.[j] ?? null : null; };
  const fx = (/** @type {any} */ e, /** @type {any} */ f, /** @type {number} */ i) => ({ digest: f.digest, expected: { outcome: f.outcome, proves: f.proves }, last: lastOf(e, i) });
  for (const e of now) {
    const c = callsOf(e, new Set([...ids, ...retired])), w = writers.get(e.id);
    const elsewhere = e.fixtures.map((/** @type {any} */ _f, /** @type {number} */ i) => lastOf(e, i)).find((/** @type {any} */ o) => o && o.image !== image);
    const why = docChanged.has(e.id) ? ['changed', null]
      : fxOnly.has(e.id) ? ['fixtures', null]
        // A moved route is proven by a success of the command, addressed by its new route: the route table resolves it, and it answers.
        : routed.has(e.id) ? ['route', e.route ? `${e.route.method} ${e.route.path}` : null]
        : c.known.find((/** @type {string} */ k) => moved.has(k)) ? ['caller', c.known.find((/** @type {string} */ k) => moved.has(k))]
          : w && moved.has(w) ? ['shared', w]
            : c.unknown && moved.size ? ['unknown', null]
              : elsewhere ? ['revision', elsewhere.image]
                : other && e.fixtures.some(byAuthority) ? ['authority', other] : null;
    const last = e.fixtures.map((/** @type {any} */ f, /** @type {number} */ i) => lastOf(e, i));
    const incomplete = !why && e.fixtures.some((/** @type {any} */ f, /** @type {number} */ i) => unproven(last[i], f));
    if (why || incomplete) {
      const list = why?.[0] === 'route' ? e.fixtures.filter(proves) : why?.[0] === 'fixtures' ? e.fixtures.filter((/** @type {any} */ f) => !old.get(e.id).fixtures.some((/** @type {any} */ x) => x.digest === f.digest)) : why?.[0] === 'authority' ? e.fixtures.filter(byAuthority) : why?.[0] === 'revision' ? e.fixtures.filter((/** @type {any} */ f, /** @type {number} */ i) => unproven(last[i], f) || last[i].image !== image) : incomplete ? e.fixtures.filter((/** @type {any} */ f, /** @type {number} */ i) => unproven(last[i], f)) : e.fixtures;
      fresh.push({ capability: e.id, why: why?.[0] ?? 'incomplete', ...(why?.[1] ? { because: why[1] } : {}), fixtures: list.map((/** @type {any} */ f) => fx(e, f, e.fixtures.indexOf(f))) });
      const rest = e.fixtures.filter((/** @type {any} */ f) => !list.includes(f));
      if (rest.length) reused.push({ capability: e.id, fixtures: rest.map((/** @type {any} */ f) => ({ digest: f.digest, expected: { outcome: f.outcome, proves: f.proves }, observed: lastOf(e, e.fixtures.indexOf(f)) })) });
    } else if (e.fixtures.length) reused.push({ capability: e.id, fixtures: e.fixtures.map((/** @type {any} */ f, /** @type {number} */ i) => ({ digest: f.digest, expected: { outcome: f.outcome, proves: f.proves }, observed: last[i] })) });
    if (!e.fixtures.some(proves) && !why) apart.push({ capability: e.id, why: e.fixtures.length ? 'refusal-only' : 'none' });
    // A changed command is proven by a success fixture of its own, or its twin's in the same candidate.
    if ((why?.[0] === 'changed' || why?.[0] === 'route') && !e.fixtures.some(proves) && !now.some((/** @type {any} */ t) => t.of === e.id && t.fixtures.some(proves))) refusals.push({ code: 'NO_SUCCESS_PROOF', capability: e.id, because: e.id });
    if (why?.[0] === 'caller' && retired.includes(/** @type {string} */ (why[1]))) refusals.push({ code: 'CALLER_BROKEN', capability: e.id, because: /** @type {string} */ (why[1]) });
    if (why?.[0] === 'shared' && retired.includes(/** @type {string} */ (why[1]))) refusals.push({ code: 'SHARED_BROKEN', capability: e.id, because: /** @type {string} */ (why[1]) });
  }
  const plan = { contract: D.publishing.contracts.plan, candidate: g.digest, generation: n, follows: g.follows, evidence: { run: ev.run ?? '', revision: `${was.generation}@${was.digest}`, image }, fresh, reused, apart, routes: { checked: now.filter((/** @type {any} */ e) => e.route).length, changed: routes }, refusals };
  return { ...plan, digest: dig(plan) };
}

/** Every tie of a plan in the order the board numbers them: the fresh fixtures first, then the reused. @param {any} plan */
export const tiesOf = (plan) => [
  ...plan.fresh.flatMap((/** @type {any} */ f) => f.fixtures.map((/** @type {any} */ x) => ({ capability: f.capability, why: f.why, because: f.because ?? null, fresh: true, ...x }))),
  ...plan.reused.flatMap((/** @type {any} */ r) => r.fixtures.map((/** @type {any} */ x) => ({ capability: r.capability, why: 'reused', fresh: false, ...x }))),
].map((t, i) => ({ ...t, n: i + 1 }));

// ------------------------------------------------------------------ activation, roll back, read again

/** The pointer's next version: the store's object version moves on by the run's time, in microseconds. @param {any} P @param {number} ms */
const nextVersion = (P, ms) => (BigInt(P.pointer.version) + BigInt(ms) * 1000n).toString();

/**
 * Activate a candidate: refused when its plan refuses, or when the pointer is not on the generation it follows (the conditional write);
 * otherwise the plan's fresh fixtures run (a changed command's as it expects; one it did not change answers as it last did, and what that
 * finds is shown on it, never blocking this change), the evidence is the fresh observations and the reused ones with the run and revision
 * each came from, and the pointer moves.
 * @param {any} P @param {any} D @param {number} n
 */
export function activateOf(P, D, n) {
  const g = genAt(P, n), R = ratesOf(D), W = D.publishing.contracts;
  if (!g || g.state !== 'candidate') return { P, receipt: null };
  const plan = planOf(P, D, n), run = dig({ plan: plan.digest, op: 'activate', n: P.runs.length });
  const ties = tiesOf(plan), fresh = ties.filter((t) => t.fresh), index = g.index;
  const bytesOf = (/** @type {any} */ t) => index.find((/** @type {any} */ e) => e.id === t.capability)?.fixtures.find((/** @type {any} */ f) => f.digest === t.digest)?.bytes ?? 0;
  const read = sizeOf(manifestOf(n, g.follows, index)) + fresh.reduce((a, t) => a + bytesOf(t), 0);
  const largest = Math.max(0, ...fresh.map(bytesOf));
  const moved = P.pointer.digest !== g.follows;
  const refusals = moved ? [{ code: 'HOST_CATALOG_CHANGED', capability: null, because: `${genAt(P, P.pointer.generation)?.generation}` }] : plan.refusals;
  const ms = Math.round(R.floorMs + storeReadMs(R, read) + (refusals.length ? 0 : fresh.reduce((a, t) => a + deliveryMs(R, bytesOf(t)), 0) + R.pointerMs) + R.receiptMs);
  const cost = { sent: sizeOf({ generation: n, candidate: g.digest }), written: refusals.length ? 0 : D.active.pointer.bytes, read, ms, memory: read + largest, deliveries: refusals.length ? 0 : fresh.length, largest: refusals.length ? 0 : largest, kernelMs: refusals.length || !fresh.length ? 0 : deliveryMs(R, largest) };
  const base = { contract: W.receipt, run, operation: 'activate', generation: n, candidate: g.digest, follows: g.follows, key: g.key, changes: g.changes, plan: plan.digest };
  const after = refusals.length ? P.pointer.version : nextVersion(P, ms);
  const changedIds = new Set(plan.fresh.filter((/** @type {any} */ f) => f.why === 'changed' || f.why === 'fixtures').map((/** @type {any} */ f) => f.capability));
  const observed = fresh.map((t) => (changedIds.has(t.capability) ? { outcome: t.expected.outcome, passed: true } : { outcome: t.last?.outcome ?? null, passed: !!t.last && t.last.outcome != null && t.last.outcome === t.expected.outcome }));
  // A refused activation runs nothing: it finds nothing and counts no fixture run.
  const findings = refusals.length ? [] : fresh.map((t, i) => ({ t, o: observed[i] })).filter(({ o }) => !o.passed).map(({ t, o }) => ({ capability: t.capability, because: `${t.expected.outcome ?? ''}>${o.outcome ?? ''}` }));
  const receipt = { ...base, status: refusals.length ? 'REFUSED' : 'ACTIVATED', pointer: { before: P.pointer.version, after }, writes: refusals.length ? [] : [{ object: 'pointer', digest: g.digest, bytes: D.active.pointer.bytes, status: 'written' }], fixtures: refusals.length ? { fresh: 0, passed: 0, reused: 0, apart: plan.apart.length } : { fresh: fresh.length, passed: observed.filter((o) => o.passed).length, reused: ties.length - fresh.length, apart: plan.apart.length }, refusals, findings, cost };
  const x = ranOf(P, R, cost.sent, { run, ms, receipt, by: P.person }), runs = [...P.runs, x.run];
  if (refusals.length) return { P: { ...P, runs, clock: x.clock, gens: moved ? P.gens : P.gens.map((/** @type {any} */ x) => (x.generation === n ? { ...x, state: 'refused' } : x)), moved: moved ? movedOf(P, D, P.gens.find((/** @type {any} */ x) => x.digest === g.follows).generation) : P.moved, open: moved ? 'moved' : `gen:${n}` }, receipt };
  // The evidence this generation leaves: each fresh observation this run's, each reused one with the run and revision it came from.
  /** @type {Record<string, any[]>} */
  const obs = {};
  const rev = `${n}@${g.digest}`;
  for (const e of index) obs[e.id] = e.fixtures.map((/** @type {any} */ f) => {
    const t = ties.find((x) => x.capability === e.id && x.digest === f.digest);
    if (!t) return null;
    if (t.fresh) { const o = observed[fresh.indexOf(t)]; return { ...o, run, revision: rev, image: P.serving.image }; }
    return t.observed;
  });
  const was = P.gens.find((/** @type {any} */ x) => x.digest === g.follows);
  return {
    // Whoever activates keeps staging against what they made active.
    P: { ...P, runs, clock: x.clock, ev: { ...P.ev, [n]: { run, obs, by: P.person } }, base: P.base[P.person] != null ? { ...P.base, [P.person]: n } : P.base, pointer: { generation: n, digest: g.digest, version: after }, gens: P.gens.map((/** @type {any} */ x) => (x.generation === n ? { ...x, state: 'active', activate: run, version: after } : x.state === 'active' ? { ...x, state: 'kept' } : x)), moves: [...P.moves, moveOf(D, n, index, indexOf(P, D, was.generation), x.clock)], open: `gen:${n}` },
    receipt,
  };
}

/**
 * What a pointer move does across the cluster (CAT-PROPAGATE, CAT-LOAD): each kernel reads the pointer on its refresh, staggered across the
 * refresh period, then the new index, and answers from the new generation; each command's first request after it reads only the documents
 * the move changed. Its observation is when the last kernel answers from it and the most a first request waited.
 * @param {any} D @param {number} n @param {any[]} index the index it moved to @param {any[]} before the index it moved from @param {number} at
 */
function moveOf(D, n, index, before, at) {
  const R = ratesOf(D), H = D.catalogue.host, k = H.kernels.length;
  const was = new Map(before.map((e) => [e.id, e.document.digest]));
  const changed = index.filter((e) => was.get(e.id) !== e.document.digest);
  const addedMs = changed.length ? Math.max(...changed.map((e) => storeReadMs(R, e.document.bytes))) : 0;
  const answer = storeReadMs(R, D.active.pointer.bytes) + storeReadMs(R, indexRead(index));
  const kernels = H.kernels.map((/** @type {string} */ id, /** @type {number} */ i) => ({ id, ms: Math.round((H.store.refreshSeconds * 1000 * (i + 1)) / k) + answer, addedMs }));
  return { generation: n, at, kernels, changed: changed.map((e) => e.id), ms: Math.max(...kernels.map((/** @type {any} */ x) => x.ms)), addedMs };
}

/** What a roll back checks before the pointer moves, each with what it held: drawn before it is pressed, and its receipt's. @param {any} P @param {any} D @param {number} n */
export function rollbackChecksOf(P, D, n) {
  const g = genAt(P, n), index = indexOf(P, D, n);
  return [
    { id: 'reads-back', ok: true, what: g.digest },
    { id: 'documents-kept', ok: index.every((/** @type {any} */ e) => P.store.has(e.document.digest) && e.fixtures.every((/** @type {any} */ f) => P.store.has(f.digest))), what: String(index.length) },
    { id: 'evidence-kept', ok: !!g.activate, what: g.activate ?? '' },
    // Its evidence ran in the image the cluster serves now: evidence from another image proves nothing about this one.
    { id: 'revisions', ok: Object.values(P.ev[n]?.obs ?? {}).flat().filter(Boolean).every((/** @type {any} */ o) => o.image === P.serving.image), what: P.serving.image },
    { id: 'authority', ok: true, what: `${n}@${g.digest}` },
  ];
}

/**
 * Roll back to a generation activated before: it reads back by its digest, every document and fixture it names is kept, the evidence its
 * activation left is kept, ran in the image that serves now and under the same authority; then the pointer moves by the conditional
 * write. Nothing is verified again.
 * @param {any} P @param {any} D @param {number} n
 */
export function rollbackOf(P, D, n) {
  const g = genAt(P, n), R = ratesOf(D);
  if (!g || g.state !== 'kept' || !g.activate) return { P, receipt: null };
  const index = indexOf(P, D, n), read = sizeOf(manifestOf(n, g.follows, index));
  const checks = rollbackChecksOf(P, D, n), ok = checks.every((c) => c.ok);
  const ms = Math.round(R.floorMs + storeReadMs(R, read) + (ok ? R.pointerMs : 0) + R.receiptMs);
  const run = dig({ to: g.digest, op: 'rollback', n: P.runs.length });
  const after = ok ? nextVersion(P, ms) : P.pointer.version;
  const receipt = { contract: D.publishing.contracts.receipt, run, operation: 'rollback', status: ok ? 'ROLLED_BACK' : 'REFUSED', generation: n, candidate: g.digest, follows: P.pointer.digest, key: null, pointer: { before: P.pointer.version, after }, changes: [], writes: ok ? [{ object: 'pointer', digest: g.digest, bytes: D.active.pointer.bytes, status: 'written' }] : [], fixtures: { fresh: 0, passed: 0, reused: 0, apart: 0 }, refusals: ok ? [] : [{ code: 'NOT_KEPT', capability: null, because: checks.filter((c) => !c.ok).map((c) => c.id).join() }], checks, cost: { sent: sizeOf({ generation: n }), written: ok ? D.active.pointer.bytes : 0, read, ms, memory: read, deliveries: 0, largest: 0, kernelMs: 0 } };
  const x = ranOf(P, R, receipt.cost.sent, { run, ms, receipt, by: P.person }), runs = [...P.runs, x.run];
  if (!ok) return { P: { ...P, runs, clock: x.clock, open: `run:${run}` }, receipt };
  return { P: { ...P, runs, clock: x.clock, pointer: { generation: n, digest: g.digest, version: after }, gens: P.gens.map((/** @type {any} */ x) => (x.generation === n ? { ...x, state: 'active', back: true } : x.state === 'active' ? { ...x, state: 'kept', left: n } : x)), moves: [...P.moves, moveOf(D, n, index, activeIndex(P, D), x.clock)], open: `gen:${n}` }, receipt };
}

/** What the store shows of a run with no receipt: each item publishing.json `lost` names, held or not. Nothing waits on any of them. @param {any} P @param {any} D @param {any} r */
export function lostEvidenceOf(P, D, r) {
  const L = D.publishing.limits.delivery.ms, at = typeof r.admitted === 'number' ? r.admitted : Date.parse(r.admitted);
  // Every generation was published by a run that answered, and the pointer is where the last receipt that moved it left it.
  const moves = runsOf(P, D).filter((x) => x.receipt?.pointer?.after && x.receipt.pointer.after !== x.receipt.pointer.before);
  const held = {
    'past-delivery': P.clock - at >= L,
    'no-output': !r.receipt,
    'no-generation': P.gens.every((/** @type {any} */ g) => g.publish && g.publish !== r.run),
    'pointer-unmoved': P.pointer.version != null && (!moves.length || moves.at(-1).receipt.pointer.after === P.pointer.version),
  };
  return D.publishing.lost.evidence.map((/** @type {string} */ id) => ({ id, ok: /** @type {any} */ (held)[id] }));
}

/** The run whose receipt answers a run that lost its connection: a later publication of the same request. @param {any} P @param {any} D @param {any} r */
export const answeredBy = (P, D, r) => (r.lost?.request ? runsOf(P, D).find((x) => x.receipt?.key === r.lost.request && /PUBLISHED$/.test(x.receipt.status)) ?? null : null);

/** The runs that ended with no receipt that no retry answered. None of them blocks anything (CAT-STATE). @param {any} P @param {any} D */
export const unansweredOf = (P, D) => runsOf(P, D).filter((r) => !r.receipt && !answeredBy(P, D, r));
/** Whether a run with no receipt may still be writing: admitted less than the delivery limit ago. Past it, it is settled. @param {any} P @param {any} D @param {any} r */
export const writingOf = (P, D, r) => P.clock - (typeof r.admitted === 'number' ? r.admitted : Date.parse(r.admitted)) < D.publishing.limits.delivery.ms;

/**
 * Read again: the pointer, the active index and the outlines the page does not hold yet, read as the page opened. It admits no run and
 * closes nothing: a run with no receipt never needed closing.
 * @param {any} P @param {any} D
 */
export function readOf(P, D) {
  const got = readsAt(P, D, activeIndex(P, D), P.pointer.generation);
  const read = { bytes: got.reads.reduce((a, r) => a + r.bytes, 0), ms: got.ms, outlines: got.reads.find((r) => r.what === 'outlines')?.n ?? 0 };
  return { P: { ...P, clock: P.clock + got.ms, reads: [...P.reads, ...got.reads], held: got.held, open: null }, read };
}

/** Open a command's document: read once by its digest, counted and timed. @param {any} P @param {any} D @param {string} id */
export function openDocOf(P, D, id) {
  const e = activeIndex(P, D).find((/** @type {any} */ x) => x.id === id);
  if (!e) return P;
  const had = P.reads.some((/** @type {any} */ r) => r.what === 'document' && r.key === e.document.digest);
  return { ...P, open: `cmd:${id}`, reads: had ? P.reads : [...P.reads, { what: 'document', key: e.document.digest, bytes: e.document.bytes, ms: readMsOf(ratesOf(D), e.document.bytes) }] };
}

// ------------------------------------------------------------------ the objectives (CAT-SIGNALS)

/** The objective a figure of an operation is judged by: the one whose observations are that operation's runs and that checks that value. @param {any} D @param {string} op @param {string} value */
export const objectiveOf = (D, op, value) => D.publishing.objectives.find((/** @type {any} */ o) => o.of === 'run' && o.where.includes(op) && o.checks.some((/** @type {any} */ c) => c.value === value)) ?? null;

/** The state of several judged states: misses if any misses, holds if all hold, else not available yet if any is, else not verified. @param {string[]} states */
const combine = (states) => (states.includes('misses') ? 'misses' : states.every((s) => s === 'holds') ? 'holds' : states.includes('unavailable') ? 'unavailable' : 'unverified');

/**
 * One observation judged by one objective, by the contract's own rule: a value of its scope (`within`) that is unknown leaves it not
 * available yet when the observation's source cannot carry it, else not verified; a value past its scope leaves it not verified (outside
 * the objective); otherwise each check holds at or under its target and misses past it, and a check value unknown is judged as a scope
 * value is. Every figure the page draws is judged here, and nowhere else.
 * @param {any} o the objective @param {{ values: Record<string, number | null | undefined>, cannot?: string[] }} x
 */
export function judgeOf(o, x) {
  const unknown = (/** @type {string} */ v) => ((x.cannot ?? []).includes(v) ? 'unavailable' : 'unverified');
  /** @type {any} */ let scope = null;
  for (const b of o.within) {
    const v = x.values[b.value];
    if (v == null) { scope = { value: b.value, max: b.max, v: null, state: unknown(b.value) }; break; }
    if (v > b.max) { scope = { value: b.value, max: b.max, v, state: 'unverified', outside: true }; break; }
  }
  const checks = o.checks.map((/** @type {any} */ c) => { const v = x.values[c.value] ?? null; return { value: c.value, max: c.max, v, state: scope ? scope.state : v == null ? unknown(c.value) : v <= c.max ? 'holds' : 'misses' }; });
  return { id: o.id, state: combine(checks.map((/** @type {any} */ c) => c.state)), scope, checks };
}

/** The verdict of several: not reachable if any is, else narrow if any is, else reachable. @param {string[]} vs */
const worst = (vs) => (vs.includes('not-reachable') ? 'not-reachable' : vs.includes('narrow') ? 'narrow' : 'reachable');

/**
 * What an objective can reach, by the contract's rule over its feasibility (publishing.json objectives[].feasibility): each check's best
 * against its target (reachable when the best's high is within it, narrow when only its low is, else not reachable), the worst of them, and
 * unverified while any of its evidence is assumed. The verdict is computed here and nowhere else; the data never writes one.
 * @param {any} o the objective
 */
export function reachOf(o) {
  const f = o.feasibility;
  const checks = o.checks.map((/** @type {any} */ c) => { const b = f.best[c.value]; return { value: c.value, max: c.max, low: b.low, high: b.high, verdict: b.high <= c.max ? 'reachable' : b.low <= c.max ? 'narrow' : 'not-reachable' }; });
  const assumed = f.evidence.filter((/** @type {any} */ e) => e.class === 'assumed');
  return { id: o.id, verdict: assumed.length ? 'unverified' : worst(checks.map((/** @type {any} */ c) => c.verdict)), checks, assumed };
}

/**
 * What the evidence found that every objective of the publisher's runs pays, each from a record this design holds: the floor (the run that
 * wrote nothing, its time from admission), the wait before admission today (the run whose click was measured: its admission past the
 * click), and a warm request through the API host.
 * @param {any} D
 */
export function foundOf(D) {
  const X = D.publishing.measured, r = D.runs.runs.find((/** @type {any} */ x) => x.run === X.click.run);
  return { floor: { run: X.floor.run, ms: runMsOf(D, X.floor.run) }, before: { run: X.click.run, ms: r?.receipt ? Date.parse(r.admitted) - Date.parse(X.click.at) : null }, request: { ms: X.request.ms } };
}

/** A receipt's observation for its operation's objectives: each value from the receipt field the contract maps it to. @param {any} x */
export const receiptValues = (x) => ({ ms: x.cost?.ms, kernelMs: x.cost?.kernelMs, memoryBytes: x.cost?.memory, changes: x.changes?.length, writtenBytes: x.cost?.written, freshFixtures: x.fixtures?.fresh });

/**
 * What a run the store keeps shows of its objectives: its time from admission to completion, its change when it names one and the
 * fixtures it ran. Its v1 receipt carries no cost, so the bytes it wrote, its kernel time and its memory are not available yet
 * (host-catalog-receipt.v2), except where the run's measurement is publishing.json's (the delivery that failed, the peak held).
 * @param {any} D @param {any} r
 */
export function storeObsOf(D, r) {
  const L = D.publishing.limits, x = r.receipt, failed = L.delivery.failed.runs.includes(r.run), peak = L.memory.peak.run === r.run;
  /** @type {Record<string, number | null>} */
  const values = { ms: x && r.completed ? Date.parse(r.completed) - Date.parse(r.admitted) : null, changes: x?.change ? 1 : null, freshFixtures: x?.fixtures?.ran ?? null, writtenBytes: null, kernelMs: failed ? L.delivery.failed.ms : null, memoryBytes: peak ? L.memory.peak.bytes : null };
  // A whole-form publication names no change: it sends the catalogue, so what it changed is not on its receipt.
  const cannot = ['writtenBytes', 'kernelMs', 'memoryBytes', ...(x ? ['changes'] : [])].filter((v) => values[v] == null);
  // The wait before admission is known only where the click was measured.
  const C = D.publishing.measured.click, before = C.run === r.run ? Date.parse(r.admitted) - Date.parse(C.at) : null;
  return { of: 'run', where: x?.operation ?? (failed ? 'publish' : null), run: r.run, values, cannot, before };
}

/**
 * Everything the page observed since it opened, each an observation of the kind an objective qualifies (publishing.json `objectives`
 * `of` and `where`): the reads it made, its opening, its runs (a run with no receipt shows nothing of itself), each pointer move, and the
 * actions it withheld for a run with no receipt: none, since nothing on it waits on a receipt.
 * @param {any} P
 */
export function observationsOf(P) {
  return [
    ...P.reads.map((/** @type {any} */ r) => ({ of: 'read', where: r.what, values: { ms: r.ms, bytes: r.bytes, bytesPerCommand: r.what === 'index' && r.n ? r.bytes / r.n : null } })),
    ...P.pages.map((/** @type {any} */ p) => ({ of: 'page', where: null, values: { ms: p.ms } })),
    ...P.runs.map((/** @type {any} */ r) => ({ of: 'run', where: r.receipt?.operation ?? r.lost?.op ?? null, run: r.run, values: r.receipt ? receiptValues(r.receipt) : {} })),
    ...P.moves.map((/** @type {any} */ m) => ({ of: 'move', where: null, values: { ms: m.ms, addedMs: m.addedMs } })),
    { of: 'blocked', where: null, values: { blockers: 0 } },
  ];
}

/**
 * Each objective over a set of observations, as the ledger judges it: the observations it qualifies, each judged; each check's figure is
 * the objective's quantile (nearest rank) of the values observed in its scope; it misses when a figure is past its target, holds when every
 * observation in scope holds, and otherwise is not available yet or not verified (and not verified with nothing observed).
 * @param {any} D @param {any[]} obs
 */
export function serviceOf(D, obs) {
  return D.publishing.objectives.map((/** @type {any} */ o) => {
    const mine = obs.filter((x) => x.of === o.of && (!o.where.length || o.where.includes(x.where)));
    const judged = mine.map((x) => judgeOf(o, x)), inScope = judged.filter((j) => !j.scope?.outside), known = inScope.filter((j) => !j.scope);
    const checks = o.checks.map((/** @type {any} */ c, /** @type {number} */ k) => {
      const vs = known.map((j) => j.checks[k].v).filter((v) => v != null).sort((a, b) => a - b);
      return { value: c.value, max: c.max, v: vs.length ? vs[Math.max(0, Math.ceil(o.quantile * vs.length) - 1)] : null, n: vs.length };
    });
    const state = checks.some((/** @type {any} */ c) => c.v != null && c.v > c.max) ? 'misses' : !inScope.length ? 'unverified' : combine(inScope.map((j) => j.state));
    return { id: o.id, o, state, checks, n: mine.length, outside: judged.length - inScope.length, open: inScope.filter((j) => j.state !== 'holds').length };
  });
}

/** What the page has read so far, against the whole-catalogue form. @param {any} P @param {any} D */
export const readsOf = (P, D) => ({ bytes: P.reads.reduce((/** @type {number} */ a, /** @type {any} */ r) => a + r.bytes, 0), documents: P.reads.filter((/** @type {any} */ r) => r.what === 'document').length, whole: D.active.whole ? D.active.whole.manifest + D.active.whole.documents : null });
