import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { validateCatalog, downloadPath } from '../../live-circuit/circuit/download-catalog.mjs';
import { verifySource, mimeType } from '../../live-circuit/circuit/download-delivery.mjs';
import { desktopCatalogUrl } from '../../live-circuit/circuit/published-desktop-catalog.mjs';
import { assertWindowsSigningEvidence } from '../../desktop/scripts/windows-signing.mjs';

export const desktopInputs = file => /^(desktop\/|live-circuit\/circuit\/|tools\/sfx-api\/|docs\/(desktop-ide-api-catalog|semantic-agent-ide-api-inventory)\.json$|deploy\/desktop\/|\.github\/workflows\/desktop(?:-release)?\.yml$)/.test(file);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const read = async file => JSON.parse(await fs.readFile(file, 'utf8'));
const changesSince = (source, commit) => {
  execFileSync('git', ['merge-base', '--is-ancestor', source, commit]);
  return execFileSync('git', ['diff', '--name-only', source, commit], { encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean);
};
export function reusePublication(receipt, commit, changedFiles) {
  assert.equal(receipt.schema, 'sidefx.desktop-publication.v2');
  assert(receipt.release && (receipt.release.sourceCommit === receipt.sourceCommit ||
    receipt.reuse?.sourceCommit === receipt.release.sourceCommit && Array.isArray(receipt.reuse.changedFiles) && !receipt.reuse.changedFiles.some(desktopInputs)), 'QUALIFIED_PUBLICATION_REQUIRED');
  assert(!changedFiles.some(desktopInputs), 'DESKTOP_INPUTS_CHANGED');
  return { ...structuredClone(receipt), sourceCommit: commit, reuse: { sourceCommit: receipt.release.sourceCommit, changedFiles } };
}
const compare = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
export function nextDesktopVersion(base, runNumber, catalog, issued = []) {
  const parts = base.split('.').map(Number);
  assert(Number.isSafeInteger(runNumber) && runNumber > 0, 'PUBLICATION_RUN_NUMBER_REQUIRED');
  const published = [...catalog.releases.map(r => r.version), ...issued].map(version => version.split('.').map(Number))
    .filter(v => v[0] === parts[0] && v[1] === parts[1]).map(v => v[2] + 1);
  parts[2] = Math.max(parts[2] + runNumber, ...published);
  assert(parts.length === 3 && parts.every(n => Number.isSafeInteger(n) && n >= 0 && n <= 65535), 'DESKTOP_VERSION_INVALID');
  return parts.join('.');
}
const tuples = ['darwin/arm64/dmg', 'darwin/x64/dmg', 'linux/x64/appimage', 'linux/x64/deb', 'win32/x64/nsis-exe'];
const format = name => name.endsWith('.AppImage') ? 'appimage' : name.endsWith('.exe') ? 'nsis-exe' : name.split('.').at(-1);
const walk = async dir => (await Promise.all((await fs.readdir(dir, { withFileTypes: true })).map(async entry => {
  assert(!entry.isSymbolicLink(), 'PUBLICATION_SYMLINK_REFUSED');
  const file = path.join(dir, entry.name); return entry.isDirectory() ? walk(file) : [file];
}))).flat();

export async function qualifiedPackages(directory, commit, version) {
  const files = await walk(directory), packages = [];
  for (const file of files.filter(f => /^artifact-(win32|linux|darwin)-(x64|arm64)\.json$/.test(path.basename(f)))) {
    const value = await read(file);
    for (const record of Array.isArray(value) ? value : [value]) {
      assert.equal(record.schema, 'sidefx.desktop-artifact.v1');
      assert.equal(record.sourceCommit, commit, 'PACKAGE_SOURCE_MISMATCH');
      assert.equal(record.version, version, 'PACKAGE_VERSION_MISMATCH');
      assert.equal(record.qualification?.result, 'PASS', 'NATIVE_QUALIFICATION_REQUIRED');
      assert.equal(path.basename(record.filename), record.filename);
      const binary = path.join(path.dirname(file), record.filename), bytes = await fs.readFile(binary);
      assert.equal(bytes.length, record.bytes); assert.equal(digest(bytes), record.sha256, 'PACKAGE_DIGEST_MISMATCH');
      // Each downloaded artifact has its own directory; identical evidence names
      // on Windows and Linux cannot resolve to another platform's receipt.
      const folder = path.dirname(path.dirname(file));
      const evidenceFile = path.join(folder, '.test-output', record.qualification.evidenceFile);
      assert.equal(path.basename(record.qualification.evidenceFile), record.qualification.evidenceFile);
      const evidenceBytes = await fs.readFile(evidenceFile), evidence = JSON.parse(evidenceBytes);
      assert.equal(digest(evidenceBytes), record.qualification.evidenceSha256, 'QUALIFICATION_DIGEST_MISMATCH');
      assert.equal(evidence.result, 'PASS');
      assert.equal(evidence.sourceCommit ?? evidence.build?.sourceCommit, commit);
      assert.equal(evidence.version ?? evidence.build?.version, version);
      if (record.platform === 'darwin') {
        assert.equal(record.signing.state, 'developer-id', 'AUTOMATIC_MAC_RELEASE_REQUIRES_SIGNING');
        assert.equal(record.signing.notarization, 'accepted-and-stapled');
        assert.equal(record.signing.gatekeeper, 'accepted');
      }
      if (record.platform === 'win32') {
        assertWindowsSigningEvidence(record.signing, record);
        assert.deepEqual(record.signing, evidence.signing, 'WINDOWS_SIGNING_EVIDENCE_MISMATCH');
      }
      packages.push({ record, binary, format: format(record.filename) });
    }
  }
  assert.deepEqual(packages.map(p => `${p.record.platform}/${p.record.arch}/${p.format}`).sort(), tuples, 'ALL_NATIVE_PACKAGES_REQUIRED');
  return packages;
}

export function mergeDesktopPublication(previous, publication, commit) {
  const catalog = structuredClone(validateCatalog(previous));
  assert.equal(publication.schema, 'sidefx.desktop-publication.v2');
  assert.equal(publication.sourceCommit, commit, 'PUBLICATION_SOURCE_MISMATCH');
  if (!publication.release) return catalog;
  const release = publication.release;
  if (release.sourceCommit !== commit) {
    assert.equal(publication.reuse?.sourceCommit, release.sourceCommit, 'QUALIFIED_PUBLICATION_REQUIRED');
    assert(Array.isArray(publication.reuse.changedFiles) && !publication.reuse.changedFiles.some(desktopInputs), 'DESKTOP_INPUTS_CHANGED');
  }
  for (const id of Object.values(catalog.defaultPlatformReleases?.preview ?? {})) {
    const current = catalog.releases.find(r => r.releaseId === id);
    assert(compare(release.version, current.version) > 0, 'DESKTOP_VERSION_MUST_ADVANCE');
  }
  assert(!catalog.releases.some(r => r.releaseId === release.releaseId || r.version === release.version), 'DESKTOP_VERSION_ALREADY_PUBLISHED');
  catalog.releases.push(release);
  catalog.defaultReleases = { ...catalog.defaultReleases, preview: release.releaseId };
  catalog.defaultPlatformReleases = { ...catalog.defaultPlatformReleases, preview: Object.fromEntries(['windows', 'linux', 'macos'].map(os => [os, release.releaseId])) };
  catalog.automaticPublication = { sourceCommit: release.sourceCommit, version: release.version, runUrl: publication.runUrl };
  return validateCatalog(catalog);
}

async function main() {
  const mode = process.argv[2], commit = process.env.GITHUB_SHA;
  assert(/^[a-f0-9]{40}$/.test(commit ?? ''), 'COMMITTED_PUBLICATION_REQUIRED');
  assert.equal(process.env.GITHUB_REF, 'refs/heads/main', 'MAIN_PUBLICATION_ONLY');
  const directory = 'artifacts/desktop-publication'; await fs.mkdir(directory, { recursive: true });
  if (mode === 'scope') {
    const response = await fetch(desktopCatalogUrl, { signal: AbortSignal.timeout(30000), redirect: 'error' });
    assert.equal(response.status, 200, 'PUBLISHED_DESKTOP_CATALOG_REQUIRED');
    const catalog = validateCatalog(await response.json()), prior = catalog.automaticPublication?.sourceCommit;
    const files = prior ? changesSince(prior, commit) : ['desktop/first-automatic-release'];
    let reuse = null;
    const issued = [];
    // A failed catalogue promotion does not invalidate qualified immutable
    // installers. Recover their exact receipt by artifact ID.
    const repository = process.env.GITHUB_REPOSITORY;
    const artifacts = JSON.parse(execFileSync('gh', ['api', `repos/${repository}/actions/artifacts?name=desktop-publication&per_page=20`], { encoding: 'utf8' })).artifacts;
    for (const artifact of artifacts) {
      const owner = artifact.workflow_run;
      if (artifact.expired || owner?.head_branch !== 'main' || owner.head_repository_id !== owner.repository_id) continue;
      const zip = path.join(directory, 'qualified-publication.zip');
      await fs.writeFile(zip, execFileSync('gh', ['api', `repos/${repository}/actions/artifacts/${artifact.id}/zip`]));
      const receipt = JSON.parse(execFileSync('unzip', ['-p', zip, 'publication.json'], { encoding: 'utf8' }));
      assert.equal(receipt.sourceCommit, owner.head_sha, 'PUBLICATION_ARTIFACT_SOURCE_MISMATCH');
      if (!receipt.release) continue;
      issued.push(receipt.release.version);
      if (reuse || catalog.releases.some(r => compare(r.version, receipt.release.version) >= 0)) continue;
      let changedFiles;
      try { changedFiles = changesSince(receipt.release.sourceCommit, commit); } catch { continue; }
      if (changedFiles.some(desktopInputs)) continue;
      reuse = reusePublication(receipt, commit, changedFiles);
    }
    const required = !reuse && files.some(desktopInputs);
    const pkg = await read('desktop/package.json');
    const version = nextDesktopVersion(pkg.version, Number(process.env.GITHUB_RUN_NUMBER), catalog, issued);
    await fs.writeFile(path.join(directory, 'scope.json'), JSON.stringify({ sourceCommit: commit, required, version: reuse?.release.version ?? version, changedInputs: files.filter(desktopInputs), reuse }, null, 2));
    await fs.appendFile(process.env.GITHUB_OUTPUT, `required=${required}\nversion=${reuse?.release.version ?? version}\n`);
    return;
  }
  assert.equal(mode, 'publish');
  const scope = await read(path.join(directory, 'scope.json')); assert.equal(scope.sourceCommit, commit);
  const runUrl = `https://github.com/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`;
  const publication = scope.reuse ?? { schema: 'sidefx.desktop-publication.v2', sourceCommit: commit, runUrl, release: null };
  if (scope.reuse) {
    assert(!changesSince(publication.release.sourceCommit, commit).some(desktopInputs), 'DESKTOP_INPUTS_CHANGED');
    mergeDesktopPublication({ schema: 'desktop-release-catalog.v1', releases: [], defaultReleases: {} }, publication, commit);
    for (const artifact of publication.release.artifacts) {
      const source = await fetch(artifact.sourceUrl, { method: 'HEAD', redirect: 'error', signal: AbortSignal.timeout(30000) });
      assert.equal(source.status, 200); assert.equal(source.headers.get('content-length'), String(artifact.bytes));
    }
  }
  if (scope.required) {
    const packages = await qualifiedPackages('artifacts/desktop-packages', commit, scope.version), now = new Date().toISOString();
    const releaseId = `desktop-${scope.version}-preview`;
    const release = { releaseId, version: scope.version, sourceCommit: commit, channel: 'preview', publicationState: 'published', publishedAt: now, qualificationDate: now,
      releaseNotes: ['Automatically built and natively qualified from main.', 'Connects to the declared SideFX API for sign-in and run observation.'], artifacts: [] };
    for (const { record: r, binary, format: packageFormat } of packages) {
      const os = { win32: 'windows', linux: 'linux', darwin: 'macos' }[r.platform];
      const blob = `${r.version}/${r.sha256}/${r.filename}`;
      const a = { artifactId: `desktop-${r.version}-${os}-${r.arch}-${packageFormat}`, os, architecture: r.arch, packageFormat,
        fileName: r.filename, bytes: r.bytes, sha256: r.sha256, sourceCommit: commit,
        sourceUrl: `https://sfxdesktop878efc24.blob.core.windows.net/desktop/${blob}`,
        availability: 'available', availabilityReason: 'Latest qualified development preview.',
        signatureStatus: os === 'linux' ? 'unsigned' : 'signed', notarizationStatus: os === 'macos' ? 'notarized' : 'not-applicable',
        qualifiedEnvironments: [`${r.qualification.osVersion}: native installation and packaged application checks passed.`],
        systemRequirements: [os === 'macos' ? `macOS ${r.runtime.minimumMacOS} or newer; ${r.arch} processor` : `${os === 'windows' ? 'Windows' : 'Linux'} x64; only the recorded CI operating system is qualified`, 'An enrolled SideFX account and access to your remote estate'],
        qualificationEvidence: { runUrl, sha256: r.qualification.evidenceSha256 },
        installationGuide: `/download/install?platform=${os}&arch=${r.arch}&format=${packageFormat}&release=${releaseId}` };
      a.immutableDownloadUrl = downloadPath(a);
      const exists = await fetch(a.sourceUrl, { method: 'HEAD', signal: AbortSignal.timeout(30000) });
      if (exists.status === 404) execFileSync('az', ['storage', 'blob', 'upload', '--auth-mode', 'login', '--account-name', 'sfxdesktop878efc24', '--container-name', 'desktop', '--name', blob, '--file', binary,
        '--overwrite', 'false', '--if-none-match', '*', '--content-type', mimeType(a), '--only-show-errors', '--output', 'none'], { stdio: 'inherit' });
      else assert.equal(exists.status, 200, 'PUBLIC_SOURCE_UNAVAILABLE');
      a.publicationVerification = await verifySource(a);
      release.artifacts.push(a);
    }
    publication.release = release;
    // Validate before exporting; catalogue promotion runs separately after every native package is qualified.
    mergeDesktopPublication({ schema: 'desktop-release-catalog.v1', releases: [], defaultReleases: {} }, publication, commit);
  }
  await fs.writeFile(path.join(directory, 'publication.json'), JSON.stringify(publication, null, 2) + '\n');
  console.log(scope.required ? `Published verified ${scope.version} packages; ready for independent catalogue promotion.` : scope.reuse ? `Reused qualified ${scope.version} publication; no native rebuild.` : 'Desktop inputs unchanged; retain the installed catalogue.');
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) await main();
