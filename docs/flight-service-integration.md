# Flight implementation and owner integration

The shared Estate consumer implements Flight plans, Recordings, plan review,
explicit Record, declaration preload, the whole-flight monitor, advisory plan
differences, canonical execution drill-down, evaluation and retained replay.
The desktop shell and web masthead continue to wrap the same content.
The small expander at the upper-right of the canvas enters full screen with its
zoom, pan and Default view controls. The same button or Escape exits. The canvas
stays mounted while live receipts arrive; expansion does not reset its camera.

This is **not deployed flight readiness**. The installed five DAL procedures are
not yet exposed by the pinned Identity Host. No database access was added to the
platform. No production fixture or local persistence fallback exists.

## Baseline inspected on 2026-10-19

- Running source desktop: SideFX Agent IDE, remote staging endpoint, Estate canvas,
  explicit Default view switch and existing primary rail. Native inspection used
  the returned Electron window identity. No capability was invoked.
- Running web: staging `/circuit/estate`, signed-in remote event feed, existing
  Estate/Sessions/Coverage/Intervals/Explorer navigation. No flight views existed.
- Platform baseline: `e45c7f7`; durable handoff documentation: `506a50c`.
- Pinned provider source: `e3aad0e3ff90a5c37dacdfe77bab309b8d4a8f4e`.
- Pinned DAL source: `82ebd0b8442541879ef20ac82de3f6f9f14837cd`.
- Local DAL HEAD `602f2fa` is known on origin/main, but migration 006, flight
  procedures and generated flight types were **uncommitted** at inspection.
- No flight HTTP handler was present in
  `sfx-providers/providers/cli-login/host`. Pins were not advanced to unrelated
  commits or uncommitted assemblies.

The existing recording `2A11D16B-806A-4048-9E32-014EAA8E61D2` remains a
retrospective persistence example. Its run `234d0467-9a9d-4a05-a85b-e2b0c0139ef2`
does not prove Record-before-execution. Its outer `NOT_ESTABLISHED` and resolved
child must remain separate from the agent's claim.

## Consumer transport proposal requiring owner implementation

Circuit Host exposes `/api/circuit/v1/flights/<operation>` and forwards to the
private Identity Host `/evidence/v1/flights/<operation>` with its existing service
credential and the authenticated session. The owner derives the principal from
that session, authorizes every resource and uses generated DAL/owned writers.
The browser cannot supply actor or run membership. There is no public association
writer. The desktop forwards only the three explicitly allowed human writes.

Every successful response has this envelope:

```json
{
  "contractId": "flight-service.v1",
  "principalId": "authenticated principal",
  "operation": "plan.current",
  "data": {}
}
```

`GET capabilities` returns `operations`, the exact operations available to the
caller. Unsupported service returns an unavailable state; it must never advertise
an unimplemented writer. `reviewFixture: true` is reserved for isolated synthetic
qualification and displays a persistent label.

| Operation | Input | Required data |
| --- | --- | --- |
| GET plan.current | agentId | planId, agentId, revision (integer), digest, objective, savedAt, savedBy, permittedActions, steps |
| GET plan.revisions | planId | revisions: authorized complete plan snapshots, nextCursor |
| GET flight.list | agentId?, cursor?, limit=30 | flights: summaries with flightId, objective, planRevision, startedAt, closedAt, closureReason, coverage; nextCursor |
| GET flight.detail | flightId | flightId, immutable planSnapshot, startedAt, recordedBy, closedAt?, memberships, coverage, claim?, outputs? |
| GET flight.observe | flightId | snapshot: existing authorized `estate-execution.v1` projection of retained flight receipts; no duplicated telemetry storage |
| GET evaluation.read | flightId | revision, ruleVersion, exact evidence basis, assessments, beforeRefs, afterRefs |
| GET review.history | flightId | revision, reviews including actor and basis, taskLinks |
| GET write.status | operationId, idempotencyKey | status (committed/refused/unknown), receipt when committed |
| POST flight.record | planId, agentId, reviewedPlanRevision, reviewedPlanDigest | durable receipt, flightId, snapshotRevision, snapshotDigest, startedAt, recordedBy, recordingContextRef |
| POST review.save | flightId, planSnapshotDigest, captureWatermark, evaluationRevision, expectedRevision, finding, reason, beforeRefs, afterRefs | durable receipt; immutable human review revision |
| POST task.linkEvidence | same flight/evidence basis, taskId, reviewRevision, beforeRefs, afterRefs | durable receipt; no task completion or approval |

Every write carries an `Idempotency-Key`; the host passes it to the owner as
`idempotencyKey`. Receipt fields are `operation`, `idempotencyKey`, `status:
"committed"`, `receiptId`. Record additionally echoes planId/agentId and the exact
snapshot revision/digest. Only that receipt changes the UI into a recording.
Transport failure leaves a pending operation in the principal-scoped browser
session. The UI reconciles it through write.status without resubmitting.

Each plan step requires a distinct `occurrenceId`, capabilityId, namespaceId and
optional purpose/repeat/allowedChildren. An allowed child entry has an explicit
capabilityId and namespaceId. Repeated capability names do not establish occurrence
mapping. An unmapped associated execution is displayed with its candidate steps.

Each membership requires flightId, runId, receiptId and recordedAt, with optional
rootExecutionId and stepOccurrenceId. Whole-run association must be established
by the host. Root-only association extends only through observed parent/call-site
admission evidence, never namespace, agent identity or time proximity.

Existing `/events` remains the live execution source. On a durable association,
Circuit Host must publish an `observation` with
`payload.observationType: "flight-membership.v1"` and `payload.flightId` on that
authenticated feed. The consumer then reads authorized
membership through flight.detail. Ordinary execution traffic never becomes a
membership signal. Retained flight.observe supplies older testimony using the
existing capture material. Capture gaps remain explicit during replay.

## Concrete owner requests

These are proposed requirements; **capabilityRef: null** for every unregistered
operation. `skill_md` is the body of
[the durable flight implementation skill](flight-experience-handoff/flight-experience-implementation/SKILL.md).
No PM task, skill registration or pinned revision is claimed.

1. **sfx-dal — atomic reviewed-plan recording.** Current begin_flight_recording
   takes principal, agent and optional flight ID only. Add expected reviewed
   revision/digest validation inside the same transaction that snapshots the
   plan. Retain scoped idempotency payload and receipt, reject conflicting key
   reuse, and supply unknown-write reconciliation. Add authorized current/list
   projections and revision/review retention required above through migrations
   and regenerate DAL. Commit and obtain accepted CI before supplying pins.
2. **sfx-providers — Identity Host adapter.** Implement the authenticated transport
   above using the generated DAL. Advertise only supported operations; authorize
   plan, recording, run and evidence separately. Keep context/membership writes
   internal. Return explicit stale/denied/unavailable failures. Persist reviews
   through owned writers; do not accept actor claims from browser bodies.
3. **Circuit Host/SDA owners — admission context.** Define the host-issued recording
   context carried by actual admissions from independent roots. Validate ownership
   and concurrent flight membership. Integrate association into admitted-run
   custody, and publish the membership notification. No capability is invoked by
   plan reads or Record. Any SDA change is requested from SDA ownership.
4. **sfx-embody and project owner — assessment and evidence links.** Register actual
   semantic assessment, review and task-evidence capabilities, with exact plan,
   claim, rule and capture basis. Return before/after evidence separately. A
   returned correction does not establish verification. Evidence linking must
   not set DONE, approve a review, or promote automation. W08 remains future scope.

Before-state: installed procedure signatures, absent host handlers, pinned source
SHAs and the real retrospective mismatch above. After-state acceptance must retain
actual plan revision/digest, Record receipt, admitted run and association IDs,
before/after evidence, review and task-link receipts, capture watermark/gap and
exact accepted provider/DAL pins. The schema and the host are independent gates.

## Verification and local entry points

Run `node live-circuit/circuit/verify-flight.mjs`, then
`node tools/live-circuit/verify-flight-browser.mjs` and its `--desktop` variant.
They use an isolated synthetic HTTP owner, actual Circuit Host and shared UI.
Generated screenshots are under `artifacts/flight-qualification/{web,desktop}`.
These checks do not establish a hosted capability or Sidney's live observation.

Local checks passed on 2026-10-19:

- Flight browser qualification in Chrome and native Electron on Windows: read-only
  preload, one durable Record after a double click, stale revision refusal,
  explicit membership notification over actual observer SSE, nested and independent
  roots, advisory differences, canonical drill-down, prefix replay, gap display,
  review readback and task linkage. The persistence owner and receipts were synthetic.
- Fullscreen on web and desktop: expand, exit button, Escape, preserved manual zoom,
  Fit and default-view controls, and a membership update while expanded. The playback
  slider also retains keyboard focus while its prefix updates.
- Existing Estate live-stream browser checks on web and desktop: actual observer
  SSE, live fullscreen preservation, parent/child phases, chip toggle, camera and
  session default, timing, short runs and replay. No live database reader calls.
- Flight model/client/facade, Estate execution, identity-session, run-api and release
  policy gates; live Estate model/parser; desktop host policy checks including
  same-origin fullscreen permission and denial of other renderer permissions.

Screenshots include `01-plan-review.png`, `01b-fullscreen.png`,
`03-flight-monitor.png`, `04-prefix-and-gap.png`, `05-evaluation.png`,
`05b-canonical-evidence.png` and `06-recordings.png` for each platform. Browser
and native tests are wired into existing qualification jobs; no additional workflow
or release was dispatched for this implementation. No Mac native qualification is
claimed by the Windows run.

Source UI route: `/circuit/estate?screen=flight-plans`; recording history:
`/circuit/estate?screen=recordings`. Use the documented source desktop launcher
with the intended remote endpoint. Until the owned host is deployed, these routes
accurately report service unavailability rather than create local recordings.

Release readiness remains pending: accepted owner commits, hosted contract checks,
real pre-run multiple-root/nested/advisory flight, stale/duplicate/concurrent/
unauthorized cases, review/evidence-link readback, retained replay with gap, and
**Sidney's actual live observation**. Do not trigger a release or mark this whole
workflow accepted based on the synthetic screenshots.
