// Build the pinned Linux installation with SDA's installer, without estate
// execution or secrets. SDA CI is the kernel acceptance boundary.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { root, run } from './common.mjs';
import { validateSdaSources, sdaPublishManifest } from './sda-publish.mjs';
const sources = JSON.parse(fs.readFileSync(new URL('./sda-sources.json', import.meta.url)));
validateSdaSources(sources);
assert.equal(process.platform, 'linux', 'Build the release installation on Linux');
const sda = path.join(root, '.release-sources/scenario-driven-architecture');
const estate = path.join(root, '.release-sources/sfx-embody');
for (const [directory, revision] of [[sda, sources.sda], [estate, sources.estate]]) {
  assert.equal((await run('git', ['-C', directory, 'rev-parse', 'HEAD'])).trim(), revision, 'Pinned checkout required');
  assert.equal((await run('git', ['-C', directory, 'status', '--porcelain', '--untracked-files=no'])).trim(), '', 'Clean checkout required');
}
const published = path.join(root, 'artifacts/sda-publish'), build = path.join(root, 'artifacts/sda-build');
assert(!fs.existsSync(published), 'Fresh SDA publish required');
fs.mkdirSync(build, { recursive: true });
fs.writeFileSync(path.join(build, 'global.json'), JSON.stringify({ sdk: { version: sources.dotnetSdk, rollForward: 'disable' } }));
// The installer's publish runs in its checkout. Pin SDK resolution there too;
// this untracked build configuration is not part of the kernel's source tree.
assert(!fs.existsSync(path.join(sda, 'global.json')), 'Reconcile the SDA SDK declaration before replacing it');
fs.copyFileSync(path.join(build, 'global.json'), path.join(sda, 'global.json'));
const bootstrap = path.join(build, 'installer');
await run('dotnet', ['build', path.join(sda, 'languages/csharp/src/ScenarioKernel/ScenarioKernel.csproj'), '-c', 'Release', '-o', bootstrap],
  { cwd: build, publicDiagnostic: 'sda-installer-build.json' });
const installation = JSON.parse(await run('dotnet', [path.join(bootstrap, 'ScenarioKernel.dll'), 'install', '--source-root', sda,
  '--estate', estate, '--rid', sources.rid, '--declared-change-mode', sources.declaredChangeMode,
  '--output-dir', path.join(published, 'kernel')], { cwd: build, publicDiagnostic: 'sda-install.json' }));
assert.equal(installation.status, 'INSTALLED');
const manifest = JSON.parse(fs.readFileSync(installation.manifest));
const verified = JSON.parse(await run(path.join(installation.installRoot, manifest.entryPoint), ['verify', '--install-root', installation.installRoot],
  { publicDiagnostic: 'sda-install-verify.json' }));
assert.equal(verified.status, 'VERIFIED');
// Both upstream builds call typescript/bin/tsc directly. npm command shims are
// not runtime dependencies and must not introduce host links into the install.
await run('npm', ['ci', '--bin-links=false', '--prefix', path.join(sda, 'languages/typescript')], { publicDiagnostic: 'sda-api-dependencies.json' });
// Host-supplied dependencies are pinned separately from SDA's own package set.
// The SDA installer includes them in its immutable tree and integrity receipt.
const nodeDependencies = path.join(root, 'deploy/sda-kernel/node-dependencies');
await run('npm', ['ci', '--prefix', nodeDependencies, '--ignore-scripts'], { publicDiagnostic: 'sda-node-host-dependencies.json' });
// Copy the complete locked host dependency closure, including scoped and transitive packages.
// A collision with SDA's own dependencies must be reconciled instead of overwritten.
for (const name of fs.readdirSync(path.join(nodeDependencies, 'node_modules')).filter(name => !name.startsWith('.'))) {
  const destination = path.join(sda, 'languages/typescript/node_modules', name);
  assert(!fs.existsSync(destination), 'Host dependency collides with SDA dependency: ' + name);
  fs.cpSync(path.join(nodeDependencies, 'node_modules', name), destination, { recursive: true });
}
const nodeInstaller = path.join(sda, 'languages/typescript/src/kernel/install/kernel-install.mjs');
const nodeInstall = JSON.parse(await run(process.execPath, [nodeInstaller, 'install', '--source-root', sda,
  '--estate', estate, '--rid', sources.rid, '--output-dir', path.join(published, 'kernel')], {
    env: { HOME: '/home/sjones', XDG_DATA_HOME: '/home/sjones/.local/share' }, publicDiagnostic: 'sda-node-install.json' }));
assert.equal(nodeInstall.status, 'INSTALLED');
assert.equal(JSON.parse(await run(process.execPath, [nodeInstaller, 'verify', '--install-root', nodeInstall.installRoot],
  { publicDiagnostic: 'sda-node-verify.json' })).status, 'VERIFIED');

assert.match((await run('python', ['--version'])).trim(), /^Python 3[.]11[.]/, 'Python ABI must match the Debian 12 runtime');
await run('python', ['-m', 'pip', 'install', '--only-binary=:all:', '-r', path.join(root, 'deploy/sda-kernel/python-requirements.txt')],
  { publicDiagnostic: 'sda-python-dependencies.json' });
const pythonEnvironment = { PYTHONPATH: path.join(sda, 'languages/python/src'), PYTHONDONTWRITEBYTECODE: '1' };
const pythonInstaller = path.join(sda, 'languages/python/src/scenario_kernel/kernel/install/kernel_install.py');
const pythonInstall = JSON.parse(await run('python', [pythonInstaller, 'install', '--source-root', sda,
  '--estate', estate, '--rid', sources.rid, '--output-dir', path.join(published, 'kernel')],
  { env: pythonEnvironment, publicDiagnostic: 'sda-python-install.json' }));
assert.equal(pythonInstall.status, 'INSTALLED');
assert.equal(JSON.parse(await run('python', [pythonInstaller, 'verify', '--install-root', pythonInstall.installRoot],
  { env: pythonEnvironment, publicDiagnostic: 'sda-python-verify.json' })).status, 'VERIFIED');
// Start the installed carriers with no source import path before handing off.
for (const [target, installed, command] of [['node', nodeInstall, process.execPath], ['python', pythonInstall, 'python']]) {
  const entry = JSON.parse(fs.readFileSync(installed.manifest));
  const args = entry.entryArgs.filter(arg => arg !== '--stdin-envelope')
    .map(arg => arg.replaceAll('{installRoot}', installed.installRoot));
  await run(command, [...args, '--help'], { cwd: installed.installRoot,
    env: { PYTHONPATH: '', PYTHONDONTWRITEBYTECODE: '1' }, publicDiagnostic: 'sda-' + target + '-carrier.json' });
}
await run('npm', ['run', 'build', '--prefix', path.join(sda, 'services/sda-api')], { publicDiagnostic: 'sda-api-build.json' });
for (const relative of ['services/sda-api/dist/src', 'services/sda-api/package.json',
  'kernel/contracts/cli/cli-invocation-contract.v1.json', 'interfaces/sda-api/sda-api-v1.authority.json', 'kernel/schemas/execution-graph-captured.v1.schema.json',
  'conformance/corpus/runtime-facts/execution-fact-kinds.v1.json',
  'kernel/semantic-authority/execution/execution-fact-envelope.semantic-authority.json']) {
  const target = path.join(published, 'api', relative);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.cpSync(path.join(sda, relative), target, { recursive: true });
}
fs.writeFileSync(published + '.json', JSON.stringify(sdaPublishManifest(published, sources), null, 2) + '\n');
console.log(`Published SDA ${sources.sda}: ${manifest.artifactDigest}, with its compiled API.`);
