# Build MongoDB Document Store from scratch in Project code

**Staging · 30 December 2026 · `sidefx:capabilities` · `mongodb-document-store`**

An engineer wants to keep a document, retry the same request safely and read
back the exact text. The first live keep returned [`KEPT`][kept]. Repeating it
returned [`REUSED`][reused] with the original timestamp. A [read][found] with
no text or contract supplied returned `FOUND` and recovered both. All three
runs agreed on every result field except `status`.

This is the worked first release for [Create an estate capability](create-estate-capability.md).
Use the links to inspect the work without submitting another request. Project
links open saved work that can change. Run links open retained evidence and
require authorized staging access. To change this capability today, follow
[the maintenance lifecycle](estate-capability-lifecycle.md) from the current selection.

[Start with the feature](#start-with-the-callers-promise) ·
[Author providers](#author-the-missing-providers) ·
[Prepare declarations](#prepare-the-two-estate-documents) ·
[Publish and activate](#publish-and-activate-the-two-documents) ·
[Verify in Maintenance](#verify-one-document-in-maintenance)

## Open the three projects

| Project code | Start with | What to follow |
| --- | --- | --- |
| [MongoDB Document Store][store-project] | `features/mongodb-document-store.feature` | The engineer's nine scenarios, eight logical steps, six saved bindings and 18 fixtures. |
| [MongoDB Document Providers][provider-project] | `features/mongodb-document-providers.feature` | The definitions of the caller, keep and read ports, the bound `author-provider` review and the requests that declare each provider. |
| [Prepare MongoDB Store][prep-project] | `features/prepare-mongodb-store.feature` | The rules that take the approved feature and circuit, check the library declaration and prepare the data source, reader, store and feature association. |

Each project keeps its own generated `circuits/<name>.sej.json`, cases in
`fixtures/` and attempt history in `evidence/attempts.json`. The two supporting
projects made the release repeatable in Project code. The shared capabilities
verified here are [the store][store-ui] and [its reader][reader-ui].

## Start with the caller's promise

For a new capability, check the responsibility and proposed ID in Maintenance.
Choose **Coding agent → Project code → New project → New software → API → Create**.
In **Build**, choose **New feature**. Name the capability, request and result
contracts, event, terminal outcomes and providers before writing their rules.
The API choice gives this project a structured request panel. The estate
release used the existing Maintenance writer.

Here is the first scenario from the saved feature, with its provider tags and
fixture table omitted for space. Open the linked project for the executable source.

```gherkin
Scenario: Keep a document that is not held yet
  Given MongoDB holds nothing at the document's address
  When my circuit asks for it to be kept
  Then I see KEPT with the text MongoDB read back
```

The last clause requires an independent read after the write. An acknowledged
insert alone cannot show the caller what MongoDB kept.

The request is `mongodb-document-store-request.v1`. The document's address is
`person/project/kind/digest` in `project_documents`. The digest covers the
original UTF-8 bytes, including line endings and trailing spaces. The contract
is deliberately outside the address. Changing only the contract must find the
existing document and report a conflict.

| Input | Rule in this project |
| --- | --- |
| `dataSource`, `operation` | Use `sfx-project-store-mongodb` and either `keep` or `read`. Repeat `keep` to exercise reuse. |
| `person` | Supply the signed-in person's ID exactly as the caller check records it. The declared check must independently confirm it. |
| `project`, `kind` | Supply the project and the document kind. Neither field can contain the address separator. |
| `digest` | Supply `sha256:` followed by 64 lowercase hex digits. A keep must match the submitted text. |
| `contract`, `text` | Supply both for a keep. Leave both empty in the Maintenance read form. |

### Decide what would disprove each outcome

Open `fixtures/mongodb-document-store.json`. These are the 18 cases grouped
by the outcome in `mongodb-document-store-result.v1`.

| Scenario | Cases | Expected observation |
| --- | ---: | --- |
| `keep-first` | 1 | `KEPT` requires a new insert receipt and a matching read. |
| `keep-again` | 1 | `REUSED` requires an existing address and the same contract and contents. |
| `read-held` | 2 | `FOUND` preserves ordinary text and text with Windows line endings and a final space. |
| `read-absent` | 2 | `ABSENT` returns no text for a missing document or one held for someone else. |
| `other-contract` | 1 | `CONFLICT` returns no text when the contract differs at the same address. |
| `not-confirmed`, `incomplete`, `wrong-digest` | 5 | `REFUSED` covers a different person, two active people, missing text, missing contract and a mismatched digest. |
| `unavailable` | 6 | `UNAVAILABLE` covers an unanswered keep or read, a missing readback, a held document without a write receipt, a wrong address and changed text. |

Two cases distinguish this design from trusting the last step. A positive
read cannot supply a missing write receipt. A successful write cannot excuse
a missing or corrupt readback. Keep both checks when revising the answer.

## Compile, bind and assemble

1. Wait for **Saved**, press **Compile feature** and open **Run evidence**.
   The [compiler][compile] returned `COMPILED` on the feature and circuit
   digests recorded [below](#revision-record). Inspect **Circuit view** in order.

   `caller → checked → sealed → estate → source → kept → found → answer`

2. Choose **Bind providers**. The six saved bindings are `sql-database-reader`,
   `sfx-vault-host-read-port.v1`, `sfx-estate-credential-port.v1`,
   `sfx-estate-data-source-port.v1` and the two MongoDB ports described below.
   The `checked` and `answer` transformations implement the decisions locally.
   If a port is missing, author it, return here and bind again. Reopen the
   project and check the saved identities and definition digests.
3. Run the fixtures and use **Check coverage**. Inspect the failing branches
   as well as all three successes. Use **Bind assembler** and **Assemble** on
   the reviewed source. The [assembly receipt][assembly] returned `BUILT`
   with 18 of 18 held on the feature identified below.

A [platform port runs inside a published capability](../sla/product-contract.md#project-code-provider-bindings).
The saved bindings establish what the source calls. The fixture answers let
the project exercise its decisions. The live test must still reach the
selected providers through the deployed circuit.

## Author the missing providers

The keep port is the only MongoDB writer. Keeping the reader separate lets
the store check the write and gives a read request a path with no insert.
The caller observation was added when qualifying the physical path.

| Provider ID | Port and responsibility |
| --- | --- |
| `sfx-mongodb-document-keep` | `sfx-mongodb-document-keep-port.v1` is an effect. Insert by address once. On duplicate key, confirm that address exists. Return `answered` and `added` without replacing the row. |
| `sfx-mongodb-document-read` | `sfx-mongodb-document-read-port.v1` is an observation. Read by address, distinguish absence from no answer, check the stored bytes and digest, and decode UTF-8. |
| `sfx-mongodb-document-caller` | `sfx-mongodb-document-caller-port.v1` is an observation. Run the fixed identity query and return only the evidence needed by the guard. |

### Review and store the first definitions

In **MongoDB Document Providers**, inspect the `review` scenario and
`bindings/author-provider.json`. Here `author-provider` is an estate capability
that Project code calls through a saved binding. The circuit has three steps.
`prepared` constructs the proposal, `reviewed` calls the bound capability when
requested and `answer` checks its response. The project builds the ordered levels
`dependency → mechanic → entries → identity → role → registry → ports → slots`.
They describe the library, physical operation, identity, registrations,
credential reference and consuming circuits. The order is part of the review.

In **Run → Request · JSON**, this is the project's request for a keep review.
Choose **Send request** only with authority to run the bound provider. Use
`read` or `caller` in `operation` to inspect the other proposals.

```json
{"operation":"keep","dependencyDigest":"","providerDigest":"","review":true}
```

The project calls [`author-provider`][author-ui] with
`author-provider-request.v1`. For a new proposal it supplies `providerId`,
`isNew: true`, the ordered `levels`, `previous: null`, `action: "review"` and
`reviewed: null`. Check the returned provider ID, `REVIEWED`, the proposal
`digest`, the review token and the eight level identities. The project's
`answer` rule checks the review before exposing a requested proposal.

For the original keep and read definitions the separate `store` action used
the reviewed proposal and its `review` value in `reviewed`. The proposal
digest, review token and all eight level receipts matched across each pair.

| First definition | Review | Store | Proposal digest prefix |
| --- | --- | --- | --- |
| Keep | [REVIEWED][initial-keep-review] | [AUTHORED][initial-keep-store] | `35bfc66a…` |
| Read | [REVIEWED][initial-read-review] | [AUTHORED][initial-read-store] | `bd30d15e…` |

Those receipts identify the initial definitions. The saved project now
requests review and prepares estate changes. With `review: false` it skips
the call to `author-provider` and returns `PREPARED` for valid inputs. The
final revisions below used fresh reviews and the estate writer. An
`AUTHORED` receipt alone cannot tell you which provider a port selected.

### Bind the reviewed implementation in the estate

Open [Maintenance → In the estate → apply-declared-change][writer] and choose
**Run it**. For each authorized change use `contractId` = `declared-change.v1`,
the matching `changeKind` below and the exact generated string in `payload`.
Check the target before pressing **Run**. Wait for the new run ID and its
`COMMITTED` receipt before using a returned digest in the next request.

| Project result | Estate change kind | How the next step uses it |
| --- | --- | --- |
| `dependency` | `model-declare-semantic-object` | Declare the dependency under `sidefx:dependencies`. Keep its `definition_digest`. |
| `mechanic` | `model-declare-platform-capability` | Declare the named port for first use. Check the existing mechanic before reusing it on a revision. |
| `identity` | `model-declare-provider-identity` | Run the project with `review: false`, the returned `dependencyDigest` and an empty `providerDigest`. Check the dependency pin and any expected previous identity. Keep the committed `after_digest`. |
| `binding` | `model-declare-port-provider-binding` | Run it again with both digests. Compare the source definition with the identity receipt and the profile digest with the reviewed project output. Apply the binding and read the selected profile back. |

The two project digest inputs take 64 lowercase hex digits without the
`sha256:` prefix. Supplying a provider digest without a dependency is the
project's refusal case. All five provider project cases held, including this
negative check. For a revision, read the current identity before preparing
the change. The saved `prepared.expected` values belong to this release's
predecessors. Stop on a mismatch and review the changed base.

| Provider | First port declaration | Final review | Dependency | Identity | Binding | Selected profile prefix |
| --- | --- | --- | --- | --- | --- | --- |
| Caller | [64a3f236][caller-port] | [eaa87b89][caller-review] | [e42ea86a][caller-dep] | [f813d7fd][caller-id] | [8ff7cce8][caller-bind] | `7b189abd…` |
| Keep | [f607bb84][keep-port] | [66978283][keep-review] | [76d09bf3][keep-dep] | [94b53081][keep-id] | [7bc70a39][keep-bind] | `489e3cab…` |
| Read | [dadaaca8][read-port] | [c5e71c8c][read-review] | [d39b032f][read-dep] | [5e4d0602][read-id] | [40c7893a][read-bind] | `88ed17d4…` |

For example, follow **Keep** across the table. The dependency receipt's
`definition_digest` began `39fb15c1…`. The provider identity changed from
`a4b2d8d6…` to `2f8540a3…`. That second identity digest supplied
`providerDigest` for the binding. The [selected profiles][profiles] then
showed `sfx-mongodb-document-keep-port.v1` bound to
`sfx-mongodb-document-keep` with profile `489e3cab…`. Compare the full
profile digest with the project's `profileDigest`. Using the identity digest
for this last comparison would compare two different objects.

## Prepare the two estate documents

The operator provisioned MongoDB and sealed the connection. Keep private
values out of project files, requests, fixtures and evidence. The
[data source declaration][source-decl] used `model-declare-semantic-object`
for `sidefx:data-sources` / `sfx-project-store-mongodb`. It names
`SFX_PROJECT_STORE_MONGODB`, the default database in the sealed URI and
`python-pymongo-v1`. The [Store Credential repair](store-credential-2026-12-30.md)
is a separate example of maintaining the sealing capability.

In **Prepare MongoDB Store → Run**, supply the saved store circuit as the
`circuit` object and its exact canonical Gherkin as the `feature` string.
The project checks the capability ID, both source digests, the installed
`check-mongodb-library` document and its in-memory Python loader. Inspect
the `stale` scenario first. The missing-authority case must produce
`REFUSED`, no data source or feature change and an empty declaration list.

On a match, inspect `dataSource`, `specification` and both entries in
`declarations`. Each entry carries its own `id`, `digest`, `publish` and
`activate`. Preparation gives the engineer requests to review. The writer
applies each request separately.

**A discrepancy worth checking.** The final preparation returned `READY`.
The saved attempt was marked failed with `DECLARED_OUTCOMES_NOT_READ`
because the [library read][library] reported `TERMINAL` without a declared
outcome classification. The reader returned the installed document at the
expected digest. The saved preparation rule was checked independently against
that result and the saved source. Both generated digests matched the project
output. The missing-authority fixture held. This leaves a reporting discrepancy
in the attempt history. Keep that failure visible alongside the independent checks.

### Follow a request through the physical operations

The preparation rules map the eight logical steps to a 20-operation store
and a 17-operation reader. Each document has one terminal scenario. The
source feature keeps all nine caller scenarios.

| Store operations | What to inspect in the trace |
| --- | --- |
| `parts → loaded → source` | Resolve the estate-declared Python library and confirm the fixed data source and credential reference. |
| `identify → caller-vault → caller-reference → caller-access → caller` | Open `SFX_IDENTITY_DATABASE` through the native vault ports and execute only the fixed caller observation. No request field selects a statement or a connection. |
| `caller-status → identity → checked` | Preserve a safe failure category. On the accepted path look for `PERSON_MATCH` and `READY`. The last step uses the original guard. |
| `writing → sealed → document → mongodb-access → kept` | Only an approved keep produces one item. A read produces zero. The native vault passes the connection directly to the provider. A completed loop with zero items performs no insert. |
| `observe → found → verified → answer` | Dispatch to `read-mongodb-document` with the original request and any receipt. Combine the checked observation and receipt, then use the source answer rule. |

The reader repeats the caller check. Its `reading` gate permits at most one
lookup. It returns `READ` with `found.answered` and `found.held` when MongoDB
answers. The public store decides whether that observation means `FOUND`,
`ABSENT`, a verified keep or a failure. A helper's `READ` alone proves no write.

**Scope of the caller check.** The fixed query counts distinct principals
with unfinished runs admitted in the preceding 26 hours. The guard requires
one matching person. Two active people make the observation ambiguous. This
is a limitation of this example for concurrent use. The live runs below
exercise one matching person. The two-person refusal was a fixture.

**Why the native vault path mattered.** An [earlier read][credential-failure]
passed the caller check but ended `UNAVAILABLE` with
`MONGODB_CREDENTIAL_ABSENT`. Several errors in the old provider's vault
handling shared that code. The corrected providers consume the native
`sfx-vault-reference-open-port.v1` result. The [next read][empty] reached
MongoDB and confirmed the address was empty. This isolated the problem
without asking the operator to disclose a connection string.

## Publish and activate the two documents

Use the [estate writer][writer] with the same outer `declared-change.v1`
form as above. The first release had no earlier working store selection.
Check ownership again, keep consumers off the new path until acceptance and
identify how to withhold use if the first selection fails. Publication,
activation and live writes each need the operator's authority.

1. **Publish.** Select `content-artifact-change` and use the entry's
   `publish` payload. Compare the committed `content_digest` with the
   prepared digest of the exact declaration text. Preserve these bytes.
2. **Activate.** In a separate run, select `capability-authoring` and use
   that same entry's `activate` payload. Verify that its `document` serializes
   to the published text. Check `DECLARE_CAPABILITY_DOCUMENT`, the capability
   ID and the returned `document_digest`.
3. **Read back.** In [read-declared-capability-document][doc-ui] choose
   **Run it**. Use `sidefx:capabilities` for `namespaceId` and the row's ID
   for both `capabilityId` and `scenarioId`. Match `documentDigest` to
   the activation receipt. Separately hash the returned document as compact
   JSON in its returned key order and compare with publication. Inspect the
   terminal scenario, variants, operation order and provider bindings.
4. **Prove the reader first.** Run the [empty address check](#verify-one-document-in-maintenance)
   before enabling a write. Repeat the release checks for the store.

| Capability | Publish | Activate | Selected document | Operations |
| --- | --- | --- | --- | ---: |
| `read-mongodb-document` | [2b055388][reader-publish] | [681c205c][reader-activate] | [87d791cc][reader-selected] | 17 |
| `mongodb-document-store` | [23e645e6][store-publish] | [2881eb79][store-activate] | [93b997d6][store-selected] | 20 |

**Why the first store activation failed.** The [previous publication][old-publish]
committed, but [activation][old-activate] failed with
`CAPABILITY_DOCUMENT_OUTCOME_VARIANTS_NOT_READ_STATUSES`. The estate rule
for `properties.status.enum` classifies the first value as success and every
other value as failure. That would misclassify `REUSED` and `FOUND`.

The preparation project's `storeAnswer` rule now maps the seven source
statuses to seven `oneOf` branches, each with one `const`. The scenario
keeps its explicit classifications. The comparison found this was the only
change to the store document. All 18 cases still agreed with the original
decision using the fixture answers. The reader stayed unchanged. The new
publication and activation above supersede that failed attempt.

**Associate the source.** Submit the prepared `specification` through
`model-declare-capability-feature`. The [feature change][feature-write]
committed with no result rows. A [separate estate read][feature-read]
confirmed the `CANONICAL` binding, 38,946 bytes and the same digest as
the compiled feature. No client, API catalogue or runtime kernel change
was part of this release.

## Verify one document in Maintenance

Open [MongoDB Document Store → Run it][store-ui]. To inspect the historical
proof use the run links below. To repeat it with authorization, choose a
**fresh project key** and a confirmed person. The recorded address already
holds the marker, so reusing that key can only test reuse and read.

| Field | Value for a fresh check |
| --- | --- |
| `dataSource` | `sfx-project-store-mongodb` |
| `person` | Your confirmed principal ID, preserving its recorded case |
| `project` | A new isolated project key, held constant for the whole check |
| `kind` | `stage.verify` |
| `digest` | `sha256:2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824` |
| `operation` | `keep` twice, then `read` |
| `contract`, `text` | `staging.marker.v1` and `hello` for both keeps. No newline. Clear both for read. |

Start with the reader preflight below. Use **Run** or **Run again** for
each request. Wait for the new run ID to finish before reading **Last run**.
If a write loses its response, inspect the run and read the address before
retrying. Otherwise a retry can conceal whether the first request succeeded.

| Fresh trace | Action | What the evidence established |
| --- | --- | --- |
| [bf43cb11][empty] | In the reader, use `read` with the address only and no receipt. | `READ`, `answered: true`, `held: false`. The data source answered and the marker was absent. |
| [45a5dd60][kept] | In the store, keep the marker. | `KEPT`, 20 of 20 steps. The receipt and readback agreed. |
| [bb8aaed0][reused] | Run again without changing any field. | `REUSED`, 20 of 20 steps. The timestamp and contents were unchanged. |
| [511af02b][found] | Change to `read` and clear `contract` and `text`. | `FOUND`, 20 of 20 steps. The stored contract and text came back without being supplied. |

The recorded project was `mongo-verify-dc4ab58a-dee75554`. Each store trace
showed `PERSON_MATCH → READY` and the expected terminal status. All three
receipts contained `code: null`, `stage.verify`, `staging.marker.v1`,
`hello`, five bytes, the digest above and `at: 2026-12-30T22:37:09.480Z`.
The comparison checked every returned field. One isolated marker remained
in staging after verification.

The live proof covers keep, identical reuse and read through Maintenance.
The negative and fault cases above are project checks. This record makes
no claim of live fault injection, concurrent-user acceptance, production
readiness or saved parent and child fixture replay in Maintenance.

## Revision record

These are SHA-256 values from this release. Compare the feature with its
saved text, the circuit with its canonical JSON, and each document with the
matching receipt. A publication digest and an estate document digest answer
different checks.

| Item | SHA-256 |
| --- | --- |
| MongoDB Document Store feature | `1e61eeae27292f0e75fa19cebc2c80862f00ab86d975935aeaaf655bb0a80e02` |
| MongoDB Document Store circuit | `bf18aada6ad379fd8793b2c6d4a05cc6e509b971c8112c055fc73ad20a0be558` |
| MongoDB Document Providers feature | `5e966d538bedb0c8d58edc2dfae7c9692a07237210ba3f25606172d0c5a4800d` |
| Prepare MongoDB Store feature | `700dfaf529bb9c726a027acf194ad78616479d522e084795915564a56012edc1` |
| Selected `check-mongodb-library` document | `6040dc59d206affdc751f4ed78eecefc5824c3e2366ee64f80c3ed35673cf185` |
| Reader publication | `a7c30e8e03b8b2e08fb114da646dbd551e8cca56ae9154cf6b309169606c8093` |
| Reader selection | `26f9d10d1b85cafbfe698cd8ae1f84da0689d2ba0583c093f6612ba2ae69825a` |
| Store publication | `c6189a1c69085f48aeb2d1fba37e833d76180657227f2eb80b4938bc3f7216c3` |
| Store selection | `386da60e661e4a884c3c51833c49b9978ada80f4f581ccc0031aba02800e44a2` |

For the next revision, retain the new project and provider identities,
the distinct publication and activation receipts, the selected revisions
and the fresh caller results in the [handoff](estate-capability-lifecycle.md#handoff-checklist).

[store-project]: https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=dc4ab58a-0fc3-0862-2483-c7864a33a19e&view=assembly
[provider-project]: https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=8c385447-19a3-77fe-ea2b-3edcf32ec34b&view=assembly
[prep-project]: https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=98b7cb8c-6f82-0f95-72b9-79a50d99638f&view=assembly
[store-ui]: https://sidefx-web-staging.azurewebsites.net/circuit/maintenance?open=mongodb-document-store&namespace=sidefx%3Acapabilities&scenario=mongodb-document-store
[reader-ui]: https://sidefx-web-staging.azurewebsites.net/circuit/maintenance?open=read-mongodb-document&namespace=sidefx%3Acapabilities&scenario=read-mongodb-document
[writer]: https://sidefx-web-staging.azurewebsites.net/circuit/maintenance?open=apply-declared-change&namespace=sidefx%3Acapabilities&scenario=apply-declared-change
[doc-ui]: https://sidefx-web-staging.azurewebsites.net/circuit/maintenance?open=read-declared-capability-document&namespace=sidefx%3Acapabilities&scenario=read-declared-capability-document
[author-ui]: https://sidefx-web-staging.azurewebsites.net/circuit/maintenance?open=author-provider&namespace=sidefx%3Acapabilities&scenario=author-provider
[compile]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=19c875c5-9984-c36c-71ef-01e6f923ed79
[assembly]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=dee75554-77d8-30db-5bba-a8bb1b2af417
[initial-keep-review]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=7f6894af-9d4e-8de9-b473-14a14cda43b1
[initial-keep-store]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=13e49946-357f-a3e8-eb21-32fdf01b9598
[initial-read-review]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=9d252ffa-3dc2-de1e-8842-33a29530a690
[initial-read-store]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=8e49716b-632e-09a9-7d35-629a0583dcc7
[caller-port]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=64a3f236-faf7-20db-5d91-8c9c1879ce0f
[caller-review]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=eaa87b89-79b8-e50b-662c-10029937b383
[caller-dep]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=e42ea86a-28c1-c3d5-3250-51bd012a0ea8
[caller-id]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f813d7fd-32fe-ed05-c742-0b7de72d243f
[caller-bind]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=8ff7cce8-e2c6-3947-2d19-1b244883a869
[keep-port]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f607bb84-991d-63ff-228a-644bae1f3ee3
[keep-review]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=66978283-561f-5760-da90-0f66e57e85f3
[keep-dep]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=76d09bf3-1df3-b40a-8fe0-f75242d38c82
[keep-id]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=94b53081-8fe8-57de-ea83-815073c6b590
[keep-bind]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=7bc70a39-6d0b-9f25-2fd6-f004d928b255
[read-port]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=dadaaca8-3b37-d10c-8707-849c0f1552ef
[read-review]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=c5e71c8c-5455-7134-04a3-0d5a9981b4bc
[read-dep]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d39b032f-c696-d5b9-ba99-f9b1759cf6f1
[read-id]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=5e4d0602-5419-c623-75cb-1a154d61c187
[read-bind]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=40c7893a-80dd-a1f6-fe5b-e8475134734e
[profiles]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=1160429b-5a88-a349-7cfb-73e2566a5707
[source-decl]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=e6b82fc1-00bb-812d-d8ff-06d1dee7b75b
[library]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=52c13e11-7ab4-bf5d-cea0-769a64db1658
[credential-failure]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d49229f4-efd9-c029-db96-56ccf0f65e52
[reader-publish]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=2b055388-762f-41c6-1650-903c96d39e9c
[reader-activate]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=681c205c-6f48-a26b-7616-062f07e6912d
[reader-selected]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=87d791cc-d36d-14b7-ed7c-eefa3548e852
[store-publish]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=23e645e6-a912-be6e-689f-c17d5cfb0451
[store-activate]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=2881eb79-589e-ceee-2714-192d1738e596
[store-selected]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=93b997d6-e941-e5c8-f56c-2b2662770fb5
[old-publish]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=3bd88cde-437b-526b-82ad-8df208b96448
[old-activate]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=a98b2086-7502-ea45-9aef-13fe9b83c581
[feature-write]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=81d1f2b5-1781-1fa7-313d-ea7e1fa29d21
[feature-read]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=0581ec0f-36df-650b-7d6c-bc156ed821ca
[empty]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=bf43cb11-b843-1ddd-3140-68be213113de
[kept]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=45a5dd60-6cbd-dd68-4dfa-5518f274cad5
[reused]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=bb8aaed0-e301-cbfd-e4f7-deacfcf00128
[found]: https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=511af02b-e972-41aa-767a-204df0997109
