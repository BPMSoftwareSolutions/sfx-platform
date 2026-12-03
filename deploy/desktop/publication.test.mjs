import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { desktopInputs, nextDesktopVersion, qualifiedPackages, mergeDesktopPublication, reusePublication } from './publication.mjs';
import { releaseVersion } from '../../desktop/scripts/release-version.mjs';
const sha = b => createHash('sha256').update(b).digest('hex'), commit = 'a'.repeat(40), version = '0.2.999';
function windowsProof(filename, digest) {
  const publisher = 'Fixture publisher';
  const proof = name => ({ filename: name, sha256: digest, status: 'Valid', publisher,
    signerThumbprint: '1'.repeat(40), timestampThumbprint: '2'.repeat(40) });
  return { state: 'authenticode', publisher, files: { installer: proof(filename),
    application: proof('SideFX.exe'), uninstaller: proof('Uninstall SideFX.exe') } };
}

test('desktop input changes require packaging; unrelated host changes do not', () => {
  for (const f of ['desktop/src/main.mjs', 'live-circuit/circuit/explorer.js', 'clients/api/auth.mjs', '.github/workflows/desktop.yml', '.github/workflows/desktop-release.yml', 'deploy/desktop/publication.mjs']) assert(desktopInputs(f), f);
  for (const f of ['deploy/staging/sda-sources.json', 'live-circuit/dispatch-pair/observe-server.mjs', 'README.md', '.github/workflows/staging-checks.yml']) assert(!desktopInputs(f), f);
  assert.equal(releaseVersion({ version: '0.2.3' }, version), version);
  assert.throws(() => releaseVersion({ version: '0.2.3' }, '../bad'));
});

test('publication requires exact binaries, matching native evidence, every platform and signed Windows/Mac packages', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'sfx-publication-test-'));
  try {
    for (const [platform, arch, extensions] of [['win32', 'x64', ['exe']], ['linux', 'x64', ['deb', 'AppImage']], ['darwin', 'arm64', ['dmg']], ['darwin', 'x64', ['dmg']]]) {
      const folder = path.join(root, platform + '-' + arch), dist = path.join(folder, 'dist');
      await fs.mkdir(dist, { recursive: true }); await fs.mkdir(path.join(folder, '.test-output'));
      const records = [];
      for (const extension of extensions) {
        const filename = `fixture-${platform}-${arch}.${extension}`, bytes = Buffer.from(filename);
        const signing = platform === 'win32' ? windowsProof(filename, sha(bytes)) : platform === 'darwin'
          ? { state: 'developer-id', notarization: 'accepted-and-stapled', gatekeeper: 'accepted' } : { state: 'unsigned' };
        const evidence = JSON.stringify({ result: 'PASS', version, sourceCommit: commit, signing });
        await fs.writeFile(path.join(folder, '.test-output', 'proof.json'), evidence);
        await fs.writeFile(path.join(dist, filename), bytes);
        records.push({ schema: 'sidefx.desktop-artifact.v1', version, sourceCommit: commit, platform, arch, filename, bytes: bytes.length, sha256: sha(bytes),
          qualification: { result: 'PASS', evidenceFile: 'proof.json', evidenceSha256: sha(evidence) },
          signing });
      }
      await fs.writeFile(path.join(dist, `artifact-${platform}-${arch}.json`), JSON.stringify(records));
    }
    assert.equal((await qualifiedPackages(root, commit, version)).length, 5);
    await assert.rejects(qualifiedPackages(root, 'b'.repeat(40), version), /SOURCE_MISMATCH/);
    await assert.rejects(qualifiedPackages(root, commit, '0.2.998'), /VERSION_MISMATCH/);
    const file = path.join(root, 'darwin-arm64/dist/artifact-darwin-arm64.json'), saved = await fs.readFile(file, 'utf8'), records = JSON.parse(saved);
    records[0].signing.state = 'ad-hoc'; await fs.writeFile(file, JSON.stringify(records));
    await assert.rejects(qualifiedPackages(root, commit, version), /REQUIRES_SIGNING/);
    await fs.writeFile(file, saved);
    const windowsFile = path.join(root, 'win32-x64/dist/artifact-win32-x64.json');
    const windowsSaved = await fs.readFile(windowsFile, 'utf8');
    for (const [mutate, error] of [
      [r => { r.signing = { state: 'unsigned' }; }, /REQUIRES_SIGNING/],
      [r => { r.signing.files.application.status = 'NotSigned'; }, /SIGNATURE_INVALID/],
      [r => { delete r.signing.files.uninstaller.timestampThumbprint; }, /TIMESTAMP_REQUIRED/],
      [r => { r.signing.files.application.publisher = 'Wrong publisher'; }, /PUBLISHER_MISMATCH/],
      [r => { r.signing.files.installer.sha256 = '0'.repeat(64); }, /INSTALLER_DIGEST_MISMATCH/],
      [r => { r.signing.files.application.sha256 = '0'.repeat(64); }, /EVIDENCE_MISMATCH/],
    ]) {
      const changed = JSON.parse(windowsSaved); mutate(changed[0]);
      await fs.writeFile(windowsFile, JSON.stringify(changed));
      await assert.rejects(qualifiedPackages(root, commit, version), error);
    }
    await fs.writeFile(windowsFile, windowsSaved);
    await fs.appendFile(path.join(root, 'win32-x64/dist/fixture-win32-x64.exe'), 'corrupt');
    await assert.rejects(qualifiedPackages(root, commit, version));
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test('catalogue advances all defaults atomically, preserves history and refuses downgrade or wrong source', async () => {
  const previous = JSON.parse(await fs.readFile(new URL('../../live-circuit/circuit/desktop-releases.json', import.meta.url)));
  const release = structuredClone(previous.releases.find(r => r.version === '0.2.2'));
  release.version = version; release.releaseId = `desktop-${version}-preview`; release.sourceCommit = commit;
  for (const a of release.artifacts) {
    a.artifactId = a.artifactId.replace('0.2.2', version);
    a.fileName = a.fileName.replace('0.2.2', version);
    a.immutableDownloadUrl = `/download/files/${a.sha256}/${a.fileName}`;
    a.sourceUrl = a.sourceUrl.replaceAll('0.2.2', version); a.publicationVerification.url = a.sourceUrl;
  }
  const publication = { schema: 'sidefx.desktop-publication.v2', sourceCommit: commit, release };
  const result = mergeDesktopPublication(previous, publication, commit);
  assert.equal(result.releases.length, previous.releases.length + 1);
  for (const id of Object.values(result.defaultPlatformReleases.preview)) assert.equal(id, release.releaseId);
  assert.deepEqual(mergeDesktopPublication(result, { ...publication, release: null }, commit), result);
  assert.throws(() => mergeDesktopPublication(result, publication, commit), /MUST_ADVANCE/);
  assert.throws(() => mergeDesktopPublication(previous, publication, 'b'.repeat(40)), /SOURCE_MISMATCH/);
  assert.equal(previous.defaultPlatformReleases.preview.windows, 'desktop-0.2.2-preview');
  const nextCommit = 'b'.repeat(40), recovery = reusePublication(publication, nextCommit, ['deploy/staging/accept.mjs']);
  const recovered = mergeDesktopPublication(previous, recovery, nextCommit);
  assert.deepEqual(recovered.releases.at(-1), release, 'Reuse preserves the exact qualified package identities and bytes');
  assert.equal(recovered.automaticPublication.sourceCommit, commit, 'Desktop provenance remains its qualified source');
  assert.equal(reusePublication(recovery, 'c'.repeat(40), ['deploy/staging/accept.mjs']).reuse.sourceCommit, commit);
  assert.throws(() => reusePublication(publication, nextCommit, ['live-circuit/circuit/explorer.js']), /DESKTOP_INPUTS_CHANGED/);
  assert.throws(() => mergeDesktopPublication(previous, { ...recovery, reuse: undefined }, nextCommit), /QUALIFIED_PUBLICATION_REQUIRED/);
});

test('a new desktop workflow counter still advances beyond already published versions', () => {
  const catalog = { releases: [{ version: '0.2.123' }, { version: '0.1.999' }] };
  assert.equal(nextDesktopVersion('0.2.3', 1, catalog), '0.2.124');
  assert.equal(nextDesktopVersion('0.2.3', 200, catalog), '0.2.203');
  assert.equal(nextDesktopVersion('0.2.3', 19, { releases: [{ version: '0.2.121' }] }, ['0.2.122']), '0.2.123',
    'A rolled-back catalogue cannot recycle a version with a qualified publication receipt');
  assert.throws(() => nextDesktopVersion('0.2.3', NaN, catalog), /RUN_NUMBER_REQUIRED/);
  assert.throws(() => nextDesktopVersion('0.2.3', 65535, catalog), /VERSION_INVALID/);
});
