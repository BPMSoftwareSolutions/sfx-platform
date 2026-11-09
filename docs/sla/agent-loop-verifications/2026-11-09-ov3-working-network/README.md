# OV3 working network (estate v75): foundational invariants, contracts and the variability they enable

**Status:** dated research record, 2026-11-09. Not governing. All times UTC.
Every number below comes from a retained query output or an offline analyzer output in this folder.

Frame used throughout: **invariant** (held fixed upstream) → **contract** (its boundary) →
**downstream consumer** → **variability the consumer is free to exercise because of that contract**.

## 1. Sources and provenance

| Source | Identity | Used by |
| --- | --- | --- |
| Working estate | `C:\source\repos\bpm\dbs\sidefx.v75.bacpac` (479,787,706 bytes), imported to Azure SQL `sidefx-v75-working` | Q01, Q03, Q04, Q07, Q08, Q09 |
| Broken estate | `C:\source\repos\bpm\dbs\sidefx.v76.broken-ov3..bacpac` (481,382,304 bytes), imported to `sidefx-v76-broken` | Q01, Q02, Q03, Q07, Q10 |
| Live estate `sidefx` | read-only, Q04 only | Q04 |
| Identity `sfx-identity` | live, read-only; READ_COMMITTED_SNAPSHOT on | Q05, Q06 |

- **Import patch.** SqlPackage 170.0.94 and 170.4.83 both refuse both bacpacs. `analysis.render_scenario_topology_page`
  contains JavaScript `$(` (22 occurrences, identical in both snapshots, not part of OV3), which DacFx parses as a
  SQLCMD variable. The imported copies replace `$(` with `$ (` (same JavaScript) and carry a recomputed `model.xml`
  checksum. The original bacpacs are unchanged.
- **Import fidelity.** The imported controller differs from live only by its trailing newline
  ([q04-live](outputs/q04-live.json), [q04-v75](outputs/q04-v75.json); `identicalToLiveExceptTrailingNewline: true` in
  [a2](outputs/a2-invariant-evidence.json) `declaration.controller`).
- **Execution.** Each `.sql` file was executed exactly as written by a read-only runner kept outside this repository
  (this repository has no database client). Every output records the query file SHA-256, database, execution time
  and row count. The queries run unchanged in SSMS or Azure Data Studio.
- **Not committed (size).** Q01 outputs: v75 SHA-256 `394416be…389f1c` (22,056 rows), v76 `0385e41f…71cf6c3` (22,075 rows).
  Q06 export: SHA-256 `00216171…f3bbc`, 60,357 chunks ([manifest](outputs/q06-export-manifest.json)).
  Re-run the queries to regenerate them.

| Query | Database | Output |
| --- | --- | --- |
| [Q01](queries/q01-selected-definitions.sql) selected declarations | v75, v76 | diffed by [diff-selections.mjs](analyze/diff-selections.mjs) into [a0](outputs/a0-declaration-diff.json) |
| [Q02](queries/q02-change-timeline.sql) controller and packet change timeline | v76 | [q02-v76](outputs/q02-v76.json) |
| [Q03](queries/q03-ov3-network.sql) declared OV3 network | v75, v76 | [q03-v75](outputs/q03-v75.json), [q03-v76](outputs/q03-v76.json) |
| [Q04](queries/q04-controller-identity.sql) working controller identity and source | live, v75 | [q04-live](outputs/q04-live.json), [q04-v75](outputs/q04-v75.json) |
| [Q05](queries/q05-ov3-run-outcomes.sql) OV3 run outcomes since 2026-10-22 | identity | [q05-identity](outputs/q05-identity.json) (953 runs) |
| [Q06](queries/q06-ov3-trace-chunks.sql) native traces of the same runs | identity | decoded by [decode-traces.mjs](analyze/decode-traces.mjs) into [a1](outputs/a1-trace-summaries.json) (928 runs with traces; 0 chunk digest failures) |
| [Q07](queries/q07-controller-modules.sql) controller module inventory | v75, v76 | [q07-v75](outputs/q07-v75.json), [q07-v76](outputs/q07-v76.json) |
| [Q08](queries/q08-boundary-contracts.sql) boundary contracts and schemas | v75, v76 | [q08-v75](outputs/q08-v75.json), [q08-v76](outputs/q08-v76.json) |
| [Q09](queries/q09-contract-schema-shape.sql) shape of every declared contract | v75 | [q09-v75](outputs/q09-v75.json) (2,523 contracts) |
| [Q10](queries/q10-typed-controller.sql) typed-loop controller source | v76 | [q10-v76](outputs/q10-v76.json) |
| [invariants.mjs](analyze/invariants.mjs) checks, levels, foundation | outputs above | [a2](outputs/a2-invariant-evidence.json), [a2-console](outputs/a2-console.txt), [a3](outputs/a3-not-answered-runs.json) |

## 2. What changed between v75 and v76

| Fact | Evidence |
| --- | --- |
| 22,040 selected declarations identical; 35 differ; 0 differences outside OV3, objective-control and model-provider namespaces | [a0](outputs/a0-declaration-diff.json) `unchanged`, `differenceCount`, `outsideOv3Scope` |
| OV3 document `a5c9a6dd…3fbad3` (v75) replaced by `b8f3b868…44f8a9` (v76) | [q03-v75](outputs/q03-v75.json), [q03-v76](outputs/q03-v76.json) `row_kind=document` |
| Neither document selection has an engineering-change row | [q02-v76](outputs/q02-v76.json): no `CAPABILITY_DOCUMENT` row |
| 15 schema objects added, all `analysis.objective_*`; installed 19:49 (modular), 21:48–21:54 (session state), 22:58–22:59 (structured objective), 00:15 (entry recovery), 03:50 (two-turn route) | [q02-v76](outputs/q02-v76.json) rows 891–908 |
| Working controller `analysis.objective_agent_step` unchanged: live UTF-16LE `c4bc9bed…`, UTF-8 `b790feac…` = engineering change 865, modified 2026-11-06T21:09:44 | [q04-live](outputs/q04-live.json) |
| Controller code: v75 one module, 59,215 chars, 8 `THROW`; v76 adds 12 modules + 1 table, 145,791 chars, 57 `THROW`, 32 `HASHBYTES` | [q07-v75](outputs/q07-v75.json), [q07-v76](outputs/q07-v76.json) |

## 3. Which runs executed the working network

The root graph digest in each native trace identifies the executed OV3 network. Source: [a2](outputs/a2-invariant-evidence.json) `perGraph`.

| Graph | Runs | First run | Last run | Completed | Answered | Failed | Median / max turns |
| --- | ---: | --- | --- | ---: | ---: | ---: | --- |
| (none captured; earlier network) | 640 | 10-22 01:23 | 10-31 19:07 | 604 | 529 | 25 | 2 / 18 |
| `f8de4c3e` | 13 | 11-01 03:50 | 11-01 23:59 | 1 | 1 | 12 | 1 / 1 |
| 7 short-lived revisions (combined) | 17 | 11-02 00:03 | 11-02 13:29 | 14 | 14 | 3 | 2 / 2 |
| `855bb75c` | 59 | 11-02 14:25 | 11-04 05:29 | 58 | 48 | 1 | 2 / 42 |
| `895bb2b4` | 30 | 11-04 06:20 | 11-06 03:16 | 28 | 25 | 2 | 2 / 11 |
| `fead9d99` | 27 | 11-06 03:23 | 11-06 16:22 | 21 | 18 | 6 | 3 / 13 |
| **`c242dffc` (v75 network)** | **131** | **11-06 16:23** | **11-08 18:08** | **128** | **65** | **3** | **5 / 33** |
| `f9a9f045` (typed loop) | 11 | 11-08 20:29 | 11-09 03:56 | 7 | 0 | 4 | 34 / 68 |

**Link to v75.** The 27 operations declared by the v75 document and its selected ports equal the 27 mechanic cells of
graph `c242dffc` with identical operation authorities: 0 mismatches, 0 undeclared. The typed graph `f9a9f045` matches
all 31 executed v76 operations; the 5 unexecuted v76 operations belong to the two summary scenarios.
Source: [a2](outputs/a2-invariant-evidence.json) `declaration.graphLinks`.

**Cohorts.** **W** = graph `c242dffc` (131 runs). **W865** = W runs after controller change 865 (100 runs).
**FAMILY** = the 12 graph revisions with the same front door + turn loop design, 2026-11-01 to 2026-11-08 (277 runs).
**TYPED** = graph `f9a9f045` (11 runs). Q05 has 953 runs; 25 have no trace chunks and are outside every cohort.

## 4. Levels and responsibilities

Model calls are attributed to the OV3 operation that caused them. Population: completed LOOP runs with complete traces.
Source: [a2](outputs/a2-invariant-evidence.json) `levels`.

| Level | Component | W (119 runs, 897 turns) | TYPED (7 runs, 71 turns) |
| --- | --- | --- | --- |
| UX model | DeepSeek `deepseek/deepseek-flash`, role `objective-agent-turn`, via `ask-model` | 897 calls: 1.00 per turn; decides CALL or ANSWER and writes the reply | 3 calls: 0.04 per turn; reply-only role with "no action-selection or closure authority" ([q10](outputs/q10-v76.json) line 474) |
| Helper | System One `jev-1.14.0`, via `ask-system-one` | 119 calls: 1 per run, front door only; 0 per turn | 7 at the front door + 69 in turn control (`select`): 0.97 per turn |
| Business capabilities | estate capabilities via `act` | 57 distinct capabilities, 592 dispatched calls | 1 business CALL among 240 retained turns of all 11 runs (239 CONTROL) |
| Orchestration | controller SQL + kernel graph | 8 operations per turn | 12 operations per turn (adds `select`, `prepare-variation`, `retain-intent`, `issue`) |
| Run wall time | identity admitted → completed | median 67 s, p90 175 s | median 215 s, p90 2,146 s |

The v75 estate declares one model selection for OV3's network: `MODEL_SELECTION default` = `deepseek/deepseek-flash`,
selected 2026-10-30T12:18:32Z, note "swap out the gemini providers in OV3 network with deepseek providers"
([q03-v75](outputs/q03-v75.json)). The selected model PORT invokes `ask-model` (graph link check, section 3), not the
document's embedded Gemini binding. The traces show `deepseek/deepseek-flash` on 151 of 151 W turns whose model
evidence is inline. This record does not establish how `ask-model` resolves the provider.

## 5. Foundational invariants

Each row: the invariant, its boundary contract(s) and their state in v75, the downstream consumer, the variability the
consumer is free to exercise, the measured variability, and the checks proving the invariant held.
Source: [a2](outputs/a2-invariant-evidence.json) `foundation` and `checks`. Controller line numbers refer to
`definition_text` in [q04-live](outputs/q04-live.json); port statements are in [q03-v75](outputs/q03-v75.json).

### FI-1 One generic dispatch to business capabilities

| | |
| --- | --- |
| Invariant | A capability is called by identity with a JSON input through `generic-capability-invocation.v1`, and returns its declared outcome contract. One `act` cell per turn. |
| Contract | Per-capability input and outcome contracts. Of the **49 result contracts** returned to the loop in W: **10 closed, 21 open, 15 empty, 3 not declared** ([a2](outputs/a2-invariant-evidence.json) `resultContractGrades`). |
| Consumer | The turn loop, acting for the UX model |
| Freedom | Call any eligible capability with any conforming input; the loop needs no per-capability wiring |
| Measured | 57 distinct capabilities, 592 calls, 49 distinct result contracts, 23 distinct result variants through one `act` cell |
| Held | S6.W 897/897; S10.W 594/594 (dispatched capability = capability named by the retained turn) |

### FI-2 One front door that narrows and never stops

| | |
| --- | --- |
| Invariant | SQL builds the candidate sets (≤ 40 word-matched MCP tools, ≤ 30 memory facts, ≤ 8 rare-term candidates); one System One call answers `route`, `is_flight`, `tools`, `memory`; SQL turns the answers into a shortlist (≤ 12 + ≤ 8) and memory facts (≤ 10). ROUTED only when ANSWERED, `fly-flight-plan` confidence ≥ 0.9, flight score ≥ 0.7, a named agent and a principal; otherwise LOOP. The shortlist is not a permission boundary (lines 19–20, 106–112). |
| Contracts | `system-one-request.v1`: declared, closed (4 properties). `system-one-answers.v1`: declared, open (8 properties; `answers` untyped). Question set: **not declared**; inline JSON in the intent-compose port. Handoff fields `route`, `intent`, `rankedCapabilities`, `memoryFacts`: **not declared**; `objective-pursuit-request.v1` declares only `objective`, `principalId`, `conversationId`, `contractId`, `payload`. |
| Consumer | The UX model turn loop |
| Freedom | Any wording of any objective enters the same loop; the UX model sees a short ranked list and relevant memory but may still name any eligible tool; a System One failure does not stop the request |
| Measured | 86 distinct objectives in 119 W LOOP runs; 117 turns named a tool outside the shortlist and were given its schema (`TOOL_SCHEMA_RESOLVED`); System One tool choice = UX model's first CALL in 15/15 inline FAMILY pairs |
| Held | S1.W 128/131 (3 exceptions: `intent-compose` hit `Execution Timeout Expired`, `F.W`); S2.W 128/128; S3.FAMILY 13/13 (System One FAILED, run still looped) |

### FI-3 Every turn has the same shape

| | |
| --- | --- |
| Invariant | compose (objective, memory, every earlier actual result bounded to 12 turns × 600 chars, tools with exact schemas) → one UX model call → decide → act → observe → retain → route. ANSWER and blocked turns dispatch the fixed target `read-dsl-authoring-fingerprint` (line 242). |
| Contracts | `model-ask-request.v1`: declared, open. `model-ask-evidence.v1`: declared, open. `governed-model-response-evidence.v1`: declared, **empty**. Decision `{decision: CALL\|ANSWER, capability, inputJson, reply, remember, reason, final, toolReachAssessment}`: **not declared**; exists only inline at line 218. |
| Consumer | The UX model |
| Freedom | Choose the action, the tool, the input, the number of turns and the words of the reply |
| Measured | 897 turns; 1 to 33 turns per run; decisions CALL 827, ANSWER 63, MODEL_UNAVAILABLE 7; exactly 1 UX model call per turn |
| Held | S4.W 897/897 (2 turns excluded for incomplete traces, `S4c.W`); S5.W 899/899; S9.W 298/298 |

### FI-4 Deterministic admission; a refusal is an observation

| | |
| --- | --- |
| Invariant | A CALL is dispatched only if the capability resolves (one root scenario, declared input schema, MCP tooling or granted, not an orchestrator, not an exact repeat, operators bound); otherwise the turn retains a typed blocked code that the UX model reads next turn (lines 324–402). |
| Contract | Blocked codes: **not declared**; enumerated only in controller code (lines 346–356, 377, 402) |
| Consumer | The UX model |
| Freedom | Name a wrong, unshortlisted, malformed or repeated call without failing the run, and correct it next turn |
| Measured | 235 blocked turns in 82 runs (TOOL_SCHEMA_RESOLVED 117, REPEATED_CALL 109, INVALID_REQUEST_JSON 6, MCP_TOOLING_NOT_AUTHORIZED 3); 30 of those runs still ANSWERED |
| Held | S10.W 594/594 |

### FI-5 The actual result is retained before the next decision

| | |
| --- | --- |
| Invariant | Every turn's actual result is observed and retained as `objective-pursuit:<conversation>#<turn>`; the next compose reads it back. |
| Contracts | `content-artifact-change.v1`: declared, closed (6 properties). `declared-change-receipt.v1`: declared, open. Turn and conversation record `objective-pursuit-record.v1`: **not declared**. |
| Consumer | The UX model on the next turn; the UX consumer reading the conversation |
| Freedom | A capability may succeed, fail, deviate or return any declared result; the UX model sees the real outcome |
| Measured | 897 retained turns; 20 runs had a failed call, 11 of them still ANSWERED |
| Held | S7.W 897/897 |

### FI-6 Termination by state; a reply in every case

| | |
| --- | --- |
| Invariant | STOP exactly when a disposition is set: ANSWERED (line 298), NO_PROGRESS on a second identical repeat (line 388), MODEL_UNAVAILABLE (line 275); route is `CONTINUE` otherwise (line 481); finish always returns a reply, the answer or a plain statement of why it stopped and what it did (lines 565–573). |
| Contracts | `objective-pursuit.v1` (the UX boundary): declared, **empty** (`{"type":"object","additionalProperties":true}`). `objective-capability-result.v1` (`lastCall` fields): declared, closed (11 properties). `flight-execution.v1` (ROUTED reply source): declared, **empty**. |
| Consumer | The UX consumer: the person, web, desktop and CLI through the API host |
| Freedom | Ask anything; always receive a reply and a terminal disposition |
| Measured | Dispositions in W LOOP runs: ANSWERED 63, NO_PROGRESS 49, MODEL_UNAVAILABLE 7; reply length 125 to 30,328 chars (median 1,184) |
| Held | S8.W 119/119; O1.W 128/128; O2.W 121/121; O3.W 7/7 (ROUTED: fly-flight-plan, no model turn, reply returned) |

**Declared, not exercised in W:** provider swap through `MODEL_SELECTION default`. Only one provider ran in W, so this
record makes no claim about provider variability.

## 6. Contract gaps at invariant boundaries

| Boundary | Invariant | Missing or weak contract | Evidence |
| --- | --- | --- | --- |
| OV3 → UX consumer | FI-6 | `objective-pursuit.v1` empty: `reply`, `pursuitDisposition`, `turns`, `lastCall` undeclared | [q08-v75](outputs/q08-v75.json) |
| Orchestration → UX model | FI-3 | Decision contract not declared; inline at controller line 218 | [q08-v75](outputs/q08-v75.json) `objective-agent-decision.v1` declared = 0; [q04-live](outputs/q04-live.json) |
| Orchestration → UX model | FI-3 | `governed-model-response-evidence.v1` empty | [q09-v75](outputs/q09-v75.json) |
| Orchestration → UX model | FI-4 | Blocked codes not declared | [q04-live](outputs/q04-live.json) lines 346–356, 377, 402 |
| Front door → turn loop | FI-2 | `route`, `intent`, `rankedCapabilities`, `memoryFacts` not in `objective-pursuit-request.v1` | [q08-v75](outputs/q08-v75.json) |
| Front door → System One | FI-2 | Question set not declared; inline in the port statement | [q03-v75](outputs/q03-v75.json) intent-compose port |
| Retention → UX model / consumer | FI-5 | `objective-pursuit-record.v1` not declared | [q08-v75](outputs/q08-v75.json) |
| Business capabilities → loop | FI-1 | 15 empty and 3 undeclared result contracts among 49 observed | [a2](outputs/a2-invariant-evidence.json) `resultContractGrades` |
| ROUTED reply | FI-6 | `flight-execution.v1` empty | [q09-v75](outputs/q09-v75.json) |

Estate-wide: 905 of 2,523 declared contracts are open, and 324 of those are both open and empty ([q09-v75](outputs/q09-v75.json)).

## 7. Limits of the working network

| Limit | Evidence |
| --- | --- |
| 49 of 119 W LOOP runs ended NO_PROGRESS. Repeated capabilities: `read-harness-authoring-state` 19, `read-retained-artifact` 13, `read-mcp-catalog` 9, `read-engineering-change-history` 7, others ≤ 3. Every such run, its objective and its repeated calls are listed for inspection. | [a2](outputs/a2-invariant-evidence.json) `cohorts.W.noProgressRepeatedCapability`; [a3](outputs/a3-not-answered-runs.json) |
| Single-tool requests resolve in 2–3 turns: 63 FAMILY runs over 20 distinct capabilities (2 turns: 53, 3 turns: 10) | [a2](outputs/a2-invariant-evidence.json) `cohorts.FAMILY.singleToolAnswered` |
| 3 of 131 W runs failed before the loop: `intent-compose` hit `Execution Timeout Expired` at its 30 s `commandTimeout` | `F.W`; port `commandTimeout` in [q03-v75](outputs/q03-v75.json) |
| No turn cap: recurrence `maximumIterations` 2,147,483,647; NO_PROGRESS is the only brake; maximum observed 33 turns | [a2](outputs/a2-invariant-evidence.json) `declaration.v75Document.recurrence` |
| System One answers are retained only by reference: inline in 1 of 131 W runs; the references do not resolve in the estate content store or any identity table | [a2](outputs/a2-invariant-evidence.json) `cohorts.W.systemOneInline` |
| Document re-selection is not recorded as an engineering change | [q02-v76](outputs/q02-v76.json) |

## 8. What the typed loop changed at each invariant

| Invariant | v75 (W) | Typed loop (TYPED) | Evidence |
| --- | --- | --- | --- |
| FI-2 front door never stops | Confidence gates only the ROUTED shortcut | Each turn's System One control choice needs confidence ≥ 0.8, otherwise `SELECTION_CONFIDENCE_UNQUALIFIED` | [q10-v76](outputs/q10-v76.json) line 412 |
| Helper vs UX roles | System One 1 per run; UX model 1 per turn | System One 0.97 per turn; UX model 0.04 per turn | [a2](outputs/a2-invariant-evidence.json) `levels` |
| FI-3 turn shape | 8 operations | 12 operations | `levels.*.turnOperations` |
| FI-6 termination | ANSWERED / NO_PROGRESS / MODEL_UNAVAILABLE | 7 of 7 completed runs `CONTINUATION_REQUIRED` (O2.TYPED 0/7); median 34 turns, max 68; 239 CONTROL turns, 1 CALL | `checks`, `cohorts.TYPED` |
| Failures | 3 front-door timeouts | 3 compose `Lock request time out period exceeded`; 1 session context over 1 MB | `cohorts.TYPED.nonCompleted` |
| Added records | — | 11 governance declarations: 4 repair candidates, 2 control profiles, 4 repair records and 1 contract schema. No controller module references the first 10 (kind and `sidefx:objective-control` reference counts 0). The contract schema is read by `objective_contract_entry_v1`. | [a0](outputs/a0-declaration-diff.json) `byChange`; [q07-v76](outputs/q07-v76.json) |

## 9. Reproduce

```text
1. Run each queries/*.sql against the database named in its header (read-only).
2. node analyze/diff-selections.mjs <q01-v75.json> <q01-v76.json> outputs/a0-declaration-diff.json
3. node analyze/decode-traces.mjs <q06 export .ndjson> outputs/a1-trace-summaries.json
4. node analyze/invariants.mjs   (from this folder; reads ./outputs, writes a2 and a3)
```

The Q06 export is NDJSON with one JSON object per row and `content` base64-encoded, matching the query's column names.
Identity is live: re-running Q05/Q06 later adds runs, so compare on `run_id` and the recorded execution times.
