# SQL inspection of the authoring reports

**Status: inspection guide and measured reconciliation, not new service requirements.**
This packet maps all three JSON reports at scalar-field level and both Markdown reports at
section level. It supplies independent SQL calculations, original run-output retrieval,
retained source bytes, expected results and explicit limits. The SQL was executed against
staging `sidefx` and `sfx-identity`; see [validation.json](validation.json) for results and
script hashes. No capability was invoked and no persistent database data was changed.

## Start here

1. Connect to `bpmsoftwaresolutions.database.windows.net` using your existing SQL access.
   Select **`sidefx`** for scripts 01–07, 10 and 11; **`sfx-identity`** for 08, 09 and 12.
   Each script checks the selected database. No cross-database connection or installation is needed.
2. Run each script in its entirety in a fresh query window. They are independent;
   numbers identify queries, not installation order. Script 11 has three documented cases.
   SELECT on the named tables and VIEW DEFINITION for script 07 are sufficient. Scripts use
   table variables/temp tables, OPENJSON and UTF-8 collations supported by Azure SQL.
3. Find your metric below. Use its `Qxx.n` result set, filters and expected result.
   For an individual JSON field, search its report-relative JSON pointer in
   [claim-map.json](claim-map.json). `originalReadback` gives script 12's exact parameters;
   `calculation` gives the SQL column and grouping selector for a derived statistic.
4. Keep original observations and current reconstructions separate. Script 08 retrieves
   retained outputs for all **83 distinct run IDs** explicitly named in the three JSON reports.
   Script 12 accepts any additional run ID. A changed live row does not silently revise history.

Set SSMS output limits high enough for `nvarchar(max)` or export complete results. A truncated
grid cell is not missing source. Script 12 uses OPENJSON values to avoid JSON_VALUE's
4,000-character string limit. Set `@embedded_json_field = N'text'` when the locator identifies
a retained JSON document inside a `retained-artifact.v1` response. NULL means the outer output.
An empty field result means the path/member is absent, not a verified zero or null.

## Finding-to-query map

Numbers below link to the complete scripts. The machine map preserves the exact expected
values; abbreviated values here are for navigation.

| Finding / report location | SQL and result sets | Expected result / inspection scope |
| --- | --- | --- |
| Baseline `/drafts`: cohort, identities and recovered bytes | [01](01-draft-metrics.sql) Q01.1, Q01.6, Q01.9–10; [08](08-identity-readbacks.sql) Q08.14, run `18ac8594-d915-bd33-39d5-7f60902c7843` | **40** pinned drafts, **18** capability names; all hashes and identities match. Original owned-artifact list has count 40. One principal's retained artifacts, not all admitted authoring units. |
| Baseline `/drafts/range` | 01 Q01.9 | First start `2026-10-22T17:28:37.9636612Z`; last retention `2026-11-07T21:06:45.3676254Z`. |
| Baseline `/drafts/statistics`, `/byCapability`, row durations | 01 Q01.2–4, Q01.6–7 | Mean **61.7438462175 s**, median **37.4453452 s**, p90 **120.3617638 s**, p95 **226.9134348 s**, min **23.2790173 s**, max **265.7760007 s**, sum **2469.7538487 s**. Q01.7 includes every statistic for all/ready/notReady and all 18 capabilities. |
| Ready fraction and repeated groups | 01 Q01.7, Q01.9 | **16 ready / 24 not ready**, 0.4 attempt fraction. Publication: 5 attempts/1 ready; passages: 7/2; advancing workflow: 4/0; object revision: 3/1. Not first-pass or product success. |
| Diagnostics, candidate restrictions and model fields | 01 Q01.5, Q01.8, Q01.10; [07](07-contracts.sql) Q07.4 | Preflight 13, syntax 6, contract-invalid 4, required-missing 4, object mismatch 3, statement mismatch 3, feature drift 1. Codes overlap. All draft modelProvider values are `google/gemini-select`. Inspect raw SQL candidates and diagnostics. |
| Baseline `/builds/rows`: four draft/flight joins | [03](03-flights.sql) Q03.1, Q03.4, Q03.8 | Receipt/publication/delivery/content builds: **90.5969030 / 92.0573071 / 80.0379625 / 89.3413816 seconds**. Exact draft IDs and execution digests are pinned. |
| Baseline `/builds/statistics`: all distributions | 03 Q03.5, Q03.7 | Mean draft **29.744383575 s**; draft-recorded→flight-start **2998.579817075 s**; execution **88.00838855 s**; final-draft-start→build-end **3116.3325892 s**. Q03.7 includes medians, nearest-rank tails and extrema. Gap/span × 100 ≈ **96.2%**; does not attribute that gap to idle/review time. |
| 16 passed steps, 8 closed obligations; creation `/buildPrecedent` | 03 Q03.2–3, Q03.6; 08 Q08.14, closure run `c354fb8d-27f1-580f-5257-01a8061006f4` | Four steps/build, one recorded attempt/step, two obligations/build. Publication closure COMPLETE/CLEARED/PROMISE_CLOSED. Actual expectations visible. Build closure is not complete feature acceptance. |
| Baseline `/buildReports`, plan digests and report prose | [02](02-retained-sources.sql) Q02.1–3; 03; [09](09-identity-state.sql) Q09.3–4; 08 Q08.12–14 | Exact report bytes, execution steps and recording snapshots. Publication's `5f3aa01d…` is the outer OV3 research run: its nested retained report is readable by digest although the outer run is NO_PROGRESS. |
| History `/ledger`: counts and latest eight changes | [04](04-ledger.sql) Q04.1–3; 08 Q08.2–3, Q08.14 | **790 = 498 capability-from-dsl + 262 engineering-change + 26 engineering-revision + 4 owner-sql**. **changed_at ≥ Oct 7 00:00 and < Nov 7 21:22 UTC**. Inspect original `changes` for historical installedNow. Change records include revisions, not unique features. |
| History `/flightLineage`: 786 rows and 18 names | [05](05-step-lineage.sql), sole JSON `value`; 08 Q08.4 | **786** registrations, **18** tested names, **7** passing groups, **11** without passes. Preserves reader's first-2,000-byte parsing and all-registration counting; no event-date/expectation filter or latest-only deduplication. |
| Exact lineage counts | 05; 08 Q08.4 | passed/failed/other/flights: apply-declared **637/10/64/321**; apply-data **35/0/0/13**; promote **9/3/6/18**; draft-object **7/2/1/6**; start-workflow **2/0/0/2**; install-revision **1/0/0/1**; draft-capability **1/5/3/8**. Flight counts overlap. |
| History `/activity`: admitted and missing nested instances | [11](11-activity.sql), `@case=1,2,3`; 08 Q08.5, Q08.14 | Drafter: **6 admitted / 9 expected nested / 9 missing**, incomplete; all six activity states ACTIVE. Canonical: **0/0/0**, complete only under its interval/counting law. Workflow: **0/1/1**, incomplete. Original intervals/asOf embedded. |
| Four returned drafts despite ACTIVE activity; monthly refusal | 01 Q01.10; 08 Q08.14 for drafter runs named in activity; 11's validation conditions | Returned drafts `4b79803c…`, `7762d480…`, `d55a5617…`, `e58d6f1b…` and refusal diagnostics. Reader source rejects >24-hour intervals; that condition alone does not prove a particular external rejected attempt occurred. |
| History `/historyJob`: counts, scopes, times, digests | [06](06-history-batches.sql) Q06.1–4, Q06.7; 08 Q08.11 | **17/29 retained, 12 missing, 18,729 mixed rows**: admission 813, lineage 647, operations 2007, runs 15262. Pinned batch bodies and original compile=false request, not today's latest version. |
| Fixtures and compile disposition | 06 Q06.5–6 | October 14: three rows, `api-run-1` twice and `cli-run-1`, source `estate-acceptance-2026-10-14`. Lineage: **335 NOT_COMPILED + 312 NOT_COMPILED (earlier source)**; not 647 compiler failures. |
| History workflow-start and promotion reports | 02 Q02.3; [10](10-estate-retention.sql) Q10.2; 09 Q09.3; 08 Q08.12 | Each retains four passed steps; original STEPS_PASSED reports have two gaps and no execution timestamps. Untimed precedents, not zero-duration successes. |
| Financial-report failure / retained PDF obligation | 03; 10 Q10.3; 02 report bytes; 08 Q08.12 | Flight `f7231edd…`: **DEVIATED, 46.0743602 seconds, 1/3 obligations closed**. PDF VERIFIED; finalizer ready=false; renderer NOT_RUN. Does not prove later HTML delivery. |
| Creation `/contracts`, `/draftFlightPlanner` | 07 Q07.1–2; 08 Q08.9, Q08.14 | Eight pinned documents: seven contracts plus planner. Inspect meaning, input/output schemas, optional/default fields and build-versus-first-call behavior. |
| Creation `/dslAdmission` | 07 Q07.3; 08 Q08.9 | Exact authority digest and original `kinds`: capability-from-dsl is ADMITTED **change kind**, with its payload and verification recipe. Not an executable capability of that name. |
| Creation `/promotionImplementation`; history `/installedDrafter` | 07 Q07.4; 08 Q08.10 | Both inspected module UTF-8 hashes matched current source. Promotion: prepare→register→author→prove→return, read result-set contract and deferred/proven input-presence labeling. Drafter: read-only single-procedure shape. Source branches and labels are not successful invocation proof. |
| Both `/systemOne` observations | 08 Q08.6; [12](12-inspect-run-field.sql) | `jev-1.14.0`: history **21655 input / 248 output tokens**; baseline **2884/166**. Exact choices/confidence/probabilities. `inputProjection` is research-supplied bounded evidence, not another independent observation. |
| History `/registry` and five model batches | 08 Q08.7, Q08.6, Q08.14 | **813**, grouped by namespaceId: **717 sidefx:capabilities / 96 sidefx:platform-capabilities**. `mode` is a different field and cannot calculate this split. Five batch run IDs in JSON. |
| History `/durableCheckpoint` | 08 Q08.8; 09 Q09.1–2 | Original thread revision **9**, covered sequence **2**, conversation **OPEN**, fulfilled/open/partial obligations and references. Current thread is a separate check. |
| Baseline `/ov3Report`, `/researchContinuation` | 08 Q08.1, Q08.13–14; 10 Q10.1; 12 | Corrected `6074ce02…`, superseded `f0db9bf8…`, NO_PROGRESS/CONTEXT_EXCEEDED runs, original replies and committed pursuit revisions. Request byte limit is not model token capacity. |
| Full-authoring mean, completeness and recommendations | 01, 03, 06, 08 provide bounded premises; report coverage and governing SLA provide claim limits | Full-authoring mean is **unmeasured, not zero**. No fabricated admission-to-completeness join. Route/continuation rules and investigations are reasoned or prescriptive, not installed-workflow receipts. |
| File/request hashes, observation metadata, tool-policy correction | [coverage.json](coverage.json) and original external evidence; no SQL assertion | Original file hashes require those exact bytes; request hashes require transport/canonicalization evidence. `blocked by policy` came from an external tool. Report hashes pin supplied documents, not those external receipts. |

## Identity, time and counting rules

- [coverage.json](coverage.json) SHA-256 pins all five reports. Claim-map pointers use RFC 6901;
  script-12 locators use SQL JSON paths. Every scalar is mapped, including nulls, provenance
  and interpretations. Markdown section ranges account for all prose/tables. Mapping coverage
  does not make every recommendation a SQL fact.
- Script 02 checks 100 report references to retained content bytes. Definition, request and
  local-file hashes are different identities. Module hashes use UTF-8, matching the installed
  reader; HASHBYTES directly over NVARCHAR instead hashes UTF-16 and produces a different value.
- Draft duration is recordedAt−startedAt. Flight duration is endedAt−startedAt, **not**
  recording close−open or report generation. Flight strings omit a zone; the reports' estate-UTC
  interpretation is preserved. Datetime precision is 100 ns. Means use decimal durations,
  median is the sorted midpoint, tails use nearest rank. A **0.0000001-second** comparison
  tolerance accommodates JSON floating-point serialization, not missing evidence.
- Q03 selects each promise's last registration at/before execution start and shows its row ID
  and digest. It joins obligations to execution step results; compare the original closure/report
  independently. Missing attempts arrays use the reporter's fallback of 1, not proof that a
  NOT_RUN capability executed. Q10.3 exposes actual arrays/results.
- Q05 limits registrations to the original read start, `2026-11-07T21:23:18.864`;
  `@read_as_of=NULL` shows current registrations. Its declared-capability lookup remains current.
  Deleted/backfilled rows or newer definitions cannot be reconstructed from a cutoff alone;
  Q08.4 preserves the original observation.
- Q11 inlines the installed read-only calculation. It retains availability cutoffs and bounded
  intervals, and derives expected nested counts from retained steps/pursuits. Source restriction
  state is current, not historized. Reconcile differences against Q08.5.
- Identity `run_completion.material_digest` covers completion material, not necessarily
  output_json alone. This packet does not claim hashing displayed output independently verifies it.
- Managed `conversation.thread` and estate `objective-pursuit:*` artifacts are distinct retained
  state. A conversation ID need not occur in both systems. Recording, execution, run and plan
  IDs are not interchangeable.

## Inspection and maintenance

Delivery scope record `authoring-report-sql-inspection-2026-11-08`: the owner's request is
formal inspection of the five named reports. This supporting documentation packet supplies
SQL, mappings, local verification and measured readbacks. Effects are database reads and
session-local temporary state only. It changes no application, schema, capability, lifecycle
or target. The scope record is not an estate accepted-change classification or SLO receipt.
Delivery follows the repository's documentation-only direct-to-main rule.

[validation.json](validation.json) records executed script hashes, observations, numerical
comparisons and qualified limits. [verify-map.py](verify-map.py) checks every JSON scalar,
Markdown section, pinned report hash and linked SQL file. This is an offline documentation
check, not a product SLO tracker:

```powershell
python docs/sla/authoring-sql-inspection/verify-map.py
```

Preserve any discrepancy, inspect the original run and append a new observation. Do not
replace cohort digests or cutoffs with “latest” to make it disappear. SQL can inspect evidence
and recompute measurements; it cannot turn a model inference, source condition, missing join
or documentation rule into proof of feature fulfillment.
