import { cp, mkdir, rm, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { CIRCUIT_FILES, HELD } from '../../live-circuit/circuit/web-assets.mjs';
import { desktopRoot, platformRoot } from '../src/paths.mjs';
const source = platformRoot(), vendor = path.join(desktopRoot, 'vendor');
// Rebuild the generated directory so a previous build cannot leave host files in the installer.
await rm(vendor, { recursive: true, force: true });
const circuit = path.join(vendor, 'live-circuit/circuit');
await mkdir(path.join(circuit, 'assets'), { recursive: true });
for (const file of new Set([...CIRCUIT_FILES.values()].map(([file]) => file))) {
  await mkdir(path.dirname(path.join(circuit, file)), { recursive: true });
  await cp(path.join(source, 'live-circuit/circuit', file), path.join(circuit, file));
}
// The desktop's server serves every page at the address the web serves it, from the web's own asset map; the files it
// imports (the registries and the navigation) are among the files above.
await cp(path.join(source, 'live-circuit/circuit/web-assets.mjs'), path.join(circuit, 'web-assets.mjs'));
// The schema the asset map holds every SEJ document to, at the same place from it as in the checkout.
await cp(path.join(source, '.sej.schema.json'), path.join(vendor, '.sej.schema.json'));
// What was held here, so a launch doesn't hold it again (web-assets.mjs).
await writeFile(path.join(circuit, 'sej-held.json'), JSON.stringify(HELD));
await mkdir(path.join(vendor, 'clients/api'), { recursive: true });
for (const file of ['sfx-api.mjs', 'hosted-acceptance.mjs', 'hosted-validators.cjs', 'strict-json.mjs', 'workspace.mjs', 'run-response.mjs', 'session-store.mjs', 'session-store.ps1', 'auth.mjs'])
  await cp(path.join(source, 'clients/api', file), path.join(vendor, 'clients/api', file));
await mkdir(path.join(vendor, 'docs'), { recursive: true });
for (const file of ['desktop-ide-api-catalog.json', 'semantic-agent-ide-api-inventory.json']) await cp(path.join(source, 'docs', file), path.join(vendor, 'docs', file));
const catalog = await readFile(path.join(source, 'docs/desktop-ide-api-catalog.json'));
await writeFile(path.join(vendor, 'custody.json'), JSON.stringify({ kind: 'sidefx.desktop-packaged-platform.v1',
  catalogDigest: 'sha256:' + createHash('sha256').update(catalog).digest('hex'), uiDelivery: 'packaged-platform',
  runtime: 'hosted', semanticFacade: 'not-implemented', projectAdapter: 'existing-project-tracking-capabilities', databaseCredentials: false }, null, 2) + '\n');
console.log('Packaged Explorer, session adapters and service inventories prepared.');
