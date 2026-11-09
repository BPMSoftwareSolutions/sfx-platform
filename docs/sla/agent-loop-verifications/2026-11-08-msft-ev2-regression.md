# MSFT / EV2 regression: restore the two-turn route first

**Status:** retained diagnostic evidence and repair acceptance criteria, 2026-11-08
(America/New_York). Evidence timestamps are UTC, including observations on November 9.
This analysis supports the [objective-turn contract](../objective-turn-control.md) and
[agent-loop SLIs](../agent-loop-slis.md). It is not an installation, acceptance receipt,
complete-population success rate or new rolling-window SLO result.

## First obligation: stop inflating a simple lookup into control turns

The owner's priority is the two-turn regression. For an unambiguous price request
whose existing route and required inputs resolve, the expected successful behavior is:

1. Select the admitted EV2 route, bind and validate the stock symbol/region, and execute it.
2. Read its actual result and answer with the observed price, currency, source, quote time
   and market state.

This is an observed baseline, not a hypothetical optimization. The retained history
contains **38 successful MSFT price lookups, every one with two recorded objective
turns: CALL EV2, then ANSWER**. Thirty use exactly `What's MSFT price today?`; eight
vary punctuation or wording. No returned row uses exactly `What's MSFT market price
today?`. That wording denotes the same lookup family, but it is not relabelled as
the literal text of an old run.

The canonical capability actually executed is `resolve-equity-market-price-evidence-v2`
(EV2). Its input in the detailed successful trace is:

```json
{
  "contractId": "live-equity-price-request.v1",
  "payload": { "symbol": "MSFT", "region": "US" }
}
```

The new controller consumes objective turns on entry interpretation, interpretation
review and other CONTROL records before the first business operation. The initial
MSFT failure even asked the selector whether to start the required interpretation,
then rejected its .70 confidence against a .80 gate. These are controller-created
obstacles to a known route. The later entry amendment removed that unnecessary first
confidence gate, but it did not prove restoration of the two-turn lookup.

**Repair acceptance:** an equivalent unambiguous lookup must complete with the same
CALL → ANSWER turn pattern, one EV2 business invocation, and no extra CONTROL-only
iterations. Run this through OV3's ordinary natural-language entry. Calling EV2 directly
from an operator client does not prove the OV3 repair. Do not hide extra iterations
by renumbering them or excluding them from measurements. Model calls and fixed graph
steps within a turn remain separately visible and budgeted.

Unresolved input ambiguity or an actual provider failure needs a truthful typed
disposition and retained continuation. It does not justify repeating successful route
discovery or counting a failed attempt as a successful two-turn lookup. This criterion
is for the bounded existing-route lookup class, not every multi-step engineering task.

## What previously worked

[Identity query Q03](2026-11-08-msft-ev2-regression/03-identity-msft.sql) returned 46
OV3 outputs mentioning MSFT since October 8. Thirty-nine are simple price questions:
38 historical successes between October 22 and November 5, and the November 8 entry
failure. Seven report/recovery objectives are excluded from the lookup cohort.

| Measured successful-run property | Observation |
| --- | --- |
| Objective turns | 2 in all 38 |
| Business route | EV2 in all 38 |
| Child result | `EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED` |
| Minimum / median / mean duration | 8.235 / 31.963 / 30.940 seconds |
| p95, nearest-rank / maximum | 48.968 / 74.971 seconds |
| Time basis | Native run start to run end, excluding later CLI waits and readback lag |

The [retained rows](2026-11-08-msft-ev2-regression/03-readback.json) name every run,
objective, timestamp and turn. The [calculation](2026-11-08-msft-ev2-regression/calculate.mjs)
reproduces the [metrics](2026-11-08-msft-ev2-regression/metrics.json).

The query requires an objective-bearing output, so it cannot count failed runs with
no such output. The two current SQL-lock failures are added separately below. These
38 historical successes are not a claim of 100% historical availability.

### Detailed native success: November 2

Run [`97d3916d-71f7-52f0-d059-8fadd8a7c3d4`](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=request-capability-from-objective-v3&run=97d3916d-71f7-52f0-d059-8fadd8a7c3d4)
completed in **11.837 seconds**, conversation `ebe3c841-bff1-40c8-92df-66f5a3bd3bf0`.

```text
"What's MSFT price today?"
  → System One front door: agent-loop; EV2 ranked first
  → Turn 1: DeepSeek proposes CALL EV2 + canonical symbol/region input
      → estate resolves/executes EV2
      → actual quote evidence returns
  → Turn 2: DeepSeek proposes ANSWER from that result
```

- System One was **jev-1.14.0**, with **7 tool candidates**, EV2 confidence **.95**,
  **876 input / 214 output tokens**. Its captured provider request body is 2,295
  characters; the state is the 24-character question.
- The old `objective-agent-turn` role used **deepseek-flash** to propose the CALL,
  capability identity and arguments: **2,140 input / 88 output tokens**. A second
  ask-model invocation produced the answer; its token usage is absent from the
  sampled native trace, so no total two-turn token count is invented.
- The retained EV2 child result contains USD price, quote timestamp, market state,
  exchange and provider testimony. The provider binding was
  `rapidapi-davethebeast-yahoo-finance166-stock-price.v1-EDITED`.
- The historical quote was $521.91, market CLOSED, timestamp
  `2026-10-30T20:00:01Z`. This is a historical receipt, **not today's price**. The
  answer explicitly described it as the last observed price rather than a live trade.

Sources: [identity join](2026-11-08-msft-ev2-regression/05-output.json),
[retained child/answer turns](2026-11-08-msft-ev2-regression/04-output.json),
[selected native events](2026-11-08-msft-ev2-regression/historical-events-selected.json).
The root receipt says `objectiveFulfillment: UNVERIFIED`: actual execution and an
answer are proven; formal acceptance under today's stronger SLA is not retroactively granted.

The more recent November 5 run
[`a6d41ad0-a9c7-8afd-f050-d15b7a07fada`](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=request-capability-from-objective-v3&run=a6d41ad0-a9c7-8afd-f050-d15b7a07fada)
repeats this pattern in **16.749 seconds**. Its
[native evidence](2026-11-08-msft-ev2-regression/latest-success-events-selected.json)
shows the same System One model selecting EV2 at .95, 1,183/264 tokens, and the same
DeepSeek model proposing the call at 2,136/94 tokens.

The repeatable success pattern is a short objective, relevant route selection,
canonical arguments, one existing business capability and a grounded reply. It is
not a new capability, a flight, a fresh engineering plan or repeated registry research.

## What broke today — three distinct observations

| Workload / run | Actual stopping point | What this establishes |
| --- | --- | --- |
| MSFT `1ddc90dd-0ce7-86c8-8fba-f3b91b8dd4b5` | One CONTROL turn; `INTERPRET_OBJECTIVE` confidence .70 rejected by .80 gate | Controller entry regression before EV2. No budget error on this observed turn. |
| Same MSFT conversation, retry `709daa0e-d0d9-8310-396e-3b5b99c41f7f` | Compose SQL lock timeout, event 120, 30.228 seconds | Failed before EV2; price provider failure is not established. |
| Same MSFT conversation, retry `b226f405-52f5-e0a0-d998-cc02cd7377a7` | Compose SQL lock timeout, event 120, 30.104 seconds | Same failure repeated; lock owner/resource not identified. |
| Separate engineering verification `f1ce05ef-5047-40a2-9768-204db8bd6d3d` | Turns 38–67: 30 `CONTEXT_EXCEEDED` responses, all masked as `OBJECTIVE_OBLIGATION_NOT_ADMITTED` | Budget handling and recovery defects in the shared controller, not 38 turns spent looking up MSFT. |

Sources: [MSFT entry events](2026-11-08-msft-ev2-regression/current-entry-events-selected.json),
[original retained MSFT gate](2026-11-08-entry-recovery-native/msft-retained-read.json),
[first retry](2026-11-08-entry-recovery-resumed/msft-events.json),
[second retry](2026-11-08-entry-recovery-resumed/msft-retry-events.json),
[all 30 selector receipts](2026-11-08-msft-ev2-regression/06-output.json).

The verification resumed an existing conversation at turn 36. Turn 36 corrected
the entry interpretation through bounded DeepSeek; turn 37 accepted meaning through
System One. Turn 38 was its first business selection after that acceptance. The new
segment consumed **32 turns, 36–67**, and **35 minutes 39.294 seconds**, ending
`CONTINUATION_REQUIRED`. It never dispatched a business capability.
The [terminal receipt](2026-11-08-msft-ev2-regression/verification--output.json)
supersedes the prior report's then-current observation that no terminal result was readable.

## Why the model-budget problem appeared

Moving control from free-form DeepSeek decisions to typed System One selections is
consistent with the intended architecture. The regression is in how that control
workflow was implemented, not evidence that System One cannot select EV2.

The [installed controller source](../../../tools/estate-engineering/entry-recovery/inputs/controller.sql)
builds each business selection from a 64-tool page with full intent descriptions,
the accepted objective, and the last eight turn records clipped to 12,000 characters
each. Those turn records themselves contain earlier choice lists.

For the failing verification at turn 38:

- The retained current choice list has **66 entries**: 64 tools and two control options;
  its JSON serialization is **30,100 characters**.
- The accepted objective contract serializes to **9,989 characters**, with six obligations.
- [Native SQL measurements](2026-11-08-msft-ev2-regression/09-output.json) show
  **95,574 characters of prior-turn excerpts** selected by the source rule.
  All eight excerpts repeat `admissibleChoices`.

These are component measurements, not a captured rejected wire request or tokenizer
count. They demonstrate duplication and lack of useful narrowing. The provider
returned HTTP 400 with `max_tokens_exceeded`; the exact budget dimension and limit
were not returned. Do not assert a specific model capacity or infer this error occurred
on MSFT's SQL-failed retries.

After rejection the controller substitutes an obligation-admission error for the
provider error, keeps catalogue page 0, and re-enters the loop. All 30 retained
receipts prove that recovery never obtained a usable selection. Changing timestamps
or state digests does not make that productive progress.

Most of the long run is also not model generation. Its
[root-cell timing aggregate](2026-11-08-msft-ev2-regression/verification-root-timings.json)
shows repeated multi-second compose, prepare, route, issue, decide and observe work.
The 32 root selection invocations total 14.743 seconds; the 32 model-stage invocations
total 10.551 seconds. These include nested work and must not be added again to child
timings. This is orchestration overhead plus failed recovery, not 35 minutes of
necessary inference.

## Cheapest correction, in priority order

1. **Restore the bounded existing-route flow first.** Carry the front-door route
   selection into a typed route contract. Resolve that admitted route and its schema
   once; do not reopen the whole catalogue after it is known. Interpret natural-language
   slots at entry, validate them, invoke the capability in turn 1 and answer in turn 2.
   Fixed entry/validation work belongs inside that flow, not extra CONTROL iterations.
   This is a reusable route workflow parametrized by capability/schema and inputs,
   not an MSFT keyword branch or an EV2 implementation in the consumer.
2. **Keep System One in control with a small decision surface.** Send only the
   unresolved obligation, relevant admitted route choices and necessary result facts.
   Retain full history by reference. Once a route is fixed, downstream work may vary
   arguments, then reply wording; it may not silently choose a new route. DeepSeek may
   propose bounded entry/argument/reply variations, never arbitrary CALL/ANSWER authority.
3. **Make budget recovery deterministic.** Check the declared request budget before
   dispatch; on an actual rejection, preserve its primary reason and shrink/project
   or page the input through a declared recovery edge. Repeating the rejected workload
   without a material corrective change must not consume another ordinary loop turn.
   Increasing capacity alone leaves the turn-inflation and no-progress defects intact.
4. **Resolve the observed SQL-lock failure without discarding state.** Capture the
   blocking transaction, resource and owning operation; correct its transaction/lock
   scope in the owning estate procedure. The available snapshots do not justify blaming
   one specific writer or issuing broad unlock/rollback operations. Preserve completed
   revisions and resume the original MSFT conversation after correction.
5. **Verify delivery and effort separately.** First prove ordinary NL → EV2 → answer
   in two turns. Then resume the separate long verification from accepted meaning and
   prove decreasing decision scope, bounded model payloads and useful recovery. Report
   actual model calls/tokens, turn count, runtime, exceptions and final delivery evidence.

This keeps declaration and workflow repair in the estate. Identity retains runs and
evidence; no consumer, API host or kernel implementation change is required by the
proposed correction. The old behavior's successful route is reusable; restoring
DeepSeek's old control role is not the proposed architecture.

System One independently assessed this bounded evidence through `ask-system-one`,
run `c395231e-a2ea-dade-f967-c2ade2c3b5d8`, **3,172 input / 218 output tokens**. It chose
reuse EV2, separate the failure classes, retain bounded typed control and leave the
exact provider limit unclaimed. See the
[input](2026-11-08-msft-ev2-regression/10-system-one-input.json) and
[response](2026-11-08-msft-ev2-regression/10-output.json). This is evidence interpretation,
not a substitute for the required repaired execution.

## Reproduce and inspect

The [evidence manifest](2026-11-08-msft-ev2-regression/evidence-manifest.json) records
reader runs, queries, file hashes and trace coverage. SQL is read-only and is executed
through the declared `sql-database-reader`; platform has no database dependency.

| Query | Database | Finding |
| --- | --- | --- |
| [Q01](2026-11-08-msft-ev2-regression/01-historical-anchors.sql) | Estate | Exact historical conversation anchors; two AVGO aliases are discovery aids, excluded from MSFT statistics. |
| [Q03](2026-11-08-msft-ev2-regression/03-identity-msft.sql) | Identity | Objective cohort, runs, results, turns and native timestamps. |
| [Q04](2026-11-08-msft-ev2-regression/04-historical-turns.sql) | Estate | Exact EV2 request and observed child result for the November 2 success. |
| [Q05](2026-11-08-msft-ev2-regression/05-historical-identity.sql) | Identity | Narrow time-window join establishing its run/conversation identity and terminal output. |
| [Q06](2026-11-08-msft-ev2-regression/06-verification-repetitions.sql) | Estate | All 30 verification selector rejections and masked reasons. |
| [Q09](2026-11-08-msft-ev2-regression/09-excerpt-measurements.sql) | Estate | Native sizes of the eight prior records selected by the controller source rule. |

Run `node docs/sla/agent-loop-verifications/2026-11-08-msft-ev2-regression/calculate.mjs`
to recalculate the cohort metrics from retained readbacks. Reads performed later may
add records; qualify comparisons by query, observation time and retained revision.
Selected event files retain actual event IDs/cursors and declared trace coverage;
they do not claim every repeated cell included its payload.

No repair was installed during this investigation. The two-turn acceptance criterion
is first; the historical successful route and current failure evidence are preserved.
