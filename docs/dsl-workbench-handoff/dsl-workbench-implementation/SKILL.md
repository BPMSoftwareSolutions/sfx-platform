---
name: dsl-workbench-implementation
description: Implement the SideFX DSL Workbench source, document, circuit and verification views using declared semantic services, with task-linked before-state and after-state evidence. Use for the frontend integration of dsl-workbench-verification.
---

# DSL Workbench implementation

This is proposed estate skill Markdown for PM registration. It does not establish an
installed skill revision or grant authority to change estate definitions.

## Start from the screen contract

Read [the frontend requirements](../frontend-requirements.md), especially WB-01 through
WB-07. Resolve each requirement to a declared read, invocation or writer and record its
actual contract, owner and readiness. Request missing behavior from its owner with a
concrete input, expected projection/outcome and observed gap. Existing operations should
be reused when they satisfy the requirement.

Inspect the current platform and provider delivery boundaries before choosing the
implementation location. Use the established UI/session/transport components. Capability
meaning belongs to sfx-embody; typed DAL/projection changes belong to sfx-dal; missing
runtime behavior needs an evidenced SDA request. Follow repository instructions.

## Preserve identity across views

Keep source, compiled document, deployed document, circuit and evidence selections joined
by explicit capability references and revision/digest values. Show whether source is the
original authoring input or a later re-expression. If source bytes or historical documents
are absent, display that absence. Do not reconstruct text and label it original.

Distinguish candidate compilation from deployment. Reuse `compile-capability-dsl` and
`assess-capability-dsl-parity` through their declared contracts; add no unsupported input
fields. If historical parity or digest-guarded comparison is needed, obtain its backend
contract before enabling that interaction. Discard stale asynchronous responses when the
selection changes, while preserving retained results under their actual identities.

## Render verification without changing its meaning

Render authoritative verdicts and per-probe results. Separate run lifecycle from verdict:
completion is not proof of conformance. Preserve PARITY, DRIFT, NOT_COMPILED and NO_DOCUMENT
as defined, with exact differing paths, diagnostic lines and comparison scope. Show the
assessor/normalization revision and disclose incomplete or truncated differences.

Keep parity distinct from broader behavioral verification. Expose uncovered requirements
and declared DSL expressibility limits; a passing subset does not establish full coverage.
Do not recompute or relax normalization rules in the browser to make a comparison pass.

Launch only a selected, authorized declared verification operation with explicit subject
and suite revisions. Respect its effect scope and correlation/reconciliation contract.
Follow its actual receipt, run and event stream. Never execute migration scripts from the
UI or start another run merely because a retained result is missing.

## Keep both verification phases accessible

Give before-state and after-state their own links, revision/digest context, run identity,
suite/assessor revision, verdict and evidence availability. Compare them only on a stated
basis; disclose changed suites or incomparable revisions. Preserve an unavailable baseline
as unavailable rather than substituting a newer successful run.

Attach evidence to tasks through the resolved authorized writer with its concurrency and
idempotency guards. Read back the confirmed association and receipt. Preserve earlier
evidence associations; attaching evidence does not automatically complete the task.

## Integrate the existing live circuit

Reuse the circuit renderer and observation services. Preserve root, parent, call-site and
child execution identity and filter evidence to the selected invocation. Keep Linear and
Combined as defaults. Child inspection follows the owning run without starting a new run.
Label current declaration scenes as current when historical scene recovery is unavailable.

## Deliver and verify the experience

Use existing authenticated transport and per-resource access checks. Keep pending, empty,
refused, expired-session, stale-revision and unavailable-evidence states actionable. Do not
expose private database paths or browser credentials. Provide keyboard navigation between
tabs, diagnostics and evidence; preserve readable source and differences at narrow widths.

Run meaningful checks for selection identity, stale responses, verdict fidelity, missing
evidence, authorization, diagnostics and before/after navigation. Retain the exact input,
revision, run and result references used. Demonstrate a fresh user-observed Workbench
flow and compare its evidence references with the CLI/deck consumers where available.

Return to PM: implemented requirement IDs, actual capability/contract bindings, remaining
owner gaps, skill revision used, task-level before/after evidence, test results and live
acceptance status. Distinguish automated verification from user observation.
