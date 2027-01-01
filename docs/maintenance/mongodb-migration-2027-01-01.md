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
 "target":"sfx-project-store-mongodb","project":"mongo-migrate-6aec2013"}
```

The circuit visited `pinned → source → graph → checked → kept → found →
answer`. Every digest in its answer was read back from the run, not written by
hand, and every one agrees with what the pilot recorded on 26 December 2026:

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
The readback is run `4cefc485-5caf-4ff4-f98d-26973aac4ae4`:
`read-mongodb-document`, 17 of 17 steps, terminal `REFUSED`.

Checked separately against the pilot's own bytes: the graph is 13,462 bytes and
digests to `ec8e375391a2…`, holds four scenarios, eight directional
relationships on `job-market-intelligence-adapter-record.v1` and four execution
authorities; the fixtures are 6,585 bytes, digest `f0dfef28de3e…`, and name five
root fixtures. That is what the issue asks to be reconciled, and it reconciles.

## What stops the keep

`mongodb-document-store` takes `person` in its request, held to thirty-six
characters of hexadecimal and dashes, and its declared check confirms it
independently against the principal of the run making the call. The sibling
capability states the rule plainly: *"The caller is the person whose run the API
host recorded before it started. No request can name one."* So the value is not
the engineer's to choose, and nothing the product shows gives it to them —
Run analysis shows the principal's identifier (`sidney`) in **On behalf of**,
not the `principal_id` the store compares. With a well-formed but wrong id the
whole circuit runs and the readback refuses, which is the correct refusal.

Until that id is supplied the keep cannot be made, and with it everything
downstream of the keep — publication and activation in MongoDB, the cold
invocation with the source estate unreachable, and recovery — is untested.
Nothing above claims otherwise.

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
   There is no caller operation to ask it who it thinks is asking.

Findings 1 and 2 are closed by `729bc017` and `c742f6e4`, each with a scenario
in `live-circuit/circuit/agent/frontend/scenario-evidence.test.mjs`, both served
on staging. Findings 3, 4 and 5 are open and belong to the estate, not here.
