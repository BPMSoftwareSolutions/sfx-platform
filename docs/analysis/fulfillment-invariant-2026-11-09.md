# The invariant pattern of fulfillment, 2026-11-09

Status: dated record and roadmap proposal. It is not governing; [`docs/sla/`](../sla/README.md) governs. Read-only
analysis of the 2026-11-07 OV3 requests and the live estate on 2026-11-09. The roadmap's first items are
implemented and qualified in an estate copy in [capability composition](../../tools/capability-composition/README.md).
The owner installed its procedures in the live estate on 2026-11-09. Declaring the capabilities and building the
clone remain, as listed in the [runbook](../../tools/capability-composition/RUNBOOK.md).

## What every fulfilled request had in common

The 2026-11-07 requests built and installed four capabilities and committed one document:

- `verify-hosted-execution-receipt`
- `publication-lifecycle`
- `verify-publication-delivery`
- `content-delivery-boundary`

Each fulfilled chain had the same five properties.

1. **One admitted tool per intent, with the intent carried in its input contract.**
   `draft-capability-from-spec` received the whole specification inline, with `capabilityId` and
   `ownerPrincipalId`. No later step needed the original prose.
2. **Each outcome had one decisive field, and the next input was only an identity from it.** The chain ran:
   - draft: `ready: true` gives `draftArtifactId`;
   - plan: `reviewVerdict: CONFORMANT` gives `planDigest` and `planRevision`;
   - approval: `CLEARED`;
   - flight: `status: COMPLETE`;
   - closure: `verdict: PROMISE_CLOSED`.

   No step carried a payload produced by an earlier step.
3. **Effects were proven by an independent readback in the same flight.** Each build flight ran four steps:
   1. `apply-engineering-change`, expecting `COMMITTED`;
   2. `read-declared-object-source`, expecting the preflighted definition digest;
   3. `apply-declared-change` (`capability-from-dsl`), expecting `COMMITTED`;
   4. `read-declared-capability-document`, expecting the first operation id.

   Examples: flight 835f07b4, promise `cap-verify-hosted-execution-receipt-build-e711e93f`, and the three
   matching closures.
4. **Fulfillment was closed by evidence, not by the model's answer.** Closure is retained obligations with
   their evidence: `O1` procedure installed at its digest, `O2` capability declared.
5. **Inference sat at exactly one point, and failure sat there too.** The model wrote the DSL and the
   procedure. In these requests, 4 of 6 drafts returned `ready: false`, and across 2026-10-28 to 2026-11-08,
   16 of 25 drafts did. Every later step is deterministic:
   - `plan-capability-flight`: 6 of 6 `CONFORMANT`;
   - `review-flight-plan`: 595 `CONFORMANT`;
   - `read-flight-closure`: 79 `PROMISE_CLOSED`.

The requests that failed broke one of these properties:

- a model carrying multi-kilobyte payloads between turns;
- a document write with `CELL_EXECUTION_FAILED`;
- loops that repeated a call with nothing new;
- a draft whose DSL did not compile.

Stated as an invariant: **intent → one admitted capability whose input contract the intent fills → a typed
outcome with a declared success variant → only identities flow onward → an independent readback closes a
retained obligation.** Variation enters as data at named altitudes. Inference may supply bounded variation
but never syntax, identity or acceptance.

## Why today's controller cannot recognize those successes

The installed `analysis.objective_outcome_contract_v1` identifies an outcome by a variant id that an outcome
property declares in `enum` or `const`. On 2026-11-09 the capabilities fall into two groups (live `sidefx`,
read-only).

**Domain capabilities declare real variants.** For these, an outcome contract can decide success:

| Capability | Success variants | Failure variants |
| --- | --- | --- |
| `resolve-equity-market-price-evidence-v2` | `EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED` | `EQUITY_MARKET_PRICE_PROVIDER_UNAVAILABLE`, `NATIVE_MARKET_PRICE_TESTIMONY_REJECTED` |
| `generate-executive-financial-report` | `GENERATED` | `PARTIAL`, `NOT_RETAINED` |
| `deliver-financial-report` | `DELIVERED` | `FAILED` |
| `read-retained-artifact` | `READ` | `NOT_FOUND` |
| `render-markdown-html-page` | `COMPLETE` | none |

**Authoring capabilities declare only `RETURNED:success` and no discriminator.** This covers:

- `draft-capability-from-spec`
- `plan-capability-flight`
- `fly-flight-plan`
- `read-flight-closure`
- `apply-declared-change`
- `generate-flight-plan-report-md`
- `generate-flight-execution-report-md`

So the controller cannot tell `ready: true` from `ready: false`, or `COMPLETE` from `DEVIATED`.

Some capabilities declare `RETURNED:success` beside named variants: `fetch-financial-fundamentals`,
`normalize-financial-position`, `score-financial-performance` and `read-yahoo-financial-statements`. Those
outcomes can be ambiguous.

## Objective classes on the invariant

| Objective class | Intent → capability → workflow → outcome | Outcome contract today |
| --- | --- | --- |
| Equity price evidence (equity-V2) | price question → `resolve-equity-market-price-evidence-v2` → provider evidence → `equity-market-price-evidence.v1` | Declared with variants. 7 direct runs, last 2026-10-25; OV3 invoked it 6 times as nested calls under the current controller. |
| Capability authoring | specification → `draft-capability-from-spec` → `plan-capability-flight` → approve → `fly-flight-plan` → `read-flight-closure` | `RETURNED` only on every step. The draft is the inference step. |
| Generate a report | plan or flight → `generate-flight-plan-report-md` / `generate-flight-execution-report-md` | `RETURNED` only. 248 and 33 runs. |
| Create a web page | Markdown → `render-markdown-html-page` → `read-retained-artifact` by digest | `COMPLETE` only; `READ` / `NOT_FOUND`. |
| Financial performance report | fundamentals → normalize → score → `generate-executive-financial-report` → `deliver-financial-report` | Named variants, mixed with `RETURNED` upstream. 17 and 3 runs, last 2026-10-25. |

## Roadmap

1. **Per-altitude composition with canonical contracts.** Implemented as nine
   `analysis.capability_composition_*` procedures: feature, contracts, mechanic, proof, assemble, decompose,
   clone, scaffold and draft. The scenario and binding altitudes are the invariant
   `sql-procedure-capability-scaffold.v1`, which every proven SQL capability already has. All of variation is
   four typed documents. Every diagnostic names its altitude. Qualified 22 of 22 in an estate copy.
2. **Clone an existing capability.** `csharp-widest-vertical-path` was cloned. It is the drafter's own
   template and has five retained fixtures. The clone was decomposed from its retained DSL, its identity
   mapped across every altitude, its procedure renamed, and it was reassembled and compiled. Feature,
   contracts, scenario, binding and the whole document are `EQUIVALENT`. The composed procedure reproduced
   1, 3, 9, 0 and 0 in the copy. Next: build it live through the proven route, then run a parity flight on
   the five fixtures.
3. **Executable scaffold.** `compose-capability-scaffold` gives a new capability a mechanic that returns its
   declared outcome and success variant. Its proof is that envelope, so it can be built and called before
   any logic exists. Customization replaces one altitude; six injected faults were each refused at their own
   altitude.
4. **Declare outcome variants for the authoring chain.** These capabilities need real success and failure
   variants and a required discriminator:
   - draft: `READY` / `NOT_READY`;
   - plan: `CONFORMANT` / `NOT_CONFORMANT`;
   - flight: `COMPLETE` / `DEVIATED` / `NOT_CLEARED`;
   - closure: `PROMISE_CLOSED` / `PROMISE_NOT_CLOSED` / `NOT_FLOWN`;
   - `apply-declared-change`: `COMMITTED` / refused;
   - the report generators.

   The composition capabilities already follow this shape. Use `decompose-capability` and
   `compose-capability-contracts` to do this as forward revisions.
5. **Reference-sized handoffs for OV3.** OV3 cannot carry multi-kilobyte payloads between turns. The next
   capability is a zero-inference drafting workflow, built in the same pattern as `draft-capability-from-spec`.
   It composes, then dispatches the retention, the preflight and the draft record itself, and returns
   `draftArtifactId`. OV3 then needs only identities: clone or scaffold → plan → approve → fly → closure.
6. **Bounded inference inside one altitude.** Where a specification must become logic, a model fills only
   the mechanic body or a schema. It never writes the DSL.

## Observed on 2026-11-09 while doing this

From 22:29:42Z, no run's completion was retained in the identity database. Runs `a4df55ae`, `a5caecad`,
`d817dec5` and `f5085c68` each have a retained trace ending in `run.exited` with `completed`. None has a
`run_completion` row. Recording completion is the estate-declared `complete-run-evidence` capability, which
writes `evidence.complete_run`. The last completion was at 19:19:12Z, and no run was admitted between then and
22:29:42Z. Small outcomes remain readable from the retained trace, in the root scenario testimony's
`outcomeShape`. The CLI waiting beyond `--timeout` is a separate platform defect, recorded in the
[runbook](../../tools/capability-composition/RUNBOOK.md#before-you-start).

Corrected 2026-11-10: this section first attributed the gap to the API host. The API host projects run
evidence; it does not record a run's completion.
