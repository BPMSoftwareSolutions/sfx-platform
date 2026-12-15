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

## Where activation waits, December 15, 2026

Two completed staging activations selected 75 commands each. The retained
[generation 74 run](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f521c26d-94b7-d025-0bf8-4d3ee947e8c6)
had 80 fixture records. The [generation 75 run](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=9649cd42-4928-1392-5dc1-6fbc75d9685a)
had 81. For 75 the admitted authority was
`74@sha256:967fdc05f18174eefab3f7b7b84ec7767f7c531b2da6c0a6ee7d5997e5fe40d2`.
The verified active read and all 81 observations matched
`75@sha256:d61f0846816cac4783ea0692d3a993a6f1da2d142c553c747ac22b028540e663`.

| Retained interval or publisher cell | 74 (s) | 75 (s) | Cursor in 75 |
| --- | ---: | ---: | ---: |
| Admission to retained completion | 252.267 | 423.962 | |
| Run start to exit | 225.075 | 386.709 | |
| Examine candidate | 10.917 | 15.527 | 447 |
| Prepare selection | 8.831 | 15.617 | 665 |
| Select languages | 32.563 | 72.026 | 2469 |
| Plan fixtures | 9.406 | 30.064 | 2681 |
| Run fixtures | 87.033 | 129.204 | 5712 |
| Judge fixtures | 18.651 | 27.820 | 5822 |
| Write pointer | 2.271 | 3.340 | 5824 |
| Construct receipt | 36.345 | 60.251 | 6004 |
| Run exit to retained completion | 27.109 | 37.164 | |

The table shows selected cells within the run. Nested operations are already included.
The pointer write ended 111.6 seconds before retained completion in 75. All four
`parse-frontend-syntax` fixture calls together took 7.244 seconds, so the additional
parser case alone cannot explain the 171.695 second increase. The slowest individual
fixture call was `describe-numbers-numpy` at 14.057 seconds. These observations
do not isolate changes in service load or establish a causal effect.

The later [generation 76](https://sidefx-web-staging.azurewebsites.net/circuit/api-catalogue?sel=gen%3A76%40207c6a38)
publication took 219.221 seconds. At inspection the page still showed 75 active and
76 as a candidate. It disabled Activate because publisher run
`cb106d23-38de-0f4f-05af-0232cdd0d279` lacked a retained completion. Its event read
had no events and its output was unavailable. That does not establish which operation
it was running or whether it was still executing. Keep this wait separate from measured
activation time.

Repeat the [retained timing check](../../tools/live-circuit/activation-timing.mjs)
with a signed-in staging CLI session. It uses published GETs and admits no run.

```powershell
node tools/live-circuit/activation-timing.mjs f521c26d-94b7-d025-0bf8-4d3ee947e8c6 9649cd42-4928-1392-5dc1-6fbc75d9685a
```

For the activation of the **currently active** generation, include `--readback` to time
sequential and parallel GETs. The comparison stops if the active digest or observations
no longer match the run.

```powershell
node --import ./tools/frontend-kernel/register.mjs tools/live-circuit/activation-timing.mjs --readback 9649cd42-4928-1392-5dc1-6fbc75d9685a
```

### Local verification of activation and rollback

Before the change the publisher carried each large fixture input twice into selection,
four times into fixture execution and four times into the pointer write. The revised
declaration keeps one copy through selection, one in the invocation and none after
judging. Expected answers stay until comparison. The receipt keeps the observed
answers. A rejected document leaves no candidate entries to plan.

In sfx-api, `tools/tests/measure-catalog-move.ps1` compared the four changed-path
expressions against `c1c9d3f` with the C# SDA evaluator. The replay used the verified 75
manifest, document identities and retained outcomes. It supplied local port responses,
including the observed target languages for the 63 commands with fixtures, C# for
the other 12, empty crossing lists and a simulated conditional write. Both versions
produced byte-identical selection and fixture requests, pointer arguments and receipts.
The Python evaluator also matched the earlier requests, guards and receipts for ten
cases each of activation and rollback, covering success, missing expectations, operator
and lineage failures, missing documents or languages, wrong, absent or failed fixture
answers and a competing pointer write.

| Compact System.Text.Json bytes | Before | After |
| --- | ---: | ---: |
| State entering language selection | 3,940,392 | 1,965,816 |
| State entering fixture execution | 6,165,037 | 1,953,459 |
| Judged state with pointer result | 7,824,491 | 1,659,825 |
| Sum of those three states | 17,929,920 | 5,579,100 |
| Final receipt | 1,659,959 | 1,659,959 |

Those three serialized states shrank 68.9%. For the final declaration each local timing
used one warm-up pair and five measured pairs, alternating order. The C# median for
the four expressions varied with machine load. During the broader test run one
comparison regressed from 685 to 1,062 ms. Two subsequent comparisons measured
230 to 222 ms and 236 to 233 ms. After the suite finished the two repeats measured
291 to 259 ms and 253 to 229 ms. A standalone expression replay excludes hosted
verification, provider calls, event retention and transport. No end-to-end saving
has been established.

After a completed move the client now starts the active read alongside the output
read. It still requires the matching receipt, pointer write and digest-verified
active generation before reporting confirmation.

| Staging GET comparison | Sequential (s) | Concurrent (s) | Difference (s) |
| --- | ---: | ---: | ---: |
| First pair | 47.430 | 30.011 | 17.419 |
| Second pair | 31.920 | 23.433 | 8.487 |

All four reads of the active generation matched the receipt and all 81 observations.
The differences include network variation. These were reads of an already completed
run, separate from the 423.962 seconds above. Publish, preflight and pending-run
protection are unchanged.

## Further reductions in verification time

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
