# Shared live circuit verification

> **Historical record.** This describes the composite staging host, which retired on 2026-11-01
> with its `deploy/staging` release. The platform no longer hosts a kernel, an identity host or
> an API. The [product contract](sla/product-contract.md) and [platform SLA](sla/product-sla.md) govern current behavior.
> Its statement that observed live execution is the product acceptance authority is superseded:
> acceptance and fulfillment belong to the estate under the product contract.
> The `endpoint` and `--origin` values below pointed its test command at the stack under test then.
> [Running a capability needs no endpoint](sla/product-contract.md#calling-a-capability-needs-no-endpoint).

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
   `{ "endpoint": "http://localhost:8788", "identifier": "…", "password": "…", "evidenceToken": "…" }`.
   Do not put credentials in arguments, logs, or checked-in files. The endpoint
   must exactly match `--origin`. Use **localhost** for the Secure session cookie.

   ```text
   <private-fixture-producer> | node tools/live-circuit/verify-live.mjs all --origin=http://localhost:8788 --evidence=artifacts/local-verification/attempt-1
   ```

The private fixture supplies the environment's machine credential as `evidenceToken`
for the fixed-size estate round trip in smoke and the read-only estate evidence
invocations in browser/all mode. It travels
through private stdin and is redacted from evidence; Azure setup acquires it outside
the shared verifier. The private fixture can also specify `sessionLifetimeSeconds` to verify the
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

Smoke also runs the same fixed-size
[`verify-estate-evidence-delivery.mjs`](../tools/live-circuit/verify-estate-evidence-delivery.mjs)
check locally and in CI: register a labeled fixture, append one chunk, complete
a 2 MiB output, then read it and its trace through the estate. It keeps each
verification run's observed evidence and never treats admission as completion.
This writes one fixture, explicitly distinguished from a product execution.
The installed command retains its one-shot arguments for the identity host.
Both platform API entrypoints use the same `residentKernelDelivery` adapter,
selecting `--resident-envelopes` only for the API, so its full input travels on
stdin, and `--json`, so the Node and Python kernels keep the machine observation
lane the one-shot argv carried (C# emits it either way). The circuit host's live store
likewise selects one resident kernel for its circuit reads instead of a kernel
boot per read. SDA and the authenticated machine route accept
up to 16 MiB. The Linux evidence providers require their declared Linux vault
and Secret Service bindings; a Windows vault alone cannot replace those bindings.

The staging restart gate observes the estate's `read-run-evidence` and
`read-run-trace-chunks` capabilities for the exact run and compares estate-returned
completion, trace cursor and material digest before/after restart. Host replay is
a separate browser delivery/UI check. The evidence gate does not enumerate the
owner's full history inside the release transaction. The history route remains
a separate product surface; see the [durability failure analysis](durable-acceptance-failure-40400381823.md).

## Evidence and environment boundaries

Every execution gate separates the following required assertions. A successful
execution does not waive a failed delivery, session, rendering or retention check;
the existing gate still exits nonzero and staging still rolls back.

1. **Execution:** retain the admission immediately, consume that exact run's
   circuit event stream independently of the browser, and check contiguous
   producer identities, start/exit testimony, terminal state and expected output.
   The installed CLI supplies its actual cursor-page evidence for kernel and
   external acceptance. Another concurrent run cannot satisfy these checks.
2. **Delivery:** independently require that the shared observer delivered the
   admitted run, or that the host's delivery record identifies the declared target
   and this release's kernel manifest. API completion does not acknowledge the
   observer stream. These checks retain their own failures.
3. **UI and session:** check the rendering and live provider/outcome visibility
   against that execution, plus authentication, attribution and revocation.
   Frame samples are retained by the verifier process across navigation. Sampling
   stops when the view disappears. Session HTTP statuses and navigation paths are
   retained without headers, credentials or raw response bodies; an evicted body
   is explicitly marked unavailable.
4. **Retention:** invoke the declared estate evidence readers for the same run,
   observe their executions and preserve their output. Require the estate's sealed
   completion and complete trace; compare its cursor and material digest before/after
   restart. The host's retained-run routes, private sfx-providers routes and local
   decoding/hashing do not establish this verdict. Read-only evidence invocations
   are separate from the original run, which is never resubmitted.

`boundaries.json` records each attempted assertion as running, passed or failed;
unreached checks are not passes. `failed.json` and the outer release ledger retain
the failed boundary separately from cause classification. `execution.json` can
remain **unconfirmed**, even if a later point read says completed: absent or
broken live testimony cannot be repaired by that read. The verifier never
re-invokes a capability to fill an evidence gap.

For browser and Estate admissions, `admission.json` is written as soon as the
run ID is known, and `execution.sse` is appended as events arrive. A UI/session
failure waits for that already-running, bounded observation and exact-run reads
before cleanup revokes the session. Those reads use the original authorization;
if it has ended, the refusal is retained rather than bypassed. Normal exception
paths preserve evidence; a killed process can retain only what it already wrote.

External acceptance chooses its run ID from the command's structured evidence,
not the most recent matching circuit in the browser. `command-evidence.json`
and `run.json` survive later UI/delivery failure. The installed CLI trace and
command diagnostic remain available if the command cannot return a complete
envelope. Each narrow C#/Node/Python case records execution, same-origin readback
and kernel delivery separately. No new workflow or optional acceptance gate is
introduced.

| Evidence | What it establishes |
| --- | --- |
| `verification-context.json` | Explicit target, behavioral fixture digest and requested source pins |
| `verification-smoke.json`, `smoke.json`, `snapshot.json` | Actual reader results and the declaration snapshot used for execution |
| `browser/authentication.json`, `browser/failed.json`, `browser/progress.json` | Submission/transport observations and the first failed browser phase |
| `browser/admission.json`, `browser/execution.json`, `browser/execution.sse`, `browser/run.json` | Exact admitted execution, live producer testimony, terminal status or explicit read/observation failure |
| `browser/boundaries.json`, `browser/session-checks.json`, `browser/frames.json`, `browser/capture.sse` | Separate assertion results, session/navigation evidence, rendering and observer delivery |
| `browser/browser-receipt.json` | All required browser assertions passed; its absence does not erase execution evidence |
| `browser/estate-evidence-runs.json`, `durable/estate-evidence-runs.json` | Observed declared evidence reader runs, outputs and failures |
| `browser/durable-before.json`, `durable/estate-evidence-snapshot.json` | Estate-returned completion, trace cursor and material digest compared across restart |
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
    A --> P[Independent Windows client qualification]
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

The acceptance evidence controls additionally exercise truncated streams, wrong
run IDs, event gaps, failed terminals, unavailable reads, unrelated delivery,
delayed delivery, failed commands and retained-data failures. Real-browser
controls use the product session guard to cause session end, HTTP 503 navigation
and DOM removal; an execution that finishes afterward is still retained, while
the UI/session check stays failed. These controlled services do not qualify a
live estate or certify a deployed candidate.

Release-policy tests retain rejection for every missing/failed critical gate,
rollback ownership, and isolation from desktop/client outcomes.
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
manifest are uploaded. The release consumes that exact artifact ID, verifies
the source inputs and archive hashes, restores the image and starts it without
installing npm, apt or browser packages. A cold cache may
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
