import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { browserPackage, inputs, validateManifest, verifyBundle } from './prepare.mjs';

const lock = JSON.parse(fs.readFileSync(new URL('../test-tools/package-lock.json', import.meta.url)));
test('browser client and server inherit one exact dependency lock without the native PTY', () => {
  const dependencies = browserPackage(lock);
  assert.deepEqual(Object.keys(dependencies.pkg.dependencies), ['playwright']);
  assert.deepEqual(Object.keys(dependencies.lock.packages), ['', 'node_modules/playwright', 'node_modules/playwright-core']);
  const mismatch = structuredClone(lock);
  mismatch.packages['node_modules/playwright-core'].version = '0.0.0';
  assert.throws(() => browserPackage(mismatch), /VERSION_MISMATCH/);
  const unpinned = structuredClone(lock);
  unpinned.packages[''].dependencies.playwright = '^' + dependencies.pkg.dependencies.playwright;
  assert.throws(() => browserPackage(unpinned), /EXACT_PLAYWRIGHT_VERSION_REQUIRED/);
});

test('restoration rejects changed browser inputs, missing or modified archive bytes before Docker runs', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-browser-custody-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const expected = inputs();
  const files = {};
  for (const name of ['image.tar.gz', 'client.tar.gz']) {
    fs.writeFileSync(path.join(directory, name), name);
    files[name] = createHash('sha256').update(name).digest('hex');
  }
  const manifest = { contractId: 'prepared-browser.v1', inputsDigest: expected.digest,
    playwright: expected.playwright, base: expected.base, platform: 'linux/amd64', imageId: 'sha256:' + 'a'.repeat(64), files };
  fs.writeFileSync(path.join(directory, 'manifest.json'), JSON.stringify(manifest));
  assert.deepEqual(await verifyBundle(directory, expected), manifest);
  assert.throws(() => validateManifest({ ...manifest, inputsDigest: 'b'.repeat(64) }, expected), /INPUTS_CHANGED/);
  assert.throws(() => validateManifest({ ...manifest, playwright: '0.0.0' }, expected), /VERSION_CHANGED/);
  assert.throws(() => validateManifest({ ...manifest, base: 'node:latest' }, expected), /BASE_CHANGED/);
  fs.writeFileSync(path.join(directory, 'client.tar.gz'), 'changed');
  await assert.rejects(verifyBundle(directory, expected), /BYTES_CHANGED: client.tar.gz/);
  fs.unlinkSync(path.join(directory, 'image.tar.gz'));
  await assert.rejects(verifyBundle(directory, expected), /ENOENT/);
});

test('release restores the qualified browser artifact and never installs browser dependencies', () => {
  const read = name => fs.readFileSync(new URL('../../../.github/workflows/' + name, import.meta.url), 'utf8');
  const parent = read('staging-checks.yml'), release = read('staging.yml'), post = read('post-release-qualification.yml');
  assert(parent.includes('node deploy/staging/browser-environment/prepare.mjs prepare'));
  assert(parent.includes('browser-artifact-id: ${{ steps.browser-bundle.outputs.artifact-id }}'));
  assert.equal((parent.match(/browser_artifact_id: \$\{\{ needs.candidate-browser.outputs.browser-artifact-id \}\}/g) || []).length, 1);
  assert(!post.includes('browser_artifact_id'), 'Post-release CLI qualification has no browser consumer');
  assert(release.includes('artifact-ids: ${{ inputs.browser_artifact_id }}'));
  assert(release.includes('node deploy/staging/browser-environment/prepare.mjs start'));
  assert(!/npm ci|playwright install|prepare.mjs prepare/.test(release), 'INSTALLATION_IN_RELEASE_CONSUMER');
  assert.match(release, /if: always\(\)\n        run: node deploy\/staging\/browser-environment\/prepare.mjs stop/);
});
