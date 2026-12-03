# Proposed estate execution browser contract

> **Historical — Estate workspace retired (2026-12-03).** The separate Estate workspace at
> `/circuit/estate` and its flight screens were removed. Explorer's [capability console](../implementation-skills/capability-maintenance/README.md),
> whose estate look draws a run and every nested execution, is the only estate observability
> surface ([product contract](../sla/product-contract.md#invariants-enforcement-and-evidence)).
> Retained as a design record, not current behavior.

Status: local candidate contract, unregistered and unqualified against an owner service.
This document names transport shapes, not installed capabilityRefs. The executable checks
are in `live-circuit/circuit/estate-model.mjs` and `verify-estate.mjs`.

## Reads and authorization

The host exposes GET `/api/circuit/v1/estate-execution/scopes` and `/snapshot`.
It requires a valid browser session and forwards that session bearer only to the configured
approved `SFX_ESTATE_PROJECTION_ENDPOINT`, appending `/scopes` or `/snapshot`.
Other methods return 405. No URL, SQL, capability name or operation can be injected into
the host's route. Reads use no-store. Upstream redirects are refused.

Scopes returns `{contractId: "estate-scopes.v1", principalId, estates: [{id,label,read:true}]}`.
The principal must match the session; at most 100 authorized estates may be returned.
Every snapshot request separately authorizes the selected estate, source identities,
session correlations and returned execution resources. Scope discovery does not grant
blanket access. The service must redact facts before returning them, including labels.
`authorization.scopeId` identifies the visibility basis. It is not a permission token.

Snapshot accepts `estate`, ISO `start`, ISO `end`, and optional opaque `after` cursor.
Intervals are half-open, at most 24 hours. The response is a bounded **replacement snapshot**,
including when `after` is supplied. The cursor is scoped to the actor, visibility and estate;
moving live-window bounds must be explicitly supported. No silent cursor reset or omitted
delta masquerading as a full snapshot. State changes or a full refresh create a new snapshot
identity. The browser does not merge snapshots across actors, estates or revisions.

## Snapshot shape

Required top-level properties:

| Field | Meaning |
| --- | --- |
| `contractId` | `estate-execution.v1` |
| `snapshotId`, `asOf`, `cursor` | Immutable snapshot identity, captured cutoff, opaque resume position |
| `authorization` | `{principalId, scopeId, read:true}` verified by the resource owner |
| `estate` | `{id,label,revision}`; revision is an immutable source reference/digest, not a mutable estate number |
| `interval` | Exact echoed ISO `{start,end}` |
| `coverage` | `{complete,through,basis}`; explicit completeness of authorized enumeration, captured watermark and explanation; retain known gaps in `events` and source status |
| `capabilities` | At most 500 `{namespaceId, capabilityId, label, revision}` canonical declarations |
| `relationships` | At most 2,000 `{from,to,admitted,relationshipRef,revision}`; endpoints are JSON `[namespaceId,capabilityId]` keys; only admitted relationships with revision/ref render |
| `sources` | At most 100 `{id,label,state,detail,occurredAt,recordedAt}`; state is connected, disconnected, restricted, not-captured or partial; statuses must cover the requested historical instant |
| `events` | At most 5,000 immutable events below; truncation requires incomplete coverage |

Response limit: 4 MiB, 15-second host timeout. Named absence/refusal returns no fabricated
activity. Any limit exceeded refuses the response. Service-side bounded paging across larger
estates remains a gap; browser paging currently operates within the returned bounded capture.

Every event has a stable `eventId`, `kind`, `occurredAt` and `recordedAt`. Root-bound facts
have both `runId` and `rootExecutionId`. Event kinds:

| Kind | Required semantic evidence |
| --- | --- |
| `admission` | Capability namespace/ID, `admissionRef`, `authorityRevision`, source if captured. Optional `ingress` holds `surface`, `receiptRef`, `authenticatedClientRef`, `classificationBasis`, separately labelled `callerSuppliedLabel`. `rootKind: independent` requires ingress evidence, not missing parent fields. |
| Nested admission | In addition, `parent: {runId,rootExecutionId,invokingCellId,invokingCellExecutionId,evidenceRef}`. The admitted child supplies its own root and admission ref. Partial parent facts remain provenance gaps; no causal edge. |
| `activity` | `evidenceRef` for actual captured activity. This display does not assert continuing liveness after the capture. |
| `return`, `failure` | Own outcome `evidenceRef`. Process exit, idle time and disconnection are not substitutes. A returned result is not necessarily domain success. |
| `testimony` | Actual captured instance evidence reference, with any permitted detail. Not a new instance. |
| `correlation` | `correlationRef`, `evidenceRef`, authorized root identity. It groups executions but creates no call edge. |
| `interaction` | Captured interaction label/ref, optional authorized correlation. Kept separately from capability executions and counts. |
| `gap` | Explicit `state` and `detail`; no forced mapping or terminal inference. |

An execution instance is `(runId,rootExecutionId)`. The canonical capability key is
`[namespaceId,capabilityId]`, never a display name. Count instances admitted in `[start,end)`;
instances already running before the interval are outside this admission-count metric.
If overlap/active-at-instant counts are needed, the owner must add a distinct, defined metric.

Delivery deduplication uses immutable event IDs. Conflicting bytes for one event ID are
withheld and diagnosed. Repeated admissions with the same execution identity/ref do not
increase counts. Conflicting admission identity/authority and terminal facts are held.
No completion, failure or inactivity follows from a missing return.

Playback uses `max(occurredAt,recordedAt)` and clamps to `asOf` and interval end. A late event
cannot appear before capture. Every admission, source status, correlation, interaction and
outcome must honor this availability rule. Rebuilding a prefix handles backward seeks.
Current topology remains explicitly a current declaration scene; this contract does not
recover historical structural scenes or silently combine declaration revisions.

## Execution details and existing service reuse

The client reads the selected owning run's existing `/events?after` pages, validating each
`urn:sda-api:run-event:{runId}:{cursor}` identity and contiguous cursor. A `graph.captured`
marker permits a graph read for that exact root; an unmarked graph cannot illuminate an
earlier instant. Each event is filtered by its captured arrival and semantic completion time.
The UI never reads current run output or status to populate an earlier retained instant.

The current scene reader supplies canonical SVG, semantic hit areas, provider bindings and
navigation. The renderer scopes testimony by the selected root using existing
`scopeExecution`, `buildTraversal`, `renderCircuitViewer` and `createNestedCircuit`.
Current scenes are not historical execution authority. Access denial at run/scene detail
remains a separate named state even when the aggregate was readable.

## Refusals and custody

No configured owner endpoint: 503 `ESTATE_PROJECTION_NOT_CONFIGURED`.
Session expired: 401. Resource denied: 403 `ESTATE_RESTRICTED`. Missing resource: 404.
Resume conflict: 409 `ESTATE_CURSOR_GAP`. Retention expired: 410 `ESTATE_RETENTION_GAP`.
Unavailable owner: 503. Invalid shape/actor/scope/bounds: 502 `ESTATE_READ_UNQUALIFIED`.

Connectivity loss preserves the last authorized snapshot and its cutoff with a disconnected
warning. Authorization denial or an invalid contract clears private evidence. Cursor and
retention failures remain explicit until an explicit refresh requests a new full snapshot.
Known capture gaps must persist in that snapshot. Reconnection grants no invocation authority.

Owner response required: actual declared capability refs/revisions, immutable revision-vector
representation, visibility policy, historical source-state enumeration, cursor lifetime,
late-event policy, retention/paging limits, source attribution provenance, resource invocation
permission and installed readback evidence. This candidate shape may be revised by that
response; no provider or runtime is assumed to implement it today.
