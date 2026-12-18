// @ts-check
/**
 * The catalogue's store as the page reads it, in the shape js/publishing.js takes (D.store: { active, runs, staged }). The design's readers
 * took it from the store itself (its scripts/active-read.mjs and runs-read.mjs); the page has only published reads, so it projects:
 *
 *   active   the active read (js/publication.js activeRead): the pointer by its digest, the active generation and every command of it, each by
 *            its document's digest and size, its route and callers, each fixture by its digest and size with the outcome it expects and what
 *            that proves (as the command's own outcome variants classify it), the capabilities it calls, and its outline (its circuit, every
 *            binding left to the document). The pointer's version is the one the newest receipt read names for that catalogue.
 *   runs     the publisher's retained runs whose receipts are read, oldest first; each receipt (host-catalog-receipt.v1) as the model reads a
 *            receipt: its status (a roll back that moved the pointer is ROLLED_BACK; one that answered failures is REFUSED with each failure's
 *            code), its pointer before and after, and its fixtures ran and passed. A run still capturing with no receipt is drawn from its
 *            admission, writing or settled, and withholds nothing (CAT-STATE). The runs publishing.json `measured` names (the activation the
 *            rates are fitted to, the floor, the click) are read by their IDs, so the findings and the rates stand on the runs themselves.
 *   staged   the person's change set (js/publication.js publicationOf): each command it adds or revises as a draft, its document whole and its
 *            fixtures beside it; a change to its fixtures alone as the fixtures it carries. Nothing else: the page holds no draft of its own.
 *
 * What none of these carries is not drawn: a generation before the active one has no index read (its manifest is not read), so the
 * Publishing view stands on the active generation alone and the Catalogue view keeps their history; no activation's observations are read
 * by revision. The page read the active catalogue whole, so what it read is that one read, and opening a command reads nothing more.
 *
 *   measuredRunsOf(publishing)              → the IDs of the retained runs publishing.json `measured` names
 *   storeOf(source, rows, receipts, drafts, at, measured) → { store } | { need }   need names what is not read yet
 *   readsMoreHistory(need, history)          → whether that need is a receipt older history can still give, and some is left to read
 *   draftsOfChanges(full, source, circuits)  → the change set's drafts and the fixtures it carries, from publicationOf's projection
 *   livePublishing(D, before, seen)         → the publishing state over the store as read, its reads and opening those the page measured,
 *                                             keeping what the person staged and had open
 *   liveCommandOf(c, P, changes, whole)      → what a Publishing command takes in the page: Read again's queries, a run admitted on the
 *                                             person's word, or the need it waits on
 */
import { sha256 } from './sha256.js';
import { storedText } from './declaration.js';
import { mineOf, pickedOf, publishingOf, sizeOf } from './publishing.js';

/** @param {any} v */
const object = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
/** A fixture's identity: the digest of its JSON, as the store's index names it. @param {any} f */
const fixtureDigest = (f) => `sha256:${sha256(JSON.stringify(f))}`;

/** A document's outcome variants, by id, with their classification. @param {any} doc @returns {Map<string, string>} */
const variantsOf = (doc) => new Map((doc?.graphSource?.scenarioOutcomes ?? []).flatMap((/** @type {any} */ o) => o.variants ?? []).map((/** @type {any} */ v) => [v.variantId, v.classification]));

/**
 * A fixture by its digest and size, with the outcome it expects and what that proves (a success, a refusal, held, or nothing), as the
 * command's own outcome variants classify it; with its body, which a request sends whole when the store does not keep it.
 * @param {any} f @param {Map<string, string>} variants
 */
export function fixtureRefOf(f, variants) {
  const x = f?.expected;
  const outcome = object(x) ? (typeof x.status === 'number' ? `HTTP ${x.status}` : x.status ?? x.contractId ?? x.code ?? null) : null;
  const proves = !object(x) ? 'none'
    : typeof x.status === 'number' ? (x.status < 400 ? 'success' : 'refusal')
      : typeof x.status === 'string' ? (variants.get(x.status) ?? (x.status === 'HELD' ? 'held' : /REFUS|NOT_FOUND|INVALID/.test(x.status) ? 'refusal' : 'success'))
        : x.code && x.message ? 'refusal' : 'success';
  return { digest: fixtureDigest(f), bytes: sizeOf(f), outcome, proves, body: f };
}

/** A circuit as an outline: its operations with every binding left to the document. @param {any} c */
const outlineOf = (c) => (c ? { ...c, operations: (c.operations ?? []).map((/** @type {any} */ o) => ({ ...o, binding: '' })) } : null);

/** A route of a command in a manifest's operations. @param {any[]} operations @param {string} id */
const routeOf = (operations, id) => { const op = operations.find((o) => o.resolves?.capabilityId === id); return op ? { method: op.method, path: op.path } : null; };

/**
 * A v1 receipt as the model reads a receipt, its own fields kept. @param {string} runId @param {any} r
 */
function receiptOf(runId, r) {
  const failures = Array.isArray(r.failures) ? r.failures : [];
  const status = failures.length ? 'REFUSED' : r.operation === 'rollback' && r.status === 'ACTIVATED' ? 'ROLLED_BACK' : r.status;
  const fx = Array.isArray(r.fixtures) ? r.fixtures : [];
  const version = (/** @type {any} */ n) => (Number.isSafeInteger(n) ? String(n) : null);
  return {
    ...r, contract: r.contractId, run: runId, status, generation: r.generation ?? null, candidate: r.candidateDigest ?? null, follows: r.previousCatalogDigest ?? null, key: null,
    pointer: { before: version(r.pointerGenerationBefore), after: version(r.pointerGenerationAfter) },
    fixtures: { ran: fx.length, passed: fx.filter((/** @type {any} */ f) => f?.passed === true).length, fresh: fx.length, reused: 0, apart: 0 },
    refusals: failures.map((/** @type {any} */ f) => ({ code: String(f?.code ?? 'FAILED'), capability: f?.capabilityId ?? null })),
    checks: [], findings: [],
  };
}

/** The catalogue a receipt names as active when it answered. @param {any} r */
const activeAt = (r) => (['activate', 'rollback'].includes(r.operation) && r.status === 'ACTIVATED' ? r.candidateDigest : r.previousCatalogDigest);

/**
 * The change set's drafts: each command it adds or revises, as the full projection publishes it (its document whole, its fixtures each with
 * its body, its route and its outline), and the fixtures a command carries that the active one does not hold. A command it retires is no
 * draft: Retire is staged from the command itself.
 * @param {any} full publicationOf's projection @param {any} source the active read @param {Record<string, any>} circuits the change set's circuits
 */
export function draftsOfChanges(full, source, circuits) {
  const drafts = [], carried = [];
  for (const cap of full?.capabilities ?? []) {
    const doc = cap.document, id = doc?.capabilityId, text = storedText(doc), digest = `sha256:${sha256(text)}`;
    const was = source.originals.get(id), wasDigest = was ? `sha256:${sha256(storedText(was.document))}` : null;
    const variants = variantsOf(doc), fixtures = (cap.fixtures ?? []).map((/** @type {any} */ f) => fixtureRefOf(f, variants));
    if (digest !== wasDigest) drafts.push({ id, of: null, digest, bytes: sizeOf(text), route: routeOf(full.operations, id), fixtures, outline: outlineOf(circuits[id]), document: doc });
    else {
      const held = new Set((was?.fixtures ?? []).map(fixtureDigest));
      const own = fixtures.filter((/** @type {any} */ f) => !held.has(f.digest));
      if (own.length) { drafts.push({ id, of: null, digest, bytes: sizeOf(text), route: routeOf(full.operations, id), fixtures: fixtures.filter((/** @type {any} */ f) => held.has(f.digest)), outline: outlineOf(circuits[id]), document: null }); carried.push({ id, fixtures: own }); }
    }
  }
  return { drafts, carried };
}

/** The retained runs publishing.json `measured` names: the activation the rates are fitted to, the floor and the click. @param {any} publishing */
export const measuredRunsOf = (publishing) => [...new Set([publishing.measured.activation.run, publishing.measured.floor.run, publishing.measured.click.run])];

/**
 * The store as the page reads it, or what is not read yet.
 * @param {any} source the active read @param {any[]} rows the publisher's retained runs @param {{ runId: string, output: any }[]} receipts those read, newest first
 * @param {{ drafts: any[], carried: any[] }} staged @param {string} at when the active catalogue was read
 * @param {{ ids: string[], receipts: { runId: string, output: any }[] }} [measured] the runs publishing.json `measured` names, and their receipts as read by ID
 */
export function storeOf(source, rows, receipts, staged, at, measured = { ids: [], receipts: [] }) {
  if (!source?.manifest) return { need: 'HOST_CATALOG_UNREAD' };
  const { manifest, catalogDigest, originals, circuits } = source;
  const read = new Map([...measured.receipts, ...receipts].map((r) => [r.runId, r]));
  const v1 = receipts.filter((r) => r.output?.contractId === 'host-catalog-receipt.v1');
  // The pointer's version: the newest receipt that answered while this catalogue was active names it.
  const named = v1.find((r) => activeAt(r.output) === catalogDigest && Number.isSafeInteger(r.output.pointerGenerationAfter));
  if (!named) return { need: 'HOST_CATALOG_POINTER_UNREAD' };
  let documents = 0;
  const commands = manifest.capabilities.map((/** @type {any} */ e) => {
    const doc = originals.get(e.capabilityId).document, text = storedText(doc), c = circuits[e.capabilityId];
    documents += sizeOf(text);
    const op = manifest.operations.find((/** @type {any} */ o) => o.resolves?.capabilityId === e.capabilityId);
    const variants = variantsOf(doc);
    return {
      id: e.capabilityId, route: op ? { method: op.method, path: op.path } : null, callers: op?.callers ?? [],
      document: { digest: e.documentDigest, bytes: sizeOf(text) },
      fixtures: (e.fixtures ?? []).map((/** @type {any} */ f) => fixtureRefOf(f, variants)),
      calls: [...new Set((c?.operations ?? []).map((/** @type {any} */ o) => o.calls).filter(Boolean))], since: null, outline: outlineOf(c),
    };
  });
  const bytes = sizeOf(storedText(manifest));
  const runs = [...rows].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt))
    .filter((r) => read.has(r.runId) || (!r.endedAt && r.captureStatus === 'capturing'))
    .map((r) => { const o = read.get(r.runId)?.output; return { run: r.runId, admitted: r.startedAt, completed: r.endedAt ?? null, receipt: o?.contractId === 'host-catalog-receipt.v1' ? receiptOf(r.runId, o) : null }; });
  // What the whole-catalogue form cost is measured on the runs read: the last publication of the whole catalogue, and the last activation.
  const done = runs.filter((r) => r.receipt && r.completed);
  if (!done.some((r) => r.receipt.operation === 'publish' && r.receipt.status === 'PUBLISHED' && !r.receipt.change) || !done.some((r) => r.receipt.operation === 'activate' && r.receipt.status === 'ACTIVATED')) return { need: 'HOST_CATALOG_RECEIPTS_UNREAD' };
  // The findings and the rates stand on the runs publishing.json `measured` names: each is listed, and its receipt is read.
  if (!measured.ids.every((id) => done.some((r) => r.run === id))) return { need: 'HOST_CATALOG_MEASURED_UNREAD' };
  const active = {
    source: { file: '/workspace/host-catalog/active', read: at },
    pointer: { digest: catalogDigest, version: String(named.output.pointerGenerationAfter), bytes: 0 },
    whole: { manifest: bytes, documents },
    generations: [{ generation: manifest.generation, digest: catalogDigest, follows: manifest.previousCatalogDigest ?? null, bytes, commands: commands.length, fixtures: commands.reduce((/** @type {number} */ a, /** @type {any} */ c) => a + c.fixtures.length, 0), routes: manifest.operations.length, changed: null }],
    commands,
  };
  return { store: { active, runs: { runs, evidence: [] }, staged } };
}

/** What the store waits on that only the publisher's older receipts give: the receipt that names the pointer, and a whole publication
 * with an activation. The page reads its history a few receipts at a time, newest first, so either can lie past the first read. */
export const HISTORY_NEEDS = Object.freeze(['HOST_CATALOG_POINTER_UNREAD', 'HOST_CATALOG_RECEIPTS_UNREAD']);

/**
 * Whether the Publishing view reads on: the store waits on a receipt the history can still give, and some of the history is not read
 * yet. Once every run listed is read, what is still missing is said as the failure it is.
 * @param {string | null | undefined} need what storeOf said it waits on @param {{ read: number, total: number } | null | undefined} history
 */
export const readsMoreHistory = (need, history) => !!need && HISTORY_NEEDS.includes(need) && !!history && history.read < history.total;

/**
 * The publishing state over the store as read. What the page read and how long it took to open are what the page measured (`seen`): the
 * active catalogue whole, each time it was read, and the time from navigation to its first draw of the capabilities; the design's
 * simulated reads and page never stand in for them. The image that serves is the host read's, its revision null until a read carries it.
 * What the person staged and had open stays, as far as the store still holds it.
 * @param {any} D publishingD's: the store spread over the page's data @param {any} [before] the state before this read
 * @param {{ reads: { ms: number | null }[], pages: { ms: number }[] }} [seen] the page's own reads of the active catalogue and its opening
 */
export function livePublishing(D, before, seen = { reads: [], pages: [] }) {
  const H = D.catalogue.host;
  const P = publishingOf(H ? D : { ...D, catalogue: { ...D.catalogue, host: { image: null, revision: null, kernels: [] } } }), n = P.pointer.generation;
  const bytes = D.active.whole.manifest + D.active.whole.documents;
  const reads = (seen.reads.length ? seen.reads : [{ ms: null }]).map((r) => ({ what: 'active', key: n, bytes, ms: r.ms }));
  const live = { reads, pages: seen.pages.map((p) => ({ ms: p.ms, whole: p.ms, reads: 1 })), serving: { image: H?.image ?? null, revision: H?.revision ?? null, release: false } };
  if (!before) return { ...P, ...live };
  const drafts = new Set(D.staged.drafts.map((/** @type {any} */ d) => d.id)), held = new Set(D.active.commands.map((/** @type {any} */ c) => c.id));
  // A change staged stays while its draft does (a retirement or a route while its command is served), and only against this basis.
  const staged = before.pointer?.generation === n ? before.staged.filter((/** @type {any} */ x) => (x.draft ? drafts.has(x.draft) : held.has(x.capability))) : [];
  const open = String(before.open ?? '');
  const still = !open || open === 'request' ? (open === 'request' && !staged.length ? null : before.open)
    : open.startsWith('cmd:') ? (held.has(open.slice(4)) ? before.open : null)
      : open.startsWith('draft:') ? (drafts.has(open.slice(6)) ? before.open : null)
        : open.startsWith('run:') ? (D.runs.runs.some((/** @type {any} */ r) => r.run === open.slice(4)) ? before.open : null)
          : open.startsWith('gen:') ? (Number(open.slice(4)) === n ? before.open : null) : null;
  return { ...P, ...live, staged, base: staged.length ? before.base : {}, open: still };
}

/**
 * What a Publishing command takes in the page, on the person's word: Read again reads the active catalogue and the receipts again as
 * queries and admits no run (decision 19; the page's `read`); Publish is
 * the page's own publication when what is picked is the whole change set and one command added or revised (the one form the active publisher
 * takes, host-catalog-change.v1), and only when the request it makes is that form: the page never sends the whole catalogue from here, whose
 * delivery passes the kernel's limit (2026-12-17). Anything more, and Rebase, Activate and Roll back of a generation the design makes, wait on the step
 * data/publishing.json's exception names (its id), said so and never refused. Null when it is not one of these commands.
 * @param {any} c @param {any} P the publishing state @param {any[]} changes the page's change set
 * @param {boolean} [whole] whether the page's publication of the change set would be the whole catalogue, not host-catalog-change.v1
 * @returns {{ act: string } | { need: string } | null}
 */
export function liveCommandOf(c, P, changes, whole = false) {
  if (c.pub === 'read') return { act: 'read' };
  if (c.pub === 'publish') {
    const picked = P ? pickedOf(P) : [], caps = new Set(changes.map((/** @type {any} */ ch) => ch.cap));
    const one = picked.length === 1 && ['add', 'revise'].includes(picked[0].action) && mineOf(P).length === 1 && caps.size === 1 && caps.has(picked[0].capability);
    return !one ? { need: 'change-v2' } : whole ? { need: 'delivery' } : { act: 'publish' };
  }
  if (c.pub === 'rebase') return { need: 'pointer' };
  if (c.activate != null) return { need: 'plan' };
  if (c.rollback != null) return { need: 'rollback' };
  return null;
}
