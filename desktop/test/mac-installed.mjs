import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { access, mkdir, mkdtemp, readFile, readdir, readlink, rm, writeFile, open } from 'node:fs/promises';
import { desktopRoot } from '../src/paths.mjs';
import { appleTicket } from '../scripts/apple-ticket.mjs';

assert.equal(process.platform, 'darwin', 'NATIVE_MAC_REQUIRED');
const arch = process.argv[2] || process.arch;
assert.equal(process.arch, arch);
assert(['arm64', 'x64'].includes(arch));
const dist = path.join(desktopRoot, 'dist'), output = path.join(desktopRoot, '.test-output');
await mkdir(output, { recursive: true });
await rm(path.join(dist, 'artifact-darwin-' + arch + '.json'), { force: true });
const run = (file, args, options = {}) => execFileSync(file, args, {
  cwd: desktopRoot, encoding: 'utf8', timeout: 240000, ...options
})?.trim() || '';
const build = JSON.parse(await readFile(path.join(dist, 'mac-build-' + arch + '.json')));
assert.equal(build.arch, arch);
assert.equal(build.sourceCommit, run('git', ['rev-parse', 'HEAD']));
assert.equal(path.basename(build.filename), build.filename);
const dmg = path.join(dist, build.filename), app = '/Applications/SideFX.app';
// This destructive test owns only the app it installs. Never replace a user's app.
await assert.rejects(access(app), { code: 'ENOENT' }, 'EXISTING_APPLICATION_REFUSED');
const mount = await mkdtemp(path.join(os.tmpdir(), 'sfx-dmg-'));
const profile = await mkdtemp(path.join(os.tmpdir(), 'sfx-mac-session-'));
let mounted = false, installed = false;
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const report = { schema: 'sidefx.mac-qualification.v1', result: 'FAIL', build, checks: {}, limitations: [
  'Hosted runner OS only; macOS 13 and other versions have not been qualified.',
  'Native dialog file operations use test-selected paths; human picker interaction remains unqualified.',
  'Identity service is a fixture; fresh live sign-in and user-observed nested run remain required.',
  'Replacement/reinstall uses this same version; migration from an older signed release remains unqualified.'
] };
const walk = async directory => {
  const result = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) result.push(...await walk(file));
    else result.push({ file, symlink: entry.isSymbolicLink() });
  }
  return result.sort((a, b) => a.file.localeCompare(b.file));
};
const bundleDigest = async () => {
  const hash = createHash('sha256');
  for (const { file, symlink } of await walk(app)) {
    hash.update(path.relative(app, file)); hash.update('\0');
    hash.update(symlink ? await readlink(file) : digest(await readFile(file))); hash.update('\0');
  }
  return hash.digest('hex');
};
const plist = (file, key) => run('/usr/libexec/PlistBuddy', ['-c', 'Print :' + key, file]);
try {
  run('hdiutil', ['verify', dmg]);
  run('hdiutil', ['attach', dmg, '-readonly', '-nobrowse', '-mountpoint', mount]);
  mounted = true;
  assert.equal(await readlink(path.join(mount, 'Applications')), '/Applications');
  run('ditto', [path.join(mount, 'SideFX.app'), app]); installed = true;
  run('hdiutil', ['detach', mount]); mounted = false;
  report.checks.dmgMountAndApplicationsInstall = true;
  const info = path.join(app, 'Contents/Info.plist');
  assert.equal(plist(info, 'CFBundleIdentifier'), 'com.bpmsoftware.sidefx.ide');
  assert.equal(plist(info, 'CFBundleShortVersionString'), build.version);
  assert.equal(plist(info, 'LSMinimumSystemVersion'), '13.0.0');
  await access(path.join(app, 'Contents/Resources', plist(info, 'CFBundleIconFile')));
  await access(path.join(app, 'Contents/Resources/app.asar'));
  const custody = JSON.parse(await readFile(path.join(app, 'Contents/Resources/platform/custody.json')));
  assert.equal(custody.databaseCredentials, false);
  await access(path.join(app, 'Contents/Resources/platform/live-circuit/circuit/explorer.html'));
  const binaries = [];
  for (const { file, symlink } of await walk(app)) {
    if (symlink) continue;
    const handle = await open(file, 'r'), header = Buffer.alloc(4);
    try { await handle.read(header, 0, 4, 0); } finally { await handle.close(); }
    if (!['cffaedfe', 'cefaedfe', 'feedfacf', 'feedface', 'cafebabe', 'cafebabf'].includes(header.toString('hex'))) continue;
    const architecture = run('lipo', ['-archs', file]);
    assert.equal(architecture, arch === 'arm64' ? 'arm64' : 'x86_64', 'UNEXPECTED_BINARY_ARCH: ' + path.relative(app, file));
    binaries.push({ path: path.relative(app, file), architecture });
  }
  assert(binaries.length > 5, 'BUNDLE_BINARIES_NOT_INSPECTED');
  report.checks.bundle = { identifier: plist(info, 'CFBundleIdentifier'), minimumSystemVersion: plist(info, 'LSMinimumSystemVersion'), binaries };
  run('codesign', ['--verify', '--deep', '--strict', '--verbose=2', app]);
  // codesign description is emitted on stderr; capture it without hiding verify failures.
  const { spawnSync } = await import('node:child_process');
  const description = spawnSync('codesign', ['-d', '--verbose=4', app], { encoding: 'utf8' });
  assert.equal(description.status, 0);
  const signed = /Authority=Developer ID Application:/.test(description.stderr);
  const adhoc = /Signature=adhoc/.test(description.stderr);
  assert(signed || adhoc, 'UNKNOWN_SIGNATURE');
  if (build.distribution === 'developer-id') {
    assert(signed); assert(/flags=.*runtime/.test(description.stderr));
    run('codesign', ['--verify', '--strict', '--verbose=2', dmg]);
    await appleTicket('validate', app);
    await appleTicket('validate', dmg);
    run('spctl', ['--assess', '--type', 'execute', '--verbose=4', app]);
    run('spctl', ['--assess', '--type', 'open', '--context', 'context:primary-signature', '--verbose=4', dmg]);
  } else assert(adhoc, 'DEVELOPMENT_BUILD_MUST_BE_IDENTIFIED_AS_ADHOC');
  report.checks.signing = { state: signed ? 'developer-id' : 'ad-hoc', developerId: signed,
    authority: description.stderr.match(/^Authority=(.*)$/m)?.[1] || null,
    teamId: description.stderr.match(/^TeamIdentifier=(.*)$/m)?.[1] || null,
    hardenedRuntime: /flags=.*runtime/.test(description.stderr),
    notarization: signed ? 'accepted-and-stapled' : 'not-notarized',
    gatekeeper: signed ? 'accepted' : 'not-qualified-for-public-distribution' };
  const before = await bundleDigest();
  const env = { ...process.env, SFX_DESKTOP_EXECUTABLE: path.join(app, 'Contents/MacOS/SideFX'), SFX_MAC_TEST_PROFILE: profile };
  for (const test of ['desktop.mjs', 'projects-desktop.mjs', 'auth-desktop.mjs', 'estate-desktop.mjs', 'estate-readers-desktop.mjs']) run(process.execPath, ['test/' + test], { env, stdio: 'inherit' });
  // Real encrypted storage survives process restart and same-version replacement.
  run(process.execPath, ['test/mac-runtime.mjs', 'write'], { env, stdio: 'inherit' });
  assert.equal(await bundleDigest(), before, 'READ_ONLY_BUNDLE_MUTATED');
  assert.equal(app, '/Applications/SideFX.app'); // only our owned install may be removed
  await rm(app, { recursive: true }); installed = false;
  run('hdiutil', ['attach', dmg, '-readonly', '-nobrowse', '-mountpoint', mount]); mounted = true;
  run('ditto', [path.join(mount, 'SideFX.app'), app]); installed = true;
  run('hdiutil', ['detach', mount]); mounted = false;
  assert.equal(await bundleDigest(), before, 'REINSTALL_BYTES_CHANGED');
  run(process.execPath, ['test/mac-runtime.mjs', 'read'], { env, stdio: 'inherit' });
  for (const test of ['desktop.mjs', 'projects-desktop.mjs', 'auth-desktop.mjs', 'estate-desktop.mjs', 'estate-readers-desktop.mjs']) run(process.execPath, ['test/' + test], { env, stdio: 'inherit' });
  assert.equal(await bundleDigest(), before, 'READ_ONLY_BUNDLE_MUTATED');
  for (const file of ['desktop-verification.json', 'projects-desktop-verification.json', 'sign-in/verification.json', 'estate/result.json', 'estate-readers/result.json', 'mac-runtime-write.json', 'mac-runtime-read.json']) {
    const evidence = JSON.parse(await readFile(path.join(output, file)));
    assert.equal(evidence.result, 'PASS');
    report.checks[file] = evidence;
  }
  report.checks.reinstall = 'same-version; application-data preserved; encrypted session restored; logout removed it';
  report.checks.bundleUnchanged = before;
  report.result = 'PASS';
} catch (error) {
  report.failure = error.message;
  throw error;
} finally {
  if (mounted) run('hdiutil', ['detach', mount]);
  if (installed) { assert.equal(app, '/Applications/SideFX.app'); await rm(app, { recursive: true }); }
  await rm(mount, { recursive: true, force: true });
  await rm(profile, { recursive: true, force: true });
  await writeFile(path.join(output, 'mac-qualification-' + arch + '.json'), JSON.stringify(report, null, 2) + '\n');
}
const bytes = await readFile(dmg), sha256 = digest(bytes);
const evidenceFile = 'mac-qualification-' + arch + '.json';
const record = {
  schema: 'sidefx.desktop-artifact.v1', artifactId: 'sha256:' + sha256, version: build.version,
  platform: 'darwin', arch, filename: build.filename, bytes: bytes.length, sha256,
  sourceCommit: build.sourceCommit, build: build.build, runtime: { electron: build.electron, minimumMacOS: build.minimumSystemVersion },
  qualification: { result: report.result, nativeArch: arch, osVersion: build.osVersion, osBuild: build.osBuild,
    evidenceFile, evidencePath: '.test-output/' + evidenceFile, evidenceSha256: digest(await readFile(path.join(output, evidenceFile))),
    liveNestedRun: 'not-qualified', limitations: report.limitations },
  signing: report.checks.signing, distribution: build.distribution,
  publication: { state: 'unpublished', url: null }, available: false
};
await writeFile(path.join(dist, 'artifact-darwin-' + arch + '.json'), JSON.stringify(record, null, 2) + '\n');
console.log(JSON.stringify(record, null, 2));
