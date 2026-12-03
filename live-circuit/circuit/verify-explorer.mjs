// Explorer projection checks against a running circuit host. Reads only.
//   node verify-explorer.mjs <base-url> <capabilityId>...
// For each capability: every declared node is placed exactly once, every tab
// targets a node, and scenario-scoped rows follow the selected scenario. The
// Explorer's client code must name no result set the reading returns
// (specification rule 7: clients hold no conditions on capability content).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { workspaceUrl } from './workspace-url.mjs';
import { workspace, nodeStatus, nodeRows } from './explorer-model.mjs';
const [base, ...capabilities] = process.argv.slice(2);
assert(base && capabilities.length, 'Supply base URL and capability IDs');
const sources = Object.fromEntries(await Promise.all(['explorer.js', 'explorer-model.mjs', 'explorer.html', 'explorer-shell.js', 'maintenance.js', 'objective-run.js']
  .map(async file => [file, await readFile(new URL(`./${file}`, import.meta.url), 'utf8')])));
const client = Object.values(sources).join('\n');
// Explorer is the capability console and nothing else: one console region, its
// map, lens and run strip mounted by the shell, and no legacy tree, context or
// splitter layout beside it.
assert.match(sources['explorer.html'], /<div id="region-console" data-region="console" class="console-surface"><\/div>/, 'The console region is declared');
for (const id of ['cm-bar', 'cm-map', 'cm-lens', 'cm-dock', 'scenario', 'replay', 'pause', 'step', 'live', 'speed'])
  assert.match(sources['explorer-shell.js'], new RegExp(`['"]${id}['"]`), `The shell mounts #${id}`);
for (const legacy of ['resizer-tree', 'resizer-context', 'tree-nodes', 'view-linear', 'view-paged', 'createPaneLayout', 'pane-layout.js'])
  assert(!client.includes(legacy), `Explorer carries no legacy ${legacy}`);
// Every landmark and control mounts before the first workspace read.
assert(sources['explorer.js'].indexOf('consoleSlots(') < sources['explorer.js'].indexOf('/workspace/'), 'The console mounts before workspace reads');

const evidence = [];
for (const capabilityId of capabilities) {
  const response = await fetch(new URL(workspaceUrl('/workspace/circuits/{capabilityId}/details',{capabilityId}),base));
  assert.equal(response.status, 200, capabilityId);
  const document = await response.json(), ws = workspace(document);
  const placed = ws.coordinates.flatMap(c => [...c.groups.flatMap(g => g.nodes), ...c.empty, ...c.diagnostics]).map(n => n.node);
  assert.equal(placed.length, ws.nodes.size, 'Every node is placed'); assert.equal(new Set(placed).size, placed.length, 'No node is placed twice');
  for (const tab of ws.aliases) assert(ws.nodes.has(tab.target), `Tab ${tab.alias} targets a declared node`);
  for (const set of Object.keys(document.sets)) assert(!client.includes(`'${set}'`) && !client.includes(`"${set}"`), `Client names result set ${set}`);
  for (const s of ws.scenarios) for (const node of ws.nodes.values()) {
    if (node.scope !== 'scenario' || node.state !== 'POPULATED' || !node.declaration.scenarioKey) continue;
    const status = nodeStatus(ws, node, s), { rows } = nodeRows(document, node, s);
    if (status.scoped && status.count != null) assert.equal(rows.length, status.count, `${node.node} rows for ${s.id} equal its per-scenario count`);
  }
  evidence.push({ capabilityId, nodes: ws.nodes.size, tabs: ws.aliases.length, scenarios: ws.scenarios.length, policy: ws.policy?.state });
}
console.log(JSON.stringify({ checked: evidence, clientNamesNoResultSet: true }));
