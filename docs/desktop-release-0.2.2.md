# Desktop 0.2.2 development preview

> **Dated record.** It describes what was observed or decided on its date, not current behavior.
> The [product contract](sla/product-contract.md) and [platform SLA](sla/product-sla.md) govern current behavior.

This release adds the approved navy/cyan sign-in screens with original SFX
branding. New and restored sessions must pass remote verification before the
workspace opens. Reauthentication retains same-account local drafts without
replaying writes or Run. Credential rejection, network outages and protected
storage failures have explicit recovery states.

## Qualification before publication

[Native run 38468945416](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/38468945416)
builds all five installers from source `5b7415f00decb76103d55f8fc692f76659daf693`,
the PR merge tree identical to source commit
`a7d46b714856d5b04465bb6ab62a09a626b57c41`.

| Package | Recorded qualification |
| --- | --- |
| Windows x64 NSIS | Fresh installation on Windows Server 2025; packaged sign-in, DPAPI, Projects, provider/circuit and isolation checks. The exact installer payload also passed real staging sign-in, rejection, same-account reauthentication, restart/restore and server revocation on Windows 11. |
| Linux x64 deb | Package-manager installation on Ubuntu 24.04; packaged sign-in, Projects and provider/circuit checks. Missing encrypted storage correctly refuses login. |
| Linux x64 AppImage | Actual FUSE launch on Ubuntu 24.04 with the installed deb's root-owned Chromium sandbox helper; the same packaged checks passed. |
| Mac Apple silicon DMG | Native macOS 15.7.9 install/reinstall, architecture/signature checks, packaged sign-in, Keychain-backed encryption and Projects/provider/circuit workflows. |
| Mac Intel DMG | The same qualification on native Intel macOS 15.7.9, without Rosetta. |

[Exact artifact identities and qualification evidence](desktop-0.2.2-qualification.json)
retain full SHA-256 values, byte lengths, runner/build provenance and evidence
digests. The public catalogue retains anonymous full-download verification.
CI artifact retention is not the public download host.

Live validation caught and fixed an API-contract mismatch: the desktop's Username
field must be sent as `identifier` to the existing identity API. A regression test
failed before the fix and passed afterward. Earlier 0.2.2 candidate binaries from
run 38467952635 were not published. Later harness and service-throttling failures
were retained; only the complete passing real-authentication receipt qualifies
the final Windows installer.

## Development-preview limits

Human-observed live execution and manual screen-reader review remain pending,
as explicitly accepted for preview publication. Automated live authentication
does not establish either result and submits no circuit Run.

Windows/Linux packages are unsigned. Macs have ad-hoc development signatures,
without Developer ID or notarization; Gatekeeper usability remains unqualified.
Real Linux/Mac API sign-in, successful Linux encrypted persistence, older-release
upgrades, wider OS coverage and automatic updates remain unqualified. Standalone
AppImage sandbox configuration depends on the user's environment; its native
qualification used the installed deb sandbox helper with sandboxing enabled.

0.2.2 becomes the default preview for every supported platform. Earlier 0.2.0
Windows/Linux and 0.2.1 Mac downloads remain explicit selections with their
original bytes and qualification.
