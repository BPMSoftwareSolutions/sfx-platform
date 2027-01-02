# Migrate an estate capability to MongoDB — 1 January 2027

A dated record. It covers the reusable migrator built in Project code for
[issue 101][issue], what a live run of it proves today about the
[pilot capability][pilot], and the one input that stops the keep. Where it
disagrees with [`sla/`](../sla/), `sla/` governs.

[issue]: https://github.com/BPMSoftwareSolutions/sfx-platform/issues/101
[pilot]: ../mongodb/SideFX-MongoDB-Pilot.md#first-capability-to-restore

## What is built

| Project | Id | What it holds |
| --- | --- | --- |
| Migrate Capability To MongoDB | `6aec2013-f040-a450-ca64-2583e6800b34` | The canonical feature, the compiled circuit, four saved bindings and seven written rules. |
| JMI Evidence Source Pin | `35549d79-0284-4674-fcb9-491ea92caaf7` | The source declaration read out of the estate before anything was migrated, as eight files. |
| Invoke Capability From MongoDB | `c8599127-aba6-f993-04d0-a67da9f8d3c5` | The five rules that resolve the declaration from MongoDB and hand it to the graph runner. |

The migrator is an API project. Its request is
`migrate-capability-to-mongodb-request.v1` — `sourceEstate`, `namespaceId`,
`capabilityId`, `expectedRevision`, `target`, `person`, `project` — and its
result `migrate-capability-to-mongodb-result.v1` ends at `MIGRATED` or
`ALREADY_HELD`, or at `SOURCE_DRIFTED`, `REQUIREMENTS_UNRESOLVED`, `REFUSED`
or `UNAVAILABLE`. `target` admits only `sfx-project-store-mongodb`; the pin is
held to `sha256:` and sixty-four hexadecimal characters.

Seven steps run in order. `pinned` admits the request. `source` asks
`read-declared-identities` for the declaration. `graph` asks
`convert-estate-capabilities` for the capability as SEJ, and runs only once the
estate answered `READ` for exactly one match. `checked` compares the pin with
the definition digest the conversion read, collects the gaps and calls that the
target cannot supply, and digests the bytes to be kept. `kept` asks
`mongodb-document-store` to keep them. `found` asks `read-mongodb-document` to
read them back. `answer` reports the terminal outcome and the address.

No step uses a database client, a connection string or a statement of its own:
every one of the four is a declared estate capability, and the request names
neither a statement nor a connection.

## What a live run proves

One request, sent from the project's own Live preview on `node-page` with the
provider calls going to staging:

```json
{"sourceEstate":"sfx-estate-database","namespaceId":"sidefx:capabilities",
 "capabilityId":"adapt-job-market-intelligence-evidence",
 "expectedRevision":"sha256:525ff629eb9301ee0571ba0fdf966ec5ae67ee6dbfc81eb312d14746888a3560",
 "target":"sfx-project-store-mongodb","person":"<the signed-in person's principal id>",
 "project":"mongo-migrate-6aec2013"}
```

The circuit visited `pinned → source → graph → checked → kept → found →
answer → MIGRATED`, with `wrote` `KEPT`, `readBack` true and `bytes` 13,462.
MongoDB holds the declaration at
`<person>/mongo-migrate-6aec2013/estate.capability.declaration/sha256:ec8e375391a2…`.
Sent again unchanged, the same circuit answered `ALREADY_HELD` with `wrote`
`REUSED`, the same readback and the same 13,462 bytes: **the repeat does not
duplicate the revision**. One capability wrote the bytes and a different one
read them back.

Every digest in the answer was read back from the run, not written by hand, and
every one agrees with what the pilot recorded on 26 December 2026:

| What the answer carried | Value | What the pilot names |
| --- | --- | --- |
| `definitionDigest` | `sha256:525ff629eb93…888a3560` | The pin asked for, unchanged: **no source drift**. |
| `featureDigest` | `sha256:9b5f5c321d26…535741b1` | The pilot's Gherkin, `9b5f5c321d26`. |
| `sourceDigest` | `sha256:ec8e375391a2…4cbeab1a` | The pilot's SEJ graph, `ec8e375391a2`. |
| `targetDigest` | `sha256:ec8e375391a2…4cbeab1a` | Identical to `sourceDigest`: the exact bytes. |
| `rootScenarioId` | `adapt-job-market-intelligence-evidence` | The root the graph declares. |
| `gaps`, `calls` | `[]`, `[]` | Nothing the target cannot supply. |

The estate read behind it is run `b95ed03f-34cb-b897-4285-4cf359fe0510`:
`read-declared-identities`, terminal `READ` in 85.5 ms on graph
`sha256:c8272715bdc7f028868bff4de6c58a8f7864a14d43935d08507cf5cbeaf4c158`,
with `catalogCount` 929, `matchingCount` 1 and `returnedCount` 1. An earlier
read of the same declaration is run `91d94f18-c6be-42d1-2460-c00474e134fb`.
Run `4cefc485-5caf-4ff4-f98d-26973aac4ae4` is `read-mongodb-document` refusing a
well-formed but wrong caller, 17 of 17 steps, terminal `REFUSED` — the correct
refusal, kept here because it is what the caller check is for.

Checked separately against the pilot's own bytes: the graph is 13,462 bytes and
digests to `ec8e375391a2…`, holds four scenarios, eight directional
relationships on `job-market-intelligence-adapter-record.v1` and four execution
authorities; the fixtures are 6,585 bytes, digest `f0dfef28de3e…`, and name five
root fixtures. That is what the issue asks to be reconciled, and it reconciles.

## Who the caller is, and where an engineer finds it

`mongodb-document-store` takes `person` in its request, held to thirty-six
characters of hexadecimal and dashes, and its declared check confirms it
independently against the principal of the run making the call. The sibling
capability states the rule plainly: *"The caller is the person whose run the API
host recorded before it started. No request can name one."* So the request must
name the principal's id, not its identifier: Run analysis shows the identifier
in **On behalf of**, and a well-formed but wrong id runs the whole circuit and
is refused at the readback.

The id is read in the API catalogue's SQL workspace
(`/circuit/api-catalogue?view=sql`), which is how an engineer answers this for
themselves. Choose **Identity SQL**, then:

```sql
SELECT TOP (20) * FROM [identity].[principal];
```

`identity` is a reserved word, so the brackets are required — without them the
workspace answers `Msg 156 · Incorrect syntax near the keyword 'identity'`. The
table gives `principal_id`, `realm`, `identifier` and `active`; the row whose
`identifier` matches **On behalf of** carries the id the store compares. Run
analysis's own SQL pane does not answer this: it has no database selected
(`sfx-identity — No session`) and returns no rows.

## Invoking it with the estate out of the path

A second project, **Invoke Capability From MongoDB**
(`c8599127-aba6-f993-04d0-a67da9f8d3c5`), does the decisive test's own work:
`pinned` admits the request, `held` asks `read-mongodb-document` for the
declaration at its address, `graph` reads the document's text as the authority
graph and checks it digests to the revision asked for, `ran` hands that graph
and the caller's input to `run-declared-graph`, and `answer` reports. Nothing
about the capability is read from the estate — not its revision, not its
scenarios, not its bindings.

Run with the pilot's own `real-jmi-signal-record-adapted` input, the first half
holds. `read-mongodb-document` completed — run
`7a257458-d84b-98c0-597d-1e12594e2e1e`, `READ`, 17 of 17 steps — and the text it
returned digests to `sha256:ec8e375391a2…`, the revision MongoDB was asked for,
so `graph` answered `HELD` and named the root scenario. **The declaration
resolves from MongoDB alone.**

`run-declared-graph` then answered `RUN_NOT_CONFIRMED · CELL_EXECUTION_FAILED`,
and `evidence.run` holds no row for it at all — the call never became a run.
Its declaration says why. In Maintenance (`?open=run-declared-graph`) the
generic graph runner has two operations, `compile` and `execute`, on the
platform ports `sda-semantic-execution-graph-compiler` and
`sda-semantic-execution-graph-executor`. The compiler's platform mechanic is
marked **NOT DECLARED**; `run-declared-graph-request.v1` declares no fields and
offers **Add field**; `run-declared-graph-result.v1` declares no outcomes and
offers **Add outcome**; and the capability is **"Unobserved: no run of it is
recorded"**. It is a declared shell that has never executed anything.

So the last step of the decisive test is blocked by an estate declaration, not
by the migration and not by MongoDB: the runner needs its request fields, its
outcomes and its platform mechanic declared through the catalogue before any
graph — from MongoDB or anywhere else — can execute through it. Invoking the
capability through its *own* API operation would resolve its declaration from
the estate, which is the thing the test exists to avoid, so that is not a
substitute.

### Which executor the estate already has

The estate declares both kinds, and only one kind works. Asked which of the
candidates has ever run, `evidence.run` answers two: `execute-declared-capability`
three times, last on 2026-11-15, and `execute-semantic-execution-graph` once, on
2026-10-21. Their declarations differ sharply.

`execute-declared-capability` has six operations and **every provider declared**:
three statements that read the capability, resolve its provider and read its
bound consumer execution — all on `sda-embodiment-plan-port.v1` — then
`admit-execution-input` and `admit-execution-outcome` on
`sda-schema-contract-admission.v1` around `execute-bound-consumer-…` on
**`sda-node-consumer-runtime.v1`**. It works, and its first three operations read
the declaration *from SQL Server*, which is exactly what the decisive test
forbids.

`execute-semantic-execution-graph`, which takes the graph instead of looking it
up, is in the same state as `run-declared-graph`: one operation, its provider
**NOT DECLARED**, **Add field**, **Add outcome**, and unobserved.

So the shape of the remaining work is precise: give a graph-taking runner the
request fields (`capabilityId`, `authorityGraph`, `input`), the outcomes, and a
mechanic bound to the Node consumer runtime that
`execute-declared-capability` already uses. The mechanic exists and is
declared; what is missing is a runner declared to reach it without reading the
estate first. That is catalogue and estate work, and it decides how every
converted capability executes, so it belongs to the governing process rather
than to this record.

One discrepancy worth naming: Maintenance calls
`execute-semantic-execution-graph` **"Unobserved: no run of it is recorded"**
while `evidence.run` holds a run of it from 2026-10-21. The console's
observation read and the run table do not agree.

## What is still untested

Execution from MongoDB, for the reason above. With it, publication and
activation of the migrated revision in MongoDB, withdrawal of the first
selection, and interruption and resumption of the migration. The declaration is
held as a document in MongoDB, read back from it, and proven to be the pinned
revision; nothing here claims it has been *selected* there, or that anything has
yet executed from it.

## Writing a rule into a built step

A step the feature gives a platform port is scaffolded with **no** `provider`
key, and a keep may not add or change one — the step keeps its name and its
provider, by rule. A rule written for `pinned`, `graph` or `answer` that carries
`"provider": "sda-authority-transformation-port.v1"` is therefore rejected
silently from the page's point of view: the circuit still shows
`"value": null` and Live preview still says **Still to write**. Write those
steps as `name`, optional `when` and `expression` only. Steps that name a
capability provider keep that key, because the scaffold already wrote it.

## Findings

1. **Build placed a step's Write only on an unwritten expression.** A provider
   request the engineer had written held no `"value": null` line, so the control
   that writes it was placed nowhere, and a field the port requires could not be
   added. Repaired in `live-circuit/circuit/agent/js/build.js`: the group's own
   first line carries it when no expression in the group is open.
2. **Build reached no step that was complete.** The `write` press itself holds
   no such condition; only the control's place did, so a written rule could not
   be corrected. Repaired in the same file: every step of a built circuit
   carries its Write on its group's first line.
3. **The estate's compile receipt fails for any input.** `compile-gherkin`
   returned `FAILURE · 6 of 6 steps ran` for this project's feature (run
   `9a52005f-c516-9e50-ec89-52c83d67aec5`) and for a control that had compiled
   before, `tools/estate-changes/mongodb-library/keep-public-file.feature` (run
   `94b175f4-bf08-0ff1-cdb4-9b154515a03c`), both with receipt code
   `OUTCOME_VARIANT_NOT_DECLARED`. The in-page compiler is unaffected. Not
   caused by this work.
4. **`verify-circuit-coverage` is not declared**, so Check coverage cannot run:
   the inspector answers `{"Need":"cover","Met by":["verify-circuit-coverage"]}`.
5. **`mongodb-document-store` admits only `keep` and `read`** in `operation`.
   There is no caller operation to ask it who it thinks is asking, so an
   engineer reads the principal in the SQL workspace instead.

Findings 1 and 2 are closed by `729bc017` and `c742f6e4`, each with a scenario
in `live-circuit/circuit/agent/frontend/scenario-evidence.test.mjs`, both served
on staging. Findings 3, 4 and 5 are open and belong to the estate, not here.
