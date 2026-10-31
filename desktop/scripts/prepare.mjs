import { cp, mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { desktopRoot, platformRoot } from '../src/paths.mjs';
const source = platformRoot(), vendor = path.join(desktopRoot, 'vendor');
await mkdir(vendor, { recursive: true });
// Deliberately explicit custody: no .env, captures, credentials, database or kernel.
await cp(path.join(source, 'live-circuit/circuit'), path.join(vendor, 'live-circuit/circuit'), { recursive: true });
await mkdir(path.join(vendor, 'tools/sfx-api'), { recursive: true });
for (const file of ['sfx-api.mjs', 'run-response.mjs', 'session-store.mjs', 'session-store.ps1', 'auth.mjs'])
  await cp(path.join(source, 'tools/sfx-api', file), path.join(vendor, 'tools/sfx-api', file));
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
  estate: { delivery: 'shared-packaged-ui', live: '/events', reads: '/api/circuit/v1/estate-execution', adapter: 'remote-event-stream; declared-readers-for-history', assets: estateAssets } }, null, 2) + '\n');
console.log('Packaged Explorer, Estate, session adapters and service inventories prepared.');
