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
    if (r.operation === 'publish' && r.status === 'PUBLISHED' && ok(r) && r.candidateDigest) {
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
