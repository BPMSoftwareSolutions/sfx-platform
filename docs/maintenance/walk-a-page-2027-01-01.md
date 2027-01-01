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

## How this gets built, and where

**In the web app, on the Project code page, the way a software engineer works.** Walk A Page is
opened as a project in the Project code IDE, its circuit is changed there, and it is run from there
with inputs typed into the live circuit. This is not work for a background process or an agent
running headlessly somewhere — the whole point of the capability is that a person can watch it.

Two things follow that are easy to get backwards.

**Temporary scripts to walk the page are fine while this is being built.** An engineer fixing the
Walk A Page project in the app needs to get to its screens, and a script that presses for them is
an ordinary tool of the repair, the same as a person clicking. What `AGENTS.md` forbids is a
*finished* step, fixture, hand-off or declaration that depends on one. The goal is exactly that the
capability comes to replace those temporary scripts, so using one to reach the place where it is
retired is not a contradiction.

**The browser is very likely the engineer's own.** Because the engineer must see the walk happen,
what realizes a browser for `sfx-application-walk` is not obviously something the runtime kernel
conjures off to one side. It is more likely the browser already open in front of the person,
reached through Project code's live circuit. That reading is to be tested before any new dependency
is declared.

## What it replaces

Thirteen drivers written in `C:\Temp` over this work, 29,994 bytes, with three duplicate pairs.
**They were deleted on 1 January 2027**, and none is left. Every one of them imported `stagingToken`
and `openClient` from this repository's own [`tools/frontend-kernel/page/client.mjs`](../../tools/frontend-kernel/page/client.mjs),
which opens the signed-in application and is what every in-repo driver uses. That is the durable
part, and it is already kept, so nothing durable went with them.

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

The circuit in Project code covers pressing and reading. Three more clauses retire the rest: **fill a
named field with given text**, **keep a screenshot of the screen**, and **read back a named file's
text**. They belong in the same capability, as presses and reads already do. They are
[written in the repository](#the-three-clauses), and aren't in the project yet.

## Where it is

The project holds the canonical feature and its compiled SEJ. Six scenarios, six fixtures, reaching
all five outcomes: `WALKED`, `NOT_OFFERED`, `NOT_READY`, `REFUSED`, `UNAVAILABLE`. **Fixtures hold · 6 of 6.**

![Six of six fixtures hold](evidence/2027-01-01/walk-a-page-fixtures-6-of-6.png)

| File | What it is |
| --- | --- |
| [walk-a-page.feature](evidence/2027-01-01/walk-a-page.feature) | The canonical feature: 6 scenarios, 6 fixtures |
| [walk-a-page.sej.json](evidence/2027-01-01/walk-a-page.sej.json) | Its compiled circuit: steps `asked → walked → answer` |

`sfx-application-walk-port.v1` is named by the circuit's `walked` step, and the Live preview reports
the capability **Ready**.

**Declared and run on 1 January 2027.** `walk-a-page` is declared in the estate through the
governed `capability-from-dsl` change the installed CLI submits, from
[walk-a-page.capability](../../tools/estate-changes/walk-a-page/walk-a-page.capability), whose step
expressions are taken verbatim from the compiled circuit the fixtures proved. Receipt `COMMITTED`,
document digest `sha256:2f497b0014a3925feccd7c5aca4dcbf227f6739f64f4218527e15f0871042c67`.

The circuit runs end to end in the estate, and run `61687d33` names the provider of every step:

| Operation | Ran for | Provider observed |
| --- | --- | --- |
| `walk-a-page.asked` | 15.6 ms | `sda-semantic-value-graph-provider.v1` |
| `walk-a-page.walked` | 2.0 ms | `sfx-application-walk` |
| `walk-a-page.answer` | 28.7 ms | `sda-semantic-value-graph-provider.v1` |

**The walk port has a provider, and it answers:**

```json
{answered:false,ready:false,at:null,opened:null,steps:[],code:WALK_BROWSER_NOT_REALIZED}
```

That is the provider's own code, in the shape the `walked` step expects, and it is the same class of
answer as the Postgres reader's `POSTGRES_CREDENTIAL_ABSENT`: the provider executes on the kernel,
and the thing it needs is not there. Naming `providerId` and a `dependency` of
`sidefx:dependencies/sfx-application-walk` on the binding did not change it.

**A correction, and why it matters.** An earlier revision of this record said nothing stood behind
the port. That was wrong. The first declaration bound the walk step with `config: {expression}`,
which is what a *transformation* takes; a port binding carries no expression. The estate bound it as
an expression cell, never resolved the port's provider, and the empty provider slot in that trace was
read here as proof of absence. It was proof of a malformed binding. The estate's engine was never a
constraint either: it compiled `find`, `let` and `map` into real mechanics on the first try.

**What is missing is one thing: a browser realized for `sfx-application-walk`.** The SDA runtime
kernel realizes a declared dependency in memory inside its own boundary, and a browser is a binary
rather than a library, so it cannot be declared in the way `cpython-wheel-memory-v1` realizes a
Python wheel. Settling that is the whole of what remains.

## The three clauses

The [canonical feature](../../tools/page-circuits/features/walk-a-page.feature) now holds them, with its
[circuit](../../tools/page-circuits/walk-a-page.sej.json), [request](../../tools/page-circuits/contracts/walk-a-page-request.v1.schema.json)
and [result](../../tools/page-circuits/contracts/walk-a-page-result.v1.schema.json) written from it by rule. The two files
above are the earlier revision, as Project code held it.

A name alone in `presses` is still a control to press. Anything else says what it does:

| Step | What it asks for | When it counts as made |
| --- | --- | --- |
| `{"does":"fill","name":"…","text":"…"}` | Put the text in the named field | The field holds exactly that text |
| `{"does":"picture"}` | A picture of the screen as it stands | The picture came back in the answer |
| `{"does":"read","name":"…"}` | The text of the named file | The text came back in the answer |

- Pictures and text come back in the answer. No file is written.
- A step that wasn't made ends the walk at `NOT_OFFERED`, and is named. The earlier rules answered `WALKED` when the port made
  one press of two. Now every step asked for must come back.
- A fill with no field or no text, or a read with no file, is `REFUSED` before the page is opened, and `why` says what to name.

| Scenarios | Cases | What they rest on |
| --- | --- | --- |
| The first six | 6 hold | Answers written for the port with the feature. The port has not run, so none was recorded from a walk |
| `step-says-too-little` | 2 hold | Real runs on the frontend kernel, which never reach the port |
| `fill-field`, `take-picture`, `read-file`, `step-not-made` | None, so not proven | Each needs the port's answer from a real walk |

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
7. **An engineer sees it walk.** Walk A Page is opened in the Project code IDE, custom inputs are
   typed into its live circuit, it is run from there, and the person watches a page actually being
   walked. This is the acceptance that matters: until someone has seen it, none of the rest counts.

## What the estate holds, read on 1 January 2027

`sfx-application-walk-port.v1` **is declared**, and this is the first time its declaration was read.
`read-declared-identities` answered `READ` against a catalogue of 924 capabilities:

| What | Value |
| --- | --- |
| Namespace | `sidefx:platform-capabilities` |
| Capability version | `5273365` |
| Definition digest | `sha256:622448f021fadc4673aaed365a95596ac06f20ee6bd1c64515c7b4e2f3bfecc8` |
| Feature | `sfx-application-walk-port.v1` |
| Scenarios | none: `scenarioCount` 0, `rootScenarioCount` 0 |

Its user story, as the estate holds it:

> **a project owner** — Open a page of the application at its own address, wait for the control that
> says the screen is up, and press each named control in order → the controls the screen offered and
> the words it showed after each press.

Two things follow. The port is real, so the circuit's binding is not a name for nothing. And the port
as declared **covers pressing only**: its story says nothing of filling a field, taking a picture or
reading a file, so the three clauses the feature now holds reach past what the port was declared to do.

`convert-estate-capabilities` read it beside `sfx-postgres-statement-port.v1` and
`sda-authority-transformation-port.v1` and answered `PARTLY_CONVERTED`, naming the same gap for the
walk port and the Postgres port:

> `NO_SCENARIO` — It is a provider port. It has no scenario to run.

`sda-authority-transformation-port.v1` converted whole, with a feature naming its provider
(`scenario_kernel.adapters.SemanticTransformationEngine`) and its mechanics (`event-port-invocation`,
`authority-driven-transformation`). Neither of the other two carries a feature, and the graph of each
holds no mechanic and no port binding.

### The reads that were tried

| Read | Answer |
| --- | --- |
| `read-declared-identities` on the port | `READ`, the row above |
| `read-declared-identities` on `sidefx:providers` | `NO_MATCH`: it lists capabilities, not providers |
| `convert-estate-capabilities` on three ports | `PARTLY_CONVERTED`, `NO_SCENARIO` for the two ports |
| `read-capability-details` on the port | `NOT_FOUND` — and also for `sql-database-reader`, `sda-authority-transformation-port.v1` and `sfx-postgres-statement-port.v1`, which are all declared, so this reading answers `NOT_FOUND` where it cannot read, and settles nothing |
| `capability observe sfx-application-walk-port.v1` | `CELL_EXECUTION_FAILED: ADMISSION_INVALID` — a port with no scenario admits no run, which is the same wall stated another way |
| `sql-database-reader` on `sfx-estate-database`, even `SELECT 1` | *Exception has been thrown by the target of an invocation* — runs `30f8aa12`, `d8abde8b`, `40ba6822`. Not pursued; these reads are separate from this capability |

## How its cases stand

The repository's revision of the feature was run on the frontend kernel through
`check-what-changed` (`since a05cd86f`), which ran every case the change reaches:

```
status HELD · walked 8 cases, 0 failed
```

Eight cases hold across seven scenarios. `fill-field`, `take-picture`, `read-file` and
`step-not-made` still have none, and each needs the port's answer from a real walk. The cases of the
first six were written with the feature, not recorded from a walk, so they show the rules hold, not
that the port does.

**The checks did not run here.** `tools/page-circuits/reads.mjs` imports `registerHooks` from
`node:module` to note what each check reads. The Node on this machine's path is v20.19.0, which does
not export it, so all 233 checks answer the same `SyntaxError` whatever the change. This is the
machine, not the change: `registerHooks` arrived in Node 22.15.

## What isn't established

- **What the walk port's provider answers, or whether it has one.** Its declaration is read now, and
  the reading shows a capability with no scenario, no feature, and no mechanic in its graph. Nothing
  read here shows a provider behind it, and nothing read here shows there is none: no read reached
  the estate's provider bindings. This matters more than the rest, because the declaration of
  Walk A Page has to say what `answer` makes of `walked`, and that cannot be written until what
  `walked` answers is known.
- **Whether the SDA runtime kernel can walk a page at all.** Its conformant languages are Node,
  Python, C# and Java, and a declared dependency is realized in memory within the kernel's boundary.
  A browser is not a library. Whether a provider of this port drives a browser somewhere else, or
  does not exist, is the open question above, and it is the one to settle before declaring.
- **Whether the declaration can carry the feature's rules.** Deciding that every step was made means
  reading each step of `presses` in turn. The estate expression forms this repository has used are
  `literal`, `path`, `object`, `if`, `equals`, `structural-equals`, `type`, `refuse`, `parse-json`,
  `let`, `length`, `json-canonical`, `includes` and `array`; none of them reads a list item by item,
  and iteration appears instead as the operation kind `for-each`. That is a census of what has been
  used here, not of what the engine offers, and it was not read from the engine.

## What is left

1. **Realize a browser for `sfx-application-walk`** — the one real blocker, and the thing the
   opening of this record never named. **Try the engineer's own browser first**, by running the
   capability from Project code's live circuit rather than headlessly through the CLI, which is how
   every run below was made. A provider that has to be watched is unlikely to want a browser the
   person cannot see.
2. **Fix the terminal wiring:** the run returns the walk step's answer rather than `answer`'s
   `walk-a-page-result.v1`.
3. **Fixtures for the four scenarios that have none** — `fill-field`, `take-picture`, `read-file`
   and `step-not-made`. Each needs a real walk, so each waits on 1.

### Why 1 could not just be done

The provider is there and it runs. What it needs is not, and it could not be supplied from here.

| Tried | Answer |
| --- | --- |
| Run the declared capability (`32105836`, `61687d33`) | `{"answered":false,"ready":false,"at":null,"opened":null,"steps":[],"code":"WALK_BROWSER_NOT_REALIZED"}` |
| Name `providerId: sfx-application-walk` and `dependency: sidefx:dependencies/sfx-application-walk` on the binding, redeclare (`COMMITTED`, digest `2f497b00…`) and run again | The same code, unchanged |
| Search every platform capability for a browser — all 124 in `sidefx:platform-capabilities`, paged | The only match for walk/browser/chromium/playwright/driver is `sfx-application-walk-port.v1` itself |
| `read-declared-identities` on `sidefx:dependencies` | `NO_MATCH` — it lists capabilities only (925), so the dependency catalogue cannot be enumerated with it |
| `read-declared-identities` on `sidefx:providers` | `NO_MATCH`, same reason |
| `sql-database-reader` on `sfx-estate-database`, to read the catalogue directly — even `SELECT 1` | *Exception has been thrown by the target of an invocation*, runs `30f8aa12`, `d8abde8b`, `40ba6822` |

The code names what is missing, no declared dependency visible from here realizes it, and no
available read lists the dependencies to find one. Guessing a name was tried once and changed
nothing.

**One surface has not been tried, and it is the one this record now calls for.** Every run above was
made headlessly, with `sfx-api capability observe` from the command line, with no browser anywhere
near it. The capability has never been run from Project code's live circuit, in the web app, with a
person watching. If what realizes the browser is the engineer's own session, that is the only place
it could have worked, and `WALK_BROWSER_NOT_REALIZED` is the right answer to a request sent from a
place with no browser in it.

Above that sits a design question this record cannot settle. The SDA runtime kernel realizes a
declared dependency **in memory** inside its own boundary, and a browser is a binary rather than a
library, so it cannot be declared the way `cpython-wheel-memory-v1` realizes a Python wheel, and the
product contract forbids reaching it by a kernel or image change. Either something that already has
a browser and the person's session hosts this provider, or a dependency exists that realizes one and
is not visible from here.

### Why 2 is open

`walk-a-page.answer` runs, on `sda-semantic-value-graph-provider.v1`, with
`outcomeContractId: walk-a-page-result.v1` and `outcomeVariant: VALUE` — and the caller is still
handed the walk step's raw answer. The scenario's terminal is not taking `answer`'s value.

### Why 3 waits

`check-what-changed` ran every case the feature reaches on the frontend kernel: **`HELD`, 8 cases,
0 failed**, across seven scenarios. The other four declare no fixture. A fixture is a real kernel
execution with only its data mocked, and the data for these four *is* the port's answer, so they
cannot be written honestly before 1. The six that exist were written with the feature rather than
recorded from a walk, which is the same gap in milder form.

### Two wrong turns, recorded so they are not repeated

Not every delay was the estate's. These two were this work's own, and together they cost most of
the time:

- A first declaration bound the walk step with `config: {expression}`, which is what a
  *transformation* takes; a port binding carries `providerId` and `dependency` and no expression.
  The estate bound it as an expression cell, never resolved the port's provider, and the empty
  `providerProfileId` in that trace was read as proof the port had none. It was proof of a malformed
  binding. Correcting the shape made `sfx-application-walk` appear at once.
- `read-capability-details` answers `NOT_FOUND` for capabilities that plainly exist, including
  `sql-database-reader`, `sda-authority-transformation-port.v1` and
  `sfx-postgres-statement-port.v1`. It is not evidence of absence. `read-declared-identities` is the
  read that works.
