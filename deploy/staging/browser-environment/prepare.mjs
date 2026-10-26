// A qualified browser environment travels with the candidate as an artifact.
// prepare may build; start only verifies, restores and starts those exact bytes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createGzip } from 'node:zlib';
import { pipeline } from 'node:stream/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const source = fileURLToPath(new URL('./', import.meta.url));
const root = path.resolve(source, '../../..');
const bundle = path.join(root, 'artifacts/browser-environment');
const runtime = path.join(root, 'artifacts/browser-runtime');
const stateFile = path.join(runtime, 'state.json');
const manifestFile = path.join(bundle, 'manifest.json');
const files = ['image.tar.gz', 'client.tar.gz'];
const write = (file, data) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n'); };

export function browserPackage(lock) {
  const version = lock.packages[''].dependencies.playwright;
  assert.match(version, /^\d+\.\d+\.\d+$/, 'EXACT_PLAYWRIGHT_VERSION_REQUIRED');
  const pkg = { name: 'sfx-prepared-browser', version: '1.0.0', private: true, dependencies: { playwright: version } };
  const packages = { '': pkg };
  for (const name of ['playwright', 'playwright-core']) {
    const entry = lock.packages['node_modules/' + name];
    assert.equal(entry?.version, version, 'PLAYWRIGHT_CLIENT_SERVER_VERSION_MISMATCH');
    assert(entry.integrity && entry.resolved.startsWith('https://registry.npmjs.org/'), 'LOCKED_BROWSER_PACKAGE_REQUIRED');
    packages['node_modules/' + name] = entry;
  }
  assert.deepEqual(packages['node_modules/playwright'].dependencies, { 'playwright-core': version }, 'REVIEW_CHANGED_PLAYWRIGHT_DEPENDENCIES');
  assert(!packages['node_modules/playwright-core'].dependencies, 'REVIEW_CHANGED_PLAYWRIGHT_CORE_DEPENDENCIES');
  return { pkg, lock: { name: pkg.name, version: pkg.version, lockfileVersion: 3, requires: true, packages } };
}
export function inputs() {
  const names = ['Dockerfile', 'server.mjs', 'client.mjs', 'prepare.mjs'];
  const hash = createHash('sha256');
  for (const name of names) hash.update(name).update('\0').update(fs.readFileSync(path.join(source, name)));
  const base = JSON.parse(fs.readFileSync(path.join(root, 'deploy/staging/base-image.json'))).source;
  assert.match(base, /^docker\.io\/library\/node:[^\s@]+@sha256:[a-f0-9]{64}$/);
  const lock = JSON.parse(fs.readFileSync(path.join(root, 'deploy/staging/test-tools/package-lock.json')));
  const dependencies = browserPackage(lock);
  hash.update(base).update(JSON.stringify(dependencies));
  return { digest: hash.digest('hex'), base, dependencies, playwright: dependencies.pkg.dependencies.playwright };
}
async function sha256(file) {
  const hash = createHash('sha256'); for await (const bytes of fs.createReadStream(file)) hash.update(bytes); return hash.digest('hex');
}
function command(executable, args, { inherit = false } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, { cwd: root, windowsHide: true, stdio: inherit ? 'inherit' : ['ignore', 'pipe', 'pipe'] });
    let output = ''; child.stdout?.on('data', bytes => output += bytes);
    child.stderr?.on('data', () => {});
    child.on('error', () => reject(new Error('BROWSER_ENVIRONMENT_COMMAND_START_FAILED: ' + executable)));
    child.on('close', code => code === 0 ? resolve(output.trim()) : reject(new Error('BROWSER_ENVIRONMENT_COMMAND_FAILED: ' + executable + ' ' + args[0])));
  });
}
export function validateManifest(manifest, expected = inputs()) {
  assert.equal(manifest.contractId, 'prepared-browser.v1');
  assert.equal(manifest.inputsDigest, expected.digest, 'BROWSER_ENVIRONMENT_INPUTS_CHANGED');
  assert.equal(manifest.playwright, expected.playwright, 'BROWSER_ENVIRONMENT_VERSION_CHANGED');
  assert.equal(manifest.base, expected.base, 'BROWSER_ENVIRONMENT_BASE_CHANGED');
  assert.equal(manifest.platform, 'linux/amd64');
  assert.match(manifest.imageId, /^sha256:[a-f0-9]{64}$/);
  assert.deepEqual(Object.keys(manifest.files).sort(), [...files].sort());
  for (const digest of Object.values(manifest.files)) assert.match(digest, /^[a-f0-9]{64}$/);
  return manifest;
}
export async function verifyBundle(directory = bundle, expected = inputs()) {
  const manifest = validateManifest(JSON.parse(fs.readFileSync(path.join(directory, 'manifest.json'))), expected);
  for (const name of files) assert.equal(await sha256(path.join(directory, name)), manifest.files[name], 'BROWSER_ENVIRONMENT_BYTES_CHANGED: ' + name);
  return manifest;
}
async function prepare() {
  const started = Date.now(), selection = inputs();
  if (fs.existsSync(manifestFile)) { await verifyBundle(); console.log('Reusing prepared browser environment ' + selection.digest); return; }
  const context = path.join(root, 'artifacts/browser-build');
  fs.mkdirSync(context, { recursive: true }); fs.mkdirSync(bundle, { recursive: true });
  write(path.join(context, 'package.json'), selection.dependencies.pkg);
  write(path.join(context, 'package-lock.json'), selection.dependencies.lock);
  for (const file of ['Dockerfile', 'client.mjs', 'server.mjs']) fs.copyFileSync(path.join(source, file), path.join(context, file));
  const image = 'sfx-acceptance-browser:' + selection.digest;
  await command('docker', ['build', '--platform=linux/amd64', '--build-arg', 'BROWSER_BASE=' + selection.base, '-t', image, context], { inherit: true });
  const imageId = await command('docker', ['image', 'inspect', image, '--format', '{{.Id}}']);
  await command('docker', ['image', 'save', '-o', path.join(bundle, 'image.tar'), image]);
  await pipeline(fs.createReadStream(path.join(bundle, 'image.tar')), createGzip({ level: 1 }), fs.createWriteStream(path.join(bundle, 'image.tar.gz')));
  fs.unlinkSync(path.join(bundle, 'image.tar'));
  const container = await command('docker', ['create', imageId]);
  const client = fs.mkdtempSync(path.join(context, 'client-'));
  try { await command('docker', ['cp', container + ':/opt/browser/.', client]); }
  finally { await command('docker', ['rm', container]); }
  await command('tar', ['-czf', path.join(bundle, 'client.tar.gz'), '-C', client, '.']);
  write(manifestFile, { contractId: 'prepared-browser.v1', inputsDigest: selection.digest, playwright: selection.playwright,
    base: selection.base, platform: 'linux/amd64', imageId, preparedAt: new Date().toISOString(), preparationMilliseconds: Date.now() - started,
    files: Object.fromEntries(await Promise.all(files.map(async name => [name, await sha256(path.join(bundle, name))]))) });
  await verifyBundle();
  console.log('Prepared browser environment in ' + ((Date.now() - started) / 1000).toFixed(1) + 's');
}
function ready(container) {
  return new Promise((resolve, reject) => {
    const logs = spawn('docker', ['logs', '--follow', container], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let pending = '', settled = false;
    const finish = (error, value) => { if (settled) return; settled = true; clearTimeout(timer); logs.kill(); error ? reject(error) : resolve(value); };
    const timer = setTimeout(() => finish(new Error('PREPARED_BROWSER_READINESS_TIMEOUT')), 30000);
    logs.stdout.on('data', bytes => {
      pending += bytes;
      const lines = pending.split('\n'); pending = lines.pop();
      for (const line of lines) { try { const value = JSON.parse(line); if (value.ready === true) finish(null, value); } catch {} }
    });
    logs.stderr.on('data', () => {});
    logs.on('error', () => finish(new Error('PREPARED_BROWSER_LOG_STREAM_FAILED')));
    logs.on('close', () => finish(new Error('PREPARED_BROWSER_EXITED_BEFORE_READY')));
  });
}
async function start() {
  const started = Date.now(), manifest = await verifyBundle();
  assert(!fs.existsSync(stateFile), 'PREVIOUS_BROWSER_RUNTIME_MUST_BE_STOPPED');
  fs.mkdirSync(runtime, { recursive: true });
  let existing;
  try { existing = await command('docker', ['image', 'inspect', manifest.imageId, '--format', '{{.Id}}']); } catch {}
  if (existing !== manifest.imageId) await command('docker', ['image', 'load', '-i', path.join(bundle, 'image.tar.gz')]);
  assert.equal(await command('docker', ['image', 'inspect', manifest.imageId, '--format', '{{.Id}}']), manifest.imageId);
  const client = fs.mkdtempSync(path.join(runtime, 'client-'));
  await command('tar', ['-xzf', path.join(bundle, 'client.tar.gz'), '-C', client]);
  const container = await command('docker', ['run', '-d', '--init', '--shm-size=1g', '--label', 'sfx.acceptance-browser=' + manifest.inputsDigest,
    '-p', '127.0.0.1::3000', manifest.imageId]);
  write(stateFile, { container, inputsDigest: manifest.inputsDigest });
  try {
    const observation = await ready(container);
    assert.equal(observation.playwright, manifest.playwright); assert.equal(observation.onlyShell, true);
    const mapped = await command('docker', ['port', container, '3000/tcp']);
    assert.match(mapped, /^127\.0\.0\.1:\d+$/);
    const endpoint = new URL(observation.wsEndpoint); assert.equal(endpoint.protocol, 'ws:'); endpoint.host = mapped;
    const variables = { SFX_BROWSER_WS_ENDPOINT: endpoint.href, SFX_BROWSER_TEST_MODULE: path.join(client, 'client.mjs') };
    if (process.env.GITHUB_ENV) {
      console.log('::add-mask::' + endpoint.href);
      fs.appendFileSync(process.env.GITHUB_ENV, Object.entries(variables).map(([key, value]) => key + '=' + value).join('\n') + '\n');
    } else write(path.join(runtime, 'environment.json'), variables);
    write(path.join(root, 'artifacts/staging/browser-environment.json'), { ...manifest, startedAt: new Date().toISOString(),
      restoreMilliseconds: Date.now() - started, onlyShell: observation.onlyShell });
    console.log('Prepared headless browser ready in ' + ((Date.now() - started) / 1000).toFixed(1) + 's');
  } catch (error) { await stop(); throw error; }
}
async function stop() {
  if (!fs.existsSync(stateFile)) return;
  const state = JSON.parse(fs.readFileSync(stateFile));
  assert.match(state.container, /^[a-f0-9]{64}$/);
  const label = await command('docker', ['inspect', state.container, '--format', '{{index .Config.Labels "sfx.acceptance-browser"}}']);
  assert.equal(label, state.inputsDigest, 'BROWSER_CONTAINER_OWNERSHIP_CHANGED');
  await command('docker', ['rm', '-f', state.container]); fs.unlinkSync(stateFile);
  fs.rmSync(path.join(runtime, 'environment.json'), { force: true });
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const mode = process.argv[2];
  if (mode === 'key') console.log('key=prepared-browser-linux-amd64-' + inputs().digest);
  else if (mode === 'prepare') await prepare();
  else if (mode === 'start') await start();
  else if (mode === 'stop') await stop();
  else throw new Error('Expected key, prepare, start or stop');
}
