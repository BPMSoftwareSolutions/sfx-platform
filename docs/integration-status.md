# Integration status and remaining work

**16 December 2026 · SFX platform `eb11c81b` · Staging catalogue generation 83**

**All three plans remain open.** The three saved scene coverage checks pass. The five reported
Run Analysis differences are fixed, and the frontend parser is present. The outstanding work
includes reader acceptance, conversion of the remaining files, real inspection data and live
acceptance in both clients.

Use this register for the next handoff. The [SLAs](sla/README.md) govern. The three supplied
plans define the scope of this review. Earlier dated records describe the builds they tested.
A **gap** below has a reproducible difference or missing result. **Unverified** means the
required evidence is missing or belongs to another revision. Neither status authorizes a run,
publication, activation, retirement or release.

**December 16 update · F6.** [The saved `circuit-runtime.js` inspection](frontend-kernel/circuit-readability.md)
opened with 148 operations squeezed into a strip on `eb11c81b`. Release `76139f4b`
made the raw drawing legible. Decision 20 superseded that fallback. The saved pair
has no interpretation. See F6 for the current view and F4 for live evidence still needed.


## What to do next

| Work | Open items | Next check |
| --- | --- | --- |
| [Review a circuit](frontend-kernel/circuit-readability.md) | F4 saved inspection, wider F6 review | Keep the pending state for the old pair. Check new interpretations, the clock and export visits against their own retained evidence. |
| [Reader](#reader-and-catalogue) | R1 activation evidence, R2 selection completeness | Compare the 25 pins with the active command. Preserve the verified parser. |
| [Conversion](#frontend-kernel) | F1 inventory, F2 Run Analysis coverage, F3 two conversion exceptions | Qualify `keep` for `circuit/page-runtime.js`. Address F2 and F3 independently. |
| [Project](#frontend-kernel) | F5 published answers and live receipt, F7 a repository read into SEJ and run live | Follow a pinned revision through admission and an edit. For F7, record the owner's three decisions first. |
| [Shared engine](#shared-sej-engine) | S1 live sweep and repairs, S2 client behavior | Trace the current operations, then review one repair and its original finding. |
| [Catalogue](#reader-and-catalogue) | A1 authoring success, A2 live bindings | Verify the actual bindings and successful readbacks before proposing changes. |
| [Acceptance](#live-acceptance-and-handoff) | V1 eight frontend checks, V2 eleven catalogue checks, V3 review and decision | Attach existing results for the same revision and record where each remaining check stops. |

## What passed and what it proves

| Evidence | Result | Scope |
| --- | --- | --- |
| [Original and saved SEJ in Chrome](frontend-kernel/README.md#inspection-and-reader-review-on-december-16-2026) | Five differences before the page adapter fix. Zero differences and zero unavailable cases afterward. | Same original and writing, reader 39, run `1275ca8e-7faf-1756-317b-889e66596a54`. All 145 circuits and named outcomes reached. F2 remains open. |
| [Parser declaration and run](frontend-kernel/README.md#parser-check-on-december-16-2026) | `sidefx:providers/frontend-parser-v1` and its dependency were revision 17 in estate model 34. The port, control provider and digests matched. | The local reader reproduced 17 active **parser** cases. Event 44 of the retained run identifies the profile and `WRITTEN`. The event does not identify its historical revision. |
| [Migration checks](../tools/frontend-kernel/migrate.mjs) | 24 retirements, 81 sources, 102 fixtures. All 48 documents checked by the SEJ validator passed. | The migration check allows pending originals. Navigation and playback clock account for the two pilots and their 14 sources. |
| [Frontend deployment](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/49890553896) | The workflow succeeded. The staging gateway returned `x-sfx-frontend-revision: eb11c81bef3391ec958e90607a25a7b058fb4f53`. | The response was a sign-in redirect. This confirms the served web build only. |

### Saved scene coverage

On December 16, `coverage.mjs --verify` exited 0 with zero findings for each of these maps.
The local ledgers identify **`d8175a41d6a5`** as their collection revision. Individual captures
and replays can be older. Verification rechecked the stored evidence and file digests.
It did not run fresh captures of `eb11c81b`.

| [Map and verification guide](coverage/README.md) | Scenes | Beats | Screens | Captures | Panels | Contracts | Stylesheets |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Shared SEJ engine](coverage/sej-engine.json) | 17 | 431/431 | 108/108 | 482/482 | 8/8 | 10/10 | 1/1 |
| [API catalogue maintenance](coverage/api-catalogue-maintenance.json) | 47 | 855/855 | 180/180 | 758/758 | 22/22 | 23/23 | 3/3 |
| [Frontend kernel](coverage/frontend-kernel.json) | 18 | 235/235 | 80/80 | 356/356 | 14/14 | 19/19 | 1/1 |

The table describes the earlier coverage maps. The [current frontend map](coverage/frontend-kernel.json)
now names **236 beats and 20 contracts**. The change adds coherence and revises
inspect-overview, inspect-proposals and inspect-structure. The older 235/235 and 19/19
do not qualify this revision. Recollect affected captures before claiming full coverage.
The frontend integration plan used for decision 20, normalized to LF, has SHA-256
`4bba6ebb9e04010569fc7fbf5bbe3c4a485f57b69f8da02449a378cf6064b3dc`.

**Boundary writing, adopted from sfx-website `d5f1aa61`.** The frontend plan, normalized
to LF, has SHA-256 `daeb75a9959edd25e64a2372826fc501283770f6d60b78181764e498399608b6`.
Its [map](coverage/frontend-kernel.json) names **240 beats, 203 hooks, 80 screens and
356 captures**. The API catalogue map changed only in the design `frontend.css` digest.
The kept evidence now holds the design's pair `modules`, the same original written at boundary
revision 2. That writing has 145 circuits and no holes. The request builder is a circuit
of its own, and `export-answered` and `reads-of` each call it once. The page draws that board
and the structure as written and as modules, with two builders, then one.
This drawing is commit `6ed88609`. Its frontend deploy succeeded, and the staging gateway
returned `x-sfx-frontend-revision: 6ed88609a87c2a06e6cc41d28b2ce735bf51c0e6`. The replay
recorded every beat. `coverage.mjs` then reported
**240/240 beats, 80/80 screens and 0 findings** for the frontend map, and
**855/855 beats, 180/180 screens and 0 findings** for the API catalogue map. The two
contract and stylesheet checks passed: 20/20 contracts and 2,714/2,714 `frontend.css`
declarations. The desktop captures of the 10 screens of inspect-overview, inspect-export-flow,
inspect-proposals and inspect-structure were taken again on this drawing: 20 captures, all clean.
Their 28 web captures are older. The gate counts them because the map names the same captures.
Both boards match the design's layout exactly (rows, ties and board size). Each opens at the
platform's readable scale on one row, with **Fit entire circuit** beside it, rather than
fitting every row as the design does.
On staging, the saved `app.js` conversion has no interpretation or boundary pair. It shows
**Interpretation pending**, and the written board isn't reachable there until the catalogue
writes a boundary.

The six Maintenance scenes listed as stopped in the December 12 record now pass in replay.
The older frontend count of 98 captures described a smaller map. Captures establish
what automation drew and checked. Record separately which results a reviewer inspected.

### Tests run against eb11c81b

| Local suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| [Shared engine](../live-circuit/circuit/sej/) | 54 | 0 | 0 |
| [API catalogue](../live-circuit/circuit/api-catalogue/) | 165 | 0 | 0 |
| [Agent frontend](../live-circuit/circuit/agent/frontend/) | 122 | 0 | 1 |
| [Coverage tools](../tools/coverage/) | 14 | 0 | 0 |

The [active reader test](../live-circuit/circuit/agent/frontend/reading.test.mjs#L295)
skipped because `SFX_FRONTEND_READING` had no retained active proof. Supply the verified
result from R1 and rerun it. The separate failing repair test in F3 is outside these four suites.

### December 16 follow-up on F6

The agent and frontend suites plus frontend packaging ran 302 checks on the interim F6 release.
300 passed. The active-reader check above skipped. The
[Consumers replay check](../live-circuit/circuit/agent/scenes.test.mjs#L70) failed because
the Coding agent catalogue includes `convert-files` and its saved scene set does not.
This gap is separate from the frontend inspection scenes. Reconcile the missing
Coding agent replay against the catalogue before claiming full scene coverage there.

## Reader and catalogue

### R1 · Gap · The active reader cannot supply the planned 25 observations

The [Frontend kernel consumer](../live-circuit/circuit/api-catalogue/data/consumers/frontend-kernel.json)
pins 25 distinct inputs for **`read-code-into-circuit`**. Generation 83 contains one fixture
for that command. Its canonical input digest matches **0 of 25** pins. This counts matching
inputs in the manifest. It says nothing about how many requests have succeeded in ordinary use.
The 17 fixtures of `parse-frontend-syntax` belong to a different command.

**Close when** the selected mapping and authority, the activation receipt and a fresh active
read agree on one catalogue revision. Match all 20 readings and five explicit writings,
including credits, to distinct successful input and answer pairs with
[`foundationEvidence`](../live-circuit/circuit/api-catalogue/js/consumer.js). Keep any
mismatch or refusal visible. If the pins themselves need revision, document the change and
retain the old result. Publish and activate separately through the catalogue when authorized.

### R2 · Unverified · Completeness of the provider selection

The current declaration and actual use of the profile are established. The
[full selection review](frontend-kernel/read-by-rule.md#how-the-review-decides) still needs
the independent, unfiltered pages, access scope, snapshot and selection receipt. Compare
the unique sorted keys, count and digest, the known provider and all references. Leave
generation 57's historical absence claim unverified unless its own comparable records turn up.
That historical question does not require recreating the provider or delaying unrelated files.

### A1 · Gap · A successful authoring example is missing from the active fixtures

Both `author-capability` fixtures in generation 83 expect `INCOMPLETE`. Preserve any useful
negative checks separately. **Close when** an authorized authoring case reaches a declared
success, the stored spec, field constraints, port identities and fixtures survive readback,
and the estate shows the intended revision. Recheck the specific repair finding after reload.
See the [earlier Maintenance findings](maintenance/README.md) and catalogue checks 5, 6 and 10.

### A2 · Unverified · Catalogue operations on staging

Local catalogue, Lifecycle and reader scenes use retained examples. Before each live walk,
check the exact published command, read and scope. Generation 83's capability list did not
contain the exact IDs `store-declaration`, `compose-declaration`, `read-gcp-platform`,
`read-gcp-sku-prices`, `estimate-gcp-cost`, `capability-lifecycle`, `store-credential`,
`rotate-credential`, `grant-credential`, `revoke-credential` or `read-credential-uses`.
An ID check alone cannot rule out an estate declaration, another route or a renamed operation.
Resolve the actual bindings and retained outcomes before proposing additions.
**Close each case** with the corresponding observation in V2.

## Frontend kernel

### F1 · Gap · 270 of 294 inventory entries remain

The [use cases](../live-circuit/circuit/kernel/data/uses.json) define order.
The columns below are the stages returned by `migrate.mjs status --json`.
A saved conversion in the product can exist while its repository entry still says `read`.
The listing was refreshed on 2026-12-28: 181 entries became 296, every size and time taken again from
the working tree, 115 files added, nothing dropped, and the 24 already retired keeping their entries
because inventory identity survives retirement. On 2026-12-29 the project editor used before
December 22 was removed, and its two listed files, `agent/drawings.js` and `agent/playback.js`,
left the inventory with it: 296 entries became 294. The counts describe the tracked inventory.

| Use case | Retired | Host | Read | Write | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1–2 Navigation and playback clock | 2 | 0 | 0 | 0 | 2 |
| 3 Page startup | 7 | 4 | 6 | 0 | 17 |
| 4 API reads | 0 | 0 | 8 | 3 | 11 |
| 5 Layout measurement | 2 | 0 | 10 | 0 | 12 |
| 6 Pointers, drags and camera | 0 | 0 | 5 | 0 | 5 |
| 7 Live streams | 1 | 2 | 11 | 0 | 14 |
| 8 Downloads, print and files | 0 | 0 | 7 | 0 | 7 |
| 9 Shared engine | 0 | 0 | 15 | 0 | 15 |
| 10 Remaining inventory | 12 | 0 | 198 | 1 | 211 |
| **Total** | **24** | **6** | **260** | **4** | **294** |

- The four startup files at `host` need `keep`. The two stream files need `stream`.
  The inventory also flags `measure`, `download`, `print`, `clipboard` and `file` on later files.
  Check the required operations against their contracts before changing a shared binding.
- The four entries at `write` are `circuit/workspace-reads.js`, `circuit/run-context.js`,
  `circuit/run-surfaces.js` and `circuit/dom.js`. Keep the DOM helper until its last importer leaves.
- **Close a file** using the [migration workflow](implementation-skills/frontend-kernel/README.md).
  Qualify shared changes separately. Require the current source and rule digests, no holes,
  original versus actual SEJ on identical inputs, complete coverage, successful fixtures,
  and the approved pattern. Only the adjacent SEJ document and the unchanged retired original
  belong in a migration. Account separately for any entry shown to be data.

### F2 · Gap · Run Analysis coverage

The repaired cases are `time/malformed-start`, `time/malformed-end`, `time/malformed-both`,
`time/skipped-hour` and `select/nonnumeric-size`. The original remains active.
The comparison still reports **INCOMPLETE** with 4,136/4,214 steps and 1,490/1,606 guards
exercised both ways. **Close when** the comparison's *Evidence and uncovered operations*
shows coverage for the 78 remaining steps and both directions for the 116 remaining guards,
with no differences or unavailable observations. Then apply the separate F1 fixture and
retirement checks. A future comparison must identify its own source, writing and adapter.

### F2a · Closed 2026-12-28 · The console refused every conversion (CONVERSION_PROFILE)

Pressing Convert to SEJ on any console file refused with `CONVERSION_PROFILE` and wrote nothing,
while the capability run itself succeeded: `read-code-into-circuit` answered `WRITTEN` at reader
revision 40 (run `18021b11-b99c-52b1-8487-0b98cd8eb402`). Commit `30f008e6` raised the served
profile to 41 and left the client's only compatibility affordance behind — `convert-module.js`
stepped its profile back only for a reader answering exactly 39, so `checkDecision` failed
`revision !== profile.revision`. Profiles 40 and 41 differ in the revision number alone, so the
step-back forfeits no obligation; `page-project.js` already read this way, which is why kept
conversions still opened while new ones refused.

**Closed by** `673ab30a`: the page follows whatever revision the reader answered.
**Evidence:** `agent/data.js` converted whole on staging at release `673ab30` — "2 of 2 functions,
nothing left as code", runs `00959f6d-25e5-9242-abc9-852141cb43cf`,
`8d665fa7-7ca5-c77d-e20d-3ae1f36cddc0`, `a4c44927-1980-4489-cb16-1b7c5cccbd5c`. Held by
`live-circuit/circuit/agent/frontend/convert-console-files.test.mjs`, which refuses any
hard-coded reader revision in the gate. Activating reader revision 41 in the estate remains
separate and open.

### F3 · Gap · Two known conversion failures outside the five repaired cases

- **`agent/page.js`.** Reader 39 left 136 holes in the [repair transition test](../tools/frontend-kernel/writing/repair-transitions.test.mjs).
  Replaying the original and its 115 linked inputs from `d8175a41` reproduced the same count.
  The first reported hole was the `mountShell` import at line 26. That locates a symptom.
  **Close when** the rule reader converts the current inputs without holes or unresolved links
  and the test proves the transition survives reload. The separate `run-analysis/app.js`
  subtest passed.
- **Coverage tooling, outside the 181.** Revision 115 of `tools/coverage/style-translations.mjs`
  lost the 12 regular expressions. The original JavaScript is in service. **Close when** the
  rule preserves the nested patterns and flags, `#lc-dialog .guide` maps to
  `.stage.v-lifecycle .lc-dialog .lc-guide` and all selector comparisons pass.
  This does not invalidate the style checks run with the original.

### F4 · Gap · Saved inspection versus design replay

The [saved review](../live-circuit/circuit/agent/js/review.js) can show line credits.
The retained Run Analysis writing has line numbers only. The design's 144 circuits and
3,823 steps differ from the saved writing's 145 and 4,214. Do not borrow spans,
scenarios, labels or comparison results from the design.

1. **Exact source and step links.** Retain the matching token and syntax reading, circuit and
   step ranges, receivers and arguments. Check both directions on line 605 at `global-25`
   and on the neighboring call. Account for every executable line and token.
2. **Behavior and history.** The saved review initializes empty comparison pairs, cases,
   helpers and differences. Demonstrate actual typed, ordered comparisons, adapter events,
   per-call visits, helper navigation and pair history on a saved writing. Verify that
   an unmatched input stays unobserved until an authorized comparison runs.
3. **Meaning and structure.** Verify the writing-bound inference, responsibilities,
   use cases, scenario cuts, before/after measures and merge or split decisions. Reopen a
   reviewed name and its history by link, reject stale links and confirm that a name change
   leaves the behavior verdict intact.
   **Write it** opens an accepted merge's boundary writing only where a pair realizes it. The saved
   review has no such pair, so it draws **Write it** as not available yet and keeps the decision.
   The catalogue need `boundary-writing` (plan decision 10) is not made. The page cannot write a
   boundary until a revision of `node-syntax-mappings` and `read-code-into-circuit` serves it,
   from the Consumers view. No boundary writing exists outside the design's kept evidence.
4. **Test coverage.** [Inspection tests](../live-circuit/circuit/agent/frontend/inspection.test.mjs)
   cover selected credits, stale reviews and some decomposition checks.
   [Decomposition tests](../live-circuit/circuit/agent/frontend/decomposition.test.mjs) hold
   plan test 12's boundary checks on the kept design writing. Finish or identify
   independent checks for every mapped token, keyboard target, selection across edits,
   composition schema, cut input, visit outcome and rendered label fit. Use the assertions
   in frontend tests 11–12 to measure completion even when checks live in other files.

**Close when** those checks and V1.8 hold on the actual saved revision in both clients.

### F5 · Gap · Project evidence and admission

The [project record](frontend-kernel/README.md#the-project-ide-from-the-kept-evidence) describes
a preview and a Login project check of the project editor removed on December 29, 2026. That editor
calculated source links, reachable properties, fallback findings and page expectations in the page,
and nothing calculates them there now. Verify which parts of `project-reading`, `source-links`,
`reachable-properties`, `fallback-finding` and `page-expectation` the published declarations and
their answers actually supply.

**Close when** a real project revision, bindings, grant, findings and receipt agree by digest,
an edit invalidates the receipt, and V1.6–7 pass. Keep project archiving, mentioned in the
older record, separate from these three plans unless accepted into scope.

### F6 · Coherence enforced · Live interpretation proof remains under F4

[Reproduce the original defect and check the result](frontend-kernel/circuit-readability.md).
The first repair on [76139f4b](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/49900308364)
made the operations readable. The [pending state](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/49904702419)
and [decision 20 implementation](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/49907373160)
replace that interim view. The pinned conversion contains no interpretation.
In signed-in Chrome the exact link showed **Interpretation pending** with the source
at line 83. Selecting the second call highlighted line 335 and showed its three line
credits. The browser footer and gateway agreed on `5fc060b9`. Opening admitted no run.

The final targeted client, model-loop and packaging suite passed 222 checks. The active
reader check skipped without `SFX_FRONTEND_READING`. The two local clients exercised the
saved pair with both themes. The 115 code-view states and two comparison boards are
replay evidence. The model response test uses a controlled transport. A real conversion
with the added interpretation step, the clock and the export visit walkthrough still
need live evidence. Desktop publication is separate.

### F7 · Gap · A repository read into SEJ and run live

[The request of 2026-12-20](frontend-kernel/repository-to-sej-2026-12-20.md) asks for a small
repository, `tiny-svg-editor`, to be read into SEJ and operated live in the Project IDE without
a build step. Reader revision 39 refuses its TypeScript with `INVALID_SYNTAX`. With the types
erased by Node, the reader writes it whole with 0 holes, and 10 of 11 cases match the original
in Chromium. The eleventh, an `onclick` attribute, is the adapter's deliberate refusal.

Three items wait for the owner:

- admitting the TypeScript parser plugin as a dependency of reader revision 40, which can't be
  qualified until it is admitted;
- the preview's isolation, since the page adapter must not run a project's code in a
  same-origin frame;
- a staging CLI session.

**Close when** revision 40 is active and reads the repository's `.ts` files with no holes, a page
project runs in the Project IDE preview of both clients with its presses traced, parity and
fixtures pass, and no effect of the project's code reaches the app's origin.

## Shared SEJ engine

### S1 · Unverified · Live scenario graphs, findings and repairs

The [engine tests](../live-circuit/circuit/sej/sej.test.mjs) and replayed Maintenance
scenes cover the retained worlds. On the current estate and catalogue, account for every
scenario and operation by kind across both designations. Record unread entries, refused
repairs, classifications, routes and outcomes separately. Check the earlier gaps in spec
reading, port names and field bounds against the current declarations before treating
them as current defects. **Close when** each finding has its declared route, none is
unexplained or refused, and a permitted repair is proved, read back and checked against its
original failure. A stored draft alone cannot close this item.

### S2 · Unverified · Both clients using the shared engine

Check the console's two pages, shell, Maintenance, API catalogue, Lifecycle, coding agent,
Run Analysis and Experience in both themes. Exercise Agent, dock persistence, resizing,
keyboard operation, and provider connections lighting during an actual run. Check that
the shared engine draws the spec, circuit, fixtures, findings and repairs. Verify carrier
propagation, optional fields, declared success outcomes, classified input rejection and
redaction. Use safe references only. **Close when** each surface has current observations
and the applicable client tests and parity record agree. Keep the [platform language
boundary](sla/product-contract.md) even where an older design shows another language.

## Live acceptance and handoff

**Status of V1 and V2 at this review:** no consolidated owner record for this build was
found for these checks. Earlier walkthroughs, including the two pilots, remain useful.
Attach a comparable existing result where available. An unchecked row means evidence
is outstanding. It does not mean the person never tried it. The check numbers follow
the supplied plans. The plans themselves grant no permission to perform live actions.

### V1 · Frontend kernel · Eight owner checks

| Check | Evidence that closes it |
| --- | --- |
| 1 Reader | Navigation and clock run IDs, source digests, mapping, detections, credits and highlighted rules agree. |
| 2 Model | Trace the clock conversion to its model rounds and retained answers. Verify the executable forms against the pins. |
| 3 Pilots | Match navigation order and destinations and replay speed, frame, seek and pause through the supported console. |
| 4 Use cases | For each group in F1, compare Files with the repository, byte counts, original, document, examples and actual task. |
| 5 Documents | Inspect all seven checks, `graph-of-reads` and its spec. Check Footer's provider, fixtures and outcomes. |
| 6 Inventory project | Inspect the cross-file call, three outcomes, incorrect fallback and read-only violation. Verify real admission and invalidation after an edit. |
| 7 Click project | Trace a disclosure through the preview, full-screen empty state, edit and new revision. Account for every model edit. |
| 8 Inspection | Walk the time filter, export pages including failure, helper and cut inputs. Check line 605, saved name, link reload and narrow keyboard review. Preserve the original failure as historical evidence. |

### V2 · API catalogue · Eleven owner checks

| Check | Evidence that closes it |
| --- | --- |
| 1 Spec | A served command's selected part, spec, SEJ and findings agree. |
| 2 Consumer | Coding agent use-case requirements agree with the active generation. |
| 3 Store | Compare the authorized script's resulting objects and served need with the request. |
| 4 Command | Separate publication and activation receipts, active readback, retained spec and use cases. |
| 5 Authoring | Successful authoring answer and matching estate listing. See A1. |
| 6 Composition | Trace `compose-declaration` from need and spec through fixtures, binding and selection. |
| 7 Estimate | Compare the live platform estimate line by line with the approved price and SKU reads. |
| 8 Lease | Follow provider readiness, lease receipts and the dock's repairs and proofs. |
| 9 Vault | Owner-operated disposable reference, rotation, grant, revocation and use records. Keep only permitted references and dates. |
| 10 Repair | Prove one repair, obtain approval, read the revised declaration and retest the exact finding. |
| 11 Reader | Follow the selected provider, child input, resolution, credits and activation evidence through R1–R2. |

### V3 · Review the candidate and record the decision

- Record the agent's actual visual review separately from the owner's local use and
  release decision. Include client, theme, viewport, build, time, reviewer, interaction,
  expected result, observation, safe evidence reference and first unresolved difference.
  The signed-in staging inspection reported `DECLARED`. A later refresh required sign-in.
  The independent parser check used the authenticated CLI session. The subsequent
  signed-in browser check of the reported `circuit-runtime.js` pair reproduced F6.
- Recheck affected captures and browser and desktop paths on the candidate. Check the
  original console and coding agent tests and the [app parity record](app-parity/README.md).
  The checked-in web and desktop observations last changed at `23470a7c` on December 13.
  A shell change needs a fresh recording in both apps.
- Reconcile any differences with the [product contract](sla/product-contract.md) before
  closing a plan. Do not reinstate retired surfaces to follow an older walkthrough.
  Record product approval separately from the delivery of this document.

## How to refresh this register

Work from the platform root in PowerShell. The first three commands check the local ledgers.
If they are absent, use the [coverage guide](coverage/README.md) to record the runs and
collect them. Git ignores `*.evidence.json` and the capture directory. Keep stable counts,
revisions and safe run references here so that a fresh checkout can still explain the result.

```powershell
node --import ./tools/frontend-kernel/register.mjs tools/coverage/coverage.mjs sej-engine --verify
node --import ./tools/frontend-kernel/register.mjs tools/coverage/coverage.mjs api-catalogue-maintenance --verify
node --import ./tools/frontend-kernel/register.mjs tools/coverage/coverage.mjs frontend-kernel --verify
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/migrate.mjs check
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/migrate.mjs status --json
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/validate-sej.mjs
node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/writing/repair-transitions.test.mjs
```

For the retained run, use the [Chrome comparison](frontend-kernel/README.md#inspection-and-reader-review-on-december-16-2026)
and [parser inspection](frontend-kernel/README.md#parser-check-on-december-16-2026) commands.
For R1, compare the current manifest's `read-code-into-circuit` fixture inputs with the
consumer's `observation.inputDigest` values using the canonical hash. When the receipt and
authority are available, run [the catalogue check](../tools/frontend-kernel/catalogue.mjs)
with `verify <activation-run-id> <selected-authority-digest>`.

**At each handoff**, update the affected IDs in place. For each, keep the previous
result, current revision, check run, observed result, remaining gap and next action.
Separate a newly found problem from an old failing check and from a path never tested.
Close an item only with its named evidence. Reopen it when that evidence becomes stale
or a regression is reproduced. Report the IDs still open alongside the ones closed.

### Scope of this review

The three supplied files were working copies in `sfx-website/docs` based on
`3777b5bb`. The maps matched their platform copies after normalizing line endings.
The table identifies the plan text by SHA-256 over UTF-8 with LF line endings.

| Plan | Sections used | SHA-256 |
| --- | --- | --- |
| `sej-engine-integration.md` | Decisions 1–11, tests and Done | `e2d9b4672621355671320ce4adeab35604f0746e8c732925ca330600b04fd6af` |
| `api-catalogue-maintenance-integration.md` | Decisions, tests 1–8, live checks 1–11 and Done | `f9939db14a1ce8ef21d913ca4814f80b092bd238882efe3250f1c72757ccbf66` |
| `frontend-kernel-integration.md` | Decisions, tests 1–12, live checks 1–8 and Done | `93ca391142f53b87df12e7cf6894fe545d3ab4011c4041adf73731276c188e42` |

The read-only staging checks used catalogue digest
`sha256:bd96eb5d429dce24de83fcaa9120904f6f7de0464d7c87fb43a636207016b9b8`.
This register covers the three plans, their known exceptions and the checks described here.
Independent product backlogs and unexamined paths remain outside that evidence.
