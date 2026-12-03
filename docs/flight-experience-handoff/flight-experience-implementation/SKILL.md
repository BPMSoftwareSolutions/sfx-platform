---
name: sidefx-flight-experience-implementation
description: Historical, retired 2026-12-03 with the Estate workspace; do not implement. Formerly: Implement SideFX plan review, manual recording, whole-flight monitoring and evaluation inside the existing Estate workspace, using owned semantic contracts and live evidence.
---

# SideFX flight experience implementation

> **Historical — Estate workspace retired (2026-12-03).** The separate Estate workspace at
> `/circuit/estate` and its flight screens were removed. Explorer's [capability console](../../implementation-skills/capability-maintenance/README.md),
> whose estate look draws a run and every nested execution, is the only estate observability
> surface ([product contract](../../sla/product-contract.md#invariants-enforcement-and-evidence)).
> Retained as a design record, not current behavior.

This is the durable repository skill source for flight experience implementation. Estate skill registration and revision pinning remain owner actions; this file does not establish either.

Read `../flight-design-contract.json` for logical operations and `../pm-intake.json` for task requirements. Map logical contracts to registered capabilityRefs before claiming backend readiness. Return any missing capability requirement, owning repository and this skill source to PM intake.

Read the [frontend requirements and backend reconciliation](../frontend-requirements.md) and
the [live-app inspection skill](../../implementation-skills/live-app-inspection/SKILL.md).
The contract JSON retains the dated design requirements; reconcile it with actual installed
owner contracts before implementation. Visual assets in ignored `artifacts/` are supplemental.

## Preserve the product

Load the running desktop and web app and inspect Estate before changing UI. Preserve the current shell/navigation and shared Estate canvas. Add Flight plans and Recordings to Estate's secondary navigation. Reuse the canonical circuit renderer, controls and evidence readers. Extend declaration preload behavior where needed; do not build an alternate circuit renderer.

## Respect ownership

the estate database owns capability semantics. The identity database owns identity, runs and evidence. sfx-dal, its legacy data-access library, is technical debt, and the SFX platform never depends on it. The SFX platform owns UI/delivery. Invoke declared flight capabilities through the API host; the runtime kernel executes them against the identity database. Existing capture retains telemetry. No bespoke flight HTTP API or SDA behavior change is required. A design contract does not authorize cross-repository schema edits or production writes.

The owner's 2026-10-19 correction and [current integration](../../flight-service-integration.md)
supersede the initial Identity Host transport proposal. Extra plan/occurrence identities,
reviews, assessments and task links are enhancements, not first-flight prerequisites.

Sign-in goes through the API host's declared session routes.
The SFX platform no longer packages provider or DAL releases; its `deploy/staging` path retired with
the composite release on 2026-11-01. A local build does not prove hosted readiness.

## Implement the exact start boundary

Frontier saves a scoped current plan first. The frontend reviews its revision and digest. Opening or preloading invokes readers only, not the planned steps. Record calls the declared begin capability and reads back its immutable snapshot through the declared reader.

Use the UI's current sign-in principal. The declared flight capabilities reach the identity database through its service-authenticated provider profiles. The owner's 2026-10-19 direction is to add no new ownership restriction or authorization gate to this delivery; see the current integration document for the service-caller boundary. Use the installed writer's stable agent scope and optional caller recording UUID. Display the revision actually snapshotted; do not claim an atomic reviewed-revision check that the writer does not implement. Reconcile an unknown outcome using the known run or recording ID without automatically resubmitting. Show Recording only after successful readback.

Future OV3 submission uses the same owned plan semantics and does not silently start recording.

## Preserve trace truth

Associate roots through the retained evidence.run.flight_recording_id relationship. Do not group a whole agent's traffic into a flight by timestamp or name. Associate children using actual parent and call-site evidence. Keep ambiguous step mapping unresolved. No new membership publisher or admission context is a prerequisite.

Retain supplied step occurrence IDs; otherwise use ordinal display keys without claiming run-step correspondence. Preloaded declarations have zero executions and no observed-event glow. A declaration link is different from an observed call. Independent roots have no invented causal edges.

Assess deviations against the pinned plan and its declared child scope. Out-of-plan activity is advisory and recording continues. Existing admission policy remains authoritative.

Keep connection, liveness, closure, outcome, coverage, assessment and review separate. Missing or restricted evidence stays unknown. Label current declarations and historical captured scenes distinctly. Never substitute synthetic evidence or database calls when a declared capability fails.

## Evaluation and task linkage

Retain intended plan, observed evidence and agent claim independently. Store machine assessment and human review with their basis, revisions, actor and coverage. Validate evidence meaning; a generic returned event is insufficient verification.

Expose before-state and after-state links separately. Link to task and skill verification through owned task writers. Linking evidence does not mark a task DONE, approve a review or promote automation.

Replay uses the cursor's captured prefix. Later returns cannot leak into earlier states. A current-plan update cannot rewrite a recording snapshot.

## Verification and completion report

Capture before-state evidence and run meaningful repository gates. First-flight acceptance is the saved plan, recording, real estate execution, attached retained run IDs, final claim and planned/observed/claimed UI. Qualify nested calls, advisory differences, evidence drill-down and replay as supported; review persistence and assessment remain separate enhancements.

Prove concurrency, duplicate Record, unknown write result and authorization cases through real signals. Retain separate after-state evidence. Screenshots alone do not satisfy the user's live acceptance.

Return installed capabilityRefs or explicit missing-capability requests, exact skill revision status, owned changes, before/after evidence, gate results and any remaining live acceptance. Never label a proposed contract as deployed.
