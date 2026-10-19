---
name: sidefx-flight-experience-implementation
description: Implement SideFX plan review, manual recording, whole-flight monitoring and evaluation inside the existing Estate workspace, using owned semantic contracts and live evidence.
---

# SideFX flight experience implementation

This is the durable repository skill source for flight experience implementation. Estate skill registration and revision pinning remain owner actions; this file does not establish either.

Read `../flight-design-contract.json` for logical operations and `../pm-intake.json` for task requirements. Map logical contracts to registered capabilityRefs before claiming backend readiness. Return any missing capability requirement, owning repository and this skill source to PM intake.

Read the [frontend requirements and backend reconciliation](../frontend-requirements.md) and
the [live-app inspection skill](../../implementation-skills/live-app-inspection/SKILL.md).
The contract JSON retains the dated design requirements; reconcile it with actual installed
owner contracts before implementation. Visual assets in ignored `artifacts/` are supplemental.

## Preserve the product

Load the running desktop and web app and inspect Estate before changing UI. Preserve the current shell/navigation and shared Estate canvas. Add Flight plans and Recordings to Estate's secondary navigation. Reuse the canonical circuit renderer, controls and evidence readers. Extend declaration preload behavior where needed; do not build an alternate circuit renderer.

## Respect ownership

sfx-embody owns capability semantics. sfx-dal owns identity migrations and regenerated DAL. sfx-platform owns UI/delivery. Circuit Host establishes recording and run membership; Identity Host persists through owned writers; the existing capture worker retains telemetry. Route kernel changes to scenario-driven-architecture. A design contract does not authorize cross-repository schema edits or production writes.

The identity transport lives in sfx-providers at `providers/cli-login/host/LoginHost.csproj`.
Platform packages accepted provider/DAL commits using `deploy/staging/identity-sources.json`
and `deploy/staging/build-identity.mjs`. A local generated DAL build does not prove hosted readiness.

## Implement the exact start boundary

Frontier saves a scoped current plan first. The frontend reviews its revision and digest. Opening or preloading the plan performs reads only. The user's Record action initiates an atomic snapshot through Circuit Host and Identity Host.

Derive the actor from authenticated context. Require the reviewed revision/digest, stable agent scope and an idempotency key. Refuse a stale plan and return its current revision for review. A repeated request with the same payload returns its original result; conflicting key reuse refuses. Reconcile an unknown outcome before retrying. Show Recording only after the durable begin receipt.

Future OV3 submission uses the same owned plan semantics and does not silently start recording.

## Preserve trace truth

Associate roots through explicit host proof. Do not group a whole agent's traffic into a flight by timestamp or name. Associate children using actual parent and call-site evidence. Keep ambiguous membership unresolved.

Retain plan step occurrence IDs, including repeated capabilities. Preloaded declarations have zero executions and no observed-event glow. A declaration link is different from an observed call. Independent roots have no invented causal edges.

Assess deviations against the pinned plan and its declared child scope. Out-of-plan activity is advisory and recording continues. Existing admission policy remains authoritative.

Keep connection, liveness, closure, outcome, coverage, assessment and review separate. Missing or restricted evidence stays unknown. Use historical scene provenance when available and disclose current-definition fallback.

## Evaluation and task linkage

Retain intended plan, observed evidence and agent claim independently. Store machine assessment and human review with their basis, revisions, actor and coverage. Validate evidence meaning; a generic returned event is insufficient verification.

Expose before-state and after-state links separately. Link to task and skill verification through owned task writers. Linking evidence does not mark a task DONE, approve a review or promote automation.

Replay uses the cursor's captured prefix. Later returns cannot leak into earlier states. A current-plan update cannot rewrite a recording snapshot.

## Verification and completion report

Capture before-state evidence of the relevant existing behavior. Run meaningful repository gates, then demonstrate a live flight in the existing desktop/web workspace: saved plan, human Record, independent roots, nested child, advisory deviation, evidence drill-down, review persistence and replay with a known gap.

Prove concurrency, duplicate Record, unknown write result and authorization cases through real signals. Retain separate after-state evidence. Screenshots alone do not satisfy the user's live acceptance.

Return installed capabilityRefs or explicit missing-capability requests, exact skill revision status, owned changes, before/after evidence, gate results and any remaining live acceptance. Never label a proposed contract as deployed.
