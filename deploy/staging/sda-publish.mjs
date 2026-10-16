// A qualified SDA installation and API build travel together. The upstream SDA
// CI owns kernel conformance; this manifest protects the deployment handoff.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export function validateSdaSources(sources) {
  assert.deepEqual(Object.keys(sources).sort(), ['declaredChangeMode', 'dotnetSdk', 'estate', 'kernelLanguage', 'rid', 'sda']);
  for (const key of ['sda', 'estate']) assert(/^[a-f0-9]{40}$/.test(sources[key]), `Pinned ${key} source required`);
  assert(/^\d+\.\d+\.\d+$/.test(sources.dotnetSdk), 'Exact .NET SDK required');
  assert.equal(sources.kernelLanguage, 'csharp'); assert.equal(sources.rid, 'linux-x64');
  assert(['preflight', 'install'].includes(sources.declaredChangeMode), 'Declared change mode required');
}

export function sdaFiles(directory, prefix = '') {
  const result = {};
  for (const name of fs.readdirSync(path.join(directory, prefix)).sort()) {
    const relative = prefix ? `${prefix}/${name}` : name, file = path.join(directory, relative), stat = fs.lstatSync(file);
    if (stat.isDirectory()) Object.assign(result, sdaFiles(directory, relative));
    else {
      assert(stat.isFile(), `Unsupported SDA publish entry: ${relative}`);
      result[relative] = { sha256: 'sha256:' + createHash('sha256').update(fs.readFileSync(file)).digest('hex'), mode: stat.mode & 0o777 };
    }
  }
  return result;
}

export function sdaPublishManifest(directory, sources) {
  validateSdaSources(sources);
  const roots = fs.readdirSync(path.join(directory, 'kernel'));
  assert.equal(roots.length, 1, 'Exactly one installed kernel required');
  const digest = roots[0]; assert(/^[a-f0-9]{64}$/.test(digest));
  const installed = path.join(directory, 'kernel', digest);
  const manifest = JSON.parse(fs.readFileSync(path.join(installed, 'kernel-install-manifest.json')));
  assert.equal(manifest.artifactDigest, 'sha256:' + digest);
  assert.equal(manifest.sdaRevision, sources.sda); assert.equal(manifest.sourceState, 'clean');
  assert.equal(manifest.rid, sources.rid); assert.equal(manifest.kernelLanguage, sources.kernelLanguage);
  assert(/^[a-zA-Z0-9._-]+$/.test(manifest.entryPoint), 'Installed entry must be a filename');
  assert(Array.isArray(manifest.entryArgs) && manifest.entryArgs.includes('--stdin-envelope'));
  assert(manifest.entryArgs.every(arg => typeof arg === 'string'));
  assert(/^sha256:[a-f0-9]{64}$/.test(manifest.manifestDigest));
  assert.equal(JSON.parse(fs.readFileSync(path.join(installed, 'kernel-host.json'))).declaredChangeMode, sources.declaredChangeMode);
  const files = sdaFiles(directory);
  assert(files[`kernel/${digest}/${manifest.entryPoint}`], 'Installed entry missing');
  for (const required of ['api/services/sda-api/dist/src/server.js', 'api/services/sda-api/dist/src/supervisor.js',
    'api/interfaces/sda-api/sda-api-v1.authority.json', 'api/kernel/schemas/execution-graph-captured.v1.schema.json',
    'api/conformance/corpus/runtime-facts/execution-fact-kinds.v1.json',
    'api/kernel/semantic-authority/execution/execution-fact-envelope.semantic-authority.json'])
    assert(files[required], `SDA API file missing: ${required}`);
  assert(Object.keys(files).every(name => name.startsWith(`kernel/${digest}/`) || name.startsWith('api/')), 'Only kernel and API files belong in the SDA publish');
  return { sources, kernel: { artifactDigest: manifest.artifactDigest, manifestDigest: manifest.manifestDigest,
    entryPoint: manifest.entryPoint, entryArgs: manifest.entryArgs }, files };
}

export function verifySdaPublish(directory, manifest, sources) {
  assert.deepEqual(manifest, sdaPublishManifest(directory, sources), 'SDA publish differs from its pinned build manifest');
}

// Keep the existing host delivery settings; change only the selected installed
// entry. Resident/process selection belongs to the existing delivery contract.
export function updateKernelDelivery(previous, kernel) {
  const next = structuredClone(previous), delivery = next.deliveries?.['database-memory'];
  assert.equal(next.configurationType, 'sfx-project.v1');
  assert(delivery && ['process', 'resident'].includes(delivery.type), 'Installed database-memory delivery required');
  const installed = '/opt/sfx/kernel/' + kernel.artifactDigest.slice(7);
  delivery.command = installed + '/' + kernel.entryPoint;
  delivery.cwd = installed;
  delivery.args = kernel.entryArgs.map(arg => arg.replaceAll('{installRoot}', installed));
  if (delivery.type === 'resident') delivery.args = delivery.args.map(arg => arg === '--stdin-envelope' ? '--resident-envelopes' : arg);
  return next;
}
