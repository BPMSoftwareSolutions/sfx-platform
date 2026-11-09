# Entry repair verified; routing and MSFT delivery remain unfulfilled

**Status: retained native verification, 2026-11-08 (America/New_York).** Run/evidence
timestamps below are UTC. This is evidence under the [objective-turn contract](../objective-turn-control.md),
not a new SLA target, estate acceptance receipt or rolling-window attainment claim.
[Machine evidence map](2026-11-08-entry-recovery-verification.json).

The owner executed the entry-recovery amendment. Read run
`e970596f-f101-6b9a-4c1f-0ba53696a89e` independently matched all nine relevant
procedure/function definitions and selected profile `2026-11-08.4`. The resumed
verification is `f1ce05ef-5047-40a2-9768-204db8bd6d3d`, under the original conversation
`c70a85e0-72a4-4980-8cb7-f5f74b7fb640`. Its original objective was not rewritten.
This readback does not newly prove every identity binding or feature criterion.

## What the native execution proves

| Requested claim | Observation | Result and limit |
| --- | --- | --- |
| Objective stays intact | Original UTF-16LE source digest matches the accepted contract; turn 37 retains meaning revision `sha256:a10ee49e4efbbee48139e6a8f4c0b4f3c6fde1e84a5901960a6525365a6a85ec`. Prior turns remain retained. | Source and accepted revision preserved. Semantic faithfulness also has an actual System One review, not a universal accuracy guarantee. |
| System One drives routing | Native entry router is `jev-1.14.0`. Turn 37 chooses `ADMIT_OBJECTIVE` at .85 confidence. Turn 38's business selection is rejected by the provider. | Entry routing and semantic review proven; successful business-route selection/dispatch unproved. |
| DeepSeek handles bounded variability | Turn 36 executes `objective-entry-variation`, `deepseek/deepseek-flash`, HTTP 200, 3,520 input and 1,895 output tokens. It produces a correction candidate; validation and System One review follow separately. | Bounded entry correction observed. Downstream argument/reply execution has not been proved. |
| Variability decreases downstream | Accepted meaning fixes request, principal and meaning revision. The retained root scope contains `obligation`, `action`, `arguments`. | No completed selection/dispatch handoff edges in the captured observations; full 3 → 1 → 0 narrowing remains unverified. |

Sources: [retained turns](2026-11-08-entry-recovery-resumed/latest-output.json),
[hash checks](2026-11-08-entry-recovery-resumed/objective-integrity.json), and
[module/profile readback](2026-11-08-entry-recovery-resumed/readback-output.json).

The source-provenance/retry contribution now has positive native evidence:
turn 36 takes `VALIDATION_CORRECTION_REQUIRED`, preserves the failed candidate's
lineage, receives a corrected candidate, passes the unchanged provenance validator
and reaches `REVIEW`. Turn 37's separate System One review accepts it. This preserves
completed work and does not bypass semantic or business admission.

## Newly exposed routing failure

Turn 38 returns a real `system-one-answers.v1` receipt:

```text
status: CONTEXT_EXCEEDED
httpStatus: 400
detail: {"detail":{"error_type":"max_tokens_exceeded"}}
answers: null
```

The controller then records `OBJECTIVE_OBLIGATION_NOT_ADMITTED`, masking the primary
provider rejection. It has no selected business action and retains only the root
handoff. A missing obligation in a failed provider response is not evidence that the
accepted objective has no obligations. The retained contract has them.

The next estate contribution is to honor the selected inference request/budget
contract, project or paginate retained evidence before selection, preserve the
primary failure reason, and take a declared recovery/continuation edge. Do not repeat
the same rejected inference or reinterpret the accepted objective. The error name
alone does not identify the exact exceeded provider budget; obtain the actual
request/budget evidence before claiming a precise capacity or token-limit value.

## MSFT was resumed twice and was not delivered

Both submissions preserve conversation `e80a7608-df81-4020-bbc9-9cd85711a06c` and
the exact objective, `What's MSFT price today?`.

| Run | Actual failure | Evidence |
| --- | --- | --- |
| `709daa0e-d0d9-8310-396e-3b5b99c41f7f` | Compose fails after about 30.2 seconds with `Lock request time out period exceeded.` | [Event 120](2026-11-08-entry-recovery-resumed/msft-events.json) |
| `b226f405-52f5-e0a0-d998-cc02cd7377a7` | Same compose failure after about 30.1 seconds on the retained retry. | [Event 120](2026-11-08-entry-recovery-resumed/msft-retry-events.json) |

The front-door System One receipt ranks `resolve-equity-market-price-evidence-v2`.
Neither execution reaches that capability. These failures do not prove the price
provider is unavailable and do not prove that today's market data was retrieved.
No current price or successful delivery is claimed.

A later [wait snapshot](2026-11-08-entry-recovery-resumed/wait-read-output.json)
shows no blocked request at that instant. It does not establish the earlier blocker,
its transaction/resource identity or a permanent absence of contention. Resolve that
specific lock/isolation failure before another unchanged retry.

## System One's independent evidence assessment

Run `c8d3e97e-742c-756f-f903-3bbb60423463` successfully analyzed the bounded evidence
through `ask-system-one`: 7,561 input tokens and 295 output tokens. Its
[actual response](2026-11-08-entry-recovery-resumed/system-one-assessment-output.json)
classifies the objective as preserved/accepted, routing proof as entry/review only,
DeepSeek execution as entry only, and downstream narrowing as not reached. It
identifies routing budget/recovery and isolation as the next contribution.
The lower-confidence assessments remain interpretation, not acceptance authority.
This also demonstrates that System One is not universally unavailable: the bounded
assessment succeeded while the business-selection request was rejected.

## Continuation and coverage

The last captured published state for verification run
`f1ce05ef-5047-40a2-9768-204db8bd6d3d` confirms its admission but supplies no terminal
run document. Do not claim it completed, failed or was cancelled from that absence.
Reconcile that run before admitting another verification execution. The accepted
meaning and native turns are already retained independently of the local client wait.

The original input, accepted revision, failed attempts and unfinished obligations
remain linked in the [workload catalogue](../authoring-workloads.v1.json). Resume from
accepted meaning after the required forward correction, not from fresh interpretation.
Keep the two MSFT failures and original question. No installation was performed in
this verification turn, and no new successful SLO denominator unit is created.

These are selected retained observations, not complete run/attempt population
coverage. Installation, entry repair, business routing, model-role execution,
narrowing and original delivery are separate claims. The first two cannot close
the remaining claims.
