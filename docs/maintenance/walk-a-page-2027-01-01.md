# Walk A Page, and shared tools in SEJ

**1 January 2027 · Project code · in progress**

[Walk A Page](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=840bb551-0fac-035b-dd37-f6b532c1f794&view=assembly)

Driving the signed-in application is something every piece of work here needs, and every piece of work
here has written its own script for it. Those scripts live in a temp folder, are never reviewed, never
shared and never kept. `AGENTS.md` already says what to do instead: *"If a tool is missing, build its
project or name the gap. Never fill the gap with a script."*

**Walk A Page** is that tool, as a shared SEJ capability: open one address, wait for the control that
says the screen is up, press each named control in order, and read back the controls the screen then
offers and the words it shows. It reads and presses; it decides nothing and keeps nothing.

## What it replaces

Thirteen drivers written in `C:\Temp` over this work, about 30 KB, with three duplicate pairs.

| Script | What it does | Covered by |
| --- | --- | --- |
| `pg-controls.mjs` | Lists the page's visible controls with their words | Walk A Page |
| `pg-probe.mjs` | Reports the page's editable surfaces | Walk A Page |
| `pg-text.mjs` | Reads the words of one element chosen by selector | Walk A Page |
| `pg-panel.mjs` | Reads one named panel's words | Walk A Page |
| `pg-prove.mjs` | Opens a project's IDE and reports what it finds | Walk A Page |
| `pg-new.mjs`, `pg-new-project.mjs` | Create a project the way a person does | Walk A Page (presses only) |
| `pg-feature.mjs`, `pg-write-feature.mjs` | Put a feature in the editor and compile it | needs *fill a named field* |
| `pg-live.mjs` | Sends one real request through Live preview | needs *fill a named field* |
| `pg-shot.mjs` | Keeps a screenshot after each press | needs *keep a screenshot* |
| `pg-grab.mjs`, `pg-files.mjs` | Write out the text a named file shows | needs *read a named file* |

Walk A Page as it stands covers pressing and reading. Three more clauses retire the rest: **fill a
named field with given text**, **keep a screenshot of the screen**, and **read back a named file's
text**. They belong in the same capability, as presses and reads already do.

## Where it is

The project holds the canonical feature and its compiled SEJ. Six scenarios, six fixtures, reaching
all five outcomes: `WALKED`, `NOT_OFFERED`, `NOT_READY`, `REFUSED`, `UNAVAILABLE`. **Fixtures hold · 6 of 6.**

![Six of six fixtures hold](evidence/2027-01-01/walk-a-page-fixtures-6-of-6.png)

| File | What it is |
| --- | --- |
| [walk-a-page.feature](evidence/2027-01-01/walk-a-page.feature) | The canonical feature: 6 scenarios, 6 fixtures |
| [walk-a-page.sej.json](evidence/2027-01-01/walk-a-page.sej.json) | Its compiled circuit: steps `asked → walked → answer` |

`sfx-application-walk-port.v1` is declared in the estate and bound in the circuit, and the Live
preview reports the capability **Ready**.

## What a live request shows

The circuit is executable, and answers. A request with `settle: 6000` is refused by its own contract —
*"Check settle · is above 180"* — because `settle` is seconds, bounded 1–180. A well-formed request
then reaches the estate port and stops there:

![A live request through Walk A Page](evidence/2027-01-01/walk-a-page-live-request.png)

> sfx-application-walk-port.v1 is an estate port, and a port runs only inside a published capability.
> Publish this circuit, then send it the request.

So the request contract holds, the first step runs in the page, and only the step that calls the
estate port waits on the capability being declared. This is the same wall
[the PostgreSQL reader meets](postgres-migration-2027-01-01.md), and it has the same answer: declare
the capability through the admitted change kind `capability-authoring`.

## How it is verified

1. **Every outcome is reached by a fixture**, and every fixture holds in Project code.
2. **A live run ends in a declared outcome**, read on its own circuit in Run analysis, with the
   provider observed.
3. **It walks a real screen.** A run against a known page returns the controls that page offers and
   the words it shows, and those agree with what the page shows when opened by hand.
4. **A control that is not there is named.** A run naming a control the screen does not offer returns
   `NOT_OFFERED` with that control and the controls the screen did offer.
5. **The thirteen drivers are deleted**, and the work that used them uses the capability instead.
6. **It keeps nothing and decides nothing.** No run writes a file, a project or a declaration.

## What is left

1. Add the three clauses — fill a named field, keep a screenshot, read a named file — to the
   canonical feature, with a fixture for each outcome.
2. Declare the capability with its operations through `capability-authoring`.
3. Delete the thirteen drivers and move the work onto the capability.
