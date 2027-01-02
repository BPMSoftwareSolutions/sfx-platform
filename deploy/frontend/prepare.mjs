import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CIRCUIT_FILES, HELD } from '../../live-circuit/circuit/web-assets.mjs';

const source = new URL('../../live-circuit/circuit/', import.meta.url);
const publicPages = new Set(['/', '/index.html', '/circuit/home', '/circuit/login', '/get-started']);

export async function prepare(destination) {
  // A fresh context prevents stale assets or checkout files entering the image.
  await mkdir(path.dirname(destination), { recursive: true });
  await mkdir(destination);
  const files = new Map();
  for (const [route, [file, type]] of CIRCUIT_FILES) {
    // Retirement mirrors the original module path, including hyphenated roots. Five folders deep holds what a project in each language
    // starts from and is bound by (agent/frontend/data/resolution/native/templates/<id>.json, native/bindings/<id>.json). A name may carry its contract's version before its extensions
    // (agent/frontend/contracts/flow/<id>.v1.schema.json), and nothing else.
    const original = file.replace(/^retirement\/(?=.+\.js$)/, '');
    if (!/^\/[a-zA-Z0-9./_-]*$/.test(route) || !/^(assets\/|(console|experience|shell|workbench|api-catalogue|agent|estate-foundry|verification|run-analysis|sql|sej|kernel|places)\/([a-z]+\/){0,5})?[a-zA-Z0-9_-]+(\.v[0-9]+)?(\.[a-z0-9]+){1,2}$/.test(original))
      throw new Error('Invalid frontend asset: ' + route);
    // The gateway authenticates the frame navigation. Its opaque document cannot read sessions.
    const guard = type.startsWith('text/html') && !publicPages.has(route) && file !== 'kernel/project.html';
    if (files.has(file) && files.get(file) !== guard) throw new Error('Inconsistent page access: ' + file);
    files.set(file, guard);
  }
  for (const [file, guard] of files) {
    const output = path.join(destination, 'public', file);
    await mkdir(path.dirname(output), { recursive: true });
    const input = new URL(file, source);
    if (guard) {
      const html = await readFile(input, 'utf8');
      await writeFile(output, html.replace('</head>', '<script type="module" src="/circuit/session-guard.js"></script></head>'));
    } else await copyFile(input, output);
  }
  for (const name of ['deploy/frontend/gateway.mjs', 'clients/api/workspace.mjs',
    'live-circuit/circuit/download-host.mjs',
    'live-circuit/circuit/download-page.mjs',
    'live-circuit/circuit/download-delivery.mjs',
    'live-circuit/circuit/published-desktop-catalog.mjs',
    'live-circuit/circuit/download-catalog.mjs',
    'clients/api/run-response.mjs', 'live-circuit/circuit/web-assets.mjs', '.sej.schema.json', 'docs/desktop-ide-api-catalog.json', 'live-circuit/circuit/kernel/js/contract.js', 'live-circuit/circuit/contract-check.js', 'live-circuit/circuit/console/registry.json', 'live-circuit/circuit/experience/registry.json', 'live-circuit/circuit/workbench/registry.json', 'live-circuit/circuit/api-catalogue/registry.json', 'live-circuit/circuit/api-catalogue/data/art.json', 'live-circuit/circuit/sej/registry.json', 'live-circuit/circuit/sej/data/art.json', 'live-circuit/circuit/agent/registry.json', 'live-circuit/circuit/estate-foundry/registry.json', 'live-circuit/circuit/verification/registry.json', 'live-circuit/circuit/run-analysis/registry.json', 'live-circuit/circuit/kernel/registry.json', 'live-circuit/circuit/shell/registry.json', 'live-circuit/circuit/shell/data/navigation.json', 'live-circuit/circuit/access-policy.mjs']) {
    const output = path.join(destination, name);
    await mkdir(path.dirname(output), { recursive: true });
    await copyFile(new URL('../../' + name, import.meta.url), output);
  }
  // What was held here, so the image doesn't hold it again at each start (web-assets.mjs).
  await writeFile(path.join(destination, 'live-circuit/circuit/sej-held.json'), JSON.stringify(HELD));
  await copyFile(new URL('./Dockerfile', import.meta.url), path.join(destination, 'Dockerfile'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (!process.argv[2]) throw new Error('Expected a fresh image context directory');
  await prepare(path.resolve(process.argv[2]));
}
