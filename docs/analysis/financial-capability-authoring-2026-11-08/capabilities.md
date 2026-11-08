# Per-capability authoring evidence

**Dated record â€” 2026-11-08.** See the [analysis](README.md), [SQL map](sql-map.md) and [exact evidence](evidence.json). Selected state is estate 34. Historical runs do not automatically accept the selected revision.

## deliver-financial-report

Selected capability PK `111581`, version `4952665`, definition `249074`; 2 retained versions; inquiry count 1; selected scenario count 1; root count 1.

Definition digest: `sha256:1fddd3ae14afe130468a65a81250d34056a5bbbf83402e925706d57f0f817a57`.

**Selected authority intent:** A worker flight capability: deliver the executive financial report of one generate-executive-financial-report run routed to the worker as a worker-message.v1: the report address (content digest and name) is read from the source run's retained output in the sfx-identity evidence store, the report text from the retained content in the estate, and the report is authored through author-workspace-file into the message's workspace at the worker's scope (docs/reports/Financial/&lt;name&gt;), so the watcher of that workspace creates the file whether or not the report request named a workspace

**Selected authority outcome:** financial-report-delivery.v1 DELIVERED with the authored workspace-file.v1 result; a source run with no retained report is refused FINANCIAL_REPORT_NOT_FOUND, retained text that is missing FINANCIAL_REPORT_CONTENT_NOT_RETAINED; an authoring failure is FAILED with its result

**Feature reconciliation (F01.3/F01.6):**

| Feature version | Bound capability version | Selected scenario | Embedded feature scenario | Check |
| --- | --- | --- | --- | --- |
| `183420` | `4952665` | `114134` | `114133` | DIFFERENT_OR_UNBOUND |

The linked feature still describes the configured greeting. Reconcile the feature promise and revision references with the financial scenarios below.

**Selected scenarios (F01.4/F01.5):**

- `deliver-financial-report` â€” version `114134`, definition `249069`. Input `worker-message.v1` â†’ event `deliver-financial-report-requested` â†’ outcome `financial-report-delivery.v1`.
  Given a worker message naming a generate-executive-financial-report run, sql-database-reader bound to the provider port deliver-financial-report-source with the DATA_SOURCE sfx-identity-database, and author-workspace-file bound to the provider port deliver-financial-report-author. When the report address is read from the source run, its text from the retained content, and the report is authored at the worker's scope. Then the report returns DELIVERED with its workspace file.

**Construction history (F02/F03.4):**

- 2026-10-25T04:04:51.084: original, source PK `299`, `sha256:5cc6209f0a213630cf285b33eeb345723ec6d380e83dc461f56403b02cd9f4cc`; byte check MATCH. Authoring reference: `capability-from-dsl`.
- 2026-10-30T02:10:09.889: re-expression, source PK `460`, `sha256:15d0c97afd9dcf0a8cf51aa6a087264e7753f868effbfba5efccbbf143e35146`; byte check MATCH. Authoring reference: `capability-from-dsl`.

Capability-linked ledger rows: 2. Exact recorded declaration steps:

- `a586db3d-129c-4e9f-b6cd-b9a02982b953` / `declare-deliver-financial-report`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:2eab36783b398a1ad2df773c317b0e14dc7e4e62dba95204b0fbb31eb3a88af3`.
- `7ee2db39-1d9f-4557-89b4-e8e97024735f` / `move-deliver-financial-report`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:6674a11735162b6ed290df38332e6121c5a104e6128021d03138d1e8ffd095f8`.

**Declared SQL dependencies (F05):**

No named procedure association in the selected document subset. Inline SQL, declared ports or separately selected scenario bindings may still execute; absence here does not establish absence of implementation.

Selected document operation count: 5. Provider-port kinds: `generic-capability-invocation.v1`, `sda-authority-transformation-port.v1`, `sda-embodiment-plan-port.v1`.

**Operational history (F04):**

3 admitted runs, from `2026-10-25T04:09:30.4260849+00:00` through `2026-10-25T11:21:06.556879+00:00`. Host states: completed 3. Output statuses: DELIVERED 1; NO_STATUS 2. `NO_STATUS` means no top-level status at the inspected JSON path, not a fabricated success/failure classification.

## generate-executive-financial-report

Selected capability PK `111538`, version `4952561`, definition `247621`; 6 retained versions; inquiry count 3; selected scenario count 1; root count 1.

Definition digest: `sha256:7d6d02f970216d424d28fb17abdd748d65505b61c2d0fc7f697534bdefb364f9`.

**Selected authority intent:** Generate a professional executive financial report for one ticker - analyze its financial position from fetched evidence, name the company, and have the governed model lane write the analyst commentary and a second governed pass review it against every writing rule, validate every calculation and the mechanical writing rules deterministically, and run as a trial of candidate rules (headline, executive summary, insights, strengths, risks, what to watch, bottom line, data caveats) from that analysis only, around computed tables (scorecard, valuation, reference DCF, scenario grid, liquidity and leverage, health checks, inputs and sources, reference deviations, evidence chain, model testimony); the report is retained as an owned markdown artifact

**Selected authority outcome:** executive-financial-report.v1 GENERATED with the report address (artifact id, content digest), the report file authored through author-workspace-file into the request's workspace with its delivery receipt, and the model testimony; PARTIAL when the model gives no narrative; NOT_RETAINED when the report is not stored

**Feature reconciliation (F01.3/F01.6):**

| Feature version | Bound capability version | Selected scenario | Embedded feature scenario | Check |
| --- | --- | --- | --- | --- |
| `183344` | `4952561` | `114043` | `114036` | DIFFERENT_OR_UNBOUND |

The linked feature still describes the configured greeting. Reconcile the feature promise and revision references with the financial scenarios below.

**Selected scenarios (F01.4/F01.5):**

- `generate-executive-financial-report` â€” version `114043`, definition `247616`. Input `executive-financial-report-request.v3` â†’ event `generate-executive-financial-report-requested` â†’ outcome `executive-financial-report.v1`.
  Given a ticker. When the position is analyzed from fetched evidence, the company is named, the governed model writes the commentary and the report is rendered and retained. Then the executive financial report in markdown, retained as an owned artifact and delivered on the calling channel, with the model testimony.

**Construction history (F02/F03.4):**

- 2026-10-23T03:35:37.96: original, source PK `226`, `sha256:5021971f5c1ae16e03241536aa4e0fed197b5b8fb7802fb95c54ee4cb42e3df7`; byte check MATCH. Authoring reference: `capability-from-dsl`.
- 2026-10-23T03:58:27.186: re-expression, source PK `227`, `sha256:bbfcd5906f6fd3efe7740deded127924d8daec6594c2b56b2ee7fd4d2853c63e`; byte check MATCH. Authoring reference: `capability-from-dsl`.
- 2026-10-23T10:25:41.163: re-expression, source PK `230`, `sha256:60e871ce7a43b8a41cb41c04617db258fc274bf72d7255d81ddb1a2a2208916e`; byte check MATCH. Authoring reference: `capability-from-dsl`.
- 2026-10-23T11:53:08.936: re-expression, source PK `231`, `sha256:763f89447d733b0c9afc210c1aeed42525699e41f7a293fb20e9cde81ff8f4cc`; byte check MATCH. Authoring reference: `capability-from-dsl`.
- 2026-10-23T12:40:29.296: re-expression, source PK `232`, `sha256:32410b6bea51a36e43f6297f79dbb568d05ef3d4ff94216d1d916ae9ef878f2d`; byte check MATCH. Authoring reference: `capability-from-dsl`.
- 2026-10-30T02:23:38.382: re-expression, source PK `471`, `sha256:447b92aabfe083e4a05914853000469f133088c2edf0a8127d7e7f9704c4d7e6`; byte check MATCH. Authoring reference: `capability-from-dsl`.

Capability-linked ledger rows: 6. Exact recorded declaration steps:

- `f1a384c3-35f8-48d1-b957-e6b80571b4a0` / `declare-report-capability`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:963523e09ab6dc5055aff1c4dc7c0ab6e06aa8bd623ab10c51315901626326e3`.
- `36168ef6-b9c3-49ee-9dfa-4c94d7900f2b` / `redeclare-report-capability`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:0e5ae01b28f23315efaf6514eef24198bb403f024810df8b697db61973aca4a5`.
- `e088aea7-d10f-4bc8-a49c-8b6bbb39cef9` / `redeclare-report`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:3f2c9eefd222a05bd2ab94b86e197eaf78607fda392bca9b5316d58e23dc461c`.
- `27a4202c-90e1-4cd8-a567-d2ecd8275967` / `redeclare-report`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:ee4c7da35c41d0480bf57f6ba789a4c3515364d123857c02068ea0c51fe937f2`.
- `51486af7-48e6-4df9-a648-f52ed9058af7` / `redeclare-report`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:3fdeb36f07c712f7b1b609a33bf8398812b91fa2e6c409ddbc4e48a6513ea9e7`.
- `7ee2db39-1d9f-4557-89b4-e8e97024735f` / `move-generate-executive-financial-report`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:e4ac7e32f57582f8ac0a49d07a543611eaa723308c5775c4bd544241e7b9ac4d`.

**Declared SQL dependencies (F05):**

- `analysis.finance_executive_report_finish` â€” current definition `sha256:50fccfcd2c4c89405f4386140878204caa3dee20747d0ef0abf21ceb10b9bf13`.
- `analysis.finance_executive_report_render` â€” current definition `sha256:d9bb2e0d5c388f1cfdf3bd7bd866601fccb3a04018fa6ef29ce79640fc544f49`.
- `analysis.finance_executive_report_review` â€” current definition `sha256:d2e656f0d24bcbbb97e463003a1f0cc9774f1fb99c6ca26c852c44bdd8c9894f`.
- `analysis.finance_executive_report_step` â€” current definition `sha256:14db5f310d94b5cd99c36fe32eb67a3b98909204cc885446b9e0bffd39a89623`.
- `analysis.finance_executive_report_validate` â€” current definition `sha256:84daf06c58ad0421860657d056c06cb4c27ba38ff2a440551dd27a85c071ff18`.
- `analysis.finance_executive_report_validate_rules` â€” current definition `sha256:3ac7f07aad36fd9ea6e2a90b7089abe432a48a0dc4ff581f65f33eb74231451c`.

Selected document operation count: 18. Provider-port kinds: `generic-capability-invocation.v1`, `sda-authority-transformation-port.v1`, `sda-embodiment-plan-port.v1`, `sda-projected-capability-invocation-port.v2`.

**Operational history (F04):**

17 admitted runs, from `2026-10-23T12:45:52.6821249+00:00` through `2026-10-25T04:06:57.3921434+00:00`. Host states: completed 16; failed 1. Output statuses: GENERATED 16; NO_STATUS 1. `NO_STATUS` means no top-level status at the inspected JSON path, not a fabricated success/failure classification.

## score-financial-performance

Selected capability PK `111537`, version `4952551`, definition `247507`; 2 retained versions; inquiry count 3; selected scenario count 1; root count 1.

Definition digest: `sha256:380a22c538db85cff53eeade464be951481cff4e8f044a76cf403c1782d0308e`.

**Selected authority intent:** Score one ticker's financial performance with the StockScout FPA score - normalize its financial position, value it with the reference DCF (five projections at an 8% WACC and a 2.5% terminal growth), and weigh liquidity, leverage, profitability, growth, valuation, efficiency, stability and cash flow into a total and a letter grade, with the owner-approved deviations from the reference reported beside the reference values

**Selected authority outcome:** fpa-score.v1 with the status (SCORED, PARTIAL or NO_EVIDENCE), the score out of 7.75, the grade, every component, the overvaluation penalty, the DCF and its assumptions, the reference deviations and the sourced inputs

**Feature reconciliation (F01.3/F01.6):**

| Feature version | Bound capability version | Selected scenario | Embedded feature scenario | Check |
| --- | --- | --- | --- | --- |
| `183342` | `4952551` | `114034` | `114033` | DIFFERENT_OR_UNBOUND |

The linked feature still describes the configured greeting. Reconcile the feature promise and revision references with the financial scenarios below.

**Selected scenarios (F01.4/F01.5):**

- `score-financial-performance` â€” version `114034`, definition `247502`. Input `score-financial-performance-request.v1` â†’ event `score-financial-performance-requested` â†’ outcome `fpa-score.v1`.
  Given a ticker. When the financial position is normalized, valued by the DCF and weighed into the FPA score. Then the score, the grade, the components, the DCF and the sourced inputs.

**Construction history (F02/F03.4):**

- 2026-10-23T01:40:04.069: original, source PK `224`, `sha256:594e4d1d4e9c500673ccb39ec60d29724a2d899d41e53448585f3df538247f9a`; byte check MATCH. Authoring reference: `capability-from-dsl`.

Capability-linked ledger rows: 1. Exact recorded declaration steps:

- `055503c5-d8cf-4727-befd-8f5a48195a08` / `declare-scorer`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:6ecf55909efafb76a2d9528cfe0d0a574709535a30d3e2154b9c35fa877b7185`.

**Declared SQL dependencies (F05):**

- `analysis.finance_fpa_score_step` â€” current definition `sha256:bc839d6625f83f4ba432d942ca5e79e28788c45a1c0aa18498346b949f4e854e`.

Selected document operation count: 3. Provider-port kinds: `sda-embodiment-plan-port.v1`, `sda-node-consumer-runtime.v1`.

**Operational history (F04):**

2 admitted runs, from `2026-10-23T01:42:28.1889105+00:00` through `2026-11-02T02:45:57.1478317+00:00`. Host states: completed 2. Output statuses: PARTIAL 1; SCORED 1. `NO_STATUS` means no top-level status at the inspected JSON path, not a fabricated success/failure classification.

## normalize-financial-position

Selected capability PK `111536`, version `4952549`, definition `247481`; 2 retained versions; inquiry count 2; selected scenario count 1; root count 1.

Definition digest: `sha256:5ed43ebc71d274b036e4847cb374baf7c1d2723523f36746ff8b2fc41ed5623b`.

**Selected authority intent:** Gather and normalize one ticker's financial position into the FPA score inputs the way the StockScout reference does - RapidAPI yahoo-finance15 financial-data and statistics first, the scraped Yahoo Finance statements, chart price and key statistics as the fallback when RapidAPI is unavailable or rate-limited, and the reference's own ratios from the statements - naming every input's source and listing any missing input

**Selected authority outcome:** financial-position-inputs.v1 with the status (NORMALIZED, PARTIAL or NO_EVIDENCE), the ticker, whether a fallback was used, every input with its value and source, the missing inputs and one attempt per source

**Feature reconciliation (F01.3/F01.6):**

| Feature version | Bound capability version | Selected scenario | Embedded feature scenario | Check |
| --- | --- | --- | --- | --- |
| `183340` | `4952549` | `114032` | `114031` | DIFFERENT_OR_UNBOUND |

The linked feature still describes the configured greeting. Reconcile the feature promise and revision references with the financial scenarios below.

**Selected scenarios (F01.4/F01.5):**

- `normalize-financial-position` â€” version `114032`, definition `247476`. Input `normalize-financial-position-request.v1` â†’ event `normalize-financial-position-requested` â†’ outcome `financial-position-inputs.v1`.
  Given a ticker, the RapidAPI fundamentals modules and the Yahoo Finance pages. When each source is read in turn and the inputs are normalized with their sources. Then the FPA score inputs with their sources, the missing inputs and the attempts.

**Construction history (F02/F03.4):**

- 2026-10-23T01:26:48.195: original, source PK `223`, `sha256:fcec20bb59b2500c168585eaca2973a653466d11b8db4d0501030636a5245dd5`; byte check MATCH. Authoring reference: `capability-from-dsl`.
- 2026-10-30T03:42:56.993: re-expression, source PK `526`, `sha256:556dad9df5b7d77bc258712fe567967a78a1cab188779adc77df989af3af19c0`; byte check MATCH. Authoring reference: `capability-from-dsl`.

Capability-linked ledger rows: 2. Exact recorded declaration steps:

- `1cdce289-df55-4e92-bc57-b9fd4f61d29f` / `declare-normalizer`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:e8498f7bace98527cf703027812c3fe356ee37aa15be9b21580b8006e201e522`.
- `03bd99de-939d-4d56-8683-ad66507fe881` / `move-normalize-financial-position`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:ea45459515309a8119b2462bf2ec4b660bcdc6aae615118204651592934bda0e`.

**Declared SQL dependencies (F05):**

- `analysis.finance_position_normalize_step` â€” current definition `sha256:623f7b031f035588f7fd86604fa52e70790099040487b0c474d1bf4f3ced8d66`.

Selected document operation count: 11. Provider-port kinds: `generic-capability-invocation.v1`, `sda-embodiment-plan-port.v1`.

**Operational history (F04):**

8 admitted runs, from `2026-10-23T01:30:26.3725022+00:00` through `2026-10-23T15:28:25.5024252+00:00`. Host states: completed 8. Output statuses: NORMALIZED 6; PARTIAL 2. `NO_STATUS` means no top-level status at the inspected JSON path, not a fabricated success/failure classification.

## read-yahoo-financial-statements

Selected capability PK `111535`, version `4952547`, definition `247454`; 2 retained versions; inquiry count 2; selected scenario count 1; root count 1.

Definition digest: `sha256:948537d255047413b7edae8d704f36ea4be1562ad430936c26d0c03a2b48756b`.

**Selected authority intent:** Read a ticker's balance sheet, income statement and cash flow from Yahoo Finance the way the StockScout YahooFinanceWebScraper.Financials does - scrape the three statement pages through scrape-web-page and parse each into its periods and its rows by label, one value per period, with the scraped page's testimony

**Selected authority outcome:** financial-statements.v1 with the status (STATEMENTS_READ, PARTIAL or NO_STATEMENTS), the ticker, and each statement's periods, rows, unit, HTTP status, URL and response hash

**Feature reconciliation (F01.3/F01.6):**

| Feature version | Bound capability version | Selected scenario | Embedded feature scenario | Check |
| --- | --- | --- | --- | --- |
| `183338` | `4952547` | `114030` | `114029` | DIFFERENT_OR_UNBOUND |

The linked feature still describes the configured greeting. Reconcile the feature promise and revision references with the financial scenarios below.

**Selected scenarios (F01.4/F01.5):**

- `read-yahoo-financial-statements` â€” version `114030`, definition `247449`. Input `read-yahoo-financial-statements-request.v1` â†’ event `read-yahoo-financial-statements-requested` â†’ outcome `financial-statements.v1`.
  Given a ticker and the general-purpose scraper. When each statement page is scraped and parsed into periods and rows. Then the three statements with their testimony and a named status.

**Construction history (F02/F03.4):**

- 2026-10-23T01:12:47.055: original, source PK `222`, `sha256:72a5949d192fbb7dbfd4796239c1fd3b7fb47d3f029d182bb7664569bc981aa1`; byte check MATCH. Authoring reference: `capability-from-dsl`.

Capability-linked ledger rows: 1. Exact recorded declaration steps:

- `991d330f-37d4-4b30-a850-b150a88ec641` / `declare-statements-reader`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:57ba3909cb800b4e3d06cd23bc0a619976a08153fb9da4d8db0a483dfd7ac94a`.

**Declared SQL dependencies (F05):**

- `analysis.finance_statements_scrape_step` â€” current definition `sha256:6a0c785aadb08ed71648a063182c76d82823c43b4685c9013dc4249c1d08d4af`.

Selected document operation count: 7. Provider-port kinds: `sda-embodiment-plan-port.v1`, `sda-node-consumer-runtime.v1`.

**Operational history (F04):**

3 admitted runs, from `2026-10-23T01:14:26.7319063+00:00` through `2026-11-02T14:54:47.3504765+00:00`. Host states: completed 3. Output statuses: NO_STATEMENTS 1; STATEMENTS_READ 2. `NO_STATUS` means no top-level status at the inspected JSON path, not a fabricated success/failure classification.

## fetch-financial-fundamentals

Selected capability PK `111533`, version `4952540`, definition `247367`; 2 retained versions; inquiry count 2; selected scenario count 1; root count 1.

Definition digest: `sha256:7bb1e3276d454af265558be2ccbcd327b5caf129461ece871e39ae3d8b795617`.

**Selected authority intent:** Fetch one ticker's financial fundamentals live from the declared primary supplier - the financial-data, statistics, balance-sheet and income-statement modules of rapidapi/yahoo-finance15 v1 stock modules through the RAPID_API_KEY vault credential - and return them in the shape the module normalizer reads, with one attempt per module and a named outcome when evidence is missing

**Selected authority outcome:** fetched-financial-fundamentals.v1 with the status (FETCHED, PARTIAL or NO_EVIDENCE), the ticker, the supplier and binding, the modules and one attempt per module

**Feature reconciliation (F01.3/F01.6):**

| Feature version | Bound capability version | Selected scenario | Embedded feature scenario | Check |
| --- | --- | --- | --- | --- |
| `183334` | `4952540` | `114025` | `114024` | DIFFERENT_OR_UNBOUND |

The linked feature still describes the configured greeting. Reconcile the feature promise and revision references with the financial scenarios below.

**Selected scenarios (F01.4/F01.5):**

- `fetch-financial-fundamentals` â€” version `114025`, definition `247362`. Input `fetch-financial-fundamentals-request.v1` â†’ event `fetch-financial-fundamentals-requested` â†’ outcome `fetched-financial-fundamentals.v1`.
  Given a ticker, the yahoo-finance15 provider and the RAPID_API_KEY vault credential. When each fundamentals module is fetched through the governed exchange and kept. Then the fetched modules with their attempts and a named status.

**Construction history (F02/F03.4):**

- 2026-10-22T19:56:14.717: original, source PK `215`, `sha256:fe86cf3aa329691b14be094f735ee149f70ca80d321ed74baa473e66d08fb3ac`; byte check MATCH. Authoring reference: `capability-from-dsl`.
- 2026-10-30T02:13:34.247: re-expression, source PK `465`, `sha256:a1dee89fb5e39efbe3c3635e9145f188fbde47d52d50e7154675771a891486cc`; byte check MATCH. Authoring reference: `capability-from-dsl`.

Capability-linked ledger rows: 2. Exact recorded declaration steps:

- `629367a8-62c9-4153-8270-17e2fe7633d5` / `declare-fundamentals-fetch`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:aef1d052da57071161f361a8c21aebf58babd638791aa53fa692c8196f529279`.

**Declared SQL dependencies (F05):**

- `analysis.finance_fundamentals_fetch_step` â€” current definition `sha256:2a566253fa8fb338838af312de3ec882914ab33afe1c184b66b4eb7e5e5fd8f8`.

Selected document operation count: 9. Provider-port kinds: `generic-capability-invocation.v1`, `sda-embodiment-plan-port.v1`.

**Operational history (F04):**

3 admitted runs, from `2026-10-22T20:02:02.0657265+00:00` through `2026-10-23T01:06:35.7173693+00:00`. Host states: completed 3. Output statuses: FETCHED 1; NO_EVIDENCE 2. `NO_STATUS` means no top-level status at the inspected JSON path, not a fabricated success/failure classification.

## fetch-finance15-module

Selected capability PK `111532`, version `4952545`, definition `247420`; 4 retained versions; inquiry count 0; selected scenario count 1; root count 1.

Definition digest: `sha256:642a82d168cff9337869f80c898ce75053045afa181529563f94cfcbfd40e857`.

**Selected authority intent:** Fetch one fundamentals module of one ticker from rapidapi/yahoo-finance15 (GET api/v1/markets/stock/modules, the endpoint the StockScout YahooFinanceService calls) through the RAPID_API_KEY vault credential, returning the parsed response with its provider testimony, or the named transport failure with the provider's redirect location

**Selected authority outcome:** The provider response is returned with its binding, endpoint digest and response hash; transport failure is explicit with the redirect location

**Feature reconciliation (F01.3/F01.6):**

| Feature version | Bound capability version | Selected scenario | Embedded feature scenario | Check |
| --- | --- | --- | --- | --- |
| `183332` | `4952545` | `114023` | `114022` | DIFFERENT_OR_UNBOUND |

The linked feature still describes the configured greeting. Reconcile the feature promise and revision references with the financial scenarios below.

**Selected scenarios (F01.4/F01.5):**

- `fetch-finance15-module` â€” version `114023`, definition `247335`. Input `fetch-finance15-module-request.v1` â†’ event `fetch-finance15-module-requested` â†’ outcome `fetch-finance15-module-result.v1`.
  Given the yahoo-finance15 provider and the RAPID_API_KEY vault credential are configured. When the module of the ticker is fetched through the governed exchange. Then the parsed provider response with its testimony, or the explicit transport failure.

**Construction history (F02/F03.4):**

- 2026-10-22T19:55:07.259: original, source PK `214`, `sha256:308f0d01d8d8d0e8fe1c9cffb90c9b9184e35003c352ec81c0331a2c9318873f`; byte check MATCH. Authoring reference: `capability-from-dsl`.
- 2026-10-22T20:06:38.843: re-expression, source PK `216`, `sha256:1d90135a3481f2ab6a7e07a1ece2f2d6bff00f13a967f9835a892c28dcbbc2d4`; byte check MATCH. Authoring reference: `capability-from-dsl`.
- 2026-10-23T00:42:36.882: re-expression, source PK `219`, `sha256:215d1e386a946ec13a163e971c36f9483f6e83bed95f0864cfa4f68f6c94a480`; byte check MATCH. Authoring reference: `capability-from-dsl`.
- 2026-10-23T00:55:26.767: re-expression, source PK `220`, `sha256:b6755f3c9625c63b1fbf6ac6b38cbf742dc88b2accbc823f462c764851d8e7cb`; byte check MATCH. Authoring reference: `capability-from-dsl`.
- 2026-10-23T01:02:44.787: re-expression, source PK `221`, `sha256:b33c434aa38cdf61ff3728396e1965d4f17b8435b89bc6741fa07e10dbb02f46`; byte check MATCH. Authoring reference: `capability-from-dsl`.

Capability-linked ledger rows: 5. Exact recorded declaration steps:

- `629367a8-62c9-4153-8270-17e2fe7633d5` / `declare-module-fetch`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:c817ba7969b0908844d335a0148788bd22b437d4f1921745859b6c6e37100011`.
- `58eec4fc-83d2-47f3-81c5-8f98b37ada09` / `redeclare-module-fetch`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:78bacd48138006938a7b9371e6a713cc554be91334326501a0a6389cf8b34aab`.
- `8aa834b7-e9cb-402c-bd97-fd7f083b4bc1` / `redeclare-module-fetch`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:927bdc9ced84e839ced5df00b6b737069fd942be67943d5735b5977cd7a4d6eb`.
- `d6217fe0-663a-44b5-b1f2-fa050bbe4d2b` / `redeclare-module-fetch`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:f960a8c3638d6f3f9fc92a4e98c1a472048f681998e573bff1e69abb8ecb642c`.
- `1ca3a6bc-c657-44cd-b4a5-bf8929787c09` / `redeclare-module-fetch`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:d8e28bc180d9e0b02168419c9c783c6bb41d271fd04ec2de489036172bb90bfe`.

**Declared SQL dependencies (F05):**

No named procedure association in the selected document subset. Inline SQL, declared ports or separately selected scenario bindings may still execute; absence here does not establish absence of implementation.

Selected document operation count: 5. Provider-port kinds: `sda-authority-transformation-port.v1`, `sda-external-credential-reference-binding-port.v1`, `sda-governed-http-exchange-port.v1`.

**Operational history (F04):**

5 admitted runs, from `2026-10-23T00:44:18.0373744+00:00` through `2026-10-24T21:46:33.4441847+00:00`. Host states: completed 5. Output statuses: FAILED 2; FETCHED 2; NO_STATUS 1. `NO_STATUS` means no top-level status at the inspected JSON path, not a fabricated success/failure classification.

## read-financial-circuit-fanout

Selected capability PK `111390`, version `4852212`, definition `242261`; 2 retained versions; inquiry count 0; selected scenario count 1; root count 1.

Definition digest: `sha256:fe60e55dd24ce1efe7770b6386d66a06ba2f9e66eac617bd4a07af3c1b846ee4`.

**Selected authority intent:** Read the declared four-branch fan-out, dispatch bounds, join slots and named refusal path

**Selected authority outcome:** The fan-out READ; an invalid request refuses

**Feature reconciliation (F01.3/F01.6):**

| Feature version | Bound capability version | Selected scenario | Embedded feature scenario | Check |
| --- | --- | --- | --- | --- |
| `183049` | `4852212` | `113834` | `113598` | DIFFERENT_OR_UNBOUND |

The linked feature still describes the configured greeting. Reconcile the feature promise and revision references with the financial scenarios below.

**Selected scenarios (F01.4/F01.5):**

- `read-financial-circuit-fanout` â€” version `113834`, definition `244871`. Input `read-financial-circuit-fanout-request.v1` â†’ event `read-financial-circuit-fanout-requested` â†’ outcome `read-financial-circuit-fanout-result.v1`.
  Given the financial position circuit is declared in the estate. When the fan-out read inspects the declared graph. Then branches, dispatch bounds, join slots and the refusal path return.

**Construction history (F02/F03.4):**

- 2026-10-15T21:49:40.416: original, source PK `3`, `sha256:5e01120c0318a6eb9b91e4e6585c22ad5785c16495e6f96510e84d5bff608e38`; byte check MATCH. Authoring reference: `capability-from-dsl`.
- 2026-10-29T00:46:49.379: re-expression, source PK `418`, `sha256:7ead4f6a8ec9dfb0080e892804c9a4958de92e05b0751d3062e85cb0ffbac8b2`; byte check MATCH. Authoring reference: `capability-from-dsl`.

Capability-linked ledger rows: 1. Exact recorded declaration steps:

- `b0da862b-1893-480d-b5ab-8fcb126e4991` / `purify-read-financial-circuit-fanout`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:87bf4ae7097e4404874d5796c161e0fd74340f65bd395304ed959807235e31e7`.

**Declared SQL dependencies (F05):**

- `analysis.read_financial_circuit_fanout` â€” current definition `sha256:240033258c0cfcee2fc0bb34d6ea8429f07a3604e11d2874da59a8a86a193d5e`.

Selected document operation count: 4. Provider-port kinds: `sfx-estate-credential-port.v1`, `sfx-estate-run-statement-port.v1`, `sfx-vault-host-read-port.v1`, `sfx-vault-reference-open-port.v1`.

**Operational history (F04):**

3 admitted runs, from `2026-10-15T21:49:48.5493168+00:00` through `2026-10-29T00:52:02.8271326+00:00`. Host states: completed 3. Output statuses: READ 3. `NO_STATUS` means no top-level status at the inspected JSON path, not a fabricated success/failure classification.

## simulate-financial-provider-streams

Selected capability PK `111387`, version `4852205`, definition `242144`; 4 retained versions; inquiry count 3; selected scenario count 1; root count 1.

Definition digest: `sha256:1df89abc8fbf701a3f17c4f5ba55bd345189d5afb1aab32476db0646cfa1b4cb`.

**Selected authority intent:** write a database-defined message to standard output

**Selected authority outcome:** the caller observes the configured message

**Feature reconciliation (F01.3/F01.6):**

| Feature version | Bound capability version | Selected scenario | Embedded feature scenario | Check |
| --- | --- | --- | --- | --- |
| `183034` | `4852193` | `113590` | `113574` | DIFFERENT_OR_UNBOUND |

The linked feature still describes the configured greeting. Reconcile the feature promise and revision references with the financial scenarios below.

**Selected scenarios (F01.4/F01.5):**

- `simulate-financial-provider-streams` â€” version `113590`, definition `242157`. Input `simulation-analysis-request.v1` â†’ event `simulate-financial-provider-streams-requested` â†’ outcome `financial-evidence-snapshot.v1`.
  Given a ticker symbol. When every simulated provider stream authors its endpoint payload through the governed model lane and the chain admits the accumulated evidence. Then the admitted financial evidence snapshot is returned.

**Construction history (F02/F03.4):**

No exact retained DSL source registration was found. Selected declarations/scenarios and operational evidence exist; the original construction route remains unjoined in this packet.

Capability-linked ledger rows: 0. Exact recorded declaration steps:

No exact `capability_from_dsl` step receipt was recovered. This is not proof that declaration never occurred.

**Declared SQL dependencies (F05):**

No named procedure association in the selected document subset. Inline SQL, declared ports or separately selected scenario bindings may still execute; absence here does not establish absence of implementation.

No selected `CAPABILITY_DOCUMENT` wrapper. Inspect the separately selected financial scenario definitions; do not substitute the generic capability promise for their meaning.

**Operational history (F04):**

12 admitted runs, from `2026-10-15T12:17:38.5427434+00:00` through `2026-10-16T21:27:31.365654+00:00`. Host states: completed 12. Output statuses: NORMALIZED 6; NO_EVIDENCE 3; NO_STATUS 3. `NO_STATUS` means no top-level status at the inspected JSON path, not a fabricated success/failure classification.

## analyze-financial-position-circuit

Selected capability PK `111380`, version `4852210`, definition `242221`; 3 retained versions; inquiry count 0; selected scenario count 6; root count 1.

Definition digest: `sha256:04454e87579cb3ce15b0a434822dd341c9546e4c0da7d2fc993ccd3cf4a98d0f`.

**Selected authority intent:** write a database-defined message to standard output

**Selected authority outcome:** the caller observes the configured message

**Feature reconciliation (F01.3/F01.6):**

| Feature version | Bound capability version | Selected scenario | Embedded feature scenario | Check |
| --- | --- | --- | --- | --- |
| `183019` | `4852179` | `113547` | `113546` | DIFFERENT_OR_UNBOUND |

The linked feature still describes the configured greeting. Reconcile the feature promise and revision references with the financial scenarios below.

**Selected scenarios (F01.4/F01.5):**

- `analyze-financial-position-circuit` â€” version `113547`, definition `241618`. Input `simulation-analysis-request.v1` â†’ event `analyze-financial-position-circuit-requested` â†’ outcome `financial-evidence-snapshot.v1`.
  Given a ticker symbol. When the governed model lane authors the fundamentals, the estate normalizes the snapshot and the declared broadcast group admits its independent branches. Then the admissible evidence snapshot is delivered to the responsible computations.
- `analyze-financial-position-circuit-assessment` â€” version `113597`, definition `242234`. Input `financial-branch-evidence.v1` â†’ event `analyze-financial-position-circuit-assessed` â†’ outcome `financial-position-assessment.v1`.
  Given each of the four required branch slots (liquidity, leverage, valuation, scenarios) carries one evidence product. When the all-required join admits the assembled evidence and every declared check is evaluated. Then VALIDATED when every check holds, otherwise REFUSED with the missing branches and failed checks named.
- `analyze-financial-position-circuit-leverage` â€” version `113549`, definition `241630`. Input `financial-evidence-snapshot.v1` â†’ event `analyze-financial-position-circuit-leverage-requested` â†’ outcome `financial-branch-evidence.v1`.
  Given the broadcast group admitted the leverage responsibility. When the leverage evidence mechanic reads the admitted snapshot. Then the leverage evidence product is collected.
- `analyze-financial-position-circuit-liquidity` â€” version `113548`, definition `241624`. Input `financial-evidence-snapshot.v1` â†’ event `analyze-financial-position-circuit-liquidity-requested` â†’ outcome `financial-branch-evidence.v1`.
  Given the broadcast group admitted the liquidity responsibility. When the liquidity evidence mechanic reads the admitted snapshot. Then the liquidity evidence product is collected.
- `analyze-financial-position-circuit-scenarios` â€” version `113596`, definition `242230`. Input `financial-evidence-snapshot.v1` â†’ event `analyze-financial-position-circuit-scenarios-requested` â†’ outcome `financial-branch-evidence.v1`.
  Given the broadcast group admitted the scenarios responsibility. When the scenario band mechanic evaluates the declared valuation grid over the admitted snapshot. Then the scenario band evidence product is collected.
- `analyze-financial-position-circuit-valuation` â€” version `113595`, definition `242224`. Input `financial-evidence-snapshot.v1` â†’ event `analyze-financial-position-circuit-valuation-requested` â†’ outcome `financial-branch-evidence.v1`.
  Given the broadcast group admitted the valuation responsibility. When the valuation evidence mechanic reads the admitted snapshot. Then the valuation evidence product is collected.

**Construction history (F02/F03.4):**

No exact retained DSL source registration was found. Selected declarations/scenarios and operational evidence exist; the original construction route remains unjoined in this packet.

Capability-linked ledger rows: 0. Exact recorded declaration steps:

No exact `capability_from_dsl` step receipt was recovered. This is not proof that declaration never occurred.

**Declared SQL dependencies (F05):**

No named procedure association in the selected document subset. Inline SQL, declared ports or separately selected scenario bindings may still execute; absence here does not establish absence of implementation.

No selected `CAPABILITY_DOCUMENT` wrapper. Inspect the separately selected financial scenario definitions; do not substitute the generic capability promise for their meaning.

**Operational history (F04):**

8 admitted runs, from `2026-10-15T11:06:54.3053876+00:00` through `2026-10-15T21:51:06.7666777+00:00`. Host states: completed 8. Output statuses: REFUSED 4; VALIDATED 4. `NO_STATUS` means no top-level status at the inspected JSON path, not a fabricated success/failure classification.

## analyze-financial-position-modules

Selected capability PK `111374`, version `4852170`, definition `241473`; 2 retained versions; inquiry count 3; selected scenario count 1; root count 1.

Definition digest: `sha256:d5eb46b74c54d05aeb418bfd1994659d131db9e37209ac572dc696d113055acf`.

**Selected authority intent:** Resolve simulated financial fundamentals for a ticker through the governed model lane so the whole analysis runs before any live market request

**Selected authority outcome:** The four provider module payloads authored by gemini and normalized to the evidence snapshot, or a named no-evidence refusal

**Feature reconciliation (F01.3/F01.6):**

| Feature version | Bound capability version | Selected scenario | Embedded feature scenario | Check |
| --- | --- | --- | --- | --- |
| `183006` | `4852170` | `113536` | `113535` | DIFFERENT_OR_UNBOUND |

The linked feature still describes the configured greeting. Reconcile the feature promise and revision references with the financial scenarios below.

**Selected scenarios (F01.4/F01.5):**

- `analyze-financial-position-modules` â€” version `113536`, definition `241468`. Input `simulation-analysis-request.v1` â†’ event `analyze-financial-position-modules-requested` â†’ outcome `financial-evidence-snapshot.v1`.
  Given a ticker symbol and an optional scenario count. When the governed model lane authors the four module payloads and the estate extracts and normalizes them. Then the evidence snapshot carrying the position, or a named no-evidence refusal.

**Construction history (F02/F03.4):**

No exact retained DSL source registration was found. Selected declarations/scenarios and operational evidence exist; the original construction route remains unjoined in this packet.

Capability-linked ledger rows: 0. Exact recorded declaration steps:

No exact `capability_from_dsl` step receipt was recovered. This is not proof that declaration never occurred.

**Declared SQL dependencies (F05):**

- `analysis.finance_build_sim_model_request` â€” current definition `sha256:710d467d2399e66fce5629b5d2efc0a29bf7fa05c848f30eb23a6bcef614d69d`.
- `analysis.finance_model_snapshot` â€” current definition `sha256:e50a827b6d7908192d081924450c58cbd540d68625891d258c195c6d462e88dd`.
- `analysis.finance_normalize_modules` â€” current definition `sha256:ddf9199c05255472b9fe87a6ded1feaa145f2d02f18e67f32e9d9cd749af0a19`.

Selected document operation count: 5. Provider-port kinds: `sda-authority-transformation-port.v1`, `sda-embodiment-plan-port.v1`, `sda-projected-capability-invocation-port.v2`.

**Operational history (F04):**

11 admitted runs, from `2026-10-15T10:49:09.6135671+00:00` through `2026-10-15T22:21:31.0018209+00:00`. Host states: completed 11. Output statuses: NORMALIZED 4; NO_EVIDENCE 4; NO_STATUS 3. `NO_STATUS` means no top-level status at the inspected JSON path, not a fabricated success/failure classification.

## analyze-financial-position-simulation

Selected capability PK `111367`, version `4852160`, definition `241340`; 2 retained versions; inquiry count 3; selected scenario count 1; root count 1.

Definition digest: `sha256:96919906f2473a490b6b6c343e12d393ba77e143dbc5658dbb7c93a1f8517252`.

**Selected authority intent:** Analyze a financial position from provider-supplied fundamentals, simulated through declared fixture providers so the whole graph runs before any live request

**Selected authority outcome:** The analysis VALIDATED with provider provenance; a ticker no provider serves reads REFUSED with the attempt trace

**Feature reconciliation (F01.3/F01.6):**

| Feature version | Bound capability version | Selected scenario | Embedded feature scenario | Check |
| --- | --- | --- | --- | --- |
| `182992` | `4852160` | `113526` | `113525` | DIFFERENT_OR_UNBOUND |

The linked feature still describes the configured greeting. Reconcile the feature promise and revision references with the financial scenarios below.

**Selected scenarios (F01.4/F01.5):**

- `analyze-financial-position-simulation` â€” version `113526`, definition `241335`. Input `simulation-analysis-request.v1` â†’ event `analyze-financial-position-simulation-requested` â†’ outcome `simulation-analysis-result.v1`.
  Given the fixture providers serve the declared module payloads. When the fetch chain, normalization and validation run over the carrier. Then a validated analysis with provenance, or a refusal carrying the attempt trace.

**Construction history (F02/F03.4):**

No exact retained DSL source registration was found. Selected declarations/scenarios and operational evidence exist; the original construction route remains unjoined in this packet.

Capability-linked ledger rows: 0. Exact recorded declaration steps:

No exact `capability_from_dsl` step receipt was recovered. This is not proof that declaration never occurred.

**Declared SQL dependencies (F05):**

- `analysis.finance_fixture_fetch_166` â€” current definition `sha256:5b743ff294f4066c71652047eca8c954631d538dfe2c5ff49d5ab0c9f2ec849d`.
- `analysis.finance_fixture_fetch_fin15` â€” current definition `sha256:30714487081efd5203ed905089bf1c9c7c07a92d5d84c6308518ad664d7ea772`.
- `analysis.finance_fixture_fetch_rt1` â€” current definition `sha256:c6b46f790c0b3228b240dbef031df64b2ab5d57e1f56757b297b5dbc3f31311a`.
- `analysis.finance_normalize_modules` â€” current definition `sha256:ddf9199c05255472b9fe87a6ded1feaa145f2d02f18e67f32e9d9cd749af0a19`.
- `analysis.finance_validate_from_evidence` â€” current definition `sha256:621fc8cf157974c660cd76dd24fc1b269f91f63dc8d2ffb1f4dba0c86e1913df`.

Selected document operation count: 5. Provider-port kinds: `sda-embodiment-plan-port.v1`.

**Operational history (F04):**

11 admitted runs, from `2026-10-15T08:30:39.7326464+00:00` through `2026-10-15T13:00:59.4773703+00:00`. Host states: completed 11. Output statuses: NO_STATUS 3; REFUSED 2; VALIDATED 6. `NO_STATUS` means no top-level status at the inspected JSON path, not a fabricated success/failure classification.

## analyze-financial-position

Selected capability PK `111334`, version `4952552`, definition `247520`; 3 retained versions; inquiry count 3; selected scenario count 1; root count 1.

Definition digest: `sha256:0e7b4e9e2b78983c69234c96cae0d4926e817cbe5b6c2515a80acb1d633487c6`.

**Selected authority intent:** Analyze one ticker's financial position over fetched evidence - normalize and score it (RapidAPI yahoo-finance15 first, the scraped Yahoo Finance pages as the fallback), compute its valuation, liquidity and leverage ratios, the DCF scenario grid and its convergence, and validate it against the declared checks, with every input's source and every source attempt's testimony

**Selected authority outcome:** financial-analysis-result.v2 VALIDATED when the position passes every declared check (current ratio at least 1, debt to equity at most 2.5, interest coverage at least 1, a scenario band with spread), REFUSED with a finding for each failed check, NO_EVIDENCE when no source gives a market price, with the FPA score and the evidence

**Feature reconciliation (F01.3/F01.6):**

| Feature version | Bound capability version | Selected scenario | Embedded feature scenario | Check |
| --- | --- | --- | --- | --- |
| `182926` | `4952552` | `114035` | `113451` | DIFFERENT_OR_UNBOUND |

The linked feature still describes the configured greeting. Reconcile the feature promise and revision references with the financial scenarios below.

**Selected scenarios (F01.4/F01.5):**

- `analyze-financial-position` â€” version `114035`, definition `247515`. Input `financial-position-request.v2` â†’ event `analyze-financial-position-requested` â†’ outcome `financial-analysis-result.v2`.
  Given a ticker. When the position is normalized from fetched evidence, scored, analyzed and checked. Then the analysis VALIDATED or REFUSED with findings, the FPA score and the evidence.

**Construction history (F02/F03.4):**

- 2026-10-23T02:07:00.779: original, source PK `225`, `sha256:6588cd3a510b9fee36d40f1a1e8a451484dd2a6d238fd2b655bd761814e32b85`; byte check MATCH. Authoring reference: `capability-from-dsl`.
- 2026-10-30T01:02:27.863: re-expression, source PK `437`, `sha256:282e97a2eab3d6639eaae9c35152f58b4842efc857de6b4021cbb7ffe321145b`; byte check MATCH. Authoring reference: `capability-from-dsl`.

Capability-linked ledger rows: 2. Exact recorded declaration steps:

- `348172e0-3b3b-4e20-969f-8c4184eb2c70` / `declare-analyzer`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:5b222e143c3c9c91effda2e964261e98e06426ca8547068cad3b07f26109ce33`.
- `36b15b8c-8162-4059-84b7-7cb6acac10c0` / `move-analyze-financial-position`: step `PASSED`, declaration `COMPILED`, actual `COMMITTED`; receipt `sha256:b0a86a1f821f4b9794b15ac1654e21ea414fd46d10fe5115adba9578ed4db267`.

**Declared SQL dependencies (F05):**

- `analysis.finance_position_analysis_step` â€” current definition `sha256:e0a0c8609465699df15379e5a9d360c9aa626ccb04fda1f0464946aec8391589`.

Selected document operation count: 3. Provider-port kinds: `generic-capability-invocation.v1`, `sda-embodiment-plan-port.v1`.

**Operational history (F04):**

7 admitted runs, from `2026-10-15T06:58:01.7349809+00:00` through `2026-10-23T02:10:04.3328858+00:00`. Host states: completed 7. Output statuses: REFUSED 3; VALIDATED 4. `NO_STATUS` means no top-level status at the inspected JSON path, not a fabricated success/failure classification.
