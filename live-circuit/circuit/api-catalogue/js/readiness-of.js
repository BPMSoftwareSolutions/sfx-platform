// @ts-check
/**
 * What the Readiness view verifies in the page (js/readiness.js reads it): the documents it ships (data/readiness), projected onto the
 * catalogue as the page reads it and the person's own change set. The design verifies against records its readers took from the store; the
 * page has only published reads, so it projects:
 *
 *   readiness    the consumer's scenes as acceptance, each with its records by pointer and none of their values (read-consumer-objective
 *                reads them), no recorded answer, no drafted defect and no simulated fault: each stands unverified until run-objective-scenarios
 *                runs it on the person's word.
 *   basis        the active generation, by its digest, with every command of its index.
 *   change set   the person's staged drafts, and beside them each capability the Foundry's acceptances need that the catalogue does not
 *                serve, as the SEJ kept for it. Nothing is staged, published or admitted by it.
 *   runs         the publisher's retained runs as read, and the active generation's own activation, each fixture as its receipt says.
 *
 *   readinessData(registry, contracts)     → the two documents, read and held to their contracts when the view is first opened
 *   activationUnread(receipts, pointer)    → whether the receipts read so far can still lack the active generation's activation
 *   activationOf(receipts, pointer, n)     → what the active generation's activation marked, by capability, or null while unread
 *   liveReadiness(D, docs, receipts)       → { readiness, readySej, readyStore, readyRuns }, over publishingD's store
 *   liveReadinessState(D, before)          → the view's state, what the person had open kept while the basis stands
 */
import { holds, registryJSON } from '../../workbench/js/registry.js';
import { problems } from '../../contract-check.js';
import { publicationBasis, takesSets } from './publication.js';
import { compositionOf, readinessOf } from './readiness.js';

/** The documents the view reads when it is first opened (registry.json `later`), each held to its contract, each source to the engine's.
 * @param {any} registry @param {Map<string, any>} contracts */
export async function readinessData(registry, contracts) {
  const base = new URL('../', import.meta.url);
  const read = await Promise.all(registry.later.map(async (/** @type {any} */ d) => [d.as, await registryJSON(new URL(d.file, base)), d.file]));
  const docs = Object.fromEntries(read.map(([as, doc]) => [as, doc])), sources = docs['readiness-sources'].sources, sc = contracts.get('../sej/contracts/sej-source.schema.json');
  const off = [...read.flatMap(([, doc, file]) => holds(contracts, file, doc)), ...Object.entries(sources).flatMap(([id, s]) => [...(s.id === id ? [] : [`it is ${s.id}`]), ...problems(sc, s)].map((p) => `data/readiness/sources.json ${id}: ${p}`))];
  if (off.length) throw new Error('The readiness documents depart from their contracts:\n' + off.join('\n'));
  return { readiness: docs.readiness, sources };
}

/**
 * What the activation of the active generation marked, from its receipt: each fixture's pass and outcome, by its capability. Null while no
 * receipt read moved the pointer to it. @param {{ runId: string, output: any }[]} receipts newest first @param {string} digest @param {number} generation
 */
export function activationOf(receipts, digest, generation) {
  const r = receipts.find(({ runId, output }) => output?.contractId === 'host-catalog-receipt.v1' && output.runId === runId && ['activate', 'rollback'].includes(output.operation)
    && output.status === 'ACTIVATED' && output.candidateDigest === digest && !output.failures?.length && Array.isArray(output.fixtures) && output.fixtures.length);
  if (!r) return null;
  /** @type {Record<string, any[]>} */
  const observations = {};
  for (const f of r.output.fixtures) (observations[f.capabilityId] ??= []).push({ capability: f.capabilityId, passed: f.passed === true, outcome: f.outcome ?? null });
  return { generation, run: r.runId, observations };
}

/** Whether older receipts can still hold the active generation's activation: none read names it yet, not even its publication, which every
 *  activation of it follows. @param {{ output: any }[]} receipts newest first @param {string} digest */
export const activationUnread = (receipts, digest) => !receipts.some(({ output }) => output?.contractId === 'host-catalog-receipt.v1' && output.candidateDigest === digest);

/** @param {any} D publishingD's: the store as read over the page's data @param {{ readiness: any, sources: Record<string, any> }} docs @param {{ runId: string, output: any }[]} receipts */
export function liveReadiness(D, docs, receipts) {
  const { scenes, proposed, classes, consumer, $schema: _s, about: _a, ...rest } = docs.readiness, at = D.active.generations.at(-1);
  const ev = activationOf(receipts, at.digest, at.generation), C = D.consumers[consumer];
  // What meets a need is named once, in the consumer's document: its names are the ones resolved, composed and published here.
  const needs = Object.fromEntries(rest.consumerNeeds.map((/** @type {any} */ n) => [n.id, C.needs.find((/** @type {any} */ x) => x.id === n.id).by]));
  return {
    readiness: {
      ...rest, needs, basis: at.generation, publishes: takesSets(publicationBasis(receipts), { catalogDigest: at.digest, previousCatalogDigest: at.follows }), objective: { design: C.word }, changeSet: { drafts: D.staged.drafts.map((/** @type {any} */ d) => d.id), proposed },
      classes: classes.map((/** @type {string} */ id) => ({ id })), defects: [], gaps: [], integrations: {}, publication: { faults: [] },
      objectives: scenes.map((/** @type {any} */ s) => ({ ...s, fixture: null, taken: null, values: Object.fromEntries(Object.keys(s.records).map((k) => [k, null])) })),
    },
    readySej: docs.sources, readyStore: D.active, readyRuns: { runs: D.runs.runs, evidence: ev ? [ev] : [] },
  };
}

/**
 * The view's state over the catalogue as read. A moved pointer starts it again: what was resolved and composed was against another catalogue.
 * @param {any} D readyD's @param {any} [before]
 */
export function liveReadinessState(D, before) {
  if (before?.basis !== D.readyStore.pointer.digest) return { ...readinessOf(D), basis: D.readyStore.pointer.digest };
  // A run stands only for the composition it ran: once the person's change set is another, its scenes have not run on it.
  return before.seen && compositionOf(D, before).digest !== before.seen.composition ? { ...before, ran: false, reported: false, seen: null, gain: false } : before;
}
