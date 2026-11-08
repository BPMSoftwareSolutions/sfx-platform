# OV3 authoring history and reuse findings

Authoring requirements now live in the governing [capability authoring SLA](../sla/authoring-sla.md).
This dated record supports it; missing verification is actionable work, not a blocker.

**Formal inspection:** the [complete SQL inspection map](../sla/authoring-sql-inspection/README.md)
links this report and its two JSON evidence files to executable queries, original readbacks,
expected results and explicit non-SQL evidence limits.

> **Dated record — 2026-11-07.** Findings from staging estate readbacks, with partial
> historical coverage. The [product contract](../sla/product-contract.md),
> [platform SLA](../sla/product-sla.md) and [change admission contract](../sla/change-admission.md)
> govern. This record does not change authority, register a capability or establish acceptance.

The estate has substantial recorded capability-authoring and engineering precedent. The
immediate failed approach was repeatedly asking a read-only, single-procedure drafter to
produce persistent workflow composition. Existing declaration, procedure-promotion and
workflow capabilities provide a concrete reuse path. Their contracts, revisions and relevant
expectations must be recovered before execution; their names alone do not establish fitness.

The research also found missing nested execution observations and activity states that disagree
with returned results. Discovery and continuation must carry the underlying evidence and its
coverage together. An incomplete activity projection cannot establish that an engineering
capability is unavailable.

## Durable evidence and how to recover it

The [evidence snapshot](ov3-authoring-history-2026-11-07/evidence.json) preserves the numerical
readbacks, flight precedents, bounded activity results, System One decisions, three generated
flight reports, history-batch digests and the managed-conversation checkpoint identity.
It is a research projection, not a new runtime contract. The ledger projection includes its
counts and latest eight changes; the linked estate run retains the full returned ledger.

The findings are also retained in OV3 conversation and thread
`c49db847-14d0-4170-b681-c989c678d704`, **thread revision 9**, covering turns through sequence 2.
The conversation remains **OPEN**. [Checkpoint readback][checkpoint] records the findings and
unfinished obligations. Read its current revision before updating it; do not assume revision 9
is still current or replace newer progress with this snapshot.

| Evidence | Retained readback |
| --- | --- |
| Engineering changes, October 7–November 7 | [Engineering ledger][ledger] |
| Flight-step precedents for 18 selected names | [Step lineage][lineage] |
| Bounded interpretation of history and authoring source | [System One assessment][system-one] |
| November 7 drafter activity | [Drafter activity][drafter-activity] |
| November 2 workflow-start activity | [Workflow activity][workflow-activity] |
| November 7 canonical-feature activity | [Canonical-feature activity][canonical-activity] |
| Existing workflow declaration and start | [Workflow flight report][workflow-report] |
| Stored-procedure promotion | [Promotion flight report][promotion-report] |
| Original financial-report discovery failure | [Financial-report flight][document-report] |

These links identify authenticated staging runs. The committed snapshot keeps the findings
reviewable if a link or UI changes. A file hash in the snapshot identifies the original local
readback bytes; it is distinct from an estate content digest. Retained artifact digests can be
read with the existing `read-retained-artifact` capability.

## Recorded authoring and engineering changes

### Correction about the research report publication

The session statement, "Automatic approval review blocked the separate HTML-report publication
command without supplying a specific reason," overstated what the tool result established.
The local execution tool rejected a combined report-writing and renderer-submission command
before execution, returning `blocked by policy`. It did not identify the rejecting mechanism
or explain the policy. No estate admission or renderer result was returned by that attempt.

This was a rejected attempt to publish an optional HTML copy of this research. It was **not a
capability-authoring blocker**, an estate refusal, or evidence that OV3 could not build or repair
capabilities. Publishing this research report was not a dependency of the capability work.
The attribution to "automatic approval review" is withdrawn; the identity of the rejecting
mechanism was not established.

Continue capability work through its existing admitted estate paths. Track research-document
delivery separately; do not invent a documentation prerequisite or carry this tool rejection
forward as an engineering blocker. The original financial-report request below is a different
case: HTML is its requested user outcome, and its recorded failure occurred in the finalizer draft.

### Engineering ledger

`read-engineering-change-history` returned **790 records** for
`2026-10-07T00:00:00Z` through `2026-11-07T21:22:00Z`. The request limit was 2,000;
790 records were returned.

| Change kind | Records |
| --- | ---: |
| `capability-from-dsl` | 498 |
| `engineering-change` | 262 |
| `engineering-revision` | 26 |
| `owner-sql` | 4 |

These are change records, including revisions, not 498 distinct capabilities or 790 accepted
features. They establish that declaring capabilities and applying engineering changes are
established estate activities. [Source: ledger][ledger].

An important identity distinction emerged: `capability-from-dsl` is an evidenced **change kind**.
Looking up that same string as a selected **capability identity** returned `NO_LINEAGE`.
That lookup does not show that DSL authoring is absent. Discovery must distinguish change kinds,
capabilities, workflow declarations and provider operations rather than treating their names
as interchangeable dispatch targets.

The [repeatable creation procedure](#repeatable-capability-creation-procedure) below turns these
findings into explicit route choices, stage outputs, invocation contracts and resume rules.

## Passing flight-step precedents

`read-step-lineage` examined **786 retained step rows** for 18 supplied capability names.
Seven had passing precedents:

| Capability | Passed | Failed | Other outcomes | Distinct flights for that capability |
| --- | ---: | ---: | ---: | ---: |
| `apply-declared-change` | 637 | 10 | 64 | 321 |
| `apply-data-source-revision` | 35 | 0 | 0 | 13 |
| `promote-stored-procedure-capability` | 9 | 3 | 6 | 18 |
| `draft-object-revision-from-spec` | 7 | 2 | 1 | 6 |
| `start-workflow-run` | 2 | 0 | 0 | 2 |
| `install-engineering-revision` | 1 | 0 | 0 | 1 |
| `draft-capability-from-spec` | 1 | 5 | 3 | 8 |

This reader is **not date-filtered**. No expectation path was supplied, so passes span recorded
paths. A pass means that step met its recorded expectation; it does not establish present-revision
parity or feature acceptance. Flight counts overlap across capabilities and must not be added.
These selected step counts are not a production success-rate denominator. [Source: lineage][lineage].

Declared canonical-authoring capabilities, including `author-canonical-feature`,
`author-tooling-capability-candidate` and `author-capability-scenario-conveyor`, had no matching
step rows in this readback. Top-level execution and nested calls need not appear as flight steps.
Their absence here is not proof that those capabilities never executed or are broken.

### A concrete workflow composition precedent

Flight `b956330c-25f2-480f-ae2b-6fe8fa3296b4` retains four passed steps:

| Step | Recorded actual result |
| --- | --- |
| Declare the capability | `COMMITTED` |
| Declare its workflow | `COMMITTED` |
| Prove conformance | `CONFORMANT` |
| Start the first run | `RECORDED` |

The [generated report][workflow-report] retained these step rows but could not join a flight
recording, retained execution or promise obligations. This is a useful declaration-and-start
precedent, not proof that the resulting workflow fulfilled its feature promise. Its report is
retained under digest `sha256:fb6a6e8287a0b18d2f671608cd4e4ac313e8932d2b76947ce78ad160e133d25d`.

## Why the recent drafter route was unsuitable

The inspected `analysis.capability_draft_compose` definition explicitly says that generated SQL
reads base tables, never writes directly and never changes the estate. It constrains the draft
to a single procedure using a supplied credential/open/run-statement example. The inspected
definition digest is
`sha256:36d486fc8259cfff4ced99178acdd288bc36fb07df4b213596e5cb441be912ad`.

Four recent attempts to draft persistent continuation through that route returned compile-refused
drafts. Inspected candidate SQL was read-only, referenced unverified conversation tables and
treated obligation counts as completion. None of those candidates was installed. Repeating that
request did not qualify a persistent workflow; it repeatedly encountered an incompatible
authoring shape.

System One (`jev-1.14.0`) evaluated bounded history, source restrictions and workflow declarations.
It selected substantial recorded delivery, the authoring-shape mismatch and reuse of existing
workflow composition. It also selected a coverage-limited interpretation of absent step rows and
rejected a production success-rate claim. The assessment used **21,655 input tokens and 248 output
tokens**. These are interpretation results, not authority to execute or evidence of acceptance.
[Source: System One][system-one].

The earlier full-registry analysis covered **813 selected entries: 717 semantic capabilities and
96 platform capabilities**, in five bounded System One batches. That was declaration analysis,
not execution qualification. The smaller MCP catalogue was not the complete estate registry.

## What happened to the original financial-report request

The [November 6 flight report][document-report] recovered flight
`f7231edd-445d-4549-a978-cf9249a7f6fc`, promise `owned-document-html-discovery-r1`:

| Obligation or step | Result |
| --- | --- |
| Verify the retained original PDF bytes | `VERIFIED`; obligation O1 closed |
| Draft a general multipart finalizer | Expected `$.ready = true`, received `false`; O2 failed |
| Draft the PDF renderer | `NOT_RUN`, because the preceding step failed; O3 unfinished |

The flight opened and closed its recording and retained its execution. Its disposition is
`DEVIATED`, with **1 of 3 obligations closed**. The report digest is
`sha256:c17cc752fadf90372691a82cc99f3b08e67c21f02c79b270bb222722b73f63d4`.

The verified original and the closed obligation are the continuation basis. Recover their retained
references, repair the failed finalizer obligation and continue the remaining work. This evidence
does not require the user to submit the original document again. It also does not establish that
the HTML was subsequently delivered; later fulfillment must be checked independently.

The report labels model-authoring and model-mediated steps as zero despite naming the governed
model drafter. Those summary labels cannot establish that no inference occurred. Compute
attribution needs nested invocation evidence rather than a top-level step label.

## Run-history discrepancies and incomplete coverage

| Read | Observed coverage and implication |
| --- | --- |
| Drafter, November 7 00:00–21:22 UTC | Six admitted independent instances, nine expected nested instances missing, `complete: false`. All six appear `ACTIVE`; four correspond to already returned draft results. Activity state alone cannot determine whether an answer was produced. |
| Workflow start, November 2 | Zero admitted instances, one expected nested instance missing, `complete: false`. Separate flight-step evidence records a passed start that day. An empty activity list is not absence of execution. |
| Canonical feature, November 7 00:00–21:22 UTC | No matching observations and no expected nested instances under the reader's counting law. This is an interval-specific observation, not a lifetime claim. |

The whole-month activity requests were refused with `ESTATE_ACTIVITY_INTERVAL_TOO_LARGE`; the
bounded reads above supplied the run findings. No complete monthly run-outcome rate was computed.

The earlier workbook job `ov3-authoring-insights-20261107` retained **17 of 29 planned batches**,
containing **18,729 mixed admission, lineage, operation and execution rows**. Twelve planned
batches remain missing. The [snapshot](ov3-authoring-history-2026-11-07/evidence.json) records
each planned batch, its status and retained digest where available. It is not 18,729 distinct runs.

The October 14 run sample contains acceptance fixtures such as `api-run-1` and `cli-run-1`.
Separate fixture and operational sources before calculating product statistics. The retained
lineage batch contains 647 source-revision rows; the job requested `compile: false`, so
`NOT_COMPILED` is not a compiler failure. Dates without planned batches are not automatically
days without activity. The full month of qualified run analysis remains unfinished.

## Decisions and continuation

### Repeatable capability creation procedure

**Deterministic creation means deriving, validating, declaring and verifying a capability from
fixed meaning, source, contracts, provider bindings and estate revisions.** It does not mean a
model invents new meaning deterministically. A model may propose missing variation; retain its
output, resolve its contract findings and fix that revision before deterministic build steps
consume it. Reusing an existing procedure or admitted composition does not require regenerating it
with a model.

The [creation contract readbacks](ov3-authoring-history-2026-11-07/creation-contracts.json) preserve
the exact input schemas, selected installed-document digests, DSL change admission and a completed
four-step build. The procedure below states what must be done and retained. It does **not** claim
that one generic autonomous capability already connects every altitude; that binding and its
continuation proof remain open obligations. A missing binding is identified at its stage, not
replaced with an assumed tool or a new consumer implementation.

#### Select the construction route in this order

| Condition established from contracts and evidence | Route | Result required before advancing |
| --- | --- | --- |
| An existing capability already fulfills the bounded responsibility | Reuse its admitted revision; create no duplicate capability | Matching input/output/effect contracts and relevant execution evidence |
| An installed stored procedure supplies the required operation | `promote-stored-procedure-capability` | Derived capability identity and declaration readback; actual invocation evidence for the required result |
| Existing capabilities can fulfill it together | Retain the composition as a capability and a `CAPABILITY_WORKFLOW` declaration; use `model-declare-semantic-object` for the admitted semantic declaration and `start-workflow-run` for an instance | Capability and workflow declaration digests, ordered stages, parameter bindings, expectations and recorded run identity |
| A required implementation or binding is genuinely absent | Retain that exact missing obligation; have OV3 author only that variation and feed its validated revision into the same build steps | A concrete source/contract revision, compatible providers and declared effects; not an unrestricted model proposal |

`draft-capability-from-spec` belongs only to a request compatible with its inspected analytical
single-procedure shape. It is not the default route for workflow composition or stateful writes.
The read/write promotion route is selected from the declared effects, explicitly; a schema name
alone is not sufficient evidence that an operation has no effects.

#### Preserve progress through every altitude

| Stage | Fixed input and operation | Durable output and condition to advance |
| --- | --- | --- |
| 0. Recover the request | Read the original request, attachments, current conversation checkpoint, actor authority and prior effects | Original identities, current revision, fulfilled and unfinished obligations. Continue the first unfinished obligation; do not ask for already retained data. |
| 1. Establish the feature and flight | Bind the promised outcome, canonical feature/Gherkin and DSL twin; create the flight-plan identity and bounded stages | Linked database rows/JSON and revisions, acceptance criteria, initial plan and explicit unresolved variation. A plan under construction is not an authorized executable revision. |
| 2. Establish scenarios | For each responsibility bind Input → Event → Outcome, admissible conditions and its contribution to the promise | Stable scenario identities, typed success/refusal outcomes and mappings. Retain completed scenarios separately so a later failure does not regenerate them. |
| 3. Fix contracts and composition | Select the construction route and fix its inputs; resolve dependencies, provider/profile schemas, effects, execution authority and verification inputs | Exact source or installed-procedure identity, contract and binding revisions; ordered operation/stage composition; expected results. Existing admitted structure supplies scaffolding; inference supplies only unresolved variation. |
| 4. Compile and qualify the candidate | For supplied DSL, `compile-capability-dsl` consumes the fixed `source`. For composite promotion, its internal derivation and writer validation run within the authorized promotion flight described below | For the standalone compiler: `COMPILED`, source/document/provider-binding digests and applicable diagnostics resolved. For promotion: retain its actual admission/declaration evidence, without inventing a standalone compiler receipt. A refusal returns to the affected stage without discarding other completed work. |
| 5. Fix the executable flight | For a compatible retained draft use `plan-capability-flight`; for an admitted workflow use `start-workflow-run`. Resolve review, exact-revision authority and clearance under the product contract | Immutable plan revision/digest, dependency and effect identities, expected results and applicable authorization. Existing owner delegation is reused within its recorded scope. |
| 6. Execute and read back | Fly the admitted plan using existing flight capabilities; retain each step before advancing | Mutation receipts, independent installed-source/declaration readbacks and flight-step evidence. An uncertain effect is reconciled before another write. |
| 7. Qualify availability | Invoke the installed capability with its retained proof input; compare the actual result and effects with declared expectations; verify required route discovery | Execution and route-resolution evidence for this revision. A declaration, `RECORDED` run or closed build promise alone is insufficient. |
| 8. Resume and fulfill | Resume the original request using its retained inputs and the qualified route | Criterion-level evidence and accessible requested deliverables; the estate records fulfillment only when the original obligations are satisfied. |

These are logical evidence milestones. A flight can contain authoring as well as installation
stages. `promote-stored-procedure-capability` is a composite **mutation**, not a discovery read:
schedule it only within the authorized flight/effect scope. It derives and declares the capability
inside that invocation. Do not call it during discovery or claim that it exposes a separate
pre-install compiler receipt. Its pinned procedure, route, result contract and proof input are
the reviewable inputs to that construction step.

The initial flight and canonical feature are preserved while their bounded stages are completed.
At each stage retain the original request and feature IDs, current altitude, exact revisions,
completed obligations with evidence, remaining obligations, next operation, effect identities and
authority scope. `manage-conversation` supplies the already demonstrated checkpoint mechanism:
read the current thread revision and write with `expectedRevision`, `coveredThroughSequence`,
`checkpoint.obligations` and `checkpoint.evidenceRefs`. A concurrent revision conflict requires
read/merge/retry; it does not authorize overwriting newer progress.

The professional HTML design/flight review required by the product lifecycle represents its
immutable review manifest. It does not create a capability or supply executable authority.
The optional research HTML discussed above is a different deliverable and is not an entry
condition for these authoring stages. An HTML presentation failure must not erase completed
authoring or be reported as the absence of a capability-creation route.

#### Exact existing procedure promotion route

Invoke `promote-stored-procedure-capability` with the installed `procedureName`, explicit
`route: read` or `route: write`, and the scenario's `proofInput` when invocation is authorized.
Optional `inquiries` supplies at most three discovery inquiries. The current implementation
derives mappings and DSL deterministically from the installed catalogue rather than rewriting
the procedure. Its inspected definition digest is
`sha256:f650fd388f4de4f5d6cfade9274e19408e35d8bfd8640ce04cd8d0092f8e1bae`.

For a **read**, `resultContract` is additionally required by the implementation: supply
`resultSets` with each set's `id`, `ordinal` and `columns`, plus `selectedResultSetId`.
Columns carry `ordinal`, `name` and SQL `type`. The selected set must currently be ordinal 1.
For a **write**, the implementation registers the declared-change kind and generates a capability
that invokes it through `apply-declared-change`; it does not bypass the governed writer.

The internal sequence is **prepare → register → author → prove → return**. The author step
dispatches the `capability-from-dsl` change kind. Omitting `proofInput` returns
`proofStatus: DEFERRED`, so declaration may be retained while invocation qualification remains
open. Supplying proof input makes the return label `PROVEN`, but the implementation assigns that
label from input presence: inspect the actual nested `proof` and compare its result/effects with
the scenario expectation before claiming success. A writer's proof performs a real write.

Re-promotion re-declares. Its internal temporary state lasts one run; it is not itself proof of
durable cross-run continuation. Reconcile existing declarations/effects and use the enclosing
workflow/checkpoint before retrying a partially completed promotion.

#### Exact existing DSL declaration route

1. Call `compile-capability-dsl` with `source`. Retain its `sourceDigest`, `documentDigest`,
   compiled `document`, `providerBindings` and `diagnostics`. Proceed only on `COMPILED`.
2. Read `read-harness-authoring-state` for `changeKind: capability-from-dsl` and retain its
   current admission, payload schema and verification recipe. The inspected registration is
   `ADMITTED`, with payload contract `capability-from-dsl-change.v1`.
3. Pass `apply-declared-change` the outer fields `contractId: declared-change.v1`,
   `changeKind: capability-from-dsl`, and `payload`. That payload requires
   `contractId: capability-from-dsl-change.v1`, the same fixed `source`,
   `verificationCapabilityId`, `preflight.input`, `preflight.expected` and
   `route.resolvedDisposition`; `isMcpTooling` is optional. Bind verification fields from the
   actual admitted recipe and candidate, not invented values or a generic success assertion.
4. Retain the writer's `COMMITTED` receipt, then independently read the installed capability
   document. Compare its identity, source/declaration linkage, required operations/contracts
   and digests against the retained candidate before live qualification.

`capability-from-dsl` is the change kind in this envelope. It is not a capability to invoke by
that name. Writer-local atomic transactions remain part of the installed change contract;
they do not justify discarding already completed lifecycle stages after a later failure.

#### Observed four-step build and its exact scope

[Build closure readback](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=read-flight-closure&run=c354fb8d-27f1-580f-5257-01a8061006f4)
for promise `cap-publication-lifecycle-build-c0ded915` returned `COMPLETE`, `CLEARED` and
`PROMISE_CLOSED`: four passed steps, two closed build obligations and no deviations.

| Step | Existing capability | Observed expectation result |
| --- | --- | --- |
| Install procedure | `apply-engineering-change` | `COMMITTED` |
| Verify procedure | `read-declared-object-source` | Exact preflighted definition digest |
| Declare capability | `apply-declared-change` | `COMMITTED` |
| Verify declaration | `read-declared-capability-document` | Expected operation `publication-lifecycle.vault` present |

The retained execution digest is
`sha256:94b88ebe3ac87b58d8436d0f7fbac17d59da2bf67bd738a797af17c161f7311e`.
Its declaration check established the planned operation's presence; it did not prove every
feature criterion. `plan-capability-flight` distinguishes the **build** flight from the
subsequent **first-call** qualification flight. This successful build is the concrete repeatable
installation precedent, not evidence that the original publication feature was fulfilled.

#### Resume rules and completion predicates

- On compile or validation refusal, correct the identified candidate revision and retain the
  diagnostics. Do not regenerate completed feature/scenario records.
- On timeout or missing terminal output, read the same run/effect identity and reconcile it.
  A client timeout is not permission to duplicate an admitted write.
- On an interrupted workflow, use the retained plan, stage results and original run key.
  Resume the first unfinished stage after reconciliation; do not restart passed stages blindly.
- On a missing provider, binding or authority, retain the exact missing obligation and its
  owning boundary. OV3 continues the applicable estate repair; the consumer does not acquire
  lifecycle meaning. The missing obligation is not fulfillment.
- **Declared** requires the admitted mutation and declaration readback. **Available** additionally
  requires relevant invocation and route evidence. **Fulfilled** additionally requires every
  original acceptance and delivery obligation. These are distinct predicates.

These are research conclusions for the open estate repair, subordinate to `docs/sla/`:

1. **Recover and reuse admitted paths.** Start from the passing declaration, promotion and
   workflow precedents. Resolve their actual inputs, authority, revisions and expectations.
   Do not repeat the analytical drafter unchanged for persistent composition.
2. **Keep the five altitudes connected.** Canonical feature; scenario expressed as
   Input → Event → Outcome; capability/profile contracts; admitted resolution and execution;
   flight-recorded evidence. Persist each completed contribution and its remaining obligations.
3. **Resume from evidence.** Recover the current managed-conversation checkpoint and original
   request. Preserve verified inputs and completed work. A failed later stage does not erase
   earlier progress, and a passing stage does not close the whole feature promise.
4. **Use models on bounded variation.** System One interprets dense evidence and makes typed
   choices. Existing deterministic capabilities provide structural scaffolding and retained state.
   Model confidence is not a substitute for admitted bindings or observed outcomes.
5. **Reconcile conflicting evidence.** Keep direct results, flight steps, execution instances and
   coverage attached to each claim. Missing projections are named evidence obligations, not a
   reason to tell the user that engineering is unavailable.

OV3 owns the continuing estate engineering work. The research does not justify adding lifecycle
or fulfillment meaning to the consumer, host or kernel. No product implementation was changed
by this record.

The checkpoint still names qualification of the reuse path, canonical feature/workflow binding,
the smallest estate repair, and a separate-invocation continuation proof without duplicate
effects as open work. Full historical coverage is partial. **The process-memory repair is not
declared complete.**

For future updates, read the current checkpoint first, preserve this dated record, and link a new
dated finding when evidence or a decision changes. New capability-unavailable claims should cite
the exact failed contract or execution and its coverage; do not repeat the earlier catalogue-name
or missing-row assumptions. Use the indexed record and retained estate evidence, not temporary
directories or conversation recollection, as the starting point.

[ledger]: https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=read-engineering-change-history&run=d54674a5-53ee-42e9-2d39-d66d5206da37
[lineage]: https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=read-step-lineage&run=83e84f3b-1412-f37f-d9df-eadc01f672c1
[system-one]: https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=ask-system-one&run=6faaecb8-4ffe-5a15-52ed-86fcbb175ddf
[drafter-activity]: https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=read-estate-execution-activity&run=1119410f-ded7-2de1-ae9c-6bb1f339e8dd
[workflow-activity]: https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=read-estate-execution-activity&run=971d26e4-5d10-2ece-4806-d935d554b7bc
[canonical-activity]: https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=read-estate-execution-activity&run=bcb1ab28-7860-46f1-c999-ca7c167775e3
[workflow-report]: https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=generate-flight-execution-report-md&run=2da699f6-b509-25cf-1b39-1795a9ed7309
[promotion-report]: https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=generate-flight-execution-report-md&run=15d87ef2-f62f-0f5b-e0d2-185c75d3d287
[document-report]: https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=generate-flight-execution-report-md&run=58bde050-cbe4-87f6-1408-396436a08cda
[checkpoint]: https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=manage-conversation&run=3bf15549-5163-8dad-b252-29e26e709b6b
