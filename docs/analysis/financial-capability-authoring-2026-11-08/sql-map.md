# SQL inspection map

**Dated record — 2026-11-08.** These queries reproduce the [analysis](README.md).
The seven baseline scripts were executed successfully against their named staging database.
[Validation](validation.json) retains the exact script/capture hashes and read times.

Open each script in SSMS or another SQL client and execute the entire batch. Use
`sidefx` for 01, 02, 03, 05, 06 and 07; use `sfx-identity` for 04. Each script
checks the database name. No cross-database connection, SQLCMD variable, stored
procedure deployment or persistent write is required. Table variables/temp tables
are session-local. Script 01 pins estate 34; scripts 06/07 explicitly pin the
flight/source identities used by the timing and construction analysis.

| Script / result | Observed rows | Reproduces |
| --- | ---: | --- |
| [01-canonical.sql](01-canonical.sql), F01.1 | 13 | Identity, selected capability version/definition digest, inquiries, retained version count, exact selected feature-reference count, scenario/root counts. |
| F01.2 | 24 | 13 CAPABILITY definitions plus 11 CAPABILITY_DOCUMENT wrappers, exact authority JSON, retained declaration bodies and byte checks. |
| F01.3 | 13 | Feature binding revision, selected capability revision, feature definition identity/digest/body. Two bindings target older capability versions. |
| F01.4 | 18 | Actual selected capability/scenario membership and root flags. |
| F01.5 | 18 | Selected financial Gherkin, input/event/outcome tags, contracts, scenario version and definition digest. |
| F01.6 | 13 | All 13 feature descriptions contain the configured greeting; all 13 embedded scenario versions differ from the selected capability's corresponding scenario version. No selected-scenario join is NULL. |
| [02-authoring-history.sql](02-authoring-history.sql), F02.1 | 23 | Nine original sources and 14 re-expressions, across nine identities; dates, authoring references, full DSL, source digests and independent byte checks. |
| F02.2 | 22 | Capability-linked declaration changes, including `scaffold CREATE` for seven distinct identities and `scaffold EXISTING` revisions. |
| F02.3 | 0 | Matching retained capability-draft artifacts, without a principal filter. Zero does not establish original creator/model identity. |
| [03-flight-evidence.sql](03-flight-evidence.sql), F03.1 | 7 | Direct financial capability steps, five PASSED and two FAILED, with exact expectations, actuals and original bodies. |
| F03.2 | 250 | **Discovery only:** text mentions across 164 distinct step registrations. Shared prefixes and repeated references overlap. Never use 250 as an authoring/dependency count. |
| F03.3 | 103 | Estate execution facts. These are a different projection from host runs. |
| F03.4 | 21 | Exact `capability_from_dsl` receipts, joined by declared capability ID, retaining source/document digests and distinct step/declaration statuses. |
| [04-run-evidence.sql](04-run-evidence.sql), F04.1 | 93 | Host run/completion rows across all principals for the exact 13 identities; original run/output JSON, graph digests, host state and output status. |
| [05-object-history.sql](05-object-history.sql), F05.1 | 20 | Pinned capability/procedure associations derived from selected documents; 19 distinct procedures, their current source and UTF-8 hashes. |
| F05.2 | 47 | Exact object-linked engineering history; 47 unique change PKs. Shared procedures are deduplicated for this result. |
| [06-flight-detail.sql](06-flight-detail.sql), F06.1 | 25 | Selected retained flight execution bodies: 22 COMPLETE and three DEVIATED; exact plan/execution digests and byte checks. |
| F06.2 | 282 | All retained step bodies of those selected flights, including steps concerning other capabilities. Not 282 financial-authoring steps. |
| [07-authoring-timing.sql](07-authoring-timing.sql), F07.1 | 9 | Earliest original DSL source per target with one; exact capability + source-digest join into compiled execution receipts. Eight JOINED, one NO_EXACT_EXECUTION_JOIN. |
| F07.2 | 7 | Distinct joined flights, start/end, nanosecond-based seconds and execution digests. Shared builds count once. |
| F07.3 | 1 | Count, mean, continuous median, discrete p90/p95, min and max of F07.2. |

## Claim-to-calculation map

| Report finding | Exact calculation / JSON location |
| --- | --- |
| All 13 targets present | F01.1 has 13 unique `capability_id` rows with non-NULL selected version/definition; `evidence.capabilities[].identity`. |
| Two generic capability promises | In F01.2 CAPABILITY rows, inspect `$.semantics.authority.userStory` and `$.semantics.authority.experience`; circuit and streams retain the message scaffold. Do not infer this from nullable physical projection columns. |
| All 13 feature promises drifted | F01.6 `feature_description` says configured greeting; compare F01.5 financial steps and F01.2 meaning. |
| All 13 feature scenario references differ | Count F01.6 `feature_scenario_version_pk <> selected_scenario_version_pk`; all selected joins are populated. |
| Two stale capability-feature links | F01.3 `is_selected_capability_revision = 0`. This does not mean the feature entity itself is absent. |
| Three missing inquiry sets | F01.1: all of `relevant_inquery_1/2/3` are NULL/empty; identify the three names. No admitted-profile exception is established here. |
| 23 sources / nine capabilities / nine originals | F02.1 row count, distinct `capability_id`, grouped `source_kind`; every `byte_check = MATCH`. |
| Seven recorded scaffold creations | Distinct F02.2 `capability_id` where `note = 'scaffold CREATE'`; not the number of all capabilities ever created. |
| Proven declaration mechanics | Join F03.4 `source_digest` to F02.1 and `document_digest` to the writer receipt's output; inspect corresponding F06 steps and their exact expectations. |
| 19 procedures / 47 object changes | F05.1 distinct `object_name`; F05.2 distinct `engineering_change_pk`. The association list comes from the 11 selected document wrappers, not all possible legacy bindings. |
| 93 operational runs / 92 host completions / one failure | F04.1 count unique `run_id`, group `state`. Per-capability status tables group `result_status`, rendering SQL NULL as `NO_STATUS`. |
| Operational history interval | Min/max F04.1 `admitted_at`: 2026-10-15T06:58:01.7349809+00:00 through 2026-11-02T14:54:47.3504765+00:00. |
| Expected refusal can pass | F03.1 analyzer step whose `expectation` is `$.status = REFUSED`, `actual = REFUSED`, `status = PASSED`. |
| Declaration-stage mean 93.542479 s | F07.3 `mean_seconds = 93.5424790571`. Exactly seven distinct flight durations; no time assigned to the unmatched source or four no-source targets. |
| Markdown delivery, not hosted HTML proof | F04.1 worker run `864718df-bcfb-437d-89db-8c9a65c147f6`: `$.workspaceFile.delivery` gives media type, surface, destination, digest/readback and bytes. Generator run `4771a18f-ea8f-457a-94d2-54e30e327aec` gives report identity. |
| Two later missing-report outcomes | F04.1 worker runs `19684792-dca8-41bf-8599-53c8bf263f87` and `b09536e5-5f48-4f42-9ca3-c343f329f0eb`: `$.code` and `$.message`. |
| Per-capability contracts and providers | F01.2 document `contracts`, `scenarios[].operations`, `scenarios[].portBindings`; dynamic SQL dispatch details in F05.1. F01.5 supplies legacy scenario semantics where a document wrapper is absent. |

## Interpretation rules

- F01.1's `projected_*` physical columns are NULL in this readback. The actual
  semantic authority is in F01.2; NULL projections do not mean no intent or promise.
- F01.2's `NO_DOCUMENT_BYTES` on CAPABILITY rows is inapplicable to that object
  kind. Only CAPABILITY_DOCUMENT wrappers promise the referenced document bytes;
  all 11 wrappers passed their byte check.
- A capability version count, DSL source count, writer receipt count, flight count
  and host run count each measures something different. Do not substitute one for
  another or deduplicate by capability name when measuring attempts.
- F04's `material_digest` is the completion material digest, not a hash of the
  output JSON alone. `NO_STATUS` means the inspected top-level status is absent;
  inspect `output_json` for an error envelope or a different shape.
- Historical graph digests are retained in `evidence.runs[].graphs`. No automatic
  equivalence between those graphs and today's selected declaration is asserted.
- Source/feature/execution JSON is decoded as UTF-8. SQL module text is converted
  under the UTF-8 collation **before** hashing the bytes. Binary and default
  database collations are made explicit where text identities are compared.
- F07 fails explicitly on multiple retained execution revisions for the same
  flight, or invalid timestamps, rather than silently choosing a favorable row.
  The current seven-row cohort contains all matching flights, not just a filter
  on successful status. They happen to all be COMPLETE.
- Query results are retained-state readbacks, not one database transaction across
  systems. Rerunning later can legitimately yield more history or new selected
  revisions. Compare identities and digests before interpreting a count change.

## Offline calculation and validation

`build-evidence.py` is a research projection, not a consumer feature or estate
workflow. It reads seven SQL captures and excludes full financial report content,
full procedure bodies and credentials from the committed analysis. Each capture
has this envelope:

```json
{"database":"sidefx","observedAt":"UTC timestamp","resultSets":[{"columns":["query_id"],"rows":[{"query_id":"F01.1"}]}]}
```

Name the captures `financial-authoring-01-canonical.json` through
`financial-authoring-07-authoring-timing.json`, matching each SQL basename. To
rebuild into a separate comparison directory:

```powershell
python docs/analysis/financial-capability-authoring-2026-11-08/build-evidence.py --captures C:/temp --output C:/temp/financial-authoring-recheck
python docs/analysis/financial-capability-authoring-2026-11-08/verify.py
```

The second command checks the committed snapshot, hashes, attribution and timing
calculations offline. It issues no database or API requests. System One's analysis
request/response is retained separately in `model-assessment.json`; its choices
are not counted as additional empirical evidence.

## Delivery continuation readback

[08-delivery-readback.sql](08-delivery-readback.sql) runs in `sidefx` and contains the exact read-only queries used during the continuation. It inspects current state; it does not recreate the earlier baseline.

| Result | Evidence | Claim limit |
| --- | --- | --- |
| F08.1 | Current capability and feature revisions for all 13 family members, selected bindings, inquiries and retained feature versions | Compare exact revision pairs with [delivery-current-evidence.json](delivery-current-evidence.json). Its family capture preceded the separate inquiry repair; that flight has its own independent readback. |
| F08.2 | Current circuit scenario variants | The reconciliation receipt records the exact variant-set digest; a scenario revision alone is insufficient. |
| F08.3 | Bounded authoring-unit table and declaration discovery | Missing matches are unresolved joins, not proof of unavailable tooling. |
| F08.4 | Retained artifact-kind inventory | Discovery does not establish an accepted authoring unit or its full lifecycle endpoints. |

The [continuation report](delivery-progress.md) separates structural reconciliation from the original HTML delivery and full authoring SLO fulfillment.
