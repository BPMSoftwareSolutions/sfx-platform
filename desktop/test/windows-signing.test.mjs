import assert from 'node:assert/strict';
import { test } from 'node:test';
import { windowsSigningConfig } from '../scripts/windows-signing.mjs';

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
