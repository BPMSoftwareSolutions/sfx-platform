# Authoring analysis: financial capability family

**Dated evidence record — 2026-11-08.** Governing requirements remain in the
[authoring SLA](../../sla/authoring-sla.md) and [authoring SLI definitions](../../sla/authoring-slis.md).
Scope: the owner's 13 named capabilities, selected estate **34** in staging `sidefx`,
with operational evidence from `sfx-identity`. This inspection changed no estate,
identity, host, kernel or consumer implementation and invoked none of the financial capabilities.

The subsequent owner-authorized execution is recorded separately in
[delivery progress](delivery-progress.md). Its mutations and incomplete verification
do not replace this inspection's pinned baseline.

**The family has a proven construction path. Its canonical feature records have not
kept up with its executable financial behavior.** All 13 linked feature descriptions
still describe a greeting, and all 13 embed an older root-scenario revision. Existing
financial scenarios, source, declaration receipts and execution evidence must be
preserved while those records are brought into agreement.

The [SQL map](sql-map.md) identifies the exact result set and derivation behind each
finding. [Evidence](evidence.json) retains identities, revisions, digests, contracts,
scenario meaning, ledger rows and run/flight projections. [Validation](validation.json)
records database read times, script/capture hashes and result counts. No missing
historical join is being classified as an authoring blocker.

## What was actually authored

There are **23 retained DSL registrations across nine capabilities**: nine original
sources and 14 re-expressions. All 23 source byte hashes match. There are **22
capability declaration ledger rows**, seven distinct `scaffold CREATE` identities,
and **21 exact declaration step receipts**. The selected documents reference 19
distinct SQL procedures through 20 capability/procedure associations; their object
history contains 47 unique engineering-change rows. These are different populations,
not quantities to add together as a count of completed features. [F02, F03.4, F05]

The retained sources and flights establish this repeatable construction pattern:

1. Retain the capability DSL and any required procedure revision by digest.
2. Use `apply-engineering-change` for the procedure and
   `read-declared-object-source` for its readback.
3. Use `apply-declared-change` for the admitted `capability-from-dsl` declaration.
   Keep the resulting source/document digests and the `scaffold CREATE` or
   `scaffold EXISTING` receipt.
4. Read the declared capability document and verify the relevant bindings. Where
   applicable, reconcile scenario variants and read topology conformance.
5. Retain flight expectations and actual results. Exercise the capability against
   its promised outcome separately; successful installation is not feature acceptance.

These are recorded historical steps, not hypothetical tooling. For example:

| Retained flight | Recorded sequence | What it establishes |
| --- | --- | --- |
| `629367a8-62c9-4153-8270-17e2fe7633d5` — `fa-fundamentals-live-fetch` | Install/read SQL step; declare/read module fetch; declare/read fundamentals fetch | One composed build produced two declarations using shared deterministic mechanics. |
| `055503c5-d8cf-4727-befd-8f5a48195a08` — `fa-fpa-score` | Revise/read normalizer; install/read scorer; declare/read scorer | Reuse and extension of an existing dependency, with six passed steps. |
| `f1a384c3-35f8-48d1-b957-e6b80571b4a0` — `efr-build` | Install/read report preparation, render and finish; declare report; read model and return bindings | Report composition and model integration with nine passed steps. |
| `a586db3d-129c-4e9f-b6cd-b9a02982b953` — `wwfo-financial-report-worker-1` | Declare worker; reconcile variants; read conformance; declare watcher profile | Delivery-worker composition with four passed steps; actual delivery remains a separate claim. |

All four are `COMPLETE`. Their full step lists, expectations, plan digests and
execution digests are retained in `evidence.json` under `flights`. F06 returns the
original execution and step bodies. Current governing authority still determines
how to perform a new revision; a historical writer receipt is not blanket authority.

No target `capability-draft` artifacts were found by F02.3. That does **not** prove
that models were absent from source creation. The retained construction path is
deterministic declaration/composition; attribution of the original source to a
human or a particular inference model is not established by this packet.

## Composition and evolution

The family separates supplier acquisition, normalization, scoring, analysis,
report generation and delivery. The selected documents and procedure sources show:

```text
generate-executive-financial-report
  -> analyze-financial-position
     -> score-financial-performance
        -> normalize-financial-position
           -> fetch-finance15-module
           -> read-yahoo-financial-statements -> scrape-web-page
  -> governed report model / review model
  -> deterministic rendering and validation -> retained Markdown

fetch-financial-fundamentals -> fetch-finance15-module (four module requests)
deliver-financial-report -> retained source-run report -> author-workspace-file

Separate simulation/inspection routes:
analyze-financial-position-simulation -> fixture providers -> normalize / validate
analyze-financial-position-modules -> governed model snapshot -> normalize
simulate-financial-provider-streams -> simulated streams -> normalize
analyze-financial-position-circuit -> financial branches -> joined assessment
read-financial-circuit-fanout -> inspect the declared fan-out / join / refusal
```

This is a composition summary, not an assertion that every listed edge was exercised
under today's selected revision. F01.2 supplies declarations and bindings; F05.1
supplies the exact SQL modules behind dynamic dispatch. Runtime use of inference
does not prove inference authored the capability.

The operational history begins on October 15 with analysis, fixtures, model-generated
simulations, the circuit and fan-out reader. Live fundamentals were declared on
October 22; statements, normalization, scoring, the revised analyzer and executive
report followed on October 23; the delivery worker followed on October 25. Later
re-expressions include dispatcher migrations. Those migrations are not new financial
features. The analyzer already ran on October 15, so its October 23 `original` DSL
row is the first retained source of that kind, **not its birth**. [F02, F04, F06]

## Per-capability findings

The [capability detail](capabilities.md) provides each selected revision, feature
and scenario identity, inquiry count, original source digest, SQL dependencies,
operational results and exact declaration flights.

| Capability | Proven role and authoring pattern | Retained DSL registrations / capability versions | Specific finding |
| --- | --- | --- | --- |
| `deliver-financial-report` | Worker reads a source run's retained report and calls `author-workspace-file`; declared from DSL | 2 / 2 | One `DELIVERED`, two `FINANCIAL_REPORT_NOT_FOUND` outcomes. The successful receipt is Markdown over `stdio`. |
| `generate-executive-financial-report` | Composes analyzer, report/review inference, SQL rendering, validation and retention | 6 / 6 | 16 `GENERATED` outputs and one failed host run. Revisions include workspace propagation and deterministic validation. No hosted HTML acceptance is demonstrated. |
| `score-financial-performance` | SQL scoring over normalization; extends an existing dependency | 1 / 2 | One `SCORED`, one `PARTIAL`; these are distinct admitted outcomes, not an authoring success rate. |
| `normalize-financial-position` | Supplier/fallback composition and deterministic normalization | 2 / 2 | Six `NORMALIZED`, two `PARTIAL`; source and readback flights are retained. |
| `read-yahoo-financial-statements` | Composes three statement-page reads with SQL extraction | 1 / 2 | Two `STATEMENTS_READ`, one `NO_STATEMENTS`; latest retained run is November 2. |
| `fetch-financial-fundamentals` | Four module requests through `fetch-finance15-module`, with a SQL coordinator | 2 / 2 | One `FETCHED`, two `NO_EVIDENCE`; same initial build flight as the module capability. |
| `fetch-finance15-module` | Governed HTTP/provider binding for one supplier module; path, ticker and port revisions | 5 / 4 | No inquiries; history includes both failed and passing provider-repair expectations. |
| `read-financial-circuit-fanout` | SQL reader exposed as a capability; inspection of fan-out, join and refusal | 2 / 2 | Three `READ`; no inquiries. Original DSL exists, but no exact original-source execution join was recovered for timing. |
| `simulate-financial-provider-streams` | Five simulated streams through a governed model lane, then normalization | 0 / 4 | Real financial scenario exists, but selected capability authority remains a generic message promise and feature binding targets an older capability revision. |
| `analyze-financial-position-circuit` | Six scenarios: admission/fan-out, liquidity, leverage, valuation, scenarios and joined assessment | 0 / 3 | Same authority/binding drift; no inquiries. Four `VALIDATED`, four `REFUSED`. |
| `analyze-financial-position-modules` | Model-generated simulated fundamentals followed by deterministic normalization | 0 / 2 | Four `NORMALIZED`, four `NO_EVIDENCE`, three outputs without top-level status. Historical source-creation route is not joined here. |
| `analyze-financial-position-simulation` | Fixture-provider graph followed by normalization and validation | 0 / 2 | Six `VALIDATED`, two `REFUSED`, three outputs without top-level status. Simulation does not establish live-supplier acceptance. |
| `analyze-financial-position` | Live evidence → normalization/scoring → ratios, scenarios and validation | 2 / 3 | Four `VALIDATED`, three `REFUSED`. A flight explicitly proves both expected validation and expected refusal. |

Zero DSL registrations in this table means no matching retained DSL row, not an
absent or unbuildable capability. All 13 identities have selected scenarios and
operational run evidence. The two legacy authorities without selected
`CAPABILITY_DOCUMENT` wrappers still have financial scenario definitions. [F01–F04]

## Canonical completeness defects

| Finding | Direct evidence | Required reconciliation |
| --- | --- | --- |
| **13 greeting feature descriptions** | F01.3/F01.6: every feature says a caller supplies a name and receives a configured greeting | Replace inherited scaffold meaning with the financial feature promise and bounded acceptance criteria. Preserve feature identity and prior evidence. |
| **13 older embedded root-scenario references** | F01.6 joins each feature's `scenarioVersionPk` to the selected capability's actual scenario membership | Reconcile the feature revision and scenario membership; for the six-scenario circuit, account for the whole contributing composition. |
| **Two stale capability-feature bindings** | Circuit: bound capability version `4852179`, selected `4852210`; streams: bound `4852193`, selected `4852205` | Bind the reconciled feature to the intended capability revision and independently read it back. |
| **Two generic capability promises** | Circuit and streams authority says “write a database-defined message to standard output”; their selected scenario definitions are financial | Reconcile capability authority with the real scenario promise. Do not overwrite the working scenario with the scaffold. |
| **Three zero-inquiry records** | `fetch-finance15-module`, `read-financial-circuit-fanout`, `analyze-financial-position-circuit` in F01.1 | Add truthful discovery inquiries or establish the applicable admitted profile exception. |
| **Historical runs are not current-revision acceptance** | F04 retains historical graph digests; selected declarations and migrations can be later | Join acceptance to exact revisions, inputs and expectations before claiming current full authoring completeness. |

These are measured defects or specific evidence gaps. We have not computed
AUT-COMP attainment: the qualified accepted-unit denominator, admitted profiles and
all required checks are not joined here. Nor does the historical drift alone prove
that a required, comparable, previously passing authoring path is now blocked.

## Measured authoring time

F07 matches an earliest `original` source to a compiled declaration receipt using
**both exact capability ID and source digest** inside a retained flight execution.
It finds eight capabilities in seven distinct flights. A flight that declared two
capabilities is counted once. The unmatched original source belongs to the fan-out
reader. Four other targets have no retained original DSL source in this query.

| Measure | Observed value |
| --- | ---: |
| Timed flights / target capabilities represented | 7 / 8 |
| Mean flight start → flight end | **93.542479 s** |
| Median (`PERCENTILE_CONT`) | 83.444509 s |
| p90 / p95 (`PERCENTILE_DISC`) | 145.235077 s / 145.235077 s |
| Minimum / maximum | 79.650542 s / 145.235077 s |

All seven matched initial declaration flights completed. Their exact identities,
timestamps and execution digests are in F07.1–F07.3 and `evidence.json.timing`.
They include different amounts of SQL installation, readback, declaration and
other flight work. There is no per-capability division of a shared flight's duration.

**The mean time to fully author and accept a financial feature remains unmeasured.**
These timestamps omit original-intent intake, source composition, preparation,
review waiting and later fulfillment. The two statements are compatible: the
executed declaration stage is measured; the full lifecycle is not. This is a
historical cohort observation, not a new target, an SLO attainment claim or a
like-for-like improvement over the separate November 7 draft/build cohort.

## Operational evidence and delivery

F04 finds **93 host-admitted runs**: 92 host `completed`, one `failed`. Business
outcomes include refusal, missing evidence, partial results and error envelopes
inside completed host runs. Never report 92/93 as feature acceptance. F03.3's
103 estate execution facts are a different projection and are not extra runs.

Seven retained steps directly invoke these financial capabilities: five `PASSED`,
two `FAILED`. Flight `9db5700b-2689-435d-a772-054ed6fc471b` passes both an expected
`VALIDATED` result and an expected `REFUSED` result from the analyzer. The two
failed fetch expectations are in flights `41b48150-11c7-4765-8b63-1b902c27b67f`
and `96d25332-61a8-4703-94a5-2f2dc1407a47`; later restore evidence includes
passing flight `8de281ab-e6c1-4c76-bb3f-8b162ca7c399`. Compare the actual revision
and expectation before interpreting a refusal or a repair attempt. [F03.1, F06]

The 25 selected build/repair/migration/acceptance flights contain 22 `COMPLETE`
and three `DEVIATED` executions. They are selected by exact declaration receipts
or direct financial invocation; they are not a census of all engineering flights.
Some migration flights include many other capabilities. Do not turn this selected
cohort into a family-wide delivery reliability percentage.

Delivery is particularly concrete:

- Generator run `4771a18f-ea8f-457a-94d2-54e30e327aec` retained
  `MSFT-executive-financial-report-2026-10-25.md`.
- Worker run `864718df-bcfb-437d-89db-8c9a65c147f6` returned `DELIVERED` for
  `docs/reports/Financial/MSFT-executive-financial-report-2026-10-25.md`.
  Its receipt says `text/markdown`, 30,735 bytes, `surface: stdio`,
  `destinationRef: stdio:caller`, and matching content/readback digest
  `sha256:28fcc504e262f0e3e407aafbd73149f13aa02c943af03d7f61c1f3670cdf48bf`.
- Worker runs `19684792-dca8-41bf-8599-53c8bf263f87` and
  `b09536e5-5f48-4f42-9ca3-c343f329f0eb` returned `CELL_EXECUTION_FAILED` with
  `FINANCIAL_REPORT_NOT_FOUND: NO_REPORT` for source runs
  `3a3419cd-efd6-48aa-8a2c-cdcd819410ee` and
  `62216c57-82d0-490c-ade1-aed21c57645e`, respectively.

The successful receipt proves retained Markdown and emission on the caller's
channel. It does not prove that a browser catalog registered it, that an HTML
representation was produced, or that a user could open a hosted page. The two
later failures require reconciliation of their exact source-run output and
admitted request before being called regressions of the successful worker path.
This is analysis of that distinction, not a claim that the user's earlier HTML
delivery obligation has been fulfilled. [F04; selected worker contract in F01.2]

## Cheapest next estate work

1. Reuse the proven declaration/readback machinery to reconcile the canonical
   feature promises and scenario revisions. Address the two authority/binding
   defects and three inquiry gaps in the same bounded family reconciliation.
   Preserve completed procedures, execution graphs, source revisions and receipts.
2. Record exact current-revision completeness evidence under the existing authoring
   SLA. Query unresolved identity/revision joins instead of rebuilding operational
   capabilities or treating missing measurements as unavailable tooling.
3. For the report-delivery obligation, resume from the retained generated report
   and exact original request. A request for hosted HTML needs an explicit delivery
   workflow and an online readback; a Markdown `stdio` receipt cannot close it.
4. Retain request-start, stage-start/end, waiting dispositions, exact authoring-unit
   identity, revision and acceptance receipt so the full authoring SLI can be
   calculated later. This packet establishes the historical declaration-stage
   baseline without inventing the missing lifecycle endpoints.

These are recommendations owned by the estate, not newly admitted implementation
changes. Existing provider/API use does not open another implementation boundary.
No consumer change is justified by the feature metadata defects found here.

## Research orchestration and reproducibility

OV3's initial research run `2e9c82c4-3bba-9dcd-374e-5425e5206735` recovered scoped
history but ended `NO_PROGRESS` after repeated history calls. That is a research
orchestration failure, not evidence that capability creation is unavailable.
Its recovered work was preserved and supplemented with the SQL inspection.

System One run `c5ec99d9-4ed4-982e-0530-020d7f8e5df8` used `jev-1.14.0`,
3,473 input tokens and 275 output tokens. It assessed the bounded facts in one
call: preserve deterministic construction, reconcile canonical records, qualify
timing as stage-only, distinguish Markdown from HTML delivery, and treat missing
evidence as targeted work. This is inference over supplied facts, not independent
database verification or acceptance authority. Its exact input and response are
retained in [model assessment](model-assessment.json).

The bounded OV3 follow-up, `bcc7f00c-c3b0-c315-c12c-cda107421be9`, was admitted
but had no retained completion at the recorded identity read. Its input, run ID
and observation are preserved in [research orchestration](research-orchestration.json).
The local waiter was stopped after its requested wait limit; this does not cancel
the remote run. Reconcile that existing run before any retry. This packet's SQL
findings and completed System One assessment do not depend on the pending reply.

See [SQL map](sql-map.md) to reproduce the inspection. The scripts use only reads
of persistent state; table variables/temp tables are session-local. Captures were
read at the individual times recorded in `validation.json`, not in one cross-database
snapshot. Queries over history have no lower date bound; retained history is not a
claim of complete historical retention. Later state can change current-definition
and history counts. Use the pinned identities/digests to explain differences.
