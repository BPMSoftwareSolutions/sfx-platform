// The MCP catalogue as Maintenance reads it (js/mcp-of.js), from the output of read-mcp-catalog's newest run on api-staging
// (the retained API evidence in docs/maintenance/evidence/2026-12-07/read-mcp-catalog), read as the page reads it
// (js/reads.js outputRead): each capability of the estate's MCP tooling once, with its example inquiries; whether it is an
// objective orchestrator is the ranking rule's; what the output does not carry (a tool's intent, keywords, scenarios, the
// registry and the servers) stays not read yet; and the catalogue holds its contract. Nothing expected is typed here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { outputRead } from './js/reads.js';
import { mcpOf, REGISTRY_CAPABILITY } from './js/mcp-of.js';
import { W, contracts, holds } from './js/data.js';

const EVIDENCE = new URL('../../../docs/maintenance/evidence/2026-12-07/read-mcp-catalog/', import.meta.url);
const index = JSON.parse(await readFile(new URL('reads.json', EVIDENCE), 'utf8'));
const body = JSON.parse(gunzipSync(await readFile(new URL('output.json.gz', EVIDENCE))).toString('utf8'));
const output = await outputRead(async (path) => { assert.equal(path, `/workspace/runs/${index.runId}/output`); return body; }, index.runId);
const M = mcpOf(W.mcp, { run: index.runId, output });

test('the output is read-mcp-catalog\'s, and the catalogue drawn from it holds its contract', () => {
  assert.equal(output.contractId, 'read-mcp-catalog-result.v1');
  assert.deepEqual(holds(contracts, 'mcp', M), []);
  assert.equal(M.source.run, index.runId);
});

test('each capability of the tooling is drawn once, with the inquiries the output gives it, in order of its ID', () => {
  const ids = [...new Set(output.rows.map((r) => r.capability_id))].sort((a, b) => a.localeCompare(b));
  assert.deepEqual(M.tooling.map((t) => t.id), ids);
  for (const t of M.tooling) {
    const row = output.rows.find((r) => r.capability_id === t.id);
    assert.deepEqual(t.inquiries, [row.relevant_inquery_1, row.relevant_inquery_2, row.relevant_inquery_3].filter((q) => q != null && String(q).trim()).map((q) => String(q).trim().slice(0, 400)), t.id);
  }
});

test('an objective orchestrator is the ranking rule\'s, and what the output does not carry stays not read yet', () => {
  for (const t of M.tooling) assert.equal(t.excluded, W.mcp.ranking.excluded.some((p) => (p.endsWith('%') ? t.id.startsWith(p.slice(0, -1)) : t.id === p)), t.id);
  for (const t of M.tooling) assert.deepEqual([t.intent, t.keywords, t.roots, t.inputs, t.selectable], [null, [], null, null, null], t.id);
  assert(!('/tooling' in M.unread));
  for (const at of Object.keys(W.mcp.unread).filter((p) => p !== '/tooling')) assert(at in M.unread, at);
});

test('with no output, the catalogue is drawn as nothing has been read', () => {
  assert.equal(mcpOf(W.mcp, { run: null, output: null }), W.mcp);
  assert.equal(mcpOf(W.mcp, { run: 'x', output: { contractId: 'other.v1', rows: [] } }), W.mcp);
});

// The registry, from the output of read-provider-registry's newest run (the retained API evidence in
// docs/maintenance/evidence/2026-12-07/read-provider-registry): its declaration counts each layer, in total and per source.
const REGISTRY = new URL('../../../docs/maintenance/evidence/2026-12-07/read-provider-registry/', import.meta.url);
const rIndex = JSON.parse(await readFile(new URL('reads.json', REGISTRY), 'utf8'));
const rBody = JSON.parse(gunzipSync(await readFile(new URL('output.json.gz', REGISTRY))).toString('utf8'));
const registry = await outputRead(async (path) => { assert.equal(path, `/workspace/runs/${rIndex.runId}/output`); return rBody; }, rIndex.runId);
const MR = mcpOf(W.mcp, { run: index.runId, output, registry: { run: rIndex.runId, output: registry } });

test('the registry\'s stages its read carries are drawn from it: each layer\'s count, the listings by source', () => {
  assert.equal(REGISTRY_CAPABILITY, 'read-provider-registry');
  assert.equal(registry.contractId, 'provider-registry.v1');
  assert.deepEqual(holds(contracts, 'mcp', MR), []);
  assert.equal(MR.source.registry, rIndex.runId);
  const n = Object.fromEntries(MR.registry.stages.map((s) => [s.id, s.n]));
  // SEARCH_PROFILE, SOURCE_LISTING, DISCOVERED_SURFACE (profiled) and PROVIDER_CONNECTION, as the declaration names them.
  assert.deepEqual(n, { search: registry.totals.sources, listings: registry.totals.discovered, analyses: null, surfaces: registry.totals.profiled, connections: registry.totals.connected, scenarios: null, verified: null });
  const listings = MR.registry.stages.find((s) => s.id === 'listings');
  assert.deepEqual(listings.by, registry.sources.filter((s) => s.discovered > 0).map((s) => ({ source: s.source, n: s.discovered })).sort((a, b) => b.n - a.n || a.source.localeCompare(b.source)));
  assert.equal(listings.by.reduce((a, b) => a + b.n, 0), registry.totals.discovered);
});

test('what the registry\'s read does not carry stays not read yet, each by its own stage', () => {
  for (const id of ['analyses', 'scenarios', 'verified']) assert.equal(MR.unread[`/registry/stages/${id}/n`], 'not-read-yet', id);
  for (const id of ['search', 'listings', 'surfaces', 'connections']) assert(!(`/registry/stages/${id}/n` in MR.unread), id);
  assert(!('/registry/stages/n' in MR.unread));
  assert.equal(MR.unread['/registry/archetypes'], 'not-read-yet');
  assert.equal(MR.unread['/servers'], 'not-read-yet');
  // A registry read that is not provider-registry.v1 leaves the registry as nothing has been read.
  assert.deepEqual(mcpOf(W.mcp, { run: index.runId, output, registry: { run: rIndex.runId, output: { contractId: 'x' } } }).registry, W.mcp.registry);
});
