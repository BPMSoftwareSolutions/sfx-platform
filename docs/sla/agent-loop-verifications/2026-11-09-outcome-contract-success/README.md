# Outcome contracts determine success

**Status:** dated evidence record, 2026-11-09. The owner decision it supports is recorded in
the governing [typed objective-turn control](../../objective-turn-control.md#outcome-contracts-determine-success)
contract. This record installs nothing; the estate owns the implementation.

> Outcome contracts determine success. ... There is an expected outcome of success. Not some
> confidence score. (Owner, 2026-11-09)

The owner never authorized a confidence gate as an extra step after a capability returns.

## 1. MSFT: the outcome was in hand, then a confidence gate stopped delivery

Conversation `e80a7608-df81-4020-bbc9-9cd85711a06c`, run `737ba2e5-1de1-caf0-90b3-d64a4ed0f219`.

| Step | What happened | Source |
| --- | --- | --- |
| System One selects | `resolve-equity-market-price-evidence-v2`, confidence 0.91; whole-request coverage `ATOMIC` 0.86 | [readback.json](../2026-11-09-tool-selection-outcome/readback.json) turn `#2` `selectorReceipt`; [findings.json](../2026-11-09-tool-selection-outcome/findings.json) |
| DeepSeek supplies arguments | `{"symbol":"MSFT","region":"US"}` under `live-equity-price-request.v1` (979 in / 64 out tokens) | [msft-run.json](../2026-11-09-tool-selection-outcome/msft-run.json) `lastCall` |
| Capability invoked | Outcome `equity-market-price-evidence.v1` / `EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED`: 530.61 USD, NMS, market `CLOSED`, market time 1793998801 | readback.json turn `#3` `toolSelection.result`; event 1017 of the native receipt named in [msft-source.json](../2026-11-09-tool-selection-outcome/msft-source.json) |
| Extra step | Controller asks System One `REVIEW_RESULT` or `RETAIN_CONTINUATION`: probabilities 0.59 / 0.41, confidence 0.18 | readback.json turn `#3` `selectorReceipt` |
| Gate | 0.18 < 0.8 → `SELECTION_CONFIDENCE_UNQUALIFIED` → `RETAIN_CONTINUATION`. No reply. | readback.json turn `#3` `recoveryReason`; msft-run.json `continuation.reason` |

The query behind readback.json is in [readback-input.json](../2026-11-09-tool-selection-outcome/readback-input.json).

The capability declares its own success. Its document
([ev2-document.json](../../../../tools/estate-engineering/two-turn-route/inputs/evidence/ev2-document.json) lines 17–35)
names outcome contract `equity-market-price-evidence.v1`, the expected outcome (`then`) and
variants: `EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED` is `success`;
`EQUITY_MARKET_PRICE_PROVIDER_UNAVAILABLE` and `NATIVE_MARKET_PRICE_TESTIMONY_REJECTED` are
`failure`. The repair packet carried this document as input evidence.

The confidence the gate tests is the margin between the top two probabilities:

| Answer | Probabilities | Confidence |
| --- | --- | --- |
| Turn 2 selection | 0.91 / 0 | 0.91 |
| Turn 2 coverage | 0.93 / 0.07 | 0.86 |
| Turn 3 review | 0.59 / 0.41 | 0.18 |

A two-option question clears 0.8 only when one option has 0.9 probability or more. The gate
measures how decisively System One prefers one option, not whether anything succeeded.

## 2. Where the step and the gate are

Installed revision: candidate `ov3-two-turn-route-20261108.1`. Module digests
`analysis.objective_tool_selection_v1` `sha256:e55ebff6…` and
`analysis.objective_agent_step_typed_v1` `sha256:b6507cf7…`, matched by
[readback.json](../2026-11-09-tool-selection-outcome/readback.json) `modules`.

| Packet source | Line | Effect |
| --- | --- | --- |
| [tool-selection.sql](../../../../tools/estate-engineering/two-turn-route/inputs/tool-selection.sql) | 48 | After a successful return, asks System One whether the result satisfies the request (`REVIEW_RESULT` / `RETAIN_CONTINUATION`) |
| tool-selection.sql | 75 | Any System One answer below 0.8 → `SELECTION_CONFIDENCE_UNQUALIFIED` (selection and review) |
| tool-selection.sql | 84 | Coverage below 0.8 → `WHOLE_REQUEST_COVERAGE_UNQUALIFIED` |
| tool-selection.sql | 108 | Review answer other than `REVIEW_RESULT` → `TOOL_RESULT_NOT_FULFILLED` |
| tool-selection.sql | 118 | Any of the above → `RETAIN_CONTINUATION`; the request stops |
| [controller.sql](../../../../tools/estate-engineering/two-turn-route/inputs/controller.sql) | 412–413 | Per-turn selection below 0.8 → `SELECTION_CONFIDENCE_UNQUALIFIED` |

Governing text that described the extra step was written in the same deliveries, not by the
owner. `git blame`:

| Text | Commit |
| --- | --- |
| objective-turn-control.md "→ execution → retained result and fulfillment review" | `dd693961` 2026-11-08 (the same commit as the packet) |
| objective-turn-control.md "A model's `ANSWER`, `final`, or successful tool return is insufficient" | `3e92049f` 2026-11-08 |
| objective-routing-taxonomy.md "The current .80 … gates are implementation facts … Their calibration remains debt" | `07ce30f7` 2026-11-08 |

These are corrected in the governing documents in the same change as this record.

## 3. The contract exists: every capability declares its outcome

[Q11](queries/q11-declared-outcome-variants.sql) reads every selected capability document and
its root scenario. Run on the v75 copy and on live `sidefx` (read-only); the results are identical.

| Measure | v75 | live |
| --- | --- | --- |
| Capability documents (content digest verified) | 453 (453) | 453 (453) |
| Root scenario declares an outcome contract | 453 | 453 |
| Root scenario declares the expected outcome (`then`) | 453 | 453 |
| Single declared outcome: returning that contract is success | 399 | 399 |
| Several outcomes, success variant classified | 51 | 51 |
| Several outcomes, no success variant classified | 3 | 3 |

The three without a classified success outcome are `governed-detection` (5 unclassified
variants), `governed-formal-verification` (2 unclassified) and
`refuse-objective-capability-request` (1 variant, classified `failure`).

## 4. Working network: the declaration decides each call without a model

[A4](analyze/a4-outcome-classification.mjs) judges each admitted CALL of the working graph
(`c242dffc`, 131 runs; the 594-call S10 population of the
[working-network record](../2026-11-09-ov3-working-network/README.md)) only by the dispatched
capability's own declaration.

| Measure | Count |
| --- | --- |
| Admitted calls / distinct capabilities | 594 / 58 |
| Capabilities with a declaration that decides success | 58 of 58 (54 single outcome, 4 classified variants) |
| Calls judged success by the declaration | 509 |
| Execution failed or returned nothing | 22 |
| Declared non-success variant | 2 |
| Return carries no contract id | 54 |
| Return names a different contract than declared | 7 |

The 61 returns that cannot be judged are a contract gap in 8 capabilities. Each needs to
return its declared contract:

| Capability | Declared | Returned | Calls |
| --- | --- | --- | --- |
| select-retained-evidence-with-system-one | system-one-evidence-packet.v1 | none / NO_MATCH, SELECTED, REFUSED | 31 |
| record-flight-plan | record-flight-plan-result.v1 | none / RECORDED | 11 |
| read-declared-capability-document | read-declared-capability-document-result.v1 | none / TERMINAL | 9 |
| read-change-readiness | read-change-readiness-result.v1 | change-readiness-result.v1 / READ | 4 |
| list-capabilities | list-capabilities-result.v1 | none / TERMINAL | 2 |
| read-capability-dsl-source | read-capability-dsl-source-result.v1 | capability-dsl-sources.v1 / READ | 2 |
| read-declared-object-source | read-declared-object-source-result.v1 | sidefx-declared-object-source.v1 / READ | 1 |
| read-flight-plan | read-flight-plan-result.v1 | none / READ | 1 |

### What the loop did after a declared success

In the working network DeepSeek chose every step, so success of an intermediate step was not
the request's success. The next retained turn after the 509 successes:

| Next turn | Count |
| --- | --- |
| ANSWER | 44 |
| CALL, same capability | 161 |
| CALL, other capability | 149 |
| Blocked `REPEATED_CALL`, same capability | 52 |
| Blocked `REPEATED_CALL`, earlier other call | 37 |
| Blocked `TOOL_SCHEMA_RESOLVED` | 58 |
| Other blocked or model unavailable | 8 |

48 of the 49 `NO_PROGRESS` runs had a blocked repeat on the turn right after a declared
success (also 9 `ANSWERED` runs and 1 `MODEL_UNAVAILABLE` run). The loop's next action
ignored an outcome that its declaration had already classified as success.

## 5. The invariant and its contracts

| Element | Content | State |
| --- | --- | --- |
| Invariant | The invoked capability's declared outcome determines success. No confidence score does. | Owner decision 2026-11-09 |
| Contract: declared outcome | Root scenario outcome contract and `then`; classified variants where there are several | Documents: 450 / 453 decidable (§3). Model tables: 433 / 825 bindable by the in-progress packet; 276 single-outcome capabilities have no variant row (§6) |
| Contract: identified return | The return names its declared outcome contract and variant | Missing in 61 / 594 working-network calls, 8 capabilities (§4) |
| Consumer | The loop, then DeepSeek, which tells the person the outcome | — |
| Freedom | The invoked capability can be a simple capability, a composition or workflow, or an orchestration with its own inference. The loop needs no model judgment and no per-capability rule. | 58 capabilities in 594 calls judged by one rule |

## 6. Model-table coverage for the in-progress outcome-contract packet

An untracked estate packet, `tools/estate-engineering/outcome-contract/`, appeared in the
working tree while this record was being written. Its `analysis.objective_outcome_contract_v1`
judges success from `model.outcome_variant` classification, with no confidence. Its `bind`
phase stops with a reason unless the capability version has one root scenario, one outcome
contract and at least one variant row. [Q12](queries/q12-model-outcome-variants.sql) applies
those count rules (not the schema-digest check) to every selected capability version in live `sidefx`.

| Bind precheck | Capabilities (825) | Of the 58 working-network capabilities |
| --- | --- | --- |
| Bindable: one root, one contract, a classified success variant | 433 | 56 |
| `OUTCOME_DECLARATION_INCOMPLETE`: contract declared, no variant rows | 276 | 2 |
| `OUTCOME_ROOT_CONTRACT_NOT_UNIQUE` | 59 | 0 |
| `OUTCOME_CONTRACT_NOT_UNIQUE` | 40 | 0 |
| Variant rows, none classified success | 17 | 0 |

`resolve-equity-market-price-evidence-v2` is bindable: contract `equity-market-price-evidence.v1`,
success variant `EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED`. The 2 working-network capabilities
that are not bindable are `read-declared-capability-document` and `list-capabilities`, the same
two whose returns carried no contract id in §4.

All 276 `OUTCOME_DECLARATION_INCOMPLETE` capabilities declare exactly one outcome contract.
For a single declared outcome, returning that contract is the expected outcome. Unless the
packet treats that case as success, or the 276 declare a success variant, those capabilities
cannot succeed through it.

## Reproduce

```text
# Q11 and Q12, read-only, on an estate copy or live sidefx
queries/q11-declared-outcome-variants.sql  ->  outputs/q11-v75.json, outputs/q11-live.json
queries/q12-model-outcome-variants.sql     ->  outputs/q12-live.json
# A4, offline
node analyze/a4-outcome-classification.mjs outputs/q11-v75.json outputs/q11-live.json \
  ../2026-11-09-ov3-working-network/outputs/q05-identity.json \
  ../2026-11-09-ov3-working-network/outputs/a1-trace-summaries.json \
  outputs/a4-outcome-classification.json
```

| File | SHA-256 |
| --- | --- |
| queries/q11-declared-outcome-variants.sql (`querySha256` in both outputs) | `34037d0f09e2d22e0dde4c82932344db17b855ce6e1aff03412340326d6a3894` |
| outputs/q11-v75.json (sidefx-v75-working, 2026-11-09T13:22:27Z, 510 rows) | `7a8317eea519edde71c4e69806efc061595a9145e6b6cf22a622b7d56c296075` |
| outputs/q11-live.json (sidefx, 2026-11-09T13:22:25Z, 512 rows) | `66371c571dada6c1cd489327567234bafa5ceff4e310cefca7d48c6ad8087fc6` |
| queries/q12-model-outcome-variants.sql (`querySha256` in its output) | `87bdd8591ca0fc7722898cd8f2c4d3aae0bc42249b0a6fef49930d1ea8b9c32e` |
| outputs/q12-live.json (sidefx, 2026-11-09T13:30:16Z, 825 rows) | `709656e7a0ff43f553f58a3d6447e66d9cdf1f85334e9b6f91fc0b2076cac452` |
| q05-identity.json (input) | `a63c83f37e2dc2eafaf08a96bb47cb7a6ba685d412155e7bbcf3b686910db7b3` |
| a1-trace-summaries.json (input) | `bf580853608f36d87fb44d0172da63a35bc2a33321cad10a09d83bf5859cbb4e` |
| analyze/a4-outcome-classification.mjs | `07d3880eddc256a585023ebd7b8d294ef636f9de8535c45de420185b389ec4f6` |
| outputs/a4-outcome-classification.json | `527fb02441e4aa5308407e3f965e3a7f9df31b334f0e4793dab82ab2ba633eae` |
