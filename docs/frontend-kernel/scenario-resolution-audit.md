# Scenario resolution in Project code

**Staging comparison, 21 December 2026 · 0 of 6 scenes verified end to end.**
The current project can show a saved scenario, its operations and the source behind a step.
Three gaps prevent acceptance. The active proposal still delegates grouping to a model, the
page rejects the new documents, and Project code still draws a scenario card. Changing the
renderer alone would leave both the proposal and the saved data incompatible.

This dated record compares the [17 screens and 66 interactions](../coverage/scenario-resolution.json)
with the [product contract](../sla/product-contract.md), [Project code guide](project-scenarios.md)
and [14 implementation needs](../request-scenario-resolution-backends-2026-12-21.md).
The contract takes precedence on first use. Conversion starts a proposal once for a new
revision with none kept. Opening, selecting or refreshing starts nothing. While the assembly
is pending, the circuits as read remain one press away.

## What the signed-in clients showed

- **Hosted browser, release `cbd1d9f`.** Both Tiny SVG Editor projects opened on **Draft → Start
  the project**. The [project with saved scenarios](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=f6180f81-a232-3d96-fcf1-87a678e95529)
  said nothing had read the draft. Its [Rules address](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=f6180f81-a232-3d96-fcf1-87a678e95529&view=rules)
  lost the view parameter and returned to the draft. These observations came from the browser's
  visible controls and accessibility tree. A screenshot timed out.
- **Source desktop 0.2.3 on staging, same checkout.** A fresh open also showed the draft.
  With revision 1 active, switching between **Add a rectangle** and **Add a container** worked.
  The other tabs were **Move right** and **Drop a shape**. The rectangle was accepted, the
  container proposed. The rectangle's two fixtures read `NOT_RUN`.
- **Drill-down that worked.** **Event → Make rectangle → src-main-shape → embody** revealed
  the SEJ, the Node page kernel and source links at `main.js:66–70`. Expand and restore worked.
  The 55 operations across eight pages were compressed into a thin strip even when expanded.
  The preview exposed Save drawing, but the board offered no Save drawing chip.

The published project read held seven changes including `scenarios/scenarios.json` with one
declared and three proposed identities, seven fixtures and 25 unassigned entries. There was
no `scenarios/resolution.json` or evidence file under `scenarios/evidence/`. The saved document
points to [proposal ccb8d4f7](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=propose-project-scenarios&run=ccb8d4f7-471a-c416-d41a-896d0e047547&namespace=sidefx%3Acapabilities).
It predates the two digests. The [compatibility rule](project-scenarios.md#two-digests) allows
the older display for that document. The missing path is to resolve it into the new form.
The draft on fresh open therefore does not establish that scenarios were absent. The page
reads the saved text, but its [revision lookup](../../live-circuit/circuit/retirement/agent/js/page.js#L860)
uses an in-memory map and the [board](../../live-circuit/circuit/agent/js/ide.js#L585) suppresses
scenarios until the revision is available.

## Scene comparison

The middle column describes the adopted replay. Counts and digests there belong to the
reference evidence. The last column separates observations from checks performed offline.

| Scene and screens | Expected result | What the comparison established |
| --- | --- | --- |
| **Resolve** · 18 interactions · read, tie, settle, accept | Of 10 discovered actions, seven have observations. Five add controls share one proposed obligation. Bind Paint it red and declare Move right. Seven answers become retained. Wording leaves both digests fixed. | **Partial.** Four separate tabs, including separate rectangle and container scenarios. No six-facet comparison, binding, declaration or wording control was visible. An accepted rectangle alone cannot prove retention for seven actions. |
| **Assembly** · 14 · run, drill, compare | Seven canonical chips and four typed calls stay in place. Save, drag active and readback mismatch light 5, 2 and 5 visits. Drill from Save drawing through Capture to the provider and kernel. | **Partial.** Event drill-down worked. The board had no assembly, typed calls, unresolved boundary or overlay. Offline traces matched the retained visits. The rendering assertion failed before it could establish stable positions. |
| **Ambiguous** · 11 · read, compare, settle | With competing obligations, + Container remains `AMBIGUOUS` at 6/7. Compare candidates, choose once, then read back 7/7 retained and eight chips. | **Missing path.** The container card offered Accept and Remove. No competing candidates or choice record appeared. No choice was submitted. |
| **Counterexample** · 9 · land, find, repair | Changing capacity from 64 to 65 in revision 2 produces five conflicts and two retained actions. Restoring the original in revision 3 resolves all seven using matching evidence. | **Offline discrepancy.** The current reader still resolves the changed capacity check by name. The staging project had no per-action record to inspect. No revision was changed live. |
| **Stale** · 7 · land, follow | Moving callbacks in revision 4 preserves seven identities and semantic digest `6942d10bb2…`. The binding changes from `89c8bca0eb…` to `ec93e4d7a3…`. | **Offline discrepancy.** A moved source left six steps outside both totals in the saved document comparison. No content-based relocation or digest pair was visible live. |
| **Rules** · 7 · read, order | Open the resolver circuit and run 17 fixtures. Reversing the declaration order preserves disposition and IDs. | **Offline only.** All 17 reached their expected dispositions and reversed pairs agreed. The live Rules address returned to Draft. |

All six endings require the **Saves** comparison backed by records. No such ending was available
in the observed project. The existing source pane covers only part of the dock requirement.
The selection's exact evidence pointer, process and agent turns remain unverified.

## Where the paths diverge

1. **The selected command still groups scenarios.** The signed-in [catalogue](https://sidefx-web-staging.azurewebsites.net/circuit/api-catalogue?open=propose-project-scenarios)
   and its published read agreed on generation 102. The selected proposal matched the
   [derive, ask, answer declaration](../coding-agent/propose-project-scenarios/form.mjs).
   Its selected digest was `sha256:98a8aa61d0a88f794d6cfd754af16c08afabfe765af4ecd24945cffea542cd7f`.
   Its [question](../coding-agent/propose-project-scenarios/question.json) limits the model to
   four scenarios. The fixture twin also retains the cap. The selected catalogue did not list
   `resolve-scenario-obligation`, `declare-feature-obligation`, `bind-feature-obligation` or
   `retain-scenario-identity`. Expanded action facts from `read-code-into-circuit` remain unverified.
2. **The document contracts disagree.** All 15 project screen states held the
   [resolution document](../../live-circuit/circuit/agent/frontend/contracts/resolution-document.schema.json)
   and record contracts. All 15 were refused by the
   [page reader](../../live-circuit/circuit/agent/js/scenarios.js#L45) using the
   [project schema](../../live-circuit/circuit/agent/frontend/contracts/project-scenarios.schema.json).
   These are repeated states across screens. The first diagnostic requires a proposal run ID
   where the replay supplies command and rules digest. Inputs, events, fixtures, unassigned
   steps and digests also differ. Preserve real run provenance and support earlier documents.
3. **The page and replay are separate.** [Project code](../../live-circuit/circuit/agent/js/ide.js#L766)
   draws the tabs and card. The [standalone replay](../../live-circuit/circuit/agent/js/resolution-view.js#L927)
   draws its own shell and chip shapes. The [address writer](../../live-circuit/circuit/agent/js/frontend.js#L510)
   omits the view. The [Event builder](../../live-circuit/circuit/agent/js/scenarios.js#L134)
   supplies the previous operation by position. Integration needs the ontology's `wideView`
   on `estateGrid`, the shared SEJ engine, declared dependencies and a stable run overlay.

### Independent comparison with the saved project

The CLI returned four scenarios for the retained browser proposal above, desktop proposal
`b29ca0e8-c759-100d-a371-55fafb67fe88` and fixture twin `1b00cb51-6069-88e4-a452-a3696372258d`.
The common revision was `sha256:4b3190048c462c5471665ee0ee15d25b0bf4dab2817d8bf42f7163e102c7dd2d`.
It matches the revision reported with the retained source. The replay separately hashes the
source map. Those digest conventions must stay distinct.

I passed the unchanged saved document to the page reader against each retained source set.
Only the first row represents the actual saved revision. The other rows are offline probes.

| Source set | Claimed | Unassigned | Findings out of 778 steps |
| --- | ---: | ---: | --- |
| Original, revision 1 | 244 | 534 | Agrees with desktop. The settled design covers a different set of scenarios and reports 353 and 425. |
| Capacity changed, revision 2 | 244 | 534 | The reader recognized another revision, yet reported zero stale operation ranges despite changed `src-main-full` content. This check does not execute the resolver. |
| Restored, revision 3 | 244 | 534 | The totals returned by the reader cannot establish evidence reuse. |
| Callbacks moved, revision 4 | 244 | 528 | One unassigned reference no longer resolved. Six steps were unaccounted for and no operation was marked stale. |

## Reproduce the checks

Run from the platform repository root. The [reader comparison](../../tools/frontend-kernel/page/resolution-coverage.mjs)
uses the platform's own retained evidence and actual page modules. It checks both view addresses,
then each mapped screen at its last interaction. It exits with a failure on either lost view
or a rejected document. It makes no network calls and records no live passes.

```powershell
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/page/resolution-coverage.mjs
node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/page/propose.test.mjs tools/frontend-kernel/page/scenarios.test.mjs live-circuit/circuit/agent/guard.test.mjs tools/coverage/coverage.test.mjs
```

The comparison lost both view parameters and matched **0/15** project screens. Both Rules
screens passed offline. The separate four suites passed **88/88** after correcting a test that
expected source circuits on first open. Those tests cover existing behavior, including the
current proposal. They do not establish deterministic grouping.

The [coverage result](README.md#deterministic-scenario-resolution-adopted-december-21) includes
a pre-existing, untracked `agent/frontend/resolution.test.mjs` in the inspected checkout.
Its recorder marked a beat held when it found the expected hooks in the replay, even when
the enclosing test failed. The contract, scene and style runs failed. The 18 adopted contracts
were exercised, but the scoped sheet, canonical chip and call placement checks failed.
The style baseline and the planned resolution-specific guard test were missing.

## What remains for acceptance

1. Connect both views to Project code and restore the matching revision from published reads on
   fresh open. Replay the scenes through the real page. Verify chip drill-down, legibility,
   evidence pointers and the Saves totals. Collect all 80 captures across both clients and
   themes, including narrow browser endings, and check dock, evidence, assembly and Rules
   resizing plus provider and kernel placement.
2. Verify the selected resolver, facts and declaration operations through the catalogue.
   Require the proposal and its twin to resolve each action by rule. Compare wording on and
   off, accepted identities after reload and ambiguous choices after reload.
3. Prove the reader and writer agree for the same revision, including real provenance,
   declared calls and all 778 steps. Exercise a late answer after switching revisions.
   Check setup, probes and event separately, and join the three Save traces by revision,
   parent visit and operation. Repeat the capacity change, repair and move in both clients.

This review started no live conversion, proposal, fixture or save. It made no project edits,
catalogue changes or deployments. The installed desktop build, owner walkthrough and release
qualification remain unverified.
