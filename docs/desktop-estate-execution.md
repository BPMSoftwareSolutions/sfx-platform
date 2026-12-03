# Estate Execution Topology in the desktop

> **Historical — Estate workspace retired (2026-12-03).** The separate Estate workspace at
> `/circuit/estate` and its flight screens were removed. Explorer's [capability console](implementation-skills/capability-maintenance/README.md),
> whose estate look draws a run and every nested execution, is the only estate observability
> surface ([product contract](sla/product-contract.md#invariants-enforcement-and-evidence)).
> Retained as a design record, not current behavior.

Live Estate in web and desktop subscribes to the selected remote workspace's
authenticated `/events` feed. It does not call the reader adapter described below.
See [Estate monitoring](desktop-estate-monitoring.md) for that live path.

## Retained history reader integration

Explicit **Retained** inspection connects to the five completed, declared
`sidefx:capabilities/read-estate-execution-*` readers. The native host runs these
reads through the existing Run API under the signed-in user's protected session.
The renderer receives bounded results; it cannot select an arbitrary reader or
receive session credentials. No inspected target is invoked and no semantic write
is performed by this adapter.

Open this checkout with `sfx start --source`, sign in, and select **Estate**. The
local Windows preview is `desktop/dist/estate-preview/win-unpacked/SideFX.exe`.
It is a locally qualified package, not an installed or published update.

The topology opens with **Running** selected. It shows invocations without a
recorded terminal outcome and their evidenced invocation trees, including completed
parents, siblings and nested descendants needed for context. Independent completed
invocations of the same capability do not expand that tree. Declared dependencies
and shared session labels never pull uninvoked capabilities into this view.
**Invoked** includes completed invocations in the selected interval; **All
capabilities** restores the full catalog. The selection survives URL navigation,
desktop tab switches and refreshes. Source and playback bounds still apply.
Missing outcomes remain unconfirmed rather than proof of liveness. In Live,
short executions remain in **Recently completed** after returning.

See [the running-filter verification](desktop-estate-running-filter.json) for
the focused desktop and packaged checks.

## Connected behavior

| Desktop read | Declared owner capability | Interpretation |
| --- | --- | --- |
| Authorized scope and current topology | `read-estate-execution-topology` | Current owner estate selection and capability definition revisions |
| Interval and selected instant | `read-estate-execution-activity` | Distinct admissions available in `[start,end)`; state at `asOf` |
| Source coverage and gaps | `read-estate-execution-coverage` | Current source summary; timed gaps are bounded by the activity cutoff |
| Ingress and parentage | `read-estate-execution-provenance` | Current admission provenance for visible instances, with retained reader references |
| Captured versus current authority | `read-estate-execution-revision` | Admission authority stays separate from the current definition digest |

The local GET routes are `/api/circuit/v1/estate-execution/scopes` and `snapshot`.
The latter accepts only estate, start, end and at; intervals are bounded to 24 hours.
Topology is reused for up to 30 seconds; a snapshot starts four result reads.
Each read is admitted once, then its existing run is polled to completion. No
uncertain read admission is retried. History refresh is explicit. Seeking debounces a
replacement read and immediately withholds the previous cutoff's outcomes and
provenance. Cancelled or stale responses cannot replace a newer selection.

The desktop bundle contract is `estate-declared-readers.v1`. It retains each
owner result and its reader run ID. It does **not** translate aggregate states
into the raw event receipts of the earlier `estate-execution.v1` candidate.
The hosted web app now uses this same adapter through the host's existing Run API.
It retains the browser's HttpOnly session on the server, scopes topology reuse to
that session, and uses only the actual loopback listener as its Run API endpoint.
No separate projection service is required when SDA is configured. An explicitly
configured `SFX_ESTATE_PROJECTION_ENDPOINT` still selects the earlier event contract.

The web app is available at `/circuit/estate` after sign-in, with an **Estate**
link in Explorer. It ships through the normal main-to-staging release pipeline.
`verify-estate-readers.mjs` qualifies hosted admission, ownership and credential
custody; `verify-estate-readers-browser.mjs` captures the browser's filter,
completion, retained playback and refusal behavior. Both are required CI gates.

## Evidence boundaries

- `ACTIVE` means outcome unconfirmed; it does not prove continued execution.
  `RETURNED` and `FAILED` are labeled reader reports. The activity reader does
  not supply individual outcome timestamps or receipts, so timeline bars end at
  the selected cutoff and never imply an exact duration.
- The activity cursor is a watermark. Refreshes replace the full bounded read;
  no resumable delta is claimed.
- The five reads are independent, not an atomic snapshot. Current source summaries
  have no historical status timing. Provenance fields have no individual capture
  times and are labeled current reader context. Untimed correlations are withheld
  from playback/session grouping. Missing or bounded context stays explicit.
- Source selection such as `estate:34` is an owner model reference, not an invented
  immutable revision. Capability digests and captured execution authority remain
  distinct. The canonical circuit renderer still requires owning run testimony;
  an aggregate reader report cannot illuminate a circuit.
- Session lock unloads private frames; same-account reauthentication restores
  selection. Account/workspace changes clear it. Resource refusal clears private
  evidence; connectivity failure preserves only the last authorized capture.

## Historical verification and live evidence (2026-10-14)

The backend completion is recorded by commit `de2fc38`, including the
11 completed tasks, registered `estate-execution-topology-implementation@1`, and
six PASS plus one GRADED conformance results. Platform qualification independently
read all five installed capabilities and opened the real native desktop against
staging with its protected user session, without route or identity fixtures.

For October 14 UTC, the live service returned 420 capabilities, no declared
relationships, and three ingested acceptance instances: one reported return,
two unconfirmed outcomes, and one reported parent/child call. The source identifies
itself as an acceptance batch with partial coverage. These are backend acceptance
records, not proof of a newly captured user execution. Fresh user-observed capture
acceptance remains pending, as does the owner's deferred runtime-carrier work.

`desktop/test/estate.mjs` checks the fixed reader adapter, user scope, credential
custody, malformed results, refusal handling and temporal projection. The native
suite includes both `estate-desktop.mjs` (existing seven-view and identity checks)
and `estate-readers-desktop.mjs` (declared result playback and evidence limits).
Installer qualification includes both. Package custody hashes all six shared
Estate assets, including the new reader model.

Opt-in live verification is available through `desktop/test/estate-live.mjs --live`
and `desktop/test/estate-live-desktop.mjs --live`; both accept `--start` and `--end`.
They use user authentication and never invoke a selected target. See
[the integration receipt](desktop-estate-backend-integration.json) for source
hashes, actual read runs and checks. The earlier
[desktop qualification receipt](desktop-estate-qualification.json) remains a
historical record of the original desktop shell integration.
