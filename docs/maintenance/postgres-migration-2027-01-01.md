# Migrate a SQL Server database to PostgreSQL

**1 January 2027 · the estate and Project code · in progress**

[Migration project](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=08e32e03-f74d-9150-7a5c-7904df4232e7&view=assembly) ·
[postgres-database-reader](https://sidefx-web-staging.azurewebsites.net/circuit/maintenance?open=postgres-database-reader&namespace=sidefx%3Acapabilities&scenario=postgres-database-reader) ·
[Corrected plan](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=2f8437ce-4278-9f70-48e8-bf43a2402978)

The goal of [issue 99](https://github.com/BPMSoftwareSolutions/sfx-platform/issues/99) is to copy
`sfx-identity` from SQL Server to `sfx-identity-postgres` on Neon. **No rows have been copied.**
The staging reader and planner have separate publication and activation receipts.
The corrected live plan covers all 59 tables. The migration project has two of its four
provider bindings. The database name and the copy remain unverified.

## Which rows belong in the copy

Use one UTC window for the entire copy, including a restart and a second verification run.
Include the start and exclude the end. The owner chose the 30-day limit even when keeping a
dependent row would require older history. Keep runs by `admitted_at`, flight recordings by
`started_at` and staged output by `staged_at`. A reference to an excluded run or flight excludes
the dependent row, including a binding, handoff or audit. A missing optional reference alone
does not exclude a row. Copy unrelated tables whole.

The [source check](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=751f97eb-2ac6-dbd9-8e28-17d0a86b0e06)
covered 2 December 2026 to 1 January 2027 at 06:11:05.7229801 UTC. It found 9,278 recent runs
and no recent flights. All 12 worker bindings and 56 handoffs referred to older flights.
Of the audits referring to older runs, 1,477 were themselves recent. These counts establish
the cutoff decision. Recount at the copy's fixed boundary.

## Staging reader and planner

[Prepare Postgres Declaration](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=fa2ed4d8-cecd-f98f-876f-1fb632205061&view=assembly)
prepared the two requests from saved Project code revisions. Its four shape cases are separate
from the provider checks. The original reader had no installed document to reselect according to
[the baseline read](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f9c00a09-ed54-f90e-7967-b985df0267ff).

| Project and saved proof | Publish | Activate | Independent document read |
| --- | --- | --- | --- |
| [PostgreSQL reader](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=9d191714-eb57-13e4-a0bf-202205069294&view=assembly), 9 of 9 cases, four outcomes | [e1de0792](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=e1de0792-719f-a795-62dc-1437168de1f0) | [e43cb958](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=e43cb958-2277-091e-9b36-e6097cbf8cef) | [c04e6b3f](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=c04e6b3f-eb17-9f78-e507-ddec149c011d) |
| [Identity Migration Plan](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=0d3163df-6eba-0580-2df2-d472d70cce20&view=assembly), 11 of 11 cases, five outcomes | [c3764604](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=c3764604-d91f-dcec-e034-bc39a9de7f49) | [0df9ae93](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=0df9ae93-1b82-516e-aba5-3bd1228412f9) | [17c76950](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=17c76950-7da8-f610-0da2-7b815b6c9a70) |

The reader advanced from version 5273367 to 5273368. The document digest was
`6832da44da7adae52ed86c145e9fae9b9055fa09a951335b5403b91dc2905c26`.
The guarded steps were `asked → vault → reference → open → ran → answer`.
[A blank statement](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=dbab28ac-4a14-864d-188b-bef8b7906a03)
returned `REFUSED`. A completed loop alone does not prove which iterations ran.
[The original SELECT](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=8919b747-4654-d867-9358-ff96dcb3da01)
now reached `postgres-client-statement` and the declared outcome `UNAVAILABLE` with
`POSTGRES_CLIENT_NOT_REALIZED`. The client import follows the credential check.
Neither trace showed a connection string in the CLI event check.

For planner version 5273370, the installed document digest was
`9fcb380a2bef8fc1bfaef491300a81951a4b21393d9bcd30f054b102f0f19b79`.
Serializing the independently read document reproduced the published artifact's SHA-256
`01c75827b6f3b7102e6519b22e9d0110546796efee877c5c272afa889d30a9cb`.
The bound reader requires an object. An empty object exercises a missing catalogue where the
original null fixture stopped at that boundary. Run analysis shows `sql-database-reader`
returning `READ` and the planner returning `PLANNED` for
[12 evidence tables](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=8927a89e-2c06-9f05-2291-d6d3ff94d09e)
and [all 59 tables and 51 foreign keys](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=e7301f92-225b-e6fd-5e15-1eaa60453ba1).
The latter plan incorrectly linked trace chunks to staged output by `content_digest`.
Only the run governs those chunks. The copy also needs unique keys for the referenced
column sets on `conversation.thread`, `evidence.flight_recording` and `ledger.trust_state`.

### Trace retention repair

The new case for a run with no staged output reproduced the error (11 of 12).
The repair excludes `content_digest` from name-based key inference and preserves explicit
foreign keys. All 12 cases passed on reopening revision
`1b4d986840824b55e22aa792d76955c0a33fe313540ae907c863df7a186f2f51`.
Only the `scoped` binding changed.
[Publication](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d3222002-c3a7-ac43-5a3b-499e46da0bf3)
returned `b5e3f0c493267c79bacfdf63a8f114b8289883ca9537c0752b548cd4b91f3b64`.
[Activation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=657db459-a12d-a8a1-7504-93144a615038)
and [readback](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=45bbac95-66b3-cc4d-d604-af151330eb62)
agree on `12ba01f469521f8169b8aa7ba66567b43316c6460ae9170bc4d1b9a798fa42da`.
The [fresh plan](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=2f8437ce-4278-9f70-48e8-bf43a2402978)
returned `PLANNED` with 59 create entries, 59 copy entries and 51 constraints.
Trace chunks follow only the run. Audits follow the run, bindings follow the flight and
handoffs follow both. Run analysis showed the nested SQL reader returning `READ`.

### PostgreSQL client in memory

[Prepare Psycopg Library](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=3a172088-cb02-5130-e216-2854dfe5cc33&view=assembly)
passed three cases. The estate verified whole-file digests and sizes before storage.

| File | Registry bytes | Fetch | Storage |
| --- | ---: | --- | --- |
| psycopg 3.3.11 | 229,589 | [467ba669](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=467ba669-00d7-f226-075b-1626156a464f) | [9f1fd6bc](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=9f1fd6bc-d1b9-742c-eab2-34a1fa60817a) |
| typing-extensions 4.16.0 | 45,571 | [e8273b47](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=e8273b47-4dc2-3364-99c4-38a93c1ed3d6) | [ee97baba](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=ee97baba-1c38-6918-d8ed-2db1495d8bdf) |

The [dependency declaration](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=751f513e-7375-9cfc-876f-0f38c1ec843f)
and [independent selection](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d265b95d-4773-16b2-8b09-7e4e9e7b4754)
agree on `sidefx:dependencies` / `python-psycopg-v1` at
`e2b648b874097c36b935ce37882149802904037b1de5525d642c3c94a3411fa0`.
The release project reproduced the missing loader (3 of 4), then passed all four cases.
It added `parts` and `loaded` before `asked`.
[Publication](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=89178dd7-c84b-bc6e-3166-79387d9fe563)
returned `3b0300e396cdb2134bd9eb978c4069c1947d88ea61fd4c388db28fa2068d8b73`.
[Activation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=8bae1a78-5fc0-8a70-8d76-795b17e9a8d4)
and [readback](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=fc08d912-9ba2-8f64-0877-02f0db771e88)
agree on `1fc8e0baae681af68bffa89825fd51215672ff15253beccfa8e9c434dace1732`.
The [guard](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=61228637-24d0-992d-a1e5-88bc3acf7042)
returned `REFUSED`. The [database probe](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=b13a70f5-18b7-2158-1ccc-b14d2fa28ea7)
completed the loader at cursor 12 and reached the statement at 150. The import still returned
`POSTGRES_CLIENT_NOT_REALIZED`. The provider suppresses the underlying import exception.
Both event checks reported zero gaps and no connection string signatures.

### Compiled client

The [CPython 3.12 binary fetch](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=9adfd283-b4d9-766f-286b-2e8475ec3406)
returned 3,925,286 bytes at SHA-256
`c90031a8381eab3f9229cf1a2e1926a009c646b8af234789542e994e8473b6e4`.
The selected `keep-public-file` contract accepts at most 2,065,953 bytes.
[Keep Verified Wheel Part](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=17b3ed9f-4ae5-64f7-ec7d-b705cda9e5eb&view=assembly)
checks the entire decoded file before returning one segment to the storage provider.
All four cases passed with the SQL reader and estate writer bound. The three Project code
runs returned `KEPT`. The receipt lengths and digests matched the
[independent check](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=c3777f11-a98e-29ab-8ae2-6e7e0a080697).
The loader concatenates the base64 text in this order before decoding the archive.

| Part | Text bytes | Estate receipt |
| --- | ---: | --- |
| 0 | 1,800,000 | [525f7182](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=525f7182-bc11-f3ff-da04-4f4480bd1c1f) |
| 1 | 1,800,000 | [27ce45b3](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=27ce45b3-e357-3e30-8414-d1de2b961210) |
| 2 | 1,633,716 | [609f2cbb](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=609f2cbb-4e6f-8ea6-c186-03d45b7f383b) |

Requiring the compiled client exposed both missing package lists. The library project went
from 2 of 3 to 3 of 3 cases and the reader release project from 3 of 4 to 4 of 4.
[The revised dependency](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=06d4d744-1222-bc50-2764-cabe714248b6)
and [its readback](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=bf8e159c-f17a-bfef-675f-537c95ad8a48)
agree on `06d29c77fed38741e8c59aa1c1eab7da7e0c179d3cce7adb51cac3ac0dc0b85f`.
Only the loader binding changed in the [published reader](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=fe69c708-275b-645c-0745-22cfa1af50f2),
artifact `5826bf6cae5dc51f454c356a7eec1e05d761626c8684134a269a03ebee213f9e`.
[Activation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=99eba852-d551-5465-3acc-334106e8fce7)
and [readback](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=bb3c9d8b-0ef2-5c6c-59d5-a75ea8422235)
agree on `90ee48ef918cd54d067644ee10d56c4abb0306652a94c9a741dfe6ed4c516e87`.
Serializing the installed document reproduced the published digest. The reader and planner
kept the same capability version numbers when the documents changed. Check the document digest
and the selected bindings in addition to those numbers.

Two fresh requests received run IDs
[7852afe5](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=7852afe5-815c-3ccd-e8b8-a5a38f989e04)
and [b5afc00b](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=b5afc00b-ec94-57b9-1201-674c62e182bb).
The first trace initially showed admission only. Both Run analysis pages then reported
`IDENTITY_UNAVAILABLE`. Following the runs returned a SQL Server lock timeout (1222) and
a session interruption. Resume the existing traces before judging the binary client's import
or connection. Neither error identifies a PostgreSQL outcome.

### Migration project

[Migrate Database to Postgres](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=08e32e03-f74d-9150-7a5c-7904df4232e7&view=assembly)
[compiled](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=24a3ad83-0c37-7c35-dcae-30d78fe7ff7e)
and passed 11 decision cases covering five outcomes with provider answers mocked.
The binder saved two of four providers, the reader and planner. It reported
`copy-postgres-window` and `compare-postgres-window` absent. The project has no live
copy or reconciliation proof. Its second-run case supplies a zero-write result as input.
Idempotence still requires two real runs over the same window.

For the earlier cutoff, a [size-only check](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=a854c4ea-7e7a-d1e7-0648-1b3d77a00e9c)
found 9,227 completions for runs without a flight. Their `output_json` alone occupied
3,409,158,464 SQL Server bytes. The largest was 27,754,006 bytes. This measures the source
column, not Neon storage. Bound pages by bytes as well as rows and prove how a single large
value is transferred without exposing it in evidence.

The [retention check](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f6564e0a-358c-c935-ef79-94a5126d2161)
measured the [public wheel read](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=38d75370-983b-e984-1fda-3cb76ed6bcd6).
The SQL reader's completed run held all 1,800,000 characters of that public segment.
Returning identity rows through that channel would persist a second copy in evidence.
Prove the transfer boundary with a nonsecret marker before handling classified rows.
Check the parent and child requests, answers, trace and retained completion for the marker.
Use the readers for counts and return only progress and verification results from the transfer.

## Original estate declarations

Each receipt COMMITTED on 2026-12-31 and read back independently.

| Object | Namespace | Definition digest |
| --- | --- | --- |
| `postgres-client` (DEPENDENCY) | `sidefx:dependencies` | `5cfe7df7c900a89fd6de7eaaf6719322b1c23a90b9847431888f2d364d307000` |
| `postgres-client-statement` (PROVIDER) | `sidefx:providers` | `9c32b7446ec30f61afc911ea5427ecb8e00f07b5d1369b3654d2ed7b08e2b477` |
| `sfx-postgres-statement-port.v1` (CAPABILITY) | `sidefx:platform-capabilities` | `54859e11600e6c052865b72c7feae609344e084d7d6c8939368333d962692e83` |
| `sfx-identity-postgres` (DATA_SOURCE) | `sidefx:data-sources` | `a05b8a22e98fb78812035f3351ef41bb41635b836e9f7699ac958ca02e9f9f89` |

The provider is Python over `psycopg`. It answers `{answered, rows, affected, code}`, with failure
codes `POSTGRES_NOTHING_ASKED`, `NO_STATEMENT`, `CREDENTIAL_ABSENT`, `CLIENT_NOT_REALIZED`,
`NOT_CONNECTED`, `STATEMENT_REFUSED`. The credential reference is `SFX_IDENTITY_POSTGRES`; its value
is the owner's and has never been read.

## Original failure before the vault repair

The original `postgres-database-reader` had a single operation. Run
[`56285d3b`](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=56285d3b-b871-509a-550c-f0c847ca74a5)
sent `SELECT current_database() AS db, version() AS server` against `sfx-identity-postgres` and
answered [`{"answered":false,"rows":[],"affected":0,"code":"POSTGRES_CREDENTIAL_ABSENT"}`](evidence/2027-01-01/live-run-56285d3b-result.json).

![The live run on its circuit](evidence/2027-01-01/live-run-56285d3b-circuit.png)

That code is the provider's own. The run proves the Python provider executes on the kernel — observed
once, 434 ms — and it proves the kernel does **not** open a port's declared credential by itself. The
outcome reads *Unmatched or missing* because `POSTGRES_CREDENTIAL_ABSENT` answers no declared outcome.

The original blueprint shows that operation.

![The capability as declared, with one operation](evidence/2027-01-01/estate-blueprint-one-operation.png)

The repair added `sfx-vault-host-read-port.v1` → `sfx-vault-reference-open-port.v1` →
`sfx-postgres-statement-port.v1`, the shape `sql-database-reader` already has. That is declared
through the admitted change kind `capability-authoring`, whose document carries
`scenarios[].operations[]` and `scenarios[].portBindings[]` as arrays of any length.

## Earlier Project code evidence

[Ask Postgres](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=739afbd1-9970-53b6-2e3d-ffa96882f84e&view=assembly)
holds the capability's canonical feature and its compiled SEJ. Its five fixtures hold, reaching all
four outcomes.

![Five of five fixtures hold in Project code](evidence/2027-01-01/project-code-fixtures-5-of-5.png)

| File | What it is |
| --- | --- |
| [ask-postgres.feature](evidence/2027-01-01/ask-postgres.feature) | The canonical feature: 5 scenarios, 5 fixtures, `sha256:b36ad72eacf384898109a397719be98a130d5c0e14098bdfb62afcd6f0447689` |
| [ask-postgres.sej.json](evidence/2027-01-01/ask-postgres.sej.json) | Its compiled circuit: steps `asked → ran → answer`, outcomes `ANSWERED`, `REFUSED`, `NOT_RUN`, `UNAVAILABLE` |
| [plan-postgres-migration.feature](evidence/2027-01-01/plan-postgres-migration.feature) | The planner's feature: 9 scenarios, 11 fixtures, checked locally only |

The Ask Postgres files came from the running app. The planner snapshot predates the bound cases above.

A project cannot itself drive an estate port. Sending the request from the project's Live preview
answers in the app's own words: *"sfx-postgres-statement-port.v1 is an estate port, and a port runs
only inside a published capability. Publish this circuit, then send it the request."*

## How the finished capability is verified

1. **Every outcome is reached by a fixture.** Each capability's canonical feature carries a fixture
   per declared outcome, and every fixture holds in Project code. A fixture is a real kernel
   execution with only its data mocked; a refusal is never a pass.
2. **A live run ends in a declared outcome.** The capability runs against the real databases and its
   run is read on its own circuit in Run analysis, terminating in a declared outcome — never
   *Unmatched or missing* — with the provider observed.
3. **The row counts agree.** For every migrated table, the count in the source within the 30-day
   window equals the count in the target, read by `sql-database-reader` and
   `postgres-database-reader` respectively and compared.
4. **Running it twice changes nothing.** A second run over the same window leaves the same row
   counts, so a resumed migration cannot double-copy.
5. **The window holds.** Tables carrying run history and flight recording hold no row older than 30
   days; every other table is copied whole.
6. **No credential is disclosed.** No run's request, answer or evidence holds a connection string.

`SELECT current_database()` on the first successful live run settles whether the data source's
declared `database: "neondb"` is right; the declaration is revised if it disagrees.

## What is still open

Confirm the target database, then prove table creation, resumable pages, foreign keys and
verification through `migrate-database-to-postgres`. Each page must commit with its
`migration_checkpoint(name, copied)` progress. Keep classified rows out of visible evidence.
