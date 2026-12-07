import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { windowsSigningConfig, prepareWindowsSigning, windowsSigningShell } from '../scripts/windows-signing.mjs';

const configured = {
  SFX_WINDOWS_DISTRIBUTION: 'azure-artifact-signing',
  SFX_WINDOWS_SIGNING_ENDPOINT: 'https://eus.codesigning.azure.net/',
  SFX_WINDOWS_SIGNING_ACCOUNT: 'fixture-account',
  SFX_WINDOWS_SIGNING_PROFILE: 'fixture-profile',
  SFX_WINDOWS_SIGNING_PUBLISHER: 'Fixture publisher',
};

test('automatic Windows releases cannot silently fall back to unsigned development builds', () => {
  assert.equal(windowsSigningConfig({}).win.signExecutable, false);
  const release = { GITHUB_ACTIONS: 'true', GITHUB_REF: 'refs/heads/main', SFX_DESKTOP_RELEASE_VERSION: '0.2.999' };
  assert.throws(() => windowsSigningConfig(release), /AUTOMATIC_WINDOWS_RELEASE_REQUIRES_SIGNING/);
  const config = windowsSigningConfig({ ...release, ...configured });
  assert.equal(config.forceCodeSigning, true);
  assert.equal(config.win.signExecutable, true);
  assert.equal(config.win.azureSignOptions.publisherName, configured.SFX_WINDOWS_SIGNING_PUBLISHER);
  assert.equal(config.win.azureSignOptions.timestampRfc3161, 'http://timestamp.acs.microsoft.com');
});

test('incomplete or invalid Azure signing configuration fails before packaging', () => {
  for (const key of Object.keys(configured).filter(key => key !== 'SFX_WINDOWS_DISTRIBUTION')) {
    assert.throws(() => windowsSigningConfig({ ...configured, [key]: ' ' }), /WINDOWS_SIGNING_INPUT_MISSING/);
  }
  assert.throws(() => windowsSigningConfig({ ...configured, SFX_WINDOWS_SIGNING_ENDPOINT: 'https://untrusted.invalid' }), /INVALID_WINDOWS_SIGNING_ENDPOINT/);
  assert.throws(() => windowsSigningConfig({ ...configured, SFX_WINDOWS_DISTRIBUTION: 'typo' }), /UNKNOWN_WINDOWS_DISTRIBUTION/);
});

function signingModuleFixture(t, { version = '0.5.8', exportsCommand = true } = {}) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'sidefx-signing-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const directory = path.join(root, 'TrustedSigning', '0.5.8');
  mkdirSync(directory, { recursive: true });
  writeFileSync(path.join(directory, 'TrustedSigning.psd1'),
    "@{ RootModule='TrustedSigning.psm1'; ModuleVersion='" + version + "'; FunctionsToExport=@('" + (exportsCommand ? 'Invoke-TrustedSigning' : 'Missing-Command') + "') }");
  writeFileSync(path.join(directory, 'TrustedSigning.psm1'),
    exportsCommand ? "function Invoke-TrustedSigning { throw 'TEST_MUST_NOT_SIGN' }" : "function Missing-Command {}");
  return root;
}

test('signing is prepared in the shell electron-builder signs through', { skip: process.platform !== 'win32' }, async () => {
  const builder = createRequire(createRequire(import.meta.url).resolve('electron-builder'));
  const { VmManager } = builder('app-builder-lib/out/vm/vm');
  assert.equal(windowsSigningShell(), await new VmManager().powershellCommand.value);
});

test('pinned signing command is discovered by a fresh packaging subprocess', { skip: process.platform !== 'win32' }, t => {
  const root = signingModuleFixture(t);
  const env = { ...process.env };
  prepareWindowsSigning(env, root);
  const resolved = execFileSync(windowsSigningShell(env), ['-NoProfile', '-NonInteractive', '-Command',
    '(Get-Command Invoke-TrustedSigning -ErrorAction Stop).Module.Path'], { env, encoding: 'utf8', windowsHide: true }).trim();
  assert.equal(realpathSync.native(resolved), realpathSync.native(path.join(root, 'TrustedSigning', '0.5.8', 'TrustedSigning.psm1')));
});

test('broken signing module fails before packaging and does not update the build environment', { skip: process.platform !== 'win32' }, t => {
  for (const fixture of [{ exportsCommand: false }, { version: '0.5.7' }]) {
    const root = signingModuleFixture(t, fixture);
    const env = { ...process.env };
    const originalPath = env.PSModulePath;
    assert.throws(() => prepareWindowsSigning(env, root));
    assert.equal(env.PSModulePath, originalPath);
  }
});
