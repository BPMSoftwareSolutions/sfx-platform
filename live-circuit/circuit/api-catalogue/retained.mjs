// The page's D on the live catalogue, from retained evidence only (for tests): the active catalogue generation 25 published, as the host
// answers its read (docs/maintenance/evidence/2026-12-09/api-catalogue), and the estate's capability IDs (2026-12-08/api-catalogue-engineering).
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { A, SEJ } from './js/data.js';
import { W } from '../workbench/js/data.js';
import { activeRead, withActive } from './js/publication.js';
import { catalogueOf } from './js/catalogue-of.js';
import { hostOf } from './js/host-of.js';
import { engineeringParts } from './js/engineering-of.js';
import { neededOf } from './js/model.js';
import { storedText } from './js/declaration.js';
import { sha256 } from './js/sha256.js';

/** A retained file of docs/maintenance/evidence. @param {string} p */
export const evidence = (p) => new URL(`../../../docs/maintenance/evidence/${p}`, import.meta.url);

/** The estate's capability IDs, as the estate listed them. */
export const estateIds = new Set(JSON.parse(readFileSync(evidence('2026-12-08/api-catalogue-engineering/estate-capability-ids.json'), 'utf8')).capabilityIds);

/**
 * The active catalogue generation 25 published, as the host answers its read: its manifest, its digest and its documents. Given members are
 * added to the manifest (a member the publisher is asked to write), and the digest is the manifest's as it then stands.
 * @param {Record<string, any>} [more]
 */
export function retainedActive(more = {}) {
  const { receipt, entries, documents, operations } = JSON.parse(gunzipSync(readFileSync(evidence('2026-12-09/api-catalogue/publication.json.gz'))).toString('utf8'));
  const manifest = { contractId: 'host-catalog.v1', generation: receipt.generation, previousCatalogDigest: receipt.previousCatalogDigest, capabilities: entries, operations, ...more };
  return { contractId: 'active-host-catalog.v1', catalogDigest: 'sha256:' + sha256(storedText(manifest)), manifest, documents };
}

/** The publication receipt generation 25's run answered, as the page reads a receipt: { runId, output }. */
export function retainedReceipt() {
  const { receipt } = JSON.parse(gunzipSync(readFileSync(evidence('2026-12-09/api-catalogue/publication.json.gz'))).toString('utf8'));
  return { runId: receipt.runId, output: receipt };
}

/**
 * The page's D on the live catalogue, as page.js builds it from what was read: the active catalogue's answer (or null), the estate's catalogue
 * (or null where it has not answered), the engineering reads' answers by path, and the publisher's receipts, newest first, each generation
 * built from them as the page builds it (a receipt carries no generation's commands: those stay unread).
 * @param {any} active @param {string[] | null} estate @param {Record<string, any>} [answers] @param {{ runId: string, output: any }[]} [receipts]
 */
export function liveD(active, estate, answers = {}, receipts = [retainedReceipt()]) {
  const a = active ? activeRead(active, null) : null;
  return { ...A, liveCatalogue: true, active: a, catalogue: withActive(hostOf(catalogueOf(A.catalogue, receipts), {}), a), circuits: a?.circuits ?? {},
    estate: estate ?? [], declarations: estate ? estate.length : null, engine: { ...W, ...SEJ }, needed: neededOf(A), ...engineeringParts(A, answers) };
}
