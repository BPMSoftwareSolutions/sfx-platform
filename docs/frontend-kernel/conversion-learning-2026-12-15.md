# What the Coding agent learns from a conversion

Investigation on 15 December 2026. The qualification process below is a proposal.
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
