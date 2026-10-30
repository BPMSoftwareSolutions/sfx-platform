// Packaging conformance only: stand-in manifest, no Azure/database/service calls.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { residentKernelDelivery } from '../../live-circuit/circuit/kernel-delivery.mjs';
import { sdaPublishManifest, verifySdaPublish, updateKernelDelivery } from '../staging/sda-publish.mjs';
import { identityUpdate } from '../staging/policy.mjs';
import { baseImage } from '../staging/base-image.mjs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-composite-package-'));
const packager = path.join(here, 'prepare-composite.mjs');
const digest = c => 'sha256:' + c.repeat(64);
const previous = { id: 'fixture-before', kernelDigest: digest('a'), kernelLanguage: 'fixture',
  retrieval: { executable: digest('b'), dal: digest('c') }, identity: { executable: digest('d'), dal: digest('e'), policy: digest('f') },
  circuit: { sourceCommit: 'fixture' } };
const sha = file => 'sha256:' + createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const previousFile = path.join(root, 'previous.json'), destination = path.join(root, 'candidate');
const components = 'example.invalid/fixture@sha256:' + '1'.repeat(64);
fs.writeFileSync(previousFile, JSON.stringify(previous));
const invoke = (out = destination, image = components, id = 'fixture-after', manifest = previousFile) => spawnSync(process.execPath,
  [packager, manifest, out, id, image], { encoding: 'utf8' });
try {
  const built = invoke(); assert.equal(built.status, 0, built.stderr);
  const runtime = path.join(destination, 'runtime');
  const next = JSON.parse(fs.readFileSync(path.join(runtime, 'release.json')));
  for (const key of ['kernelDigest', 'kernelLanguage', 'retrieval']) assert.deepEqual(next[key], previous[key]);
  assert.equal(next.identity.executable, previous.identity.executable); assert.equal(next.identity.dal, previous.identity.dal);
  assert.equal(next.identity.policy, next.circuit.files['host/identity-policy.json'], 'Identity policy is the placed repository file');
  const dockerfile = fs.readFileSync(path.join(here, 'Dockerfile.composite'), 'utf8').replaceAll('\r\n', '\n');
  assert.deepEqual(next.composite, { kind: 'composite', base: baseImage.mirror, baseSource: baseImage.source,
    componentsImage: components, componentsRelease: previous.id, previousManifest: sha(previousFile), website: false });
  const actual = fs.readdirSync(runtime, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile())
    .map(entry => path.relative(runtime, path.join(entry.parentPath, entry.name)).replaceAll('\\', '/')).sort();
  assert.deepEqual(actual, [...Object.keys(next.circuit.files), 'release.json'].sort(), 'Manifest must cover every placed file');
  const host = ['host/api.mjs', 'host/frontdoor.json', 'host/frontdoor.mjs', 'host/gateway.mjs', 'host/identity-policy.json', 'host/initialize.sh', 'host/otel-collector.yaml', 'host/otel-supervisor.mjs', 'host/prepare-otel-collector.mjs', 'host/reader-telemetry.mjs', 'host/retrieval-policy.json', 'host/grafana-live.mjs', 'host/verify-installed-runtime.mjs'];
  assert.deepEqual(actual.filter(name => name.startsWith('host/')), host.sort());
  for (const [name, value] of Object.entries(next.circuit.files)) {
    assert(host.includes(name) || name.startsWith('estate/demo/') || name.startsWith('estate/ui-providers/'), 'Only host files, the circuit and UI providers are placed: ' + name);
    assert.equal(sha(path.join(runtime, name)), value);
  }
  for (const name of host) assert(!fs.readFileSync(path.join(runtime, name), 'utf8').includes('\r'), 'LF host file required: ' + name);
  // Installed components come from the exact components image, never this repository.
  for (const name of ['kernel', 'api', 'procedure-extract', 'identity', 'vault-bootstrap.tar.gz', 'estate/sfx.config.json'])
    assert(!fs.existsSync(path.join(runtime, name)), 'Component must not be placed: ' + name);
  assert.equal(fs.readFileSync(path.join(destination, 'Dockerfile'), 'utf8'), dockerfile);
  assert(!/\/app\b|server\.js|WEBSITE_IMAGE/.test(dockerfile.split('\n').filter(line => !line.startsWith('#') && !line.includes('WEBSITE_PRESENT')).join('\n')),
    'The composite build must not reference the website');
  assert(fs.existsSync(path.join(destination, 'component-fingerprint.sh')));
  const gateway = fs.readFileSync(path.join(runtime, 'host/gateway.mjs'), 'utf8');
  assert(!/'\/app'|server\.js|3001/.test(gateway), 'The gateway must not launch the website');
  const incomplete = path.join(root, 'incomplete.json');
  fs.writeFileSync(incomplete, JSON.stringify({ ...previous, identity: { executable: previous.identity.executable } }));
  assert.notEqual(invoke().status, 0, 'Existing destinations must be refused');
  assert.notEqual(invoke(path.join(root, 'mutable'), 'example.invalid/fixture:latest').status, 0);
  assert.notEqual(invoke(path.join(root, 'same'), components, previous.id).status, 0);
  assert.notEqual(invoke(path.join(root, 'incomplete'), components, 'fixture-after', incomplete).status, 0);
  const published = path.join(root, 'publish'); fs.mkdirSync(published);
  for (const name of ['sfx-identity-host', 'sfx-identity-host.dll', 'SFX.Identity.DAL.dll']) fs.writeFileSync(path.join(published, name), 'packaging fixture ' + name);
  const sources = { providers: '1'.repeat(40), dal: '2'.repeat(40) }, sourcesFile = path.join(root, 'sources.json');
  fs.writeFileSync(sourcesFile, JSON.stringify(sources));
  // Synthetic packages: the packager places exactly what the selection names,
  // whatever the real providers are, and refuses a non-conforming selection.
  const uiProviders = path.join(root, 'ui-providers');
  const fixturePackage = (name, providerId, version, outputContractId = 'ui-region-content.v1') => {
    fs.mkdirSync(path.join(uiProviders, name, 'assets'), { recursive: true });
    fs.writeFileSync(path.join(uiProviders, name, `${name}.mjs`), `export const descriptor = ${JSON.stringify({ providerId, version,
      operations: [{ operationId: 'ui.region.load', effect: 'READ_ONLY', inputContractId: 'ui-region-request.v1', outputContractId }] })};\nexport function invoke() {}\n`);
    fs.writeFileSync(path.join(uiProviders, name, 'assets', 'region.css'), 'packaging fixture ' + name);
  };
  fixturePackage('fixture-region', 'fixture-region-provider', '1.0.0');
  fixturePackage('fixture-footer', 'fixture-footer-provider', '1.0.0');
  fixturePackage('fixture-unselected', 'fixture-unselected-provider', '1.0.0');
  fixturePackage('fixture-incompatible', 'fixture-incompatible-provider', '1.0.0', 'ui-region-content.v2');
  const selection = { contractId: 'ui-provider-selection.v1', status: 'FIXTURE', slots: [
    { slotId: 'header', package: 'fixture-region', providerId: 'fixture-region-provider', version: '1.0.0' },
    { slotId: 'middle', package: 'fixture-region', providerId: 'fixture-region-provider', version: '1.0.0' },
    { slotId: 'footer', package: 'fixture-footer', providerId: 'fixture-footer-provider', version: '1.0.0' }] };
  const selectionFile = (name, document) => { const file = path.join(root, name + '.json'); fs.writeFileSync(file, JSON.stringify(document)); return file; };
  const selected = selectionFile('selection', selection);
  const identityOut = path.join(root, 'identity-candidate');
  const update = spawnSync(process.execPath, [packager, previousFile, identityOut, 'fixture-identity', components, published, sourcesFile, uiProviders, selected], { encoding: 'utf8' });
  assert.equal(update.status, 0, update.stderr);
  const updated = JSON.parse(fs.readFileSync(path.join(identityOut, 'runtime/release.json')));
  assert.deepEqual(updated.identity.sources, sources); assert.deepEqual(updated.retrieval, previous.retrieval);
  assert.equal(updated.kernelDigest, previous.kernelDigest);
  assert.equal(updated.identity.executable, sha(path.join(published, 'sfx-identity-host.dll')));
  assert.equal(updated.identity.dal, sha(path.join(published, 'SFX.Identity.DAL.dll')));
  for (const name of ['fixture-region/fixture-region.mjs', 'fixture-footer/fixture-footer.mjs', 'fixture-footer/assets/region.css'])
    assert.equal(updated.circuit.files['estate/ui-providers/' + name], sha(path.join(uiProviders, name)), 'UI provider file must be inventoried: ' + name);
  assert(!Object.keys(updated.circuit.files).some(name => name.startsWith('estate/ui-providers/fixture-unselected/') || name.startsWith('estate/ui-providers/fixture-incompatible/')),
    'Only selected UI provider packages are placed');
  assert.equal(updated.circuit.files['estate/ui-providers/selection.json'], sha(selected), 'The selection travels with the release');
  assert.deepEqual(updated.uiProviders.slots, selection.slots); assert.equal(updated.uiProviders.selection, sha(selected));
  // The platform qualifies the artifact handoff, not the SDA implementation.
  // A synthetic installation proves source/byte/mode custody and replacement
  // boundaries without needing credentials or another kernel conformance run.
  const sdaPublish = path.join(root, 'sda-publish'), kernelDigest = 'b'.repeat(64);
  const sdaSources = { sda: '3'.repeat(40), estate: '4'.repeat(40), dotnetSdk: '10.0.202', kernelLanguage: 'csharp', kernelLanguages: ['csharp', 'node', 'python'], rid: 'linux-x64', declaredChangeMode: 'preflight' };
  const sdaSourcesFile = selectionFile('sda-sources', sdaSources);
  const kernelDirectory = path.join(sdaPublish, 'kernel', kernelDigest);
  fs.mkdirSync(kernelDirectory, { recursive: true });
  fs.writeFileSync(path.join(kernelDirectory, 'sfx-kernel'), 'fixture executable');
  fs.writeFileSync(path.join(kernelDirectory, 'kernel-host.json'), JSON.stringify({ declaredChangeMode: 'preflight' }));
  fs.writeFileSync(path.join(kernelDirectory, 'kernel-install-manifest.json'), JSON.stringify({ artifactDigest: 'sha256:' + kernelDigest,
    sdaRevision: sdaSources.sda, sourceState: 'clean', rid: 'linux-x64', kernelLanguage: 'csharp', entryPoint: 'sfx-kernel',
    entryArgs: ['--stdin-envelope', '--config', 'kernel-host.json'], manifestDigest: 'sha256:' + 'c'.repeat(64) }));
  for (const name of ['services/sda-api/dist/src/server.js', 'services/sda-api/dist/src/supervisor.js',
    'interfaces/sda-api/sda-api-v1.authority.json', 'kernel/contracts/cli/cli-invocation-contract.v1.json', 'kernel/schemas/execution-graph-captured.v1.schema.json',
    'conformance/corpus/runtime-facts/execution-fact-kinds.v1.json',
    'kernel/semantic-authority/execution/execution-fact-envelope.semantic-authority.json']) {
    const file = path.join(sdaPublish, 'api', name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, 'fixture ' + name);
  }
  for (const [target, letter] of [['node', 'd'], ['python', 'e']]) {
    const directory = path.join(sdaPublish, 'kernel', letter.repeat(64)); fs.mkdirSync(directory);
    const entry = target === 'node' ? 'entry.mjs' : 'KernelEntry.py';
    fs.writeFileSync(path.join(directory, entry), 'fixture ' + target);
    fs.writeFileSync(path.join(directory, 'kernel-host.json'), '{}');
    fs.writeFileSync(path.join(directory, 'kernel-install-manifest.json'), JSON.stringify({ artifactDigest: digest(letter),
      sdaRevision: sdaSources.sda, sourceState: 'clean', rid: 'linux-x64', kernelLanguage: target, entryPoint: entry,
      vaultRealization: { storeLocator: '/fixture/linux-vault' }, entryInterpreter: '/build/' + target, entryArgs: ['{installRoot}/' + entry, '--stdin-envelope', '--config', 'kernel-host.json'], manifestDigest: digest('c') }));
  }
  if (process.platform !== 'win32') {
    fs.symlinkSync('sfx-kernel', path.join(kernelDirectory, 'entry-link'));
    fs.writeFileSync(path.join(kernelDirectory, 'fixture-dependency'), 'fixture dependency');
    fs.chmodSync(path.join(kernelDirectory, 'fixture-dependency'), 0o666);
  }
  const sdaManifest = sdaPublishManifest(sdaPublish, sdaSources);
  if (process.platform !== 'win32') {
    assert.equal(sdaManifest.files['kernel/' + kernelDigest + '/entry-link'].link, 'sfx-kernel');
    const unsafe = path.join(kernelDirectory, 'unsafe-link');
    fs.symlinkSync('../../api', unsafe);
    assert.throws(() => sdaPublishManifest(sdaPublish, sdaSources), /Escaping SDA link/);
    fs.unlinkSync(unsafe);
  }
  fs.writeFileSync(sdaPublish + '.json', JSON.stringify(sdaManifest));
  verifySdaPublish(sdaPublish, sdaManifest, sdaSources);
  if (process.platform !== 'win32') {
    const archive = path.join(root, 'sda.tar.gz'), restored = path.join(root, 'restored'), masked = path.join(root, 'masked');
    fs.mkdirSync(restored); fs.mkdirSync(masked);
    const tar = args => { const result = spawnSync('tar', args, { encoding: 'utf8' }); assert.equal(result.status, 0, result.stderr); };
    tar(['-czf', archive, '-C', sdaPublish, '.']);
    const priorMask = process.umask(0o022);
    try {
      tar(['-xzf', archive, '--no-same-permissions', '-C', masked]);
      assert.throws(() => verifySdaPublish(masked, sdaManifest, sdaSources), /differs/);
      tar(['-xzpf', archive, '-C', restored]);
      verifySdaPublish(restored, sdaManifest, sdaSources);
    } finally { process.umask(priorMask); }
  }
  assert.throws(() => verifySdaPublish(sdaPublish, sdaManifest, { ...sdaSources, sda: '5'.repeat(40) }));
  assert.throws(() => verifySdaPublish(sdaPublish, sdaManifest, { ...sdaSources, declaredChangeMode: 'install' }));
  const delivery = { configurationType: 'sfx-project.v1', deliveries: { 'database-memory': {
    type: 'resident', command: '/old/kernel', cwd: '/old', args: ['--resident-envelopes'], maximumPending: 4 }, other: { type: 'unchanged' } } };
  const previousDelivery = selectionFile('previous-delivery', delivery);
  const switched = updateKernelDelivery(delivery, sdaManifest.kernels);
  for (const type of ['process', 'resident']) {
    const previous = structuredClone(delivery); previous.deliveries['database-memory'].type = type;
    const updated = updateKernelDelivery(previous, sdaManifest.kernels);
    for (const target of ['csharp', 'node', 'python']) {
      const entry = updated.deliveries[target === 'csharp' ? 'database-memory' : 'database-memory-' + target];
      assert.equal(entry.type, 'process', 'The installed command must remain usable by one-shot consumers');
      assert(entry.args.includes('--stdin-envelope')); assert(!entry.args.includes('--resident-envelopes'));
      // The pinned identity host removes only --stdin-envelope and appends CLI operands.
      const identityArgs = entry.args.filter(arg => arg !== '--stdin-envelope');
      assert(!identityArgs.includes('--resident-envelopes'), 'Identity must never receive a resident launch');
      const cli = { command: entry.command, cwd: entry.cwd, target, deliveryType: entry.type, deliveryArgs: entry.args, baseArgs: identityArgs };
      const api = residentKernelDelivery(cli);
      assert.equal(api.deliveryType, 'resident'); assert(api.deliveryArgs.includes('--resident-envelopes'));
      assert.equal(api.deliveryArgs.filter(arg => arg === '--json').length, 1, 'The API resident lane must be machine readable on every kernel');
      assert(!api.deliveryArgs.includes('--stdin-envelope')); assert.equal(api.target, target);
      assert.equal(api.command, entry.command); assert.equal(api.cwd, entry.cwd);
      assert.deepEqual(api.baseArgs, identityArgs); assert.deepEqual(residentKernelDelivery(api), api);
      assert.equal(cli.deliveryType, 'process'); assert(cli.deliveryArgs.includes('--stdin-envelope'));
    }
    assert.equal(previous.deliveries['database-memory'].type, type, 'The previous release stays unchanged for rollback');
  }
  assert.equal(switched.deliveries['database-memory-node'].command, '/usr/local/bin/node');
  assert.equal(switched.deliveries['database-memory-python'].command, '/usr/bin/python3');
  assert.equal(switched.deliveries['database-memory-python'].target, 'python');
  assert.throws(() => updateKernelDelivery(delivery, { csharp: sdaManifest.kernel }), /HOST_TARGET_NOT_CONFIGURED/);
  assert.equal(delivery.deliveries['database-memory'].command, '/old/kernel', 'Input delivery remains unchanged');
  assert.deepEqual(switched.deliveries.other, delivery.deliveries.other);
  assert.equal(switched.deliveries['database-memory'].maximumPending, 4);
  assert.equal(switched.deliveries['database-memory'].args[0], '--stdin-envelope');
  const sdaOut = path.join(root, 'sda-candidate');
  const desktopCatalog = selectionFile('desktop-catalog', { schema: 'desktop-release-catalog.v1', releases: [], defaultReleases: {}, automaticPublication: { sourceCommit: 'fixture' } });
  const sdaUpdate = spawnSync(process.execPath, [packager, previousFile, sdaOut, 'fixture-sda', components,
    published, sourcesFile, uiProviders, selected, sdaPublish, sdaSourcesFile, previousDelivery, desktopCatalog], { encoding: 'utf8' });
  assert.equal(sdaUpdate.status, 0, sdaUpdate.stderr);
  const sdaRelease = JSON.parse(fs.readFileSync(path.join(sdaOut, 'runtime/release.json')));
  assert.equal(sdaRelease.circuit.files['estate/demo/circuit/desktop-releases.json'], sha(path.join(sdaOut, 'runtime/estate/demo/circuit/desktop-releases.json')));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(sdaOut, 'runtime/estate/demo/circuit/desktop-releases.json'))), JSON.parse(fs.readFileSync(desktopCatalog)), 'Qualified desktop catalogue must be carried into the image');
  assert.equal(sdaRelease.kernelDigest, sdaManifest.kernel.artifactDigest);
  assert.deepEqual(sdaRelease.retrieval, previous.retrieval);
  assert.deepEqual(sdaRelease.sda, sdaManifest);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(sdaOut, 'runtime/estate/sfx.config.json'))), switched);
  const pythonBoot = JSON.parse(fs.readFileSync(path.join(sdaOut, 'runtime/host/python-kernel-host.json')));
  assert.equal(pythonBoot.credentialVaultStoreLocator, '/fixture/linux-vault');
  assert.equal(pythonBoot.credentialVaultLocatorBindings['%LOCALAPPDATA%\\sfx\\vault'], '/fixture/linux-vault');
  assert.equal(pythonBoot.sdaRoot, '/opt/sfx/kernel/' + sdaManifest.kernels.python.artifactDigest.slice(7));
  assert(switched.deliveries['database-memory-python'].args.includes('/opt/sfx/host/python-kernel-host.json'));
  assert.equal(sdaRelease.circuit.files['host/python-kernel-host.json'], sha(path.join(sdaOut, 'runtime/host/python-kernel-host.json')));
  identityUpdate(previous, sdaRelease, sources, sdaSources);
  assert.throws(() => identityUpdate(previous, sdaRelease, sources), 'Kernel replacement requires an explicit source pin');
  assert.throws(() => identityUpdate(previous, { ...sdaRelease, retrieval: { ...previous.retrieval, dal: 'changed' } }, sources, sdaSources));
  const entry = path.join(kernelDirectory, 'sfx-kernel');
  fs.writeFileSync(entry, 'tampered');
  assert.throws(() => verifySdaPublish(sdaPublish, sdaManifest, sdaSources));
  fs.writeFileSync(entry, 'fixture executable');
  const changedMode = structuredClone(sdaManifest); changedMode.files[`kernel/${kernelDigest}/sfx-kernel`].mode ^= 0o100;
  assert.throws(() => verifySdaPublish(sdaPublish, changedMode, sdaSources));
  fs.writeFileSync(path.join(sdaPublish, 'unexpected'), 'not SDA');
  assert.throws(() => verifySdaPublish(sdaPublish, sdaManifest, sdaSources));
  const refused = (out, ...extra) => spawnSync(process.execPath, [packager, previousFile, path.join(root, out), 'fixture-' + out, components, published, sourcesFile, ...extra], { encoding: 'utf8' });
  assert.match(refused('no-providers').stderr, /UI_PROVIDERS_REQUIRED/);
  assert.match(refused('no-selection', uiProviders).stderr, /UI_PROVIDERS_REQUIRED/);
  const variant = (name, change) => selectionFile(name, { ...selection, slots: selection.slots.map((slot, index) => index === 0 ? { ...slot, ...change } : slot) });
  assert.match(refused('wrong-version', uiProviders, variant('wrong-version', { version: '2.0.0' })).stderr, /UI_PROVIDER_VERSION_MISMATCH/);
  assert.match(refused('incompatible', uiProviders, variant('incompatible', { package: 'fixture-incompatible', providerId: 'fixture-incompatible-provider' })).stderr, /UI_PROVIDER_CONTRACT_INCOMPATIBLE/);
  assert.match(refused('duplicate', uiProviders, selectionFile('duplicate', { ...selection, slots: [...selection.slots, selection.slots[0]] })).stderr, /UI_PROVIDER_SELECTION_INVALID/);
  fs.rmSync(path.join(uiProviders, 'fixture-footer', 'assets'), { recursive: true });
  assert.match(refused('no-footer-assets', uiProviders, selected).stderr, /UI_PROVIDER_PACKAGE_INCOMPLETE: fixture-footer/);
  fs.writeFileSync(sourcesFile, JSON.stringify({ ...sources, dal: 'main' }));
  assert.notEqual(spawnSync(process.execPath, [packager, previousFile, path.join(root, 'unpinned'), 'fixture-unpinned', components, published, sourcesFile, uiProviders, selected]).status, 0);
  console.log(JSON.stringify({ scope: 'stand-in composite packaging conformance', files: actual.length, base: next.composite.base,
    preservedWithoutSdaUpdate: ['kernel', 'api', 'retrieval', 'identity', 'installed delivery', 'vault bootstrap'], website: false, uiProviders: 'exactly the selected packages',
    sdaUpdate: 'pinned installation and API; source, bytes and modes verified; delivery settings and retrieval preserved',
    rejected: ['existing destination', 'mutable components image', 'same release id', 'incomplete components release', 'missing UI providers or selection',
      'selected version not installed', 'incompatible region contract', 'invalid selection', 'incomplete UI provider package'], manifestComplete: true }));
} finally {
  // Only the mkdtemp-owned directory, never the input estate or a supplied path.
  fs.rmSync(root, { recursive: true, force: true });
}
