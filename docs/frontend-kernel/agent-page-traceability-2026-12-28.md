# The coding agent's page.js: contracts, sides and scenarios

**Audit record · December 28, 2026, brought up to date December 29.** Read at commit `0a231893`. No code was changed.

[`page.js`](../../live-circuit/circuit/agent/js/page.js) is 4,246 lines. It was 624 on December 11. This record says who depends on it, what it depends on, which parts are really backend work, and which Gherkin scenario each line serves. It is the groundwork for deciding whether to convert it to SEJ.

## What it found

- **It is two pages in one file.** Lines 1–745 are the conversation. The rest is Frontend kernel and Project code. One address parameter, `frontend`, chooses between them.
- **All of it runs in the browser, and 29% of it does work that has to hold after the tab closes.** Saving a project is the main case.
- **64% of the lines serve a canonical scenario.** Most of the rest is the conversation, which has no experience contract or canonical feature in this repository. [What isn't linked](#what-isnt-linked) lists it all.
- **The links live in the line map, not in the code.** Nothing checks them, so new code can arrive without a scenario and nobody is told.
- **327 lines belong to the project screen used before December 22.** From the code, no normal path opens it. This was not checked in the running app.
- **It can't be converted as it stands.** The rule reader writes no circuit from it: 439 places are left as code and 47 dependencies are unresolved.

## Every line, by what covers it

| Covered by | Lines | Share |
| --- | ---: | ---: |
| A canonical scenario of Project code | 2,725 | 64.2% |
| Nothing. Each line has a scenario proposed below. | 531 | 12.5% |
| The older project screen | 327 | 7.7% |
| A draft feature under `docs/` only | 260 | 6.1% |
| Shared plumbing, covered through what calls it | 246 | 5.8% |
| sfx-api's feature only, as the provider | 157 | 3.7% |

The [line map](agent-page-traceability-2026-12-28/map.json) holds 171 ranges. Each line is in exactly one, and every scenario it names was found in its feature file. Each range also names the functions it stands in, so it can be found again after the lines move.

The links are a reading of the code against the scenarios. They don't show that a scenario is fulfilled; the [fulfillment gate](../fulfillment/README.md) decides that. Inside the file, only eight places name a feature, and five of them name a scenario. No default test runs `page.js`. The contracts' `implementation` and `proof` links all name the modules it calls.

## What isn't linked

### The conversation: 581 lines

All of lines 1–745 except the shared plumbing and one line that opens the agent on a project. sfx-api's feature covers what the backend answers for 157 of them. Nothing canonical covers what the page does. The [proposed feature](../coding-agent/converse-with-agent.v1.feature) has a scenario for every part.

### Project code and Frontend kernel: 107 lines

| Behavior | Where | Lines | Proposed scenario |
| --- | --- | ---: | --- |
| Waits when a command isn't published | `catalogueListed`, `readServed`, `needPress` | 38 | `wait-for-command` |
| Adds a script brought from a conversation and saves it | `frontendRead`, `edits` | 36 | `take-script-to-project` |
| Keeps the window arrangement on this device | `keptLayout`, `keepLayout`, `frontendRead` | 11 | `keep-arrangement` |
| Goes back through a project's views | the `popstate` listener | 6 | `walk-back` |
| Opens and closes the agent on a project | `docked`, `showProject`, `projectPress` | 5 | `agent-window` |
| Shows where the catalogue's answer differs from the page's prediction | `needPress` | 4 | `answer-differs` |
| Downloads the report as Markdown | `projectPress` | 2 | `download-report` |
| Names the release the app was built from | `frontendRead` | 2 | `see-release` |
| Redraws when the theme changes | the `theme` listener | 2 | `change-theme` |
| Converts new and changed files | `frontendAction` | 1 | `convert-changed` |

One of the agent's five lines, in `projectPress`, answers a press that no window of a project draws.

### Drafts only: 260 lines

| Behavior | Where | Draft |
| --- | --- | --- |
| Converting a file by rule, and learning from a run | `convertCode`, `learnFromRun` | [Repair](repair-transitions.feature), [page initialization](page-initialization.feature), [schema conversion](schema-conversion.feature) |
| Inspecting a conversion | `readKept`, `pickSource`, `reviewPress`, `frontendClick`, part of `frontendAction` | [Inspection](inspect-conversion.feature) |
| Reusing a saved page when a library is imported | `savedPage` in `importGithub` | [Page project](page-project.feature) |
| Resizing the panels inside a window | `frameProject` | [Page project](page-project.feature) |

The first two rows would take scenario ids and consumer contracts beside [Convert the console's own files to SEJ](../../live-circuit/circuit/agent/frontend/data/interface/convert-console-files.v1.feature).

## Upstream: who depends on it

| Consumer | What it takes |
| --- | --- |
| [`agent.html`](../../live-circuit/circuit/agent.html), in the browser and the desktop | The whole page |
| [`project-capture.js`](../../live-circuit/circuit/agent/project-capture.js) | `showProject`, the file's only export |
| [Project code's experience contract](../../live-circuit/circuit/agent/frontend/data/resolution/experience-contract.json): 9 features | What `ide-js`, `sej-editor` and `invocation-join` promise, which this file carries out |
| [Run and report behavior](../../live-circuit/circuit/agent/frontend/data/project-behavior.json) | Running the page, requests, reports and replays |
| [Coding agent](../../live-circuit/circuit/api-catalogue/data/consumers/coding-agent.json) and [frontend kernel](../../live-circuit/circuit/api-catalogue/data/consumers/frontend-kernel.json) in the API catalogue | Use cases and needs, not Gherkin |

The conversation is missing from this list. Its only Gherkin is `features/coding-agent-conversations.feature` in sfx-api, which describes what the backend answers.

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

The commands are listed in [`commands.json`](../../live-circuit/circuit/agent/data/commands.json). Answers are held to the schemas in [`agent/contracts`](../../live-circuit/circuit/agent/contracts/) as they arrive.

## Frontend and backend

| Side | Lines | Share |
| --- | ---: | ---: |
| Screen: draws, or turns a press into what is shown | 1,224 | 28.8% |
| Browser: storage, frames, files, the address, timers | 622 | 14.6% |
| Calls: asks a capability and shows its answer | 1,052 | 24.8% |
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

## Proposed scenarios

These cover the 531 lines nothing covers, and the page's side of the 157 only sfx-api covers. All are proposals. None joins an experience contract until the owner approves it. [Convert the console's own files to SEJ](../../live-circuit/circuit/agent/frontend/data/interface/convert-console-files.v1.feature) was proposed here too. It was registered on December 28 and now counts as canonical.

- [Work with SideFX's agent in a conversation](../coding-agent/converse-with-agent.v1.feature): 25 scenarios.
- Nine more belong to features that already exist:

```gherkin
  # Build software from a new SEJ project
  @scenario:wait-for-command @providers:ide-js
  Scenario: Wait for a command that isn't published
    Given the catalogue doesn't publish a command a press needs
    When the engineer presses it
    Then Build names the missing command and starts nothing
    And the same press works once the command is published

  @scenario:answer-differs @providers:verify-circuit-coverage,ide-js
  Scenario: See an answer that differs from the one Build expected
    Given Build worked out what a press should answer
    When the catalogue's capability answers something else
    Then Build shows the observed answer beside the expected one, each with its contract
    And the project stays as it was before the press

  # Arrange the windows of the workspace
  @scenario:keep-arrangement @providers:workspace-layout-js
  Scenario: Find the windows where I left them
    Given the engineer arranged the windows of a project
    When the engineer opens a project again on this device
    Then every window stands where it was left

  @scenario:agent-window @providers:workspace-layout-js
  Scenario: Open and close the agent from the shell
    Given a project is open in the workspace
    When the engineer presses Agent in the shell
    Then the agent's window joins the workspace where the layout keeps it
    And a project in Build shows its Inspector there instead
    And pressing Agent again takes the window away and keeps what was said

  # Read a project file as SEJ JSON or as a circuit
  @scenario:walk-back @providers:ide-js
  Scenario: Go back to the view I came from
    Given the engineer moved from one view of a project to another
    When the engineer presses Back in the browser
    Then the earlier view opens on the project as it stands, and nothing runs

  @scenario:change-theme @providers:ide-js
  Scenario: Change the theme without losing my place
    Given I am editing a project or using its running application
    When I choose the Dark or Light theme
    Then the project is drawn in that theme
    And my edits, my selection and the running application stay as they were
    And nothing runs and nothing is saved

  # Build and run the software from a source run
  @scenario:download-report @providers:ide-js
  Scenario: Keep a copy of the report I am reading
    Given the report for my ticker is open
    When I press Download Markdown
    Then I get a Markdown file named after the ticker
    And it holds the report exactly as the provider delivered it
    And the download sends no request
    And a report with missing or changed content offers no download

  # Convert the console's own files to SEJ
  @scenario:convert-changed @providers:frontend-kernel-js,read-sej-conversion,parse-frontend-syntax,keep-sej-conversion
  Scenario: Convert only the files that are new or changed
    Given some files have no kept conversion, or changed after theirs was kept
    When the engineer presses Convert new and changed
    Then the agent converts only those files and keeps each one
    And a partial conversion of an unchanged file is left as it is
    And the button counts those files, and goes away when there are none

  @scenario:see-release @providers:frontend-kernel-js
  Scenario: See which release the SEJ documents came from
    Given the app holds installed SEJ documents
    When the engineer opens Files
    Then the list names the app's release beside the number of documents
    And an app that can't name its release shows the number alone
```

Two of these don't hold in Build today: `wait-for-command` and `answer-differs`. The page records the notice and opens the Inspector, but the Inspector never draws it, so the press seems to do nothing. The same notices are drawn in the agent's window in Transform and Verify. This was seen by drawing each view from the design's data, not in the running app. The gap is in `dock` in [`resolution-view.js`](../../live-circuit/circuit/agent/js/resolution-view.js), not in `page.js`.

## The older project screen

Since December 22 every project opens in the new experience. The older screen's state is dropped as a project opens, so its editor, playback, drawings and file dropping have nothing to act on. The one path left is an error while a project opens.

Two things still describe it: [page-project.feature](page-project.feature) and the [panel check](../../tools/frontend-kernel/page/project-panels.mjs). No canonical scenario covers saving a named drawing or dropping files on a project. The owner decides whether each is retired or written into a canonical feature.

## Converting it

Convert it by responsibility, never whole. The [migration rules](../implementation-skills/frontend-kernel/README.md) still hold: parity in the browser, and fixtures that reach every outcome.

| Responsibility | Lines | Of which process |
| --- | ---: | ---: |
| Project screen: open, draw, edit, debug, arrange | 757 | 79 |
| The verbs and their providers | 676 | 424 |
| Conversation | 591 | 36 |
| Console files and inspection | 574 | 183 |
| Running a page, requests and reports | 509 | 0 |
| Older project screen | 327 | 120 |
| New project | 318 | 179 |
| Saving | 248 | 216 |
| Shared | 246 | 0 |

1. Decide on the older screen, so nobody converts code that is about to go.
2. Approve or correct the proposed scenarios, so every part has a contract to be converted against.
3. Declare the project save that names its revision, then move the page's several saves onto it.
4. Split the file by the responsibilities above, each behind its scenarios.
5. Convert the modules it imports first. Of its 47 unresolved dependencies, 45 are files that are themselves incomplete.
6. Convert each part as its dependencies close.
