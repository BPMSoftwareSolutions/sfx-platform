# Estate Execution Topology: backend and PM handoff

> **Historical — Estate workspace retired (2026-12-03).** The separate Estate workspace at
> `/circuit/estate` and its flight screens were removed. Explorer's [capability console](../implementation-skills/capability-maintenance/README.md),
> whose estate look draws a run and every nested execution, is the only estate observability
> surface ([product contract](../sla/product-contract.md#invariants-enforcement-and-evidence)).
> Retained as a design record, not current behavior.

Prepared 2026-10-14. Proposed project/task: `estate-execution-topology` /
`estate-execution-topology-ui`. These names are intake suggestions, not tracker records.

Staging uses the signed-in Estate API. Live subscribes to its host-wide SSE feed and resumes by cursor and observer instance. Retained reads topology, activity, coverage, provenance and revision once per selection and composes their declared results in the client. These GETs admit zero runs. Every signed-in session can see the host feed; individual run reads remain owner-scoped. Retained activity still needs the new API's execution-fact writer (`dae-api-run-fact-capture`).

The native client was verified against Azure on November 1, 2026 with its actual session, without IPC or route fixtures. It selected `estate:34`, read the observer instance, rendered retained results and issued zero writes. The older binding inventory below records the original implementation. [API contract and signed-in endpoint checks](https://github.com/BPMSoftwareSolutions/sfx-api/issues/2#issuecomment-6558016423)

## Existing services inspected

| Existing implementation | Actual contract / binding | Fit and limitation |
| --- | --- | --- |
| `live-circuit/circuit/circuit-host.json`, `live-store.mjs` | Catalog command `{object: capability, verb: list}` at `GET /api/circuit/v1/capabilities` | Capability catalog. No selected-estate visibility, admitted relationship graph or revision-vector completeness contract. It cannot authorize an estate-wide view. |
| Same files | Declared `read-capability-details`, `capability-details-request.v1` → `capability-details.v1`, `GET /api/circuit/v1/capability-details` | Capability-local declaration/navigation, not estate-wide execution activity. Repository binding confirmed; installed revision and this task's live browser integration are unqualified. |
| Same files | Declared `read-live-scenario-circuit`, `live-scenario-circuit-request.v1` → `live-scenario-circuit.v1`, `GET /api/circuit/v1/scenario` | Reused for selected execution's current declaration and nested circuits. Historical scene recovery is not promised. Reading a circuit does not execute the inspected capability. |
| `run-api.mjs`, `evidence-store.mjs`, `observe-panel.js` | GET `/api/circuit/v1/runs/{runId}/events?after=…`, `/graph?rootExecutionId=…`, `/output`, run status | Existing principal/resource-owned run reads; exact cursor/event identity and nested graph captures. Topology reuses events and graph only. It does not display the latest output/status during earlier playback. A permitted estate aggregate may still receive a run-level refusal. |
| `identity-session.mjs` | GET `/api/circuit/v1/session`, `/session/runs` | Authenticated principal and principal-scoped run attribution. History has no captured ingress surface/classification and is not an estate activity feed. |
| `run-api.mjs` | POST `/api/circuit/v1/runs` with explicit capability observe request | Existing execution transport, separate from reads. Platform validates the session and attributes the run; upstream receives the host credential. This is not proof of per-capability user invoke authorization. No invocation control is added to the estate view until that decision is qualified. |
| `circuit-host.json`, `live-store.mjs` | `analysis.read_provider_details`, `analysis.read_provider_canonical_body`; GET `/api/circuit/v1/provider-inspection` | Current provider declaration reads and digest checks. Provider receipt/response evidence belongs to the selected captured execution, not this declaration. |
| Estate database readers | `analysis.read_capability_details`, `analysis.read_provider_details`, `analysis.read_capability_model_invocations` | Existing C# read slices preserve immutable revision/provenance. Hosted estate topology/activity/browser contracts are not provided by those slices. Generated output must be regenerated. |
| estate database migration `declare-execution-authority-topology-map.sql` | `analysis.fv_execution_altitude_spine` and authority mapping additions | Execution-authority structure within declarations. The name does not establish an authorized estate activity reader or ingress/session feed. No runtime change is justified by that name. |

These are source inspections, not installed-capability readbacks. No new capabilityRef,
version pin, tracker record or skill registration is asserted. No SQL migration, identity
schema, SDA runtime, provider release or staging pin is changed by this implementation.

## Screen/action to semantic operation and owner acceptance

Requirement IDs and proposed capability names below are requests. The owner should reuse
an existing declared contract where it fits, and return its actual reference/revision.
Several requirements may be fulfilled by one projection; this is not one new capability
per screen.

| Requirement / screen action | Semantic operation | Existing declared basis or concrete gap | Owner | Acceptance |
| --- | --- | --- | --- | --- |
| ETO-01 Select estate, inspect topology and declared links | Read visible scopes and a bounded capability/relationship snapshot | Catalog and capability details are partial foundations. **Proposed** `read-estate-execution-topology`: authorize the selected estate, return canonical identities, admitted relationship refs, source revisions, visibility scope and explicit truncation. | estate database meaning/readers; API host projection; SFX platform transport | Two authorized scopes cannot leak into one another. Unadmitted links are absent. Current topology is labelled independently of historical execution authority. |
| ETO-02 Select capability, page distinct instances and consumer counts | Read admissions/activity for interval and source | Run history/events exist. **Gap:** estate-wide instance enumeration, lifecycle and authenticated consumer projection. **Proposed** `read-estate-execution-activity`. | estate database, identity database | Concurrent calls of the same capability count once each by `(runId, rootExecutionId)` and are individually inspectable. Duplicate receipts never inflate counts; partial enumeration stays partial. |
| ETO-03 Open invocation provenance | Read captured ingress, principal attribution, root, actual parent and call site | Existing nested observations carry immediate `parentRootExecutionId`, `invokingCellId` and `invokingCellExecutionId`. **Gap:** authoritative ingress surface/classification and permitted client identity; do not infer from endpoint or caller label. | API host ingress capture, estate database meaning, API host projection | Capture fresh independent calls from at least two surfaces. Retain authenticated attribution and ingress receipts. Child admission plus real parent/call-site evidence creates the only causal edge. |
| ETO-04 Open session activity | Read authorized correlation and independently captured interactions | Principal history includes some session references. **Gap:** estate correlation policy and captured interaction contract. **Proposed** `read-estate-session-activity`, or composition within the activity projection. | estate database, identity database; the SFX platform only captures actual ingress/interaction facts | Same-session independent roots remain independent. Local UI changes create no execution evidence. Caller-supplied context is labelled. Restricted sessions are withheld. |
| ETO-05 Drill estate → capability → execution → cell/provider/receipt → back | Read current scene and exact selected execution evidence | Reuse `read-live-scenario-circuit`, exact run events/graph, current provider inspection. **Gap:** historical scene recovery if needed; don't reconstruct it from current declarations. | SFX platform rendering/transport; runtime kernel evidence; API host projection for historical basis | Linear/Combined defaults and live nested renderer retained. Immediate parent and call site survive. Own receipts isolated. Selection and instant survive round trips. Read count can rise; execution submissions remain zero. |
| ETO-06 Inspect coverage diagnostics | Read captured source status, redactions, unmapped identities, revision gaps and missing returns | Evidence capture status exists per run. **Gap:** estate source/interval coverage, visibility and durable diagnostic projection. May share ETO-02 contract. | API host projection; estate database semantics; the runtime kernel publishes actual capture evidence | Demonstrate disconnected, restricted, not captured, unresolved, revision gap and missing return independently. Missing telemetry never means completed, failed or inactive. |
| ETO-07 Seek retained instant, resume live | Read bounded interval and resumable revisions/cursor | Existing per-run `after` cursor and graph capture markers are reused. **Gap:** authorized estate cursor, retention bounds, late-fact ordering and completeness. | Projection owner; platform resume transport | No future admission, correlation, receipt or outcome appears early. Return to live refreshes authorization and shows gaps. Cursor expiration is explicit and a full refresh doesn't erase historical gaps. |
| ETO-08 Explicit invocation, if later exposed | Invoke selected admitted capability under a current permission decision | Existing POST run transport. **Gap:** explicit resource-level actor invoke eligibility and effect scope, independently demonstrated from read authority. No new invocation invented here. | estate database authority; API host; identity database if policy storage changes | Read-authorized/invoke-denied actor can inspect but cannot invoke. Explicit allowed user action returns actual admission; an unknown response reconciles without automatic resubmission. |
| ETO-09 Attach task before/after evidence and skill | Write using the existing eligible tracker/skill writers, then read back | **Owner resolution required:** actual task/evidence writer and skill registry contracts/pins. Proposed task and skill names are intake metadata only. | PM / estate database; identity database only for demonstrated schema gaps | Distinct before and after references, actual skill revision, task binding and durable write receipts read back. Neither evidence attachment nor a passed UI check marks live acceptance complete. |

## Proposed browser/host integration contract

The October 31 signed-in probe confirmed the estate's topology reader can
authorize scope. The five-run probe used for retained activity is historical
evidence. Desktop views require the workspace backend to serve scope and a
bounded snapshot directly. These reads and an estate-wide live subscription
are pending on the standalone API. [Backend request](https://github.com/BPMSoftwareSolutions/sfx-api/issues/2)

To accept live delivery, subscribe as an authorized user and
observe a separate caller's authorized execution without supplying its run
ID in advance. Verify that the same subscription ceases on revocation.
[HTTP and desktop evidence](../analysis/standalone-api-cutover-2026-10-31.json)

The executable candidate is in `live-circuit/circuit/estate-model.mjs` and
`estate-host.mjs`. It is a platform adapter contract, **not an installed semantic capability**.
Owner registration and Stage A qualification remain necessary. See
[projection-contract.md](projection-contract.md) for fields, bounds and refusal behavior.

Configure `SFX_ESTATE_PROJECTION_ENDPOINT` only to an approved owner service that validates
the forwarded user session and authorizes every resource. HTTPS is required except for
explicit loopback development. The host sends no machine credential, SQL or arbitrary URL
from the browser. The service returns actor-bound, scope-bound data. The UI refreshes the
session and scope before refreshing the snapshot and clears evidence on authorization denial.

The current adapter polls complete bounded replacement snapshots every five seconds while
live, passing the prior opaque `after` cursor. The server must reconcile the moving interval,
report known gaps and retention changes, and return a complete replacement for the requested
window. It must not return deltas disguised as a snapshot. This protocol is unqualified
against a deployed owner service; changing it requires a contract change on both sides.

No estate mutations, telemetry writes or new capability execution occur during inspection.
Do not reactivate the withdrawn hosted `ui-page-landing` path. Provider-based presentation
may replace these packaged host modules after its separate Stage A/Stage B acceptance.

## Skill and PM intake

Proposed skill ID: **`estate-execution-topology-implementation`**. Source:
[estate-execution-topology-implementation/SKILL.md](estate-execution-topology-implementation/SKILL.md).
Use its Markdown body as the proposed `skill_md`; frontmatter supplies the name/description.
The owner assigns the actual revision and PM pins that revision only after readback.

[pm-intake.json](pm-intake.json) supplies proposed task IDs, actual source-declared bindings,
unresolved bindings, owners, dependencies, required outcomes and separate evidence phases.
No estimates, tracker writes, skill installation or installed pins are fabricated.

Before-state evidence: [evidence/before.json](evidence/before.json), captured before edits,
records the source commit, pre-existing working tree and absent estate projection/UI.
After-state evidence: [evidence/after.json](evidence/after.json), with automated results and
precise limits. Browser captures are synthetic qualification, not fresh live acceptance.
The task writer must attach each phase separately with exact revisions and evidence refs.

## Remaining live acceptance

1. Owner reads resolve actual declared capability refs, contract revisions, authorization,
   capture/retention policy and the approved service endpoint. Confirm its installed state.
2. Fresh direct invocations from two authorized surfaces enter the selected estate without
   routing all calls through the Objective Agent. Retain ingress and admission references.
3. Invoke one approved side-effect-safe capability concurrently. Reconcile distinct
   instance counts and inspect every execution. Demonstrate an actual nested call and
   independent same-session roots.
4. Drill to scenario cell, provider/receipt and back, retaining scope, execution and instant.
   Revisions stay explicit. Missing historical scenes remain unavailable.
5. Exercise disconnect/reconnect, revoked access, unresolved identity, revision mismatch,
   missing return and cursor expiry. Do not invent a terminal outcome.
6. Seek retained instants around admissions and outcomes, then return to live with coverage.
   Separately prove permitted reads and explicit invocation authority.
7. Sidney observes a fresh live flow. Record the observation only when it happens. Local
   automated checks and screenshots cannot substitute for this obligation.

No SDA runtime change is requested at this point: existing nested identities and captured
run testimony support the renderer. Request a specific runtime change only after the owner
projection demonstrates a missing runtime fact, with a reproducer and boundary evidence.
