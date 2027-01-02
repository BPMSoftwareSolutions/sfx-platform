# Flight capability integration

> **Historical — Estate workspace retired (2026-12-03).** The separate Estate workspace at
> `/circuit/estate` and its flight screens were removed. Explorer's [capability console](implementation-skills/capability-maintenance/README.md),
> whose estate look draws a run and every nested execution, is the only estate observability
> surface ([product contract](sla/product-contract.md#invariants-enforcement-and-evidence)).
> Retained as a design record, not current behavior.

The shared desktop/web flight UI consumes flights through the API host's authenticated Run API.
Declared flight capabilities run in the runtime kernel against the identity database. The SFX
platform has no direct database access, SDA changes or alternate telemetry store.

## Architectural correction — 2026-10-19

The original frontend design proposed Identity Host transport. That proposal
was not a requirement. The implementation now uses a capability adapter in
`live-circuit/circuit/flight-client.mjs`.

Existing data is sufficient for the first flight:

- `evidence.flight_plan` holds the current intended plan.
- `evidence.flight_recording` holds its immutable snapshot and final agent claim.
- `evidence.run.flight_recording_id` associates retained execution evidence.
- `read_flight_recording` returns the snapshot, associated runs, graphs, outputs
  and claim from the identity database.

Flight plans and recordings belong to the identity database; capability declarations belong to the estate database. The platform calls declared capabilities, rather than SQL or DAL code.

## Adapter bindings

The capability declarations live in the estate database. They are authored as DSL and installed
through `sfx-api capability author`. Runtime readiness requires both those declarations
and the identity database's provider profiles. All inputs include `principalId`;
the UI supplies its current sign-in principal.

| UI operation | Capability | Input |
| --- | --- | --- |
| Current plan | read-flight-plan | agentId |
| Recordings | list-flight-recordings | agentId?, cursor?, limit |
| Recording detail | read-flight-recording | flightRecordingId |
| Save plan | upsert-flight-plan | agentId, objective, stepsJson |
| Record | begin-flight-recording | agentId, flightRecordingId |
| Associate run | attach-run-to-recording | flightRecordingId, runId |
| Save final claim | complete-flight-recording | flightRecordingId, frontierResponse |

The owner's 2026-10-19 direction is to use the completed provider's existing
service authentication and add no new ownership restriction or authorization
gate. The declared capability authenticates the admitted service credential and
passes the supplied principal to the identity database. Recording detail retains
the UI's existing returned-principal consistency check. This service-caller
model must not be described as end-user authorization enforced by the capability.

Azure Key Vault supplies `SFX_EVIDENCE_SERVICE_KEY` to the execution host and
the matching `SFX_EVIDENCE_CALLERS` registry to identity. The declared external
credential binding resolves the host environment reference and the governed
HTTPS exchange injects the bearer. Credentials never enter capability inputs,
browser state, declarations, or outputs. The gateway forwards only the seven
named POST routes under `/evidence/v1/flights/` to the existing identity host.

The list result is `{recordings: [...], nextCursor?}`; each summary uses the
recording table's existing field names. Plan reads return `agentId`,
`planRevision`, `planDigest`, `objective`, `stepsJson` and `updatedAt`;
the adapter also accepts generated SQL JSON field names. Hex and base64 plan
digests normalize to the same value. Recording detail uses `read_flight_recording`
result unchanged. No extra owner service envelope is needed.

All operations use `POST /api/circuit/v1/runs`, then its existing run status and
output reads. The desktop already proxies that route. The old
`/api/circuit/v1/flights/*` frontend facade was removed. The identity database's provider profiles
are the capability implementation, not a second UI transport. Runtime errors
retain the failure code and run ID.

## First-flight behavior

Opening a plan invokes its reader, never its planned steps. Record calls
`begin-flight-recording` with a generated recording UUID, then reads back that
exact immutable snapshot. It does not execute the plan. The installed writer
snapshots the current saved plan; the UI displays the revision actually saved.
It does not claim an atomic match to an earlier reviewed revision.

A lost admission response is reconciled by the known recording UUID. If the run
ID was received, reconciliation reads that run. Neither path resubmits Record.
No new write-status procedure or idempotency store is required.

Missing plan IDs, step occurrence IDs and namespace IDs do not block display.
The agent identifies its current plan; steps receive ordinal display keys and
the configured estate namespace. These presentation defaults do not prove which
step an attached run executed. Repeated capabilities remain explicitly unmapped.

The estate plan format may place an `estate-flight-plan.v1` metadata header first
in `stepsJson`. The adapter retains that header separately for review and omits
it from capability preload and execution cards. The remaining entries still
require capability identities. Owner `stepId` labels are displayed without
treating them as proven run-to-step mappings; saved revisions, digests and
recording snapshots are unchanged.

Association comes from the existing run foreign key. No receipt ID or attachment
timestamp is invented. Replay selects the currently associated runs and applies
their actual event timestamps; it does not reconstruct historical attachment
changes that were never captured.

Retained playback reads the associated runs' existing event pages and uses the
same Estate projection and canonical circuit renderer. Live activity continues
to use `/events`. Completion of an `attach-run-to-recording` or
`complete-flight-recording` capability on that feed prompts a fresh recording
read. No new membership publisher or SDA recording context is required.
Independent roots get no fabricated causal arrows; observed nested calls retain
their actual parent/call-site relationships. Missing capture remains visible.

Reviews, evaluation, task links, revision history and exact occurrence mapping
are enhancements. Unsupported controls are unavailable; they do not block
planned/observed/claimed, Record, or reading an existing recording.

## Real readiness evidence

On 2026-10-19, the authenticated remote staging invocation of
`read-flight-recording` for
`F6C69DEC-3EB2-4219-8D31-00050CE92858` returned
`CAPABILITY_NOT_FOUND`, run `ea48d82d-aa61-4288-9647-5c43f74f9c9a`.

A separate remote `read-declared-capability-document` call returned
`documentInstalled: false` for that reader, run
`43973d92-ad7f-40a3-a8b0-444032120289`. Live acceptance therefore fails at its
first required flight read; the UI qualification must not be reported as a pass
for the deployed workflow.

This establishes that this consumer binding is not available on staging. It does
not contradict installed DAL persistence, and does not establish that no
differently named flight capability exists. The earlier MCP-filtered discovery
was not a complete estate inventory.

The saved owner receipt for F6C6 contains the seven-step engineering plan, but is
not a fresh remote recording read. No planned steps were executed or associated,
and no final claim was recorded by this implementation turn. The older 2A11
recording remains a retrospective persistence example, not pre-run acceptance.

That earlier missing-capability result is historical. A later declared read,
run `7637afb6-50c5-456b-bec3-f75e1fa7ad7e`, found the reader installed with a
cross-database SQL binding. The current DSL replaces that binding with the
identity database's provider profiles. Provider source `9cd7d386652c1bedeadd42df79fad61cb405c745`
and the identity database's flight-recording migration (sfx-dal commit
`4569556d530c9ec5808b499b2803a8663dab6bc0`, legacy technical debt) were pinned for release.
Both staging evidence credential settings are already configured.

The backend has since completed F6C6 and reports recording
`6D83B066-D4FE-487E-B7D6-93B18088E914`, revision 6, with three reads attached.
Live qualification must read the actual recording through the remote capability,
then prove Record, retained-run attachment, claim and readback through that same
route. Existing immutable recordings are not reopened or overwritten.

## Local verification

`node live-circuit/circuit/verify-flight.mjs` checks DAL shape adaptation,
association isolation, ambiguous repeated steps, retained events, recording
readback, lost admission reconciliation, and runtime failure evidence.

`node tools/live-circuit/verify-flight-browser.mjs` (plus `--desktop`) qualifies
the shared UI with synthetic capability responses, including fullscreen,
zoom preservation, nested circuits, replay and planned/observed/claimed.
Screenshots are explicitly local qualification, never evidence of deployed
flight capabilities. No release workflow is triggered by these local checks.

## Live qualification — 2026-10-19

The hosted provider connection and first-flight lifecycle are now proven on
remote staging. Platform PR #27 merged as
`94a73add804f3fb5041eae742638e0affdd53478`. Qualified checks run
`39246681785` passed. Release run `39248178918`, attempt 2, deployed
`composite-94a73add804f-39248178918-2` and passed its required release,
Windows CLI and acceptance-receipt jobs. Attempt 1 never bound the slot: its
Azure CLI status process timed out after returning success for ACR build
`ca8c`. Only the release jobs were retried; qualification and installer builds
were reused.

Remote `read-flight-recording` run `4ecad316-76b2-40ec-ac0c-ec062344bc23`
returned the existing `6D83B066-D4FE-487E-B7D6-93B18088E914` recording,
revision 6, with its three attached runs and complete retained traces. Its eight
plan steps parse in the shared flight model. That engineering recording remains
open and was not modified by this qualification.

A separate one-step read-only plan under agent
`sidefx-flight-live-acceptance-20261019` proved the complete transport:

1. `upsert-flight-plan` saved revision 1, run
   `b15bf8b6-57c4-4b60-a9a8-e4a23f06f747`.
2. The source desktop loaded that plan and its real declaration. Clicking
   **Record** created `E0D68DC9-6490-4D50-97B0-B7581DD4B9D3` at
   `2026-10-19T12:13:26.5278097Z`. Read run
   `77185b94-a80c-474e-a438-f5966dd90b78` confirmed an open snapshot with zero
   attached runs before the planned capability was submitted.
3. Real remote `read-law-registry` run
   `3d16c0ce-9675-43c8-a374-832d94387a07` returned `READ`.
4. `attach-run-to-recording` associated that retained run, invocation
   `6609f0de-380b-45e5-a502-990f621d11b7`.
5. `complete-flight-recording` retained the truthful qualification claim,
   invocation `7a0985bd-39e4-4915-a7cf-1d4169cf2ef8`.
6. Readback `dfd26f73-ff80-4d22-b9e1-017abb373508` confirmed closure at
   `2026-10-19T12:13:51.4683561Z`, the unchanged plan revision/digest and exactly
   that one associated run. List invocation
   `1949d56a-b03c-4388-883e-b4e9737d9293` also returned the recording.

[Open the retained flight on staging](https://sidefx-staging-fyfhb9gubneqbpaz.eastus2-01.azurewebsites.net/circuit/estate?screen=flight&flight=e0d68dc9-6490-4d50-97b0-b7581dd4b9d3&flightTab=monitor).
That address says where the web app ran then.
[Calling a capability](sla/product-contract.md#calling-a-capability-needs-no-endpoint) needs no endpoint.

Actual source-desktop inspection verified the pre-run state, retained execution,
fullscreen and replay back to zero executions before admission. The deployed
web view displayed the same recording and its intended/observed/claimed panels.
These checks used real remote capability responses without fixture interception.
Supporting screenshots and a reference-only result file are in local ignored
`artifacts/flight-live-20261019/`; the durable authority is the retained run and
recording IDs above. This does not claim Sidney's personal observation or that
his installed desktop package was replaced.

The existing DAL does not associate a run with a specific plan occurrence, so
the observed run remains explicitly unmapped alongside its candidate planned
step. Coverage remains partial/unknown; no complete-flight capture guarantee,
machine assessment or persisted human review is inferred. Some unrelated live
feed messages lacked execution identity metadata during inspection; the UI
reported that separately while the associated retained execution remained
available. The separate listener change is not part of this release.

## Flight replay correction — 2026-10-19

The first qualification above checked that replay hid future executions. It did
not establish animated circuit traversal. The reported defect was real: flight
playback advanced a wall-clock cutoff while circuit chips rendered static receipt
prefixes. It neither supplied the retained full trace to the chips nor drove the
Explorer traversal model with a replay position.

Flight playback now uses `PlaybackClock` and drives each circuit's existing
`createEstatePlayback` / `replayTimeline` / traversal renderer at one captured UTC
instant. Child circuits subtract their own timeline start from that same instant;
they do not start independent timers. Pause, seek, speed and rewind affect the
whole flight. Retained run reads preserve full testimony and captured graphs;
the compact lifecycle projection retains first and last activity to recover phase
transitions without filling its bounded buffer with every cell receipt. A
completed recording's playback extent uses associated evidence and closure, not
the current time or unrelated live traffic. Incomplete circuit evidence displays
a replay-held explanation. There are no new backend or database calls beyond
the existing run event and graph readers.

Qualification now asserts moving parent **and** child SVG markers, a stable
circuit DOM during playback, pause, rewind, and absence of future outcomes. The
same browser test passed in Chrome and source Electron. The six relevant offline
gates and existing Estate browser playback regression also passed.

Read-only inspection of the real retained flight linked above reproduced the old
failure: no traversal markers at two instants inside its scenario. Updated source
Chrome and Electron, both using remote staging evidence, showed the marker at
`(398.921, 370)` at 20% and `(645.049, 370)` at 80%; rewinding restored the first
position. The captured scenario lasted `17.937 ms`, so normal-speed traversal is
brief. The flight speed control includes `0.1×` and `0.25×`. Screenshots and raw
marker measurements are retained locally in `artifacts/flight-replay-fix/`.
This source qualification does not establish deployment or replacement of an
installed desktop package.

Deployment subsequently passed: source `4abd04d7b43dadddfb55413071021cb9788b0bd3`,
[qualified checks 39265925185](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/39265925185),
and [accepted release 39267583679](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/39267583679).
The release and finalization jobs succeeded; Windows CLI and presentation jobs
were excluded by the existing path scope. All four native package qualification
jobs passed in the checks run. The deployed `/api/desktop/releases` publication
identifies that exact source and version `0.2.91`, with Windows, Linux and macOS
defaults advancing together.

The deployed web app passed the same real-recording marker and rewind checks.
Clicking **Replay flight** at `0.1×` also moved the actual marker under the running
clock; **Pause flight replay** stopped it. The measured scenario cursor advanced
from `3.587 ms` to `20.097 ms` (past its `17.937 ms` completion). Evidence is in
`artifacts/flight-replay-fix/deployed-result.json` and `deployed-web-*.png`.
The user's locally installed desktop was not replaced; `0.2.91` is the qualified
download containing this correction.
