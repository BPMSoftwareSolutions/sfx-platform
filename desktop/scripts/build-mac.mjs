import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { build, Platform, Arch } from 'electron-builder';
import { desktopRoot } from '../src/paths.mjs';
import { releaseVersion } from './release-version.mjs';

const arch = process.argv[2];
assert.equal(process.platform, 'darwin', 'MAC_BUILD_REQUIRES_MACOS');
assert(['arm64', 'x64'].includes(arch), 'MAC_ARCH_REQUIRED');
assert.equal(process.arch, arch, 'MAC_BUILD_REQUIRES_MATCHING_NATIVE_ARCH');
const command = (file, args) => execFileSync(file, args, { encoding: 'utf8', cwd: desktopRoot }).trim();
const hardware = command('/usr/bin/uname', ['-m']);
assert.equal(hardware, arch === 'arm64' ? 'arm64' : 'x86_64');
const translated = (() => { try { return command('/usr/sbin/sysctl', ['-in', 'sysctl.proc_translated']); } catch { return '0'; } })();
assert.notEqual(translated, '1', 'ROSETTA_IS_NOT_NATIVE_QUALIFICATION');
const release = process.env.SFX_MAC_DISTRIBUTION === 'developer-id';
assert(['development', 'developer-id'].includes(process.env.SFX_MAC_DISTRIBUTION || 'development'));
if (release) {
  for (const name of ['CSC_LINK', 'CSC_KEY_PASSWORD', 'CSC_NAME', 'APPLE_API_KEY', 'APPLE_API_KEY_ID', 'APPLE_API_ISSUER'])
    assert(process.env[name], 'MAC_SIGNING_INPUT_MISSING: ' + name);
  assert(process.env.CSC_NAME.startsWith('Developer ID Application:'), 'DEVELOPER_ID_APPLICATION_REQUIRED');
}
const sourceCommit = command('git', ['rev-parse', 'HEAD']);
assert.equal(command('git', ['status', '--porcelain', '--untracked-files=no']), '', 'COMMIT_BUILD_INPUTS_FIRST');
if (process.env.GITHUB_SHA) assert.equal(sourceCommit, process.env.GITHUB_SHA);
command(process.execPath, ['scripts/prepare.mjs']);
const pkg = JSON.parse(await readFile(path.join(desktopRoot, 'package.json')));
const version = releaseVersion(pkg);
const files = await build({
  projectDir: desktopRoot,
  targets: Platform.MAC.createTarget(['dmg'], arch === 'arm64' ? Arch.arm64 : Arch.x64),
  publish: 'never',
  config: { extraMetadata: { version }, forceCodeSigning: release,
    mac: { identity: release ? process.env.CSC_NAME.replace(/^Developer ID Application:\s*/, '') : '-', notarize: release },
    dmg: { sign: release } }
});
const dmg = files.find(file => file.endsWith('.dmg'));
assert(dmg, 'DMG_NOT_BUILT');
if (release) {
  // electron-builder notarizes/staples the app before DMG creation. Submit and
  // staple the final container as well; no credential is embedded in an artifact.
  const result = JSON.parse(command('xcrun', ['notarytool', 'submit', dmg, '--key', process.env.APPLE_API_KEY,
    '--key-id', process.env.APPLE_API_KEY_ID, '--issuer', process.env.APPLE_API_ISSUER, '--wait', '--output-format', 'json']));
  assert.equal(result.status, 'Accepted', 'DMG_NOTARIZATION_FAILED');
  // Retain Apple's decision even if ticket stapling/validation subsequently fails.
  await writeFile(path.join(desktopRoot, 'dist', 'notarization-' + arch + '.json'), JSON.stringify(result, null, 2) + '\n');
  for (const operation of ['staple', 'validate']) {
    // These commands contain no credentials. Keep their diagnostics visible in CI.
    execFileSync('xcrun', ['stapler', operation, dmg], { cwd: desktopRoot, stdio: 'inherit' });
  }
}
await mkdir(path.join(desktopRoot, 'dist'), { recursive: true });
await writeFile(path.join(desktopRoot, 'dist', 'mac-build-' + arch + '.json'), JSON.stringify({
  schema: 'sidefx.mac-build.v1', version, platform: 'darwin', arch,
  filename: path.basename(dmg), sourceCommit, electron: pkg.devDependencies.electron,
  electronBuilder: pkg.devDependencies['electron-builder'], minimumSystemVersion: pkg.build.mac.minimumSystemVersion,
  distribution: release ? 'developer-id' : 'development', hardware, translated: false,
  osVersion: command('/usr/bin/sw_vers', ['-productVersion']), osBuild: command('/usr/bin/sw_vers', ['-buildVersion']),
  build: { repository: process.env.GITHUB_REPOSITORY || null, runId: process.env.GITHUB_RUN_ID || null,
    attempt: process.env.GITHUB_RUN_ATTEMPT || null, runnerImage: process.env.ImageOS || null, runnerImageVersion: process.env.ImageVersion || null }
}, null, 2) + '\n');
