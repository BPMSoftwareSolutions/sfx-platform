# Flight experience frontend requirements

> **Historical — Estate workspace retired (2026-12-03).** The separate Estate workspace at
> `/circuit/estate` and its flight screens were removed. Explorer's [capability console](../implementation-skills/capability-maintenance/README.md),
> whose estate look draws a run and every nested execution, is the only estate observability
> surface ([product contract](../sla/product-contract.md#invariants-enforcement-and-evidence)).
> Retained as a design record, not current behavior.

## User workflow

Initially, the Frontier agent saves a plan on the backend. The user reviews that saved
revision in the frontend and clicks **Record**. The frontend invokes declared flight
capabilities through the API host; the runtime kernel executes them and the identity database persists the snapshot. Existing capture
infrastructure retains actual execution evidence.

The owner's 2026-10-19 correction supersedes the original transport proposal and
full-feature prerequisites. See [current integration](../flight-service-integration.md).
The first flight needs plan, Record, attached runs and claim. Reviews, assessments,
task links, richer step identities and atomic reviewed-revision checks are later
enhancements, not prerequisites. No bespoke Identity Host flight API or SDA change
is required. The tables below retain the broader feature direction.

Later, the agent may submit plans through OV3 (`request-capability-from-objective-v3`).
That change to plan submission does not silently replace the human Record action.
Opening a plan, preloading definitions or clicking Record does not execute its capabilities.

## Screens and contracts

All screens extend the existing desktop/web Estate workspace. Add Flight plans and
Recordings in Estate's secondary navigation. Keep the explicit session Default view
switch, per-chip selection, run timings and canonical circuit renderer. Full evidence
drill-down retains Linear and Combined defaults.

| Screen | Required behavior | Logical reads | Logical writes |
| --- | --- | --- | --- |
| FR01 Plan review | Exact saved revision/digest, ordered step occurrences, capability readiness, Record action | R01, R02, R03, R10 | W01 backend plan save, W02 Record |
| FR02 Recording ready | Durable begin receipt, preloaded declarations, zero executions before admissions | R03, R05, R06, R10 | W02 |
| FR03 Flight monitor | Independent root runs and observed children, live trace, step mapping, timings | R03, R05, R06, R07 | W03 host association |
| FR04 Plan difference | Associated unplanned activity visible; recording continues; ambiguous traffic explicit | R03, R05, R06, R07 | W03 |
| FR05 Execution evidence | Existing canonical run/child/cell/provider evidence and return-to-flight context | R07 | W03 supplies membership; inspecting the screen is read-only |
| FR06 Evaluation | Pinned intention, observed execution, agent claim, assessment, human review and separate before/after task evidence | R05, R07, R08, R09, R10 | W04 host closure/claim, W05 assess, W06 review, W07 link evidence; W08 future only |
| FR07 Recordings | Paged history, immutable plan, coverage, retained replay and no future evidence leakage | R02, R04, R05, R06, R07, R09 | W04 supplies lifecycle; browsing is read-only |

The [contract JSON](flight-design-contract.json) specifies each operation's inputs,
outputs, actor/owner boundary, refusals and screen relationships. Writers listed above
can be backend lifecycle operations, not browser buttons.

| Read | Required semantic projection |
| --- | --- |
| R01 plan.current | Scoped current saved plan, revision/digest, steps, attribution and permitted actions |
| R02 plan.revisions | Authorized retained revision/snapshot information without rewriting past recordings |
| R03 plan.preload | Authorized planned capability definitions and scene readiness, with no execution |
| R04 flight.list | Paged recording summaries within principal/resource visibility |
| R05 flight.detail | Immutable plan, actual membership, lifecycle and retained final claim |
| R06 flight.observe | Flight-scoped testimony, observed edges, cursor, coverage/gaps and plan differences |
| R07 execution.evidence | Exact run/root/child identity, receipts/output/timing and scene provenance |
| R08 evaluation.read | Retained assessment with exact plan/evidence/coverage basis |
| R09 review.history | Human review history with actor, basis and evidence links |
| R10 write.status | Reconcile unknown write outcomes before retry |

Writes require authenticated identity and authorized capability results. Record uses
the installed writer's recording UUID and reads back the actual immutable snapshot.
The writer snapshots the current plan; do not claim it atomically checks an earlier
reviewed revision. Request dispatch alone cannot establish a saved recording.

## Backend reconciliation on 2026-10-19

The identity database holds the flight plan and recording tables. Bind services only to what the
API host projects from them; this table records a handoff baseline, not a permanent readiness claim.

The identity database's flight-recording migration 006 was reported installed: nine preflight result
sets, 19 tables and 21 typed procedures, including the explicit-column repair to
`evidence.register_run`, the plan and recording tables and `evidence.run.flight_recording_id`.

| Logical need | Owner procedure available in reported installed schema | Integration still to prove |
| --- | --- | --- |
| W01 Save plan | evidence.upsert_flight_plan | Authenticated host exposure, revision/digest behavior and readback |
| W02 Record | evidence.begin_flight_recording | Declared capability, caller recording UUID and actual snapshot readback |
| W03 Associate run | evidence.attach_run_to_recording | Declared capability and existing run foreign-key association |
| W04 Close and retain claim | evidence.complete_flight_recording | Declared capability and retained claim readback |
| R05 Recording detail | evidence.read_flight_recording | Identity database read, API host projection and SFX platform UI |
| Other proposed operations | Reconcile against these procedures and existing services | No assumption that every logical read/write needs a new procedure or already exists |

Schema installation does not establish hosted readiness. Sign-in goes through the API host's
declared session routes. The SFX platform's former `deploy/staging` build, source pins and
publication scripts retired with the composite release on 2026-11-01. Do not assume a deployed host contains a new generated
assembly until its owner's release evidence shows it.

The UI consumers are `desktop/src/ui/` and `live-circuit/circuit/estate*`.
The estate database owns the declarations, including provider bindings and semantic meaning; the
identity database owns identity, runs and evidence; the SFX platform owns UI/delivery through the API
host only. No kernel change is required for this workflow.

## Retained discrepancy and fresh acceptance

The first owner flight `2A11D16B-806A-4048-9E32-014EAA8E61D2` attaches existing run
`234d0467-9a9d-4a05-a85b-e2b0c0139ef2`. Its Frontier claim says MSFT evidence
resolved. The observed outer objective says `objectiveFulfillment: NOT_ESTABLISHED`,
while the nested equity child resolved. Present both facts with their exact scopes.
A successful child or process exit cannot establish outer objective fulfillment.

This recording was attached after the run completed. It proves the owner
persistence/read surface, not a pre-run controlled flight.

The first live acceptance uses the existing pre-run recording
`F6C69DEC-3EB2-4219-8D31-00050CE92858`: execute its actual plan through the estate,
attach the resulting retained run IDs, save an evidence-backed claim, and inspect
planned/observed/claimed. It does not wait on review or assessment enhancements.

Broader feature qualification additionally includes:

1. Frontier saves a plan. The user reviews its revision and preloads relevant circuits.
2. The user clicks Record before execution and receives a durable snapshot/context.
3. Real independent roots and a nested child appear with explicit identity and step occurrences.
4. An associated capability outside the pinned plan appears as an advisory difference.
   Unassociated estate traffic stays unclassified and recording continues.
5. The user opens separate before-state and after-state evidence, compares the final claim,
   saves a review and links evidence through the task owner without setting DONE implicitly.
6. Reopening retains the plan/review basis. A newer current plan does not rewrite history.
   Replay shows only the captured prefix and discloses a known gap.

Qualify stale revision behavior honestly, duplicate Record, unknown write reconciliation, unauthorized access
and concurrent/ambiguous flight membership. Record automated checks and human live
acceptance separately. Screenshots and replay alone do not satisfy the user's live acceptance.

## Non-negotiable evidence distinctions

One flight may span multiple independent roots. Agent identity, capability name or nearby
timestamps alone cannot establish membership. Children require actual parent/call-site
evidence. Do not draw causal arrows between independent roots.

Repeated uses of a capability retain distinct step occurrence IDs. Preloaded definitions
have zero execution counts. Declared child reachability is not blanket plan permission.
Keep feed connection, run liveness, run outcome, flight closure, capture coverage, machine
assessment and human review separate.

Missing or restricted evidence remains unknown or bounded. A returned correction alone
does not verify the after-state. Historical captured scenes and current declarations
must remain distinguishable. W08 reuse proposals are future work and confer no execution
or publication authority.

## PM implementation handoff

Use the [implementation skill](flight-experience-implementation/SKILL.md) as the durable
`skill_md` source and [PM intake](pm-intake.json) as the proposed task breakdown.
Map logical contracts to actual capabilities and report concrete gaps to their owners.
Keep before-state and after-state evidence independent. Register task/skill bindings
through the applicable owner writers before reporting them as installed.
