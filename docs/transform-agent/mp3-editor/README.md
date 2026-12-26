# Finish Transform in Project code

**Engineering handoff · mp3-editor · staging · source a00e534f**  
This is a repair plan and a verified snapshot of the recorded work. Proposed capabilities belong in Project code. The governing SideFX contracts still apply.

**Start with one shared-state read.** Open [mp3-editor](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=5cf1ca3c-4199-770d-3f38-81a42490398a&view=assembly), choose **Run history**, and inspect [23dd5276](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=23dd5276-528a-f4b0-ec76-c958f7c1b58a&capability=transform-agent&namespace=sidefx%3Acapabilities&at=observe&look=estate). Then open the [operation ledger](index.html#ledger) and search for `js-audio-ensure-audio-context`. Trace `imported-1` to `js/state.js`. The run shows the accounting failure. The separate operation ledger identifies the rejected calls. The first repair should let an engineer reopen that operation with its source, reason, input and expected behavior intact, then prove a fix through the original caller.

**[Engineering gaps](engineering-gaps.md)** lists twelve observed problems, the deterministic repair owner and a closure test for each. **[Project code capability briefs](project-code-capabilities.md)** specifies the nine new SEJ projects and existing providers to reuse.

## Why the last attempt stopped

[Read the evidence and correction](evidence.md). The earlier investigation established a reproducible failure and saved a local diagnostic draft. The project-store summary omitted the operation list, but the original conversion retained it separately. Each rejected site is now identifiable. The live agent still lacks reviewed scenario evidence. The preview also requires valid library linkage, permitted operations and compatible browser effects. There is no evidence that all app-only options were exhausted.

## Where the run stopped

| Observation | Evidence | Decision |
| --- | --- | --- |
| Checkpoint | [e1a4b20a](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=e1a4b20a-d8bb-fa1a-74ee-905635262b0a&capability=transform-agent&namespace=sidefx%3Acapabilities&at=observe&look=estate) and [23dd5276](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=23dd5276-528a-f4b0-ec76-c958f7c1b58a&capability=transform-agent&namespace=sidefx%3Acapabilities&at=observe&look=estate) returned the same candidate and checkpoint | Preserve both runs. The second press repeated the partial result. |
| Estate result | `UNTRANSFORMED` with `SCENARIO_EVIDENCE_REQUIRED` | Step 12 returned `BOUND` for initialize. Step 17 returned `UNASSIGNED` from accounting. No assembly was admitted. |
| Structural accounting | 381 circuits, 6,894 unique operations, all with source credit | 6,879 link to proposed scenarios. Four exports contain the other 15. **Estate claims remain 0 of 6,894.** |
| Page reader | `INCOMPLETE_PAGE_MODULE js/state.js` | The reader requires controller metadata even for this library. The helpers library has the same structural issue. |
| Page policy | 2,599 rejected provider sites in 233 circuits across ten modules | The archived rejection list identifies each site. The saved project evidence summarizes them by module. Preserve item-level detail in the next checkpoint. |
| Local debugger | Both state exports and five helper cases matched. All 19 proposed range sets returned `BOUND`. The substituted state digest returned `UNBOUND`. | These establish selected value and range checks. They leave browser behavior and scenario ownership open. |

The current agent reaches the proposal path. Its partial branch receives no reviewed scenario runs and returns the complete source set as remaining. The local repair draft adds diagnostic accounting to the partial answer. It preserves the original verdict. Publishing that draft as a general repair would embed one project's evidence in shared behavior.

## What to deliver, in order

1. **Make the failure reproducible.** Keep the verified failure, individual rejected sites, current provider revision and original request together. Repair the binder's mismatched feature and restore valid fixture expectations. Reopen in a second session and reproduce the same operation.
2. **Prove one library repair.** Resolve `state` and `MIN_SEGMENT_SECONDS` by their declared exports. Check that two consumers share the same state across an edit. Run a selection just below and at 0.15 seconds. Recheck the linked candidate with the exact page policy.
3. **Close the remaining operation families.** Turn supported data operations into permitted expressions by rule. Route external effects through compatible declared capabilities. Name missing browser support explicitly. Retain every replaced step and its evidence.
4. **Resolve and prove the scenarios.** Bind current ranges to real triggers, run discriminating cases, retain the resolver's decisions and attach consumer evidence. Resolve the 15 uncalled steps explicitly. A proposed link alone earns no credit.
5. **Continue from the last valid receipt.** Keep verified stages and recompute changed work and its dependants. Produce a new transformation result, read back the project edit, run Verify and exercise the actual application beside its live circuit.
6. **Prove reuse.** Repeat on tiny-svg-editor and an unrelated project. Remove fixture-only data from the path. A new project supplies its source. Transform [writes its features from that code](../../sla/product-contract.md#transform-writes-the-features-from-the-code), and the bindings and evidence follow through the same contracts.

## What the engineer should experience

A failed Transform opens the exact provider call. The engineer can move between Gherkin, the SEJ line and the circuit, save a repair, reopen it, rerun the verified failing input, compare the expected result, then qualify a revision. Publication and activation are separate decisions. A new estate run proves the selected provider. A separate Transform press proves the caller. The last verified assembly remains usable throughout.

**Implementation boundary.** Create every new deterministic capability as an SEJ project in **Project code**. Start from its canonical feature, compile by rule, bind declared ports, keep the generated `.sej.json` and fixtures in the project, and qualify the selected revision. Shared providers may serve many applications. Project IDs, media labels, control IDs, source line numbers and case tables stay in project evidence. This guide adds no runtime code, CLI dependency, API catalogue change or platform change.

## Read next

- [Where Transform stops](where-transform-stops/README.md) names the exact step in each recorded run, what is hard-coded and what has to change.
- [Engineering gaps](engineering-gaps.md) gives the triage order, evidence and acceptance test for each gap.
- [Repair plan](repair-plan.md) traces the count to exact operations and describes the first implementable slice.
- [Project code capabilities](project-code-capabilities.md) defines proposed projects, existing providers, contracts and negative tests.
- [Acceptance and Gherkin](acceptance.md) covers all 19 scenarios, replay, lifecycle and regression tests.
- [Evidence and method](evidence.md) records identities, attribution, scope and reproducibility limits.
- [Interactive guide](index.html) includes the searchable ledger. [Rejected sites](rejected-sites.csv), [all operations](all-steps.csv) and [original inventory](unsupported.json) are portable evidence copies.

## Definition of done

Transform returns a fresh, schema-valid `TRANSFORMED` answer for the pinned project. The resolver and accounting evidence cover each original operation and any replacements exactly once in totals. There are no unassigned steps or unsupported executable sites. Project code acknowledges the new assembly, Verify confirms every required case against it, and the user can run and debug the editor after reopening. A fresh engineer can repeat the repair from the app without a scratch folder or this report.
