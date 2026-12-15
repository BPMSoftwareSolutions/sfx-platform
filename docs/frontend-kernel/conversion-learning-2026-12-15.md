# What the Coding agent learns from a conversion

Investigation on 15 December 2026. The full qualification process below is a proposal.
Reader 37 implements the [page initialization case](../implementation-skills/frontend-kernel/README.md#learning-one-page-operation-before-a-file-is-complete).
Its evidence covers the measured mount operation. Later page behavior and the other
families in this investigation need their own fixtures and qualification.
The [frontend kernel guide](../implementation-skills/frontend-kernel/README.md#training-the-coding-agent-from-a-recovered-conversion)
describes the controls available today.

## What the current example proves

[The agent](../../live-circuit/circuit/agent/js/frontend.js) checks the file identity, identical source bytes,
prior failure and new reading. To save a lesson, it asks for structural fixtures on every written circuit
and requires every proposal to succeed. The saved example references the two runs, revisions, source digest,
patterns and counts. It belongs to the caller's saved conversion. A file can be **Converted** without
a lesson. Installation still requires browser parity and fixtures reaching every outcome.

[Grouping](../../live-circuit/circuit/agent/js/remaining.js) prefers unresolved dependency names and reasons.
If there are none it uses syntax node kinds. The agent credits the entire old group list when the new file
passes. It selects another file if *any* key matches an example from a higher reader revision. The retry
uses the normal reader. A lesson supplies no new rule. A failed retry supplies no durable negative example
to that ranking. Repeated failures, progress within a partial file and the rule that changed the outcome
are missing from this decision.

For example, Workbench's `lens.js` showed 24 of 24 functions converted in Console files while four
partial callers still had an incomplete dependency on that file. A successful independent reading says
little about the export, initialization order and effect contract required by a particular caller.
The list combines active groups and examples without pending files. One file can contribute many keys.
Counting groups as repairs or distinct defects is misleading.

## Reproduction and findings

The comparison used the console at `2ba54c63` and the linked readers at revisions 35 and 36.
Use [linkedReader](../../tools/frontend-kernel/writing/linked.mjs) with the same measured entry, import
closure, inventory names, empty type suggestions and normalized bytes on both runs. Apply
`convertedOf` and `writingOf`, then inspect the first refusal of the whole-module reader and the
cycle check separately. For this investigation the latter were observed by instrumenting a copy of
the generated parser in memory. This observation didn't alter any refusal or run a file's JavaScript.
The original reader produced the counts below. These are **local replay results**. A browser save,
fixture success and installation each require their own evidence.

Of the original 82 incomplete files, 18 remained incomplete under revision 35. The next reader
completed four in local replay. A measured record method in `explorer.js`, the speech recognition
constructor alias in `objective-run.js`, and scoped preferences in `shell.js` and `splitter.js`
accounted for the four. Their 242 reported gaps and 21 unresolved links disappeared together.

The other 14 files had 1,011 gaps and 144 unresolved imports in aggregate. Eleven reported an
unresolved import. The following groups count each file once by its first observed obstacle.
Additional obstacles can emerge after the first one is resolved.

| First obstacle | Files | What to prove with fixtures |
|---|---|---|
| DOM initialization | `agent/page.js`, `api-catalogue/page.js`, `run-analysis/page.js`, `workbench/page.js` | Each first stops on a static `surface.innerHTML` assignment. Bind a measured template to its intended mount and verify the resulting DOM, events and teardown. Keep arbitrary markup writes excluded. |
| Cross-module calls | `run-analysis/app.js`, `workbench/app.js` | The first path crosses `initial → step → reopenStep → initial`. The second crosses `step → stepOf → agentStep → buildTurn → runExample → step`. Distinguish a reference from an executed call. Require declared termination and evidence of the return path before admitting recurrence. |
| Initialization order | `run-analysis-views/frame.js` | The reader flags the reference to `explorerView` in `VIEWS`. Verify when each imported value becomes available. A static flag alone cannot establish a runtime cycle. |
| Class identity and state | `circuit/traversal.js`, `assets/pdfcraft.js` | Verify construction, two independent instances, method receiver, mutation and lifecycle. A class-shaped syntax match alone proves none of these. |
| Browser operations | `circuit/experience-pdf.js`, `circuit/workspace-reads.js` | The first stops on `NodeFilter` in a tree walk, the second on a `caches` availability check. Give each its own measured provider contract. Verify ordering, absent APIs and the successful path. |
| Isolated document | `circuit/generated-page.js` | The first rejected assignment is `iframe.srcdoc`. Verify the frame's isolation and content policy separately from normal page mounting. |
| DOM identity | `workbench/morph.js` | Compare control kinds and preservation of focus, selection and edits through a specific DOM operation. Keep unrestricted constructor and prototype access excluded. |
| Generator | `sej/from-sej.js` | Verify the sequence of yields, resumption, completion and early termination of `publishedSteps`. |

The [whole-module writer](writing/controller.js) catches an unwritten node and returns no controller.
The [declaration builder](../../tools/frontend-kernel/parser/declaration.mjs) then retains the plain
reading with its gaps. A [cycle check](writing/cycles.js) can prevent the whole-module attempt entirely.
The [linker](writing/links.js) resolves declarations in rounds, then gives the entry a measured page
context. It treats a named page binding and a standalone export differently. Reporting the fallback
without the earlier reason obscures which decision should change.

## Did matching examples predict a shared repair?

Repeating the comparison at client revision `50626250` gave the same classifications
for all 18 files on both readers. The API catalogue page gained one gap. The next test
held revision 36 and the four recovered inputs fixed. Each trial disabled one binding
in a fresh in-memory copy of the generated reader. To reproduce the trials, make only
the selected predicate in [page bindings](writing/page-bindings.js) return false
(`preference`, `writesRecord` or `recognitionAlias`). For the final trial skip only the
new `SwitchCase` branch in the declaration builder. Compare each result with the full
reader. The modified copies stay local and never enter the catalogue.

| Entry | Full reader | Scoped preferences disabled | Record method disabled | Constructor alias disabled | Switch case handling disabled |
|---|---|---|---|---|---|
| `sej/splitter.js` | Converted | Failed | Converted | Converted | Converted |
| `circuit/shell.js` | Converted | Failed | Converted | Converted | Converted |
| `circuit/explorer.js` | Converted | Converted | Failed | Converted | Converted |
| `circuit/objective-run.js` | Converted | Converted | Converted | Partial | Converted |

This isolated one required binding per entry within the tested changes. To test the retry
selection separately, take one recovered file as the example. Compare its revision 35
`patternKeys` with each of the other 17 files' keys from the same revision. Check each match
against the actual revision 36 readings.

- `splitter.js` selected `workspace-reads.js`, `pdfcraft.js` and `morph.js`. All three still
  failed. It missed `shell.js`, the other file that depended on the same preference rule.
  The splitter had syntax labels. The shell had dependency labels.
- `shell.js` selected Explorer and the four page entries. Only Explorer recovered, and the
  table shows that a different binding accounted for its recovery. Crediting the preference
  rule for that match would teach the wrong repair.

The shared fixture engine found a successful structural proposal for 102 of Explorer's
103 circuits. For `readExecutedScene` it tried eight combinations, reported `REJECTED`
as the first stop and found no success. The original requires a successful read, matching
capability and requested scenario, and a nonempty slide list. A fixture generator must
preserve these relationships. This file can reach Converted without earning a lesson.

## Staging checks

Generation `80@930e728c` published in run `8f6bced4-270f-00eb-1570-dbc24afa6a25`.
The separate activation run `1d54c36a-4d91-09e6-e3aa-7cf701803b6a` passed all 88
catalogue checks, including nine parser cases. A pod eviction interrupted the desktop's
confirmation read. The retained receipt showed that the pointer had already moved.
An independent active read after recovery matched the candidate, reader 36 program
and fixture digests. Repeating activation was unnecessary.

The Coding agent in the desktop client at `50626250` saved successful examples for
`splitter.js` (15 circuits), `objective-run.js` (39) and `shell.js` (165). Each had
one passing structural fixture per circuit. The preference case above required selecting
the sibling independently. The comparison identifies the shared change. The current
agent did not infer that change from either file.

Desktop showed the same totals after a full reload. The inventory had 24 installed
files and 143 other saved conversions, with 5 partial and 9 failed. An independent
read of the 157 saved documents checked their source against that client revision.
All 82 original incomplete entries had a different run from the baseline.

| Measure among the original 82 | Observed |
|---|---:|
| Converted by the reader | 68 |
| At least one successful structural fixture per circuit in a fresh replay | 60 |
| Saved lesson with before and after evidence | 59 |
| Structural fixtures in those 59 saved lessons | 5,614 |

The replay used the saved SEJ, `inspectionOf`, `fromWritten` and `verifyFixture` on
every circuit of those 68 files. It reached success on 6,823 of 6,841 circuits. The
18 missing successes included 14 first stops at `REJECTED`, one request problem and
three searches that found no usable proposal. The affected files were
`circuit/console-layout.js` (3), `circuit/observe-panel.js` (1), `circuit/ui-components.js`
(3), `circuit/explorer.js` (1), `api-catalogue/declaration.js` (7),
`api-catalogue/declare-draw.js` (1), `run-analysis-views/newrun.js` (1) and
`sej/sej.js` (1). `api-catalogue/lens.js` passed replay but had no saved lesson.
The fixture generator has a time budget. These counts describe one replay. A missing
success does not establish whether the defect is in the conversion or its fixture
data. Browser parity and coverage of all outcomes remain separate checks.

A separate read of the 14 outstanding entries at 20:35 UTC found 11 saved at
reader 36. The retained readings of `run-analysis-views/frame.js`, `workbench/app.js`
and `workbench/page.js` still cited 35. All 14 states and counts matched local
reader 36 on the same client sources, including 1,012 gaps and 144 unresolved
links. At this point a completed reading of `splitter.js` coexisted with four
page entries citing it as an incomplete dependency. A file's state alone cannot
identify the issue at its callers.

## Page initialization on staging, reader 37

The [feature](page-initialization.feature) and its [four-page test](../../tools/frontend-kernel/writing/page-initialization.test.mjs)
cover the same operation. The rule recognizes the measured shell import, a fresh receiver,
a literal tree of inert elements and the destination. The declaration reproduces the refused
assignment with the binding disabled, then writes the operation as a separate circuit.
The agent learns which failed readings to retry from a verified example. The declaration
provides the translation. Each file still has to pass its own ordered provider check.

The catalogue published generation `81@e6ca263d` in run `cce77568-d432-81b3-c64a-758c446fd724`.
Activation `817cdb1a-5eab-ee3a-3bc1-28261c1c3c58` passed all 89 checks, including ten
reader fixtures. After service recovery, the active declaration matched the receipt,
the qualified program `ac29e1e7` and the expected fixture digest `6228fefc`.

In **Console files**, the first retry used only the Coding agent page. After a reload,
**Apply page initialization lesson** selected three independent files. The agent
rechecked them in one batch. Each row links a separate pair of staging runs.

| Page | Original failure | New rule run | Mount line | Ordered calls | Remaining blocker |
|---|---|---|---:|---:|---|
| Coding agent | [9989e4c8](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=9989e4c8-8407-b6d6-2cbf-3a1751b6e6a5) | [02d0d2d4](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=02d0d2d4-d5a8-dab5-9ee0-aed497bed968) | 77 | 15 | Local storage access at line 62 |
| API catalogue | [35555d3e](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=35555d3e-5c8f-8945-42b3-b2354c4d7da5) | [5c772799](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=5c772799-57bf-ddd0-1480-404497b13dd9) | 115 | 20 | Error logging at line 1626 |
| Run analysis | [c072fc6e](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=c072fc6e-16e0-cbcc-1787-67d27052a006) | [6e7a6e5f](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=6e7a6e5f-9eda-da9e-8c42-132b4873d2b9) | 80 | 15 | Interval timer at line 484 |
| Maintenance | [6df0b15f](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=6df0b15f-20ac-72eb-e39b-04e67d470e72) | [7e07ee7f](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=7e07ee7f-6c5c-dda8-e0d9-b74d0b4a4da6) | 70 | 20 | Function declaration inside a block at line 159 |

An independent read of the four saved conversions replayed their fixtures through
`node-page`. Each returned the mounted root with `RETURNED`. All 70 ordered
`embody` calls matched their saved request and reply traces. Rereading the client
sources at `156c9fa8` reproduced each circuit, its import digests and the four
resolved statements per file. The two pages with a tooltip have the same call
trace and different source digests and run IDs. No held-out file needed a
file-specific mapping. The test covers only the mount, with browser checks on
the two supported layout shapes. All four files still have other gaps.

The final desktop reload against staging began with 24 installed files and
157 unchecked documents. Once all had loaded, **Saved lesson and provider checks**
showed the same eight run links, call counts, source of each transfer and next
findings as before the reload. The agent offered no repeat of the lesson.
The inventory reached 167 converted (including 24 installed), 9 partial and 5 failed.
Four other changed catalogue files were refreshed in a separate batch and excluded
from the three transfers.

## How to prove transfer

The Node implementation inspected at SDA revision `d7727c36` provides useful precedents under
`languages/typescript/runtimes/node/`. It applies declared graphs. The conversion process must supply
the mapping from JavaScript. No new dependency on the Node implementation is needed.

1. **Preserve the decision.** Follow `semantic-execution-graph/validator.js` and
   `graph-symbol-table.js`. Retain a stable finding code, phase, source location, owning export,
   requested operation and exact failing edge. Keep consequences linked to the first refusal. Include
   a separate reason when no whole-module read was attempted. Keep diagnostics free of source excerpts,
   user values and credentials.
2. **Separate identity from similarity.** As in `semantic-execution-graph/compiler.js`, use the
   declared inputs for identity. Bind proof to the file and import digests, reader and mapping digests,
   provider contracts and fixture set. Use phase, operation, receiver kind and guard for grouping.
   File names and line numbers locate evidence. They should not determine transfer.
3. **Write the challenge first.** Preserve the observed failing fixture. Pair it with an independently
   selected affected file, an already passing file and an unsafe near-match. For a page mount, use one
   fixed template to develop the rule, reserve another page for transfer, and require dynamic markup
   and frame writes to stay blocked. A correctly rejected control is a safety check only.
4. **Change one declared rule and compare.** Run both revisions against the same inputs. Record which
   rule fired and which finding disappeared. Verify output, ordered child calls, provider identities
   and effects through the frontend kernel. Use `semantic-execution-graph/topology-verifier.js` and
   `execution-evidence-evaluators-provider.mjs` as models for matching observed edges, parent/child
   executions and ordered steps. A removed finding with another blocker still outstanding is partial
   progress. A passing self-derived fixture alone cannot establish equivalence to the original.
5. **Keep unsuccessful attempts too.** Record run references, input identity, prior and next findings,
   changed rule, checked outcomes and parity result separately from the current draft. Preserve a prior
   good draft on a failed save. Distinguish network, validation, rule, fixture and parity failures.
   Skip an unchanged failed combination in automated retries. Allow a deliberate retry, and re-evaluate
   after a relevant dependency, rule or provider changes.
6. **Promote only demonstrated transfer.** Count distinct newly passing held-out files out of eligible
   files attempted, regressions on prior successes, repeat failures on identical inputs and unverified
   outcomes. Record the denominators and revision. Require a passing independent case, intact safety
   checks and no regression before recommending a shared rule. Publish and activate separately through
   the catalogue, then reload the caller's saved files, replay their fixtures and check browser parity.
   Report saved conversions, verified repairs and installed files separately.
