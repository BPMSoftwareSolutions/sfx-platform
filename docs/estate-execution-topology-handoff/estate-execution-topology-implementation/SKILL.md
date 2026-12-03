---
name: estate-execution-topology-implementation
description: Historical, retired 2026-12-03 with the Estate workspace; do not implement. Formerly: Implement and qualify the SideFX Estate Execution Topology screens, semantic reads, exact execution drill-down and retained playback while preserving ownership, authorization and evidence distinctions.
---

# Estate Execution Topology implementation

> **Historical — Estate workspace retired (2026-12-03).** The separate Estate workspace at
> `/circuit/estate` and its flight screens were removed. Explorer's [capability console](../../implementation-skills/capability-maintenance/README.md),
> whose estate look draws a run and every nested execution, is the only estate observability
> surface ([product contract](../../sla/product-contract.md#invariants-enforcement-and-evidence)).
> Retained as a design record, not current behavior.

This is proposed estate `skill_md` for the Estate Execution Topology task. The owner assigns
the actual skill revision and PM pins it only after registration/readback. This source does
not assert registration or authorize tracker writes. Use the Markdown body for `skill_md`.

Read the target repository's `AGENTS.md`, `docs/semantic-agent-ide-direction.md`, the design
handoff at `artifacts/estate-execution-topology-design-2026-10-14`, and this skill's adjacent
`../frontend-requirements.md` and `../projection-contract.md`. Use the composed slide previews
and selected manifest assets as the visual reference; their identities/counts are illustrative.

Before UI changes, follow the [live-app inspection skill](../../implementation-skills/live-app-inspection/SKILL.md)
and inspect the running desktop and web surfaces. The artifact images are supplemental;
the durable requirements above and the running implementation remain available without them.
For plan review, manual recording and evaluation, also use the
[flight implementation skill](../../flight-experience-handoff/flight-experience-implementation/SKILL.md).

## Implementation sequence

1. Record a task-linked before-state with source commit, existing dirty files, observed behavior
   and missing services. Preserve unrelated edits. Resolve actual existing capabilities/readers
   before proposing new names. Do not convert proposed names into installed `capabilityRef`s.
2. Implement the seven areas: estate topology, capability instances, invocation provenance,
   session context, progressive execution drill-down, coverage diagnostics and live/retained
   intervals. Match SideFX navy/cyan, restrained borders, spacing and original unmodified logo.
   Include keyboard focus, labelled controls, readable diagnostics and narrow-screen layouts.
3. Bind reads to the selected authorized estate and visibility scope. Preserve immutable source
   revisions and captured execution authority separately. Login is necessary; the resource
   owner must independently authorize estate, execution, identity and correlation evidence.
   Refusal removes private data. Read permission never grants invocation permission.
4. Use only admitted/revisioned declared links. An observed call requires a parent execution,
   call-site cell/execution and actual child admission. Session correlation is a grouping with
   no causal arrow. The Objective Agent is one participant among independent consumers.
5. Count distinct `(runId,rootExecutionId)` instances. Declare interval membership, receipt
   deduplication, late-event availability, bounds and completeness. Missing return or disconnected
   capture never means failure/completion/inactivity. Unresolved identities and revision gaps
   stay explicit. Local navigation and external-only activity do not illuminate circuits.
6. Reuse `circuit-viewer.js`, `nested-circuit.js`, `nested-execution.js` and existing run services.
   Preserve Linear/Combined defaults and immediate parent/call-site identity. Inspection never
   starts a new execution. Keep capability, execution, cell and interval/cursor in navigation.
   Label current declaration scenes and unavailable historical scenes; do not borrow another
   run's evidence to fill gaps.
7. Filter all playback facts, including admissions, outcomes, source status and correlation, by
   their captured availability instant. Backward seek rebuilds the prefix. Current run output,
   final graphs without capture markers, or later returns cannot populate earlier playback.
   Resume live via the owner cursor, refreshed authorization and explicit coverage/gaps.
8. For concrete gaps, update the requirement-to-binding/owner/acceptance map and PM metadata.
   the estate database owns meaning/readers through migration pairs; the API host projects them; the
   identity database owns identity, runs and evidence; the runtime kernel returns provider evidence;
   the SFX platform owns UI and depends only on the API host. Request SDA changes only with a reproducer
   proving a missing runtime behavior. Never reactivate withdrawn hosted `ui-page-landing`.

## Verification and handoff

Run meaningful model and browser checks for concurrent instances, duplicate/reordered/late
receipts, actual nested identities, independent same-session roots, no future evidence,
access denial/revocation, disconnection, unresolved identities, missing returns and return
navigation. Verify inspection emits no execution/write request. Run applicable offline release
gates and preserve their failure signals. Keep missing dependencies and deployed qualification
separate from local synthetic tests. Fixtures must be explicitly isolated and labelled.

Supply PM-ready task metadata with actual versus proposed bindings, owner, dependencies,
required outcome, this skill source and separate before/after evidence requirements. Write
and read back tracker/skill bindings only under the applicable owner writer and authorization;
otherwise report them as prepared, not installed. Do not invent estimates, skill pins or receipts.

Final acceptance needs fresh independent invocations from at least two captured surfaces,
concurrent instances individually inspected, a real nested call plus independent same-session
roots, complete drill-down and back, honest diagnostic states, retained playback and return
to live, and separate proof of read/invoke authority. Sidney must observe a fresh live flow.
Keep user observation pending until it actually happens; automation/screenshots support it.
Retain separate task-linked before-state and after-state evidence with exact source revisions,
run/admission references, test scope, remaining gaps and the recorded observation status.
