# SQL inspection of the calls before EV2

**Reusable inspection supersedes the embedded-query workflow.**
[03-call-chain.sql](03-call-chain.sql) now invokes
`evidence.inspect_run_call_chain` with only `@run_id`, returning the seven requested columns.
Complete the one-time infrastructure installation/backfill using the maintained
[run-inspection tool](../../../../../tools/run-inspection/README.md).
The exact formerly verified query is retained unchanged as
[03-call-chain.snapshot.sql](03-call-chain.snapshot.sql). The historical claims,
column names and validation hashes below describe that snapshot. Reproduction
regenerates the snapshot file and cannot overwrite the generic invocation.

All scripts are read-only. Open each in SSMS or Azure Data Studio against the
database named below. No installation or new runtime validation is involved.

Exact run: `036ff7e4-b3f0-0745-6d72-3e992b40c243`.
Conversation: `be78cfa1-b4cb-4884-a6e9-be68d85a443e`.
Request: `What's MSFT's market price today?`

| Script | Database | Inspection |
| --- | --- | --- |
| [01-run.sql](01-run.sql) | `sfx-identity` | Enclosing OV3 request, timestamps, one business turn, actual EV2 arguments/result and delivered reply. |
| [03-call-chain.sql](03-call-chain.sql) | `sfx-identity` | Generic stored-procedure invocation after one-time installation and historical backfill. |
| [03-call-chain.snapshot.sql](03-call-chain.snapshot.sql) | `sfx-identity` | Historical standalone MSFT inspection, with the originally verified embedded projection. No installation needed. |
| [04-retained-intent-and-result.sql](04-retained-intent-and-result.sql) | `sidefx` | The committed dispatch intent and actual business result. Connects the trace's artifact digest to retained bytes and exact selected capability revision. |
| [05-estate-wiring-and-source.sql](05-estate-wiring-and-source.sql) | `sidefx` | Current OV3/EV2 wiring, input/outcome contracts, controller source and installation history. Set `@view` below. These are declarations/source, not execution evidence. |
| [02-export-native-trace.sql](02-export-native-trace.sql) | `sfx-identity` | Optional export to independently reproduce script 03 from native trace chunks. |

## Historical snapshot claim-to-query map

In this historical table, **03** means `03-call-chain.snapshot.sql`, which starts
with `DECLARE @view nvarchar(20)=N'calls';`. The generic procedure uses the parameters
described in the maintained run-inspection guide above.

| Claim | Query/view | Actual evidence to inspect |
| --- | --- | --- |
| OV3 is the enclosing request | 01 | `enclosing_capability = request-capability-from-objective-v3`; `objective_turn_count = 1`. Root request is not counted as another nested call. |
| System One ran twice before EV2 | 03 `counts`, then `calls` | `ask-system-one`: total 2, before EV2 2; invocation cursors **18** and **122**. Both belong to the same parent request. |
| First System One call ranked EV2 at the front door | 03 `models` | Cursor **73**, front-door `tools.choice = resolve-equity-market-price-evidence-v2`; route `agent-loop`. Other questions are visible in `answers`. |
| Second System One call selected EV2 in the turn loop | 03 `models`, then 04 | Cursor **177**, `next.choice = C101005V2351410`, coverage `ATOMIC`. The retained intent in 04 names EV2 and capability version **2351410**. |
| Three HTTP calls were for models, a fourth for EV2 | 03 `calls` and `counts` | HTTP cursors **33**, **137**, **205**, **423**. `enclosing_ov3_stage` is respectively `intent-ask`, `select`, `model`, `act`. EV2 begins at cursor **310**. |
| DeepSeek supplied bounded arguments | 03 `models` | Cursor **252**, model `deepseek-flash`, role `objective-argument-variation`, arguments under `live-equity-price-request.v1`: symbol `MSFT`, region `US`. This is one model call; duplicate observation frames are not counted as more calls. |
| The pre-EV2 writer records dispatch intent | 03 `writes`, then 04 | Cursor **306**: `content-artifact-change`, `COMMITTED`, artifact `objective-dispatch:be78cfa1-b4cb-4884-a6e9-be68d85a443e#1`. Its digest is **sha256:1e8316e05895d5c1d8da224fd0c4a513558e22972d5b49a60e1dbf9ea5de0510** in both databases' evidence. |
| That write is not capability installation | 03 `writes` | Inspect `change_kind`, `artifact_kind`, and `native_receipt`. The generic receipt's `mode=install` names the declared-change operation; the actual change kind is **content-artifact-change**, not capability-from-dsl or an engineering revision. |
| The parent contains two selection stages and the write-before-dispatch path | 05 `operations`, `source`, `history` | Separate `intent-ask` and `select` operations; `retain-intent` precedes `issue` / `act`. Controller source constructs the `objective-dispatch` artifact and requires its commit before issuing the business call. History identifies controller/helper revisions. |
| EV2's own contract is distinct from that parent setup | 05 `contracts`, `operations` | EV2 root accepts `live-equity-price-request.v1`, returns `equity-market-price-evidence.v1`, and declares its provider/normalization operations and success/failure variants. Parent setup is outside this child contract. |

Script 05 accepts `operations` (default), `contracts`, `source`, or `history`.
Script 03 also accepts `timings` for root-cell durations and `provenance` for every
source chunk. The current declaration/source read can change over time. The
recorded run, cursor identities and retained dispatch revision remain the historical
execution evidence.

The conclusion that duplicate selection and a generic pre-dispatch writer are
parent orchestration overhead follows from this wiring and execution. It is not a
stored Boolean saying those steps are necessary or authorized by the owner.

## Native trace provenance and reproduction

Identity stores the native events in `evidence.run_trace_chunk.content` as Brotli
bytes. Its schema has no ordinary decoded event table. SQL `DECOMPRESS` is not a
Brotli decoder. Script 03 therefore embeds a small field projection produced from
the actual six chunks, retaining original cursor/time/execution identities. No
native events or outcomes are invented. The `inspection-*` row labels are query
views of native observation payloads, not new native event kinds.

Every script-03 result reports `source_snapshot_matches`. It was **1 for all
rows** in the live inspection. It compares the embedded six-chunk manifest with
the current stored chunk identities, record counts and SHA-256 of their bytes.
A value of 0 means the embedded snapshot is not established against that read;
do not present it as current live evidence. This check binds the encoded source;
the Brotli decoding/projection itself is reproducible with the offline script.

The native chunks contained **1,159 events**, contiguous cursors **1–1159**, with
zero digest failures. [trace-provenance.json](trace-provenance.json) records the
export and projection digests; [trace-snapshot.json](trace-snapshot.json) contains
the projected values. HTTP headers, prompts and unrelated payloads are excluded.
Only the pre-dispatch write receipt was inline in the retained root-cell payloads;
`writes` does not invent inline receipts for the two later writes. `counts` proves
all three writer invocations, while 04 inspects the retained intent and result.

To reproduce, save the full JSON cell from 02, then run locally:

```text
node prepare-trace.mjs C:/path/to/export.json
```

This regenerates the archived snapshot SQL and the two JSON companions. It does not access a database,
install a decoder, or change OV3. The ready-to-run 03 supplied here already matches
the live chunks, so this reproduction step is optional for ordinary inspection.

## Executed verification

All SELECTs in 01, every view in 03, 04, and every view in 05 executed against the
live databases via `sql-database-reader`. The test wrapper only serialized the
same SELECT results as JSON for the reader; it did not replace their predicates.
[validation.json](validation.json) records query hashes, readback run IDs, returned
row counts and cross-checks. No runtime declaration, procedure or request was changed.
