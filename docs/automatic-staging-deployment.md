# Automatic Live Circuit staging releases

This workflow maintains the **legacy composite slot** that still serves existing
clients. The browser asset image and native desktop packages publish independently.
The standalone API owns its deployment qualification. [Frontend release and cutover](frontend-release.md)

The automatically triggered parent is `staging-checks.yml` (**Live Circuit checks**).
It qualifies the host/browser and pinned SDA/identity artifacts, calls the reusable
`staging.yml` release transaction, then calls the reusable
`post-release-qualification.yml` follow-up. These are **one Actions run**, not
three chained workflow runs. See [shared verification](live-circuit-verification.md)
for the local command, evidence boundaries and workflow diagram.

Only the reusable release workflow holds the staging lock. Its separate finalizer
accepts all required gates or restores the previous image. Installed Windows login
runs afterward, outside that lock; it cannot roll back critical
acceptance. Its failure can mark the parent run red even though the release's
`accepted.json` remains authoritative.

Desktop publication and client source checks stay independently scoped. To release
or recover manually, dispatch **Live Circuit checks** on main, or rerun the needed
jobs in that parent run. Only main can bind the slot. The parent has no cancellation
group: newer pushes can cancel unfinished qualification jobs, never an active
release/rollback transaction.

The critical release job passes its uploaded evidence artifact ID to
finalization. Artifact names are not unique across workflow attempts; downloading
by name can select an earlier failed attempt. IDs also allow a finish-only rerun
to consume the exact successful producer jobs without deleting earlier evidence.

Automatic composite deployments are triggered by the dedicated host package
under `deploy/sda-kernel/` or a change to the SDA, identity or base-image pin.
Tests, local documentation and acceptance receipts in the package directory
are excluded. For changes to the mixed `live-circuit/` source tree, release
configuration, or workflow itself, explicitly dispatch **Live Circuit checks**
on `main` when a legacy slot rollout is intended. Its complete acceptance and
rollback still apply to that deployment.

The live Estate acceptance waits for the remote event subscription and samples
the rendered cards' exact run/root membership as it changes. It requires the
fresh parent and child while executing, checks the invoked membership after
completion, and refuses any live Estate database-reader request. Its shared
watcher is exercised in candidate browser qualification, including a missing
child failure control; it must never wait for a retained snapshot in live mode.

The target is `sidefx/staging` in `sidefx_group`. Production is never swapped or
rebound. The website-only `container.yml` was removed on 2026-10-07; it had been
build/test only. Its `AZURE_STAGING_ENABLED=false` switch stays false; the new
workflow does not use it.

## Accepted automatic release

Current accepted release: [`38272849470`](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/38272849470),
source `5ff87d0`, accepted **2026-10-12 16:04 UTC**. All eight required gates
passed. Identity provider `e3aad0e` and DAL `82ebd0b` now retain every root's
graph projection alongside the parent graph. Restart acceptance compares all
root projections, events and output. A fresh Microsoft run's equity child
reopened from SQL with 16 mapped components and successful child replay after
the in-memory SDA run was gone. See the [repair record](request-per-root-run-graph-retention.md)
and [acceptance receipt](per-root-run-graphs-staging-acceptance.json), including
the bounded live-log scan omission and the separate live-animation scope.

Earlier accepted release: [`38180417433`](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/38180417433),
source `c38f94f`, accepted **2026-10-11 22:38 UTC**. All eight required gates
passed with no omitted scope. Identity provider `d95a84a` and installed DAL
policy migration `004-one-day-sessions` now issue one-day sessions; browser
cookie and Windows CLI secure-store expiry and revocation were checked live.
The release finalizer consumes the exact producer artifact IDs, including on
reruns. See the [integration review](provider-integration-2026-10-11.md) and
[acceptance receipt](provider-integration-2026-10-11-acceptance.json), including
the earlier failed attempts and the still-unexplained callback timeout.

Earlier accepted release: [`37518715996`](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/37518715996),
source `909be62`, accepted **2026-10-06 19:39 UTC**. The pinned identity host and
generated DAL now capture into SQL through private service credentials. Run
`878600a2-95d6-409d-9a50-36a53fe1ea73` reopens after a confirmed container restart
with all 1,894 events, graph and output identical. Browser, replay, external flow
and all 12 Windows CLI checks passed. See [E14](run-evidence-plan/evidence/E14-staging-restart-acceptance.json)
for the exact image digest, process IDs and evidence hashes. Linear remains the
default; capability outcome `ADMITTED` is separate from `NOT_EVALUATED` trust.

[Push-triggered run 37396070778](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/37396070778)
was the first automatic release, passing all four jobs on **2026-10-06 at 01:03 UTC**. It ran
`circuit-e52b3eb246e8-37396070778-1`, image digest
`sha256:bc94ae5f17ac3bf3670638ebc406ee940e372d2c85507ca7be1ffe98c475ff9f`.
The tag and manifest are write/delete locked. ARM binding and public health
were checked again after completion and matched that accepted release.

The [version-controlled receipt](releases/staging-automation-2026-10-06.json)
retains browser sign-in/Observe, all three providers visited live, exact
`ADMITTED` outcomes, replay timing, unchanged vault after a confirmed process
restart, external CLI follow and all 12 installed Windows CLI checks.
The 11,738.185 ms captured scenario replayed in 11,749 ms at 1x and
117,392.3 ms at 0.1x, within the 50 ms measurement tolerance at each rate.
This acceptance uses actual execution evidence; the timing qualification below
still applies to provider transport within the captured operation.

Automatic rollback was exercised during bring-up: a failed acceptance gate in
[run 37390693755](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/37390693755)
restored the exact r15 digest. Its recovery receipt is retained with the accepted
release evidence. The final workflow also rolls back a failed final binding check.

The external-flow harness waits for both `run-end` and a painted exact outcome,
not merely CLI process exit. Real verification exposed independent CLI and SSE
completion: the local proving run painted the outcome 118 ms after CLI exit;
the accepted GitHub run painted it 8 ms afterward. Stopping at process exit
would falsely fail an otherwise correct live circuit.

## What a push releases

The workflow reads the slot's **current exact image digest**, pulls that image,
and extracts `/opt/sfx/release.json`. It refuses a website-only manifest, mutable
base tag, foreign registry/repository, or missing installed-service identity.
The manifest must agree with the running health response.

Every push builds **one composite image** (revamp P2). It does not layer on the
previous image and it contains no Next.js website:

- the runtime is the pinned `node:24.20.0-bookworm-slim@sha256:6642ef…` base
  named in `deploy/sda-kernel/Dockerfile.composite`;
- the previous exact image is used only as the **components image**: its
  retrieval host/DAL, identity host/DAL,
  installed delivery configuration (`estate/sfx.config.json`) and encrypted vault
  bootstrap are copied by digest;
- the installed kernel and compiled SDA API come from the qualified artifact
  built from `deploy/staging/sda-sources.json`; identity comes from its separately
  pinned publish. The delivery keeps its existing settings and selects the new
  installed kernel path;
- every host file (`gateway.mjs`, `api.mjs`, `initialize.sh`, the identity and
  retrieval policies) and all of `live-circuit/` come from the checked-out commit.

`prepare-composite.mjs` stages the host files and circuit, records every placed
file's SHA-256, the source commit, the pinned base, the components image and its
release id, and the previous manifest's digest, and marks `website: false`. The
Docker build fingerprints each component (paths, contents, modes, symlinks) in
the components image and again after the copy, and refuses the image unless they
are identical for inherited components, every placed file matches the manifest
and `/app` does not exist. SDA files also retain their recorded modes, and the
installed kernel's own `verify` command checks its installation in the image.
The fingerprints are kept in the image at `/opt/sfx/.components/`.

The gateway serves the platform home page at `/` and its emblem at
`/favicon.ico` from the circuit host, answers `/robots.txt` itself (disallow all
when `SIDEFX_INDEXING=disabled`), and returns 404 for every path the retired
website used. Retrieval changes cannot ship this way. The identity
transport has one explicit update path: `identity-sources.json` pins the provider
and generated identity DAL commits, checked out and published with a locked
restore by the workflow. The packager inventories every new identity file; the
image replaces the complete identity directory and proves every other installed
component unchanged. The release policy refuses unpinned sources or binary
digests that do not match that inventory. Changes
under `infra/` other than `azure.json`, `authorize-staging-release.ps1`, and the
separately deployed `grafana/` directory are refused before building. Grafana
files can coexist in the commit range but are not delivered by this API release;
its image and provisioning command remain a separate operation.

The first composite release was preflighted in ACR (build only, no push) against
`circuit-b8f15c889fb6-37399599577-1`: components identical, no `/app`, no missing
shared libraries in the kernel, identity or retrieval executables, and the
observer served `/circuit/home`, `/circuit/login`, its assets and the home API.

## Release sequence and gates

The Observe fixture still requires the final disposition `RETURNED`. The live
OV3 declaration read on 2026-10-22 has entry variants `CONTINUE` and `STOP`
(root scenario version `113986`) and an owned `request-capability-from-objective-v3-finish`
scenario declaring `RETURNED` (version `113987`). The two owned summary scenarios
also still declare `RETURNED`. `expectedOutcomeScenarios` in `config.json` names
all three continuations explicitly. Smoke verifies their membership, unchanged
selected definitions and outcome declarations before live Observe; browser and
CLI acceptance still require an actual `RETURNED` result.
The older `DETERMINISTIC`/`MODEL_SUMMARY` entry expectation rejected
[release 39775330003](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/39775330003).
The restored previous image returned the same snapshot and current variants,
confirming fixture drift independently of that release's telemetry changes.
Reader-route qualification remains on the small `readFixture`; these targeted
scene reads verify the execution fixture. Missing configured entry or terminal
variants fail as `changed-input`; they are never silently accepted.

The external-follow gate distinguishes the displayed entry scenario's routing
variants (`expectedVisibleOutcomes`) from the final CLI disposition (`RETURNED`).
It requires an exact scenario/variant identity to be painted during that run;
a child with the same label cannot satisfy the check. Restart acceptance compares
all retained bytes and verifies the default view against the captured scene:
Linear when declared, otherwise Paged with the view switch hidden. OV3's current
root supplies only a paged projection. The previous unconditional Linear check
rejected [release 39544807550](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/39544807550)
after the retained events, graphs and output had already compared equal.

### Updating sfx-providers

Source selection is manual; build, deployment and acceptance are automatic after
the platform pin change reaches `main`. Pushing `sfx-providers/main` alone never
updates staging. Review the relevant provider delta and advance only its pin:

| Consumer | Platform selection | Deployment behavior |
| --- | --- | --- |
| Identity host | `deploy/staging/identity-sources.json.providers` | Builds the pinned host with the separately pinned generated identity DAL; inventories and checks the artifact digest. |
| Packaged UI providers | `deploy/staging/ui-provider-selection.json.source` plus package versions/digests | Copies the exact selected packages into the image; does not contact the stopped hosted UI API. Package/folder changes require a compatible selection update. |
| CLI input provider | `deploy/staging/client-sources.json.cliInputProvider` | Builds the pinned helper for Windows qualification and live CLI acceptance. |

Database policy migrations are a separate prerequisite, not implied by an identity
source pin. The one-day session promotion requires DAL migration
`004-one-day-sessions`; no generated DAL code changes. Existing browser and CLI
acceptance gates verify the `sessionLifetimeSeconds` in `config.json`, including
browser cookie and CLI store expiry. A fresh login is required to receive the new
absolute expiry. See [the provider integration review](provider-integration-2026-10-11.md)
for scope, evidence and the disposition of the UI changes.

### Updating SDA

SDA updates are hands-free. A push to SDA `main` runs **SDA native conformance**.
When that run succeeds, SDA's
[`Promote accepted SDA to platform` workflow](https://github.com/BPMSoftwareSolutions/scenario-driven-architecture/blob/main/.github/workflows/promote-platform.yml)
checks out platform `main` and runs `tools/sda-promotion/promote.mjs`. It verifies
the exact successful main run and commit ancestry, updates only `sda` in
`deploy/staging/sda-sources.json`, and pushes a commit containing the conformance
run link. That push starts **Live Circuit checks**, then the existing serialized
staging release, required acceptance gates and rollback. No manual pin, PR or
release dispatch is needed for normal SDA updates.

Failed SDA conformance leaves the current pin alone. Duplicate events are no-ops;
a late older completion cannot downgrade a newer pin. Concurrent platform edits
are fetched and preserved before a bounded retry of an ordinary fast-forward
push. Diverged source history, authorization failures and exhausted retries fail
visibly in the promotion workflow. Platform qualification or acceptance failures
keep the existing deployment protections; a newer source pin is not itself a
claim that staging accepted the release.

The handoff uses a platform-only **write deploy key**, with the private key stored
only in SDA Actions secret `SFX_PLATFORM_PROMOTION_SSH_KEY`. This makes the pin
commit trigger platform push workflows; the SDA workflow's `GITHUB_TOKEN` has only
read access to source and conformance evidence. No personal token or local
credential is required. For recovery after an infrastructure failure, dispatch
the SDA promotion workflow with a successful main `conformance_run_id`; it repeats
all evidence and ancestry checks. Re-run failed platform checks or the failed
release only after resolving their reported failure.

The pin file also fixes the .NET SDK and the estate commit supplying only
`config/kernel-vault-references.json` (reference names, never credential values).
Automatic SDA promotion preserves those inputs and the runtime/change-mode pins.
The private source checkouts use repository-scoped, read-only deploy keys held
in platform Actions secrets `SFX_SDA_SOURCE_SSH_KEY` and
`SFX_ESTATE_SOURCE_SSH_KEY`. Checkout removes its credentials before packaging;
neither key is included in the artifact or deployment image.
The initial automated update selects SDA `8d791d9`, accepted by
[SDA native conformance run 38143215021](https://github.com/BPMSoftwareSolutions/scenario-driven-architecture/actions/runs/38143215021).
The 2026-10-16 source update selects `0e9b6d2a0a8ec8228cc003bb7b0fc6350997a1f2`,
accepted by [SDA native conformance run 38850721360](https://github.com/BPMSoftwareSolutions/scenario-driven-architecture/actions/runs/38850721360).
It includes the address-selection transport correction from `e2c952e` and its
Python/Node follow-up. The estate's `69de4428` kernel is the Windows installation
of `e2c952e`; staging builds a fresh Linux installation and matching API from
the selected source and records its own artifact digest. The estate source pin
still supplies only vault reference names; those inputs did not change in the
estate's `f1f6e10` concurrency closure.
The 2026-10-21 source update selects `e0a9cad3e26fe5513287c2d3fecb5becd26bc6ec`,
accepted by [SDA native conformance run 39539880255](https://github.com/BPMSoftwareSolutions/scenario-driven-architecture/actions/runs/39539880255).
It advances the prior `c5f204b` pin through safe-integer arithmetic mechanics and
compiled `for-each` operation naming using the kernel fold authority. The estate,
SDK, runtime and declared-change mode pins remain unchanged. Deployment acceptance
is established by the platform release receipt, not by this source selection.
`declaredChangeMode` now selects `install` under the owner's 2026-10-11 SFX-driven
development ruling. This explicit host-mode change enables retained declared
changes; it does not alter the SDA source pin. Its deployed status is established
by the release and an API receipt with `mode=install`, not by editing this file.

The usual checks build the artifact; the usual release holds the staging lock,
binds the complete image, performs deployment acceptance, and rolls back on
failure. There is no separate manual kernel deployment or out-of-band slot
change. Re-running checks on the pinned platform commit rebuilds its declared
inputs; changing SDA `main` alone does not change staging. The release receipt
records the exact installed digest, including when an unchanged source pin is rebuilt.

**Live Circuit checks** (parallel jobs, no Azure, no staging lock; PRs stop here):

Both UI qualification jobs and the release check out the repository and commit
in `ui-provider-selection.json.source` into `.release-sources/ui-providers`.
The packager verifies that checkout's HEAD against the selection before placing
the selected packages. Identity uses its separate `identity-sources.json` pins
and arrives in the release as the qualified publish artifact.

1. *Offline contract gates* — `node deploy/staging/offline-checks.mjs` runs the
   gates listed in that file as separate processes on spare ports with
   an isolated host environment, four at a time, and records each gate's result
   and duration in `artifacts/checks/offline-checks.json`. The region gate
   requires the release-pinned providers (`SFX_UI_PROVIDER_DIR`); a missing
   required input fails as a configuration error instead of reducing coverage.
2. *Candidate browser qualification* — the checked-out Explorer replays the pinned
   retained capture with prompt and deliberately delayed delivery in a real browser
   (`tools/live-circuit/verify-replay-candidate.mjs`). It uses the release's explicit
   `SFX_UI_PROVIDER_SELECTION` and packaged providers from `SFX_UI_PROVIDER_DIR`;
   it does not contact the stopped Azure UI-provider app. The run-history, retry,
   drill-down and objective-controls gate and its harness were removed at the owner's
   request on 2026-10-11. Those interactions are no longer candidate release gates.
3. Windows client qualification runs independently in `client-checks.yml`; it is
   not a prerequisite of critical promotion.

4. *Pinned identity transport* (not on PRs) — publish the identity host from the
   commits in `identity-sources.json` with a locked restore, and record every
   file's SHA-256 in `identity-publish.json` beside it.

The fifth parallel job, *Pinned SDA kernel and API* (not on PRs), uses SDA's
installer to publish and verify a clean `linux-x64` C# installation, builds the
API at the same commit, and records their files, permissions and source pins in
`sda-publish.json`. The tar artifact preserves Linux permissions. It needs no
Azure access, credentials or database execution. This is packaging verification;
SDA's green CI is the kernel acceptance boundary, and the platform does not rerun
kernel conformance or make historical SDA evidence items additional gates.

**Live Circuit staging** (one transaction holding the staging lock):

5. Authenticate with GitHub OIDC. No Azure client secret or publish profile is
   stored in GitHub. Download the identity publish from the qualifying checks
   run and refuse it unless its bytes and source pins match its manifest and
   this commit's `identity-sources.json`.
   Download the SDA artifact from that same checks run and match its source pins,
   file hashes and permissions to `sda-sources.json` before packaging. Kernel and
   API are replaced together; retrieval and the encrypted bootstrap remain
   inherited. The candidate and acceptance receipt name the SDA commit and kernel digest.
6. Record the current image, manifest and encrypted-vault fingerprint. Refuse a
   commit that does not descend from the installed release's source
   (`RELEASE_OUT_OF_ORDER`); checks runs can finish out of order. Compute the
   release scope from that source commit (`scope.json`). Build in ACR with a
   unique commit/run/attempt tag. Lock both tag and manifest against
   write/delete, and lock the rollback manifest.
   The Node base comes from the locked ACR mirror in `base-image.json`, with
   exactly the upstream version and digest; releases do not pull it from Docker
   Hub. Before reading the slot, read the mirror by tag and by digest (ACR
   resolves neither from a `tag@digest` operand), require the tag to name the
   selected digest, and require write/delete disabled on both. A missing,
   repointed or changeable mirror refuses as `changed-input`
   (`BASE_MIRROR_MISSING`, `BASE_MIRROR_CHANGED`, `BASE_MIRROR_UNLOCKED`) with
   `base-image.json` retained on success. Retain
   the exact ACR run ID, terminal status and build log for every attempt in
   `acr-build.json` and `acr-build-<attempt>-*.json`. Only a confirmed failed
   `FROM` pull with a recognized transport error gets one retry. Code failures,
   authentication failures and uncertain submission/completion never resubmit.
7. Recheck the binding before PATCH. Refuse if another deployment changed it.
   Persist recovery state **before** PATCH, bind by digest, restart, and wait
   for the expected release. Match the running manifest and vault fingerprint.
8. *Deployment contract smoke* — authenticated circuit reads plus explicit
   anonymous-access refusals and public-page checks: the platform
   home page at `/`, served pages and shell modules, retired website and
   circuit routes still 404, protected operations still 401/405, a
   disallow-all `robots.txt`, all five declared regions `AUTHORED` from the
   pinned packages, catalog, declared pages and crosswalk, and the Observe
   fixture's declared outcome. Capability details and provider drill-down
   digests with stale-selection refusal are read on the small **read fixture**
   (`readFixture` in `config.json`: the `authenticate-ide-user` sign-in circuit),
   not on the Observe capability; see *Estate-scale reads* below.
   Static reads run six at a time; reader-backed reads
   run one at a time (see *Read concurrency* below). Every read is recorded in
   `smoke.json`, and the Observe scenario snapshot is pinned in `snapshot.json`.
   The same shared smoke also observes the five declared evidence capabilities
   to store and read back a fixed 2 MiB retention fixture, preserving its full
   output, sealed status, trace cursor and estate material digest. It records
   each proof run in `retention-delivery/`; a failed write or read fails smoke.
   This bounded transport fixture does not replace the subsequent live product
   execution. See [the reproduced delivery failure](ci-retention-delivery-2026-10-29.md).
   A read that does not return 200 keeps the host's error code
   (`PROCEDURE_RETRIEVAL_FAILED: … returned HTTP 502`); only a code naming a
   dependency classifies it, and another 5xx stays `unclassified`.
   Refusal matrices for page digests, unknown crosswalks and unknown regions
   are fixture gates (step 1), not deployed reads.
   Estate's shared assets and anonymous API refusals are required deployed smoke
   checks. All five declared-reader contracts, authenticated scopes, ownership
   isolation and malformed-result refusals are required offline host checks on
   controlled fixtures; estate-wide aggregation stays outside the release
   transaction (see *Estate-scale reads* below).
   The subsequent live browser gate requires the fresh online run to
   appear in Estate while executing, followed by its exact parent/child identities
   and parent edge; it retains `estate-fresh-run.json` and screenshots. Candidate browser qualification separately checks Running,
   completed trees, retained playback and resource refusal with controlled fixtures.
   Before browser acceptance, the required **observability** gate verifies that
   the smoke fixture's successful and failed reads, plus reader metrics, reached
   Azure Monitor under this exact release ID. It retains `observability.json`;
   missing telemetry fails acceptance. See [Azure staging OpenTelemetry](staging-opentelemetry.md).
9. Use the real sign-in UI: wrong-password refusal, Secure/HttpOnly/SameSite
   Strict host cookie, anonymous Observe refusal, signed-in live Observe with
   provider/owning-step/call/exact-outcome visibility, principal attribution,
   complete SQL capture before restart, sign-out and revocation. Scan console,
   testimony and output for the tested secrets. The scenario snapshot must still
   be the one the smoke pinned (`DECLARATION_SNAPSHOT_CHANGED` otherwise).
10. Verify every receipt prefix and every declared replay rate with a
    deterministic scheduler over that fresh capture. This is pure processing;
    browser replay rendering is qualified on the candidate in step 2.
11. Restart again; require a different gateway `bootId` with the same release
    and vault fingerprint. Sign in as the same owner, list and reopen that same
    run, and require all event identities and digests to match, with no new
    Observe submission and Linear still selected by default. Then invoke the
    actual API CLI wrapper while an authenticated browser follows live, requiring
    provider and exact outcome visits.
12. Reconfirm the slot binding and health and require passing ledger records for
    deploy, smoke, observability, browser, evidence, restart, durable and external.
    Publish `accepted.json` with gate durations and evidence digests, recording
    desktop and Windows CLI as independent qualifications. Any
    failed critical gate restores the prior exact image before releasing the lock.

Installed Windows CLI login runs afterward in `post-release-qualification.yml`,
outside the staging lock. Its failure remains visible in that workflow and cannot
change critical acceptance.

Every gate records its duration, result and — only when there is explicit
evidence — a classification: `product`, `changed-input`,
`dependency-unavailable` or `harness`; otherwise `unclassified`.

The selected capability/input are release fixture data in
`deploy/staging/config.json`, not runtime routing cases. These gates prove the
selected end-to-end path and transport regressions, not every estate capability
or complete formal observability.

The execution fixture is **not yet deterministic**. `request-capability-from-objective-v3`
depends on Gemini model selection and summary, live equity market data and
estate declarations read from SQL, and `config.json` (`executionFixture`) says
so; every acceptance receipt and step summary repeats it. The audit's target is
a fixed, side-effect-free capability approved through `sfx-embody` migration
pairs. Once it is declared, point `observe`, `expectedOutcome` and
`executionFixture` at it, and keep the objective-v3 journey as separately
classified integration qualification.

The fixture's expected outcome must track the declared capability contract.
The smoke gate checks that its exact variant exists before live Observe and
classifies a missing variant as `changed-input`.
The objective-v3 discovery composition returns `RETURNED` for returned child
evidence; the older `ADMITTED` expectation is no longer declared. `RETURNED`
does not assert domain success or objective fulfillment. Release
[37875553936](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/37875553936)
completed its real Observe in 29 seconds with returned market-price evidence,
then failed the stale `ADMITTED` assertion and rolled back. This was fixture
drift, not a sign-in or model timeout. Historical receipts above retain their
original outcomes.

For a browser-gate failure, inspect `browser/failed.json` (phase,
classification and redacted assertion), `browser/progress.json` (last phase), and `browser/run.json` (actual
execution, when available) in the `staging-release` artifact. The parent command
withholds raw child output because authentication material can be present;
`COMMAND_FAILED: node <script> (1)` names the script but not which assertion failed.

A failed command names its operation and exit code, never its output, which can
carry credentials: for example `COMMAND_FAILED: az acr repository show (3: not found)`,
`az rest get staging/config/web (1)` or `docker pull (1)`. Azure CLI exit 3
means the named resource does not exist. Release
[38832631556](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/38832631556)
failed one minute in as an unclassified `COMMAND_FAILED: az (3)`: the new base
mirror check read `sidefx/base/node:<version>@sha256:…`, which ACR never
resolves, although the mirror was imported and locked correctly. Reproduced on
2026-10-16 against `bpmaiengineacr`: tag-only and digest-only reads succeeded,
`tag@digest` exited 3. The check now reads both forms before the slot is read,
and the `acr-build` gate models that registry behavior.

`verify-timing.mjs` checks every declared rate (including 0.1x), each receipt
timestamp, pause/resume, stepping, speed changes and delayed-scheduler catch-up
using a deterministic scheduler over the unchanged real capture, both offline on
the pinned evidence and in the release on the fresh capture.
`replay-timing.json` labels these as virtual-clock measurements.

Sequence checks bind each recorded admission to its source execution and the
destination's own receipt in the same root execution. They cover repeated visits
and interleaved roots without assuming one visit per operation. Release
[39778530787](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/39778530787)
exposed the old single-visit assumption when OV3 made two passes: all seven
sequence edges were skipped and the check falsely failed. The unchanged capture
now proves all 14 occurrences; overlaps, missing receipts and ambiguous
destinations still fail. A route with no recorded admissions is explicitly
reported as unexercised, rather than counted as verified.

Browser replay rendering is qualified on the candidate, not inside the staging
lock. Release [37919308588](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/37919308588)
timed out waiting for 1x replay to finish and rolled back. Reproduced on
2026-10-09 with that run's retained scene and capture under 4x CPU throttling,
the cause was an Explorer race: a stale 1.5 s reconnect timer from the bare
live stream fired while the replay stream was still delivering (2,062 of 2,408
records) and closed it, so `run-end` never arrived and replay never started.
`circuit-runtime.js` now ignores events from superseded streams and cancels a
pending reconnect whenever it opens a new stream. The candidate qualification
replays the pinned capture twice: delivered at once, and delivered over four
seconds while the live stream keeps disconnecting, so a 1.5 s reconnect is
always pending during delivery regardless of runner speed. The pre-fix runtime
failed the delayed case as `REPLAY_RUN_NOT_RECEIVED` in 4 of 4 local runs; the
fixed runtime passed both cases in 3 of 3. A failed replay retains
`failed.json` (stage, classification, mode, observer and stream lifecycle, last
samples) and `failed.png`, and a painting miss with sparse frame sampling is
classified `RENDER_SAMPLING_SPARSE` rather than `PROVIDER_NOT_PAINTED`.

For an explicit wall-clock qualification, run
`node tools/sfx-api/verify-circuit-replay.mjs <origin> <scene.json> <capture.sse> <output-directory> --full-wall-clock`.
That diagnostic retains both full-duration rates and the original 50 ms
tolerance. It consumes retained evidence and makes no new capability invocation.

Replay verification selects the completed capability run from the capture
(which also contains real sign-in/sign-out runs), retaining its original receipt
IDs, values and timestamps. Its browser consumes that retained run without new
live events interrupting it. Separately timed provider receipts require a dwell
throughout that recorded interval. When only the owning operation is timed,
the test verifies provider visitation within that window and explicitly records
schematic transport location; it never fabricates a provider duration.

The log check streams actual container output through the slot's authenticated
SCM endpoint. Publishing credentials travel over private stdin to the bounded
log reader, never argv or artifacts. A secret or bearer-like credential in any
sample obtained fails the browser gate. Whether a complete sample can be
obtained depends on SCM log transport: a sample without HTTP 200, without the
real host startup marker, or over its bound is recorded as an omitted live scan
in the receipt rather than failing the release. The required disclosure check
is the controlled canary test in `verify-identity-session.mjs` (step 1).

### Read concurrency

Deployed reads are parallel only where that was demonstrated safe. Static
routes, region packages and the registry run six at a time. Reader-backed
reads share the circuit host's two read slots (`maximumConcurrentReads`) and
its 30 s retrieval timeout; on 2026-10-09 three overlapped provider inspections
against staging failed with `CIRCUIT_READER_UNAVAILABLE` after about 40 s,
while the same inspections run one at a time succeeded in about 20 s each. That
lane therefore stays sequential and runs alongside the static lane. Live
browser Observe, the API CLI follower and the global-observer capture remain
strictly ordered: they still select runs by latest-run or graph, so concurrent
executions are not yet attributed by exact run ID throughout.

Provider inspection follows each definition's shape. Provider entities must
return matching database digests; catalog/executor authorities without a
`providerId` must preserve the explicit `DECLARED_PROVIDER_REQUIRED` refusal.
On the r15 baseline this applies to the Node Platform catalog, while both Gemini
provider entities retrieve successfully. Receipts record that held inspection;
they do not call it successful provider retrieval.

### Estate-scale reads

Release gates prove reader routes and contracts on a small, stable read fixture.
Reads whose cost follows the estate's declarations, such as the Observe
capability's provider inspections and Estate's full declared-reader snapshot,
are not part of any workflow. A scheduled
qualification for them was added and removed on 2026-10-16: it re-ran the
heaviest reads several times a day for a cost that is already known.

Release [39690107190](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/39690107190)
included an estate-wide read in smoke: authenticated scopes followed by
`/api/circuit/v1/estate-execution/snapshot`. That check returned
`502 ESTATE_READ_UNQUALIFIED` after 69.3 s across the reads; all other smoke
checks passed and rollback succeeded. The retained error does not identify the
underlying reader or establish a timeout. A 15-minute activity interval does not
bound the topology, coverage, provenance or revision work.

Run `node deploy/staging/accept.mjs estate-readers` explicitly to diagnose those
live reads outside the release transaction. It uses the acceptance account,
signs out afterward, retains successful reader run IDs and partial coverage in
`estate-readers.json`, and records pass/fail in `gates/estate-readers.json`.
Failures still exit nonzero with their original error classification; this
diagnostic is not an acceptance gate and does not establish release success.
Set `SFX_RELEASE_EVIDENCE` to a separate directory when inspecting a live estate.

Release [38836666501](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/38836666501)
bound and verified its image, then failed the smoke gate: both Gemini provider
inspections of the Observe capability returned `502` after about 34 s and were
recorded as `product`. Measured read-only against the estate on 2026-10-16,
`analysis.read_provider_details` took 79 s for each. Its reference relation
(`analysis.fv_provider_reference_evidence`) scanned and converted all of
`source.content_object` (985 MB) three times to find 1.6 MB of port bodies
(about 60 s), and the remainder walked the Observe capability's two model-port
definitions of 13 MB each. The retrieval service's SQL command limit is the
30 s default, so retrieval failed for every provider, not only Gemini; the
release itself did not change that path. The same smoke read the Observe
capability's details in 58 s (5.9 s in the accepted release of 2026-10-15).
On 2026-10-15 the Gemini inspections already took 26.7 s each.

## Credentials and one-time setup

The managed identity `sfx-platform-github-staging` uses the environment's
`AZURE_CLIENT_ID`, `AZURE_TENANT_ID` and `AZURE_SUBSCRIPTION_ID`. The existing
staging environment allows `main` without reviewer approval. The release
workflow's concurrency group (`live-circuit-staging-release`) is the staging
lock: binding, critical acceptance and the receipt or rollback
run inside one workflow run, so there is no gap
between jobs for another release to bind or restart the slot. Newer pushes
never cancel a running release. The checks workflow's jobs never take the lock
and never receive Azure credentials. The release job additionally needs
`actions: read` to download the identity publish from the checks run.

Existing rights are AcrPush on `bpmaiengineacr` and Website Contributor on the
**staging slot only**. `infra/authorize-staging-release.ps1` adds ACR Tasks
Contributor on that registry and Key Vault Secrets User on exactly
`aiengine-kv-20260406/secrets/sfx-staging-release-acceptance`. It does not run the
old website bootstrap, alter storage settings or grant production access.

When updating Node, import the selected upstream digest into
`sidefx/base/node:<version>` in the existing registry, verify that its digest
matches, and disable write/delete on both the tag and manifest. Update
`deploy/staging/base-image.json` and `deploy/sda-kernel/Dockerfile.composite`
together. Import is an operator preparation step, outside the release
transaction; a release only consumes and verifies that immutable mirror.

`deploy/staging/enroll-acceptance.mjs` bootstraps the dedicated
`staging-release-acceptance` identity through the enrollment API, generates a
random password, stores it in that Key Vault secret, and verifies login/logout.
Rerunning preserves the credential and does not reset an existing password. This
is a durable CI account, **not** a disposable principal or personal user. Checks
revoke their sessions. No identity DB connection or direct SQL writer is used.

The browser/CLI harness receives the credential over private stdin. The machine
API token is read privately from slot settings, never passed in argv or retained
as an artifact. Its existing direct `SDA_API_TOKEN` setting is unchanged. P0's
planned Key Vault reference must also update the credential resolver and its
secret-scoped permission; unresolved references fail closed.

`GET /internal/deployment` requires the machine bearer and returns metadata,
process identity and **ciphertext hash/length**, never vault bytes or credentials.
Public health includes the random process ID. The first transition from r15 uses
authenticated Kudu to fingerprint ciphertext, discarding bytes and publishing
credentials in memory. Subsequent releases use the private metadata route.

## Failure, rollback and evidence

Durable run capture uses separate sticky Key Vault references named
`SFX_EVIDENCE_SERVICE_KEY` and `SFX_EVIDENCE_CALLERS`. The one-time operator tool
`node deploy/staging/provision-evidence.mjs` provisions those secrets and grants
the staging managed identity access to just those secrets; it does not restart
or bind staging. The workflow enables their references only after binding the
candidate identity host. Recovery records references only and restores the old
settings with the old image when it still owns the binding. The CI identity does
not receive the capture secrets. The gateway gives the writer key only to the
observer and the caller registry only to the private identity service.

Complete captures survive container restarts. This does not resume execution
inside a terminated kernel, recover material never captured, or grant a trust
verdict. An unavailable run returns controls to the user, hides Resume, and
explains that a new Observe is a new execution. Temporary stream failures remain
resumable. No error path automatically submits another run.

A 401 is a separate recovery path: the Explorer refreshes the identity header,
hides Resume, and offers sign-in with a return link to the selected run. Observe
is disabled until authentication is renewed; the input remains editable. A 401
at admission states that the request was not admitted. The restart acceptance
opens the stored run without a cookie first, follows this sign-in link, and
requires the same run and retained output afterward with zero new submissions.

`state.json` retains previous/candidate digests and a flag persisted before
binding. A failed deploy, smoke, browser, evidence, restart, durable or external
gate, or a ledger missing any required critical
gate restores the prior exact digest and waits for readiness. A failed
desktop or Windows client qualification does not. Rollback acts
only while the slot still points at this workflow's candidate; it preserves and
reports another deployment's binding.

Artifacts contain manifests, fingerprints, the gate ledger (`gates/*.json`),
receipts, scene, captured events, sampled frames and screenshots;
`offline-checks`, `candidate-browser` and `identity-publish` come from the checks
run; `staging-release` and `staging-final` come from the critical
release run. Desktop and post-release workflows retain their own evidence. No fixture password, session bearer, publishing
credential, private service logs or vault bytes are retained. ACR build logs
are retained only for these builds, which use no secret build arguments.
Detailed evidence lasts
30 days; accepted/rollback receipts last 90 days. Locked ACR manifests retain
source and previous-image lineage.

Normal gate failures recover automatically. No workflow can guarantee recovery
after a runner is killed or the entire workflow is force-cancelled. If interrupted
after binding, download that run's `staging-release` artifact and invoke
`node deploy/staging/release.mjs rollback` with `SFX_RELEASE_EVIDENCE` pointing to
it and Azure CLI authenticated, or rerun the recovery job. Ownership checks still
apply. Do not cancel an active release to accelerate a newer push.

The older manual runbook remains an incident/full-runtime reference, not the
normal circuit release path.

References: [GitHub deployment concurrency](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/control-deployments),
[OIDC to Azure](https://docs.github.com/en/actions/security-for-github-actions/security-hardening-your-deployments/configuring-openid-connect-in-azure),
[ACR roles](https://learn.microsoft.com/en-us/azure/container-registry/container-registry-roles).
