# Build, register and check what changed

**31 December 2026 · Project code**

Three steps of making a feature were done by hand: building its project, writing what the repository keeps of it, and choosing which checks to run. Each is now one press.

## What each feature came to

| Feature | Its scenarios | Compiled in | Cases held in Project code |
| --- | --- | --- | --- |
| [Check only what my change reaches](../../tools/page-circuits/features/check-what-changed.v1.feature) | 9 of 9 have a case | [126bcd04](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=126bcd04-0afa-8ba6-bbfa-84574a9501ab) | 10 of 10, in [its project](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=9cfa4042-354e-f9ea-049e-e9a9d32b13fe&view=assembly) |
| [Register a feature from its own text](../../tools/page-circuits/features/register-feature.v1.feature) | 6 of 6 have a case | [ba97bc42](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=ba97bc42-7d9c-bbcd-6672-805415c8fd03) | 6 of 6, in [its project](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=969d18b6-6b6d-2c4a-9c1f-2155e838d48c&view=assembly) |
| [Build every project I changed](../../live-circuit/circuit/agent/frontend/data/interface/build-projects.v1.feature) | 11 of 11 have a case | [b8206054](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=b8206054-48dd-a026-6ddd-adb984d4c8fb) | 19 of 19, in [its project](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=cc0f1a0e-6ca2-198c-a7a2-82176909ff0d&view=assembly) |

## What decides what

| Part | What it does |
| --- | --- |
| [build-projects.v1.feature](../../live-circuit/circuit/agent/frontend/data/interface/build-projects.v1.feature) | Says which projects changed, which is next, what is pressed in it and what it came to |
| [project-builds.js](../../live-circuit/circuit/agent/js/project-builds.js) | Reads what each project kept, runs the circuit and draws the rows. It decides nothing |
| [app-frame.js](../../live-circuit/circuit/agent/js/app-frame.js) | Opens the project in a frame and makes each press. **Live cases** uses it too |
| [register-feature.v1.feature](../../tools/page-circuits/features/register-feature.v1.feature) | Works out every schema, experience contract, list and record from the feature's own text |
| [check-what-changed.v1.feature](../../tools/page-circuits/features/check-what-changed.v1.feature) | Says which cases and checks a change reaches, and which failures are new |
| [registering.mjs](../../tools/page-circuits/registering.mjs), [checks.mjs](../../tools/page-circuits/checks.mjs), [reads.mjs](../../tools/page-circuits/reads.mjs) | Read and write the checkout, run each check and note the files it opened |

None of the three is declared in the estate. The API catalogue, the API host and the runtime kernel are unchanged.

## What each saves

| Step | By hand, in the release phase | With the tool |
| --- | --- | --- |
| Save, compile, bind, run the cases and check coverage | About 20 presses and scripts, 28 minutes for the phase | One press. 70 to 125 seconds for each project the estate compiles, 20 to 35 seconds when only its cases run |
| Write the schemas, the contract, the registry, the lists and the record | About seven files edited by hand for each feature | One press, less than ten seconds |
| Choose and run the checks | The whole suite, or a guess at which matter | One press. 13 changed tool files reached 22 of 233 checks, in less than four minutes. A change to `page.js` reached 182, in 15 minutes |

The 28 minutes include reading results and fixing what failed. The time for one press doesn't, so the two aren't a like-for-like
comparison. The next feature built from start to end will say what the phase takes now.

## What the first uses found

- **A scenario that names no provider ends the estate's compiler without a reason.** The build now refuses it before anything is sent, and
  names the line.
- **A compile run can end without an answer.** It is compiled once more by itself.
- **A project whose last save failed can't be built.** The build presses *Keep now* first.
- **An operation of the API catalogue can't be bound.** The estate doesn't declare it, because the page calls it itself. The first build of
  *Build every project I changed* stopped there. The circuit now asks the catalogue's index, and binds only what the estate declares.
- **An Examples table has one column.** The estate's compiler refuses two, with *Close the table row and match its header*.
- **A change to a contract reached too few checks.** A feature that gets a contract from a provider wasn't counted. It is now.
- **The checks named a feature that held.** Six cases of *Release my project* check a value inside a list, which the first version couldn't read.
- **A build said "Doesn't compile" when only saving had failed.** Staging answered 502 as the second of two projects was saved. The row now
  says it stopped, and why. Pressing again built only that one.
- **The record named an older compile run.** The rule took the last one kept, and a project keeps the newest first.
- **A repaired failure that came back was called known.** The record kept every failure an earlier commit had, even once its check had
  held. Breaking the check again then read as HELD. A failure the check has been seen without since is no longer the commit's, and the run
  that shows it is the case *A repaired failure, broken again*.

## What they don't do

- Building presses what a person would press, so a project takes as long as its compile run in the estate.
- The first press on a device reads every project made as new software. With about 100 projects, that takes some minutes.
- Three of the projects on staging can't be read in 30 seconds. They are named, and the rest go on.
- Registering can't write the schema of what a provider answers until the feature has a recorded case.
- Checking knows what a check reads only after it has run once in that checkout. A file no check opened is reached by none.
- It lists what already failed in the last commit as known. When this was made, that was 39 tests in 19 files. Three were repaired with it.
  A full run then counted 54 in 25 files. They were repaired at their causes the same day, and one is left: CAT-PAGES in
  `tools/slo/capability-catalogue.test.mjs`. The API catalogue page reads every document at once, because the read of one document by its
  digest (`read-document`) isn't published. The [capability catalogue contract](../sla/capability-catalogue.md) keeps that check red until the page stops.
- A change to `page.js` still runs most of the slow checks, because most of them open the page.
- Several checks run at once, so one that waits on a clock can fail on a busy machine. The last run named one such check. Alone, it held.
- A project takes one feature. One that holds several is not built.
