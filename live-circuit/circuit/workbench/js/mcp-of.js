// @ts-check
/**
 * The MCP catalogue the workbench draws (contracts/mcp.schema.json), from the catalogue as nothing has been read (data/mcp.json: its rules,
 * every count, server and tool unread) and the output of read-mcp-catalog's newest run (read-mcp-catalog-result.v1: each capability of the
 * estate's MCP tooling with up to three example inquiries). A tool's intent, keywords and scenarios are not in that output: they stay unread,
 * and the page says so. Whether a tool is an objective orchestrator is the ranking rule's (ranking.excluded), applied to its ID.
 *
 *   mcpOf(base, { run, output }) → the catalogue; with no output, the catalogue as nothing has been read
 */

/** Does an ID match one of the ranking's exclusions (a trailing % matches the rest)? @param {string} id @param {string} p */
const like = (id, p) => (p.endsWith('%') ? id.startsWith(p.slice(0, -1)) : id === p);

/** @param {any} base data/mcp.json @param {{ run?: string | null, output?: any }} [read] */
export function mcpOf(base, { run = null, output = null } = {}) {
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
