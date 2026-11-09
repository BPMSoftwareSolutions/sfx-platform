# Tool-selection outcome and review of the working-network evidence

**Status:** dated verification and design review, 2026-11-09. Not a governing
revision, acceptance receipt or runtime repair. Both original requests remain
unfulfilled. The estate remains the implementation owner.

The [working-network record](../2026-11-09-ov3-working-network/README.md) establishes
useful operating precedents. The latest native resumptions independently show the
defect in the typed repair: a successful business call can be followed by a model
confidence gate that prevents delivery. Another request cannot reach selection
because its projection exceeds a local character guard. A type-safe control loop
has not established agency merely by rejecting those transitions.

## Exact installed repair and native outcomes

Candidate `ov3-two-turn-route-20261108.1` has digest
`sha256:f5cf2b960f1a7275107c5ddf15a80f3eb05f4cebfe926eb071ec10574e24c309`.
Independent [module readback](readback.json), run
`63dd9488-4279-58f6-58b2-5b8ac4760924`, matches both expected normalized module
digests. This is module identity proof, not full feature acceptance. The exact
read-only query is retained in [readback-input.json](readback-input.json).

| Original request | Native resumption | Observed outcome |
| --- | --- | --- |
| `What's MSFT price today?`, conversation `e80a7608-df81-4020-bbc9-9cd85711a06c` | `737ba2e5-1de1-caf0-90b3-d64a4ed0f219`; 199.438 seconds; new turns 2 and 3 | System One selected `resolve-equity-market-price-evidence-v2` at 0.91 confidence. DeepSeek supplied schema-bound arguments. The capability returned `EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED`. The next System One choice was `REVIEW_RESULT`, confidence 0.18; the 0.8 gate produced `SELECTION_CONFIDENCE_UNQUALIFIED`. No price answer was delivered. |
| Original loop verification, conversation `c70a85e0-72a4-4980-8cb7-f5f74b7fb640` | `1ab0a063-20a1-a0df-d652-49a367d3b97a`; new turn 68 | `SELECTOR_PROJECTION_BUDGET_EXCEEDED`: 24,477 characters against a 24,000-character local guard. No loop inference occurred in the new turn. This is not a measured provider token-limit error. |

Both native executions completed with `CONTINUATION_REQUIRED`. Neither fulfilled
its original objective. Inputs and returned objectives match; prior work and the
accepted verification revision remain retained. See [findings.json](findings.json),
[MSFT input](msft-input.json), [MSFT output](msft-run.json),
[verification input](verification-input.json) and [verification output](verification-run.json).

For MSFT, the actual DeepSeek role was `objective-argument-variation`, with 979
input tokens and 64 output tokens. The reply role was not reached. The dispatch
handoffs narrowed remaining decision fields from 3 to 1 to 0. That establishes
narrowing within this dispatch, not monotonic narrowing across the entire resumed
conversation: the review turn opens another decision. No whole-request narrowing
or SLO attainment is claimed.

## What the historical comparison establishes

The retained offline analyzer was executed on copies of its retained inputs.
Both `a2-invariant-evidence.json` and `a3-not-answered-runs.json` reproduce
byte-for-byte. [reproduction.json](reproduction.json) records the input and output
digests. This review did not independently re-decode the omitted Q06 raw trace
export or repeat its 60,357 chunk digest checks.

The working graph demonstrates generic dispatch, a recurring turn shape,
retained observations and recoverable rejected calls across many capabilities.
Its shortlist was advisory; execution admission remained deterministic. In
particular, 30 runs containing blocked turns still reached `ANSWERED`. These are
concrete reasons to preserve recovery as part of the stable workflow.

The comparison does not establish that System One is inherently the slower
model. In [a2](../2026-11-09-ov3-working-network/outputs/a2-invariant-evidence.json)
`levels.TYPED.recordedCellMsPerTurn`, selection averages 472 ms per executed turn.
Seven SQL orchestration stages average roughly 7.1–9.3 seconds each: compose,
prepare-variation, compose-model, decide, issue, observe and route. Their summed
recorded duration is 57.379 seconds per turn. This locates a substantial cost in
orchestration; it does not identify its underlying lock, query or resource cause,
and summed cell durations are not a separate wall-time measurement.

The median run times of 66.934 seconds and 215.093 seconds describe different
cohorts: 119 working completed LOOP runs versus seven typed completed LOOP runs.
They are not a controlled model benchmark. The typed cohort's 240 retained turns
include conversation history; its 71 native executed turns are the population
used for model-call rates. Those counts must not be interchanged.

Two claims in the historical narrative need narrower wording:

- The typed-loop model calls are not all reply-only. The native MSFT receipt here
  establishes an argument-variation call. A source branch describing the reply
  role cannot classify every call.
- Check `S10.W` proves dispatched capability identity agrees with the retained
  call, 594/594. It does not independently verify every authority, input-schema,
  binding or repeat-admission predicate. The source guards and other observations
  support those separate claims to their stated scope.

Likewise, `ANSWERED` and returning a reply are not independently verified feature
fulfillment. The working cohort's 49 `NO_PROGRESS` outcomes remain real defects.
Counts of added code, throws or hash checks identify inspection targets, not proof
that every check is unnecessary. Records used for installation or audit need not
be read on every turn; records claimed to drive runtime policy do need a consumer.

## Design consequence to carry forward

Preserve the objective, generic dispatch, deterministic execution admission,
actual-result retention and resumable progress. Declare the missing boundary
schemas using the proven paths as evidence. Model choices are proposals; the
execution contract determines their admissible effects.

Low confidence and oversized projections need explicit, bounded recovery routes
that preserve accepted meaning and completed effects: resolve missing evidence,
reduce the selection projection or invoke a declared variation role. They should
not automatically end the objective or retry the same unchanged input. A required
authority or genuinely missing user decision can still justify an explicit hold;
uncertainty cannot grant authority or justify fabricating success.

This finding does not require restoring unrestricted DeepSeek control, banning
System One from turns, weakening source integrity or changing the consumer/API
host/kernel. The existing System One and bounded DeepSeek role requirements remain
governing until explicitly revised. The proposed correction is a generic estate
workflow with progress-producing recovery and measurements of delivery, repeated
work and orchestration cost. No such correction was installed by this review.

The [workload catalogue](../../authoring-workloads.v1.json) keeps the repair OPEN
and links these failed native outcomes. The [evidence manifest](evidence-manifest.json)
binds this retained record; it issues no estate acceptance.
