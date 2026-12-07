# Windows release signing

Main releases sign the NSIS installer, SideFX.exe and the uninstaller using Azure
Artifact Signing. Native qualification checks Windows Authenticode trust, the
expected publisher and a timestamp before launching the installed app. Its receipt
includes each file's SHA-256 and signer/timestamp certificate thumbprints.
Publication rejects unsigned Windows records, missing signatures and mismatched
receipt or installer digests. Local and pull-request builds remain development
artifacts and are ineligible for public publication.

## Azure setup

The Basic account `sfxdesktop878efc24` is in `sidefx_group`, East US, subscription
`878efc24-f06f-4255-83c0-2d38e71dc51c`. The endpoint is
`https://eus.codesigning.azure.net/`. The **Public Trust** certificate profile is `sidefx-windows`.
Use the verified certificate common name as the expected publisher; do not guess it
from an app name or subscription label.

The account was created on 2026-10-21 UTC. Identity validation completed and the Public Trust profile became Active on 2026-10-24 UTC. The verified publisher is **BPM Software Solutions LLC**. The first signed release still requires native qualification and publication; configuration alone does not establish a published signed package.

**Artifact Signing Certificate Profile Signer** is assigned to the existing `sfx-platform-github-staging` managed identity at the certificate profile
scope. GitHub authenticates with the existing staging environment OIDC federation;
no signing certificate or client-secret export is needed.

The GitHub `staging` environment has these variables:

| Variable | Value |
| --- | --- |
| `SFX_WINDOWS_SIGNING_ENDPOINT` | `https://eus.codesigning.azure.net/` |
| `SFX_WINDOWS_SIGNING_ACCOUNT` | `sfxdesktop878efc24` |
| `SFX_WINDOWS_SIGNING_PROFILE` | `sidefx-windows` |
| `SFX_WINDOWS_SIGNING_PUBLISHER` | `BPM Software Solutions LLC` |

The reusable desktop workflow enables signing for automatic releases. For an
explicit qualification run, enable `windows_sign` in workflow dispatch. The build
uses `SFX_WINDOWS_DISTRIBUTION=azure-artifact-signing`; missing configuration fails
instead of falling back to unsigned output. The normal release pipeline allocates
a higher version and publishes only after all required native gates pass.

## Signing runtime preparation

Signed Windows builds prepare PowerShell Gallery's [TrustedSigning 0.5.8](https://www.powershellgallery.com/packages/TrustedSigning/0.5.8)
in a build-owned module directory before electron-builder starts packaging. The
same build entry point is used locally and in CI. Download errors terminate the
build. A fresh noninteractive PowerShell process must resolve
`Invoke-TrustedSigning` from that exact module and version; its module search path
is inherited by the packaging subprocesses. The preparation and that probe run in the
shell electron-builder signs through: `pwsh.exe` where Windows PowerShell finds it,
otherwise `powershell.exe`. A test holds the two to the same choice. This is compatible with the pinned
electron-builder 26.15.3 Azure signing integration. Azure authentication, signing
and installed-file signature qualification remain required separately.

The [0.2.121 Windows job](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40504779170/job/122191391581)
passed desktop tests and Azure login, then failed signing SideFX.exe at
2026-10-27 12:37:21 UTC: "Invoke-TrustedSigning ... is not recognized."
electron-builder had logged a module installation attempt, but had not established
command availability before invoking it. The log does not establish why that
implicit installation left the command unavailable; it does not show a certificate
rejection. Publication was skipped. The explicit pinned preparation makes this
boundary observable and fails before packaging if command discovery is broken.

## Antivirus acceptance

McAfee quarantined the unsigned public 0.2.91 installer on 2026-10-20, with SHA-256
`1f154ac7e0b7386a8761df883b729ffcd1493822d1280edf09f1df37ade1eab2` and detection
`ti!1f154ac7e0b7`. The quarantined digest matched the public download and CI evidence.
Rebuilding and installing locally did not establish that clients could install the
published bytes.

Code signing establishes publisher and file integrity; it does not guarantee
antivirus clearance. Download the exact new public installer with antivirus enabled,
check its SHA-256 against the catalogue, and test installation on the affected PC.
If McAfee still flags it, retain the detection and exact digest for a vendor review.
Do not disable antivirus or add exclusions to qualify a release.

References: [Azure setup](https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart),
[Basic pricing](https://learn.microsoft.com/en-us/azure/artifact-signing/how-to-change-sku),
[McAfee detection review](https://www.mcafee.com/en-us/consumer-support/dispute-detection-allowlisting.html).
