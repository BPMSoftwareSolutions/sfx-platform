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
up, draws in Maintenance as one operation with **Add field**, **Add outcome**
and unobserved.

**That last reading was wrong, and the correction matters.** A capability
declared from a DSL minutes earlier and known to be complete —
`probe-graph-runner`, below — draws the same way: **Add field** and **Add
outcome** are the controls that add one, not a report that the contract carries
none. Maintenance draws the fields and the variants beside them. Nothing about
`execute-semantic-execution-graph` or `run-declared-graph` being an unfinished
shell follows from that drawing, and this record no longer claims it.

Two readings in this section do hold, each from a run rather than a drawing.
Every recorded run of either candidate has **failed**: `evidence.run` holds
three of `execute-declared-capability`, last on 2026-11-15, and one of
`execute-semantic-execution-graph`, on 2026-10-21, and the completion of that
one names `CAPABILITY_INPUT_JSON_REJECTED: 'execute-semantic-execution-graph-request.v1'`.
Its request contract is therefore real and held by the host, not by the estate:
`model.contract_version` carries no row whose name begins
`execute-semantic-execution-graph`.

One discrepancy worth naming: Maintenance calls
`execute-semantic-execution-graph` **"Unobserved: no run of it is recorded"**
while `evidence.run` holds a run of it from 2026-10-21. The console's
observation read and the run table do not agree.

## What the migrated document holds, read back from MongoDB

Read back on 2027-01-02 through `read-mongodb-document` (run
`8f838777-ad72-38a0-7687-b496ca08f3a8`), the document at the migrated address is
13,462 bytes and carries
`capabilityId`, `rootScenarioId`, `scenarios`, `scenarioOutcomes`,
`executionAuthorities`, `interfaceAuthority`, `semanticTransformations` and
`contractAuthorities`.

It is **self-contained**. Each of the four entries in
`interfaceAuthority.portBindings` binds its port to
`sda-authority-transformation-port.v1` naming a `transformationId`, and each of
those four transformations is held in `semanticTransformations` in the same
document, expression and all. `contractAuthorities.contracts` carries the JSON
Schema for `job-market-intelligence-adapter-record.v1`. Executing this graph
needs no read of the estate: the logic, the bindings and the schema travelled
with it.

## Declaring a runner, and what refuses it

> **Corrected on 2 January.** The reason given here is wrong. The same probe was later admitted and ran, and stopped on a
> missing provider rule. See [Run a capability from its MongoDB revision](mongodb-invocation-2027-01-02.md#what-was-in-the-way).

`tools/estate-changes/invoke-from-mongodb/probe-graph-runner.capability`
declares the smallest capability that could execute such a graph: admit a
request naming one, hand it to a port, answer what came back. Its middle
operation binds `sda-semantic-execution-graph-execution-port.v1` with an empty
config.

**The estate admits that declaration.** Run
`a2236f3b-f5b5-0861-3bf9-f1f2d1f657a5` (`apply-declared-change`, change kind
`capability-from-dsl`) answered `disposition: COMMITTED`, with
`DECLARE_CAPABILITY_DOCUMENT · INSTALLED`, source digest
`sha256:53475cacbeafac6eecb523e9f210c1d950d05350ef3f7de64310ae3f6ecb9b2c` and
document digest
`sha256:a9a7c9c580ef63fa1b918184a7badf8981ecfbc679d285eb91dfd1c63acaa715`.
Maintenance then draws it whole: three operations, the request's three fields,
both outcomes.

**No invocation of it is admitted.** `capability observe probe-graph-runner`
answers `CELL_EXECUTION_FAILED: ADMISSION_INVALID` for the migrated graph and
for `{"authorityGraph":{},"scenarioInput":{}}` alike, so the request contract is
not what refuses it. Maintenance names the reason in the same drawing: the
provider panel lists **`PLATFORM PORT ×2 · sda-authority-transformation… ·
Platform mechanic`** and the runtime kernel, and operation 2 appears in neither.
The two transformation ports have a declared platform mechanic; the
graph-execution port has none, and a capability that binds a port without one
cannot be admitted.

So the estate admits the *declaration* of a graph-taking runner and refuses
every *run* of it, and the missing piece is that port's platform mechanic.
Whether a declaration can supply one is the open question, and it decides how
every converted capability executes, so it belongs to the governing process
rather than to this record.

## What is still untested

> What has been built and proved since is in [the 2 January record](mongodb-invocation-2027-01-02.md).

Execution from MongoDB, for the reason above. With it, publication and
activation of the migrated revision in MongoDB, withdrawal of the first
selection, and interruption and resumption of the migration. The declaration is
held as a document in MongoDB, read back from it byte for byte, proven to be the
pinned revision and proven self-contained; nothing here claims it has been
*selected* there, or that anything has yet executed from it.

`probe-port-control.capability` in the same folder is the control for the
finding above: the same three operations with the graph-execution port replaced
by a transformation. Its declaration was submitted as run
`3de678e3-60fb-eb0c-9c09-f5d5ba7f6703` and the client's session expired before
the receipt was read, so its disposition is **unread**. Read that run before
treating the control as evidence.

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
6. *Corrected on 2 January; see the note above.*
   **`sda-semantic-execution-graph-execution-port.v1` has no declared platform
   mechanic**, so a capability that binds it is declared and then refuses every
   run with `ADMISSION_INVALID`. Evidenced by `probe-graph-runner` above: the
   estate committed the declaration and Maintenance lists only the two
   transformation ports as carrying a platform mechanic.
7. **Maintenance's Add field and Add outcome say nothing about a contract being
   empty.** A complete, freshly declared capability draws them too. A claim that
   a capability declares no fields or no outcomes needs its contract read, not
   that drawing. This record made that mistake and corrects it above.

Findings 1 and 2 are closed by `729bc017` and `c742f6e4`, each with a scenario
in `live-circuit/circuit/agent/frontend/scenario-evidence.test.mjs`, both served
on staging. Findings 3, 4, 5 and 6 are open and belong to the estate, not here.
Finding 7 is a reading error in this record, corrected where it was made.
