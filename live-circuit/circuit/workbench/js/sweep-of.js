// @ts-check
/**
 * The repair agent's sweep across both designations (shared decision 10, sej/contracts/sweep.schema.json), from Maintenance's own reads, in
 * memory, kept nowhere:
 *   - the catalogue of circuits (GET /sfx/v1/circuits) gives each estate designation (its namespace), how many capabilities it holds, and the two
 *     classes it shows for every capability: a capability with no root scenario or none at all publishes no boundary (boundary-unpublished), one
 *     that lists more than one scenario is read whole only by a reader that reads them all (graph-partial);
 *   - the active catalogue (GET /sfx/v1/host-catalog/active) gives the API catalogue's designation: its generation, capabilities and routes, and
 *     which of its capabilities an estate designation lists too;
 *   - each circuit read here (js/graph-of.js graphOfReads, from its details read) places its operations by kind: a step that runs a scenario
 *     (scenario-call-unread), a for-each or a project-state (operation-unread), an invoke-port bound to no port (operation-unbound). A for-each
 *     of a circuit whose operations were read whole (GET /sfx/v1/circuits/{id}/operations, the graph's `read.operations`) is read as its
 *     execution authority declares it, so it is not counted, and that read is named among the sweep's reads; a project-state still is, because
 *     the graph draws nothing it projects.
 * What no read gives stays absent: a designation's operations by kind across every capability (no published read counts them, so `operations` is
 * left out and the engine says so), which platform implementation or unresolved reference stands behind an unpublished boundary, the invoke-ports
 * kept bound to no port in execution authorities no current scenario runs (`unbound`), and the worked repairs, which the design authors beside its
 * read and the platform keeps none of. A count is what the reads hold, never more.
 *
 *   sweepOf({ circuits, active, graphs, at, words }) → the sweep, or null where the catalogue of circuits is not read
 */

import { fill } from '../../sej/js/model.js';

const KINDS = { call: 'invoke-scenario', unread: ['for-each', 'project-state'], port: 'invoke-port' };
const hex = (/** @type {any} */ d) => (typeof d === 'string' && /^(sha256:)?[0-9a-f]{64}$/i.test(d) ? d.replace(/^sha256:/, '').toLowerCase() : null);
const byId = (/** @type {any} */ a, /** @type {any} */ b) => String(a.id).localeCompare(String(b.id));
/** An example by identity and digest, where the read gives a digest. @param {string} id @param {any} digest @param {any} [more] */
const example = (id, digest, more = {}) => (hex(digest) ? [{ id, digest: /** @type {string} */ (hex(digest)), ...more }] : []);

/**
 * @param {{ circuits: any[] | null, active?: any, graphs?: Record<string, any>, at: string, words: { about: string, tool: string, catalogue: string } }} r
 */
export function sweepOf({ circuits, active = null, graphs = {}, at, words }) {
  if (!Array.isArray(circuits)) return null;
  const entries = circuits.map((c) => ({ id: c.capabilityId ?? c.id, ns: c.namespaceId ?? null, digest: c.definitionDigest ?? null, roots: Number(c.declaredRootCount ?? 0), scenarios: Number(c.scenarioCount ?? 0) })).filter((c) => c.id && c.ns);
  const nsOf = new Map(entries.map((c) => [c.id, c.ns]));
  const estate = [...new Set(entries.map((c) => c.ns))].sort();
  const manifest = active?.manifest ?? null;
  const listed = new Set(entries.map((c) => c.id));

  // Each circuit read, its operations with the designation its capability lives in.
  const read = Object.values(graphs).filter((g) => g && nsOf.has(g.capability?.id));
  const ops = read.flatMap((g) => g.scenarios.flatMap((/** @type {any} */ s) => s.operations.map((/** @type {any} */ o) => ({ ...o, cap: g.capability.id, digest: g.capability.digest, ns: nsOf.get(g.capability.id), whole: g.read?.operations === true }))));
  /** @param {(o: any) => boolean} which */
  const opsFinding = (which) => (/** @type {string} */ ns) => {
    const its = ops.filter((o) => o.ns === ns && which(o));
    // One example of each kind, the first in order of capability.
    const first = [...its].sort((a, b) => a.cap.localeCompare(b.cap)).filter((o, i, all) => all.findIndex((x) => x.kind === o.kind) === i);
    return { count: its.length, examples: first.flatMap((o) => example(o.cap, o.digest, { operation: o.operationId })) };
  };
  /** @param {string} cls @param {(ns: string) => { count: number, examples: any[], [k: string]: any }} of */
  const per = (cls, of) => estate.map((ns) => ({ class: cls, designation: ns, ...of(ns) })).filter((f) => f.count > 0);

  return {
    about: fill(words.about, { of: entries.length, read: read.length }),
    read: { tool: words.tool, at: at.slice(0, 10), from: ['/workspace/circuits', ...(manifest ? ['/workspace/host-catalog/active'] : []), ...read.flatMap((g) => [`/workspace/circuits/${g.capability.id}/details`, ...(g.read?.operations === true ? [`/workspace/circuits/${g.capability.id}/operations`] : [])]).sort()] },
    designations: [
      ...estate.map((ns) => ({ id: ns, store: /** @type {const} */ ('estate'), capabilities: entries.filter((c) => c.ns === ns).length })),
      ...(manifest && Number.isInteger(manifest.generation) && manifest.generation >= 1 ? [{
        id: words.catalogue, store: /** @type {const} */ ('catalogue'), capabilities: (manifest.capabilities ?? []).length, generation: manifest.generation, routes: (manifest.operations ?? []).length,
        shared: (manifest.capabilities ?? []).map((/** @type {any} */ c) => c.capabilityId).filter((/** @type {string} */ id) => listed.has(id)).sort(),
      }] : []),
    ],
    findings: [
      ...per('boundary-unpublished', (ns) => {
        const its = entries.filter((c) => c.ns === ns && (c.roots === 0 || c.scenarios === 0)).sort(byId);
        return { count: its.length, examples: its.slice(0, 3).flatMap((c) => example(c.id, c.digest)), noScenario: its.filter((c) => c.scenarios === 0).length };
      }),
      ...per('scenario-call-unread', opsFinding((o) => o.kind === KINDS.call)),
      ...per('graph-partial', (ns) => {
        const its = entries.filter((c) => c.ns === ns && c.scenarios > 1).sort((a, b) => b.scenarios - a.scenarios || byId(a, b));
        return { count: its.length, examples: its.slice(0, 1).flatMap((c) => example(c.id, c.digest, { scenarios: c.scenarios })), ...(its.length ? { most: its[0].scenarios } : {}) };
      }),
      ...per('operation-unread', opsFinding((o) => KINDS.unread.includes(o.kind) && !(o.kind === 'for-each' && o.whole))),
      ...per('operation-unbound', opsFinding((o) => o.kind === KINDS.port && !o.port)),
    ],
    unbound: [],
    worked: {},
  };
}
