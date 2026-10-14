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

- Version 0.2.3 is the signed Mac development preview; Windows/Linux default to 0.2.2.
  Earlier Windows/Linux 0.2.0 and Mac 0.2.1 remain explicit historical selections.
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

## Release authority and delivery

`live-circuit/circuit/desktop-releases.json` is the version-controlled public
projection, served at `/api/desktop/releases`. Its validator is
`download-catalog.mjs`. Version 0.2.2 defaults on Windows/Linux, and signed 0.2.3 on both Mac
architectures. The Mac qualification and publication receipts are recorded in
`docs/desktop-0.2.3-macos-qualification.json` and
`docs/desktop-0.2.3-macos-publication.json`. The 0.2.2 installer identities and
native/live authentication qualification remain in
`docs/desktop-0.2.2-qualification.json`.
The earlier Windows/Linux preview remains selectable as release 0.2.0.
The three Windows/Linux records preserve the exact filenames, byte lengths and
SHA-256 values from `desktop/dist/verification-0.2.0.json`, with qualification from
`docs/desktop-project-management.md` and `docs/desktop-ide-milestone.md`. These
facts establish local package qualification. Mac preview 0.2.1 is projected
explicitly from `docs/desktop-macos-verification-0.2.1.json`, preserving each
architecture's exact filename, bytes, checksum and native evidence. Its ad-hoc
signature is a distinct state, never presented as publisher signing. The
runtime's declared macOS 13 floor is distinct from testing on macOS 15.7.9.

The successful Mac run also built Windows/Linux 0.2.1, but its GUI receipts say
`packaged: false`; installed-package qualification is not established for those
bytes. They are not published here. Platform defaults choose 0.2.2 on Windows/Linux and 0.2.3 on Mac
only when no release/version was specified. The picker shows
the resulting exact version; explicit incompatible selections never fall back.

Available artifacts require a published release, exact OS/architecture/format,
full binary identity, system requirements, qualified environments, signing and
notarization state, a public HTTPS source and a matching publication verification
receipt. Stable additionally requires publisher signing (and Mac notarization).
Planned entries cannot contain invented binary identities. The catalogue does
not select a previous version when an explicit release or artifact is missing.

The browser receives the immutable same-origin path
`/download/files/<sha256>/<exact-filename>`. `download-delivery.mjs` reads the
catalogue-selected HTTPS source anonymously, follows only HTTPS redirects, bounds
the upstream time and length, and verifies the full SHA-256 **before** responding
with any binary headers. Verified bytes are staged in a private temporary
directory; a 15-minute cache coalesces preflight HEAD and intentional GET.
Every request rereads catalogue eligibility, including cached deliveries.
Withdrawn packages return 410, unavailable packages 503 and unknown identities
404. Binary responses carry exact `Content-Length`, `Content-Disposition`, MIME
type and checksum, with `no-store` so withdrawal is not hidden by browser caches.
Transfers are full responses; HTTP range resume is not implemented.

The host keeps short-lived evidence of observed delivery failures for the
recovery screen. A URL parameter alone cannot manufacture a delivery error.
Catalogue refusals also render recovery; transient browser network errors expose
a retry beside their observed error. Retry preserves the same release/artifact.
Clicks are never interpreted as completed transfers or successful installations.

## Public hosting and future publication

The public origin is the dedicated Azure account `sfxdesktop878efc24` in
`sidefx_group`, container `desktop`. Only individual blobs are anonymously
readable; listing is private. HTTPS and TLS 1.2 are required. Object paths are
`<version>/<sha256>/<exact-filename>`, uploaded with overwrite refused. A
365-day container immutability policy protects the objects; there is no automatic
deletion policy. Catalogue withdrawal continues to refuse same-origin delivery
even when verified bytes are cached. Already-public origin bytes remain public;
withdrawal is not a promise to erase downloaded or immutable source copies.

The checked-in catalogue carries successful anonymous full-download publication
receipts, not CI artifact URLs. `docs/desktop-publication-2026-10-13.json` retains
the hosting configuration and publication identities. Deployment still requires
the existing checks and staging transaction described below; a hosted object or
catalogue receipt alone is not staging acceptance.

1. Upload the exact qualified files to the authorised public release host.
   Keep the filenames from the catalogue. Use immutable objects/releases; do not
   overwrite a published binary. For GitHub Releases, the asset URLs must work
   anonymously, without a GitHub token or signed expiring query.
2. Create a local JSON object mapping each artifact ID being published to its
   actual HTTPS URL. The current Windows/Linux keys are
   `desktop-0.2.2-windows-x64-nsis`, `desktop-0.2.2-linux-x64-deb` and
   `desktop-0.2.2-linux-x64-appimage`; Mac 0.2.3 uses `desktop-0.2.3-macos-arm64-dmg`
   and `desktop-0.2.3-macos-x64-dmg`. No example or invented download URLs are
   shipped in the catalogue.
3. Generate a fresh candidate by downloading and checking the complete objects:

   ```powershell
   node tools/live-circuit/prepare-desktop-publication.mjs live-circuit/circuit/desktop-releases.json desktop-0.2.2-preview artifacts/desktop-artifact-urls.json artifacts/desktop-releases-published.json
   ```

   The script writes exclusively to a new output file. It cannot turn a planned
   target into a qualified package or revive a withdrawn release. Each new
   package needs its native owner's exact unpublished record and evidence first.
   Run the command for each release ID; use the previous candidate as input
   when publishing multiple versions. Each architecture is enabled independently.
4. Review the candidate catalogue, replace the checked-in projection, and use
   the existing checks → staging release transaction. The whole `circuit/`
   directory (including catalogue, pages, styles and preview image) is copied
   into the composite image and covered by its manifest. Runtime files and
   tools are already within staging's watched paths.

`prepare-desktop-publication.mjs` performs read-only verification; it does not
upload, create releases, sign packages or publish the candidate. Publication
dates are recorded when the successful verification establishes availability.
Do not treat local preview/test receipts as publication receipts.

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
to this checkout and verifies actual HEAD/GET headers and full binary byte digests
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
