# Evidence scope

Status: supporting evidence under the [authoring workload contract](../../../../../docs/sla/authoring-workloads.md).

| Evidence | Origin | What it establishes |
| --- | --- | --- |
| ../compile-result.json | Native run 626dff75-3384-402b-d8a2-5c0a8cd31764 | The original four-scenario DSL compiled; not installation |
| ../feature-check-result.json | Native run 2ab3fffd-6bcb-58c1-bfac-ebdb49d6f3b9 | Candidate document conformance; not selected membership conformance |
| ov3-loop-drift-check.json | Native run b576b7c8-4fba-be38-40f2-cc548dfcf9f0 | The selected capability contains two scenarios absent from the candidate feature |
| ov3-declare-capability-document.json | Source readback 5adcd7bb-20fe-0e30-f90c-5e3115f7250a | Native writer adds/updates declared members; omission does not remove existing members |
| deterministic-scenario.json | Readback 7dfb1b6a-d58b-e04b-2886-258ea440f68d | Exact preserved deterministic-summary identity, prose and revision |
| model-scenario.json | Readback 21598ad9-c7fe-0310-70c9-287960fa1300 | Exact preserved model-summary identity, prose and revision |
| deterministic-authority.json | Readback c3292f60-480a-1566-2210-8f24756586aa | Preserved deterministic-summary operations, including external invocation |
| model-authority.json | Readback 6bd774d3-a4a6-9633-1c68-54ff43d80013 | Preserved model-summary operations, including external invocations |
| ov3-carry-transformations.json | Readback d6ba595d-1157-7658-07ea-fd2eb1914bfe | Native transformation carry behavior |
| prior-fixture-compile.json | Synthetic local compiler fixture | Test input only; feature pin was patched into a recorded document |
| prior-fixture-test-results.txt, prior-fixture-validation-results.txt | Previous isolated SQL fixture | Sixteen historical orchestration checks using compiler/writer doubles; missed additive selected membership |

The owner reported stage 06 failing with
CAPABILITY_FROM_DSL_FEATURE_DRIFT: FEATURE_PIN_UNTAGGED=2; SCENARIO_NOT_IN_FEATURE=2.
The aggregate-null warnings preceding it are not the exception.

Revision 2 also executed the generated 06a and 06b SQL in the historical isolated
fixture. Five checks covered failure preservation, six-scenario composition,
replay without duplicate content, preservation of the base profile, and idempotent
forward binding. The schemas/ports and conformance boundary were fixture doubles;
this establishes those SQL orchestration paths, not native estate activation.
The fixture generator is retained as prepare-reconciliation-fixture.mjs at the
packet root, with its prerequisite documented there.

Revision 2 introduces a separately retained six-scenario native document
composition. The native document checker runs in 06a and the installed checker runs
in 06. No historical observation above is relabelled as successful execution of
those revised scripts. Local static regression and syntax checks have their own
qualification record. Operational fulfillment and rolling SLO attainment remain
separate.
