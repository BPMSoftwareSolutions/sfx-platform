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

**The browser was thought to be the engineer's own, and that has now been tried.** Because the
engineer must see the walk happen, it seemed likely that what realizes a browser for
`sfx-application-walk` is the one already open in front of the person, reached through Project
code's live circuit, rather than something the runtime kernel conjures off to one side. The project
was opened, a request typed into Live preview and sent. The app refused it in its own words:

> `sfx-application-walk-port.v1` is an estate port, and a port runs only inside a published
> capability. Publish this circuit, then send it the request.

That is a declared rule, not a gap:
[`run-page.v1.feature`](../../live-circuit/circuit/agent/frontend/data/interface/run-page.v1.feature)
refuses any step whose kind is `platform`. Live preview runs a project's SEJ on the frontend kernel
in the page; an estate port runs in the estate. So the engineer's own browser is not reached this
way, and the reading is closed. What remains is either a provider hosted where a browser and the
person's session already are, or a frontend-kernel host for what only a browser can do — and those
are different answers, not two names for one.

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

The `walked` step named the estate port `sfx-application-walk-port.v1` then, and Live preview
reported the capability **Ready**. It names the frontend kernel's `walk` host now; the section
[The walked step, wired](#the-walked-step-wired) records the change and what it cost.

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

## The browser is named, not fixed

The walk had no say in where it happened, and the only answer anyone got back,
`WALK_BROWSER_NOT_REALIZED`, was folded into `UNAVAILABLE` as though the application had not
answered. Which browser a walk happens in is now the engineer's to name, in the request:

| `browser` | What it asks for |
| --- | --- |
| `mine` | The browser already open in front of me. Left out, this is what it means. |
| `fresh` | One the walk opens for itself, with nobody watching. |
| `desktop` | The installed desktop client. |

A name the walk does not know is refused in plain words before the page is opened — *Name the
browser as mine, fresh or desktop.* A browser that cannot be had where the walk was asked from is
its own outcome, **`NO_BROWSER`**, no longer silence from the application. The answer carries
`browser`, which was asked for, and `ranIn`, which the walk ran in where it says so.

Three steps of the scene carry it: walking in the browser I name, saying when it is not here, and
refusing one it does not know.

The four artifacts are written from one another rather than kept in step by hand: the circuit from
the feature by rule (`press.mjs --write`), both contract schemas from the circuit, and the estate
declaration from both. Declared at capability version `5273375`, document
`sha256:4855c5d3…`, source `sha256:11b59915…`.

The walk step receives the ask step's output — the trace shows the edge
`…walk-a-page.asked:1 → cell:mechanic:walk-a-page.walked`, admitted — so the browser reaches the
provider already resolved, with `mine` filled in where the caller left it out. The declaration
carries no expression on that step, and does not need one.

## The fourteenth host

Live preview refuses an estate port, the SDA runtime kernel realizes a declared dependency in memory
and a browser is a binary, and the SFX platform owns the browser. One answer is left, and the
frontend kernel already names the shape of it: **host providers for what only a browser can do**.
There were thirteen. There are now fourteen.

| | |
| --- | --- |
| Declared | `kernel/data/kernel.json`, `walk`, with its request and answer contracts |
| Written | `kernel/js/hosts.js`, beside `embody`, `address`, `exchange`, `clock` and `timer` |
| Profiled | `sej/data/kernels.json`, `node-page/walk`, entry `kernel/js/hosts.js#walk` |

It opens one page of **this application** in a window beside the one the person is in, waits for the
control that says the screen is up, presses and fills in the order named, and reads back the
controls the screen then offers and the words it shows. Same origin only, because another origin is
not this application and its document cannot be read. Only the browser the page is already in: asked
for `fresh` or `desktop` it answers `WALK_BROWSER_NOT_REALIZED`, which is true rather than silent.
It keeps nothing — the window is closed when the walk ends.

**Proved in a real browser, 1 January 2027**, on this checkout's own web image at a local gateway
against api-staging, by a press a person made:

```
answered true · ready true · code null · ranIn mine
  press act:new-project            offered true   859 controls read back
  fill  input:project              offered true   the field held "Walked by the host"
  picture                          offered false  "A page cannot take a picture of another page."
```

**Two of the walk's clauses a page cannot keep.** A page can neither picture another page nor read a
file from the person's disk; both want a browser driven from outside it. The host names each in
plain words rather than failing quietly, and the walk stops there as it stops at any step the screen
does not offer. The picture mattered for an engineer away from the machine; here the person is
watching, which is what the picture was for.

**What changing it costs, recorded because it is not obvious.** Every converted module pins the
digest of `kernel/js/hosts.js`, so one edit to that file made 26 documents stale at once — and
every tool that would re-prove them imports `web-assets.mjs`, which refuses to load while they are
stale. The way through is to re-pin from the file's own digest, then run
`tools/frontend-kernel/parity.mjs`, which proves every module in a real Chrome and records the
digest it proved against; the pin is only honest once that run agrees with it. It did:
`sha256:3db01fb8…`, Chromium 159, both modules *same* on their current revisions, then
`sources.mjs` and `fixtures.mjs` clean, 44 kernel tests and 23 frontend deploy tests passing.

## The walked step, wired

The host existed and nothing called it. `walked` still asked the estate for a browser the estate
has not got. One row of the canonical feature moved, and the circuit was written from it again:

| | Was | Is |
| --- | --- | --- |
| provider | `sfx-application-walk-port.v1` | `walk` |
| kind | `platform` | `host` |
| spec | `sfx-application-walk-port.v1` | `kernel/data/kernel.json#walk` |

Eleven `@providers` tags moved with it, and
[`press.mjs --write walk-a-page`](../../tools/page-circuits/press.mjs) wrote
[the circuit](../../tools/page-circuits/walk-a-page.sej.json) again: two lines, the step's
`"provider"`. Nothing else changed — the `#@map` rows already sent the host exactly what its
declared request takes, and `answer`'s rules already read exactly what its declared answer gives.

**The whole circuit ran in a real browser, 1 January 2027**, on this checkout's own web image at a
local gateway against api-staging: `runSource` on the frontend kernel, `asked` and `answer` worked
out by the circuit's own rules, `walked` answered by `hostsOf(document).walk`, and nothing mocked.

```
called: [{"step":"walked","provider":"walk"}]
outcome: WALKED
  asked:  value
  walked: call walk · request holds [] · answer holds []
  answer: value
status WALKED · browser mine · ranIn mine · at …/circuit/agent?frontend=project
  press act:new-project     offered true   863 controls
  fill  input:project       offered true   the field held "Walked by the circuit"
  press act:cancel-project  offered true   859 controls
```

`request holds []` and `answer holds []` are the kernel's own words for *this call matched the
contracts the host declares*. The call is bound by declaration, not by a name the page happens to
know.

A first run of the same circuit named a field the screen does not offer and ended `NOT_OFFERED`,
with the 863 controls it did offer. That is the capability working, not failing.

**One fixture had to change, and the reason is the point.** The `NO_BROWSER` case asked for
`browser: "mine"` and answered `WALK_BROWSER_NOT_REALIZED`, because the estate port said that to
every request. The host does not: `mine` is the one browser a page has, so the host walks in it.
What the host cannot have is `fresh` or `desktop`. The case is now
**A browser this place has not got**, `browser: "fresh"`, and its answer is copied from the circuit
run that gave it — `outcome: NO_BROWSER`, `ranIn: null`, nothing pressed.

**Two fixtures could not be recorded from these runs.** A real walk of Project code reads back that
screen's 863 controls, and most of them are the person's own projects by id. A fixture is
committed, so `browser-i-name` and `fill-field` still wait — not on a browser now, but on a screen
of this application that holds none of the person's data.

**The estate's copy is now behind the feature.** `walk-a-page` is published in the estate and still
binds `sfx-application-walk`, so every caller outside a browser still gets `NO_BROWSER` — the same
answer the feature gives, reached by a provider the feature no longer names. Bringing the
declaration back in step is an estate change of its own and has not been made.

**Live preview still will not run it, and the rule has moved.** It barred the step as an estate port
before; it bars it as an unbound provider now. `run-page.v1.feature` decides this in one line:

```
#@rule ready.barred = find(open.calls,c,equals(equals(c.kind,"capability"),false))
```

Every call that is not a **capability** is barred, so a host is barred with the rest. Admitting one
is a change to Project code itself, in three places: that rule, the `calls` `page-provider.js`
builds from the feature's rows, and `resolve`, which today sends every step to the estate. The
kernel is already ready for it — `sej/data/kernels.json` keys a profile by the provider's id and
names the `host` that realizes it, so which place a step runs in is declared, not written in. That
is a feature of the IDE with its own scenarios, and it is item 1 below.

## How its cases stand

The repository's revision of the feature was run on the frontend kernel through
`check-what-changed` (`since a05cd86f`), which ran every case the change reaches:

```
status HELD · walk-a-page 10 cases, 0 failed
```

Ten cases hold across nine scenarios. `fill-field`, `take-picture`, `read-file`,
`step-not-made` and `browser-i-name` have none. Of the ten, one is recorded rather than authored:
the `NO_BROWSER` case holds what the wired circuit answered when it was asked for a browser the
page has not got. The other nine were written with the feature, so they show the rules hold, not
that the host does. What shows the host does is the run above, which is not a fixture because the
screen it walked reads back the person's own projects.

**The checks did not run here.** `tools/page-circuits/reads.mjs` imports `registerHooks` from
`node:module` to note what each check reads. The Node on this machine's path is v20.19.0, which does
not export it, so all 233 checks answer the same `SyntaxError` whatever the change. This is the
machine, not the change: `registerHooks` arrived in Node 22.15.

## What isn't established

- ~~**What the walk port's provider answers, or whether it has one.**~~ **Settled.** The provider is
  `sfx-application-walk`; it runs, completes and answers. Runs `32105836`, `61687d33`,
  `45d3a5cb` and `2ca52e8a` all show
  `providerProfileId: sfx-application-walk`, disposition `completed`, variant `SUCCESS`, and the
  answer `{"answered":false,…,"code":"WALK_BROWSER_NOT_REALIZED"}`. The earlier reading of an empty
  `providerProfileId` was a malformed binding of this work's own making, recorded below.
- **Whether the SDA runtime kernel can walk a page at all.** Its conformant languages are Node,
  Python, C# and Java, and a declared dependency is realized in memory within the kernel's boundary.
  A browser is not a library. Whether a provider of this port drives a browser somewhere else, or
  does not exist, is the open question above, and it is the one to settle before declaring.
- ~~**Whether the declaration can carry the feature's rules.**~~ **Settled, and the doubt was
  misplaced.** The estate compiled the rules whole on the first declaration, iteration included:
  the captured graph holds `mechanic:find.v1`, `mechanic:filter.v1`, `mechanic:map.v1` and
  `mechanic:let.v1` among the 284 cells of `graph:walk-a-page`. The census of expression forms in
  this repository was a census of this repository, never of the engine, and should not have been
  read as a limit.

## What is left

1. **Let Project code run a host.** The walk happens in the browser now, and the engineer still
   cannot press Run and watch it: Live preview bars every call that is not a capability. Three
   places decide it — `ready.barred` in `run-page.v1.feature`, the `calls` `page-provider.js`
   builds, and its `resolve`, which sends every step to the estate. The declaration already says
   which place realizes a provider, so none of it needs a name written in. This is the ticket's own
   goal and it is the work that is left.
2. **Fix the terminal wiring:** the estate run returns the walk step's answer rather than
   `answer`'s `walk-a-page-result.v1`, so a caller there never sees `status`, `browser` or
   `ranIn`. The frontend kernel returns `answer`'s value correctly, so this is the estate's copy.
3. **Fixtures for the five scenarios that have none** — `fill-field`, `take-picture`,
   `read-file`, `step-not-made` and `browser-i-name`. `take-picture` and `read-file` a page
   cannot keep at all and their cases are the refusals. `fill-field` and `browser-i-name` wait on
   a screen of this application whose controls hold none of the person's data.
4. **Bring the estate's declaration back in step with the feature**, or withdraw it. It answers
   callers correctly today and names a provider the feature no longer does.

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

**The remaining surface has now been tried, and it is closed.** Every CLI run above was made
headlessly, with no browser near it, so the capability was opened in Project code instead — the
project found by name in the live list, reached by its own link, **Run** pressed, this request typed
into Live preview and sent:

```json
{"address":"https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project",
 "ready":"[data-t=\"act:new-project\"]","presses":[],"settle":5}
```

The app answered, in the Response panel, the scenario run and on the circuit:

> `sfx-application-walk-port.v1` is an estate port, and a port runs only inside a published
> capability. Publish this circuit, then send it the request.

Live preview runs a project's SEJ on the frontend kernel, in the page. An estate port runs in the
estate. Publishing the circuit sends the request back to the estate, which is where every run above
already went. So the engineer's own browser is not reached through Live preview, and no amount of
typing into it will change that.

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

`check-what-changed` ran every case the feature reaches on the frontend kernel: **`HELD`, 10
cases, 0 failed**, across nine scenarios. The other five declare no fixture, and the reason has
changed. It was that no walk could be made; a walk can be made now. It is that a fixture is
committed and a real walk of Project code reads back 863 controls, most of them the person's own
projects by id. `take-picture` and `read-file` need no walk at all — a page can do neither, and
each case is the refusal the host gives. `fill-field` and `browser-i-name` need a screen of this
application that holds none of the person's data. Nine of the ten cases that exist were written
with the feature rather than recorded from a walk, which is the same gap in milder form.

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
