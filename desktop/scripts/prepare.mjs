import { cp, mkdir, rm, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { CIRCUIT_FILES } from '../../live-circuit/circuit/web-assets.mjs';
import { desktopRoot, platformRoot } from '../src/paths.mjs';
const source = platformRoot(), vendor = path.join(desktopRoot, 'vendor');
// Rebuild the generated directory so a previous build cannot leave host files in the installer.
await rm(vendor, { recursive: true, force: true });
const circuit = path.join(vendor, 'live-circuit/circuit');
await mkdir(path.join(circuit, 'assets'), { recursive: true });
for (const file of new Set([...CIRCUIT_FILES.values()].map(([file]) => file)))
  await cp(path.join(source, 'live-circuit/circuit', file), path.join(circuit, file));
await mkdir(path.join(vendor, 'clients/api'), { recursive: true });
for (const file of ['sfx-api.mjs', 'workspace.mjs', 'content.mjs', 'content-view.mjs', 'run-response.mjs', 'session-store.mjs', 'session-store.ps1', 'auth.mjs'])
  await cp(path.join(source, 'clients/api', file), path.join(vendor, 'clients/api', file));
await mkdir(path.join(vendor, 'docs'), { recursive: true });
for (const file of ['desktop-ide-api-catalog.json', 'semantic-agent-ide-api-inventory.json']) await cp(path.join(source, 'docs', file), path.join(vendor, 'docs', file));
const catalog = await readFile(path.join(source, 'docs/desktop-ide-api-catalog.json'));
const estateAssets = {};
for (const file of ['estate.html', 'estate.js', 'estate.css', 'estate-model.mjs', 'estate-live.mjs', 'estate-session-view.mjs', 'estate-canvas.js', 'flight-model.mjs', 'flight-client.mjs', 'flight-workspace.js', 'observer-record.mjs', 'estate-readers-model.mjs', 'estate-evidence.js']) {
  estateAssets[file] = 'sha256:' + createHash('sha256').update(await readFile(path.join(vendor, 'live-circuit/circuit', file))).digest('hex');
}
await writeFile(path.join(vendor, 'custody.json'), JSON.stringify({ kind: 'sidefx.desktop-packaged-platform.v1',
  catalogDigest: 'sha256:' + createHash('sha256').update(catalog).digest('hex'), uiDelivery: 'packaged-platform',
  runtime: 'hosted', semanticFacade: 'not-implemented', projectAdapter: 'existing-project-tracking-capabilities', databaseCredentials: false,
  estate: { delivery: 'shared-packaged-ui', live: '/events', reads: '/workspace/estate-execution', adapter: 'hosted reads and event stream when published', assets: estateAssets } }, null, 2) + '\n');
console.log('Packaged Explorer, Estate, session adapters and service inventories prepared.');
