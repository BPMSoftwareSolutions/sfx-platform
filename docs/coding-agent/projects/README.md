# Projects in the catalogue

## Keep the list of projects short

A project is for a piece of work. A try, a check or a variant of that work isn't a new project.

| You want to | Do this in Project code |
| --- | --- |
| Go back to something | Type part of its name, or its repository, above the list. The latest changed is first in each group. |
| Start something | Type its name or its repository in **New project**. Projects like it show under the field, ready to open. |
| Start in your own language | Choose Java, C#, Node or Python in **New project**. A small project is written for you and opens on its main file. It stands under *In your own language*. [What works there today](../../frontend-kernel/own-language.md). |
| Try a change | Open the project and press **Try in a draft**. **Keep** puts the changed files in the project. **Drop** archives the draft and leaves the project as it was. |
| Check that something works | Choose **Test projects** under *Keep it with*. Use one test project for each kind of check, and change it in place. |
| Clear the list | Press **Select**, tick the projects, then **Archive**. **Undo** takes it back. An archived project still opens at its address, and its runs stay. |

An agent opens Project code at `/circuit/agent?frontend=project&by=agent`. What it creates there is a test unless it says
otherwise. If a test project already starts from the same thing, **Create** opens that one and makes nothing.
A test project moves to *Archived* after seven days without a change. Searching still finds it, and changing it brings it back.

The features decide all of this: [find a project](../../../live-circuit/circuit/agent/frontend/data/interface/find-project.v1.feature),
[find my projects as I left them](../../../live-circuit/circuit/agent/frontend/data/interface/hold-project-list.v1.feature),
[arrange projects](../../../live-circuit/circuit/agent/frontend/data/interface/arrange-projects.v1.feature),
[try a change in a draft](../../../live-circuit/circuit/agent/frontend/data/interface/try-draft.v1.feature) and
[start a project](../../../live-circuit/circuit/agent/frontend/data/interface/start-project.v1.feature).

**Where it is kept.** The projects themselves come from the API catalogue's list, which is unchanged. What you say about
them (a name, archived or not, work or test, what one started from, what it is a draft of) is kept with each project in
MongoDB by the estate capability `arrange-my-projects`. Each change is one run of yours, and its answer is your whole list as
MongoDB read it back. The page reads the newest answer on every device.
[The release record](../../maintenance/project-versions-2026-12-30.md) has the declaration, the receipts and the checks.

- If what you said can't be read, every project is still listed. The list says so, and nothing is sent until
  **Read it again** succeeds.
- Changes made on one device are kept one after another. A change writes only what it names, so two devices changing the
  list in the same moment both keep theirs.

## Go back to an earlier version

Your saves work as they did. When they are confirmed and you pause for 15 seconds, the project is also kept whole as a
version in MongoDB. The project's bar says which version it stands at.

| You want to | Do this in the open project |
| --- | --- |
| See the versions | Press the version in the bar. The newest are listed with their times. Nothing runs. |
| Go back to one | Press **Open** beside it. The files that differ are saved in your project as they were. If what you have now is in no version, it is kept as one first. |
| Come back | Press **Undo**. |
| Keep a version that failed | Press **Keep it now**. Your saves were never at risk: a version is kept beside them. |

- Opening a version runs nothing in it.
- Keeping one takes about half a minute, in the background. Opening one takes about a minute.
- A version kept on one device is listed on every device where you sign in.

[The feature](../../../live-circuit/circuit/agent/frontend/data/interface/hold-project-versions.v1.feature) decides what is kept,
sent and opened.

## See what uses a contract

**Contracts** in the open project's bar lists each contract its circuits take or return. It is read from the project's
features, circuits, fixtures and bindings as they are saved. Nothing runs.

| You want to | Do this in the open project |
| --- | --- |
| See what a change would reach | Press the contract. You see the circuits that take or return it, the ones that reach it through a call, and the fixtures to run again. |
| Check where it is said | Press **Takes it**, **Returns it** or a fixture. The file opens at that line. |
| Look beyond this project | Press **In my other projects**. This starts one run, and reads the projects whose uses aren't kept yet. |

- When a contract has two different definitions, the list says so, and each one opens.
- **Not known** names what the files leave open, such as a call that is chosen while it runs. More could use a contract
  than the list shows.
- Each version you keep holds its uses, so your other projects are found without reading their files again.

[What the files say](../../../live-circuit/circuit/agent/frontend/data/interface/relate-project-files.v1.feature) and
[what is shown](../../../live-circuit/circuit/agent/frontend/data/interface/review-contract.v1.feature) are the two features behind it.

## Release a project to the estate

**Release** in the open project's bar sends what the project changed to the estate. It is for a capability or provider that has
an owner and an ID already agreed. The first press runs the cases and lists the changes. It sends nothing.

| You want to | Do this in the open project |
| --- | --- |
| See what would be sent | Press **See the changes**. Each change is listed in order, with the press that sends it. One that is already applied opens its run. |
| Publish | Press **Publish**. Each change is sent in its own run. Nothing that runs now changes. |
| Make the estate use it | Press **Activate**. What the estate runs is read back, and you see what it replaced. |
| Go on after a stop | Press **Look again**. Only the changes that weren't applied are left to send. |
| Write the record | Press **Copy the receipts**. You get a table with each change, its run and its digest. |

- An edit whose save was lost is saved first. If it still can't be saved, nothing is sent.
- Nothing is sent when a case fails, when the project has no case, or when an input reaches no outcome.
- When something you didn't release stands under the ID, you are told, and nothing is sent. **Release over it** lists the
  changes that would replace it.
- The first look on a device takes about 45 seconds, because it reads your earlier runs. Later looks take 2 to 14 seconds.
- A circuit that calls a provider can't be released this way yet. The window says so.

[The feature](../../../live-circuit/circuit/agent/frontend/data/interface/release-project.v1.feature) decides what is sent, in what
order, and when it stops.

## Prove a feature's cases in the app

**Live cases** in the open project's bar runs each case the feature names in the app itself, on your test projects, and records what
happened. You write no script. It works for a feature whose circuit the app runs.

Say how each case is reached on a line under its scenario's cases, in the words on the screen:

```gherkin
    Examples: the fixtures that prove it
      | fixture                |
      | A project with no case |
    # A project with no case: in Start check · empty, press Release, then See the changes
```

| You want to | Do this in the open project |
| --- | --- |
| Run them all | Press **Run**. Each test project opens in the window, each press is made, and you see what each case came to. |
| Record a case you only named | Press **Run**, or **Run it** beside the case. The run is played again on the kernel, then kept in the feature. |
| Record a case again | Press **Record it**. The case is run once more, and the new run takes the place of the old one. |
| End it | Press **Stop**. |

What can be pressed, joined by `, then `:

| Write | What it does |
| --- | --- |
| `Release` | Presses the button, tab or link that says so |
| `Run it beside One case alone` | Presses the one that stands nearest those words, where several say the same |
| `add “text” to a field`, `type “text” in a field` | Writes in the field with that name. An open file is named by its path. |
| `wait for Saved` | Waits until those words show |
| `lose the next send-agent-message` | Drops the next call to that capability, as a lost connection would |

- The run your feature's circuit makes of the last press is the case. After a last wait, it is the last run that ended before those
  words showed.
- Each press is really made. A case that saves, publishes or activates does so. Only projects under **Test projects** are opened.
- A run that names a project of yours that isn't a test is shown, and isn't recorded.
- A case that ends otherwise shows both outcomes. Your feature keeps its case until you press **Record it**.
- A case takes about 10 seconds, most of it to open the test project.

[The feature](../../../live-circuit/circuit/agent/frontend/data/interface/prove-cases-live.v1.feature) decides which case is next and what
it came to. [Keep a run as a case](../../../live-circuit/circuit/agent/frontend/data/interface/keep-run-as-case.v1.feature) decides
whether its run is kept. [How it was proved](../../maintenance/prove-cases-live-2026-12-31.md).

## Build every project you changed

In **Project code**, one press over the list saves, compiles, binds and runs the cases of each project you changed, and checks that
every input reaches an outcome. Each project is opened beside the list, and every press in it is really made.

| You want to | Do this |
| --- | --- |
| Build what changed | Press **Build what changed**. Projects that are built already, and those never built, are only counted. |
| Build some of them, or one never built | Press **Select**, choose them, then **Build**. |
| Bring features from your computer | Press **Build features from files** and choose the `.feature` files. Each goes to the project that holds that feature. A feature no project holds gets a project of its own, named by its title. |
| End it | Press **Stop**. The projects still waiting are left as they were. |

Each row says how many cases hold, how long it took, and links the compile run. When something is wrong, it says what: the compiler's
own words, the first case that doesn't hold, the provider the estate doesn't declare, or the press it stopped at.

- A project has changed when its files differ from the ones its cases last ran on, or its feature from the one it last compiled.
- A file that says what its project already holds and has built is left alone.
- When two projects hold the same feature, neither is changed. Archive the one you don't need.
- A feature that can't compile is refused before anything is opened. So is one with a scenario that names no provider, because the
  estate's compiler ends on it without a reason.
- A compile run that ends without an answer is compiled once more.
- The first press on a device reads every project made as new software, three at a time. With about 100 projects, that takes some
  minutes. After that, only a project saved since is read again, which takes seconds.
- A project takes 20 to 30 seconds when only its cases have to run, and 60 to 110 seconds when the estate compiles it.

[The feature](../../../live-circuit/circuit/agent/frontend/data/interface/build-projects.v1.feature) decides which project is next, what is
pressed and what it came to. [How it was proved](../../maintenance/build-register-check-2026-12-31.md).

## How projects were first kept

On staging the hosted browser created project `1d7b39e8-2d1d-07ff-6089-b8947369382a` in generation
46 and opened its page. A later list read included that ID. A project name need not be unique.
The clients use the creation run ID even when the stream arrives before admission returns.

The browser sent a question in run `5ea7a228-8320-7c33-174a-a6d792b779a9`. The browser session
returned to sign-in while waiting. A fresh read found [the conversation](https://sidefx-web-staging.azurewebsites.net/circuit/agent?conversation=0cfeffdc-60c1-4eab-8d2d-1162870bfe53)
in the project with one completed turn, 43 lines and 11 pins. The browser removed it in run
`4c06c005-4510-11fc-6495-d15f6c9b6123`. The list then returned null for its project. Desktop moved it
back in `e6ed37e7-4afa-c08e-4c53-871471470478`. The next list named the original project again.
These checks used only the new conversation. They cover stored membership across clients.

The identity database already retains each caller's completed command runs. The creation run's ID identifies
a project. A successful arrangement with a project name and colour creates one. An ordinary arrangement
with a conversation ID moves that conversation. A move whose project is null removes it. Renames and
pin changes do not reset membership.

[The revisions](steps.mjs) take the current **Revise its steps** JSON and return the edited steps. Pass
the command ID and the parsed array to `projectSteps`. Review each result in the catalogue. The five
commands work together.

- `arrange-agent-conversation` retains a creation occurrence and preserves the existing arrangement checks.
- `send-agent-message` and `read-code-into-circuit` retain the opening project on a successful occurrence.
- `list-agent-conversations` selects creations for the authenticated caller and applies the most recent
  explicit move, including removal, over the opening project.
- `follow-agent-conversations` sends project and membership changes with the existing cursor. The
  [statement](../follow-agent-conversations/follow-agent-conversations.sql) also names code conversations.

The stream revision checks the previous statement digest to avoid replacing another edit. If it changed,
compare the current declaration with the SQL before merging. Repository holdings and circuit group
revisions still require their own source evidence.

Verify with a new project, a new conversation in it, a move out, a move back and a fresh list in the other
client. The [read checks](../verify-catalogue.mjs) accept `--project` and `--conversation`. They admit no runs.
