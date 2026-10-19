# Flight capability integration

The shared desktop/web flight UI consumes the estate through the existing
authenticated Run API. There is no bespoke flight HTTP service, direct database
access, new SDA behavior, or alternate telemetry store.

## Architectural correction — 2026-10-19

The original frontend design proposed Identity Host transport. That proposal
was not a requirement. The implementation now uses a capability adapter in
`live-circuit/circuit/flight-client.mjs`.

Existing data is sufficient for the first flight:

- `evidence.flight_plan` holds the current intended plan.
- `evidence.flight_recording` holds its immutable snapshot and final agent claim.
- `evidence.run.flight_recording_id` associates retained execution evidence.
- `read_flight_recording` returns the snapshot, associated runs, graphs, outputs
  and claim through the generated identity DAL.

Migration and regeneration belong to sfx-dal; capability declarations belong to
sfx-embody. The platform calls declared capabilities, rather than SQL or DAL code.

## Adapter bindings

These are concrete consumer bindings, **not a claim that the capabilities have
been declared or deployed**. Inputs use the capability-facing names below;
results expose the existing DAL fields (or its JSON `value`).

| UI operation | Capability | Input |
| --- | --- | --- |
| Current plan | read-flight-plan | agentId |
| Recordings | list-flight-recordings | agentId?, cursor?, limit |
| Recording detail | read-flight-recording | flightRecordingId |
| Save plan | upsert-flight-plan | agentId, objective, steps |
| Record | begin-flight-recording | agentId, flightRecordingId |
| Associate run | attach-run-to-recording | flightRecordingId, runId |
| Save final claim | complete-flight-recording | flightRecordingId, frontierResponse |

Read/list capabilities return owner-authorized data. The capability/provider
boundary must derive the authenticated principal from trusted invocation
context, rather than accepting a browser-supplied principal. Recording detail
also checks its returned `principal_id` against the current UI session.

The list result is `{recordings: [...], nextCursor?}`; each summary uses the
recording table's existing field names. Plan reads return `agent_id`,
`plan_revision`, `plan_digest`, `objective`, `steps_json` and optional
`updated_at`. Recording detail uses the installed `read_flight_recording`
result unchanged. No extra owner service envelope is needed.

All operations use `POST /api/circuit/v1/runs`, then its existing run status and
output reads. The desktop already proxies that route. The old
`/api/circuit/v1/flights/*` facade and proposed private flight endpoints were
removed. Runtime errors retain the failure code and run ID.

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

The remaining live integration is the declared flight capabilities and their
generated-DAL provider bindings. No Identity Host flight API or SDA architecture
change is requested. Once those bindings are available, acceptance is: read F6C6,
execute its actual plan through the estate, attach the resulting retained run
IDs, record an evidence-backed claim, and inspect planned/observed/claimed.

## Local verification

`node live-circuit/circuit/verify-flight.mjs` checks DAL shape adaptation,
association isolation, ambiguous repeated steps, retained events, recording
readback, lost admission reconciliation, and runtime failure evidence.

`node tools/live-circuit/verify-flight-browser.mjs` (plus `--desktop`) qualifies
the shared UI with synthetic capability responses, including fullscreen,
zoom preservation, nested circuits, replay and planned/observed/claimed.
Screenshots are explicitly local qualification, never evidence of deployed
flight capabilities. No release workflow is triggered by these local checks.
