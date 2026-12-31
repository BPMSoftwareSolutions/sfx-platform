# The coding agent's page.js: contracts, sides and scenarios

**Audit record · December 28, 2026, brought up to date December 29.** The counts are of the page after the repairs of December 29. What the rule reader makes of it was read at commit `0a231893`.

[`page.js`](../../live-circuit/circuit/retirement/agent/js/page.js) is 3,372 lines, 481 of them the [headers](#how-to-read-the-links-in-the-code) that say what each part is bound to. It was 624 on December 11. This record says who depends on it, what it depends on, which parts are really backend work, and which canonical scenario and contract each line is bound to. It was the groundwork for deciding whether to convert it to SEJ, and [all of it now stands as SEJ](#converting-it).

## What it found

- **Every line serves a canonical scenario.** On December 28 it was 64%. [What was added](#what-was-added) lists the scenarios that closed the gap.
- **Every line is bound to JSON contracts, and all 21 features behind the page are covered by them.** [How the contracts bind the page](#how-the-contracts-bind-the-page) says what that holds and what it doesn't.
- **A scenario says what should happen, not that it does.** The two that failed in Build are [repaired](#what-was-repaired-on-december-29).
- **It is two pages in one file.** Lines 1–820 are the conversation. The rest is Frontend kernel and Project code. One address parameter, `frontend`, chooses between them.
- **All of it runs in the browser, and 29% of it does work that has to hold after the tab closes.** Saving a project is the main case.
- **The project editor used before December 22 is gone.** A project whose workspace can't be drawn now [says so](#the-earlier-project-editor).
- **All of it stands as SEJ, with nothing left as code.** This record said on December 28 that it couldn't be converted as it stood. [That was wrong](#converting-it).

## How to read the links in the code

Each part of `page.js` has a header above it that says what it is bound to:

```js
// @capability:start-project.v1 (project-start-request.v1 → project-start-result.v1) @scenario:start-run @scenario:start-run-ui
//   @scenario:run-reads-nothing @scenario:name-run-gaps
//   calls estate-circuits → circuit-catalog.v1
//   calls run-reads → run-evidence.v1
if (asked.start === 'run') {
```

| In the header | What it says |
| --- | --- |
| `@capability:` | The feature the code serves, by the tag at the top of its `.feature` file |
| `(… → …)` | The contract that feature takes, and the one it ends in |
| `@scenario:` | Each scenario the code serves, by the tag above it in the `.feature` file |
| `calls … → …` | Each provider the code calls, and the contracts it answers with |
| `backend …` | The provider's own scenario in sfx-api's feature |

To follow a link, search the repository for the tag. It finds the scenario in its `.feature` file and every part of the page that serves it. [`registry.json`](../../live-circuit/circuit/agent/registry.json) names each contract's schema.

In a review, read the scenario's Given, When and Then beside the code under its header. A header says which scenario the code is for. It doesn't say the scenario holds.

Of the 244 parts, 213 serve three scenarios or fewer. One serves 56: every press that needs a published command is sent by the same few lines, and [`needs.json`](../../live-circuit/circuit/agent/frontend/data/resolution/needs.json) says which press needs which command.

## How the lines are linked

The [page binding](../../live-circuit/circuit/agent/frontend/data/interface/page.binding.json) puts each line in exactly one of 244 ranges. Each range names:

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
- the page declares a function or value that no range names;
- a range's header is missing, or differs from what the range is bound to. The failure prints the header to put there.

It can't see new behavior that calls nothing new, added inside a function that is already bound. Whoever adds it writes the scenario first.

The links are a reading of the code against the scenarios. The [fulfillment gate](../fulfillment/README.md) decides whether a scenario is fulfilled.

## How the contracts bind the page

| What | Count |
| --- | ---: |
| Features behind the page | 21 |
| Their scenarios | 385 |
| Experience contracts that bind them | 12 |
| Consumer contracts | 104 |
| Contract ids they name, each with one JSON Schema | 104 |
| Contracts the page's ranges carry | 87 |

Nine features are bound by [Project code's experience contract](../../live-circuit/circuit/agent/frontend/data/resolution/experience-contract.json), and two by the [run and report contract](../../live-circuit/circuit/agent/frontend/data/project-behavior.json). The other ten each have a contract beside the feature, named `<feature>.contract.json`:
[start a project](../../live-circuit/circuit/agent/frontend/data/interface/start-project.v1.contract.json),
[run a page](../../live-circuit/circuit/agent/frontend/data/interface/run-page.v1.contract.json),
[read a project file](../../live-circuit/circuit/agent/frontend/data/interface/view-project-file.v1.contract.json),
[convert the console's files](../../live-circuit/circuit/agent/frontend/data/interface/convert-console-files.v1.contract.json),
[the conversation](../../live-circuit/circuit/agent/frontend/data/interface/converse-with-agent.v1.contract.json),
[inspect a conversion](../../live-circuit/circuit/agent/frontend/data/interface/inspect-conversion.v1.contract.json),
[keep my place](../../live-circuit/circuit/agent/frontend/data/interface/work-in-project.v1.contract.json),
[the page address](../../live-circuit/circuit/agent/frontend/data/interface/read-page-address.v1.contract.json),
[a read's answer](../../live-circuit/circuit/agent/frontend/data/interface/read-answer.v1.contract.json) and
[a held document](../../live-circuit/circuit/agent/frontend/data/interface/hold-document.v1.contract.json). Since then, [a saved project](../../live-circuit/circuit/agent/frontend/data/interface/open-saved-project.v1.contract.json) has one too.

The [contract check](../../live-circuit/circuit/agent/frontend/interface-contracts.test.mjs) holds every feature to these rules:

- its input contract carries exactly the feature's input fields, and its outcome contract allows exactly the feature's outcomes;
- every provider holds a consumer contract that serves exactly the scenarios naming it;
- one consumer decides the outcome, and every other stands on a path from the input to it;
- in all 21 features, a named step decides each outcome, and every status the contract allows reaches an outcome in the circuit compiled from the feature;
- every contract id has one schema, listed in [`registry.json`](../../live-circuit/circuit/agent/registry.json).

It also holds answers kept from the live estate to the schemas for seven of the providers' contracts, and a kept run's record to an eighth. No kept answer was found for the others, so those schemas follow the code that writes or reads the answer.

### What the page holds as it runs

[`contract-holding.js`](../../live-circuit/circuit/agent/js/contract-holding.js) holds the page's documents to these contracts while it runs. It loads each contract when it is first needed, so opening the page loads none of them.

| Document | What is held | When it doesn't hold |
| --- | --- | --- |
| A request | Start a project, send a message, convert a file, open or review an inspection, press in a project, make a report, run a project | The press stops before anything is admitted. The reason stands where that press already shows a failure. |
| A provider's answer | The circuit catalogue, a capability's operations, the active catalogue and its index, the estate's conversion, the run a project is started from, the type the model chooses, and what seven commands write | It is never drawn. `ANSWER_DEPARTS_FROM_CONTRACT` stands where the answer would. A command that says it was kept stays kept, and none is sent again. |
| An outcome | What each of those presses came to, and what opening a project, a page or a file showed, a workspace that couldn't be drawn included | Only the browser's console says so, with the places and no value. The work and its result stay as they are. |

When a contract can't be loaded, the page goes on without holding that document and asks for the contract again the next time.

The page already held the conversation list, a conversation, its live stream, what a line opens, a repository, a project's code, and the commands Project code sends from its scenes.

These answers are not held to their schemas yet:

| Answer | Why |
| --- | --- |
| `sej-conversion.v1`, `sej-conversion-kept.v1`, `project-document.v1`, what `parse-frontend-syntax` writes and what `read-repository-into-circuits` writes | No kept answer was found to check the schema against |
| `run-evidence.v1` where a run is drawn, in the conversation and in the run experience | The shared engines read it a page at a time and make their own checks |

The [holding check](../../live-circuit/circuit/agent/frontend/contract-holding.test.mjs) runs each rule and each refusal on the page's own functions. The running app was not checked.

### What writing the contracts corrected

- **Providers the code calls and no scenario named.** Reading the calls found them, and the features now name them. Among them are `ask-system-one`, which chooses a type the rule can't, and `project-store`, which reads a project document.
- **One behavior with no scenario.** The model completes a file's spec round by round. It is now `generate-by-rounds` in [Convert the console's own files](../../live-circuit/circuit/agent/frontend/data/interface/convert-console-files.v1.feature).
- **An outcome six consumers claimed to decide.** In the run contract each now produces what it answers, and `ide-js` alone decides `run-project-result.v1`.
- **A feature that ended in the wrong contract.** [Run an SEJ project](../../live-circuit/circuit/agent/frontend/data/interface/run-page.v1.feature) named `run-output.v1`, which has none of its outcomes. It now ends in `page-run.v1`.
- **Outcomes nothing decided.** Every feature listed its outcomes and left the condition of most of them open, the nine scene features for all 20. Each now names the step that decides it, and that step belongs to the one consumer whose contract decides the outcome.
- **A step that took a field name.** The report's provider took `ticker`, which is no contract. It now takes `executive-financial-report-request.v3`.
- **A provider kind the shared feature contract doesn't have.** Reads were marked "published reads". Each now has the kind its consumer contract has.
- **Four rules stricter than what is really answered.** A file whose source couldn't be read has no digest, and an import the rules couldn't read has no line: `console-file-conversion.v1` now allows both. A scenario that isn't resolved lists no inputs, and 101 of 862 kept capabilities have a dot in their id: `capability-operations.v1` allows both. Older run records name no namespace: `run-evidence.v1` no longer requires one.
- **A request without an identity.** `run-project-request.v1` now names its own contract, and [`run-project.js`](../../live-circuit/circuit/agent/js/run-project.js) sends it.

## What was added

| Feature | Scenarios added | What they cover |
| --- | ---: | --- |
| [Work with SideFX's agent in a conversation](../../live-circuit/circuit/agent/frontend/data/interface/converse-with-agent.v1.feature) | 30, new | The conversation, lines 1–820, a message that breaks its contract, the agent's panel, and a review request that doesn't take over a draft |
| [Open the one thing an address names](../../live-circuit/circuit/agent/frontend/data/interface/read-page-address.v1.feature) | 5, new | A view, a conversation, a project, a review request, and an address that names nothing |
| [Show what a read answered, or say why it can’t](../../live-circuit/circuit/agent/frontend/data/interface/read-answer.v1.feature) | 5, new | An answer, a read that isn't published, one refused, one that can't be shown, and one nothing answers |
| [Hold a document to its contract](../../live-circuit/circuit/agent/frontend/data/interface/hold-document.v1.feature) | 5, new | A document that holds, a request, an answer or an outcome that departs, and a contract that can't be read |
| [Keep my place while I work in a project](../../live-circuit/circuit/agent/frontend/data/interface/work-in-project.v1.feature) | 10, new | Addresses, Back, theme, windows and panels, the agent's window, a command that isn't published, an answer that differs, a workspace that can't be drawn |
| [Inspect how a file became SEJ](../../live-circuit/circuit/agent/frontend/data/interface/inspect-conversion.v1.feature) | 12, new | Selecting code, following it to its steps, reviewing names and boundaries, links |
| [Convert the console's own files to SEJ](../../live-circuit/circuit/agent/frontend/data/interface/convert-console-files.v1.feature) | 8 | Opening a file, the release, new and changed files, step names, the model's rounds, learning a repair |
| [Start a project in Project code](../../live-circuit/circuit/agent/frontend/data/interface/start-project.v1.feature) | 2 | Reusing a saved page, and a request that breaks its contract |
| [Build and run the software from a source run](../../live-circuit/circuit/agent/frontend/data/interface/run-project.v1.feature) | 1 | Downloading the report |

Each is registered in [`registry.json`](../../live-circuit/circuit/agent/registry.json) and served as text.

Four of these behaviors were first proposed for [Build software](../../live-circuit/circuit/agent/frontend/data/resolution/features/build-software.v1.feature) and [Arrange the windows](../../live-circuit/circuit/agent/frontend/data/resolution/features/arrange-workspace.v1.feature). They stand in "Keep my place while I work in a project" instead. Every scenario in those two features is a step of a recorded scene, and these four have no recording.

The earlier drafts stay as design examples: [inspection](inspect-conversion.feature), [repair](repair-transitions.feature), [page initialization](page-initialization.feature), [schema conversion](schema-conversion.feature) and [page project](page-project.feature). The canonical features above are the ones to follow.

## What was repaired on December 29

- **A press in Build that seemed to do nothing.** `wait-for-command` and `answer-differs` were kept and never drawn. Build's Inspector now draws both, and slides out to show them.
- **The same messages in Transform and Verify.** They were drawn in the agent's window, which is folded to its edge until something opens it. It now slides out for them too.
- **A message that outlived its press.** In Build it now goes with the next press that moves the work on.

The [cases](../../live-circuit/circuit/agent/frontend/work-in-project.test.mjs) draw each view from the design's data. On December 30, waiting presses in Build and Assembly were [tried in the signed-in app](#keep-my-place-from-its-scenarios-december-30). Each named the command it waits for.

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
| Pages in frames: `project.html`, `live.html` | Running a page and the live comparison |

The commands are listed in [`commands.json`](../../live-circuit/circuit/agent/data/commands.json). The [page binding](#how-the-lines-are-linked) names the provider each range calls.

## Frontend and backend

The counts leave out the headers.

| Side | Lines | Share |
| --- | ---: | ---: |
| Screen: draws, or turns a press into what is shown | 1,025 | 29.9% |
| Browser: storage, frames, files, the address, timers | 346 | 10.1% |
| Calls: asks a capability and shows its answer | 961 | 28.0% |
| Process: decides something that must outlast the tab | 987 | 28.8% |
| Shared | 108 | 3.2% |

The process lines are where backend work sits in the page:

| Work | Where | Why it matters |
| --- | --- | --- |
| Saving a project | `keepWritten`, `keepVerified`, `saveRepair`, `saveComponent`, and more in `editBinding` | Each follows its own rules. None sends the revision it expects, so two windows can save over each other. The page checks before and after, and can only report it. |
| Running Transform, Build, Verify, Publish and Execute | `projectVerb`, `compileProjectFeature`, `bindBuildPorts` | The tab holds the sequence. A closed tab relies on the next one to resume from the checkpoint. |
| Making a project | `createProject`, in `project-start.js` | Several commands in order. If the tab closes, the project can be left half made. |
| Converting the console's files | `convertRemaining`, `convertCode` | The queue lives in the tab, which has to stay open. |

These need capabilities declared in the catalogue. None needs a change to the API host or the SDA kernel. The first is a save that names the revision it expects and is refused when the project has moved on.

## The earlier project editor

The owner retired it on December 29. It had been drawn in one case since December 22: a project was read, and an error stopped its workspace from being drawn. It said nothing of the error.

That case is now `workspace-unopened` in [Keep my place while I work in a project](../../live-circuit/circuit/agent/frontend/data/interface/work-in-project.v1.feature). The page names the project and the reason, says that what was saved is safe, counts the changes not saved yet and where they are kept, and offers **Try again**.

These went with it, and nothing replaces them:

- adding files or a folder to a project;
- saving a named drawing, and opening a saved one (drawings already saved stay in the project's files);
- playing a run back and forward with a slider;
- downloading a circuit's SEJ, or all of a project's;
- previewing a draft that hasn't been transformed;
- importing a repository from inside an open project;
- editing a project whose workspace can't be drawn. If a change that isn't saved is what stops it, **Try again** stops the same way.

## Converting it

The page runs from SEJ: 410 circuits, written by the rule reader from `page.js`, with nothing left as code. Five features have their own circuit in place of 179 more: [Arrange workspace](#arrange-workspace-from-its-scenarios), [Run page](#run-page-from-its-scenarios), [Start a project](#start-a-project-from-its-scenarios), [View a project file](#view-a-project-file-from-its-scenarios) and [Keep my place](#keep-my-place-from-its-scenarios-december-30). Its code is out of the page and kept in `retirement/`, where it changes only when a feature's own circuit takes its place. The browser asks for `page.js` at the same address and gets three lines that open [`page.sej.json`](../../live-circuit/circuit/agent/js/page.sej.json) on the frontend kernel. No caller changed.

An earlier version of this record said the reader left 439 places as code and 47 dependencies unresolved. That was wrong. Three browser names stopped the reader (`KeyboardEvent`, `HTMLDetailsElement` and `WheelEvent`), it fell back to a form meant for libraries, and that form's gaps were counted as the page's. The files a page imports don't have to be SEJ first.

### One document for each feature

The page opens from `page.sej.json` and 18 documents in [`page/`](../../live-circuit/circuit/agent/js/page/), one for each feature. A circuit stands with the feature it serves most. The kernel joins them, and refuses a page where a circuit stands twice or a port has no circuit.

Each circuit says what it serves, above its steps:

```json
"id": "agent-page-restore-files",
"serves": {
 "convert-console-files.v1": {"request":"console-file-conversion-request.v1","outcome":"console-file-conversion.v1","scenarios":["pause-unread","restore-saved"]}
},
```

These links are worked out from the [page binding](#how-the-lines-are-linked), and [a test](../../live-circuit/circuit/agent/page-sej.test.mjs) fails when a circuit differs from what the reader writes, or a link from what the binding says.

### What it may reach

The page document names what the page may reach, and the kernel refuses the rest:

- the paths it may ask, and by which method: `/workspace/` by GET and POST, `/circuit/` by GET;
- the files of the client it opens later;
- the keys it may keep on the device.

### How the page was checked

| Check | Result |
| --- | --- |
| Signed in, over the staging API, from the build the deployment makes | The page opened, the conversation list loaded and live updates connected. No error, and nothing refused by the kernel. Sending a message, a project and Files weren't tried there. |
| The code and the SEJ side by side in a browser, on stand-in answers: 103 presses, 30 addresses in 6 states, 40 answers | All alike, with the same requests |
| The Files list, 271 reads | 8.3 s, against 5.8 s for the code |
| A press, at the median | 3 to 25 ms, against 3 to 10 ms |

### What it doesn't do yet

- **The circuits follow the code, not a design.** Each is a function of `page.js` step by step, about 171,000 lines of SEJ for 3,126 of code. 233 of the 410 serve one feature. 177 serve several.
- **The features share one state.** Of the 89 names the circuits keep, 66 are used by more than one group of features.
- **No approval is recorded**, for this or for the ten pieces below.
- **The step that splits the reader's answer into documents is now a tool.** Arrange workspace and Run page were placed by a script outside the repository. [Replace a feature's circuits](../../tools/page-circuits/features/replace-page-circuits.v1.feature) does it by rule. Given the page as it stood before each, it wrote 21 of the 22 files byte for byte. The other, `page.sej.json`, differs only in the digests of files that have changed since. [How to use it](../implementation-skills/coding-agent/README.md#replace-the-pages-circuits-one-feature-at-a-time).

Ten pieces stand on their own:

| Piece | SEJ | Written from |
| --- | --- | --- |
| Opening the page: the shell, the surface, the agent's place and the first state | [`opening.sej.json`](../../live-circuit/circuit/agent/js/opening.sej.json) | The code that stood in `page.js`, by the rule reader |
| What the page address opens | [`address.sej.json`](../../live-circuit/circuit/agent/js/address.sej.json) | [Its feature](../../live-circuit/circuit/agent/frontend/data/interface/read-page-address.v1.feature), by rule, with no code |
| What a read came back with | [`read-answer.sej.json`](../../live-circuit/circuit/agent/js/read-answer.sej.json) | [Its feature](../../live-circuit/circuit/agent/frontend/data/interface/read-answer.v1.feature), the same way |
| Whether a document holds to its contract | [`held-document.sej.json`](../../live-circuit/circuit/agent/js/held-document.sej.json) | [Its feature](../../live-circuit/circuit/agent/frontend/data/interface/hold-document.v1.feature), the same way |
| What an engineer's move does to the windows | [`arrange-workspace.sej.json`](../../live-circuit/circuit/agent/js/arrange-workspace.sej.json) | [Its feature](../../live-circuit/circuit/agent/frontend/data/resolution/features/arrange-workspace.v1.feature), the same way |
| Whether a run starts, and what it came to | [`run-page.sej.json`](../../live-circuit/circuit/agent/js/run-page.sej.json) | [Its feature](../../live-circuit/circuit/agent/frontend/data/interface/run-page.v1.feature), the same way |
| What a project is made from, and why there is none | [`start-project.sej.json`](../../live-circuit/circuit/agent/js/start-project.sej.json) | [Its feature](../../live-circuit/circuit/agent/frontend/data/interface/start-project.v1.feature), the same way |
| What a press on a project’s file comes to, and why it stops | [`view-project-file.sej.json`](../../live-circuit/circuit/agent/js/view-project-file.sej.json) | [Its feature](../../live-circuit/circuit/agent/frontend/data/interface/view-project-file.v1.feature), the same way |
| Where a project stands: opened, gone back to, or waiting | [`work-in-project.sej.json`](../../live-circuit/circuit/agent/js/work-in-project.sej.json) | [Its feature](../../live-circuit/circuit/agent/frontend/data/interface/work-in-project.v1.feature), the same way |
| What a saved project opens as, and why it doesn't | [`open-saved-project.sej.json`](../../live-circuit/circuit/agent/js/open-saved-project.sej.json) | [Its feature](../../live-circuit/circuit/agent/frontend/data/interface/open-saved-project.v1.feature), the same way |

Nine of the ten are written from a feature, with no code. That is how to redesign the rest: take one responsibility at a time, give it its own feature and state, and take its circuits out of the page. [The objects the page can share](agent-page-shared-objects-2026-12-29.md) names the decisions to take first.

### Arrange workspace, from its scenarios

On December 29, one circuit written from [the feature's 17 scenarios](../../live-circuit/circuit/agent/frontend/data/resolution/features/arrange-workspace.v1.feature) replaced the 12 circuits that followed the code. It has five steps: work out the move, hand back a saved layout, make the move, keep a layout, and decide whether every window stands as it may. The rules and the 24 cases stand in the feature file, under its scenarios.

- **Only the browser's part is code.** [`arranging.js`](../../live-circuit/circuit/sej/js/arranging.js) reports what the engineer did and shows a drag while it is going. It decides nothing.
- **The page answers the circuit's two providers.** `workspace-layout-js` lays the windows out with the shared engine. `keep-workspace-layout` answers from the layouts kept on the device.
- **Two faults are fixed.** Shift+Alt+Enter restores a maximized window without a click back into the editor first. A floating window can't be drawn or kept smaller than its least size.
- **Four scenarios stay with the page's view.** Sliding the Inspector out for a record, folding it again, sliding the Explorer out to a path, and the count under **Saves** aren't asked of the circuit in the page. Their cases hold when the circuit runs on its own.
- **Saving and applying a layout have no case.** The catalogue doesn't publish `keep-workspace-layout`, so a saved layout isn't kept.

[One check](../../live-circuit/circuit/agent/circuits.test.mjs) covers every circuit written from a feature. It finds them, compiles each from its feature, runs every case, and holds the inputs and results to the contracts the feature names. It takes about two seconds and names no circuit, so a new circuit needs no test of its own. A scenario with no case is reported as not proven. The moves themselves were made in the signed-in app on staging.

### Run page, from its scenarios

On December 29, one circuit written from [the Run page feature](../../live-circuit/circuit/agent/frontend/data/interface/run-page.v1.feature) replaced 32 of the 44 circuits that followed the code. The 12 left are small parts of other functions. It is asked once for each press of Run, on a built page, a request, a converted capability or a transformed page. It has ten steps: read what the project keeps, decide whether anything is missing, ask the estate whether the project is still current, decide whether the run may start, run, decide what it came to, show it, and say so. The rules and the seven cases stand in the feature file.

- **One place decides.** Whether a run starts, why it doesn't and which outcome it reached were decided in four functions. The circuit now decides them, and the reason it gives is the sentence the screen shows.
- **The browser's part is code.** [`page-frame.js`](../../live-circuit/circuit/agent/js/page-frame.js) holds the frame a page runs in. [`page-runs.js`](../../live-circuit/circuit/agent/js/page-runs.js) answers the circuit's providers for the signed-in engineer. `page.js` is 271 lines shorter and the client's other code is 318 lines longer, so there are 47 more lines of JavaScript in all.
- **It is shorter to read.** The circuits it replaced took about 16,000 lines of SEJ. It takes about 2,400.
- **The cases are recorded runs.** They were made in the signed-in app on staging: a page with no provider, a form that calls one, a converted capability, a request answered, and two requests refused.
- **Five of the 25 scenarios have a case.** The circuit also decides four more that couldn't be recorded: a changed provider, an estate that has moved on, an unconfirmed answer and an unsupported page. [The older](../../live-circuit/circuit/agent/frontend/run-page.test.mjs) [checks](../../live-circuit/circuit/agent/frontend/converted-project.test.mjs) still cover them. The rest are done by the page's view, such as arranging windows, stepping through hits and opening the form.
- **A transformed page was not run live.** The project tried on staging, mp3-editor, hasn't finished transforming.

Running it live found two faults that came in when the page was converted, and both are fixed:

- **Send request did nothing on a converted project.** The page's kernel refuses to copy a field named `caller`, and the state of an open file had one. It is now `calledFrom`, and [a test](../../live-circuit/circuit/agent/page-sej.test.mjs) holds that state to the names the kernel accepts.
- **Leaving with changes not saved yet logged an error.** The warning still showed. The line that failed is gone.

### The page's responsibilities

These were counted before the headers were added:

| Responsibility | Lines | Of which process |
| --- | ---: | ---: |
| Running a page, requests and reports | 718 | 0 |
| The verbs and their providers | 685 | 433 |
| Project screen: open, draw, edit, debug, arrange | 621 | 82 |
| Conversation | 613 | 37 |
| Console files and inspection | 583 | 192 |
| New project | 286 | 202 |
| Shared | 283 | 0 |
| Saving | 228 | 223 |

1. Declare the project save that names its revision, then move the page's several saves onto it.
2. Take `frontendRead`, `projectPress` and the other circuits that serve several features apart, by the responsibilities above.
3. Give each feature the state only it uses, then what several share as its own object.

### Start a project, from its scenarios

On December 29, one circuit written from [the Start a project feature](../../live-circuit/circuit/agent/frontend/data/interface/start-project.v1.feature) replaced 31 of the 38 circuits that followed the code. It is the first placed with [the page tools](../implementation-skills/coding-agent/README.md#replace-the-pages-circuits-one-feature-at-a-time). It is asked once for each press of Create, whatever the project starts from. It decides what is read, which capabilities are converted, whether a project is made, when it opens and why there is none.

- **Every start takes one route.** Software, a repository, the estate and a run each had their own function. A repository's project now opens only once every file reads back as it was sent, as the estate's already did.
- **The browser's part is code.** [`project-start.js`](../../live-circuit/circuit/agent/js/project-start.js) answers the circuit's providers for the signed-in engineer and decides nothing. It is 188 lines. With `page.js` and three other files shorter, the client has 118 fewer lines of JavaScript in all.
- **The cases are recorded runs.** They were made in the signed-in app on staging: new software, one estate capability, a public repository, a run with its user interface, a run that isn't there, and an address with no repository.
- **Five of the 19 scenarios have a case.** A name longer than 80 characters was refused live, but a case can't hold an input that breaks its own contract. An empty project, a run without a user interface, a saved page reused, a refusal by identity and a capability the estate lists twice weren't tried live. Six older tests of the functions this replaced are gone.

### View a project file, from its scenarios

On December 29, one circuit written from [the View a project file feature](../../live-circuit/circuit/agent/frontend/data/interface/view-project-file.v1.feature) replaced 72 of the page's circuits. It is asked once for each press on a project's file: open it, save it, compile the feature, choose, review and bind a provider, list and debug runs, repair a provider, keep evidence and load a saved project. It decides what each press needs, which reads and saves follow, in what order, and why it stops.

- **Sixteen presses take one route.** They were separate functions, each with its own checks and its own way to stop. One circuit now holds every check, and a press that stops says why.
- **The browser's part is code.** [`project-file-presses.js`](../../live-circuit/circuit/agent/js/project-file-presses.js) answers the circuit's providers for the signed-in engineer. It is 536 lines, and `page.js` is 571 shorter, so the client has 41 fewer lines of JavaScript in all.
- **The cases are recorded runs.** They were made in the signed-in app on staging. 14 of the 65 scenarios have one, 17 cases in all. Keeping a provider's binding has only a refusal, so its success isn't proven by a case.
- **Every scenario was then tried live.** The results are below.
- **Two circuits stay with other features.** `projectPress` and `projectVerb` also press and run whole projects. Opening one now belongs to [Keep my place](#keep-my-place-from-its-scenarios-december-30). The editor's menus, caret and scrolling still follow the code.

#### Every scenario in the signed-in app, December 30

Each Then and And line was checked in the signed-in app on staging, at release `1b101bbf`. Four scenarios were still open. The [conversion candidate](#prepare-what-transform-starts-from-december-30) then closed three of them, checked at release `4ffcfb9a`. It also added a scenario, `transform-from-code`, and [placing the steps](#place-every-step-of-the-code-december-30) added `place-steps`. The repairs below were served to the checking tab only. 66 of the 67 scenarios now hold on every line, and 269 of the 274 lines were shown. [What each line showed](../maintenance/evidence/2026-12-30/view-project-file-live/answers.json) is kept with the run and revision it came from.

One scenario is still open. `confirm-estate-repair` needs a repair published in the estate, and none of its five lines was shown.

**A run that stops between two providers was never seen.** Resume Transform's new calls were shown after a run that stopped before any provider returned. `resume-admitted-call` was shown for a Transform's first provider call.

Twelve lines failed because of a defect. Each one has a failing case beside its scenario, and is repaired:

| What I saw | What was wrong |
|---|---|
| The debugger showed one answer of a step that asks several times | Its Returned line read the first answer only |
| A successful run ended with "No declared outcome matched" | A return that names only how it ended is now read from its retained response |
| An empty project said nothing about being empty | Explorer now says "This project has no files yet." |
| A rule row I typed was ignored | The row is now the last word over the rule beneath it |
| Edit fixture did nothing for a case written in the feature | It now opens that case |
| A recorded input never matched a provider that also takes an evidence plan | The recorded digest now decides which of the two it was given |
| A run's own input was reported missing | It is now read from the run's first operation, and only its admitted digest accepts it |
| A platform provider had no declaration or callers | New projects now show both |
| A saved estate fixture was refused with "No expected outcome" | Its own assertions now say which outcome it expects |
| A review line named a press that no longer exists | The scenario now says to change the name in the provider table |
| The circuit vanished once a step called one provider several times | The run is now read as its admission names it, as a kept run already was |
| Resume said only `CAPABILITY_NOT_FOUND` | It now names the operation and the provider it blocks |

The platform provider and saved fixture cases use [the project as staging kept it](../maintenance/evidence/2026-12-30/estate-conversion/provider-port.json.gz).

### Prepare what Transform starts from, December 30

Transform's first step needs a conversion candidate: the code as SEJ, a feature for each action, and both kept by digest. Nothing in the product made one, so every newly imported repository stopped there. [Prepare a conversion candidate](../../live-circuit/circuit/agent/frontend/data/interface/prepare-conversion-candidate.v1.feature) now does.

- **One circuit decides.** It is written from the feature's rules. It says what is read, what counts as an action, how each feature is worded and why a press stops. No model writes any of it.
- **The browser's part is code.** [`conversion-candidate.js`](../../live-circuit/circuit/agent/js/conversion-candidate.js) answers the circuit's three providers for the signed-in engineer and saves its answer.
- **The cases are recorded runs.** Eight of the 9 scenarios have one. `not-kept` has none, because no document has failed to read back.
- **It is a project of its own** in Project code, and isn't declared in the estate.

[What a Transform press does now](../transform-agent/README.md#what-a-press-does-now) has the repositories it was tried on and what is still open.

### Place every step of the code, December 30

Transform finishes only when each step belongs to an action, and nothing in the product made that decision. [Place every step of the code](../../live-circuit/circuit/agent/frontend/data/interface/place-code-steps.v1.feature) now does.

- **One circuit decides.** It says what to try, what each case showed, where each step belongs and why a step stays open. The published `transform-resolve-action-set` judges the explanations of each action. No model is asked.
- **The browser's part is code.** [`step-decisions.js`](../../live-circuit/circuit/agent/js/step-decisions.js) opens a fresh frame for each case, answers the circuit's three providers and saves its answer.
- **The page changed in three places.** [`page.js`](../../live-circuit/circuit/retirement/agent/js/page.js) places the steps after it reads the code, keeps the result on screen while Transform runs, and hands both tools the same way to run and save.
- **The cases are recorded runs.** Ten of the 11 scenarios have one. `not-kept` has none, because no document has failed to read back.
- **It is a project of its own** in Project code, and isn't declared in the estate.

### Take a real dialog through Transform, December 30

fpa-score's reconnect dialog stopped at every stage. It now ends `TRANSFORMED`, with all 125 steps placed. Four features gained the scenarios that got it there:

| Feature | What it now says |
| --- | --- |
| [Start a project](../../live-circuit/circuit/agent/frontend/data/interface/start-project.v1.feature) | An import brings the markup a script is named for |
| [Prepare a conversion candidate](../../live-circuit/circuit/agent/frontend/data/interface/prepare-conversion-candidate.v1.feature) | A name the code never declares is read from the page |
| [Place every step of the code](../../live-circuit/circuit/agent/frontend/data/interface/place-code-steps.v1.feature) | Each value is tried, from each state the page can reach, and what the code asks for is recorded |
| [Page project](page-project.feature) | The frame opens on the page's own markup, runs its dialog and its events, and answers for a library it doesn't hold |

[What a Transform press does now](../transform-agent/README.md#what-a-press-does-now) has the run and what is still open.

### Keep my place, from its scenarios, December 30

One circuit written from [Keep my place while I work in a project](../../live-circuit/circuit/agent/frontend/data/interface/work-in-project.v1.feature) decides where a project stands. It is asked when an engineer opens a project's address, goes back, changes the theme, opens or closes the agent, moves a window, or presses something that needs a command. It decides what is read, whether the press goes on, whether the windows are put back or kept, and what is said when something stands in the way. The page has 32 fewer circuits.

- **Five ways in became one.** Opening, Back, the theme, the agent's window and a waiting press each had their own code in `page.js`. Each now asks the circuit.
- **The browser's part is code.** [`project-place.js`](../../live-circuit/circuit/agent/js/project-place.js) answers the circuit's providers. It is 359 lines, and `page.js` is 289 shorter, so the client has 70 more lines of JavaScript, 48 of them code. Reading a saved project and laying out its workspace moved there as they were. They serve View a project file, Run page and Start a project. [Open a saved project](#open-a-saved-project-from-its-scenarios-december-30) has since taken their decisions.
- **Two lines that did nothing are gone.** Assembly and Rules each fill their window, yet each showed a line to drag at its lower edge. Dragging it kept a size and moved nothing. Only the agent's window holds two panels, the evidence above the conversation, and only it now shows the line.
- **The page tool keeps the line map right.** When a change rewrote the first line of a range, the map still named the old one. It now names the line as it reads.
- **The cases are recorded runs.** Ten were made in the signed-in app on staging, for eight of the 10 scenarios.

| Scenario | What the signed-in app did | Case |
| --- | --- | --- |
| Open a project at its address | The bars stood while the project was held unread. It opened in Rules, as the address said, and sent nothing. | 2 |
| See why something could not be read | The read was answered 503 in the test's own tab. The page named `ESTATE_UNREACHABLE` and showed no project. | 1 |
| See why a project's workspace couldn't be opened | A kept layout was damaged in the test's own tab. The page said why, what is safe and that nothing waits to be saved. Try again opened it once the layout was put back. | 2 |
| Go back to the view I came from | Back went from Assembly to Rules and read nothing again. Between projects, Back and Forward opened the right one. | 1 |
| Change the theme without losing my place | An edit, its selection and its scroll position stayed, and so did what was typed in the running application's request. Nothing was sent. | 1 |
| Find the windows where I left them | A hidden window was still hidden when the project opened again. | 1 |
| Resize the panels inside a window | The evidence went from 440 to 330 pixels and kept that size when the project opened again. | None: the shared splitter does it, not the circuit |
| Open and close the agent from the shell | The window opened and closed, and what was said was there when it opened again. In Build, the Inspector came and went the same way. | 1 |
| Wait for a command that isn't published | Save layout, coverage, generated fixtures and a language view each named the command they wait for and started nothing. | 1 |
| See an answer that differs from the one expected | Not tried: the catalogue publishes none of the commands these presses send. | None |

A layout damaged on the device stops every project from opening there until it is cleared, and Try again can't clear it. The page has always done this. It is not fixed here.

### Open a saved project, from its scenarios, December 30

One circuit written from [Open a saved project](../../live-circuit/circuit/agent/frontend/data/interface/open-saved-project.v1.feature) decides what is read of a project, what it opens as, and what is said when it can't open. Two functions in [`project-place.js`](../../live-circuit/circuit/agent/js/project-place.js) made those decisions, passing a half-filled record between them.

- **The page keeps its 410 circuits.** These decisions were in a module the page imports, so this circuit takes the place of JavaScript, not of the page's circuits.
- **The client's JavaScript barely shrank.** The module went from 359 lines to 335, and from 244 lines of code to 242. What is left reads, sets out and draws.
- **An unread repository is named.** A project whose attached repository couldn't be read used to open without those files. It now names the project and the code.
- **An unknown project is named.** An address with a project that isn't in the engineer's list used to show only the list. The page now says so above it.
- **Nothing else changed on screen.** The project list and 33 projects were opened with this code and with the released code. The text and the controls were the same in every one. One estate project's notes arrived in another order.
- **The page tool keeps its backend links.** Replacing a range dropped its links to sfx-api's features. A range that still holds the same function now keeps them. No earlier replacement had lost any.
- **The cases are recorded runs.** Sixteen were made in the signed-in app on staging, for 11 of the 12 scenarios.

| Scenario | What the signed-in app did | Case |
| --- | --- | --- |
| Choose a project when the address names none | The projects were listed. When the test's own tab answered the list with 503, the page named `ESTATE_UNREACHABLE`. | 2 |
| Open a project as it was last kept | A line typed while saving was blocked still stood when the project opened again. With one damaged change added in the test's tab, the page named that file and opened the others. | 1 |
| Open an imported repository with my changes over it | An imported repository opened with its changes. None of the 130 projects has an attached repository, so that read was tried only by naming one that doesn't exist. The page said `HTTP_404`. | 1 |
| Open a project the moment I make it | A new empty project opened in 2 seconds, before it was saved. | 1 |
| Be told when a project isn't among mine | The page said so, with the projects listed below. | 1 |
| See why a project's changes couldn't be read | The read was answered 503, then with another project's changes, in the test's tab. The page named the project and the code both times. | 1 |
| Open a built project in Build | Twelve opened in Build. One that keeps only its name opened ready for its first feature. | 2 |
| Open the estate capabilities a project keeps | Kept capabilities opened. Nine files of a project that only names its capabilities were read from the estate. One with Build's manifest opened in Build. | 3 |
| Open the application made from a run | A project made from a run with a user interface opened with the application beside Build. With a feature added in the test's tab, the feature opened instead. | 1 |
| Open the last transformation of these files | The transformed circuits opened. With the run answered 503 in the test's tab, the saved feature opened and the page named the code. | 2 |
| Open the feature Transform saved | The feature opened beside the files. With its index damaged in the test's tab, the page said why beside Transform. | 1 |
| See why a project couldn't be set out | Not reached. Seven damaged files were tried in the test's tab, and the project opened each time. | None |

### Keep the list of projects short, from its scenarios, December 30

The account had 135 projects in one flat list. Checks and tries had each made their own: 24 were test projects made while the page was being converted. Four new features keep the list short, and two that existed grew. [How to use them](../coding-agent/projects/README.md#keep-the-list-of-projects-short) is one table.

| Feature | What it decides | Cases |
| --- | --- | --- |
| [Find a project](../../live-circuit/circuit/agent/frontend/data/interface/find-project.v1.feature) | The groups, their order, what a search holds, and which projects are like the one being named | 9, for 7 of 7 scenarios |
| [Find my projects as I left them](../../live-circuit/circuit/agent/frontend/data/interface/hold-project-list.v1.feature) | Reading what was said of the projects, putting it over the list, and keeping a change | 8, for 6 of 6 |
| [Arrange projects](../../live-circuit/circuit/agent/frontend/data/interface/arrange-projects.v1.feature) | Archive, restore, rename, and keep as work or tests, for one project or several | 7, for 8 of 8 |
| [Try a change in a draft](../../live-circuit/circuit/agent/frontend/data/interface/try-draft.v1.feature) | Starting a draft, keeping it, dropping it, and what happens when its project moved on | 9, for 7 of 7 |
| [Start a project](../../live-circuit/circuit/agent/frontend/data/interface/start-project.v1.feature) | It now keeps what the project starts from, whether it is a test and who made it, and opens an agent's matching test instead of making another | 2 scenarios more |
| [Open a saved project](../../live-circuit/circuit/agent/frontend/data/interface/open-saved-project.v1.feature) | It now opens a draft as its project, with the draft's changes over it | 1 scenario more |

- **A draft is a project that names its project.** It opens as that project, so nothing in the files that names the project goes stale. Only what it saves goes to the draft. Keep writes the changed files to the project and archives the draft.
- **Nothing is overwritten unseen.** A draft records the digest of the files it started from. If the project changed since, Keep names the files it would replace and writes none until it is told to.
- **The page has 422 circuits, 12 more.** The four circuits decide. Two new modules read, draw and press for them: [`project-list.js`](../../live-circuit/circuit/agent/js/project-list.js), 236 lines, and [`project-draft.js`](../../live-circuit/circuit/agent/js/project-draft.js), 126.
- **A space can be typed in a project's name.** The page took the key as a press on the field. That was an older fault.

**Tried live.** The first release waited for two catalogue revisions, and its cases came from a rehearsal. An estate capability, [`keep-project-list`](../maintenance/keep-project-list-2026-12-30.md), keeps those facts now, so no revision is needed. Every press was then made for real in the signed-in app on staging: eight projects kept as tests in one press, one archived and taken back, a rename and its return, 16 archived at once, and drafts tried, kept, dropped, taken back and held when their project had moved on. The cases are those runs, replayed on the frontend kernel with only test projects in them. Where a case needs a state its run didn't reach, one answer of that run is replaced: a list or its changes unread, a refusal, a change still on its way, and a draft that changed nothing. The unread state and its recovery were also seen live.

### Keep and open a project's versions, from its scenarios, December 30

MongoDB keeps whole versions of a project beside its saves. [The release record](../maintenance/project-versions-2026-12-30.md) has the capabilities, the providers and the runs.

| Feature | What it decides | Cases |
| --- | --- | --- |
| [Keep and open my project's versions](../../live-circuit/circuit/agent/frontend/data/interface/hold-project-versions.v1.feature) | When a version is kept, which files are sent, what is tried again, and what opens | 14, for 9 of 9 scenarios |
| [Find my projects as I left them](../../live-circuit/circuit/agent/frontend/data/interface/hold-project-list.v1.feature) | It now keeps each change with its own project | 8, for 6 of 6 |

- **The page has 426 circuits, 4 more.** The new circuit decides. [`project-versions.js`](../../live-circuit/circuit/agent/js/project-versions.js) reads, runs, draws and presses for it, in 197 lines.
- **Thirteen of the 14 cases are runs of the page on staging.** *Moved again* is the kernel's run on an answer MongoDB gave, because two devices can't be made to collide at will.
- **A version waits for every save.** The first try kept one while a second edit was still being saved. The pause now starts again with each save.
- **A fixture is named once.** The tool that records a case listed its name twice under the scenario. It no longer does, and five features were cleaned.

### See what uses a contract, from its scenarios, December 30

An engineer sees what a change to a contract reaches before making it. [The release record](../maintenance/contract-uses-2026-12-30.md) has the capabilities, the providers and the runs.

| Feature | What it decides | Cases |
| --- | --- | --- |
| [Find which circuits use each contract](../../live-circuit/circuit/agent/frontend/data/interface/relate-project-files.v1.feature) | Each use of a contract in a project's files, with the line that says it, and what the files leave open | 8, for 5 of 5 scenarios |
| [Review a contract before I change it](../../live-circuit/circuit/agent/frontend/data/interface/review-contract.v1.feature) | Which circuits, callers and fixtures a change reaches, and which other projects to read | 13, for 11 of 11 |

- **The page has 429 circuits, 3 more.** The two new circuits decide. [`contract-uses.js`](../../live-circuit/circuit/agent/js/contract-uses.js) reads, runs, draws and presses for them, in 220 lines.
- **Twenty of the 21 cases are runs in the app on staging.** *MongoDB doesn't answer* is the kernel's run on the answer the provider gave without a database.
- **Nothing found is never "none".** A project whose uses aren't kept is read as it is saved. One that can't be read is counted as not known.
- **What is found is shown as it is found.** The first try showed nothing until all 125 other projects were read.

### Release a project, from its scenarios, December 30

An engineer sends a whole release on two presses. [The record](../maintenance/release-project-2026-12-30.md) says how it was proved.

| Feature | What it decides | Cases |
| --- | --- | --- |
| [Release my project to the estate](../../live-circuit/circuit/agent/frontend/data/interface/release-project.v1.feature) | Which changes a release makes, their order, what already stands, and when to stop | 23, for 12 of 12 scenarios |
| [Prepare a capability's declaration from its saved feature](../../live-circuit/circuit/agent/frontend/data/interface/prepare-capability-declaration.feature) | The declaration, its selection and its feature. It moved here from the page tools, because the page now calls it | 8, for 5 of 5 |

- **The page has 431 circuits, 2 more.** The new circuit decides. [`project-release.js`](../../live-circuit/circuit/agent/js/project-release.js) reads, runs, draws and presses for it, in 197 lines.
- **Every case is a turn of a release that was made.** The changes, runs and digests come from kept receipts. Nothing in them was typed.

### Prove a feature's cases in the app, from its scenarios, December 31

An engineer runs and records a feature's cases in the app without a script. [The record](../maintenance/prove-cases-live-2026-12-31.md) says how it was proved.

| Feature | What it decides | Cases |
| --- | --- | --- |
| [Prove my feature's cases in the live app](../../live-circuit/circuit/agent/frontend/data/interface/prove-cases-live.v1.feature) | How each press is read, which case is next, what it came to, and whether its run is kept | 10, for 9 of 9 scenarios |
| [Keep a run as a case of its feature](../../live-circuit/circuit/agent/frontend/data/interface/keep-run-as-case.v1.feature) | It can now replace a case. It moved here from the page tools, because the page now calls it | 6, for 6 of 7 |
| [View a project's file](../../live-circuit/circuit/agent/frontend/data/interface/view-project-file.v1.feature) | Compile now saves what an earlier save left on the device, then compiles | 1 scenario more, with 2 cases |
| [Release my project to the estate](../../live-circuit/circuit/agent/frontend/data/interface/release-project.v1.feature) | It now saves what was left before it reads or sends anything | 1 scenario more, with 2 cases |

- **The page has 434 circuits, 3 more.** The two circuits decide. [`live-cases.js`](../../live-circuit/circuit/agent/js/live-cases.js), [`app-frame.js`](../../live-circuit/circuit/agent/js/app-frame.js) and [`feature-cases.js`](../../live-circuit/circuit/agent/js/feature-cases.js) read, press and draw for them, in 278 lines.
- **A press starts the clock when it is made.** The first try counted from when it began to look for the button, and took a run that an earlier press had started.
- **A run can be heard as it starts.** `kernel/js/open-sej.js` tells `sejAsks` each run that begins, as it already told `sejRan` each one that ends.

### Build, register and check what changed, from their scenarios, December 31

Three steps that were done by hand for every feature are now one press each. [The record](../maintenance/build-register-check-2026-12-31.md)
says how they were proved and what they save.

| Feature | What it decides | Cases |
| --- | --- | --- |
| [Build every project I changed](../../live-circuit/circuit/agent/frontend/data/interface/build-projects.v1.feature) | Which project is next, what is pressed in it, what it came to, and when to stop | 19, for 11 of 11 scenarios |
| [Register a feature from its own text](../../tools/page-circuits/features/register-feature.v1.feature) | Every schema, experience contract, list and record, written from the feature, and which lines it still needs | 6, for 6 of 6 |
| [Check only what changed](../../tools/page-circuits/features/check-what-changed.v1.feature) | Which cases and checks a change reaches, and which failures are new | 10, for 9 of 9 |

- **The page has 436 circuits, 2 more.** The new circuit decides. [`project-builds.js`](../../live-circuit/circuit/agent/js/project-builds.js) reads,
  runs, draws and presses for it, in 194 lines. The other two circuits are page tools, and the page doesn't load them.
- **One frame opens a project and presses in it, for both tools that do.** [`app-frame.js`](../../live-circuit/circuit/agent/js/app-frame.js)
  served **Live cases** first. It now also takes a list of presses that one circuit chose, and stops when a run says to.
- **Thirty-four of the 35 cases are runs**, in the signed-in app on staging or in a checkout. *The estate stops answering while the second is
  saved* is the kernel's run on the answers a real build got, because its rule was repaired after that build.
- **A new feature is registered before another module imports its module.** The page's served files are checked on each start, and
  a module that isn't listed stops every tool.
