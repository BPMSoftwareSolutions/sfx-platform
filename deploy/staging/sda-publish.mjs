// SDA owns kernel conformance. This manifest protects the three-target handoff.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

import { kernelTargets } from '../../live-circuit/circuit/kernel-targets.mjs';
export { kernelTargets };
export function validateSdaSources(sources) {
  assert.deepEqual(Object.keys(sources).sort(), ['declaredChangeMode', 'dotnetSdk', 'estate', 'kernelLanguage', 'kernelLanguages', 'rid', 'sda']);
  for (const key of ['sda', 'estate']) assert(/^[a-f0-9]{40}$/.test(sources[key]), `Pinned ${key} source required`);
  assert(/^\d+\.\d+\.\d+$/.test(sources.dotnetSdk), 'Exact .NET SDK required');
  assert.equal(sources.kernelLanguage, 'csharp'); // Existing unqualified endpoint.
  assert.deepEqual(sources.kernelLanguages, kernelTargets, 'All three conforming kernels are required');
  assert.equal(sources.rid, 'linux-x64');
  assert(['preflight', 'install'].includes(sources.declaredChangeMode));
}

const sha = bytes => 'sha256:' + createHash('sha256').update(bytes).digest('hex');
export function sdaFiles(directory, prefix = '') {
  const result = {};
  for (const name of fs.readdirSync(path.join(directory, prefix)).sort()) {
    const relative = prefix ? `${prefix}/${name}` : name, file = path.join(directory, relative), stat = fs.lstatSync(file);
    if (stat.isDirectory()) Object.assign(result, sdaFiles(directory, relative));
    else if (stat.isSymbolicLink()) {
      const link = fs.readlinkSync(file);
      assert(!path.isAbsolute(link), `Absolute SDA link: ${relative}`);
      // A link must resolve inside its own immutable installation, not another
      // kernel, the shared API, the source checkout, or a host dependency.
      const installation = relative.split('/').slice(0, 2).join('/');
      assert(relative.startsWith('kernel/'), `Unexpected SDA link: ${relative}`);
      const root = fs.realpathSync(path.join(directory, installation));
      const resolved = fs.realpathSync(file); // Reject dangling links and cycles.
      const within = path.relative(root, resolved);
      assert(within && !within.startsWith('..') && !path.isAbsolute(within), `Escaping SDA link: ${relative}`);
      result[relative] = { sha256: sha('symlink:' + link), link };
    } else {
      assert(stat.isFile(), `Unsupported SDA publish entry: ${relative}`);
      result[relative] = { sha256: sha(fs.readFileSync(file)), mode: stat.mode & 0o777 };
    }
  }
  return result;
}

export function sdaPublishManifest(directory, sources) {
  validateSdaSources(sources);
  const roots = fs.readdirSync(path.join(directory, 'kernel'));
  assert.equal(roots.length, kernelTargets.length, 'Exactly three installed kernels required');
  const kernels = {}, files = sdaFiles(directory);
  for (const digest of roots) {
    assert(/^[a-f0-9]{64}$/.test(digest));
    const installed = path.join(directory, 'kernel', digest);
    const manifest = JSON.parse(fs.readFileSync(path.join(installed, 'kernel-install-manifest.json')));
    const target = manifest.kernelLanguage;
    assert(kernelTargets.includes(target) && !kernels[target], 'Distinct C#, Node and Python installations required');
    assert.equal(manifest.artifactDigest, 'sha256:' + digest);
    assert.equal(manifest.sdaRevision, sources.sda); assert.equal(manifest.sourceState, 'clean');
    assert.equal(manifest.rid, sources.rid);
    assert(/^[a-zA-Z0-9._/-]+$/.test(manifest.entryPoint) && !manifest.entryPoint.startsWith('/') &&
      !manifest.entryPoint.split('/').includes('..'), 'Safe installed entry required');
    assert(Array.isArray(manifest.entryArgs) && manifest.entryArgs.includes('--stdin-envelope'));
    assert(manifest.entryArgs.every(arg => typeof arg === 'string'));
    assert(/^sha256:[a-f0-9]{64}$/.test(manifest.manifestDigest));
    if (target === 'csharp') assert.equal(JSON.parse(fs.readFileSync(path.join(installed, 'kernel-host.json'))).declaredChangeMode, sources.declaredChangeMode);
    else assert(typeof manifest.entryInterpreter === 'string' && manifest.entryInterpreter.length, 'Installed interpreter declaration required');
    assert(files[`kernel/${digest}/${manifest.entryPoint}`], 'Installed entry missing');
    kernels[target] = { artifactDigest: manifest.artifactDigest, manifestDigest: manifest.manifestDigest,
      entryPoint: manifest.entryPoint, entryArgs: manifest.entryArgs,
      ...(target === 'csharp' ? {} : { entryInterpreter: manifest.entryInterpreter }) };
  }
  assert.deepEqual(Object.keys(kernels).sort(), kernelTargets);
  for (const required of ['api/services/sda-api/dist/src/server.js', 'api/services/sda-api/dist/src/supervisor.js',
    'api/interfaces/sda-api/sda-api-v1.authority.json', 'api/kernel/schemas/execution-graph-captured.v1.schema.json',
    'api/kernel/contracts/cli/cli-invocation-contract.v1.json',
    'api/conformance/corpus/runtime-facts/execution-fact-kinds.v1.json',
    'api/kernel/semantic-authority/execution/execution-fact-envelope.semantic-authority.json'])
    assert(files[required], `SDA API file missing: ${required}`);
  assert(Object.keys(files).every(name => roots.some(digest => name.startsWith(`kernel/${digest}/`)) || name.startsWith('api/')),
    'Only installed kernels and API files belong in the SDA publish');
  // Preserve the existing default endpoint's receipt fields for readers.
  return { sources, kernel: kernels.csharp, kernels, files };
}

export function verifySdaPublish(directory, manifest, sources) {
  assert.deepEqual(manifest, sdaPublishManifest(directory, sources), 'SDA publish differs from its pinned build manifest');
}

export function updateKernelDelivery(previous, kernels) {
  assert.deepEqual(Object.keys(kernels).sort(), kernelTargets, 'HOST_TARGET_NOT_CONFIGURED');
  const next = structuredClone(previous), base = next.deliveries?.['database-memory'];
  assert.equal(next.configurationType, 'sfx-project.v1');
  assert(base && ['process', 'resident'].includes(base.type), 'Installed database-memory delivery required');
  for (const target of kernelTargets) {
    const kernel = kernels[target], installed = '/opt/sfx/kernel/' + kernel.artifactDigest.slice(7);
    // Process delivery puts input in argv; Linux can refuse it before kernel startup.
    // All three accepted kernels offer the declared stdin envelope protocol.
    const id = target === 'csharp' ? 'database-memory' : 'database-memory-' + target;
    const delivery = next.deliveries[id] ?? {};
    delivery.type = 'resident';
    delivery.target = target;
    delivery.command = target === 'node' ? '/usr/local/bin/node' : target === 'python' ? '/usr/bin/python3' : installed + '/' + kernel.entryPoint;
    delivery.cwd = installed;
    delivery.args = kernel.entryArgs.map(arg => arg.replaceAll('{installRoot}', installed));
    if (target === 'python') delivery.args = delivery.args.map(arg => arg === 'kernel-host.json' ? '/opt/sfx/host/python-kernel-host.json' : arg);
    if (delivery.type === 'resident') delivery.args = delivery.args.map(arg => arg === '--stdin-envelope' ? '--resident-envelopes' : arg);
    next.deliveries[target === 'csharp' ? 'database-memory' : 'database-memory-' + target] = delivery;
  }
  return next;
}
