import assert from 'node:assert/strict';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export function windowsSigningConfig(env = process.env) {
  const mode = env.SFX_WINDOWS_DISTRIBUTION || 'development';
  assert(['development', 'azure-artifact-signing'].includes(mode), 'UNKNOWN_WINDOWS_DISTRIBUTION');
  if (mode === 'development') {
    assert(!(env.GITHUB_ACTIONS === 'true' && env.GITHUB_REF === 'refs/heads/main' && env.SFX_DESKTOP_RELEASE_VERSION),
      'AUTOMATIC_WINDOWS_RELEASE_REQUIRES_SIGNING');
    return { win: { signExecutable: false } };
  }
  const required = name => {
    const value = env[name]?.trim();
    assert(value, 'WINDOWS_SIGNING_INPUT_MISSING: ' + name);
    return value;
  };
  const endpoint = required('SFX_WINDOWS_SIGNING_ENDPOINT');
  assert(/^https:\/\/[a-z]+\.codesigning\.azure\.net\/?$/.test(endpoint), 'INVALID_WINDOWS_SIGNING_ENDPOINT');
  return {
    forceCodeSigning: true,
    win: { signExecutable: true, azureSignOptions: {
      endpoint,
      codeSigningAccountName: required('SFX_WINDOWS_SIGNING_ACCOUNT'),
      certificateProfileName: required('SFX_WINDOWS_SIGNING_PROFILE'),
      publisherName: required('SFX_WINDOWS_SIGNING_PUBLISHER'),
      fileDigest: 'SHA256', timestampDigest: 'SHA256',
      timestampRfc3161: 'http://timestamp.acs.microsoft.com',
    } },
  };
}

export function verifyWindowsSignature(file, publisher) {
  assert.equal(process.platform, 'win32', 'WINDOWS_SIGNATURE_VERIFICATION_REQUIRES_WINDOWS');
  assert(publisher?.trim(), 'WINDOWS_SIGNING_PUBLISHER_REQUIRED');
  const script = fileURLToPath(new URL('./verify-windows-signature.ps1', import.meta.url));
  return JSON.parse(execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-File', script,
    '-Path', path.resolve(file), '-Publisher', publisher], { encoding: 'utf8', windowsHide: true, timeout: 120000 }));
}

// Publication consumes this evidence only after checking its CI receipt digest.
export function assertWindowsSigningEvidence(signing, artifact) {
  assert.equal(signing?.state, 'authenticode', 'AUTOMATIC_WINDOWS_RELEASE_REQUIRES_SIGNING');
  assert(signing.publisher?.trim(), 'WINDOWS_SIGNING_PUBLISHER_REQUIRED');
  for (const [role, filename] of [['installer', artifact.filename], ['application', 'SideFX.exe'], ['uninstaller', 'Uninstall SideFX.exe']]) {
    const proof = signing.files?.[role];
    assert.equal(proof?.status, 'Valid', 'WINDOWS_SIGNATURE_INVALID: ' + role);
    assert.equal(proof.filename, filename, 'WINDOWS_SIGNATURE_FILE_MISMATCH: ' + role);
    assert.equal(proof.publisher, signing.publisher, 'WINDOWS_SIGNATURE_PUBLISHER_MISMATCH: ' + role);
    assert(/^[a-f0-9]{64}$/.test(proof.sha256), 'WINDOWS_SIGNATURE_DIGEST_REQUIRED: ' + role);
    assert(/^[A-Fa-f0-9]{40}$/.test(proof.signerThumbprint), 'WINDOWS_SIGNER_REQUIRED: ' + role);
    assert(/^[A-Fa-f0-9]{40}$/.test(proof.timestampThumbprint), 'WINDOWS_TIMESTAMP_REQUIRED: ' + role);
  }
  assert.equal(signing.files.installer.sha256, artifact.sha256, 'WINDOWS_SIGNED_INSTALLER_DIGEST_MISMATCH');
}
