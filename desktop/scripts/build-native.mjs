import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { build, Platform, Arch } from 'electron-builder';
import { desktopRoot } from '../src/paths.mjs';
import { releaseVersion } from './release-version.mjs';
import { windowsSigningConfig, prepareWindowsSigning } from './windows-signing.mjs';
import './prepare.mjs';
const target = process.argv[2];
assert.equal(process.platform, target === 'windows' ? 'win32' : 'linux');
assert(['windows', 'linux'].includes(target));
const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url)));
const signing = target === 'windows' ? windowsSigningConfig() : {};
if (signing.win?.azureSignOptions) prepareWindowsSigning();
await build({ projectDir: desktopRoot, publish: 'never',
  targets: (target === 'windows' ? Platform.WINDOWS : Platform.LINUX).createTarget(target === 'windows' ? ['nsis'] : ['deb', 'AppImage'], Arch.x64),
  config: { extraMetadata: { version: releaseVersion(pkg) }, ...signing } });
