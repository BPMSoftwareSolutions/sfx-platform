# OV3 authoring history and reuse findings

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
