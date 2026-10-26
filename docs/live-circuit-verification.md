# Shared live circuit verification

Observed live execution through the capability circuit is the product acceptance
authority. Sign-in, admission attribution, execution outcome, provider visits,
parent/child membership, retained capture and replay are assertions about that
execution. An Azure HTTP log, a ready process, or a passing fixture test does not
establish that the capability ran successfully.

`tools/live-circuit/acceptance.mjs` owns the real-host read, browser and fresh
capture checks. `tools/live-circuit/verify-live.mjs` is the local command;
`deploy/staging/accept.mjs` is the Azure release adapter. They invoke the same
functions, use `tools/live-circuit/acceptance-fixture.json`, and retain the same
evidence. There is no reduced local assertion set.

## Local reproduction

For the original incident, reproduce with the failed platform commit and its
SDA, identity and UI-provider pins first. Then compare with the newly accepted
SDA pin. Changing the kernel before reproducing the failure changes an input;
it does not identify the cause of a sign-in failure.

1. Build/install the SDA kernel and API selected by
   `deploy/staging/sda-sources.json`, and configure the identity transport and UI
   providers selected by the other source files. Kernel qualification belongs
   to SDA; this verifier checks platform integration and actual execution.
2. Start the real local stack using the existing [local launcher](../tools/live-circuit/README.md).
   Supply the built API, installed estate, real identity endpoint, provider
   retrieval access, and durable capture dependencies. A frontend proxy to Azure
   is a different environment; a synthetic preview is not live acceptance.
3. Install the pinned browser tooling once:

   ```text
   npm ci --prefix deploy/staging/test-tools
   deploy/staging/test-tools/node_modules/.bin/playwright install --only-shell chromium
   ```

4. Set `SFX_BROWSER_TEST_MODULE` to the absolute path of
   `deploy/staging/test-tools/node_modules/playwright/index.mjs`. Optionally set
   `SFX_BROWSER_EXECUTABLE` to an installed browser; record that difference when
   comparing with CI's pinned Chromium.
5. Pipe a private identity fixture from the caller's credential source to stdin:
   `{ "endpoint": "http://localhost:8788", "identifier": "…", "password": "…" }`.
   Do not put credentials in arguments, logs, or checked-in files. The endpoint
   must exactly match `--origin`. Use **localhost** for the Secure session cookie.

   ```text
   <private-fixture-producer> | node tools/live-circuit/verify-live.mjs all --origin=http://localhost:8788 --evidence=artifacts/local-verification/attempt-1
   ```

The private fixture can also specify `sessionLifetimeSeconds` to verify the
environment's configured expiry. `all` runs `smoke → browser → evidence` and
stops at the first failed phase. It performs real sign-in and live capability
execution, including the configured model/market dependencies and Estate
objective. It always requires the durable and Estate checks used by staging.

Use a new evidence directory for each attempt. Individual `smoke`, `browser` and
`evidence` modes support ordered diagnosis; browser requires a passing smoke
snapshot, and capture verification requires a passing browser run from the same
origin, fixture and requested source pins. A failed phase cannot be converted
to success by reusing a previous attempt's artifacts.

The command does not fetch, build, install or attest to the running kernel.
`verification-context.json` labels repository pins as **requested sources**;
environment setup must establish which runtime is installed. A local verifier
pointed at restored Azure is evidence about that restored deployment, not proof
of the failed candidate or of a matching local stack.

The staging restart gate reopens the exact captured run with the same owner and
compares every retained event, graph and output. It does not enumerate the
owner's full history inside the release transaction. The history route remains
a separate product surface; see the [durability failure analysis](durable-acceptance-failure-40400381823.md).

## Evidence and environment boundaries

| Evidence | What it establishes |
| --- | --- |
| `verification-context.json` | Explicit target, behavioral fixture digest and requested source pins |
| `verification-smoke.json`, `smoke.json`, `snapshot.json` | Actual reader results and the declaration snapshot used for execution |
| `browser/authentication.json`, `browser/failed.json`, `browser/progress.json` | Submission/transport observations and the first failed browser phase |
| `browser/run.json`, `browser/browser-receipt.json`, `browser/capture.sse` | Actual admitted run, outcome, attribution and observed execution |
| `verification-evidence.json`, `replay-timing.json` | Receipt-prefix and replay-clock checks on that fresh capture |

The Azure adapter acquires its identity fixture privately, checks gateway
readiness and access boundaries, and may supply an optional log disclosure
sample. Ambient Azure CLI settings no longer start a log process in the portable
browser verifier. Azure logs remain corroborating diagnostics.

Deployment, Azure telemetry delivery, process restart, persistence after restart,
and the external CLI invocation retain their explicit release checks. They
answer different operational questions; they do not replace observed live
capability execution. Failed required checks still reject the release and restore
the previous image. No timeouts were increased and no retry converts a failure
into a passing result.

## One platform Actions run

The platform previously chained three independently triggered runs:
`Live Circuit checks → Live Circuit staging → Post-release qualification`.
It now has one automatically triggered parent run, with release and follow-up
as reusable workflows. There are no `workflow_run` triggers in those children.

```mermaid
flowchart LR
    Q[Platform qualification and pinned builds] --> R[Release transaction]
    R --> L[Shared live verification]
    L --> A[Accept exact image]
    L -->|required check fails| B[Restore previous image]
    A --> P[Independent client and presentation qualification]
    Local[Prepared local stack] --> V[Same verifier and evidence]
```

The release workflow retains its separate finalization job and one lock across
deployment, acceptance and rollback. Cancellation applies only to unfinished
qualification jobs, never the parent run. Post-release qualification is called
after acceptance and is outside that lock; its failure cannot roll back the
accepted release. The parent run can therefore be red because an independent
qualification failed while `release/finish` and `accepted.json` still establish
an accepted critical release.

SDA, identity, prepared-browser and accepted-release artifacts are passed by the exact producer's
artifact ID, including reruns. No latest-name search chooses an older attempt.
Desktop publication, Windows client source tests and SDA promotion tests keep
their own change scopes and release responsibilities.

## Validation of this change

The shared command is tested against a local HTTP failure control: actual
sign-in request, broken reader, nonzero exit, session cleanup, no credential
disclosure, no Azure executable, and no deployment-only route calls. Wrong-host
fixtures, stale evidence and missing predecessor results are refused.
These controls validate the verifier; they are not a successful SDA execution.

Release-policy tests retain rejection for every missing/failed critical gate,
rollback ownership, and isolation from desktop/client/presentation outcomes.
Workflow validation checks reusable-call inputs and the single parent chain.
The complete matching local SDA stack and the newly structured main-branch
deployment still require live execution; unit and PR checks cannot certify those
environment-specific outcomes.

## Prepared CI browser environment

Candidate qualification prepares a browser-only Linux container before the
release transaction. Its Node base is pinned by digest in `base-image.json`;
Playwright and its client use the exact version and integrity from the existing
`test-tools/package-lock.json`. Only Chromium Headless Shell and its required
OS libraries are installed. A headless browser runs the real page, JavaScript,
cookies and event streams without opening a window.

An input-digest cache reuses the prepared image. The same candidate browser
checks run against it before its image, matching JavaScript client and SHA-256
manifest are uploaded. Release and post-release presentation consume that exact
artifact ID. They verify the source inputs and archive hashes, restore the image
and start it; they never install npm, apt or browser packages. A cold cache may
still take time to prepare, but preparation cannot hold the staging lock.

Node verification scripts and Azure authentication stay on the Actions runner.
The browser speaks the Playwright protocol through a loopback-only port.
Linux host networking lets it reach the runner's existing localhost fixtures
directly, with the same URLs and cookies used by the previous browser setup. No Azure credential
directory is mounted in the container. Each consumer stops its owned browser
even when a check fails. Local verification can continue using a directly
installed browser with the same behavioral verifier.

`browser-environment.json` records browser version, base/image/input digests,
archive hashes, preparation and restoration durations. It is retained with the
release evidence and hashed in the acceptance receipt. Downloading/loading the
prepared artifact still costs time; the release no longer depends on live
package mirrors. Required live acceptance gates and rollback remain unchanged.

The motivating [release step](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40359145363/job/121700866684)
took 541 seconds: apt downloaded 25.9 MB in 508 seconds (94% of the step).
Browser downloads/extraction took about 11 seconds, including the unused full
Chrome download. The headless-only choice removes that unused binary; preparing
and reusing the environment removes package installation from the release path.
