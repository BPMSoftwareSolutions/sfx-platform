// @ts-check
/**
 * The MCP catalogue the workbench draws (contracts/mcp.schema.json), from the catalogue as nothing has been read (data/mcp.json: its rules,
 * every count, server and tool unread) and the output of read-mcp-catalog's newest run (read-mcp-catalog-result.v1: each capability of the
 * estate's MCP tooling with up to three example inquiries). A tool's intent, keywords and scenarios are not in that output: they stay unread,
 * and the page says so. Whether a tool is an objective orchestrator is the ranking rule's (ranking.excluded), applied to its ID.
 *
 * The registry's stages are read from the output of read-provider-registry's newest run (provider-registry.v1): its declaration counts the
 * registry by layer, in total and per source. Sources with a SEARCH_PROFILE are the searches; SOURCE_LISTING the listings (by source);
 * DISCOVERED_SURFACE, the profiled, the surfaces; PROVIDER_CONNECTION the connections. The binding analyses, the scenarios and their
 * verification are not in that output: each stays not read yet, by its own stage.
 *
 *   mcpOf(base, { run, output, registry: { run, output } }) → the catalogue; what no output carried, as nothing has been read
 */

/** Does an ID match one of the ranking's exclusions (a trailing % matches the rest)? @param {string} id @param {string} p */
const like = (id, p) => (p.endsWith('%') ? id.startsWith(p.slice(0, -1)) : id === p);

/** The capability whose newest output the registry is read from. */
export const REGISTRY_CAPABILITY = 'read-provider-registry';

/** The registry's stages from a provider-registry.v1 output, or null where it is not one. @param {any} base @param {any} out */
function registryOf(base, out) {
  if (out?.contractId !== 'provider-registry.v1' || out.status !== 'READ' || !out.totals || !Array.isArray(out.sources)) return null;
  const count = (/** @type {any} */ v) => (Number.isInteger(v) && v >= 0 ? v : null);
  const by = out.sources.filter((/** @type {any} */ s) => typeof s.source === 'string' && count(s.discovered)).map((/** @type {any} */ s) => ({ source: s.source, n: s.discovered }))
    .sort((/** @type {any} */ a, /** @type {any} */ b) => b.n - a.n || a.source.localeCompare(b.source));
  /** @type {Record<string, number | null>} */
  const n = { search: count(out.totals.sources), listings: count(out.totals.discovered), surfaces: count(out.totals.profiled), connections: count(out.totals.connected) };
  const stages = base.registry.stages.map((/** @type {any} */ st) => ({ ...st, n: n[st.id] ?? null, ...(st.id === 'listings' && by.length ? { by } : {}) }));
  return { registry: { ...base.registry, stages }, unread: Object.fromEntries(stages.filter((/** @type {any} */ st) => st.n == null).map((/** @type {any} */ st) => [`/registry/stages/${st.id}/n`, 'not-read-yet'])) };
}

/** @param {any} base data/mcp.json @param {{ run?: string | null, output?: any, registry?: { run?: string | null, output?: any } }} [read] */
export function mcpOf(base, { run = null, output = null, registry = {} } = {}) {
  const reg = registryOf(base, registry?.output);
  if (reg) {
    const { '/registry/stages/n': _, ...rest } = base.unread ?? {};
    base = { ...base, registry: reg.registry, source: { ...base.source, registry: registry.run ?? null }, unread: { ...rest, ...reg.unread } };
  }
  if (!output || output.contractId !== 'read-mcp-catalog-result.v1' || !Array.isArray(output.rows)) return base;
  const { '/tooling': _, ...unread } = base.unread ?? {};
  const seen = new Set();
  const tooling = [];
  for (const r of output.rows) {
    const id = String(r.capability_id ?? '');
    if (!/^[a-z][a-z0-9.-]*$/.test(id) || seen.has(id)) continue;
    seen.add(id);
    tooling.push({
      id, intent: null,
      inquiries: [r.relevant_inquery_1, r.relevant_inquery_2, r.relevant_inquery_3].filter((q) => q != null && String(q).trim() !== '').map((q) => String(q).trim().slice(0, 400)),
      keywords: [], roots: null, inputs: null, selectable: null,
      excluded: base.ranking.excluded.some((/** @type {string} */ p) => like(id, p)),
    });
  }
  tooling.sort((a, b) => a.id.localeCompare(b.id));
  return { ...base, source: { ...base.source, run }, tooling, unread };
}
