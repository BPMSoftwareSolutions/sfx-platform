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

- Windows/Linux buttons say unavailable until publication is established.
  Mac stays planned, with independent Apple silicon and Intel choices.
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
`download-catalog.mjs`. The current preview release is 0.2.0, **unpublished**.
The three Windows/Linux records preserve the exact filenames, byte lengths and
SHA-256 values from `desktop/dist/verification-0.2.0.json`, with qualification from
`docs/desktop-project-management.md` and `docs/desktop-ide-milestone.md`. These
facts establish local packages, not public availability. Both Mac records have
null filename/size/hash/URL and planned availability. Native Mac packaging is
owned separately; this change does not edit desktop packaging or runtime.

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

## Publication prerequisites and concrete next step

The web implementation and its proxy are ready. **No public hosting, release,
commit, push or Azure deployment was performed by this task.** An authorised
public HTTPS hosting destination for the native packages is still required.
GitHub Actions artifacts or private release URLs do not establish anonymous
availability. The native owner must supply the final exact qualified files;
source URL changes never override a checksum mismatch.

1. Upload the exact qualified files to the authorised public release host.
   Keep the filenames from the catalogue. Use immutable objects/releases; do not
   overwrite a published binary. For GitHub Releases, the asset URLs must work
   anonymously, without a GitHub token or signed expiring query.
2. Create a local JSON object mapping each artifact ID being published to its
   actual HTTPS URL. The Windows/Linux keys are
   `desktop-0.2.0-windows-x64-nsis`, `desktop-0.2.0-linux-x64-deb` and
   `desktop-0.2.0-linux-x64-appimage`. No example or invented download URLs are
   shipped in the catalogue.
3. Generate a fresh candidate by downloading and checking the complete objects:

   ```powershell
   node tools/live-circuit/prepare-desktop-publication.mjs live-circuit/circuit/desktop-releases.json desktop-0.2.0-preview artifacts/desktop-artifact-urls.json artifacts/desktop-releases-published.json
   ```

   The script writes exclusively to a new output file. It cannot turn a planned
   Mac target into a qualified package or revive a withdrawn release. When Mac
   metadata is ready, first replace each planned record with the native owner's
   exact unpublished record and evidence; then use this same publication step.
   Each architecture is enabled independently with no UI rewrite.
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

The package option serves and hashes all three actual local binaries through an
isolated test delivery. It does not publish them. The browser suite uses the real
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

Locally, the affected seven offline gates passed: downloads, release policy,
composite packaging, identity session, run API, objective and nested execution.
This is local integration evidence; Azure acceptance and a public native release
remain unperformed.
