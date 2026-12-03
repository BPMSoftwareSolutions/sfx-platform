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

## Publication and delivery

Desktop publication is independent of SDA/API/webapp deployment.
`.github/workflows/desktop-release.yml` runs only when dispatched from main
(`gh workflow run desktop-release.yml --ref main`); no push starts it, because
its four native platforms cost about 190 billed minutes per release. Pull
requests that touch the desktop qualify the Linux package only. The release
uses its own concurrency group. Its scope compares against the independently
published catalogue, builds changed packages through the native desktop workflow,
and promotes downloads only after every native package has qualified.
A desktop failure preserves the previous publication; it cannot block or roll
back the critical release. Unchanged packaged inputs can reuse a qualified
publication receipt with its original version, source and evidence.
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
desktop workflow run number, with a floor one greater than the latest published
patch. Moving to a new workflow cannot move the version backward. Electron Builder writes that exact version into
the application and installer; native qualification checks it. This avoids
manual version bumps and publishing different builds under one version.
Source files stay unchanged, and every artifact records the main source commit.

The publication job verifies each installer's SHA-256, byte count, source,
version and native qualification digest before uploading it to the existing
Azure account sfxdesktop878efc24, container desktop. The release identity needs
Storage Blob Data Contributor at that container only. Uploads refuse overwrite;
paths remain <version>/<sha256>/<filename>. The existing 365-day immutability
policy applies. Full anonymous downloads are checked before a publication
receipt is exported from the independent desktop run.

Catalogue metadata lives separately in the same storage account's mutable,
public-read `desktop-catalog/current.json` blob. Installer bytes remain in the
immutable `desktop` container. The existing release identity has Blob Data
Contributor on these two containers only. No installer retention policy changes.

The desktop workflow validates qualification and source custody, merges the new
release into catalogue history, and conditionally advances all defaults using
the previous blob ETag. It then verifies public catalogue and binary delivery.
Failed delivery restores the previous catalogue only if the failed write still
owns the ETag; it never rolls back the SDA/API/webapp image or overwrites a newer
desktop promotion.

The deployed host reads this catalogue only for download routes. A catalogue
outage returns an explicit downloads error while the core host continues serving.
There is no fallback to the historical image catalogue and no web deployment or
restart is required for a desktop promotion. The first cutover copies the actual
deployed qualified catalogue once, using create-only blob semantics.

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
$env:SFX_BROWSER_TEST_MODULE = '<playwright-install>/node_modules/playwright/index.mjs'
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

The `desktop-downloads` offline gate and candidate browser download suite
qualify the web interface using isolated fixtures. The independent `Desktop
release` workflow imports `verify-downloads-public.mjs` after catalogue promotion
to compare the published catalogue and verify actual HEAD/GET headers and full
binary byte digests for the candidate release's five installers, sorted by artifact
ID. Catalogue equality still includes all historical metadata, but promotion does
not request historical release pages or installer bytes. An absent, empty or
ineligible candidate fails; it never silently widens the verification scope.

Verification has a ten-minute deadline covering all requests and response bodies.
A stalled read, bad header, wrong digest or cancellation aborts outstanding reads
and restores the previous catalogue only if the failed promotion still owns its
ETag. Catalogue writes and rollback each have a separate two-minute command limit.
The promotion step allows fifteen minutes, inside the thirty-minute job; immutable
package publication has its own ten-minute step limit before catalogue mutation.
No added sleep or retry is used. A process forcibly killed before recovery finishes
cannot guarantee rollback; the saved checkpoints identify the write and ownership
for recovery. Re-running an already-promoted candidate verifies it without another
write and cannot roll back a catalogue it did not change.

Evidence includes the exact artifact/byte scope, per-request start/completion/error,
per-artifact digest results, and separate delivery and promotion progress files.
The pre-promotion catalogue, owned ETag, rollback outcome and final failure or
success are retained under artifacts/desktop-publication. The final delivery receipt
is written only after every candidate artifact passes. Desktop delivery checks
never hold the critical staging lock or trigger SDA/API/webapp rollback.

Use the same read-only verifier locally with an explicit release ID:

```powershell
node tools/live-circuit/verify-downloads-public.mjs <origin> desktop-0.2.121-preview
# Explicit historical audit; outside the publication transaction:
node tools/live-circuit/verify-downloads-public.mjs <origin> --audit-history
```

The [2026-10-27 release](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40515108369)
qualified and published all native 0.2.121 installers, then exceeded the promotion
job's thirty-minute limit. Its verifier traversed 62 installers across 14 releases
(7,825,940,550 bytes), versus the candidate's five installers (630,665,803 bytes).
The catalogue had advanced before the process was killed; no delivery or promotion
completion receipt was produced. The narrowed gate keeps full-byte verification
of the changed release while making its cost independent of accumulated history.

All 18 offline staging gates passed locally during integration, along with the
browser suite and exact local Windows/Linux binary delivery. Setting
`SFX_DOWNLOAD_VERIFY_ORIGIN` runs the real-catalogue browser checks against the
deployed origin; synthetic transfer/refusal tests remain isolated. Publication
receipts establish hosting; the staging workflow's separate acceptance receipt
establishes web deployment. Neither establishes fresh live Mac runtime acceptance.
