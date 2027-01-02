# Publish one capability and activate a complete catalogue

Implementation and verification, December 14–15, 2026. The
[product contract](../sla/product-contract.md#api-catalogue-change-granularity) permits the
incremental publisher declaration and its integrity pins. The initial checks used retained
staging data. The [staging rollout](#staging-publisher-and-pair-command) records live changes.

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
with your existing CLI session from `sfx login`. It uses published GETs and admits no run.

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

### Bounded selection and fixture verification, December 15, 2026

Generation 75 spent **201.230 seconds** in the selection and fixture folds. The API host
waits for one nested delivery to return before reading the next. The local publisher
therefore groups work inside a single delivery to an ordinary catalogue command,
`verify-host-catalog-pair`. Its graph admits at most two branches. Both settle before
the publisher can continue. The operator, candidate, ancestry and conditional pointer
checks stay with the publisher. The helper has no write binding or HTTP route.

The publisher requires the exact helper digest in the candidate. Older generations
and a changed helper use the original individual calls. Each selection uses the same
provider binding as `select-api-run-language`, generated from that declaration. No
fixture starts until all selections have succeeded. The local fixture for the helper
itself runs through the ordinary wrapper and counts once.

Only adjacent small fixtures for reviewed C# declarations consisting of one local
transformation can overlap. The publisher checks the command and document digest,
requires empty crossings and limits each case to 2,048 canonical JSON characters.
Larger or unknown cases, other languages and shared effects keep their sequence.
In particular, `keep-sej-conversion` still runs before `read-sej-conversion`. A
digest-only result at a join fails verification. Slot order determines fixture
ordinals even if the right branch returns first.

The first local replay added the helper and its self-check to a copy of generation 75.
The C# expressions planned 38 deliveries for 76 selections and 79 deliveries for
82 fixtures. Replaying the retained outcomes with the extra local check produced
byte-identical receipts and identical pointer arguments against the serial declaration
on that same input. This checks ordering and completeness. It does not time real fixture
execution or create a new published generation.

#### Local C# delivery measurements

The initial design nested the pair inside the ordinary fixture wrapper. In seven
comparisons this added 53 ms per selection pair and 70 ms per fixture pair at the
median. Direct candidate delivery removed the extra invocation. The selection branches
also bind the existing selector port directly.

The full selection comparison compiled the 75 verified generation 75 declarations
and the local helper. All **76 selections** returned identical languages and crossing
plans. The serial deliveries took **83.757 seconds** in total. The 38 paired
deliveries took **52.761 seconds**, saving **30.996 seconds (37.0%)**. Each path
processed each command once after warm-up. The earlier incomplete comparisons
covered 62 and then 72 selections because the test data lacked provider registrations
and the nested Python crossing. Those comparisons are excluded.

| Two checks, seven alternating comparisons | Serial median | Paired median | Saving |
| --- | ---: | ---: | ---: |
| Language selection, first run | 2,773.71 ms | 1,777.44 ms | 996.27 ms (35.9%) |
| Independent fixtures, first run | 1,793.57 ms | 1,495.80 ms | 297.77 ms (16.6%) |
| Language selection, repeat | 2,195.31 ms | 1,407.26 ms | 788.05 ms (35.9%) |
| Independent fixtures, repeat | 1,369.08 ms | 1,179.62 ms | 189.46 ms (13.8%) |

These measurements used the first successful fixtures of `stop-agent-turn` and
`withdraw-agent-message` in one resident C# test process. A separate untimed test
held the first read until both commands arrived. Both phases passed that check.
The timed calls had no artificial wait. They include delivery overhead, compilation
and execution, with local provider data. They measure the combined change, including
fewer deliveries. Machine load varied. One fixture pair in the first run was slower.
The full selection comparison and these samples ran concurrently for part of the test.

The repeat also measured each of the three eligible pairs once. The local inputs and
expectations matched generation 75 at ordinals 42â€“43 (`resume-agent-turn`), 47â€“48
(`stop-agent-turn`) and 49â€“50 (`withdraw-agent-message`). The six cases took
**4.255 seconds serially and 3.287 seconds paired**, saving 0.968 seconds. The
observations preserved three successful results and three expected refusals in order.
The latter check the negative paths and do not establish successful execution.
The other 75 original fixtures and the helper's own check are outside that timing.

The selection and initial six-fixture measurements are local comparisons on the same
work for each path. They cannot be subtracted from the 201.230 seconds measured
on staging. A new staging run would also include the extra command and its fixture,
different transport, load, retention and the remaining serial work. There was no
deployment, publication or activation. For the original 75-command input without the
helper, a separate replay confirmed byte-identical serial requests, pointer arguments
and receipt. The four local expressions took 373 ms before and 376 ms after at
the median, within the variation of the earlier runs.

In the API checkout, build the existing local test project with the installed C#
assemblies supplied as `KernelRoot`. Run the following against that test assembly.
The test uses the normal partition of the declarations in isolated data. It never
writes to the active catalogue.

```powershell
python tools/tests/catalog-delivery.py --sda $SdaRoot --tests $TestsDll --pairs 7
```

For the selection comparison, replace `--pairs 7` with `--selection-catalog`.
Supply a JSON array on standard input in verified manifest order. Each object carries
the catalogue's compact `storedText(document)` as `text`, its `digest` and, when
observed, `fixtureLanguage` from the matching run's outer or nested fixture crossing.
Include the nested Python crossing for `describe-numbers-numpy-in-memory`. The helper
is appended locally. The harness warms each path, alternates which goes first every
two commands, compares complete language and crossing results and fails on any
unmatched pair. It supplies registration rows for compilation from declared provider
profiles and observed languages. It never executes the supplied commands.

#### Explicit fixture dependencies

The command `read-host-fixture-dependencies` returns a document digest and a list in
fixture order for each reviewed command. Unlisted commands default to serial delivery.
The declaration records 17 cases across ten commands. Fifteen cases use only local
transformations. The other two share the conversion object. The read requires the write
at its exact revision and first ordinal. A missing, revised or late writer prevents a move.
The two claim checks take empty inputs and each performs one transformation. Neither
loads the result of the other. Their expected refusals check isolation only.

The publisher compiles the reviewed records and checks the dependency declaration's
digest in the candidate before using them. It still needs the reviewed pair command.
The signed-in catalogue can add the dependency read as one step with one successful
fixture and no HTTP route. It cannot install a branched graph through that form or
replace the publisher that the image keeps.

The local replay used all 81 recorded observations and the two declarations' checks.
The C# expressions scheduled 77 language selections in 39 deliveries and 83 fixtures
in 77 deliveries. The pointer arguments and ordered receipt matched the serial replay.
Of the original 81, twelve ran in pairs in the separate local delivery comparison.
The remaining 69 kept individual positions. The six pairs were 34–35, 36–37,
42–43, 47–48, 49–50 and 66–67. The other three local transformations were isolated or
at the start of an odd-length group.

| Local seconds for the same 12 calls | Trial 1 | Trial 2 | Trial 3 | Trial 4 | Trial 5 | Median |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Individual deliveries | 6.358 | 6.975 | 5.874 | 6.117 | 5.788 | 6.117 |
| Three pairs and six individual calls | 5.489 | 6.254 | 5.319 | 5.440 | 5.374 | 5.440 |
| Six pairs | 5.275 | 5.958 | 4.840 | 5.120 | 5.361 | 5.275 |

The six-pair median was 0.165 seconds lower than the three-pair median (3.0%)
and 0.842 seconds lower than the serial median (13.8%). Within each trial the
additional pairs saved between 0.013 and 0.479 seconds. The earlier three-trial
comparison during browser work gave 8.541, 7.578 and 7.349 seconds respectively.
These samples exclude language selection and every other phase of activation.

The second isolated replay used generation 76 and both declarations. It preserved
the receipt and pointer request for 84 fixtures in 78 deliveries. For a fresh local
selection comparison, append the dependency declaration to the verified generation
76 input for `--selection-catalog`. The harness adds the pair command last. The 77
language and crossing answers matched in 77 individual calls and 39 grouped deliveries.
Selection took 76.630 seconds individually and 49.744 seconds grouped, a difference
of 26.886 seconds (35.1%) in one comparison. This candidate contains one additional
command compared with the actual generation 77 publication.

In generation 75 the same twelve outer fixture calls accounted for 5.748 of the
129.204 seconds in the fixture fold. The six newly eligible calls accounted for
3.062 seconds. The four adjacent calls at ordinals 58 through 61 alone took
33.763 seconds. They invoke other commands or cross languages and remain serial.
Changes in staging load can easily exceed the size of the local improvement.

#### Staging publication on 15 December

The [first dependency publication](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=1176e0cb-4529-371b-3e53-f0173ccc8944)
took 336.239 seconds from admission to retained completion. The catalogue used the
full publication contract. Of its 77 document results, 75 were existing and two were
new, the dependency read `bc32c581` and manifest `76@dec0898a`. It left the pointer
unchanged. The [concurrent activation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f8aae927-7e39-10e3-5db5-7b175ddf860b)
had already selected `76@207c6a38` on completion. The dependency candidate followed
75, so it could no longer be activated. The new active read verified all ten reviewed
document digests and fixture counts. Generation 76 contains 75 commands and 82 cases.
Its 75 individual selections took 74.395 seconds and 82 individual fixture deliveries
took 135.088 seconds. The total was 209.483 seconds for the two folds and 465.176
seconds from admission to retained completion.

The [generation 77 publication](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=166e4e11-320c-17c4-9427-a15a4674c641)
was a new, reviewed request against that active parent. It reused all 76 documents,
stored only manifest `77@05777665` and left pointer version `1797356226330540` unchanged.
The browser submitted it at 17:44:27.710 UTC. Admission followed 65.152 seconds later
and publication took 247.371 seconds from admission to retained completion.

The page issued a separate activation request at 17:49:58.194 UTC. The API admitted it
at 17:51:14.985 UTC. This 76.791-second interval includes the live checks before
admission and is outside the measured run. Browser timestamps use the operator's clock.

The [activation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=a98c20f7-5c4f-a394-25bf-39e2c7b12986)
completed at 17:58:53.961 UTC. The catalogue and independent active read both
confirmed [77@05777665](https://sidefx-web-staging.azurewebsites.net/circuit/api-catalogue?sel=gen%3A77%4005777665)
at pointer version `1797357380054351`. Removing the one added command and restoring
the predecessor fields reproduced the complete generation 76 manifest digest.
All 83 observations matched the declared fixture and revision in ordinal order.
The new read returned the expected conversion dependency in 478 ms. Negative checks
include 21 expected refusals and one held result. They do not demonstrate successful
operation of those paths.

| Staging interval in seconds | Generation 75 | Generation 76 | Generation 77 |
| --- | ---: | ---: | ---: |
| Language selection | 72.026 | 74.395 | 61.927 |
| Fixtures | 129.204 | 135.088 | 122.225 |
| Both phases | 201.230 | 209.483 | 184.152 |
| Admission to retained activation | 423.962 | 465.176 | 458.977 |

Generation 77 took 535.767 seconds from selecting Activate to retained completion,
excluding the final readback. The two phases were 17.078 seconds faster than 75
and 25.331 seconds faster than 76. Full activation took 35.015 seconds longer than
75 and 6.199 seconds less than 76. Staging used 76 individual language selections
and 83 individual fixture deliveries. There were no pairs. The dependency read was
active, while the revised publisher and pair declaration remained local. This run
cannot establish a staging saving from parallelism.

To repeat the comparison from the platform checkout, supply the API and SDA checkout
paths and the built local test assembly. The command reads staging once, checks the
active manifest and reviewed pins, and sends only those small transformation cases to
the isolated C# process. It alternates path order, excludes warmup, and compares every
observed outcome with its expectation, including negative answers.

```powershell
node --import ./tools/frontend-kernel/register.mjs tools/live-circuit/compare-fixture-dependencies.mjs --api $ApiRoot --sda $SdaRoot --tests $TestsDll --pairs 5
```

## Staging publisher and pair command

The December 15 staging exception delivered the publisher and its pins once.
The running image `98890951` passed hosted acceptance with the same four kernel
digests. The publisher now looks for the exact helper digest in the candidate.
That makes the catalogue generation the switch for parallel verification.

The [serial activation of generation 78](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f3148518-fdde-1bc4-6ab6-cf3001428d7c)
used 76 language selections and 85 fixtures. **Read again** in the signed-in desktop
catalogue [confirmed incremental support](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f7c50fdd-62c8-e699-5cc4-c7a3f7b7825c)
on `78@e1ddd104` in 25.205 s from admission, with no writes. The desktop ran
from the platform checkout. No browser or installer release was needed for this run.

In **New command**, the reviewed document preserved all ten scenarios, including
the selection, broadcast and joins. The [publication](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=5acd06a0-afee-19b7-6ea6-5384f68bc034)
added only `verify-host-catalog-pair`, one success fixture and no route. The
compact request measured 40,475 bytes against 5,197,743 for the complete form
on the same basis, excluding admission envelopes. The only writes were the
document `6b56349c` and the manifest `540ef185`. The pointer stayed at
`1797358925191830`. Publish took 67.658 s from admission and 83.299 s from
the click to retained completion. The latter includes a desktop logging error
during admission. No request was resubmitted.

The closest comparable addition, the full publication of the dependency
command in 77, took 247.372 s from admission. The difference is 179.714 s
(72.6%). The [publication of 78](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=621d05c8-0a85-62a7-9bc1-e065f54a8439)
took 355.796 s and revised the parser. Neither earlier publication submitted
this exact change.

### Measured activation of generation 79

The operator selected **Activate it** at 18:40:08.575 UTC. The API admitted
[the activation](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=e8718364-bb5a-ad97-a88e-969ba726f46c)
at 18:41:11.753 and recorded completion at 18:46:53.779. That is 63.178 s
before admission and 405.204 s from the click to retained completion. The
desktop could not confirm the result on the first readback. These intervals
exclude the later recovery and confirmation.

| Staging measurement, seconds | 78, serial | 79, paired | Saved |
| --- | ---: | ---: | ---: |
| Select languages | 60.889 | 34.017 | 26.872 |
| Run fixtures | 110.331 | 78.657 | 31.674 |
| Both phases | 171.220 | 112.674 | 58.546 |
| Build the receipt | 80.241 | 18.463 | 61.778 |
| Run start to exit | 427.941 | 270.970 | 156.971 |
| Run exit to retained completion | 45.642 | 70.929 | −25.287 |
| Admission to retained completion | 473.68 | 342.03 | 131.66 |

Intervals overlap. Compute each difference before rounding. The two phases took
34.2% less time than 78 and 88.556 s less than the original 201.230 s in 75.
The full admitted run took 27.8% less time than 78. These are single observations
across different generations, loads and API instances. This rollout also trimmed
intermediate data. It cannot isolate a causal saving for parallelism alone.

The [active catalogue](https://sidefx-web-staging.azurewebsites.net/circuit/api-catalogue?sel=gen%3A79%40540ef185)
matched the candidate. One conditional write moved the pointer from
`1797358925191830` to `1797360302152675`. Removing the helper and restoring the
parent generation and predecessor reproduced the full digest of 78. The active
documents, parser revision 35, original fixture order and operations were preserved.
All 86 observations matched their expected answers at the correct ordinal and
revision. These include 21 expected refusals and one held result. The helper's
own positive fixture returned both expected C# selections.

The trace shows 77 selections in 39 deliveries (38 pairs and one single) and
86 fixtures in 80 deliveries. The six fixture pairs were 34–35, 36–37, 42–43,
47–48, 49–50 and 66–67. Their observed delivery intervals totalled 3.413 s
against 4.368 s for those same twelve cases in 78. Just 0.955 s of the fixture
phase difference appeared in those intervals. The other 74 cases still required
individual deliveries. The slowest was `describe-numbers-numpy` at 11.164 s.
The trace measures the outer calls. It does not measure how long the two
branches overlapped inside a delivery.

At 18:37:05 and 18:47:48 UTC staging evicted the API Pod under node memory
pressure during readbacks, after publication and activation respectively.
The older deployment had also been evicted at 18:24:50 after generation 78.
The last event reported 9,513,604 KiB of API memory against an 8 GiB request.
Several reads overlapped. No individual read was established as the cause.
The retained receipt and the complete active read were verified after recovery.
Reloading the same generation showed **Active**, 77 commands, and both runs.
Keep those checks separate from the duration of the run. The next measurements
should isolate memory during confirmation, retention after exit and the
pre-admission reads before expanding fixture concurrency.

Reproduce the timings without admitting a run. Read the traces one at a time.

~~~powershell
node tools/live-circuit/activation-timing.mjs f3148518-fdde-1bc4-6ab6-cf3001428d7c e8718364-bb5a-ad97-a88e-969ba726f46c
~~~

## A whole-catalogue publication past the kernel limit, December 17, 2026

Six commands staged together were sent in the full form, 6,187,278 characters on generation 83. Both
attempts (`799cb6b9`, `9fda3e5c`) ended `KERNEL_DELIVERY_FAILED` about 200 s after admission, at the host
kernels' 195 s delivery limit. Neither left events, output or a receipt. The page can prove only one such
gap harmless, so two adjacent gaps block Activate for every candidate. The owner asked for a new design
that publishes any number of capabilities without the whole catalogue:
[the design request](../request-catalogue-publishing-design-2026-12-17.md).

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
