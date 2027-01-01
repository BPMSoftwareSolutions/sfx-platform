# Migrate a SQL Server database to PostgreSQL

**1 January 2027 · the estate and Project code · in progress**

[Migration project](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=08e32e03-f74d-9150-7a5c-7904df4232e7&view=assembly) ·
[postgres-database-reader](https://sidefx-web-staging.azurewebsites.net/circuit/maintenance?open=postgres-database-reader&namespace=sidefx%3Acapabilities&scenario=postgres-database-reader) ·
[Corrected plan](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=2f8437ce-4278-9f70-48e8-bf43a2402978)

The goal of [issue 99](https://github.com/BPMSoftwareSolutions/sfx-platform/issues/99) is to copy
`sfx-identity` from SQL Server to `sfx-identity-postgres` on Neon. **No rows have been copied.**
The staging reader and planner have separate publication and activation receipts.
The corrected live plan covers all 59 tables. The reader confirmed `neondb` on Neon.
The [empty schema check](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=962ffe4d-2f20-69b5-352b-8b7cf8375947)
found the 59 tables and one checkpoint table after creation.
The [real copy](#copy-the-rows-in-resumable-batches) is built and its features are saved in
Project code. The provider, rehearsal, copy, comparison and `migrate-database-to-postgres` are
[released to staging](#release-the-copy-to-staging). The copy still needs a point-in-time
restore of `sfx-identity` to read from. The [private rehearsal](#resolve-the-connection-format-inside-the-provider) now ends `CHECKED` with all
five checks true, through the existing vault references. The original C# reader
is unchanged. A fresh PostgreSQL check counted all
59 application tables with zero rows. The live copy and full comparison remain open.

[Compare the window](#compare-the-window) · [Prepare the tables](#prepare-and-rehearse-the-empty-tables) ·
[Transfer evidence](#migration-project) · [Copy the rows](#copy-the-rows-in-resumable-batches) ·
[Remaining checks](#what-is-still-open)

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
a session interruption. After recovery, `7852afe5` showed an exit after 30 seconds
without a provider visit. Neither error identifies a PostgreSQL outcome.

The [fresh Maintenance probe](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=a8081321-6ae7-760c-bb8b-0fea9200e500)
sent `SELECT current_database() AS db` and returned `ANSWERED` with one row, `neondb`.
Run analysis matched the selected reader and showed the completed statement. The CLI recorded
`postgres-client-statement` at cursor 150 and `ANSWERED` at 344. The 345 events showed
no gaps or connection string signatures. The [fresh blank control](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=07d614b0-b876-5950-2fdd-01c43b7ebe8e)
returned `REFUSED` with zero affected rows.
The [catalogue check](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=febbafa0-0d99-0345-ff09-8898e2cd1085)
returned PostgreSQL 18.7, permission to create in `neondb`, zero visible user tables and zero
checkpoint tables. Both the successful reader and corrected planner traces matched the declarations
in Maintenance once those reads finished.

### Compare the window

[Compare Postgres Window](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=2595308a-e8ea-32b4-162e-2d4bf600b6b5&view=assembly)
[compiled](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=2bb8b670-a37c-230c-608f-9a64fdfa7219)
and passed six cases on reopening with both readers bound. The saved feature digest is
`7855e3ad71a05057c9ee8e8da7572e114ba25a222746278e6ac1841c21cfccda`.
The saved circuit digest is `00fd381546677f11d8a7f9f883d31cd267ceed231484908e32f0bd9b042348f9`.
The project compares by table name. It counts eligible rows on SQL Server and counts both
total and excluded rows on PostgreSQL. The caller must check all three numbers.
Matching totals can hide a missing recent row and an extra old row.

In Project code the [source](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=b020980b-6745-3880-f18c-29da7bacec04)
returned 9,278 runs for the 30 days ending at 06:11:05 UTC.
The [destination](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=e4dcfbe8-edd3-ec24-a92a-fb7a2b878b7e)
returned `NOT_RUN` before the tables existed. The project returned `UNAVAILABLE` with no counts.

The declaration project initially refused the new two-reader case. All five cases held
after it checked both bindings and prepared both guarded calls.
[Publication](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=9326782c-d6c1-0767-395e-8fba377d80d1)
returned `388050c9496649ec8d1e248f1b5b5d43c3568b6a48d54211ef433861364d5d2d`.
[Activation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d7cb00f2-63c4-33b8-15ea-57e9d99a0620)
selected version 5273374. The [independent read](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=464bcff8-9eb7-282e-a429-a563b6469448)
agreed on `cba3c69fc1e68d36059d33a380aaf25943c3cf97c2a3b865d9bb09fa877b344f`
and reproduced the published digest on serialization. The selected operations were
`asked → original → available → replica → answer`.

The [first Maintenance call](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=94aa9be4-9fa3-195c-6745-a964923d8947)
reached the source result and finished `available` at cursor 1118. The nested PostgreSQL
read stopped at `PROVIDER_LANGUAGE_UNAVAILABLE`. The parent ran in C# and
`cpython-wheel-memory-v1` requires Python. Run analysis matched the selected declaration.
Project code called the readers in separate runs, so that check could not expose this failure.

With the tables created, Project code compared
[9,278 eligible runs](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=42fea9be-b22e-5515-ddf4-1be06f5e755c)
with [zero copied and zero excluded](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=bf28e53f-2635-9296-3798-a6d0d52e1133).
This established that the difference reached the caller. The release project reproduced the
missing loader at four of five cases, then passed all five with `parts` and `loaded` before
the two reads. The [intermediate publication](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=20d121d0-a06a-d5fe-2cec-26e2560d6bd1)
returned `dc41122daffa45de30d45a0a798bfa56f3237a0a90bdfe95cc6b8bbaac988893`.
It was withheld from activation when the [full plan](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d57a7ba0-7143-89fb-52c0-945667d2ea0b)
exposed a [collation conflict](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f235b0f6-7de2-45c1-2d68-a4145414eff5).
The [column check](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=5de2d220-0c3c-05e9-7a3b-ec67377c1e99)
showed `Latin1_General_100_BIN2` on the three call-chain run keys. The other run keys
used `SQL_Latin1_General_CP1_CI_AS`. The source query now uses the binary collation
when matching calls, chunks and snapshots to runs.

The [new compilation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=5c19d18f-1304-4cba-2229-106b56bd1a16)
passed seven cases with the two readers bound. The feature digest is
`7cd792c61b6dae3839bcd046ad818badda6a5f32e4de375d4e32217e03e52e40`
and the circuit digest is `5d18bae35439afa2d583eae200dcea209a2b441cd7391e21fef3120350e92480`.
The [same full plan](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=c9af5b61-76f1-225b-1fc1-0bcf0f5c292b)
and [one retry](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=8e66757b-d7a1-e07e-e818-a2744b7a2ed5)
timed out at the SQL Server reader. The [index check](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=dd03144b-6d95-f277-0687-5c31f5a2aee2)
showed about 1.13 million audit rows with an index on `audit_id` only. A
[four-table check](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=07971632-1ae3-db97-b03c-ef3940019a00)
using index seeks on the trace, call chain and completion also timed out. These observations
do not isolate the cause. Full reconciliation still needs bounded reads over the same snapshot.

In Project code a six-table [SQL Server read](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=6286c803-617e-9eeb-99a1-78898031b03c)
and [PostgreSQL read](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=8362dd6d-eb65-95e9-2066-905319c023a7)
returned `COMPARED` for the same fixed window. The source had 9,278 runs and three principals.
It had zero eligible flight recordings, worker flight bindings, handoffs and call-chain snapshots.
The snapshot query exercised the binary join. All six target counts and exclusion counts were
zero. This was a control against empty tables. It did not establish post-copy agreement.

The [revised publication](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=9775dc85-a106-b13b-b432-1c85176ef8da)
returned `f5507e6db3afa5ab4cb84a9433f9cc3ac191b2e1256874d378bba0fa5055da5e`.
[Activation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=c7037a0a-c466-7da6-ddd9-6c6730debd94)
and [readback](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=6d32964e-3344-8937-65f3-7eb848b45aa2)
agree on `52fc14f68d001c4f6b0c8415331ecd3feaef72d6b8ce48451329fd49fdc4fe66`.
The readback reproduced the published digest. Maintenance and the installed document
showed `parts` and `loaded` before the five comparison operations.

The first submission reported `KERNEL_DELIVERY_FAILED` without a run ID. On a fresh
[Maintenance run](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=65d8db1c-d885-b92d-0d11-9ab91c71a230)
the Python loader completed at 12 and `asked` completed at 308. The nested source read
then failed because `sql-server-client-statement` requires C#. Choosing Python for the
parent lost the previously working source read.

The [recovery receipt](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=39553247-635f-549b-927e-59f6daa81630)
restored the original comparison digest `cba3c69fc1e68d36059d33a380aaf25943c3cf97c2a3b865d9bb09fa877b344f`.
The [first document read](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=350d25d2-2bb5-e93f-31cd-7de0949ac0bb)
and [second read](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=81d819f5-9293-cf17-7d82-ddc87c0b8961)
still reported the seven-operation digest. The published operations and a reopened
Maintenance circuit showed the five operations of scenario version 114809.
The [recovery check](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d3f54fc6-b5c8-ffa9-268c-49f8cecc8132)
confirmed the SQL Server provider returned `READ` at cursor 499 and `available` completed
at 1166. The nested PostgreSQL call again failed at the Python loader. The original
comparison selection cannot complete both reads. The mixed-collation repair remains in
Project code. Keep these qualifications separate from the successful direct reader runs.

The [selected scenario's invocation closure](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=6ae2872a-7569-0e33-cd04-c7e94863960b)
contained only scenario 114809 at depth zero. The selected operations use guarded
`for-each` calls through `generic-capability-invocation.v1`. Neither reader appeared in
that closure. The [view](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=a84ff13f-b008-c6f9-5fd7-cc408900c6fe)
follows scenario invocations. The [declaration rule](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=59c647dc-35a9-fc4f-2133-69e6b218795f)
records those edges for `invoke-scenario`. A repair must preserve both guards and carry
the correct request to each reader. Verify that rejected input reaches neither reader
and a failed source read cannot reach the destination.

### Bounded counts and reader selection

The [comparison project](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=2595308a-e8ea-32b4-162e-2d4bf600b6b5&view=assembly)
reproduced six missing range checks on the
[old rules](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=7ae94c78-bab3-de2d-4901-6db28629d0b0).
Seven of 13 cases held. All 13 held after the
[repair](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=8eeb51fb-05c5-e5e5-15e0-994a0b9fa55d)
and again after reopening revision
`278100a0aed85ed5fb8254c92d8509278fc95ba2db4061a64f8878fe0e59e92d`.
The optional `plan.range` selects one table and two boundary numbers.
The query includes the lower key and excludes the upper key. An empty boundary
leaves that end open. The first and last ranges include unusual run IDs and
any destination keys outside the observed source limits.

Both readers ran independently in Project code at the original cutoff of
2027-01-01 06:11:05 UTC. These are controls against empty target tables.

| Selection | Eligible source | Target | Excluded target |
| --- | ---: | ---: | ---: |
| Audit ID at least 1,114,112 | [17,329](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=3f3e3e21-b0ec-e1a3-dc8d-4a3a52211592) | [0](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=961a3d19-3115-3c7d-e83d-ba93b46810ce) | 0 |
| Call-chain snapshot with run ID before `0` | [0](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=16030f95-4758-39a0-ef8f-d83c64f57aa2) | [0](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=89d08de1-8e4f-f93b-8f05-7c4cc50379e9) | 0 |
| Run table | [9,278](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=9091b294-41fc-9abb-bf2f-ac03adc7b687) | [0](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=110734da-9427-27fd-320f-10b59987d7d6) | 0 |

The audit traces contained 29 and 345 events respectively. Both had zero gaps
and no connection string signatures. The [previous document read](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=09b70259-6e86-b5e5-108f-de8ee4728289)
still reported seven operations while [the active scenario](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=9e44b4a0-ea36-8b97-c201-4df5665b94c1)
had five. The recovery selection was the five-operation document published in `9326782c`.

The release project reproduced the missing reader dependencies at four of five cases.
All five held after adding separate flight-count controls. The
[publication](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f0ea0756-8eec-f50f-d440-70c5699aaa62)
returned `4f9cf432566e24b40c99d07a1ae76c52729db24245bdc453ac0775488f2fdfd6`.
[Activation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=c84ba66d-a1d3-3521-4f52-ab5ec855297c)
and [readback](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=e2e30f38-afcd-7fdd-cf55-71c579a32cef)
agreed on `989e5acc9707cc069f9758042d3436f0b4dd413c7ac7630fe83612902f3e6cab`.
Serializing the readback reproduced the published digest. The
[invocation closure](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=332dfa05-81a0-e6fb-564a-b6e9077f8a17)
showed 114811 calling 114257 and 114812 calling 114803. Root 114809
still reached only itself. In the [one-table replay](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=05c6967d-3ba6-9f73-c752-dc9546e7eb93)
SQL Server returned `READ` at 819 and the guard completed at 2478.
The PostgreSQL loader still required Python in a C# call. Declaring dependencies
on sibling scenarios did not route the root's guarded call.

### Verify separate reader runs

The [fresh six-table source read](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=352fe3d6-3ecf-eab3-02ce-4ac5e9ad7abb)
returned 9,278 runs, three principals and zero flights, bindings, handoffs and
call-chain snapshots. The [target read](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=b40c3e07-176c-e0b7-aad9-43425490b06d)
returned zero rows and zero exclusions for each table.

The [evidence shape](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=c81963b9-6725-c75d-4550-03ac96f8a74f)
and [digest check](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=0dbb3e1c-7676-7fe3-bbba-8f117a4a4f36)
showed the canonical request digest on both completed reader runs.
Replaying the compiled audit range request reproduced each digest.
The [pinned lookup](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=5f1440d9-ec57-8946-97e2-3941ab4c5a9d)
returned the PostgreSQL audit aggregate only for its run ID and request digest.
It also required the reader identity, namespace, target, result contract,
complete trace, nonpartial completion and `ANSWERED`. The first missing match
produced a null result that the CLI could not read. With an explicit fallback,
[the same audit ID paired with the call-chain digest](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=47856e30-72e2-4733-b1ee-7e533fd57fb4)
returned `UNAVAILABLE` with no rows.

The [release project](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=fa2ed4d8-cecd-f98f-876f-1fb632205061&view=assembly)
reproduced the missing receipt binding at four of five cases. The
[new compilation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=2fc94ef3-d0ff-aee8-37b6-8097ce1478f7)
passed all five cases, including after reopening. Only the `available`
and `answer` bindings changed. For this version, run the two readers in
Project code and supply the returned PostgreSQL run ID in `plan.receipt`
in Maintenance. Keep the same scope, ordered tables and range. The estate
counts the source again. The lookup uses the exact request the compiled
comparison made for the target. This verifies request identity. A read of
a mutable database still needs a common snapshot for acceptance.

[Publication](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d3fbfd1b-1a91-9e14-b3fa-2677ac44ff08)
returned `b88de82420aac25521b08c060c028255304e6dbb3a8ad3122b8bc593c00d9bf9`.
[Activation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f4cfeca6-efb3-a6b7-cdb2-983a519d91e9)
and [readback](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=ef774107-7753-714c-29d8-b809cadc9bae)
agreed on `99656a7dd09e04df337948bf423953e78ca9a5958e3f8233b1440ea6b61297ac`.
Serializing the selected document reproduced the published digest.

The [first receipt-based replay](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d1b176a6-510c-2c3b-f022-321db40401ba)
observed the source at 819 and the matching target receipt at 2091.
The dispatcher at 2098 returned the result without the separate `original`
field. The answer at 3008 therefore returned `UNAVAILABLE`. The event check
found no gaps or connection string signatures. The
[combined result shape](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=ca96c47f-4c3d-7aa9-75cc-4a216b567ffe)
was checked separately by passing the earlier source aggregate in the
parameter and returning it inside the matching receipt.

The release rule now reads `0.result.value.0.original`. Only the two
bindings above changed. The [publication](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=e64fb46a-831e-c247-b622-187c465b2bec)
returned `aa2c72a3753f15f44d3d90730acbbc1dbf8dde3e195e84f1047f78bc255cc8bd`.
[Activation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=623950cf-5086-f1c3-0d13-95a6452f0520)
and [readback](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=8ce27d7a-b7bc-6f49-1b5c-ec342ac5f4f6)
agreed on `929d35341a81e3cb7cb98f9687cb8331ed628723ba0ce9d15f8414343351cdec`.
The installed document reproduced the artifact digest. The
[same request](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=c35c9c78-5e2b-6d42-f813-4df0597a795b)
reached `COMPARED` at 3016 with 9,278 eligible runs, zero copied and zero
excluded. Both SQL statements returned `READ` at 819 and 2091. The latter
read the [independent Neon result](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=110734da-9427-27fd-320f-10b59987d7d6).
The CLI saw 3,017 events without gaps or connection string signatures.
Maintenance displayed the right outcome alongside “0 of 5 steps ran”.
Use the trace for the observed calls.

| Estate replay | Result | Observation |
| --- | --- | --- |
| [Six tables](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=1a06b73a-1651-6d7b-7ea3-736604260f9c) | `COMPARED` | The six counts and exclusions agreed with the independent control above. |
| [First audit range with the last range's receipt](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f70907aa-cc6d-ccf3-22f4-702977a1ba40) | `UNAVAILABLE` | The comparison withheld every count. |
| [Reversed range](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=715d69bf-d948-ae99-cb5f-7e691ec7b870) | `REFUSED` | Neither statement provider ran. |
| [Last audit range with the same receipt](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=878de376-8fc0-1551-2542-b3e45a0d32cc) | `COMPARED` | 17,340 eligible, zero copied, zero excluded. |

All four CLI event checks found zero gaps and zero connection string signatures.
The last range gained 11 eligible audit rows since the earlier 17,329 count
despite the identical UTC window. Both reads used the writable source.
Do not combine these controls into snapshot totals.

### Prepare and rehearse the empty tables

[Prepare Identity Tables](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=d8adff72-537e-2e02-2645-eb4938a89dae&view=assembly)
[compiled](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d9648e89-93b3-9657-bb89-9d7166cc2df2)
and passed eight cases covering five outcomes. It calls the full identity planner and checks
the source, target, schemas, names, column types and expected table count. Creation uses
plain `CREATE SCHEMA` and `CREATE TABLE` so a pre-existing object stops the transaction.
The checkpoint belongs in `public`. A retry on an initialized database must read it
and verify the definitions before resuming.

The [review](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=a4d90e43-a00e-cde3-ef77-56e0f4dee5f2)
and [rehearsal plan](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=0cc0170b-6b5d-56d9-1d8f-ae7011d635ea)
produced the same definition digest
`dfa5f9ee6d2707760b3ff23f4e312c2eb9c0c21daed13ae0c621595b0fdcb733`.
The statement created six schemas, 59 tables with 434 columns, three additional unique keys
and one checkpoint table. It added 51 foreign keys and ended with `ROLLBACK`.
The [PostgreSQL reader](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=c587f59f-aa6a-fb72-246e-ca9f3f363722)
returned `ANSWERED` and Project code showed `REHEARSED`. The event check saw the
statement provider at 150, the terminal outcome at 344, zero gaps and no connection
string signatures.

After rehearsal a [fresh catalogue query](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=45dc7d57-d63f-d54a-692d-b7a11e7fd27b)
found zero user tables, zero checkpoints and none of the six schemas.
The [creation plan](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=5d558df8-6abc-8419-fdd8-9c7fe3a3cd77)
had the same definition digest. The [creation request](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=05d6b605-cfa0-8f96-50d8-772a14b18329)
returned `ANSWERED` and the project returned `CREATED`. The [catalogue readback](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=962ffe4d-2f20-69b5-352b-8b7cf8375947)
counted 60 user tables including the one checkpoint, six schemas, 434 application columns,
59 primary keys and three additional unique keys. The foreign key count was zero as planned.
The 51 constraints still need to be applied and verified after the rows are present.
Do not repeat creation to resume a copy.

### Migration project

[Migrate Database to Postgres](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=08e32e03-f74d-9150-7a5c-7904df4232e7&view=assembly)
[compiled](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=24a3ad83-0c37-7c35-dcae-30d78fe7ff7e)
and passed 11 decision cases covering five outcomes with provider answers mocked.
The first two bindings were the reader and planner. Binding `compare-postgres-window`
exposed five cases that supplied only `at` where the comparison requires `schema` and `table`
as well. The binder still reported `copy-postgres-window` absent. The project has no live
copy or reconciliation proof. Its second-run case supplies a zero-write result as input.
Idempotence still requires two real runs over the same window.

The missing-coordinates case reached `copied` before the repair. Checking a pattern on a
missing field then failed inside `prepared`. The guard now checks both fields are strings
before it matches the names and confirms `at`. The case returned `UNAVAILABLE` without a
copy call. All 12 decisions held on the
[recompiled guard](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=3de743ce-3db4-ce3b-8bcb-b1c424b4e068).
Independent replay found five outcomes and no coverage gaps in the saved circuit
`db3aa0e1bf1cc8dddd789bebea4efb7aea44064fe056b6529d053cc16a326997`.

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

The [nonsecret marker probe](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=90abdf8d-6918-7ce5-f76e-1a31d6902c08)
assembled a test string inside SQL Server. The joined marker appeared at the statement
provider at cursor 20 and the scenario at 22. A separate
[completion check](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f663af1d-4d25-a638-9214-3eaf4f423a8e)
found it in the retained output. This rules out using the ordinary reader response as
the private row channel. The [selected identities](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=fc65fda7-d419-18ab-c5a7-131f3936d599)
included separate statement providers. The search did not identify a provider that holds
both connections and returns only a checkpoint receipt.

### Private transfer contract

The [copy project](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=d762de12-5290-9b31-60d4-9c9b45b34fe6&view=assembly)
[compiled](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=68be7ac4-fdff-58c9-57dc-bb0d7564f72b)
and passed 11 fixtures across five outcomes. The cases include oversized data,
both interruption points, a repeat with zero writes, wrong snapshot, missing
constraint and a diagnostic that must stay out of the answer. The provider
answers are mocked. The binder reported `CAPABILITY_NOT_FOUND` for
`sfx-identity-window-transfer-port.v1`. No live row transfer was attempted.

The [source catalogue](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=a3f988f0-2f9a-0cd4-4b36-b689573e73eb)
showed 59 tables, no existing database snapshot, no temporal tables, no change
tracking and no CDC. A [second check](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=5b3f932d-2a8c-b826-0078-30a30617058e)
confirmed snapshot isolation, a primary key on every table and two computed columns.
A new transaction on that writable source can see another version of the same rows.
A fixed UTC cutoff alone cannot identify a repeatable snapshot.

The [provider qualification project](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=643ae844-0d07-38cc-e1ee-5296b5807c77&view=assembly)
[compiled](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=79330099-35ef-7836-1c83-2d449f2b81b9)
and passed 11 cases against mocked answers. It requires 59 completed
tables and 51 validated relationships before returning `COMMITTED`.
The [namespace check](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=896ebed0-12fa-43bb-6162-5c2d288769c1)
found no existing transfer provider, port or copy capability under the proposed IDs.

[Prepare Identity Transfer](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=96d019d2-109a-7180-13f3-8221e7cf6f6e&view=assembly)
prepares a marker-only provider. The first
[compilation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=cf4ef4d6-2a69-f8f1-f7e3-aaa88a038d1a)
passed five preparation cases. The [authoring review](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=640e6ba5-a24e-a9d6-77b5-78873c1221fb)
ended `INCOMPLETE` with `REFERENCE_REQUIRED`. The provider draft parsed
connection fields. The new case requires each native driver to take its
own vault output directly. The original draft passed four of the five
revised cases. No provider was stored by that review.

### Select the marker provider

The [revised compilation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=72ec47e9-59ac-c812-8eb3-2973503f45df)
passed all five cases. Each driver takes its own opened reference directly.
The [review](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=e1db871a-491b-6795-9d50-361116e4026c)
returned `REVIEWED`. The separate [store](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=1f0a9859-ef80-2531-ee05-462d133238d3)
returned `AUTHORED` for the same eight levels and digest
`a4e3636bb30264d6d4f8529d26f44e01d0e923de8483e19d7c8b5eb9113e810a`.
The provider can only generate test parts and use session-local PostgreSQL
tables. It has no operation to read an identity table.

| Committed change | Selected digest |
| --- | --- |
| [Dependency](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=311d59c4-fe65-47da-8def-8ec1de0a6c5d) | `55bd8c8932f02fffe587a70e43ee10a6a9321b5f08d0bdbf2acc49a4addc2df7` |
| [Platform capability](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=7a625027-641d-e642-480b-202be6a028c7) | `d41b683020da256f42e9e963aa289a482de1d2c485931aa7d3ba94d6de203c43` |
| [Provider identity](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=8299a25e-bf60-e57e-c242-3647e55b83e6) | `57f4d3cda44c234542963e757b5caf8aeba2d5461816c1796fe3781b5e4efec9` |
| [Graph port binding](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=bc7a5708-aff5-9107-f617-2b73f0052580) | `566341900fab7ebeb11c39a8fdc63bd1f78f80b8aa5cec468f323a4a903a7e69` |

The [selected definitions](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=5446d2f7-1c58-ab30-2a46-d88dd701376b)
matched the first three receipts. The [graph binding](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=5577a060-9d1c-f647-6583-e13f367a8bce)
matched the fourth and included the new port and provider digest.
The previous graph port digest was
`04abd002df5d822faf61f423fd362df4816ea4837b00ffaa45c85570636c29e3`.

[Prepare Transfer Rehearsal](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=b9c3f864-c066-2d75-12a5-995ea94bbdc7&view=assembly)
requires both selected revisions and `PROVE`. Its
[initial compilation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=631a0fff-ce53-9723-0e9d-b12872e03e74)
passed four preparation cases. A separate evaluation of its generated answer
raised `OPERAND_NOT_PRIMITIVE` for both rollback results. The regression
case requires structural equality of the five check results. It reduced the
original score to three of four. This declaration was never published.

The [revised compilation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=13033a9e-60ef-fcb0-792d-b1743768a6a4)
passed four of four again after reopening the saved project. The answer
rule returned `CHECKED` for five true checks and `UNAVAILABLE` when
rollback was false. These checks exercised the rule with test inputs.
The [publication](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=fb75cda2-f08c-a473-014c-1c297c90f7df)
retained 9,619 bytes at
`452081206948b08d262d6f62be3d68b782a6e74fbd7ae09633ea5e382cbcb043`.
[Activation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=1cfb7bfe-45fc-5765-12b5-9aaf7c22dbe3)
and [readback](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f34483cf-f650-a840-d8b2-a57719f40559)
agreed on document digest
`e688c0d1d1d023c902149de0251e8d75d1605f32ee17707af4149870c7291376`.
Serializing the installed document reproduced the publication digest.
The seventh of the eight operations calls `sfx-identity-window-transfer-port.v1`.

The [first marker run](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=e5421bf2-3e39-bc47-7c1e-22eb57811bb4)
completed the loader at cursor 12 and the vault operations at 30 and 72.
The provider failed at 74 when opening the source. ODBC reported `IM002`
because the driver manager had no default driver. Run analysis showed
**Unmatched or missing**. The 77 events had zero gaps. Neither the marker
nor connection string signatures were found in those events or the single
[retained completion](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=989d4d47-b480-1784-72d4-498469933a17).
This run failed before the marker query. It cannot establish privacy during
transfer, cleanup or recovery. The new case for explicit driver selection
reproduced the missing selection at four of five.

The [amendment](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=0a0a104c-7702-a58d-3a8d-a586c7cfb044)
uses the declared ODBC Driver 18 name at the connection boundary.
The five preparation cases passed. The generator reproduced the previous
declaration digest before proposing a change. Both the
[review](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=9651cfe1-249e-586e-f2c5-3b879ee9d450)
and [store](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=e9b357ad-8675-d4a3-e4b1-07c60b9dc8ed)
returned `0b17902075b365716aaac6ec00d4622626e764e38fcb791470ca70824993635f`.
The [dependency](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=e2f8bbd2-11d9-44a2-4d51-85083efedba0)
committed at `a203c477460e1b77fa17d5eb980f07c1f50f7680501c7eee7c2bfc87f0c5edf2`.
The platform capability was unchanged.
The [provider revision](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=fb756402-5d07-fca3-588b-f9f770f5ddb3)
returned `24355f0437e9ded0c2db541b9205cd5a7775f9b42a67ab57826eed20683b5436`.
The [port revision](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=b306cbd8-9d62-0e16-6f9a-94840fb1dae6)
returned `9b12e0670b5379c11975bfd0aaecedf5c551a46223566d4e98d82bdf3f6cf7ca`.
Both prior digests agreed with the selections in the table.
The [independent read](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=ecea3dd8-bfc3-5a23-c87d-920fe906fd80)
matched all three updated definitions and confirmed the port references
the new provider digest.

The old rehearsal guard refused the new revisions at three of four cases.
The [updated guard](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=2226c723-8bf3-bd98-16cb-b722b366dd88)
passed all four after reopening. It now refuses either old pin. Only the
dependency digest changed in the generated document. The [publication](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=e5454f4a-0d35-a6cf-4a12-9d325ae72089)
retained 9,619 bytes at
`6853c1518185ab4574dbfb3a6ae2f8b1d921e69ec28dfce484ca175a989dc882`.
[Activation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=11e1ff66-eac1-7946-ef4c-c66d89e25bc6)
and [readback](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=b33c3e83-dc5d-37c5-a432-9414d62f83d5)
agreed on `20b158d244901d44314150de3089265f0d77c07d66770918ff67770597d130b8`.
The selected document reproduced the published digest.

The [same request with the driver selected](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=2c794b4c-5da6-748e-245f-b0bf401ce491)
cleared `IM002`. At cursor 74 Driver 18 rejected `MultipleActiveResultSets`
with `08001`. The [driver’s option rules](https://learn.microsoft.com/en-us/sql/connect/odbc/dsn-connection-string-attribute?view=sql-server-ver15)
specify `Yes` or `No` for that attribute. The check inspected the name only.
The 77 events had no gaps. Neither the marker nor connection string
signatures appeared in those events or the [retained completion](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=700a0c59-2ee4-ebde-0c0f-a698b4ffdbeb).
An earlier read before completion returned no rows and provided no evidence
about the output. The [data source read](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=fe1386ad-ac50-242c-7ba6-54b8248b39ec)
identified the two approved identity data sources. Security did not publish
the list of other vault references. Keep the source reference unchanged.

The earlier provider passed four of five with the new option case. The
[revised preparation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=b9f0a57b-08f6-fd5c-cd40-b940cd926935)
passed all five. It translates boolean spellings for
`MultipleActiveResultSets`, `MultiSubnetFailover`, `Encrypt` and
`TrustServerCertificate` inside the native provider. Eight additional
checks on the generated patterns used public option strings. They covered
mixed case, already valid settings, quoted and braced text, unrelated
fields and strict encryption. No vault read supplied those checks.

The [review](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=57ff74b6-4d98-7fcf-83d0-8b4ee633ad67)
and [store](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=fb8bfa0e-4d82-7453-b199-d33005cb9a7b)
agreed on the eight levels and the provider declaration digest
`98466f4e578c9ebc617337c9d57b1a37faa8373356ee75d20e578117cc081a96`.
The [dependency](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=24996f63-c4a6-aa4b-0958-d036de29d57d)
committed at `0afaa8ea89efe651580e5d964ad760deb938b6077d74a5675fa5f024d3803cb1`.
The [provider](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f6605365-c11a-f164-615b-bb27537534d1)
committed at `11cb62be5c1f3af2c90b3970e5b2e7ab46865e3e872d031427abb346691c2f42`.
The [graph binding](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=a02526c4-1700-fb28-19ab-e351831bef5e)
committed at `79ae6aedca9794f2e82b70e500d5b3ecc584adeb69f26019c550941c105cf130`.
The [independent readback](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=9dc22f29-ec2b-e6ea-fda0-01d65636165d)
confirmed all three digests and the provider pin on the binding.

The [release compilation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=9a42c009-329a-d489-3957-234682381ba0)
passed four cases after the prior guard refused the latest revision.
Only the dependency pin changed in the [published artifact](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=daeeac95-c35b-b186-40e8-ddbe69067dc5).
Its digest was `f1f07b09985088bbeec8ae614bda7bcec4f25ba03b5fb03a927d19abefd919cb`.
[Activation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=68391a1b-2bc3-c058-7c89-e95fee025a7f)
and [readback](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=dd7da81c-ca64-86e8-f339-4b4f060df659)
agreed on `593f6b0a768b83c89c41490b9a46ca8ef5fc3641e271ae0066f8fe0986dcd084`.
The eight selected operations reproduced the publication digest.
All four release cases held again after reopening.

The [fresh rehearsal](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=5c3f8539-dd22-afe7-1ee9-2e0f5079f573)
cleared both earlier driver errors. SQL Server then rejected the ODBC
login with SQLSTATE `28000` and error `18456`. The login identifier was
empty. The provider stopped at cursor 74 before the marker query.
Maintenance showed seven of eight steps. Run analysis showed
**Unmatched or missing**. The 77 events had zero gaps. The marker and
connection string signature checks were negative there and in the
[retained completion](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=18b6bcf4-f062-28fb-e0da-09272de73925).
Do not retry the same login.

The [C# control](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=85db0f8b-518d-10bf-63a5-a31fc161c0c0)
returned `READ` for `sfx-identity` and 59 tables. Keep that working
reference intact. The [selected database providers](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=cf1653ac-8abe-3d89-568a-f865cde7fb8e)
and [vault operations](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=704ed40c-3499-651c-53fc-49c088537b28)
did not identify a second ODBC source or a credential format adapter.
No second reference was needed. The [provider now resolves the format
itself](#resolve-the-connection-format-inside-the-provider).

The selected `read-credential-non-disclosure` input requires a sentinel
and supplied channels. It cannot enumerate reference names. Do not
supply a real secret as a sentinel or send raw identity rows to a checker.

The [PostgreSQL control](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=69d1bdec-d85f-b3e3-fcc1-b08be37f46cc)
returned `ANSWERED` for `neondb`. It counted every table in the six
planned schemas. All 59 returned a count, with zero application rows,
zero populated tables, zero checkpoints and zero foreign keys. This
establishes the empty destination after the three attempts. It cannot
establish agreement after a copy.
Maintenance showed six of six steps for SQL Server and eight of eight for
PostgreSQL. The statement providers ran at cursors 20 and 150. The traces
contained 29 and 345 events respectively with zero gaps and no connection
string signatures. These controls establish the two reader paths only.

### Resolve the connection format inside the provider

The C# reader and the rehearsal open the same vault reference. That value uses
the SqlClient setting names, and ODBC Driver 18 doesn't read `User ID`. The
provider now renames the settings for ODBC inside its own boundary. The
[repaired preparation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=dc8c8570-354a-c786-a8ce-b63e62bf418b) passed five of five after reopening.

**The review refused it first.** `author-provider` ended
[`INCOMPLETE` with `REFERENCE_REQUIRED`](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=fa7af066-1062-d674-466f-f5b17d0779cd) because its credential check refused the
word `password` anywhere. The declaration held only the setting name, inside a
pattern. The owner approved a narrower check: a password with a value is still
refused, and the bare name is allowed only as an alternative in a pattern.
Everything the earlier check accepted is still accepted.

[Author Provider](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=ead090a7-e406-d7e0-3dd1-00a47d9629a8&view=assembly) held 16 of 17 cases with the new case saved, and 17 of 17 after
the repair and a reopen. Prepare Catalogue Steps rebuilt the selected document
exactly from the earlier feature. Only the two copies of the check changed in the new one.

| `author-provider` | Run | Digest |
| --- | --- | --- |
| Compile | [50b211ec](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=50b211ec-2c8b-38f9-9ba4-d905ffab8d9d) | feature `59128b6ce5e252d188d250d44f54b12c5d4d24df77df9b319ade147433fb3b7a` |
| Publish | [5ee6c30d](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=5ee6c30d-6c09-dfde-620a-b6c2ade6769a) | `c10900ca43f3991140ae0d31384fd91982efd6abafff2ea89d5c0b981e59d5aa` |
| Activate | [61e5b728](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=61e5b728-0d49-f550-94a0-e4015e2baeab) | `624c40aef69f2af35697dbdc9738c90499c6b39ef587d0649b9764d6e4f367f6`, from `0d57e8ae…` |
| Read back | [abc11364](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=abc11364-4058-4cf2-82da-3b17f502e8c5) | the published text |
| Attach the feature | [634f9025](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=634f9025-a9d1-ef7f-303e-e93952f2cc75) | `COMMITTED` |
| Refuse a marker password | [493c7517](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=493c7517-9db2-ba35-0153-e28d8f829561) | `REFERENCE_REQUIRED`, without the value |

To recover the earlier check, activate `c6684c64972360d88f25da3d62215d80a40c498e3aafeca72e0b9ac36fb87be1`.
The estate still keeps it. An [earlier publish](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=ab9415e3-8c74-f219-5cd9-b42839598a12) ended
`DECLARED_CHANGE_ENVELOPE_INVALID` and wrote nothing, because its payload was quoted twice.
Enter the generated payload as it is.

| Transfer provider and rehearsal | Run | Digest |
| --- | --- | --- |
| Review | [ea225411](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=ea225411-0bdc-6e47-641c-92417ed1a1d0) | `81cebe3c6a571de5f3dc04e70ed8b2232ad6e47347421db2742f6805512b6cdd` |
| Store | [407dc5c1](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=407dc5c1-e795-c45f-2b78-bb34233575f4) | the same digest and eight levels |
| Dependency | [7c78934c](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=7c78934c-f2de-4368-a66d-beabfc21c423) | `cbf704aaf1a4fa1f3570270d759062a459c5e516bc297b6892c02416fd6dea41` |
| Provider | [c98d378c](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=c98d378c-9faa-84d6-5963-976b565a4d2a) | `7fdbd319be1dcc0ad583473918d8d51adda5769294a2db940ffe80932bd9c6fa` |
| Graph binding | [64233674](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=64233674-4fc3-cb6f-a78b-5fd9bc3c30cf) | `a1defedf478f4be2f83c458efb875b9b7463ba5d000971cc5af7cf5176c64ced` |
| Read all three back | [94f5b660](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=94f5b660-c776-4a1d-87cf-b73b2773059b) | all three match, and the binding names the new provider |
| Rehearsal compile, 4 of 4 | [89e803e1](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=89e803e1-150b-f719-c8a5-c9ff9625d793) | feature `f5b4f4396bb1f0f1bd213aa122084f2505d968903e04c54d56210e66640d81be` |
| Rehearsal publish | [65252458](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=65252458-1ac6-6300-dba8-35e33da69922) | `595d07f4e71eb9064bcc9beb50c9acf43b9d607785a3d4683f09dfe107fd0b17` |
| Rehearsal activate | [19cfc983](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=19cfc983-2a1b-ebd7-4939-da9cf25a3b9a) | `094c179359236147e2a9be8078f5900c37e646117640987566560261db86ad68`, [read back](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=7ab53387-4e01-4676-97bb-0cb56456ad60) |

**The [fresh rehearsal](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=aeabe191-b4ea-811a-6e0c-d656406626c3) ended `CHECKED`.** A generated value larger than a page
arrived exactly. The interrupted page rolled back, the replay added nothing and
the test tables were removed. Run analysis showed the run as whole, with 127
events and no gaps. The decoded events held no marker, password or
user ID value, connection URL or database host name. A [count-only check](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=86236eaf-4a75-4de7-a96b-c1a25ca7735c) found
none in the retained completion either. That check can't read the stored trace, which is
compressed, so the decoded events are the evidence for it.
This proves the private path with generated data. No identity row was read or copied.

### Reconcile count ranges

[Reconcile Postgres Ranges](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=24e2b016-c7dd-8bf1-0bb5-13a3294d9032&view=assembly)
[compiled](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=7efb506f-65d9-3d91-be2f-7aa882e45387).
All 14 fixtures held in Project code. An independent replay reached all four
outcomes without coverage gaps. The caller supplies the approved table list,
snapshot, UTC end and verification round. Each retained comparison must
carry its run ID and agree with that scope. The project does not authenticate
the receipts itself. That check belongs to the caller that retrieves them.

| Result | What the operator sees |
| --- | --- |
| `VERIFIED` | All 18 intervals of every planned table are covered exactly once. Whole tables count once. An empty table needs a receipt too. |
| `INCOMPLETE` | Missing intervals to resume. The answer withholds partial totals. |
| `REFUSED` | A repeated ID, overlapping parent and child, invalid range, incomplete reader, unknown table or changed scope. |
| `MISMATCH` | Complete totals with a difference in any range or an excluded target row. Two differences that cancel still fail. |

The cases exercise the decision with supplied receipts. Live reconciliation
still requires the two reader results for the same frozen source and the
complete plan, followed by a fresh round after the second copy.

A separate replay of `Source count absent` in
[Compare Postgres Window](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=2595308a-e8ea-32b4-162e-2d4bf600b6b5&view=assembly)
showed `replica` skipped after the source returned an empty set for one
requested table. The fixture returned `UNAVAILABLE` with no counts. An
explicit count of zero remains valid.

### Copy the rows in resumable batches

The owner approved these choices before the copy was built.

| Question | Decision |
| --- | --- |
| Which source | A point-in-time restore of `sfx-identity` on the same server. Its restore time is the end of the window. A copy or a count of the live database is refused. |
| One run or several | The plan, the rehearsal, each batch and the check are separate runs. The restore name, the window end and the rehearsal receipt link them. |
| How a long copy goes on | A run stops after 500 pages or 90 seconds and ends `INCOMPLETE`. The same request goes on from the last committed page. |

A page holds up to 256 rows or 1 MB. The page and its row count in
`public.migration_checkpoint` commit together. That count, in key order, is the place to go on
from, so no key is stored or returned. A value over 524,288 bytes crosses in parts, and both sides
must hash the same before its page commits. Every run keeps at least one page, so a slow source
still moves on. The foreign keys go on once every table is complete.

The caller supplies the plan, so the provider holds the 30-day rules itself. A plan that drops,
moves or adds one ends `WINDOW_RULE_REFUSED` before a row is read. The rehearsal receipt covers
the provider version, restore, window and plan. Any other combination ends `PROOF_ABSENT`.

`copy-postgres-window` also counts the restore, a table at a time. It keeps each finished count
beside the checkpoint and goes on the same way. `compare-postgres-window` asks for that count, then
asks `postgres-database-reader` for the target's rows beside it. Both run in Python, so one run
makes the comparison. It replaces the run ID lookup and the [count ranges](#reconcile-count-ranges).
`migrate-database-to-postgres` copies one batch for each request. It compares only after a request
that had nothing left to write, so `VERIFIED` also shows that a repeated copy changes nothing.

| Project | Old rules | New rules | Run |
| --- | --- | --- | --- |
| [Copy Postgres Window](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=d762de12-5290-9b31-60d4-9c9b45b34fe6&view=assembly) | 9 of 19 | 19 of 19 | [769fda8c](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=769fda8c-3603-0dcc-c610-6a2fa524cd44) |
| [Identity Window Transfer Provider](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=643ae844-0d07-38cc-e1ee-5296b5807c77&view=assembly) | 4 of 15 | 16 of 16 | [03fa2edd](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=03fa2edd-ea63-3aa2-41a1-7d30005c548f) |
| [Prepare Identity Transfer](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=96d019d2-109a-7180-13f3-8221e7cf6f6e&view=assembly) | 4 of 6 | 6 of 6 | [3242dc2c](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=3242dc2c-3e0c-29eb-5eae-75d4de0a96e8) |
| [Compare Postgres Window](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=2595308a-e8ea-32b4-162e-2d4bf600b6b5&view=assembly) | 7 of 13 | 13 of 13 | [da90b1e8](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=da90b1e8-a2b9-5c2a-c5c7-225eb713a4ef) |
| [Migrate Database to Postgres](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=08e32e03-f74d-9150-7a5c-7904df4232e7&view=assembly) | 9 of 19 | 19 of 19 | [f82e6871](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f82e6871-4b27-058f-a518-31783b099f52) |
| [Prepare Postgres Declaration](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=fa2ed4d8-cecd-f98f-876f-1fb632205061&view=assembly) | 4 of 7, then 6 of 8 | 8 of 8 | [434f5224](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=434f5224-5976-e7fa-347b-945e6baeee53) |

The new cases were saved against the old rules first. The old rules column shows how many held then.
One transfer provider case was added after the first 15 held.

The [provider review](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d1245ad3-3e9a-0da2-2395-817015d4e9fb) ended `REVIEWED` in the app. A review stores nothing.

**These checks used local databases, not the estate.** SQL Server 2022 held generated rows in the
59 real tables, and PostgreSQL 18 held the tables the plan creates.

| Check | Result |
| --- | --- |
| Copy in batches, then repeat | Five requests wrote 3,516 rows. The sixth wrote nothing and ended `VERIFIED` for all 59 tables. |
| Every value | The source and the copy agreed row by row. An earlier revision also agreed over 112,401 rows, including one value of 27.8 MB. |
| Interrupted before and after a commit | The next request went on without skipping or repeating a row. |
| Three copies at once | Each row was counted once. |
| A row removed from the target | The comparison showed it in its own table, and the migration no longer verified. |
| A weakened plan | Five changed window rules were refused for the rehearsal, the copy and the count. |
| An independent count | The comparison's earlier source statement counted the same rows as the provider in all 59 tables. |
| The release documents | The SDA kernel's own evaluator ran their steps in order. A refused request opened no vault reference. |

The live source is slower than the local one. Counting its four heaviest tables together used most
of its disk capacity for about 90 seconds, and [one of them](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=4f8e515f-1350-4798-8f38-46a76702d042)
passed the reader's 30-second limit. That is why the count resumes. A restore on a larger tier
would copy faster.

### Release the copy to staging

The owner approved this release on 1 January 2027. Each change below ended `COMMITTED`, and each
document read back the same as the one published.

| Change | Run | Result |
| --- | --- | --- |
| Store the provider | [0de9f9ee](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=0de9f9ee-f602-9eda-1331-e595647cdbb5) | `5783a1c45b3a635504fd4d01e3dc71e838313bc6ac71441182477125e3ae8923`, as reviewed |
| Dependency | [15b3c7cb](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=15b3c7cb-49c2-48b2-5d0d-26c670654601) | `ce533fae7d3f5d3536f866b5420cae33416a103813d1bc80db7251e82a1fcddc` |
| Provider | [8e9f7485](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=8e9f7485-8d23-7f8e-32dd-f17d8092e738) | `7b52bcc5ae15fdbc60622afd623fd3e4d2796a3576fdb647230552b0789a35af` |
| Graph binding | [2b70cabd](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=2b70cabd-68b5-72ed-1b8d-a3e305088a8d) | `8e25ecc9e9e5d1632ea4a3666084264e3d049b280ed5aff4cde8ed9db742171c` |
| Port capability | [351ec016](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=351ec016-ace4-abc9-aab2-fefd3cc0d134) | `9be0b392f8d79d8d48e5a31b9adf42f70fc39351bd6390a703c35660d78d194f` |
| Read all four back | [d2d9acdc](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d2d9acdc-55b1-42ef-835b-d626255ca81c) | all four match, and the binding names the new provider |
| Rehearsal compile, 4 of 4 | [0a0c551c](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=0a0c551c-1c11-8926-c5c9-0f7d44ccf455) | 3 of 4 with the [old pins](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=ee6937c6-0cf2-162e-5bce-d7f1f61b041a) |
| Rehearsal publish | [06e95160](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=06e95160-c2a8-e2fb-8bc6-a941ed12ec7d) | `cca5f428c322de8e784c3558697a1aa102c9609fcabc70145a1c0429c09e987d` |
| Rehearsal activate | [7647fc7f](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=7647fc7f-e607-5c4c-8cd8-b8ebd883187a) | `97bcf8bcf1d511ce9e71594e0f8af4986058a35060d801e99017d23ea6473bae`, [read back](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=cd5956e2-7d68-48a0-9946-f5b93604cb42) |
| Fresh rehearsal | [cbab5c46](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=cbab5c46-a392-dc4d-7cc3-d3a09eab0c2d) | `CHECKED`, 127 events, no gaps and no connection value |
| Copy compile on its bound revision | [ff6d08a8](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=ff6d08a8-b908-bf40-6e0e-96f6dafb61e7) | 19 of 19 |
| Copy publish | [674ac8f6](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=674ac8f6-d2d3-6b4b-7634-e114aa038aa8) | `a2ce4a1148d33e8d6dbf7ffef285f4ac6046459b704ac4d62b0577310b916419` |
| Copy activate | [816978f1](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=816978f1-9bcb-59a0-ed7b-b4dbec2a51f9) | `0cef10349382773a77e73614e04573e601c2e8bc1b77747fda24a4d26588c823`, [read back](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=c6adc829-51e5-4727-bedf-e33107383103) |
| Comparison compile on its bound revision | [b0946122](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=b0946122-1689-ac27-b48e-5cf8b9dafe78) | 13 of 13 |
| Comparison publish | [d6b26713](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d6b26713-9cff-1f75-2f70-e7480fe572bd) | `6329ef05b62367c414ffead093e5f407de8fbd0640b2501373293bb6764be664` |
| Comparison activate | [59c45281](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=59c45281-6bb4-900e-2c8b-94c1380d11b6) | `3c885bc64b0a0d74feba9610fe56707e41120d7db1a121f0232730a1d45fb5d4`, [read back](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=4be800a2-c1f7-4509-8e3a-08a92156c4df) |
| Migration compile on its bound revision | [bdda2079](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=bdda2079-e027-c535-b715-81cb40cf0911) | 19 of 19 |
| Migration publish | [d9af9500](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d9af9500-e36b-ee32-8885-31d5d58b9902) | `97847b43500b0ac77bedf16b051a23f2843c939bab35d91a202aa15c1b91e80a` |
| Migration activate | [5f0c26aa](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=5f0c26aa-2635-10db-db64-d04f00e5a92c) | `a101a70e8d182bfbf2dde805d29e5e0986d7c088a66e806dda03391e2db651a4`, [read back](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=8e5cacc8-c751-4743-a24a-195b1cc81a63) |

The port capability's text should have been declared before the provider. It was declared after the
binding instead. The read back came last and shows that all four selections still hold.

**The first copy activation failed and changed nothing.** The [publication](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f97ad279-6772-0a5d-a7d4-573a6c7c7b02) committed,
then [activation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=5cb8c5ea-2c0f-e03d-5a14-4b31e698df97) ended `CAPABILITY_DOCUMENT_OUTCOME_VARIANTS_NOT_READ_STATUSES`.
The estate reads the first status in a plain list as the only success, and the copy has three:
`PROVED`, `COMMITTED` and `COUNTED`. Prepare Postgres Declaration now gives each status its own
branch when a result has several successes, as the MongoDB store does. The new case held
[8 of 9](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=eadea06b-44a1-a9df-3ad0-7f53e9d4c51a) on the old rule and [9 of 9](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=0430da3e-a794-c0aa-4309-c3b8ba580b49) on the new one. Only the copy's status list changed.

| Stop checked on staging | Result |
| --- | --- |
| [Copy from the live database](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=53d4ec14-b8b2-3ff0-8979-c32afc69eb4a) | `REFUSED`, nothing written. The vault, open and transfer steps had nothing to run on. |
| [Compare with the live database](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=7409e35a-ce8f-9867-5570-e46aeddffb71) | `REFUSED`, no counts. |
| [Migrate from the live database](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=8f9d9e83-7ad3-99ba-ac3b-5469a46cc77a) | `REFUSED`. No other capability was called. |
| [Migrate with an empty plan](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=0ad262c8-5110-3fe7-3bb6-ad26808ef094) | `UNAVAILABLE`. It read the target's name and never called the copy. |
| [Migrate from a restore that does not exist](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=c276cba8-aa37-caa6-5ccc-41a46d59ab5d) | `INCOMPLETE` with `SOURCE_NOT_OPENED`. Nothing was written and nothing was compared. |

**Two leftover scenarios were removed before the migration.** The earlier comparison declared
`check-source-flight-count` and `check-replica-flight-count` as diagnostic controls. The estate keeps
a scenario until it is removed, so the comparison still had three inputs and Project code couldn't
bind the migration to one. A [search of the estate](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=1b7b6bf6-d1cb-4474-810a-6d30870a8363)
found no use of either outside the comparison. The owner approved removing both, and
`model-remove-capability-scenario` removed [the first](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=20ffaa14-4e41-c26c-3c96-fdca9c8724e7) and [the second](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=df4265f2-7bfc-50fb-dea3-d770dc6d7232).
Their history is kept. To bring them back, activate
`aa2c72a3753f15f44d3d90730acbbc1dbf8dde3e195e84f1047f78bc255cc8bd`.

**The first migration activation failed and changed nothing.** The [publication](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=87dadbad-5d12-a63d-b78a-cf6d6497ebd6) committed,
then [activation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=fb869fff-1549-8224-2670-0f2e91a1a523) ended `SCENARIO_INVOKED_CAPABILITY_NOT_DECLARED`.
A nested call returns only its own result, so that document passed what it already knew to two more
scenarios of its own. The estate looks for a capability with the scenario's name, so a capability
can't enter its own second scenario. Prepare Postgres Declaration now builds one scenario. Beside each
later call it asks `probe-for-each-echo`, which the estate already had, to return what is known so far.
The corrected case held [8 of 9](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=3850729e-4b54-195d-85ba-f880f16ee701) on the old rules and [9 of 9](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=35a174bb-a074-e2b5-c06e-d39306da9250) on the new ones.

**The second activation committed, but its stops ended in the wrong outcome.** The [publication](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=97033831-83c6-507f-5b4f-5a0006f9509b)
and [activation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=b0f9f528-7c5c-b66c-036a-fb7b04942d07) held. An [empty plan](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=fd29e287-ef3a-8995-094b-5b647172dbc7) should end `UNAVAILABLE` and a
[missing restore](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=60742574-906e-42bb-8ade-1c21a0d4b502) should end `INCOMPLETE`. Both ended `MISMATCH`, and neither wrote a row.
The echo declares a list as its result, but it [returns the whole request](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=6cce4a24-5428-42da-8ccc-36d0ce0fc77a) with the list inside.
The local check had assumed the list. The migration now reads either form, and the local check covers both.
The corrected case held [8 of 9](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=0883c471-ab2e-663e-0e46-be23c6ae08dd), then [9 of 9](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=2e608e38-7827-3467-d40d-e7f90f756eac). The migration rows in both
tables above are from the third activation. No earlier migration text works, so there is none to go back to.

Keep `probe-for-each-echo` declared. The migration stops without it.

To recover the earlier provider, declare the dependency, provider and binding listed under
[the connection repair](#resolve-the-connection-format-inside-the-provider), then activate the rehearsal published there.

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

The database name matches the data source declaration. The first successful read required no
change to the target name.

## What is still open

1. **The restore.** Create a point-in-time restore of `sfx-identity` on the same server. Record its
   database name and its restore time in UTC. Neither is a secret. Check that the existing vault
   reference can open it.
2. **The source count is decided.** Check 3 above names `sql-database-reader`. That reader opens only
   the live database, which keeps changing. On 1 January 2027 the owner accepted the count that the
   transfer provider takes from the restore. `postgres-database-reader` still counts the target.
3. **The release is done.** The copy, the comparison and the migration are selected on staging.
4. **The live runs.** Make the plan, rehearse, then send the same migration request until it ends
   `VERIFIED`. Scan every run for credentials, keys and row values.

To recover before the copy starts, select the provider revision listed under
[the connection repair](#resolve-the-connection-format-inside-the-provider). The copy only adds
rows to the target and never writes to the source.
