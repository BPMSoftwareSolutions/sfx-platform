# SideFX macOS packages

The macOS addition uses the existing Electron desktop, Projects adapter and
mounted live Explorer. Version 0.2.1 introduces separate native Apple silicon
(darwin/arm64) and Intel (darwin/x64) DMGs. It does not create a universal package
or change the estate, SDA, identity schema, or staging release transaction.

## Current Mac preview — 0.2.3

Both native DMGs are now Developer ID signed, notarized and stapled. The
[signing run](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/38487621521)
passed native Gatekeeper, installation/reinstallation, packaged GUI and encrypted
storage checks on macOS 15.7.9. Exact artifacts and limits are recorded in
[0.2.3 qualification](desktop-0.2.3-macos-qualification.json) and
[0.2.3 publication](desktop-0.2.3-macos-publication.json).

## Earlier preview — 0.2.2

The sign-in release rebuilds both native DMGs from the corrected desktop login
adapter. [Native qualification run 38468945416](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/38468945416)
tests installed sign-in, Projects and provider/circuit workflows and repeats them
after reinstall. Exact package identities and retained evidence are in
[0.2.2 qualification](desktop-0.2.2-qualification.json). Both packages remain
ad-hoc signed development previews; live Mac API sign-in, human-observed execution,
manual screen-reader acceptance and Developer ID/notarization remain unqualified.

## Earlier verified artifacts — 0.2.1, October 13, 2026

[Desktop packages run 38457857693](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/38457857693)
passed all four jobs for source commit
`c3ecab82363df36f56d27c7ea74e3507fb0a294d`. Both Mac jobs ran natively on
macOS 15.7.9 (24G830), without Rosetta. Windows and Ubuntu offline/GUI regressions
and NSIS/deb/AppImage packaging also passed.

| Package | Exact bytes | Native qualification |
| --- | ---: | --- |
| SideFX-0.2.1-darwin-arm64.dmg | 135296067 | PASS — Apple silicon |
| SideFX-0.2.1-darwin-x64.dmg | 140901991 | PASS — Intel |

Both DMGs passed mounting, installation to Applications, complete Mach-O
architecture inspection, bundle/signature checks, desktop and Projects workflows,
close/reopen lifecycle, and same-version reinstall. OS-backed encrypted session
storage survived replacement and process restart, logout removed its ciphertext,
and unavailable storage refused login. Bundle hashes were unchanged by execution.
Dialog file operations used test-selected paths and identity calls used a fixture.

The [immutable artifact records](desktop-macos-verification-0.2.1.json) include
full hashes, source/build identity, tested OS, evidence digests and authenticated
Actions download references. Downloaded DMG bytes and evidence digests were
independently rechecked on the Windows host. These are ad-hoc signed development
packages with hardened runtime, no Developer ID, no notarization, and no public
publication. The remaining acceptance below still applies.

Failed runs demonstrated the gate: Mac CLI path canonicalization and the initial
native storage harness failed before package retention; Linux refused a wrongly
configured sandbox helper. The fixes canonicalize temporary paths, use Node's
supported module loader in the test, and configure the pinned Linux sandbox helper
as root-owned mode 4755. No sandbox or Gatekeeper policy was disabled.

## Build and qualify

On the matching native Mac, with Node 24 and pnpm 11.25.0:

```sh
node desktop/scripts/cli.mjs desktop install
node desktop/scripts/cli.mjs desktop setup
node desktop/scripts/cli.mjs desktop verify
# Commit source changes first: the build records the exact clean commit.
node desktop/scripts/cli.mjs desktop dist mac arm64
node desktop/test/mac-installed.mjs arm64
# Use x64 for both commands on Intel.
```

The installed-app test requires an empty /Applications/SideFX.app location and
refuses to overwrite an existing installation. It installs and removes only the
test's own copy. Use a disposable qualification Mac. Application data is isolated
in a temporary per-user directory.

The separate Desktop packages workflow runs macos-15 (arm64) and macos-15-intel
(x64), with host/binary architecture assertions and Rosetta refusal. Both jobs
install dependencies from the frozen lockfile, build the DMG, verify/mount it
read-only, copy the app into Applications, inspect bundle identity/resources and
every Mach-O architecture, verify signatures, run desktop/Projects GUI checks,
exercise close/reopen/quit and encrypted storage, and repeat after reinstall.
A failure withholds the qualified-package artifact. Diagnostic evidence is kept
even on failure. Windows and Linux packaging/checks remain separate matrix jobs.

These are repeatable pinned-input builds, not a claim of bit-identical DMGs.
Runner image, runtime, builder, source commit, run and attempt are recorded.
No Mac build is accepted merely because packaging succeeded.

The first pull-request run, 38458764006, failed strict signature verification:
electron-builder suppresses even ad-hoc signing on PR events by default. The
development-only step now sets `CSC_FOR_PULL_REQUEST=true` with identity `-`
and automatic identity discovery disabled; it receives no Apple credentials.
Developer ID secrets remain confined to the explicit signing dispatch. Neither
the signature gate nor the qualified bytes from run 38457857693 are changed.

## Compatibility and native behavior

Electron 44.7.0 requires macOS 13 Ventura or newer, as documented by
[Electron's breaking changes](https://www.electronjs.org/docs/latest/breaking-changes/#removed-macos-12-support).
The app's LSMinimumSystemVersion is 13.0.0. This runtime floor is not evidence
of SideFX testing on every macOS release. Each qualification record names the
actual OS version/build and native architecture; macOS 13 coverage is outstanding.
[GitHub's runner reference](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)
identifies the two native runner families.

The macOS app/edit/window menus supply standard shortcuts and Quit. Closing the
window hides it, preserving the same mounted Explorer, root/call selection and
replay state. Dock activation or File → Open SideFX restores that window.
Cmd-Q terminates the app and loopback host. Linear and Combined remain defaults.
The CLI recognizes both ~/Applications/SideFX.app and /Applications/SideFX.app.

Resources are read from Contents/Resources and app.asar. Session/profile writes
stay in Electron's per-user Application Support/SideFX directory. The existing
identity lifecycle uses Electron safeStorage, backed by the macOS Keychain, and
refuses unavailable encryption. Credentials stay in the main process; no native
bridge operation or renderer permission was added. Context isolation, Chromium
sandboxing and the exact sender/frame checks remain enabled.

Only allow-jit is granted in the app and helper entitlements, for V8. The current
app has no camera, microphone, USB, location, native plugins or arbitrary dynamic
libraries; it does not request unsigned executable memory or disable library
validation. Native user-selected file dialogs and network operations in this
Developer ID app do not require Mac App Store App Sandbox entitlements.
Chromium's renderer sandbox and Apple's App Sandbox are separate mechanisms.

## Signing and public distribution

Default packages carry an ad-hoc signature needed for native execution. They are
development packages, without an Apple developer identity or notarization.
Gatekeeper is never disabled, and the workflow never strips quarantine.

The workflow's manual mac_sign input enables Developer ID signing and
notarization. The signing credentials were enrolled on 2026-10-13. Signed
Mac jobs select the staging GitHub environment to access its certificate password;
its existing branch policy requires the signing dispatch to run from main.
Development and pull-request Mac jobs do not select that environment.

| Secret | Value |
| --- | --- |
| SFX_MAC_CERTIFICATE_P12 | Base64 Developer ID Application certificate and private key export |
| SFX_APPLE_CERT_PWD | Export password; staging environment secret |
| SFX_MAC_SIGNING_IDENTITY | Full Developer ID Application certificate common name |
| SFX_APPLE_API_KEY_P8 | App Store Connect team API private key for notarization |
| SFX_APPLE_API_KEY_ID | API key ID |
| SFX_APPLE_API_ISSUER | Team API issuer ID |

All other signing secrets in the table are repository Actions secrets. The build
refuses missing inputs. electron-builder imports the signing identity
into its temporary keychain, signs with hardened runtime, notarizes/staples the
app, and signs the DMG. The script also submits/staples the final DMG.
Qualification requires Developer ID authority, hardened runtime, valid staples
on app and DMG, and Gatekeeper acceptance. The temporary API key is mode 0600 and
removed on exit. Secrets are never included in package metadata.

The workflow uses the enrolled credentials without creating Apple accounts or
certificates. The 0.2.3 signing run passed
the native installation, notarization and Gatekeeper checks on both architectures.
Consistent signing is also required to qualify Keychain continuity between
different releases; ad-hoc same-version reinstall does not establish that.
See [Electron safeStorage](https://www.electronjs.org/docs/latest/api/safe-storage).

## Artifact and acceptance contract

Successful jobs emit dist/artifact-darwin-arm64.json or
dist/artifact-darwin-x64.json using sidefx.desktop-artifact.v1. Each record includes:
content-addressed artifact ID; actual version/platform/architecture; filename,
exact bytes and full SHA-256; source commit and CI identity; runtime floor;
native OS qualification and evidence digest; signing/notarization state; and
publication state. Consumers must verify bytes and evidence before projection.

The original metadata is immutable evidence of that build. Its publication is
unpublished, URL null and available false. Actions artifacts require repository
access and expire; they are not a public download origin. A web release catalogue
must reference a separate verified publication receipt when hosting is established,
rather than editing the build receipt or treating a planned entry as available.

Automated Projects tests exercise typed changes, stale-basis refusal, receipt and
readback, fixture import/export, frame retention and identity transitions.
They explicitly record fixture writes and zero live estate writes. File-dialog
operations use test-selected paths; actual human picker interaction is outstanding.
The encrypted-session test stubs only the remote identity service and exercises
the real OS encryption and identity-store code across processes/reinstallation.
Fresh live sign-in, an upgrade from a prior signed release, and the user's
observation of a fresh real nested run are separate outstanding acceptance.
Screenshots and replay do not substitute for that observation.
