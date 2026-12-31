# Prove my feature's cases live, from Project code

**31 December 2026 · Project code · `prove-cases-live.v1`**

[How to use it](../coding-agent/projects/README.md#prove-a-features-cases-in-the-app) ·
[Prove Cases Live](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=cf706189-d030-7887-a5eb-6b713dd784fe&view=assembly) ·
[Keep a run as a case](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=de38977b-eaba-7649-2602-0bec46899311&view=assembly)

Until now, proving a case live meant writing a script to press the app, reading what it caught, and keeping the run by hand.
**Live cases** does this in the open project. The feature says how each case is reached. The app opens the test project in a frame of
itself, makes each press, takes the run the feature's circuit made, and records it.

It is a circuit of the page. Nothing was declared in the estate for it, and the API catalogue, the API host and the runtime kernel are
unchanged.

## What decides what

| Part | What it does |
| --- | --- |
| [prove-cases-live.v1.feature](../../live-circuit/circuit/agent/frontend/data/interface/prove-cases-live.v1.feature) | Reads each press, chooses the next case, says what it came to and whether its run is kept |
| [keep-run-as-case.v1.feature](../../live-circuit/circuit/agent/frontend/data/interface/keep-run-as-case.v1.feature) | Plays the run again on the kernel and keeps it, or says why not. It moved here from the page tools, and can now replace a case of the same name |
| [app-frame.js](../../live-circuit/circuit/agent/js/app-frame.js) | Opens the project and presses. It decides nothing |
| [live-cases.js](../../live-circuit/circuit/agent/js/live-cases.js), [feature-cases.js](../../live-circuit/circuit/agent/js/feature-cases.js) | Draw the window, and read and write the feature's text |

The line that says how a case is reached is a comment. The page's compiler and `compile-gherkin` both pass over it, so the compiled
circuit is the same with it or without it. An extra column in the Examples table was tried first. `compile-gherkin` refuses it, because
a scenario's table has one column.

## The tool recorded its own cases

Its ten cases, for nine of nine scenarios, are runs of the tool in the signed-in app on staging, with the new page served to one tab. It opened *Start check · cases*,
pressed its own window there, and that window opened another test project in turn. Nine were recorded by the tool. The tenth names a
project that isn't a test, so the tool refused to record it, as it should. That run was kept from a checkout.

| Feature | Compiled in | Cases held in Project code |
| --- | --- | --- |
| prove-cases-live.v1 | [e633429c](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=e633429c-ca10-dbf8-41d5-07d7776daf5b) | 10 of 10 |
| keep-run-as-case.v1 | [8d5f333a](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=8d5f333a-8bac-54e0-43df-e33bd87aa807) | 6 of 6, for 6 of 7 scenarios. *A run that holds a credential* has no case |

## The first cases it proved for others

| Feature | Case | Pressed in the app | Came to | Time |
| --- | --- | --- | --- | --- |
| Release my project | A project with no case | Release, then See the changes | Holds | 9 seconds |
| [View a project's file](../../live-circuit/circuit/agent/frontend/data/interface/view-project-file.v1.feature) | What was left is saved first | One save lost, then Compile feature | Holds | 77 seconds, with a real compile in the estate |
| View a project's file | What was left still can't be saved | Two saves lost, then Compile feature | Holds | 14 seconds |
| Release my project | What was left is saved before a release | One save lost, then See the changes | Recorded | 28 seconds |
| Release my project | What was left still can't be saved | Two saves lost, then See the changes | Recorded | 13 seconds |

The two for **Compile feature** prove its repair of the same day. After a save that never reached the project, Compile used to stop and
ask for a save. It now saves what was left first, then compiles. If that save fails too, it says so and compiles nothing. **Release**
had the same fault. This tool found it, when one of its own cases stopped on a project whose save had been lost. It is repaired the same way.

## What it doesn't do

- It presses only a feature whose circuit the app runs. A capability the estate runs is tried in Maintenance.
- It presses inside the project, not in the list of projects beside it.
- 22 of the 25 cases of *Release my project* don't say how they are reached. Most of them publish or activate.
- It waits up to 20 seconds for a button once the app is quiet, and up to three minutes for a run to end.
- A case that needs an answer the estate gives rarely, such as MongoDB not answering, can only be reached by losing the call.
