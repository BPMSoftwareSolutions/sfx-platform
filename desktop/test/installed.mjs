// Disposable native CI runners only. Qualify the bytes produced by the installer.
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { desktopRoot } from '../src/paths.mjs';
import { releaseVersion } from '../scripts/release-version.mjs';
import { windowsSigningConfig, verifyWindowsSignature, assertWindowsSigningEvidence } from '../scripts/windows-signing.mjs';

assert.equal(process.env.GITHUB_ACTIONS, 'true', 'DISPOSABLE_CI_RUNNER_REQUIRED');
assert(['win32', 'linux'].includes(process.platform));
assert.equal(process.arch, 'x64');
const windows = process.platform === 'win32';
const output = path.join(desktopRoot, '.test-output');
const dist = path.join(desktopRoot, 'dist');
const pkg = JSON.parse(await readFile(path.join(desktopRoot, 'package.json')));
pkg.version = releaseVersion(pkg);
const run = (file, args, options = {}) => execFileSync(file, args, {
  cwd: desktopRoot, encoding: 'utf8', windowsHide: true, timeout: 240000, ...options
})?.trim() || '';
const sourceCommit = run('git', ['rev-parse', 'HEAD']);
assert.equal(sourceCommit, process.env.GITHUB_SHA);
assert.equal(run('git', ['status', '--porcelain', '--untracked-files=no']), '', 'COMMIT_BUILD_INPUTS_FIRST');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const files = windows ? [`SideFX-${pkg.version}-win-x64.exe`] :
  [`SideFX-${pkg.version}-linux-amd64.deb`, `SideFX-${pkg.version}-linux-x86_64.AppImage`];
const executable = windows ? path.join(process.env.LOCALAPPDATA, 'Programs', 'SideFX', 'SideFX.exe') : '/opt/SideFX/sidefx-desktop';
await assert.rejects(access(executable), { code: 'ENOENT' }, 'EXISTING_APPLICATION_REFUSED');
await mkdir(output, { recursive: true });
const report = { schema: 'sidefx.installed-qualification.v1', result: 'FAIL', version: pkg.version,
  sourceCommit, platform: process.platform, arch: process.arch, osVersion: os.version(), osRelease: os.release(),
  build: { repository: process.env.GITHUB_REPOSITORY, runId: process.env.GITHUB_RUN_ID, attempt: process.env.GITHUB_RUN_ATTEMPT,
    runnerImage: process.env.ImageOS, runnerImageVersion: process.env.ImageVersion }, checks: {},
  limitations: ['Identity service fixtures; real API sign-in is qualified separately.',
    'Human-observed live execution and manual screen-reader acceptance are not qualified.',
    'Fresh install on this runner OS only; upgrade, uninstall and broader OS coverage are not qualified.'] };
try {
  const signingConfig = windows ? windowsSigningConfig() : null;
  const publisher = signingConfig?.win.azureSignOptions?.publisherName;
  if (publisher) {
    report.signing = { state: 'authenticode', publisher, files: {
      installer: verifyWindowsSignature(path.join(dist, files[0]), publisher),
    } };
  }
  if (windows) run(path.join(dist, files[0]), ['/S']);
  else run('sudo', ['dpkg', '-i', path.join(dist, files[0])], { stdio: 'inherit' });
  await access(executable);
  if (publisher) {
    report.signing.files.application = verifyWindowsSignature(executable, publisher);
    report.signing.files.uninstaller = verifyWindowsSignature(path.join(path.dirname(executable), 'Uninstall SideFX.exe'), publisher);
    assertWindowsSigningEvidence(report.signing, { filename: files[0], sha256: sha256(await readFile(path.join(dist, files[0]))) });
  }
  const qualify = async (entry, key) => {
    const env = { ...process.env, SFX_DESKTOP_EXECUTABLE: entry };
    // The immutable AppImage uses the installed, root-owned Chromium sandbox helper.
    if (!windows) env.CHROME_DEVEL_SANDBOX = '/opt/SideFX/chrome-sandbox';
    for (const test of ['desktop.mjs', 'projects-desktop.mjs', 'auth-desktop.mjs', 'estate-desktop.mjs', 'estate-readers-desktop.mjs'])
      run(process.execPath, ['test/' + test], { env, stdio: 'inherit' });
    const checks = {};
    for (const file of ['desktop-verification.json', 'projects-desktop-verification.json', 'sign-in/verification.json', 'estate/result.json', 'estate-readers/result.json']) {
      checks[file] = JSON.parse(await readFile(path.join(output, file)));
      assert.equal(checks[file].result, 'PASS');
      assert.equal(checks[file].packaged, true);
      if (file === 'desktop-verification.json') assert.equal(checks[file].version, pkg.version, 'INSTALLED_VERSION_MISMATCH');
    }
    report.checks[key] = checks;
  };
  await qualify(executable, windows ? 'nsisInstalled' : 'debInstalled');
  if (!windows) {
    const appImage = path.join(dist, files[1]);
    run('chmod', ['+x', appImage]);
    await qualify(appImage, 'appImageFuse');
  }
  report.result = 'PASS';
} catch (error) {
  report.failure = error.message;
  throw error;
} finally {
  await writeFile(path.join(output, 'installed-qualification.json'), JSON.stringify(report, null, 2) + '\n');
}
const evidence = await readFile(path.join(output, 'installed-qualification.json'));
const records = [];
for (const filename of files) {
  const bytes = await readFile(path.join(dist, filename));
  records.push({ schema: 'sidefx.desktop-artifact.v1', version: pkg.version, platform: process.platform,
    arch: process.arch, filename, bytes: bytes.length, sha256: sha256(bytes), sourceCommit,
    build: report.build, runtime: { electron: pkg.devDependencies.electron },
    qualification: { result: 'PASS', osVersion: report.osVersion, osRelease: report.osRelease,
      evidenceFile: 'installed-qualification.json', evidenceSha256: sha256(evidence), limitations: report.limitations },
    signing: report.signing ?? { state: 'unsigned' }, publication: { state: 'unpublished', url: null }, available: false });
}
await writeFile(path.join(dist, 'artifact-' + process.platform + '-x64.json'), JSON.stringify(records, null, 2) + '\n');
console.log('PASS: native installer and packaged sign-in/provider/circuit/Projects qualification.');
