# Publish one capability and activate a complete catalogue

Implementation and local verification, December 14, 2026. The
[product contract](../sla/product-contract.md#api-catalogue-change-granularity) permits the
incremental publisher declaration and its integrity pins. Staging supplied the comparison
data. These checks made no changes on staging.

## Why the protocol changed

In [generation 72](verification-2026-12-14.md#api-catalogue-generation-72), one fixture input changed.
All 72 command documents already existed. Publish took 210.851 s and Activate took 241.695 s.
Seven transformation steps across the two runs took 233.351 s. Storing the documents and candidate
took 10.12 s. Avoiding redundant writes alone addresses a small part of the cost.

The full form defines the entire membership of the next generation. Sending one item in its
`capabilities` array could produce a one-entry catalogue. An incremental request has its own
contract and omits both `capabilities` and `operations`. An older publisher refuses it. The revised
publisher refuses a mixture. A refusal never triggers an automatic second submission.

## How the page selects the contract

Both clients use the [same page](../../live-circuit/circuit/api-catalogue/js/page.js). The
[client](../../live-circuit/circuit/api-catalogue/js/publication.js) still requires a complete
digest-verified active read matching the draft. It keeps the full reviewed projection locally
for an independent receipt check.

The newest publisher receipt must match the run, report success without failures, identify
the active digest and list `host-catalog-change.v1` in `publicationContracts`. A read or
publication identifies the basis by `previousCatalogDigest`. An activation or rollback
identifies it by `candidateDigest`. **Read again** can establish support on the person's
word. Opening the page admits nothing.

With that evidence, the page uses the incremental form for one addition or revision.
Multiple commands, command retirement, route removal and publishers without that evidence
use the full replacement form.

## Publishing one change

1. **Identify the revision.** The operator invokes `publish-host-capabilities` directly with
   `operation` set to `publish`, `contractId` set to `host-catalog-change.v1`, the exact
   `previousCatalogDigest`, `capabilityId` and an `action` of `add` or `revise`.
   The publisher verifies the operator, current pointer, parent manifest and membership.
   A stale parent leaves the draft for review.
2. **Supply only the changed members.** Add supplies `document` and `fixtures`. Revise may
   inherit either. Each item in `edits` names its one-based fixture `ordinal` within the
   command and replaces `input`, `expected` or both. A complete `fixtures` replacement
   excludes `edits`. A supplied `routes` list names only additions or replacements by
   operation ID. Duplicate edits, route conflicts and taking another command's route are refused.
3. **Build the candidate.** Keep existing entries and routes in order and append additions.
   Store a document only when supplied. Reuse the parent's document digests, unchanged fixtures
   and routes. Store the complete next `host-catalog.v1` manifest. Drop the large request,
   parent and manifest from the state passed into later checks. The pointer stays put.
4. **Verify the receipt.** The publisher reports the run, operator, parent, candidate, actual
   writes and a `change` descriptor containing the supplied fields, route IDs and SHA-256 digest
   of the canonical request. The page verifies the change, next generation, complete candidate
   digest, unchanged pointer and exact ordered writes. A missing or mismatched receipt preserves
   the draft. When the matching active read is available, the console can recover and verify
   the compact request without keeping document or fixture bodies in the descriptor.
5. **Activate separately.** Check every command and fixture under the candidate revision.
   Move the pointer only if its version still matches. Read back the active digest. A rollback
   selects a verified ancestor with the same concurrency check. In-flight runs keep their
   admitted generation.

## Replay of generation 72

The [original comparison](../../tools/live-circuit/compare-catalogue-change.mjs) used the verified
active read of 72. The previous generation and parent digest came from retained publication
evidence, and the 26 controller attachments came from checkout `d7c4d48e`. Both reconstructed
manifests and all ordered document digests matched their
[retained publication receipts](verification-2026-12-14.md#api-catalogue-generation-72).
Only input 3 of `parse-frontend-syntax`, catalogue fixture 78, changed.

| Compact UTF-8 JSON, excluding admission envelope | Bytes |
| --- | ---: |
| Full Publish command | 3,224,550 |
| Original experiment before including the operation field | 205,379 |
| Implemented change including the operation field | 205,401 |
| Bytes omitted by the implemented request | 3,019,149 (93.63%) |

The generated declaration ran locally with the SDA Python and C# transformation evaluators.
All eight C# replays, four per form, produced candidate
`sha256:6623f437562b9a97f04bdf9e8936be933219297191cf41ca324ac6400df1fd17`.
The client verified each receipt and recovered the request. The store answers were local.
The test used the store's compact System.Text.Json serialization and computed the digest
on the actual bytes. The incremental path requested one manifest write and zero command
document writes. The state passed into language selection measured 821 bytes versus
8,552,537 bytes for the full path.

Each local measurement used a warm-up pair followed by three pairs. The table gives the
median time for the eight C# expressions from authorization through receipt. Both paths used
the same declaration within each measurement. The final check also refuses a change contract
on a non-publish operation.

| Local run | Full | Incremental |
| --- | ---: | ---: |
| Initial check | 37.1 ms | 16.0 ms |
| Final generated declaration | 18.0 ms | 9.6 ms |

The variation between runs matters. These measurements exclude hosted delivery, storage,
network, activation and evidence retention. They do not predict the staging time saving.

Run the client checks from the repository root.

```powershell
node --import ./tools/frontend-kernel/register.mjs --test tools/live-circuit/compare-catalogue-change.test.mjs live-circuit/circuit/api-catalogue/publication.test.mjs live-circuit/circuit/console-sources.test.mjs
```

In sfx-api run `python -m pytest tools/tests/test_catalog_change.py tools/tests/test_active_catalog.py`
to check the generated publisher and active read.

## Reducing verification time

Measure publication separately before reducing activation work. An unchanged document digest
alone says nothing about changed suppliers, authority, mappings, fixture state or callers.
For example, two commands can share data through fixtures without calling each other.
[Current activation evidence](../../live-circuit/circuit/api-catalogue/js/publication.js#L92)
requires observations from the candidate run itself.

Any later reuse would require an explicit evidence contract. Recheck changed commands, their
transitive callers, shared state and affected routes. Require complete dependency identities,
provider and language selections, policy revisions and matching successful evidence. Keep the
original run and revision visible for reused results. Unknown dependencies, stateful cases,
changed authority or incomplete evidence require fresh verification. Never count a refusal as
success or relabel an earlier observation as a fresh one.

Compare an addition, a document revision and a fixture-only edit with the existing path on the
same verified basis. Record request and intermediate bytes, operator wait, Publish, Activate,
and final readback separately. Check stale edits, competing activations, rejected fixtures,
receipt recovery, rollback and unchanged routes. Repeat across comparable releases before
claiming a time saving.
