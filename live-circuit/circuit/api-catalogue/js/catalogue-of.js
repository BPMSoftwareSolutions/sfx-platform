// @ts-check
/**
 * The API capability catalogue as sfx-platform reads it: the base document as nothing has been read (data/catalogue.json), with every
 * generation and the pointer filled from the receipts publish-host-capabilities answers (host-catalog-receipt.v1, each run's output).
 * A publication names its generation, its digest and the catalogue it follows; an activation moves the pointer to its candidate; a
 * rollback moves it back to an earlier catalogue by its digest; a read names the catalogue active when it read. What a receipt does not
 * carry (each generation's commands and changes, the host, the commands themselves) stays null, named in `unread`.
 *
 *   catalogueOf(base, receipts) → the catalogue: receipts are [{ runId, output }], newest first, as the retained-run list orders them
 *   PUBLISHER                   the publisher, a host capability sfx-api publishes
 *   publisherAdmission(command) the admission POST /sfx/v1/runs takes for it: the command itself, which the host keeps under the
 *                               publisher's `command`, beside the principal and the run it adds (an envelope, or a command inside a
 *                               command, is refused HOST_CATALOG_OPERATION_INVALID)
 */
import { genId } from './model.js';
import { hostAdmissionOf } from '../../workbench/js/runs.js';

export const PUBLISHER = Object.freeze({ capability: 'publish-host-capabilities', namespace: 'sidefx:capabilities' });
/** @param {{ operation: string, candidateDigest?: string }} command */
export const publisherAdmission = (command) => hostAdmissionOf(PUBLISHER.capability, PUBLISHER.namespace, command);

/** The newest output alone decides which publication protocol is available. Keep the
 * opening work bounded even when the operator has hundreds of retained runs. Read
 * older outputs in order, without queuing a page of them ahead of interactive reads.
 * @param {{runId:string}[] | null} rows
 * @param {(id:string) => Promise<{runId:string, output:any}>} receiptRead
 * @param {(batch:{runId:string, output:any}[]) => void} received */
export function publisherHistory(rows, receiptRead, received) {
  const state = { total: rows?.length ?? 0, read: 0, missing: 0, unavailable: rows === null, busy: false };
  async function more() {
    if (state.busy || !rows || state.read >= state.total) return;
    state.busy = true;
    const end = Math.min(state.total, state.read === 0 ? 4 : state.read + 8);
    try {
      while (state.read < end) {
        const n = state.read === 0 ? 1 : 2;
        const batch = await Promise.all(rows.slice(state.read, Math.min(end, state.read + n)).map(r => receiptRead(r.runId)));
        state.read += batch.length;
        state.missing += batch.filter(r => !receiptOf(r)).length;
        received(batch);
      }
    } finally {
      state.busy = false;
    }
  }
  return { state, more };
}

/** A receipt the publisher answered, or null: the run is the retained run whose output it is (an earlier receipt names none of its own). @param {any} r */
const receiptOf = (r) => (r?.output?.contractId === 'host-catalog-receipt.v1' ? { ...r.output, runId: r.runId } : null);
const ok = (/** @type {any} */ x) => !x.failures?.length;

/** @param {any} base @param {{ runId: string, output: any }[]} receipts */
export function catalogueOf(base, receipts) {
  const all = receipts.map(receiptOf).filter(Boolean);
  const oldest = [...all].reverse();
  /** @type {Map<string, any>} the generations by digest, in the order they were first published or served */
  const gens = new Map();
  /** @param {number | null} n @param {string} digest */
  const genFor = (n, digest) => {
    let g = gens.get(digest);
    if (!g && Number.isInteger(n)) {
      g = { id: genId(/** @type {number} */ (n), digest), generation: n, digest, follows: null, publish: null, read: null, activate: null, pointer: null, rolledBack: null,
        revision: null, added: null, revised: null, retired: null, commands: null, change: null, note: null, withdrawn: false, state: 'candidate' };
      gens.set(digest, g);
    }
    return g ?? null;
  };
  let active = null;
  for (const r of oldest) {
    if (r.operation === 'publish' && ['PUBLISHED', 'ALREADY_PUBLISHED'].includes(r.status) && ok(r) && r.candidateDigest) {
      const g = genFor(r.generation, r.candidateDigest);
      if (g) { g.publish ??= r.runId; g.follows ??= r.previousCatalogDigest ?? null; }
    }
    if ((r.operation === 'activate' || r.operation === 'rollback') && r.status === 'ACTIVATED' && ok(r) && r.candidateDigest) {
      const g = genFor(r.generation, r.candidateDigest);
      if (!g) continue;
      if (r.operation === 'activate') { g.activate = r.runId; g.pointer = r.pointerGenerationAfter == null ? null : String(r.pointerGenerationAfter); }
      if (g.state === 'candidate') g.state = 'past';
      if (r.operation === 'rollback') {
        const from = gens.get(r.previousCatalogDigest);
        if (from) { from.rolledBack = { run: r.runId, to: g.id }; from.state = 'rolled-back'; }
      }
      active = r.candidateDigest;
    }
    if (r.operation === 'read' && r.status === 'READ' && ok(r) && r.previousCatalogDigest) {
      active = r.previousCatalogDigest;
      const g = gens.get(r.previousCatalogDigest);
      if (g && !g.read) g.read = r.runId;
    }
  }
  const generations = [...gens.values()];
  for (const g of generations) if (g.digest === active) g.state = 'active';
  return {
    ...base,
    source: { ...base.source, run: all[0]?.runId ?? null, runs: all.length },
    generations,
    unread: { ...base.unread, ...(active && gens.has(active) ? {} : { '/generations': 'not-read-yet' }) },
  };
}
