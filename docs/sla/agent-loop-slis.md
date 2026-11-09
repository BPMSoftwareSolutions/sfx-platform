# Agent-loop objectives and indicators

**Status:** governing measurement definitions, version 1.0, effective 2026-11-08.
Targets are mirrored in [authoring-objectives.v1.json](authoring-objectives.v1.json).
The [control contract](objective-turn-control.md) defines the required architecture
and open debt `AUT-DEBT-OBJECTIVE-CONTROL-001`. Definition in Git does not establish
estate registration, installed measurement automation or achieved attainment.
Loop-control and progress-integrity requirements apply to every objective-agent
loop, including requests that use existing capabilities without authoring new ones.

## Governing SLOs

| Objective | Good observation / eligible population | Target |
| --- | --- | --- |
| AUT-LOOP-CONTROL-INTEGRITY | Loop attempts with exact state/contract/authority bindings and enforced typed control / all admitted loop attempts | 100%, rolling 30 days; no error budget |
| AUT-LOOP-PROGRESS-INTEGRITY | Issued turn dispositions with evidenced progress or legal retained recovery, wait or continuation / all issued turn dispositions | 100%, rolling 30 days; no error budget |

A control observation is good when deterministic transitions stay within their
declared preconditions; any inferred action comes from the System One role's
admissible action set; generated variation is separately validated; and only
authorized, revision-bound effects dispatch. Rejecting an invalid model output
without effects and taking the declared recovery can satisfy control integrity.
This measures the controller, not a promise that a model never gives a bad answer.

A progress-handling observation is good only with a declared progress predicate
and actual supporting result, or a legal recovery/wait/continuation carrying its
reason, unfinished obligation and next action or external resume condition.
Changing a counter, rewriting a plan or labelling another identical read as
"recovery" does not qualify. An unchanged retry requires a declared transient
retry condition, bounded attempt policy and prior-effect reconciliation.
`NO_PROGRESS` without a retained continuation is bad; a budget stop with a valid
continuation preserves the request but does not count as productive advancement
or fulfillment. A `FULFILLED` disposition additionally requires delivery evidence.

Use `(originalRequestId, workflowRevision, turnId, attemptId)` as the loop-attempt
key. Retries and resumed attempts remain linked to the original request and are
included; duplicate observations of the same attempt count once. Multiple telemetry
events are not multiple turns. Reconcile attempt/disposition exports against run
and checkpoint inventories. Missing records or unidentified attempts make population
coverage incomplete. Open turns remain in the control population and are separately
reported by age; a disposition-only rate must never imply timely completion.
Assign control observations to the window by attempt admission time and progress
observations by first disposition time. Report each observation's assessment time;
late evidence appends a correction without erasing the original assessment.

Group by source, environment, controller/contract revision, role-binding revision
and declared request class. Record PASS, FAIL, UNVERIFIED with reasons and evidence.
Missing proof is not good; incomplete population coverage prevents an attainment
claim. Zero eligible observations is unevaluated. Preserve first observations and
append corrections; never erase a failure after repair. Apply the requirements to
their effective revisions; older runs supply diagnostic comparisons, not retroactive
SLO attainment. The estate owns assessments; the consumer displays published results.

## Diagnostic and performance SLIs

Classify every observation using the [objective and route taxonomy](objective-routing-taxonomy.md).
Report universal invariant coverage and route-specific contract coverage separately.
A fixed transition is not an inference selection; exclude it from the inference-choice
denominator and count any control-model call on that transition as a defect. Retain
its rule, source/candidate/state revisions, validation diagnosis and resulting progress.
Source-provenance rejection and correction outcomes must distinguish contamination
by workflow policy from ambiguous user meaning. Native MSFT and retry failures remain
in their original request cohorts after repair; they cannot become new successful units.

| Indicator | Calculation and interpretation |
| --- | --- |
| Productive advancement | Attempts meeting a predeclared obligation-progress or named-unknown-resolution predicate / all disposed attempts. Report recovery, wait, rejection and no-progress separately. A successful read alone is not evidence of advancement. |
| Repeated selection | Exact previously attempted action/input/relevant-revision signatures selected again / all action proposals; classify justified transient retries separately. Also report rejected repeats and duplicate effects separately. |
| Selection validity | Selections admitted by typed state/identity/contract checks / all inference selections. Include invalid and undecodable outputs. Confidence does not make a selection invalid. |
| Structured-objective coverage | Requests with a retained, validated semantic objective revision and source/criterion/unknown links before downstream selection / requests entering that path. Raw text in a JSON envelope does not qualify. |
| Invariant preservation | Downstream handoffs retaining all established upstream constraints and limiting inference to declared unresolved decisions / all downstream handoffs. Record unauthorized scope expansion and explicit forward revisions separately. |
| Variation reduction | Per obligation and contract revision, record the unresolved decision/field set before and after a stage, the values resolved with evidence, and decisions reopened with their revision authority. Do not compare unlike choice sets as a universal entropy metric or substitute increasing confidence. |
| Outcome-determined success | Invocations judged by the invoked capability's declared outcome contract / all invocations. Report returns that do not name their declared contract, and requests stopped by a confidence threshold, as defects ([owner decision](objective-turn-control.md#outcome-contracts-determine-success)). |
| Evidence reduction | Truncated/oversized results followed by qualified continuation/projection/reduction / all such results. Retain coverage and source references; truncation is not absence. |
| Fulfillment and abandonment | Evidence-backed fulfilled requests, open requests, cancellations and requests ended without valid continuation, against the original admitted cohort. `completed` host runs and zero tool errors are not fulfillment. |
| Request latency | Original admission to evidence-backed fulfillment; report completed p50/p95 with sample size, failures and open-request ages. Do not reset the clock on retry or resume. |
| Turn and recovery latency | Turn start to retained disposition; interruption/failure to first verified continuation. Keep model, execution, queue and owner-wait intervals separate when evidence permits. |
| Work per request | Turns, distinct tools, duplicate reads, model calls and failed/retry attempts per original request. Report fulfilled and unfulfilled cohorts; zero fulfilled requests makes per-fulfilled-unit cost undefined. |
| Model usage and cost | Deduplicated provider receipts by role/model revision: input, output, cached tokens and billed cost where known. Include failed attempts; unknown totals or prices stay unknown. Wall time is not compute cost. |
| Frontier intervention | Requests needing an external assistant/person to author repair implementation or manually coordinate recovery / admitted requests, with intervention kind and attributable usage. Ordinary owner approval/input is separate. |
| Coverage | Enumerated requests/turns with resolved identity, revisions, disposition, timestamps and usage / the corresponding eligible population; publish missing fields and gaps. |

Completion, recovery, agency and efficiency targets remain governed by the existing
explicitly **proposed** `AUT-COMPLETION`, `AUT-RECOVERY`, `AUT-AGENCY` and
`AUT-EFFICIENCY` entries until their class-specific budgets and measurement bindings
are activated. "Minutes" is the delivery aspiration, not an invented measured p95
commitment. The two correctness SLOs above are governing now.

## Structured-objective measurement binding

The [structured-objective amendment](../../tools/estate-engineering/structured-objective/README.md)
adds `analysis.read_objective_contract_indicators_v1` and
[inspection SQL](../../tools/estate-engineering/structured-objective/08-inspect-indicators.sql).
It reads first retained turn observations, recomputes objective bindings and checks
each handoff pair. Missing objective/edge coverage remains uncovered. The local
3 → 1 → 0 fixture result measures unresolved decision fields per decision chain,
not semantic entropy, inference accuracy, fulfillment or rolling-window attainment.
Later turns choose new contributions under the same accepted meaning.

Preserve failed and uncovered attempts. Join identity run/attempt inventory, exact
model-role bindings, semantic assessment and delivery evidence before publishing
attainment; retained turns alone cannot establish denominator coverage. Empty
observations remain unevaluated. The original controller debt stays open until
operational qualification and the original outcome are proven.

## Actual diagnostic baseline

The owner requires simple online price lookups to deliver an answer in **less than
15 seconds** (2026-11-09). Measure ordinary request admission through visible reply;
retain server execution/completion and UI delivery intervals separately. Do not
reset the clock at a later turn or count replaying an old price as a fresh lookup.
The [two native MSFT runs](agent-loop-verifications/2026-11-09-msft-latency/README.md)
took 130.10 and 92.81 seconds to retained completion and both miss that target.
These two observations establish a regression, not a p95 or rolling-window result.
The per-phase state revalidation is to be removed under the owner's correction;
it is not a required SLO-preservation mechanism.

After that removal, [run 036ff7e4](agent-loop-verifications/2026-11-09-msft-latency/after-removal.md)
took 16.26 seconds natively and 21.915 seconds from admission to retained completion.
Its duplicate initial System One call and pre-dispatch artifact invocation are
removed by the maintained [single-selection amendment](../../tools/estate-engineering/single-selection/README.md).
For a fresh one-capability request, measure one initial selection, bounded argument
inference, direct child invocation and outcome delivery. Count the removed calls
as zero; downstream inference owned by the selected child is reported separately.
The prior 21.915-second observation remains a miss. Static subtraction of removed
call time does not establish under-15-second visible delivery or window attainment.

[The retained baseline](agent-loop-baseline-2026-11-08.json) reproduces run
`6f891600-ebec-8848-b8b9-22a780323cce`: **96.117 seconds**, **16 turns**,
**13 executed tool calls**, **two rejected repeats**, and **one schema-resolution
interruption**. The host completed with exit zero; the objective was
`NOT_FULFILLED` and the pursuit ended `NO_PROGRESS`. This is one deliberately
selected failure case, not a representative sample or rolling-window attainment.
Total model usage and full original-request latency are not established by that
run's wall-clock interval. The baseline retains exact calculation rules and source
fields so these observations can be independently inspected.
