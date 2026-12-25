# First repair ticket: what holds, and where Project code stops

[Transform Agent guide](../README.md) · [Repair plan](repair-plan.md) · [Project code contract](../../sla/product-contract.md#canonical-gherkin-starts-every-repair)

**Status on 2026-12-25: the ticket is not repaired.** The failure is reproduced and the
`js/state.js` repair has a workable shape. The repair has to be built as a project in Project
code, and Project code cannot yet take it. mp3-editor, its saved candidate and every shared
declaration are unchanged.

## Where an engineer is stopped

The project **Resolve Project Module Exports** exists in staging
(`c59ebba3-366b-6da7-9c0c-336791e552cc`). It holds only its name and API interface.

| Step | What happens | Why | How it was checked |
| --- | --- | --- | --- |
| Create project | The press does nothing visible and the project stays uncreated. | Create waits for `project-store`. No provider row in [build-software.v1](../../../live-circuit/circuit/agent/frontend/data/resolution/features/build-software.v1.feature) names it, so its request is `REQUEST_UNDECLARED`. | Pressed twice in staging, release `39650845`. No request was sent. The page's own [test](../../../live-circuit/circuit/agent/frontend/build-page.test.mjs) records it as open. |
| Bind providers | `project-store` stays unbound. | Project code holds no flow contract for `project-document.v1`, which `project-store` answers. | The page's Build code, run locally on the draft feature. |
| Write the `resolve` step | No press adds a step that calls no provider. Build keeps one that is already saved. | Build offers requests, conditions and fixtures only. | The same local run. It offered nothing to write. |
| Add the first fixture | Generate fixtures opens nothing. | It starts from a recorded run, and a new project has none. | The same local run. |

The first row blocks every new command-line, API and agent project. A user interface project
can start from imported files. The other three rows were not reached in staging, because
Create comes first.

**Decision needed on Create.** The scenario "Start a new SEJ project" names only the project
editor, and says an empty project opens with only its manifest. The wait on `project-store` is
not in that scenario.

1. Remove the wait. The scenario stays as written, and the page keeps the manifest with the
   project's other files, as it does today.
2. Keep the wait and declare it. Add `project-store` to the feature with its contracts. This
   changes the promise, so it needs an approved feature revision.

## What was reproduced

The saved candidate `sha256:7d213ee8…` was read again through Project code with no run
admitted. All 410 files match their digests.

- The recount gives 2,599 rejected sites, including 458 reads of `state` and seven of
  `MIN_SEGMENT_SECONDS`.
- `js/state.js` and `js/helpers.js` are the only modules with no page controller. The reader
  stops at the first and never reports the second.
- In `js-audio-ensure-audio-context`, `imported-1` fails because the page does not permit the
  `imported` action. `read-2` fails separately because it does not permit reading `audioContext`.

## What the repair can look like

- **Shared state fits the page as it is.** A module that keeps each value privately and exports
  one function to read it and one to change it gets a controller from the reader. Its steps pass
  the current page policy. No controller is invented and no permission is widened.
- **No caller holds on to the state object.** Every use is a presence test or reaches one of 43
  declared fields. There are 358 field reads and 119 field writes.
- **Expected effect, not yet measured.** About 1,094 of the 2,599 rejections should go: the 465
  imports and roughly 629 reads and writes behind them. The repaired revision has not been
  generated, and nothing about shared edits, Add Clip or a second session has been exercised.

## Draft feature

[resolve-project-module-exports.feature](resolve-project-module-exports.feature) keeps the
[planned scenario](acceptance.md) word for word and adds one scenario for each failure control in the
[capability brief](project-code-capabilities.md). It is a draft for approval. The project's own
feature becomes canonical once it is typed there.

A local comparison used the draft with the module graph taken from the candidate. All 24
imports resolved: 13 of state and 11 of helpers. Each of the other five outcomes was reached by
changing one fact in that graph or its request. This shows the feature is complete enough to
build. It is not a fixture result and proves no capability.

## Missing from the retained evidence

The candidate keeps digests and changed lines for its prepared modules, but not their text. A
repair of the whole revision has to start from the retained SEJ until the prepared text is
recovered. This is the gap the [checkpoint contract](../../sla/product-contract.md#deterministic-transform-checkpoints) now closes.

## Next

1. Settle Create, then type the draft feature in the project and read it back.
2. Give Project code the contracts for `project-store`, a way to write a local step and a way to
   write a first fixture.
3. Build and prove the capability there. Then generate the repaired revision and count its 2,599
   sites again.
