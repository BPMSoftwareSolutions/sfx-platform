# First repair ticket: what holds, and where Project code stops

[Transform Agent guide](../README.md) · [Repair plan](repair-plan.md) · [Project code contract](../../sla/product-contract.md#canonical-gherkin-starts-every-repair)

**Status on 2026-12-26: the ticket is not repaired, and its project now exists.** The failure is
reproduced and the `js/state.js` repair has a workable shape. Create project works in Project code,
and the draft feature is typed and kept there. The next stop is Bind providers, whose tool is not
declared in the estate. mp3-editor, its saved candidate and every shared declaration are unchanged.

## Create project, repaired

Two faults stopped a new command-line, API or agent project from being created. Both contradicted
the scenario "Start a new SEJ project" in
[build-software.v1](../../../live-circuit/circuit/agent/frontend/data/resolution/features/build-software.v1.feature).

| Fault | Repair | Release |
| --- | --- | --- |
| Create waited on `project-store`, which the scenario does not name. | Create asks no provider and opens the project with only its manifest. | `9a0794f6` |
| The project's name was held to the pattern for its id, so a name with a space was refused. Build also wrote the name where its documents take the id. | Every document names the project by the id identity issued. The name is the engineer's own, and only a blank one is refused. | `ba26bae4` |

The [page tests](../../../live-circuit/circuit/agent/frontend/build-page.test.mjs) hold both cases
and build a project called "Greet a Person" from Create to BUILT.

**Walked in staging, release `ba26bae4`.** The project **Resolve Project Module Exports**
(`c59ebba3-366b-6da7-9c0c-336791e552cc`) was created, and the draft feature was typed in the editor.
It compiled to a circuit with its six outcomes. Fresh sessions of the web app and of the desktop from
this checkout read back the same feature (`cdece226`). Create itself was pressed in the web app only.

## Where an engineer is stopped now

| Step | What happens | Why | How it was checked |
| --- | --- | --- | --- |
| Bind providers | The providers stay unbound, and nothing in the open windows says why. | The button looks for `bind-provider-port` in the API catalogue. The capability is a Project code project that is not declared anywhere yet, and the button and the project disagree on the request. See [The binder](#the-binder). | Pressed in staging. The disagreement was run locally on the saved project. |
| Bind `project-store` | It would stay unbound. | Project code holds no flow contract for `project-document.v1`, which `project-store` answers. | The page's Build code, run locally on the draft feature. |
| Write the `resolve` step | No press adds a step that calls no provider. Build keeps one that is already saved. | Build offers requests, conditions and fixtures only. | The same local run. It offered nothing to write. |
| Check coverage, Generate fixtures, Assemble | Each would wait. | `verify-circuit-coverage`, `generate-fixtures` and `assemble-software` are not in the active catalogue. | The same index. Not pressed. |
| Add the first fixture | Generate fixtures opens nothing. | It starts from a recorded run, and a new project has none. | The same local run. |

## The binder

**Decided by the owner on 2026-12-26.** Capabilities are created in Project code and declared in the
estate database. The API catalogue is too expensive to be the capability surface.

The binder is the project **Bind Provider Port** (`d6e6902e-28aa-262f-2098-0ebca008c322`). It is built,
and its six fixtures reach their outcomes in a local run. It is not in the estate, whose list held
889 capabilities on 2026-12-26. It cannot serve Build yet:

| What differs | Build's button | The project |
| --- | --- | --- |
| Request | The circuit alone | `source`, `capabilityId`, `consumer`, `metadata` and `execution`, for one provider |
| Answer | The bound circuit | `bind-provider-port-result.v1`. The page refuses it as `WRONG_ANSWER`. |
| Page details | None for a command line, an API or an agent | Required. Without them the `bind` step fails. |
| Where ports are read | Every document of the API catalogue | One capability's operations read, about 1.5 KB for `read-capability-details` |

Its provider `read-capability-operations` and the repair project's `project-store` are API catalogue
capabilities, not estate ones. Whether an estate capability can call them has not been tried.
No press was found in Project code that declares a built project in the estate.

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
[capability brief](project-code-capabilities.md). The project now keeps it
as its own feature.

A local comparison used the draft with the module graph taken from the candidate. All 24
imports resolved: 13 of state and 11 of helpers. Each of the other five outcomes was reached by
changing one fact in that graph or its request. This shows the feature is complete enough to
build. It is not a fixture result and proves no capability.

## Missing from the retained evidence

The candidate keeps digests and changed lines for its prepared modules, but not their text. A
repair of the whole revision has to start from the retained SEJ until the prepared text is
recovered. This is the gap the [checkpoint contract](../../sla/product-contract.md#deterministic-transform-checkpoints) now closes.

## Next

1. Make Build's button and the Bind Provider Port project agree, build the project again in Project
   code, and declare it in the estate. The other tools Build calls follow the same way.
2. Give Project code the contracts for `project-store`, a way to write a local step and a way to
   write a first fixture. Say in the open window why a press waits.
3. Build and prove the capability there. Then generate the repaired revision and count its 2,599
   sites again.
