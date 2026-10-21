# Desktop web downloads

Implemented in the dependency-free Live Circuit host on October 13, 2026. The
public routes are `/download`, `/download/install`, `/releases/desktop` and
`/releases/desktop/<version>`. The gateway forwards them to the existing observer.
The platform home links to downloads; `/circuit/explorer` remains available.
There is no Next.js application or new runtime dependency.

The nine screens follow the final `SideFX-Desktop-Web-Downloads-v2.pptx` and its
rendered slides. Navy/cyan web navigation, the split desktop hero, paired package
cards, segmented OS picker, numbered guides, release table, mobile handoff and
recovery view are HTML/CSS. The hero uses the actual local Projects screenshot
from `desktop/.test-output/projects-live-portfolio.png`; it is an illustrative
product preview, not live estate data. Original packaged SFX artwork is reused.
Slide titles and presentation captions are not page content.

## Review locally

```powershell
node tools/live-circuit/preview-desktop-downloads.mjs
```

Open the printed URL. The process prints other screen routes and stops with
Ctrl+C. For installation guidance use
`/download/install?platform=windows&arch=x64&format=nsis-exe` or
`/download/install?platform=linux&arch=x64&format=appimage`.
The local preview is isolated from estate credentials; connected Explorer reads
still require the normal configured host.

Material differences from the slides are deliberate:

- Platform defaults advance automatically to the latest qualified main release.
  Earlier releases remain explicit historical selections.
  Earlier Mac packages retain their ad-hoc and not-notarized labels.
- The manual picker reviews the selected tuple before a download. This keeps
  unsupported architectures selectable with an explanation and works without JS.
- Qualification and requirements reflect the current recorded evidence, which
  is narrower than a general compatibility promise. No stable, signed or minimum
  macOS version claim is inferred.
- Mobile navigation collapses into a keyboard-operable menu. Copy failures put
  a selectable complete URL beside the copy button. Full checksums are copied;
  the abbreviated checksum also has its full value in verification instructions.
- Download intent produces browser guidance and a link to the installation
  guide, without automatically navigating away and risking cancellation of the
  native transfer. Refreshing guides never starts another download.

## Automatic publication and delivery

A successful main release now advances the desktop downloads automatically.
The existing Live Circuit checks workflow compares desktop inputs with the
last published desktop source commit. Unchanged inputs reuse the installed
catalogue; changed inputs call the existing native desktop workflow once.
If web acceptance rolled back after installer publication, the next run reuses
the exact main publication artifact when Git proves the packaged desktop inputs
are unchanged. It retains the original version, source and qualification receipt;
it does not rebuild or relabel those installers for a release-only correction.
Windows, Linux and both Mac architectures must pass native installed-package
qualification. Automatic Mac packages require Developer ID signing,
notarization and Gatekeeper acceptance.
Automatic Windows packages require Azure Artifact Signing and valid, timestamped
signatures from the expected publisher on the installer, application and
uninstaller. See [Windows signing](desktop-windows-signing.md) for setup and the
separate antivirus acceptance check.

App and DMG notarization submissions are made once. Ticket stapling/validation
retries only Apple's observed network failures (stapler 68 with NSURLErrorDomain
-1001, -1005 or -1009), at most twice in the same job. Invalid signatures,
missing tickets, unknown failures and exhausted transport retries fail the job;
no unsigned package or unvalidated ticket can be promoted.

The package version uses the package.json major/minor and its patch plus the
checks workflow run number. Electron Builder writes that exact version into
the application and installer; native qualification checks it. This avoids
manual version bumps and publishing different builds under one version.
Source files stay unchanged, and every artifact records the main source commit.

The publication job verifies each installer's SHA-256, byte count, source,
version and native qualification digest before uploading it to the existing
Azure account sfxdesktop878efc24, container desktop. The release identity needs
Storage Blob Data Contributor at that container only. Uploads refuse overwrite;
paths remain <version>/<sha256>/<filename>. The existing 365-day immutability
policy applies. Full anonymous downloads are checked before a publication
receipt is exported from the qualifying checks run.

The staging transaction consumes that receipt from the same checks run. Under
the staging lock it reads the installed catalogue from the previous immutable
image, checks its manifest digest, preserves history, adds the new release and
advances all platform defaults together. A skipped desktop build carries the
installed catalogue forward. A source mismatch or version downgrade fails.
The generated catalogue is included in the new image's file inventory. Public
download acceptance compares against that exact generated catalogue and checks
binary delivery. Failure rolls the slot and its catalogue back together.
There is no second scheduled publication workflow or catalogue-only Git commit.

The checked-in desktop-releases.json is the historical bootstrap catalogue,
not a manually maintained latest-version pointer. The deployed
/api/desktop/releases response and its automaticPublication field identify the
current qualified release. Explicit historical selections keep their original
filenames, hashes and signing disclosures. Unavailable explicit selections
never silently fall back to another package.

The browser downloads through /download/files/<sha256>/<exact-filename>.
The host anonymously retrieves the catalogue-selected HTTPS source and checks
the complete length and SHA-256 before sending binary headers. A short private
cache coalesces repeated HEAD/GET checks; catalogue eligibility is rechecked on
every request. Withdrawn files return 410, unavailable files 503 and unknown
identities 404. The cache cannot bypass withdrawal. Public immutable origin
copies remain accessible; withdrawal is not deletion of already published bytes.

Version 0.2.2 Windows/Linux and signed Mac 0.2.3 were the last manually published
previews. Their historical receipts remain in docs/desktop-0.2.2-qualification.json
and docs/desktop-0.2.3-macos-publication.json. The earlier manual publication
helper remains a read-only verification utility; it is not part of automatic
publication and cannot confer native qualification on an installer.

## Verification and staging ordering

```powershell
node live-circuit/circuit/verify-downloads.mjs
node live-circuit/circuit/verify-downloads.mjs --packages=desktop/dist --evidence=artifacts/downloads-local-packages.json
$env:SFX_BROWSER_TEST_MODULE = 'C:/lab/repos/sfx-platform/deploy/staging/test-tools/node_modules/playwright/index.mjs'
node tools/live-circuit/verify-downloads-browser.mjs artifacts/downloads-browser
```

The isolated fixture catalogue lives in `circuit/fixtures/desktop-downloads.json`;
it is not publication authority. Offline tests never require the public source.
Actual checked-in metadata and pages are also verified, including both Mac
guides and mixed-version defaults. The package option serves and hashes all three
actual local binaries through an isolated test delivery. It does not publish
them. The browser suite uses the real
host for normal screens and a clearly labelled synthetic publication fixture
for enabled transfers, observed failures and metadata-only Mac enablement.
It checks no automatic downloads, exact filename handoff, full checksum copying,
clipboard denial, OS overrides, Linux choice persistence, unknown architecture,
keyboard focus/trapping/restoration, no-JavaScript selection and overflow at
390, 768 and 1440 pixels. Screenshots and a receipt are saved in the output path.
Failure injection checks bad hashes, wrong lengths, refused sources, withdrawn
and temporarily unavailable artifacts; cached bytes cannot bypass withdrawal.

The `desktop-downloads` gate is part of the existing offline gate runner.
Candidate browser qualification now includes the download suite. Deployed smoke
acceptance imports `verify-downloads-public.mjs`, compares the deployed catalogue
to the generated release catalogue and verifies actual HEAD/GET headers and full binary byte digests
for every available artifact. It writes `desktop-downloads.json` into release
evidence. A failed read, header or digest check fails the existing smoke gate and
therefore the normal release transaction rolls back; no gate is skipped or
replaced with a delay. Offline and candidate browser gates precede deployment;
public delivery checks occur under the release lock before acceptance.

All 18 offline staging gates passed locally during integration, along with the
browser suite and exact local Windows/Linux binary delivery. Setting
`SFX_DOWNLOAD_VERIFY_ORIGIN` runs the real-catalogue browser checks against the
deployed origin; synthetic transfer/refusal tests remain isolated. Publication
receipts establish hosting; the staging workflow's separate acceptance receipt
establishes web deployment. Neither establishes fresh live Mac runtime acceptance.
