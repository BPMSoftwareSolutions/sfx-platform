# The coding agent's page.js: contracts, sides and scenarios

**Audit record · December 28, 2026, brought up to date December 29.** `page.js` was read at commit `0a231893` and has not changed since.

[`page.js`](../../live-circuit/circuit/agent/js/page.js) is 4,246 lines. It was 624 on December 11. This record says who depends on it, what it depends on, which parts are really backend work, and which canonical scenario and contract each line is bound to. It is the groundwork for deciding whether to convert it to SEJ.

## What it found

- **Every line serves a canonical scenario.** On December 28 it was 64%. [What was added](#what-was-added) lists the scenarios that closed the gap.
- **Every line is bound to JSON contracts, and all 19 features behind the page are covered by them.** [How the contracts bind the page](#how-the-contracts-bind-the-page) says what that holds and what it doesn't.
- **A scenario says what should happen, not that it does.** Two of them [fail in Build today](#what-doesnt-hold).
- **It is two pages in one file.** Lines 1–745 are the conversation. The rest is Frontend kernel and Project code. One address parameter, `frontend`, chooses between them.
- **All of it runs in the browser, and 29% of it does work that has to hold after the tab closes.** Saving a project is the main case.
- **327 lines are the project editor used before December 22.** It now appears only when a project's workspace can't be drawn, and nothing on the screen says so.
- **It can't be converted as it stands.** The rule reader writes no circuit from it: 439 places are left as code and 47 dependencies are unresolved.

## How the lines are linked

The [page binding](../../live-circuit/circuit/agent/frontend/data/interface/page.binding.json) puts each line in exactly one of 172 ranges. Each range names:

- the scenarios it serves, in features Project code registers;
- the providers it calls;
- the contracts it carries: the input and outcome of each feature it serves, and what each provider it calls answers.

Imports, state and helpers name the scenarios they exist for. Where sfx-api's feature holds the provider's half, the range names that too.

The [coverage check](../../live-circuit/circuit/agent/frontend/page-coverage.test.mjs) reads the calls from the code, including those made through the modules the page hands its client to. It fails when:

- a line is in no range, or a range's first line is gone;
- a range names no scenario, or one that isn't in a registered feature;
- a range calls a provider that no scenario it serves names, or that holds no consumer contract;
- the code admits a command and nothing says who answers it;
- a contract a range carries has no schema;
- the page declares a function or value that no range names.

It can't see new behavior that calls nothing new, added inside a function that is already bound. Whoever adds it writes the scenario first.

The links are a reading of the code against the scenarios. The [fulfillment gate](../fulfillment/README.md) decides whether a scenario is fulfilled.

## How the contracts bind the page

| What | Count |
| --- | ---: |
| Features behind the page | 19 |
| Their scenarios | 377 |
| Experience contracts that bind them | 10 |
| Consumer contracts | 107 |
| Contract ids they name, each with one JSON Schema | 100 |
| Contracts the page's ranges carry | 83 |

Nine features are bound by [Project code's experience contract](../../live-circuit/circuit/agent/frontend/data/resolution/experience-contract.json), and two by the [run and report contract](../../live-circuit/circuit/agent/frontend/data/project-behavior.json). The other eight each have a contract beside the feature, named `<feature>.contract.json`:
[start a project](../../live-circuit/circuit/agent/frontend/data/interface/start-project.v1.contract.json),
[run a page](../../live-circuit/circuit/agent/frontend/data/interface/run-page.v1.contract.json),
[read a project file](../../live-circuit/circuit/agent/frontend/data/interface/view-project-file.v1.contract.json),
[convert the console's files](../../live-circuit/circuit/agent/frontend/data/interface/convert-console-files.v1.contract.json),
[the conversation](../../live-circuit/circuit/agent/frontend/data/interface/converse-with-agent.v1.contract.json),
[inspect a conversion](../../live-circuit/circuit/agent/frontend/data/interface/inspect-conversion.v1.contract.json),
[keep my place](../../live-circuit/circuit/agent/frontend/data/interface/work-in-project.v1.contract.json) and
[the earlier editor](../../live-circuit/circuit/agent/frontend/data/interface/edit-without-workspace.v1.contract.json).

The [contract check](../../live-circuit/circuit/agent/frontend/interface-contracts.test.mjs) holds every feature to these rules:

- its input contract carries exactly the feature's input fields, and its outcome contract allows exactly the feature's outcomes;
- every provider holds a consumer contract that serves exactly the scenarios naming it;
- one consumer decides the outcome, and every other stands on a path from the input to it;
- in the ten interface features, a named step decides each outcome, and every status the contract allows reaches an outcome in the circuit compiled from the feature;
- every contract id has one schema, listed in [`registry.json`](../../live-circuit/circuit/agent/registry.json).

It also holds answers kept from the live estate to the schemas for seven of the providers' contracts, and a kept run's record to an eighth. No kept answer was found for the others, so those schemas follow the code that writes or reads the answer.

**The contracts are declared and checked by tests. The page enforces only some of them as it runs.** It holds these to their schemas as they arrive: the conversation list, a conversation, its live stream, what a line opens, a repository, a run project's request, and the commands Project code sends from its scenes. The new request and outcome contracts for the eight features above are not checked while the page runs. That would change `page.js`, and is a step of [converting it](#converting-it).

**The nine scene features don't say which step decides their outcomes.** Each has an outcome contract, and one consumer contract that decides it, but the "decided by" column is empty for all 20 outcomes. The compiler leaves those conditions open. They are copied from the design's experience contract, so they are written there first.

### What writing the contracts corrected

- **Providers the code calls and no scenario named.** Reading the calls found them, and the features now name them. Among them are `ask-system-one`, which chooses a type the rule can't, and `project-store`, which reads a project document.
- **One behavior with no scenario.** The model completes a file's spec round by round. It is now `generate-by-rounds` in [Convert the console's own files](../../live-circuit/circuit/agent/frontend/data/interface/convert-console-files.v1.feature).
- **An outcome six consumers claimed to decide.** In the run contract each now produces what it answers, and `ide-js` alone decides `run-project-result.v1`.
- **A feature that ended in the wrong contract.** [Run an SEJ project](../../live-circuit/circuit/agent/frontend/data/interface/run-page.v1.feature) named `run-output.v1`, which has none of its outcomes. It now ends in `page-run.v1`.
- **Outcomes nothing decided.** Nine interface features listed their outcomes and left each condition open. Each now names the step that decides it, and that step belongs to the one consumer whose contract decides the outcome.
- **A step that took a field name.** The report's provider took `ticker`, which is no contract. It now takes `executive-financial-report-request.v3`.
- **A provider kind the shared feature contract doesn't have.** Reads were marked "published reads". Each now has the kind its consumer contract has.
- **A request without an identity.** `run-project-request.v1` now names its own contract, and [`run-project.js`](../../live-circuit/circuit/agent/js/run-project.js) sends it.

## What was added

| Feature | Scenarios added | What they cover |
| --- | ---: | --- |
| [Work with SideFX's agent in a conversation](../../live-circuit/circuit/agent/frontend/data/interface/converse-with-agent.v1.feature) | 27, new | The conversation, lines 1–745 |
| [Keep my place while I work in a project](../../live-circuit/circuit/agent/frontend/data/interface/work-in-project.v1.feature) | 9, new | Addresses, Back, theme, windows and panels, the agent's window, a command that isn't published, an answer that differs |
| [Inspect how a file became SEJ](../../live-circuit/circuit/agent/frontend/data/interface/inspect-conversion.v1.feature) | 12, new | Selecting code, following it to its steps, reviewing names and boundaries, links |
| [Keep working on a project when its workspace can't open](../../live-circuit/circuit/agent/frontend/data/interface/edit-without-workspace.v1.feature) | 12, new | The project editor used before December 22 |
| [Convert the console's own files to SEJ](../../live-circuit/circuit/agent/frontend/data/interface/convert-console-files.v1.feature) | 8 | Opening a file, the release, new and changed files, step names, the model's rounds, learning a repair |
| [Start a project in Project code](../../live-circuit/circuit/agent/frontend/data/interface/start-project.v1.feature) | 1 | Reusing a saved page |
| [Build and run the software from a source run](../../live-circuit/circuit/agent/frontend/data/interface/run-project.v1.feature) | 1 | Downloading the report |

Each is registered in [`registry.json`](../../live-circuit/circuit/agent/registry.json) and served as text.

Four of these behaviors were first proposed for [Build software](../../live-circuit/circuit/agent/frontend/data/resolution/features/build-software.v1.feature) and [Arrange the windows](../../live-circuit/circuit/agent/frontend/data/resolution/features/arrange-workspace.v1.feature). They stand in "Keep my place while I work in a project" instead. Every scenario in those two features is a step of a recorded scene, and these four have no recording.

The earlier drafts stay as design examples: [inspection](inspect-conversion.feature), [repair](repair-transitions.feature), [page initialization](page-initialization.feature), [schema conversion](schema-conversion.feature) and [page project](page-project.feature). The canonical features above are the ones to follow.

## What doesn't hold

`wait-for-command` and `answer-differs` fail in Build. The page keeps the message and opens the Inspector, but the Inspector never draws it, so the press seems to do nothing. Transform and Verify draw both. The gap is in `dock` in [`resolution-view.js`](../../live-circuit/circuit/agent/js/resolution-view.js), not in `page.js`. The [failing cases](../../live-circuit/circuit/agent/frontend/work-in-project.test.mjs) are kept until Build draws them. They draw each view from the design's data; the running app was not checked.

## Upstream: who depends on it

| Consumer | What it takes |
| --- | --- |
| [`agent.html`](../../live-circuit/circuit/agent.html), in the browser and the desktop | The whole page |
| [`project-capture.js`](../../live-circuit/circuit/agent/project-capture.js) | `showProject`, the file's only export |
| [Project code's experience contract](../../live-circuit/circuit/agent/frontend/data/resolution/experience-contract.json): 9 features | What `ide-js`, `sej-editor` and `invocation-join` promise, which this file carries out |
| [Run and report behavior](../../live-circuit/circuit/agent/frontend/data/project-behavior.json) | Running the page, requests, reports and replays |
| [Coding agent](../../live-circuit/circuit/api-catalogue/data/consumers/coding-agent.json) and [frontend kernel](../../live-circuit/circuit/api-catalogue/data/consumers/frontend-kernel.json) in the API catalogue | Use cases and needs, not Gherkin |

The conversation's screen has its own feature here, and sfx-api's `features/coding-agent-conversations.feature` describes what the backend answers.

## Downstream: what it depends on

| Provider | What the page asks of it |
| --- | --- |
| Conversation reads | List, read one, and follow live |
| `send-agent-message` | Messages, and every project edit |
| `arrange-agent-conversation` | Archive, move, and make a project |
| `keep-agent-attachment`, `stop-agent-turn`, `resume-agent-turn`, `withdraw-agent-message` | The rest of the conversation's commands |
| `parse-frontend-syntax`, `read-code-into-circuit`, `keep-sej-conversion` | Reading a console file by rule, and keeping the result |
| `compile-gherkin`, `bind-provider-port`, `assemble-software` and the providers a project binds | Build, Transform, Verify, Publish and Execute |
| `convert-estate-capabilities`, `read-public-source-repository` | Starting a project from capabilities, a run or a repository |
| Project, run, circuit and catalogue reads | What the screens draw |
| Pages in frames: `project.html`, `preview.html`, `live.html` | Running a page, the older preview and the live comparison |

The commands are listed in [`commands.json`](../../live-circuit/circuit/agent/data/commands.json). The [page binding](#how-the-lines-are-linked) names the provider each range calls.

## Frontend and backend

| Side | Lines | Share |
| --- | ---: | ---: |
| Screen: draws, or turns a press into what is shown | 1,232 | 29.0% |
| Browser: storage, frames, files, the address, timers | 622 | 14.6% |
| Calls: asks a capability and shows its answer | 1,044 | 24.6% |
| Process: decides something that must outlast the tab | 1,237 | 29.1% |
| Shared | 111 | 2.6% |

The process lines are where backend work sits in the page:

| Work | Where | Why it matters |
| --- | --- | --- |
| Saving a project | `keepWritten`, `keepVerified`, `saveRepair`, `saveComponent`, and more in `editBinding` and `drawingPress` | Each follows its own rules. None sends the revision it expects, so two windows can save over each other. The page checks before and after, and can only report it. |
| Running Transform, Build, Verify, Publish and Execute | `projectVerb`, `compileProjectFeature`, `bindBuildPorts` | The tab holds the sequence. A closed tab relies on the next one to resume from the checkpoint. |
| Making a project | `makeProject`, `createEstate`, `importGithub` | Several commands in order. If the tab closes, the project can be left half made. |
| Converting the console's files | `convertRemaining`, `convertCode` | The queue lives in the tab, which has to stay open. |

These need capabilities declared in the catalogue. None needs a change to the API host or the SDA kernel. The first is a save that names the revision it expects and is refused when the project has moved on.

## The project editor used before December 22

Since December 22 every project opens in its workspace. The earlier editor's code is still here, with its playback, drawings and file dropping. It is drawn in one case: the project was read, and an error stopped its workspace from being drawn. The page then shows the earlier editor and doesn't say what went wrong.

[Keep working on a project when its workspace can't open](../../live-circuit/circuit/agent/frontend/data/interface/edit-without-workspace.v1.feature) describes it, so every line has a scenario. It stands in a file of its own, so the feature and the code can be retired together. The owner decides whether to keep it.

## Converting it

Convert it by responsibility, never whole. The [migration rules](../implementation-skills/frontend-kernel/README.md) still hold: parity in the browser, and fixtures that reach every outcome.

| Responsibility | Lines | Of which process |
| --- | ---: | ---: |
| Project screen: open, draw, edit, debug, arrange | 757 | 79 |
| The verbs and their providers | 676 | 424 |
| Conversation | 591 | 36 |
| Console files and inspection | 574 | 183 |
| Running a page, requests and reports | 509 | 0 |
| Earlier project editor | 327 | 120 |
| New project | 318 | 179 |
| Saving | 248 | 216 |
| Shared | 246 | 0 |

1. Decide on the earlier editor, so nobody converts code that is about to go.
2. Repair the two scenarios Build doesn't hold.
3. Declare the project save that names its revision, then move the page's several saves onto it.
4. Split the file by the responsibilities above, each behind its scenarios, and hold each part's requests and outcomes to their contracts as it runs.
5. Convert the modules it imports first. Of its 47 unresolved dependencies, 45 are files that are themselves incomplete.
6. Convert each part as its dependencies close.
