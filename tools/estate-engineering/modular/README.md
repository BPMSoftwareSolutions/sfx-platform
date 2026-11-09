# OV3 authoring altitudes — maintained SQL packet

Status: current operator guide under the
[authoring workload contract](../../../docs/sla/authoring-workloads.md).
Packet revision 2; candidate ov3-typed-loop-20261108.1.

## Current continuation

The owner completed the stage 06 recovery below. The subsequent
[native verification](../../../docs/sla/agent-loop-verifications/2026-11-08-control-verification.json)
reached System One selection inside the typed turn, then failed on SQL session
storage. Continue with the maintained [session-state amendment](../session-state-repair/README.md).
It remains part of this delivery's original completeness obligation. Do not replay
the old controller installation after the amendment changes its revision.

## Original stage 06 recovery

Execute these files separately in the estate database **sidefx**:

1. [06a-reconcile-activation.sql](06a-reconcile-activation.sql) retains the complete
   six-scenario activation document and feature, preserving the two existing summary
   scenarios and the already compiled four-scenario contribution.
2. [06b-bind-activation.sql](06b-bind-activation.sql) advances the matching model
   selections and creates the activation profile for that exact document.
3. [06-activate-workflow.sql](06-activate-workflow.sql) activates the retained native
   document and checks installed feature conformance in one activation transaction.
4. [07-readback.sql](07-readback.sql) independently checks the selected declaration,
   ports, feature, bindings and installed modules.

Do not rerun completed 01–05. [00-progress.sql](00-progress.sql) reports where to
resume. The explicit order is **05 → 06a → 06b → 06 → 07**; do not sort filenames
to select execution order. The manifest also records this order.

The failure was real: the native writer preserves members omitted by a candidate.
The four-scenario candidate omitted two selected summary scenarios, producing
FEATURE_PIN_UNTAGGED=2 and SCENARIO_NOT_IN_FEATURE=2. Null-elimination warnings
preceded the exception but did not cause this mismatch.

The repair preserves existing scenarios, authorities, ports, bound schemas and
earlier retained work. It does not delete members or disable conformance.
The complete activation artifact is a **native document composition**: the original
DSL remains a four-scenario contribution, and the composition records that source
plus the preserved definitions. It is not falsely labelled a six-scenario DSL
compile. See the governing contract for that source-lineage distinction.

## Bounded contributions and recovery

| Unit | Independently retained or installed contribution |
| --- | --- |
| 00 | Read-only progress and next unfinished unit |
| 01 | Feature candidate and content digest |
| 02 | DSL contribution and preservation references |
| 03 | Native compiled contribution and exact document digest |
| 04a | Canonical JSON identity function and source/metadata evidence |
| 04b | Typed controller and inherited explicit permissions |
| 04c | Diagnostic reader and installation evidence |
| 05 | Base model selections and control profile |
| 06a | Complete composition, complete feature and preserved dependency set |
| 06b | Forward model bindings and separate activation profile |
| 06 | Native selection of document/topology/feature and installed conformance |
| 07 | Independent declaration readback; operational qualification remains open |

Each write file owns its transaction and refuses an outer transaction. An incomplete
unit can discard its own writes; it cannot discard earlier successful units.
Identical replay verifies retained work. A conflicting revision is preserved and
requires a forward amendment rather than overwriting its identity.
The new checkpoint is candidate + .activation; the new control profile is
candidate + .activation.1. The original .feature, .source and .compiled checkpoints,
module digests and base profile are unchanged.

If 06 fails, 06a and 06b remain committed. Fix that bounded discrepancy and rerun 06.
If 07 fails, activation remains committed. A progress row is not feature acceptance.
Source UTF-8 hashes remain distinct from SQL Server's stored UTF-16 definition
hashes; first-creation CREATE OR ALTER normalization is accounted for.

## Maintenance

Edit inputs and templates, then regenerate the packet:

    node tools/estate-engineering/modular/build-modular.mjs
    node --test tools/estate-engineering/modular/packet.test.mjs

The generator is offline and has no personal-path dependency or database client.
It reads the governing loop objectives from docs/sla. The SQL is an owner-executed
estate artifact, not part of the platform runtime or release.

To prepare a syntax-only batch for an operator's isolated SQL Server:

    node tools/estate-engineering/modular/prepare-tests.mjs <output-sql-path>

This emits text and executes no SQL. Never use a syntax parse as evidence that
selected estate bindings or operational behavior are qualified. Run the shared
[maintenance checks](../README.md) to validate both original and repair workloads.

The optional prepare-reconciliation-fixture.mjs emits the regression SQL used
against the historical isolated SfxTypedLoopFixture after its 01–05 setup. It
requires that existing fixture; it does not provision a database or connect to one.
Its contracts/ports and conformance writer are test doubles. The ordinary Node
checks and packet generation do not require this fixture.

## Qualification

See [validation.json](validation.json) and the
[evidence index](inputs/evidence/README.md). Earlier sixteen-test results used
compiler/writer doubles and missed additive membership. They remain historical
evidence, not proof of this repair's installation. The revised scripts retain native
document and installed conformance checks. The later owner execution and failed
operational verification are linked above; they do not rewrite these historical
fixture records or establish operational completeness.

The [workload catalogue](../../../docs/sla/authoring-workloads.v1.json) distinguishes
governing preservation/completeness requirements from proposed time budgets. No
telemetry writer, automatic continuation scheduler, OV3 capability registration or
measured SLO attainment is installed by these maintenance changes.
Successful declaration readback does not by itself fulfill the original report
request or close AUT-DEBT-OBJECTIVE-CONTROL-001.
