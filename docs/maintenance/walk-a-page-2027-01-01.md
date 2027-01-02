# Walk A Page, and shared tools in SEJ

**1 January 2027 · Project code · a dated record**

> History. [Walk A Page, decided by its feature and walked in the estate](walk-a-page-in-the-estate-2027-01-02.md) says how it works now.

[Walk A Page](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=840bb551-0fac-035b-dd37-f6b532c1f794&view=assembly)

Driving the signed-in application is something every piece of work here needs, and every piece of work
here has written its own script for it. Those scripts live in a temp folder, are never reviewed, never
shared and never kept. `AGENTS.md` already says what to do instead: *"If a tool is missing, build its
project or name the gap. Never fill the gap with a script."*

**Walk A Page** is that tool, as a shared SEJ capability: open one address — **any** address, one of
this application's or any page on the web — wait for the control that says the screen is up, press
each named control in order, and read back the controls the screen then offers and the words it
shows. It reads and presses; it decides nothing and keeps nothing. It is robotic process automation:
the work a person would do in a browser, done by a capability instead of a script. Everything up to
[Walk any page](#walk-any-page) was built for this application's own pages only; that section is
where the behaviour became any page, and it governs.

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
[written in the repository](#the-three-clauses). Filling a field and reading a file are proved on
real walks; a picture is the one of the three the page cannot take.

## Where it was, at the start of the day

> Superseded by [How its cases stand](#how-its-cases-stand): fifteen scenarios, seventeen cases
> holding across fourteen of them, and six outcomes. This section is kept as the state the rest of
> the record starts from.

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
[walk-a-page.capability](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/9b6cc391/tools/estate-changes/walk-a-page/walk-a-page.capability), whose step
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
[circuit](../../live-circuit/circuit/agent/js/walk-a-page.sej.json), [request](../../tools/page-circuits/contracts/walk-a-page-request.v1.schema.json)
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
estate port waits on the capability being declared. Declaring it is not enough, because
[the port can't walk a page](#the-walk-port-cant-walk-a-page). The refusal itself is the same wall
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
[the circuit](../../live-circuit/circuit/agent/js/walk-a-page.sej.json) again: two lines, the step's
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

**Live preview would not run it yet.** It barred the step as an estate port before; it barred it as
an unbound provider after. The next section is how that was settled.

## Live preview runs it

Live preview admitted one kind of call: a **capability**. `run-page.v1.feature` said so in one line,
and it barred an estate port and a frontend-kernel host alike.

```
#@rule ready.barred = find(open.calls,c,equals(equals(c.kind,"capability"),false))
```

### What admits a host, and what must not

A host that can reach the page the engineer is working in could break the IDE out from under them,
and it would look like a fault in their own circuit. So the line is not *which host* but *what a host
answers apart from*, and it is declared rather than written in. A host is admitted by **two
declarations and no name in code**:

| | |
| --- | --- |
| `sej/data/kernels.json` | gives the provider a profile designating `node-page` and names the `host` that realizes it |
| `kernel/data/kernel.json` | says of that host why it answers `apart` from the page it was called from |

`apart` is new, and optional: a host that says nothing there belongs to the page that owns it and no
project's circuit reaches it. Of the fourteen, `walk` is the only one that says it — *"The window it
opens is its own, and it closes it. It reads and presses nothing of the page that called it, draws
nothing into it and keeps nothing."* `embody` draws into a document and `address` moves one, so
neither does, and the rule does not have to name them.

Because the profile is keyed by the **provider's id** and names the host separately, a later feature
can call the same host under another provider name by adding a profile — no code changes for that
either.

### The change

| Where | What |
| --- | --- |
| `kernel/contracts/kernel.schema.json` | `apart`, an optional reason on any host |
| `kernel/data/kernel.json` | `walk` says it |
| `run-page.v1.feature` | the scenario `run-host`, the rule that admits a host, `ready.estate`, and two cases |
| `agent/js/page-provider.js` | `apartHostOf`, the call's `kind`, and `resolveHere` — the host runs and no estate read is made |
| `agent/js/build.js` | a host is not an unbound provider, and its contracts are checked as a port's are |

The rules downstream now work off `ready.estate`, the capability calls alone, so a host call reaches
no estate read, no admission and no binding check. The kernel holds its request and its answer to the
host's own declared contracts, exactly as it holds an estate port's — `portOf` hands it those
contracts, so the binding is the declaration and nothing is taken on trust.

**The fixture was red first.** `A host answers in the page` was written before the rule changed, put
back to the old rule, and run: it failed and named itself. With the new rule it holds, and
`An estate port is still refused` holds beside it, so the admission did not open the gate it was not
meant to.

### Walked from Project code, 1 January 2027

The engineer's own path, on this checkout's web image at a local gateway against api-staging. The
project's canonical feature was brought up to date in the IDE and **Compile feature** pressed — it
came back with five inputs including `browser`, ten fixtures, six variants and
`DECLARED PROVIDER walk × 1`. Then **Run**, this request typed into Live preview, and **Send request**:

```json
{"address": ".../circuit/agent?frontend=project", "ready": "[data-t=\"act:new-project\"]",
 "presses": ["act:new-project", {"does": "fill", "name": "input:project", "text": "Walked from Live preview"}, "act:cancel-project"],
 "settle": 2, "browser": "mine"}
```

A window opened beside the IDE, was walked, and closed. **Scenario run: `asked → walked → answer →
WALKED`**, and the Response panel held the whole `walk-a-page-result.v1`:

```
status WALKED · browser mine · ranIn mine
  press act:new-project     offered true
  fill  input:project       offered true   the field held "Walked from Live preview"
  press act:cancel-project  offered true
```

Asked for `"browser": "fresh"` it answered `NO_BROWSER` in the same place, with `ranIn: null` and
nothing pressed.

**This also settles the terminal wiring in the page.** Live preview hands back `answer`'s
`walk-a-page-result.v1` with its `status`, `browser` and `ranIn`, not the walk step's raw answer. The
estate's copy still does the latter, so that item is the estate's alone.

### What the checks say

| | |
| --- | --- |
| `agent/frontend/`, `agent/circuits`, `kernel/` on Node 24 | **557 pass, 0 fail** |
| `run-page.v1` cases | 9 ran, 0 failed — `run-host` is no longer among the unproven |
| `deploy/frontend/` | 23 pass, 0 fail |
| `check-discovery.mjs` | 403 documents, 17 evidence checksums |

**Run the suites on Node 24, not this machine's Node.** The default here is v20.19.0, and
`Map.groupBy` arrived in Node 21: on Node 20 eleven of these suites fail on that alone, which reads
like a broken change and is not one. The same machine's `registerHooks` gap (Node 22.15) is what
stops `tools/page-circuits/reads.mjs` and all 233 repository checks. A newer Node is already on this
machine.

## The terminal wiring in the estate, repaired

The estate's copy handed callers the walk step's raw answer. It now hands them
`walk-a-page-result.v1`, and the repair was not where the record expected it.

### It was never the terminal

The run was read first, against the runbook's step 1, and the declared graph turned out to be
correct in every part. Run `00490094-18f1-893c-77d9-6b53ea2abf7c`, 443 events, graph
`sha256:f1535003…`, 336 cells and 381 edges:

| | |
| --- | --- |
| Sequence | `asked` → `walked` → `answer` |
| Return edge | `edge:return:walk-a-page`, `cell:mechanic:walk-a-page.answer` → `cell:scenario:walk-a-page` |
| `answer` outcome port | `walk-a-page-result.v1` |
| Scenario outcome port | `walk-a-page-result.v1`, the six real variants, each classified |

So nothing in the wiring was missing. The discriminator was another capability: **the same grammar,
the same `scenario … root terminal`, a five-operation pipeline ending in an
`sda-authority-transformation-port.v1` answer** — `check-mongodb-library` — returns its answer's
whole value:

```json
{"contractId":"check-mongodb-library-result.v1","status":"LOADED","pymongo":"4.20.3",
 "compiled":true,"dnspython":"2.9.2","roundTrip":{"marker":"walk-a-page terminal check"}}
```

The terminal works. The expression was wrong.

### Two names, and this file knew neither

A transformation in the estate sees exactly two names: **`input`**, its predecessor's value, and
**`root`**, the capability's own request. Every other estate declaration in this repository says
which one it means — `fetch-public-file` 1 `root` and 3 `input`, `check-mongodb-library` 2 and 5,
`keep-public-file` 12 and 7. `walk-a-page` was the only one with a bare `{"op":"path","path":"…"}`,
and it had 27 of them:

| Operation | Bare paths | Resolved against | Held |
| --- | --- | --- | --- |
| `asked` | 10 — `address`, `ready`, `presses`, `settle`, `browser` | `input`, which for the first operation **is** the request | correct, by coincidence of position |
| `answer` | 17 — `walked.answered`, `walked.code`, `walked.steps`, `asked.opens`, `asked.why`, … | `input`, which is the **walk's** value | nothing: neither `walked` nor `asked` is a key of it |

All seventeen were null. `state` fell through to `UNAVAILABLE`, and the value it built —
`address`, `ready` and `browser` all null against a contract that requires strings — could not be
returned, so the run handed back the predecessor's.

`asked.*` and `walked.*` are the **page circuit's** names. There, every step's answer is in scope by
step name, which is why Live preview has always returned this capability's whole result. The estate
is a pipeline. The declaration had been hand-derived from the feature in the page's scope and never
run past its first step.

### What the repair had to do, and what it cost

`answer` needs three things `asked` computed: `opens`, `why` and the normalized `browser`. A
pipeline cannot reach back past its predecessor, and a port cannot carry a value through — so all
three are now **re-derived inside `answer` from `root`**, by the same rules `asked` applies. That
duplication is forced by the estate's capability model, and it is the gap this repair names: an
operation's input is its predecessor's value and the root request, and nothing else.

`asked`'s ten paths were made explicit as `root` in the same change. For the first operation that
is the same value; it stops this file being the one that leaves its source unsaid.

### The runs

Published with `capability author --dsl`: `COMMITTED`, `INSTALLED`, `REDECLARED`, document digest
`sha256:fd701a3ff1703e65a085849490ba6b8cd0352173f9ac68627f3bfc40996fa1bd`, source digest
`sha256:8cd987c754aa81bc348bef76ecde648cbb6a1ee4b3e40a5e573bcf9885acb6ed`, scenario version
`114810`.

Both failing cases were kept and re-run first.

| Request | Before | After | Run |
| --- | --- | --- | --- |
| `address: ""`, `browser: "fresh"` | `{"answered":false,…,"code":"WALK_NOTHING_ASKED"}` — no refusal at all | `REFUSED` · *Name the address of the page.* | `3b71de3d` (was `c1c6911a`) |
| the agent page, `browser: "fresh"` | `{"answered":false,…,"code":"WALK_BROWSER_NOT_REALIZED"}` | `NO_BROWSER`, `browser: "fresh"`, `ranIn: null` | `6cb325b6` (was `00490094`) |
| `browser: "teapot"` | — | `REFUSED` · *Name the browser as mine, fresh or desktop.* | `f2c024fe` |
| `ready: ""` | — | `REFUSED` · *Name the control that says the screen is up.* | `8b398797` |
| a fill with no text | — | `REFUSED` · *A fill needs the field's name and its text.* | `e19d7ada` |
| a read with no file named | — | `REFUSED` · *A read needs the file's name.* | `2d06be30` |
| `browser` left out | — | `NO_BROWSER`, `browser: "mine"` — the default resolves | `3d3bcf3f` |

Every refusal reason the feature holds is now reached from the estate, and the variant reaches the
caller as a declared one. Run `3b71de3d` read back:

| Cell | Variant | Contract |
| --- | --- | --- |
| `cell:mechanic:walk-a-page.asked` | `SUCCESS` | `semantic-value.v1` |
| `cell:mechanic:walk-a-page.walked` | `SUCCESS` | `semantic-value.v1` |
| `cell:mechanic:walk-a-page.answer` | **`REFUSED`** | `walk-a-page-result.v1` |
| `cell:scenario:walk-a-page` | **`REFUSED`** | `walk-a-page-result.v1` |
| `execution-outcome-returned.v1` | **`REFUSED`** | — |

Before the repair that last line read `SUCCESS`, a variant the scenario does not declare, and
carried no value.

### What this repair did not close

**The walk still runs when the request is refused.** `cell:mechanic:walk-a-page.walked` reports
`SUCCESS` on run `3b71de3d`, where the feature guards that step — *Only when `asked.opens` is
`"YES"`*. The DSL grammar has no per-operation guard; the nearest declared construct is
`keep-public-file`'s `kind for-each port … over changes max 1`, which runs an operation once per
item of a list and so not at all for an empty one. The answer is correct either way, because `state`
tests `opens` first and the port refuses a bad request on its own, but the estate's copy performs
an effect the feature forbids. It is named here, not closed: it restructures `asked`'s output and
`answer`'s input, and would put the repair just proved at risk.

**No check in this repository reads the estate's declaration.** `check-what-changed` answers
`NOTHING` — *No case or check reads what changed* — for a change to the DSL. Its only evidence is
the live runs above.

## Offered means a person could act on it

A review on the ticket, 1 January 2027, ran the compiled SEJ, the frontend kernel and the walk host
against a controlled application and found four faults. All four hold, and all four come from one
sentence that was not true of the code:

> `offered` meant *the control was there*, not *a person could act on it*.

`controlOf` was a bare `querySelector`. It found a control the page refuses — disabled, or drawn out
of sight — pressed it, and reported `offered: true`. `.click()` is a no-op on a disabled control, so
the walk recorded a success that never happened; on a hidden one the handler fires, so the walk
performed an action nobody could have performed. `offering`, which lists what the screen offers,
already filtered on `getClientRects().length > 0` — so the host disagreed with itself: a control
could be absent from `controls` and still pressable by name.

### What the real application says

Both versions of the host were loaded into a page of this application at a local gateway and their
predicates run over the same live screen. The code under test was cut out of each `hosts.js` by its
own text, not retyped.

| The project page | As it was | As it is |
| --- | --- | --- |
| Elements carrying a name | 1000 | 1000 |
| Called **offered** | 859 | **527** |
| A person could not act on 332 of them | — | drawn but not visible: `getClientRects()` answers 1 while `checkVisibility()` answers false |

On the new-project dialog the count is 863 against 530, and among the 333 is **`act:create-project`,
`disabled: true`** — the control an engineer automating this application would press first.

So the 863 controls this record reported earlier were not 863 controls a person could press. The
honest number is 530.

### The walk, both ways, on the same three presses

`act:new-project`, then `act:create-project`, which the page refuses, then `act:cancel-project`:

| Step | As it was | As it is |
| --- | --- | --- |
| `act:new-project` | `offered: true` | `offered: true`, `done: true` |
| `act:create-project` | **`offered: true`** — pressed, nothing happened | **`offered: false`, `done: false`** |
| `act:cancel-project` | **pressed** | **never reached** |
| Steps made | 3 of 3 | 2 of 3 |
| The circuit would answer | `WALKED` | `NOT_OFFERED`, naming `act:create-project` |

The old host pressed Cancel after a press that did nothing, and the walk was called a success. That
is the review's first finding and its third at once: an action followed a step that had already
failed.

### What changed

**One predicate, used by both halves of the host.** `onScreen` is laid-out and not hidden
(`getClientRects()` and `checkVisibility()`); `offers` is `onScreen` and not refused by the page —
not `disabled`, not `readOnly`, not `aria-disabled`, and not inside anything that is. `offering`
filters on it and `controlOf` returns nothing for a control that fails it, so reading the screen and
acting on it answer the same.

**A step carries `done`.** Offered says the screen offered it; `done` says it did what was asked — for
a fill, that the field holds the text asked for. The loop now breaks on `!step.done` rather than
`!step.offered`, so a fill the field rejected stops the walk **before** the next press, instead of
being found afterwards by `answer.undone` with the next effect already performed. `done` is declared
in the host's answer (`kernel/data/kernel.json`) and in the feature's answer contract.

**The answer keeps every step it made.** `answer.presses` was
`if(equals(state,"WALKED"),saw,[])` — so a walk that stopped returned `presses: []` and threw away
every press that had succeeded, along with the screen each reached. It is now `saw`, whatever the
walk came to. The host had always returned them; the circuit discarded them.

That last fault was pinned by a committed fixture. *"A control on the wrong screen"* asserted
`"presses":[]` after a successful first press. The fixture was red before the rule changed, and its
expectation was taken from the run, not written:

```
  presses: [ { control: start:software,  offered: true,  … "What kind of software" },
             { control: build:compile,   offered: false, … "What kind of software" } ]
  notOffered: { control: build:compile, … }
```

### Where the clauses went

The scenarios already said *offered*; they did not say what it meant. `control-not-offered` now reads
"does not offer one of the controls, **or shows one where a person could not press it**" and "**every
press I made before it comes back with it**". `step-not-made` gains "**nothing after it was pressed,
and every step before it comes back**". The `walked` step's caption defines offered and says a failed
step stops the walk. No scenario was added: a control the page refuses **is** a control not offered,
and a second scenario whose circuit behaves identically would be implementation granularity setting
architectural granularity.

### Checks

`hosts.js` changed, so the 27 documents pinning its digest were repinned to
`sha256:a53edf5d45f7e178c8291b56abaf8ac3ba1fd56bc876e9e64bfb974e653dd4ca` and re-proved in that
order ([the procedure](../implementation-skills/frontend-kernel/README.md)): `parity.mjs` on real
headless Chromium wrote that same digest as the one it proved against, then `sources.mjs`,
`fixtures.mjs` — "every one held through the kernel" — then the suites.

| | |
| --- | --- |
| `walk-a-page` cases | **10 hold, 0 failed** |
| `kernel/` | 44 pass, 0 fail |
| `deploy/frontend/` | 23 pass, 0 fail |
| `workbench/` | 176 pass, 0 fail |
| `sej/` | 95 pass, 0 fail |

## The walk no longer runs on a refused request

The estate had no guard. The feature's `walked` step says *Only when `asked.opens` is "YES"*, and
the estate's copy ran the provider whatever the request said — it refused a bad one on its own, so
the answer was right, but the effect was performed. The DSL grammar has no per-operation `when`.

The construct that expresses it is already declared and proven in `keep-public-file`:
**`kind for-each port … over <list> max 1`** runs an operation once per item of a list, and so not at
all for an empty one. Three changes:

- `asked.opens` is now the list the walk runs over — one request when the request is admitted,
  none when it is refused — rather than the words `"YES"`/`"NO"`.
- `walked` is `kind for-each port walk-a-page-walked over opens max 1`.
- `answer` reads the walk through one binding, `walked = input.0`, because a for-each answers an
  array. Where the array puts a platform port's answer is not declared anywhere that can be read, so
  it was made one line to correct, published, and found by running.

### The evidence is the duration, not the cell

The captured graph shows `cell:mechanic:walk-a-page.walked` with `authority=operation:for-each`, and
its testimony still carries `providerProfileId: sfx-application-walk` on **both** paths — that names
the binding, not an invocation. The trace emits no per-iteration record for a platform port, so what
tells the two apart is how long the cell took, on the same input before and after:

| | `walked` |
| --- | --- |
| Before the guard, the empty address | **1.612 ms** (run `c1c6911a`) |
| After the guard, the empty address | **0.068 ms** (run `6d09ed32`) |
| After the guard, a real address | **6.368 ms** (run `16d53559`) |

A cell that reaches a provider cannot do it in 0.068 ms, and the admitted path still takes as long as
it did. The answers are unchanged: `REFUSED` with *Name the address of the page.*, and `NO_BROWSER`
for a place with no browser.

One thing to know when reading a trace here: **a cell's presence is not its invocation.** Reading
`providerProfileId` off the `walked` testimony says the step is bound to that provider and nothing
about whether it ran.

## An address that leaves this application is refused, not unavailable

The review's table called `UNAVAILABLE` for an external origin *consistent with the host
restriction*. It is not honest. `UNAVAILABLE` says **the application did not answer at that
address**, and the application was never asked: the walk host refuses another origin before it opens
anything, and its one code `WALK_PAGE_NOT_REACHED` carried both that refusal and a page that
genuinely did not come, so `answer` could not tell them apart.

### Where it can be decided

`asked` has no browser, so it cannot know which origin this application is served at — and nothing
in this repository declares one. What it can decide is the address itself. The walk opens a page of
the application it is already in, so the address it can admit is the page's own address in this
application: a path.

```
#@rule asked.here = matches(address,"/(?:[^/\\\t\n\r].*)?")
```

A slash, then anything that does not begin with another slash, a backslash, a tab, a newline or a
carriage return. That makes the same-origin invariant **structural** rather than a check after the
fact: an address that passes cannot resolve anywhere but the origin the walk is already in, whatever
a caller sends. Each excluded character is a way out of it — `//host` is protocol-relative; the URL
parser reads `\` as `/` for an http scheme, so `/\host` is the same trick; and it removes tab, LF and
CR from an address wherever they appear, so `/<tab>//host` becomes `//host`.

The refusal is *Name the page's address in this application, such as /circuit/agent.*

### What a person now gets

Run on the frontend kernel, through `press.mjs walk-a-page`:

| Asked for | Before | Now |
| --- | --- | --- |
| `https://example.com/circuit/agent` | admitted, and reached the walk — `UNAVAILABLE` in a browser | `REFUSED` · *Name the page's address in this application, such as /circuit/agent.* |
| `//example.com/circuit/agent` | reached the walk | `REFUSED` |
| `/<tab>//example.com/circuit/agent` | reached the walk | `REFUSED` |
| `circuit/agent` | resolved against whatever page asked | `REFUSED` |
| `/circuit/agent?frontend=project` | walked | walked |
| `/circuit/agent?name=a b` | walked | walked |
| `/` | walked | walked |
| `""` | `REFUSED` · *Name the address of the page.* | unchanged |

It also closes a trap the review could not see from outside. An engineer signed in to a local
gateway who pasted the staging address used to get `UNAVAILABLE` from a perfectly healthy
application. The address now names the page, and the walk opens it in the application the engineer
is already in, whichever that is.

**The host keeps its own origin guard.** It is the host's own invariant, it is what a direct caller
meets, and it is the backstop if a circuit's rule is ever wrong. `WALK_PAGE_NOT_REACHED` now means
only what the outcome says: the page did not come.

### Red first

Two cases were added to `address-not-here`, the scenario that names the refusal. With the rule
taken back out and the cases left in, `Another application` answered

```
+ actual - expected
+ 'UNAVAILABLE'
- 'REFUSED'
```

— the review's finding, reproduced in a committed case. With the rule in, twelve cases hold and
none fail.

### In the estate

`asked` and `answer` both carry the same `here` binding; `answer` re-derives `why` from `root`, as
the terminal-wiring section records, so the rule is written twice by the same necessity. Published
`COMMITTED` · `COMPILED` · `REDECLARED` · `INSTALLED`, document digest
`sha256:487b1e4d885cb0a90e7ec3934d4fa598f2defd391e26c80826914017c93a1dfe`, source digest
`sha256:e96981edf729bae5d2d3f3df32bf6b7f77c8eec698b9a82757bcee9e665ffb74`, scenario version
`114810`.

This is the first `op: matches` in any declaration in this repository. **The estate admits it**, and
the runs say so:

| Request | Before | After | Run |
| --- | --- | --- | --- |
| `https://example.com/circuit/agent` | `NO_BROWSER`, no `why` (run `d69cd196`) | `REFUSED` · *Name the page's address in this application, such as /circuit/agent.* | `6d6f4152` |
| `//example.com/circuit/agent` | — | `REFUSED`, same reason | `4352a39b` |
| `/circuit/agent?frontend=project` | — | `NO_BROWSER` — unchanged; the estate has no browser | `82b5858b` |
| `""` | `REFUSED` · *Name the address of the page.* | unchanged | `f337cc36` |

From the estate the external origin had been answering `NO_BROWSER`, not `UNAVAILABLE`: with no
browser anywhere near it, the provider refused first and the address was never judged. It is judged
now, before anything is reached. The guard holds with it — `cell:mechanic:walk-a-page.walked` took
**0.043 ms** on the refused request (`6d6f4152`) against **3.045 ms** on the admitted one
(`82b5858b`), which is the same contrast the guard section records.

One reading to avoid, beside the one recorded there: the cell labels in a run's events
(`TRUE`, `FALSE`, `VALUE`) are **not** the values the run computed. `bindings.known.when` reads
`FALSE` on a request whose browser resolved to `mine`, where the comparison is plainly true. What
the run computed is the answer it returned and how long each cell took.

### What this did not change

The walk host's code, its kernel declaration and every document pinned to it: untouched. The change
is one rule in the canonical feature, the circuit written from it, the request contract's wording
and the same rule in the estate's two transformations.

## The saved project, brought up to date and walked

Item 6 said the project carries its own copy of the feature and nothing keeps the two in step. That
is true, and from inside the IDE it is not what it looked like from outside.

### Two states, not one

A project in Project code has a **draft** — the engineer's saves, read back on any device — and a
**kept version**, in MongoDB by digest, which `open-project-version` reads. They are not the same
thing, and only one of them is what anybody else can open.

On the morning of 1 January the draft was brought up to date by hand and the walk was driven from
it. The browser was closed when the walk ended. **A version is kept only once a save is confirmed
and the engineer pauses** — `hold-project-versions.v1`, and `PAUSE` in `agent/js/project-versions.js`
is fifteen seconds. No pause ever happened, so nothing was kept:

| | Generation 10, where it stood | Generation 12, where it stands |
| --- | --- | --- |
| Feature | 106 lines: no `browser`, no fill, picture or read | 197 lines, byte-identical to this checkout |
| `walked` binds | `sfx-application-walk-port.v1`, a platform port | `walk`, the frontend kernel's host |
| Outcomes | 5 | 6 |
| Fixtures | 6 | 12 |

So the IDE had been showing a project three changes newer than the one anyone else could open, and
neither said so. That is the drift item 6 names; the part that was invisible is **which of the two
you are looking at**.

### Bringing it up to date

In Project code on staging, release `0be6900b`: open `features/walk-a-page.feature`, put this
checkout's text in, press **Compile feature** — twelve fixtures, six variants,
`DECLARED PROVIDER walk × 1` — and pause. The bar said `Keeping a version…`, then **Version 12**.
Read back with `open-project-version`: generation 12, `sha256:6be7fd4e…`, the feature byte-identical
to this checkout, the circuit carrying the `walk` host and the `matches` rule, and the old
`bindings/sfx-application-walk-port.v1.json` gone from the manifest.

The first try kept generation 11 with one character of mine in it: a space typed at the end of a
table row to make a save, which the backspace after it did not remove. Generation 12 replaced the
text whole and is exact. Keystrokes into that editor are not reliable — set the text and let the
page save it.

### Walked, both ways, from Live preview

![An address outside this application, refused in Live preview](evidence/2027-01-01/walk-a-page-preview-refused.png)

`asked → answer → REFUSED`, and **`walked` is not in the trail**. The new rule refused the address,
the walk provider was never reached and nothing was opened. That is the same guard the estate gets
from `for-each`, here on the screen where a person can see it.

![The walk from Live preview](evidence/2027-01-01/walk-a-page-preview-walked.png)

`asked → walked → answer → WALKED`, `ranIn: mine`. A window opened beside the IDE, was walked, and
closed.

| Step | Offered | Done | Read back |
| --- | --- | --- | --- |
| press `act:new-project` | yes | yes | 4 controls |
| fill `input:project` | yes | yes | held *Walked after the address rule* exactly; 534 controls |
| press `act:cancel-project` | yes | yes | 530 controls |

**The address is what proves the change.** The request named `/circuit/agent?frontend=project`; the
answer's `at` is `https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project`. The
path resolved against the application the engineer was already in. The same request on a local
gateway walks the local one, which is the trap that used to answer `UNAVAILABLE`.

The head stood at generation 12 afterwards, unmoved by the run.

### What the keep costs

Before a version is kept the page reads its own history of `keep-project-version`:
`/workspace/retained-runs`, and then **each run's output one at a time** — about a hundred reads and
some forty seconds before the first byte of the version is sent. It is correct — `run-reads` is
declared to read what the newest keeps answered — and it is by far the slowest part of keeping a
version. A place where reads could be asked for together.

## The estate's declaration is written from the feature

Item 5 below said the estate's declaration had drifted from the canonical feature and that nothing
wrote it from the feature, which is how it came to be written in the wrong scope in the first place.
Both are now closed: the repository holds the rule that takes the feature to the declaration, and a
check that fails when the two disagree.

### What was out of step

Three things, and only three. The input contract already matched the Background field for field,
schema for schema, down to the words in its *what it is* column.

| Where | The feature | The declaration as it stood |
| --- | --- | --- |
| `walk-a-page-result.v1`, each press | carries `done`, whether the step did what it was asked to do | named `control`, `offered`, `at`, `controls`, `words`, `does`, `text` and `picture`, and not `done` |
| `answer.each` | carries each press's own `saw`, the walk's step at the same place in the order | carried no `saw`; each press was matched to the walk by looking its control up by name |
| `answer.stopped` | reads `undone.saw.at` and `undone.saw.controls` | read them off a `hit` binding that existed only to look that control up again |

### The rule that writes it

[`declaration.mjs`](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/9b6cc391/tools/estate-changes/walk-a-page/declaration.mjs) takes the circuit the
feature compiles to and moves every path onto the two names an estate transformation sees: `input`,
its predecessor's value, and `root`, the request. The page circuit holds every step's answer by step
name, so `asked.why` becomes `why`, `asked.browser` becomes `wants`, and a bare `address` in the
step handed the request becomes `root.address`.

It states the only two places where the estate's shape is not the page's, and there is nothing else
in it:

1. The page circuit runs `walked` **when** `asked.opens` is `"YES"`. The estate has no per-operation
   when, so `asked.opens` is the list the for-each runs over — one item for an admitted request, an
   empty list for a refused one. The walk's answer then arrives as `input.0`.
2. `answer` re-derives what `asked` decided from `root`, because a pipeline cannot reach past its
   predecessor and a port carries no value of its own through.

The declaration on disk is what that rule writes, byte for byte, and
[`declaration.test.mjs`](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/9b6cc391/tools/estate-changes/walk-a-page/declaration.test.mjs) is what says so.

### Red first, and what the twelve cases could not see

With the declaration as it stood, the check fails three times:

```
✖ the declared result contract is the one the feature answers with
✖ the answer transformation is the feature's own rules, over the walk the estate hands it
✖ a step is held to what its own press asked for, not to what some press of that name asked for
```

The first two are the drift itself. The third is the finding: **the twelve cases the feature
declares all held on the drifted declaration.** Every press in them names its own control, so
looking a press up by name and reading it off its own place in the order answer the same thing, and
a contract that does not name `done` still accepts an answer that carries it. A check that only ran
the cases would have reported the declaration in step when it was not — and it did, before the
structural tests were added to it.

So the check does both. Five tests compare the declaration's two transformations and its two
contracts with the feature's own, which fails on any rule that differs whether or not a case catches
it. Twelve run each case the feature declares through the declaration's expressions as the estate's
pipeline runs them — `asked`, the for-each over the list it opens, then `answer` — and hold it to
the case's every clause *and* to whether the walk should have been reached at all. Three more pin
shapes no fixture covers: a control pressed twice and answered twice, a control pressed twice where
the second press is the one that fails, and the one that tells the two rules apart — two fills of one
field whose texts come back in the other order, where each text is somewhere in the walk and neither
is at its own press.

Twenty tests, 0.25 seconds. `artifacts/checks.json` records what it read: the feature, the circuit
and the declaration. Any change to one of the three now picks this check.

### Declared

```
capability author --dsl tools/estate-changes/walk-a-page/walk-a-page.capability
  COMMITTED · COMPILED · REDECLARED · INSTALLED
  source   sha256:236cc0a4aefc25a67f72e0b322203286f94eff36e27371b480bf7fa557a5388e
  document sha256:d5bdb91ae8ff72b39f3ad08e853fa8be4149e3a724e5eb46ae2dd29213f9275e
  scenario version 114810 · run 4412c77d
```

Then run on staging, on the selected revision:

| The request | What came back | `walked` took |
| --- | --- | --- |
| `https://example.com/circuit/agent` | `REFUSED` · *Name the page's address in this application, such as /circuit/agent.* ([2b91c0e6](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=2b91c0e6-b0a0-5d72-f65f-410e7662a680)) | 0.066 ms |
| `/circuit/agent?frontend=project` | `NO_BROWSER` ([36bb163b](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=36bb163b-b4ab-171d-2572-4c6032670ebe)) | 5.42 ms |

The guard still holds after the revision: eighty times the difference between a for-each that ran
over an empty list and one that asked the provider.

### What this did not close

The `answer` rules cannot be shown to hold on staging, because nothing there can walk a page: the
`walked` step still binds `sfx-application-walk-port.v1`, and every live run that reaches it answers
`WALK_BROWSER_NOT_REALIZED`. The evidence that those rules are the feature's is the check, and the
evidence that they answer a real walk is [the walk from Live preview](#walked-both-ways-from-live-preview),
on the frontend kernel's host. That is the one declared difference left between the two, and that difference is
[the walk port’s own](#the-walk-port-cant-walk-a-page), not a drift.

## Two scenarios proved, on a screen that holds nobody's data

`fill-field` and `browser-i-name` had no fixture. Both now have one, and each holds what the
application's own walk answered.

### Why they waited

The walk reads back every control the screen offers and every word it shows. Walked on Project code —
the screen the other fixtures use — that answer comes back carrying the person's own conversations:
twenty-six `archive:<uuid>` controls and their titles in `words`. A fixture is committed and read by
anyone, so it cannot hold that. The two scenarios were not blocked on the walk; they were blocked on a
screen.

**SideFX Foundry** (`/circuit/estate-foundry`) is such a screen. Everything on it is the product's own:
its six views, its own prose about what a Foundry is for, and a prompt to connect a GitHub account.
Nothing on it is anybody's. Walked read-only it offers `connect` and `view:estate`, `view:work`,
`view:repository`, `view:inspect`, `view:modules` and `view:verify`; and from the Inspect view on, the
repair agent's dock stands beside it, which is where the field is: `input:ask`, with `ask:go` beside it.

### What each fixture holds

| Fixture | The request | What the walk answered |
| --- | --- | --- |
| **The browser I named** (`browser-i-name`) | `/circuit/estate-foundry`, ready on `view:estate`, nothing pressed, **`browser: "mine"`** | `answered`, `ready`, `ranIn: "mine"`, at the Foundry page, the seven controls it offers and the words it shows |
| **A field filled on Foundry** (`fill-field`) | ready on `view:inspect`, then press `view:inspect`, fill `input:ask` with *Filled on Foundry, then the next press*, press `view:modules` | three steps, each `offered` and `done`, the fill's `text` exactly the text asked for, and the words after each press |

`browser-i-name` is the scenario where the browser is *named*: until now only the two failures named one
(`fresh` and `chrome`), and no success did. It answers `ranIn: "mine"` because the frontend kernel's
`walk` host is the browser it is already in — `fresh` and `desktop` are another provider's to realize,
and that is the `browser-not-here` scenario, not this one.

`fill-field`'s third press is what proves the second half of its Then: the next press is made after the
fill, and it came back with the screen Modules shows.

### Where the answers came from

Evidence is never written by hand. Each `answers.walked` is what the application's own `walk` host
answered, run in the signed-in browser on the staging release `0be6900b`: the host opens a window of its
own, which a browser allows only behind a real press, so the press was real.

The same fill then ran through the whole capability from **Live preview**, in the project, and came
back `WALKED` with `ranIn: "mine"` and the field holding exactly the text — the field filled, the next
press made, in the app.

**A gap, named, not filled with a script.** Nothing in the product offers a walk's own answer where a
person can take it as a fixture: Live preview shows the capability's result, and the result is not the
provider's answer. So the recording was done by a temporary driver, which is not in this repository and
is not to be rebuilt as one — closing that gap is product work. What a fixture needs is the answer a
step gave, offered beside the step that gave it.

### The saved project

Its draft was brought up to date in the IDE — the feature editor read 26028 characters and now reads
32913, the whole current file — and Compile feature was pressed. **Whether the version was kept is
unverified:** `open-project-version` answered `UNAVAILABLE · MONGODB_REQUEST_REFUSED` on four reads over
several minutes, while the estate's own reads answered normally (`read-declared-identities`, 928
declarations) and Live preview went on running the project. The project store is refusing, and the
generation cannot be read until it stops.

## A picture and a file: what the page answers, and why neither scenario is proved

`take-picture` and `read-file` still have no fixture, and a fixture is not what either of them needs.
Both were asked for and both were run; this is what came back, and what each one actually waits on.

### The runs

The application's own `walk` host, in the signed-in browser, asked on Foundry for a picture after a
press, and then for a file:

| The step asked for | `offered` | `done` | What the host said | Steps answered |
| --- | --- | --- | --- | --- |
| `{"does":"picture"}` | `false` | `false` | *A page cannot take a picture of another page. The person watching sees it instead.* | 2 of 3 — the press before it, then this |
| `{"does":"read","name":"input:ask"}` | `false` | `false` | *A page cannot read a file from the person's disk.* | 2 of 3 |

Each walk ends `NOT_OFFERED`, names the step that did not come, and stops there. A fixture whose
outcome is a refusal does not prove a scenario whose Then is *"I have the picture"* or *"I have the
file's whole text"*.

### What each one waits on, and they are not the same thing

**`take-picture` waits on a provider.** A page has no way to picture another page: the DOM of a
same-origin window can be read, but nothing in a browser renders it to an image from inside another
page. This is the walk's own answer, not a gap in the feature, and it is the same provider `fresh`
and `desktop` wait on — [one that drives a browser from outside the page](#the-walk-port-cant-walk-a-page).
Until that exists, the honest answer for a picture is the one the host gives.

**`read-file` waits on a decision, and the feature has already made it.** The host reads the step as
a file on the person's disk. The feature does not say that:

> Given **the screen offers the file** the walk names
> … I have the file's whole text, in the answer and nowhere else

A file on a person's disk is not offered by a screen. By the feature, a read names a control the
screen offers and comes back with the whole text it holds — which a page can do, and which the
`fill` step already does in the other direction. **The host is wrong here, and the repair is small:**
read the named control the way `fill` finds it, and answer its whole text.

It is not made in this change, because **a repair with no fixture is not a repair**, and this
application offers nowhere to take one from. Every control that holds text on a clean screen was read
back and measured:

- Project code's Build screen, with the feature open: **one** control holds a file, `input:build-feature`,
  and it holds 32913 characters — this very feature. A fixture of this feature cannot hold this
  feature, and the circuit beside it is generated from it, so both are self-referential.
- The API catalogue's first screen: 23 controls hold text, **none** of them over 300 characters and
  none a field or a document.
- Foundry's Inspect view: the only field is the agent's dock, `input:ask`, and it is empty.

So the work for `read-file` is, in order: a screen of this application that offers a small file, then
the host repair, then the fixture. Naming that is the deliverable here, not a passing refusal.

### What was proved instead

`step-not-made` — *"Name a field, file or picture that did not come"* — is the scenario those two runs
do prove, and it is now the scenario they are kept under. Its Then is exactly what they answered:

> Then I see which one, and the walk is not said to be made
> And nothing after it was pressed, and every step before it comes back

Two fixtures, **A picture the page cannot take** and **A file the page cannot read**, each holding
what the host answered. They pin today's behaviour in the canonical feature, where it is read by the
kernel and by the estate's declaration, so if either step starts working the cases fail and say so.

### A third thing the runs showed

The host carries a reason for a step it could not make — `step.says`, the two sentences in the table
above — and **`walk-a-page-result.v1` has no place for it.** A press in the answer names `control`,
`offered`, `done`, `at`, `controls`, `words`, `does`, `text` and `picture`. The reason is dropped
between the provider and the answer, so a person is told *which* step did not come and never *why*.
That is a clause the feature does not have yet, and it is worth one.

## The read defect in the host, repaired

The walk's `read` step answered *"A page cannot read a file from the person's disk"* and was never made.
The feature says something else:

> Given **the screen offers the file** the walk names
> … I have the file's whole text, in the answer and nowhere else

A file on a person's disk is not offered by a screen. By the feature a read names something the screen
offers and comes back with the whole text it holds — and a page can do that. The host now does:

```js
} else if (does === 'read') {
  // The file a read names is the one the screen offers, found as a fill finds its field: its whole text
  // comes back as the screen holds it. Nothing of the person's disk is reached, and nothing is kept.
  const el = controlOf(live(), name, 'data-form') ?? controlOf(live(), name, 'data-t');
  if (el) { step.text = textOf(el); step.offered = true; }
}
```

It finds the named thing exactly as `fill` finds its field, so one rule decides what a walk can reach. A
read that names what the screen does not offer is still not made, and still stops the walk.

### What a run caught that reading the code did not

`textOf` was first written `String(el.value ?? el.textContent ?? '')`, and the first walk read
`view:modules` back as `""`. **A button has a `value` of its own** — empty, and not what it says — so
`??` never reached `textContent`. Only a field is read by value:

```js
const textOf = (el) => String(/^(input|textarea|select)$/i.test(el.tagName) ? el.value ?? '' : el.textContent ?? '');
```

The second walk read `"Modules"`. The cost of the mistake was one more turn of the whole re-pin, which
is the reason to run the walk before believing the code.

### What the change cost

An edit to `hosts.js` changes its digest, and every converted module pins it at `parity.hosts`:
**27 files re-pinned** — 24 `.sej.json` documents, `sej/data/kernels.json` (one profile per host), and the
two `kernel/parity/*.json` records, which the parity run then rewrote itself, so the digest in them is
one a run proved and not one that was typed.

| Step | Result |
| --- | --- |
| `tools/frontend-kernel/parity.mjs` | both modules same on their mend revisions, real headless Chromium, `sha256:81d6b1db…` |
| `tools/frontend-kernel/sources.mjs` | navigation 4 sources, playback-clock 10 |
| `tools/frontend-kernel/fixtures.mjs` | 6 and 13 fixtures, every one held through the kernel |
| `live-circuit/circuit/kernel/*.test.mjs` | 44 pass |
| `deploy/frontend/*.test.mjs` | 23 pass |

`kernel.json`'s own words for the host were brought with it: a walked page has "its controls pressed, its
fields filled and its files read back in the order they are named".

### The evidence

Staging serves the host from the last frontend release, so the repaired one was run from **this
checkout's own web image**, on a local HTTPS gateway against api-staging — the walk host the repository
holds, in a real browser, on Foundry:

| Step | `offered` | `done` | `text` |
| --- | --- | --- | --- |
| press `view:inspect` | ✓ | ✓ | — |
| fill `input:ask` | ✓ | ✓ | *A file read back by name* |
| **read** `input:ask` | ✓ | ✓ | *A file read back by name* |
| **read** `view:modules` | ✓ | ✓ | *Modules* |

Two reads, because a read answers the whole text whether the person put it there or the screen did. The
walk ends `WALKED`, and that recording is `read-file`'s fixture, **A file read back by name**.

### Served, and walked again on staging

The frontend release that carries it went out with the change (`21562edd`, *Frontend image*, success in
two minutes). Staging now serves `/circuit/kernel/js/hosts.js` at
**`sha256:81d6b1db1d4eefeb2cc93dd48ff89ab6696b2d6b2da02ed768ddf7a0ea5457c2`** — the digest the parity run
proved and the 27 files pin — and `healthz` answers release `21562edd`.

The same four steps were then walked on staging from **Live preview**, through the whole capability:
`WALKED`, `ranIn: "mine"`, at `https://sidefx-web-staging.azurewebsites.net/circuit/estate-foundry`, each
step offered and done, `input:ask` read back as *A file read back by name* and `view:modules` as
*Modules*. So the sentence above about staging serving the old host was true for about two minutes and is
not any more.

### The fixture that held the defect

`step-not-made`'s second fixture was *A file the page cannot read* — a record of the host refusing a read
it should have made. With the repair it is no longer true, so it is replaced by **A file the screen does
not offer**, recorded on the same repaired app: a read of `input:no-such-file`, not offered, not made,
the walk stopped, and the press before it answered. The scenario stays proved, on a case that is still
true.

### Where it leaves the feature

**Seventeen cases hold across fourteen scenarios. `take-picture` alone has none**, and it waits on a
provider that drives a browser from outside the page, not on a fixture.

> Closed since: the desktop client is that provider, and `take-picture` has a case recorded from a
> desktop walk. Eighteen cases hold across all fifteen scenarios — see
> [The desktop opens the walk's window](#the-desktop-opens-the-walks-window-and-takes-the-picture).

Two things this does not settle:

- **What counts as a file.** A read now answers the whole text of whatever the screen offers under that
  name, a field or a heading alike. Whether `read-file` means a document the screen shows or any named
  text is a question the feature does not answer; the case that tells them apart is a read of a control
  that is plainly not a file, which today succeeds.
- **The estate's own walk still answers the refusal.** The repair is the frontend kernel's host; the
  estate binds `sfx-application-walk-port.v1`, which cannot drive a browser at all, so a read asked for
  through the declared capability never reaches a screen to read.

## The run, read on its own circuit in Run analysis

The second of the ticket's seven checks asks for a live run opened on its own circuit in Run
analysis, with the provider observed and never *Unmatched or missing*. It had never been made. It
has now, on the signed-in staging app, release `21562edd`.

**Finding the run.** `/circuit/run-analysis` opens on Runs · All history, 516 controls, the identity
database in the tree. Searching `walk-a-page` finds nothing: the search matches a run's id, not its
capability. Searching `36bb163b` finds one row:

```
2027-01-01 20:04:56.513 Z · 36bb163b · — · sidney · walk-a-page · Completed · — · Whole · 2.68 s · —
```

`open:36bb163b-b4ab-171d-2572-4c6032670ebe:run` opens it at `?run=<id>`, 1001 controls, `619 events
· 16 chunks`, evidence **Whole**.

**Its circuit.** The run's own circuit draws every operation of the declaration with what it did:

| Part | State | Took |
| --- | --- | --- |
| `part:operation:asked` | Completed | 48 ms |
| `part:operation:walked` | Completed | 5.4 ms |
| `part:operation:answer` | Completed | 131 ms |

5.4 ms is the same 5.422 ms the CLI reported for the walk step when the run was made, reached here
through the page rather than the command line.

**The provider, observed.** Pressing a part opens its lens beneath the circuit: what the declaration
obliges on one side, what was observed on the other, and the cell's whole testimony. For `walked`:

```json
{ "operation": "walked", "kind": "other", "slot": null, "provider": null, "calls": null }
```

— and against it, cursor 204:

```json
{ "cellId": "cell:mechanic:walk-a-page.walked", "disposition": "completed",
  "outcomeVariant": "SUCCESS", "durationMilliseconds": 5.422058999538422,
  "providerProfileId": "sfx-application-walk" }
```

![The walked step's provider, on the run's own circuit in Run analysis](evidence/2027-01-01/walk-a-page-run-analysis-provider.png)

The other two steps read the same way. `asked`, cursor 202: declared
`"provider": "sda-authority-transformation-port.v1"`, observed `providerProfileId:
"sda-semantic-value-graph-provider.v1"`, `SUCCESS`. `answer`, cursor 614: the same provider, and

```json
{ "outcomeContractId": "walk-a-page-result.v1", "outcomeVariant": "NO_BROWSER",
  "disposition": "completed" }
```

So the run ends at a **declared outcome of `walk-a-page-result.v1`**, and every step **names the
provider that answered it**. Nothing reads *Unmatched or missing*. **Check 2 holds.**

### What it costs to read, and two things the page does not carry

None of this is a blocker, and none of it was asked for by this ticket. It is written down because
the next person reading a run will meet it.

- **The view redraws while it loads.** 619 events arrive in 16 chunks, and the operations tree is
  offered, then withdrawn, then offered again. Across seven visits the same part was offered at 6 s
  and gone at 40 s, offered on one visit and absent on the next. A press that lands before the
  circuit's layout carries the part is simply lost: the part takes its selected look and no lens
  opens, with nothing to say the press went nowhere.
- **Walk A Page cannot read this page reliably.** It presses once, after a fixed `settle`, and a
  control that is not there is `NOT_OFFERED` — which is the true answer, but on a page that redraws
  it is a race, not a reading. Pressing until the screen settles is a clause the capability does not
  have and was not asked for. It is the first real case for one.
- **The Runs grid's Outcome cell is empty** for this run — drawn as absence, which is right if the
  grid's read does not carry it — while the run's own lens names `NO_BROWSER` two panels away.
- **The declaration side of `walked` is blank**: `kind "other"`, `slot null`, `provider null`. The
  lens reads `slot` and `provider` from the declared operation, and a port binding carries
  `providerId` and `dependency` instead. The observed side names the provider, so nothing is lost
  here; the declared column is the one that says nothing.

### Read again in SQL, where it took one query

The same workspace the API catalogue and Run analysis share (`/circuit/api-catalogue?view=sql`,
**Execute**, `execute-estate-sql`) reads the identity database directly. Every run of this capability
and the outcome it reached, in one statement:

| run | status | contract | trace complete | cursors |
| --- | --- | --- | --- | --- |
| `36bb163b-b4ab-171d-2572-4c6032670ebe` | `NO_BROWSER` | `walk-a-page-result.v1` | 1 | 619 |
| `2b91c0e6-b0a0-5d72-f65f-410e7662a680` | `REFUSED` | `walk-a-page-result.v1` | 1 | 619 |
| `f337cc36-8664-5350-8ed5-996b9f81dd47` | `REFUSED` | `walk-a-page-result.v1` | 1 | 547 |
| `82b5858b-0130-f269-0856-2a14e599f2da` | `NO_BROWSER` | `walk-a-page-result.v1` | 1 | 631 |
| `4352a39b-99ba-f0d2-665b-b30dec2c0341` | `REFUSED` | `walk-a-page-result.v1` | 1 | 614 |

```sql
SELECT TOP 5 r.run_id, r.capability_id, JSON_VALUE(c.output_json, '$.status') AS status,
       JSON_VALUE(c.output_json, '$.contractId') AS contract, c.trace_complete, c.latest_cursor
FROM evidence.run r JOIN evidence.run_completion c ON c.run_id = r.run_id
WHERE r.capability_id = 'walk-a-page' ORDER BY r.admitted_at DESC
```

So **the outcome is kept**, on every run, in `evidence.run_completion.output_json`. The Runs grid's
empty Outcome cell is its own read, not an absence in the database. `evidence.run` carries
`run_id, principal_id, session_id, capability_id, namespace_id, writer_id, admitted_at,
flight_recording_id` and no outcome of its own.

Two things about the workspace, for whoever uses it next. A statement whose result is large enough
is refused with `execute-estate-sql did not run: HTTP_502. Nothing changed.` — an unbounded
`INFORMATION_SCHEMA.TABLES` did it, and the same query with `TOP 60` and one projected column
answered in 14 s. And the status bar names the database it actually used: `sfx-identity` for the
identity reads above, `sidefx` for the estate reads below.

### What the estate itself says about a browser

The ticket recorded that no declared dependency visible from here realizes a browser, and that no
read available then could list them: `read-declared-identities` answers `NO_MATCH` for
`sidefx:dependencies` and `sidefx:providers` because it lists capabilities only, and
`sql-database-reader` threw on every statement. The workspace reads the estate database directly,
so the catalogue can now be enumerated rather than searched.

It holds **223 providers**. Every one whose id could name something that drives a browser:

```sql
SELECT TOP 40 provider_id AS id FROM model.provider
WHERE provider_id LIKE '%walk%' OR provider_id LIKE '%browser%' OR provider_id LIKE '%chrom%'
   OR provider_id LIKE '%playwright%' OR provider_id LIKE '%driver%'
   OR provider_id LIKE '%application%' OR provider_id LIKE '%desktop%' OR provider_id LIKE '%page%'
```

```
python-markdown-page-libraries-v1
sfx-application-walk
```

Two rows, one of them a Python library. **`sfx-application-walk` is the only declared provider in
the estate that could drive a browser**, and this is now a reading of the whole table rather than a
paged search. Its definition:

| | |
| --- | --- |
| Name | *Open a page of the application at its own address, wait for the control that says the screen is up, and press each named control in order* |
| Declaration profile | `sda-platform-capability-catalog.v1` |
| Digest | `0xC2A8F3727709D8FB027102413AE2B89EA7B0ADAA977EE6912AE8533F6C5E241A` |

It is declared under the **platform capability catalogue** profile, so what realizes it is whatever
the catalogue runs it in — and that place has no browser, which is what
`WALK_BROWSER_NOT_REALIZED` says in the provider's own words. No declaration can put a browser
there: a browser is a binary, the runtime kernel realizes a declared dependency in memory inside its
own boundary, and the product contract forbids reaching one by a kernel or image change.

**So the question is answered, and it was the wrong question.** A browser is not something the
estate can be made to have. It is something the person already has, and the place to reach it is
the client they are looking at — which is what the frontend kernel's `walk` host does for `mine`.
What is left for `fresh`, `desktop` and a picture is not a declaration. It is the one client of
this repository that can open a window nobody is watching and photograph it: the desktop app.

## The desktop opens the walk's window, and takes the picture

`fresh`, `desktop` and a picture of the screen all waited on the same thing: somewhere a browser
could be had that is not the page the walk was asked from. The estate cannot be that place, and the
section above settles why. The client the person is already looking at can.

### First, what the desktop client actually did

Not reasoned from the code — run. The same probe, the walk host called from a real press in a page
of each client, asking for `mine` on `/circuit/estate-foundry`:

| Client | Answer |
| --- | --- |
| Web, staging `21562edd` | `answered: true, ready: true`, seven controls offered, the walk made |
| Desktop, from this checkout | `{"answered":false,"ready":false,"code":"WALK_WINDOW_REFUSED"}` |

So **Walk A Page did not work in the desktop client at all** — not `fresh`, not `desktop`, not even
the browser the page was already in. `desktop/src/main.mjs` gives every window
`setWindowOpenHandler(… return { action: 'deny' })`, so `window.open` answers null there and always
did. A page of the desktop may not open a window; only the client may.

### What it does now

The desktop opens the walk's window itself, over the bridge it already has
(`window.sidefx.walk` → `desktop:walk`). `desktop` shows the window where the person watches it;
`fresh` renders it off the screen, where nobody does. Either can be photographed, because whoever
opened a window can photograph it — `webContents.capturePage()`, straight into the answer as the
contract already describes it, *the screen as it stood, a PNG in base64*.

Three things hold it inside its boundary:

- **The walked window is never one of the app's own.** It is not added to `windows`, and the bridge
  already refuses any caller that is not in that set, so a walked page cannot ask for a walk, a new
  tab, the session or a dialog. It opens no windows of its own and navigates nowhere but this
  application's pages.
- **The walk keeps nothing and the window outlives it by nothing.** The handler destroys it in its
  `finally`, whatever happened.
- **The steps are not written twice.** `walkStep` and `walkOffering` are exported from the frontend
  kernel's own `hosts.js`: the page calls them on the window it opened, and the desktop asks the
  walked window to run the same two on itself. One rule decides what a control is, what a fill must
  hold and what a read answers, wherever the walk happens.

### A read no longer answers a password

A walked screen can hold a password field, and `read` answered `el.value` for any field at all. A
walk's answer is read by whoever asked for it, agents and models among them, and the platform's
standing rule is that nothing they see holds a secret's value. A read of a password field now
answers nothing and stops the walk, saying *A password is the person's own. A walk never reads one
back.* — which is the `step-not-made` shape the feature already has for a file that does not come.

### Proved on runs, in both clients

In the desktop client, each browser a request may name, walking Foundry with a press, a picture and
a press:

| `browser` | `ranIn` | Steps | Picture |
| --- | --- | --- | --- |
| `mine` | `mine` | 3 of 3 done | PNG, 208,448 base64 characters |
| `desktop` | `desktop` | 3 of 3 done | PNG, 208,476 base64 characters |
| `fresh` | `fresh` | 3 of 3 done | PNG, 209,088 base64 characters |

Each picture was written out and looked at: a real screen, the Foundry Inspect view as it stood.

The web client is unchanged, checked twice — first on this checkout's own image at a local gateway,
then on staging once the release went out:

| `browser` | Answer |
| --- | --- |
| `mine` | Walked, and the picture step comes back not made: *A page cannot take a picture of another page. The person watching sees it instead.* |
| `desktop` | `WALK_BROWSER_NOT_REALIZED` |
| `fresh` | `WALK_BROWSER_NOT_REALIZED` |

**Which browser a walk can have depends on the client it was asked from.** That is not a gap; it is
what the feature says — *where that browser cannot be had it says so and presses nothing*.

**Served.** Staging is at release `bea05257`, and `/circuit/kernel/js/hosts.js` comes back 28,085
bytes, `sha256:0e84a0a3793ba4b59154588fe5a9d93bbc0cac5ade16e4fb01d8c3eaa0ac056d` — exactly the
digest pinned in the twenty-seven files and proved by `parity.mjs` on a real kernel run.

### Every scenario is proved

`take-picture` has a case at last, recorded from a desktop walk, and the circuit was written from
the feature by the rule (`press.mjs --write walk-a-page`), never by hand.

```
status HELD · walk-a-page 18 cases, 0 failed
```

**Eighteen cases hold across all fifteen scenarios, and the circuits check names none as unproven**
for the first time.

| Check | Result |
| --- | --- |
| `circuits.test.mjs` | 34 pass, 0 fail · walk-a-page 18 cases, nothing unproven |
| `kernel/*.test.mjs` | 44 pass, 0 fail |
| `deploy/frontend/*.test.mjs` | 23 pass, 0 fail |
| `declaration.test.mjs` | 26 pass, 0 fail — the estate's declaration is still in step with the feature |
| `parity.mjs` | both modules *same* on their mend revisions, real headless Chromium |
| `sources.mjs`, `fixtures.mjs` | 4 and 10 sources; 6 and 13 fixtures, every one held through the kernel |
| desktop `test/cli.mjs` | PASS |
| desktop `frame.test.mjs` + `shell-parity.test.mjs` | 11 pass, 0 fail |
| desktop `test/desktop.mjs` | `result: PASS`, 43 screens |

### Two costs, named

- **The `take-picture` case is 215 KB**, because a picture of a 1440×900 screen is, and a fixture
  holds what the run answered rather than a shape of it. The feature went from 33 KB to 253 KB.
  The circuits check still runs in 3.7 s, so nothing is broken by it; it is simply the largest
  fixture in the repository by an order of magnitude.
- **`check-what-changed` picked no checks for this change**, though `hosts.js` changed and several
  checks read it. Its records for all 233 known checks were written by an earlier run under the
  Node 20 on this machine's path, where every check answers the same `registerHooks` `SyntaxError`
  before reading anything — so the reads it remembers are empty and nothing matches. It still ran
  the feature's own cases and reported `HELD`. The suites above were run directly instead. The
  records clear themselves the first time each check runs under Node 24.

### What is not proved here

The walk was made in the desktop client from a page, by the host, on a real run. It was **not**
made from Project code's Live preview *in the desktop*, which is where an engineer would type a
request naming `desktop` and watch the picture come back. That needs a desktop client signed in to
the workspace, and the harness launches one with a fresh profile and no session. It is the person's
sign-in, not a missing capability: every page of the walk above drew and answered.

## Walk any page

The owner, 1 January 2027: *"the behavior is for us to walk any page, not just our internal pages,
any page… As an engineer, I need to be able to use this capability to walk any page I need to walk
from a robotic process automation perspective."*

Everything before this point in the record is about walking this application. The feature said so,
the rule in `asked` said so, the declaration said so, and a web address was refused with nothing
opened. That was the answer to a narrower question than the one being asked. The capability is
robotic process automation: the engineer names any address and the walk does the work a person
would do in a browser there.

### What the feature says now

The feature is the first upstream contract, so it changed first. Its title is **Walk any page and
see what each press showed**, and the address rule admits two shapes:

```
#@rule asked.here = or(matches(address,"/(?:[^/\\\t\n\r].*)?"),matches(address,"https?://[^/\\\t\n\r].*"))
```

One of this application's pages, beginning with a slash, or any web address beginning with `http://`
or `https://`. Anything that names neither is refused with nothing opened, and the reason names both:
*Name the page's address: one of this application's, such as /circuit/agent, or a web address
beginning with http:// or https://.* The scenario that used to be called "Refuse an address off this
origin" is now **Refuse an address that is not a page at all**, and its fixture for another
application — `https://example.com/circuit/agent` — was dropped, because that address is now one the
walk opens.

Two scenarios carry the behaviour, each proven by a recorded walk:

| Scenario | What it says |
| --- | --- |
| **Walk a page that is not this application's** | The walk happens there, and the controls it offered and the words it showed come back. |
| **Say when a page outside this application cannot be walked from here** | No browser was had, and nothing was pressed. |

The second is not a limitation written in to excuse something. A page may only read a page of its own
origin: a window this page opens anywhere else answers nothing it asks. A page that is not ours is
therefore walked from outside the page, in a window a client opens and drives — which only the
desktop client has. Asked for anywhere else, the honest answer is `NO_BROWSER`.

### Two pages, walked

Both recorded in the desktop client from this checkout, and both are the fixtures in the feature.

| The request | What came back |
| --- | --- |
| `https://www.sidefx.io/`, ready `main`, press *See the system* then *Read the method* | `WALKED` · opened with 41 controls and 2,936 characters of words; step 1 landed on `/product` with 31 controls; step 2 landed on `/method` with 27 controls and 4,077 characters. Both steps done. |
| `https://finance.yahoo.com/`, ready `main`, fill *Search for news, tickers or companies* with `MSFT`, then press *Search* | `WALKED` · opened with 140 controls; the fill came back holding `MSFT`; the press landed on `https://finance.yahoo.com/quote/MSFT/` with 218 controls and 20,530 characters of words. Both steps done. |

The same request asked from a page of the web client answered `WALK_BROWSER_NOT_REALIZED`, and the
capability answered `NO_BROWSER` with `presses: []` — the third fixture.

### How a control is named on a page nobody wrote for us

A page of this application names its own controls, `data-t` and `data-form`, and a walk of one names
them that way. No other page does. So the walk names a control the way a person reads the screen:

1. This application's own names first, so nothing already proven changes and a page that names its
   controls is never read a second way.
2. A name beginning with `#`, `.` or `[` is a CSS selector, for an engineer who wants to name one
   exactly.
3. Otherwise, what the control says: the label it carries (`aria-label`, `aria-labelledby`), what a
   field asks for (its placeholder, the label written for it, the name it is sent under), or the
   words on it. Exactly first, then what it begins with, then what it holds. The first the screen
   offers is the one.

That is why `Search for news, tickers or companies` names the ticker field on Yahoo's front page:
it is what the field asks for. It is also why the owner's own words worked — *Read the method* is
exactly what the control on `sidefx.io/product` says. A first recording pressed *Read the SideFX
Method*, the name the control carries on the home page, and the walk correctly reported it as not
offered on `/product` and stopped there.

What the screen offers comes back the same way: a page that names its own controls answers with those
names, and a page that does not answers with every control it offers, under the name it says.

A press that has no press of its own — an SVG part of a control — is sent the press a mouse would
make. That had been learned the hard way driving Run analysis with a throwaway script; now it is in
the rule.

### One rule, wherever the walk happens

The walk's primitives moved out of the host into `live-circuit/circuit/kernel/js/walking.js`, which
**imports nothing**. That is not tidiness. A page of ours reads the module at its address; a page that
is not ours cannot — an import of ours would reach that site's own address and find nothing — so the
desktop gives that page the same module's text. The host (`hosts.js`) and the desktop client's own
walk (`desktop/src/main.mjs`) work by these functions and no others, which is the only reason one
walk means one thing in three places.

### The window a page that is not ours is walked in

The desktop opens it in a session made for that walk and thrown away with it:

- no preload, so the bridge is not in it and the page cannot ask the client for anything;
- no cookie of ours — ours is set on the app's own session alone;
- every request that would reach this application cancelled, so nothing of ours is in reach;
- nothing downloaded, no permission granted;
- it may follow its own links, because a walk presses what a person would, but never into this
  application;
- its storage, cache and cookies emptied and the session dropped when the window is destroyed.

An address carrying a sign-in (`https://user:password@…`) is refused outright: a walk carries
nobody's, and one written there would come back in the walk's own answer, which is read by whoever
asked for it — agents and models among them. `desktop/test/frame.test.mjs` holds that rule.

### What it cost to change, and one defect it introduced

`hosts.js` changed, so its digest changed, so 27 files had to be re-pinned and parity re-proved on a
real headless Chromium before any tool would start — the price named earlier in this record, paid
twice here, because of the defect below.

Moving the primitives left three calls in the host under the old name `offering`. A page's walk
therefore threw, was caught by the host's own `catch`, and answered `WALK_PAGE_NOT_REACHED` for every
address — including one of our own pages. Staging, serving `8f739f4f`, shows it plainly:
`/circuit/estate-foundry` answered `WALK_PAGE_NOT_REACHED` after 4.8 s while the window it opened had
reached the page in 1.5 s. The desktop never hit it, because the host hands a walk to the client
before that line.

**No case could have caught it.** Every case of Walk A Page runs on a recorded answer — that is what
makes it prove the capability's rules, and exactly why it says nothing about the host that answers
them. The host now has a check of its own, `live-circuit/circuit/kernel/walk.test.mjs`, which runs
the host's body in a real page of this checkout's image: it opens a page, waits for the control that
says the screen is up, presses one, and reads back the controls the screen then offered and the words
it showed; asks for a page that is not ours and is told no browser was had; asks for another origin
written two ways and is told the same; and asks for a browser the page has not got. Ten seconds, on
Foundry, which holds nobody's data.

### Declared and run

`capability author --dsl tools/estate-changes/walk-a-page/walk-a-page.capability`:

```
COMMITTED · COMPILED · REDECLARED · INSTALLED
source   sha256:3e1eff3764d6cd7ce7a74c3212d9717eb8c8ee5f4180bf6e1918fc4b89cd2d2b
document sha256:ca11e89ef85b7b1ba8b797ff4b4eac431d5a352b5ef5c85013a5f5700fa0a344
scenario version 114821 · run 1b53fd44-08c6-8e54-550c-f1226a7101df
```

The declaration is no longer written by hand: `declaration.mjs --write` writes its generated lines
from the feature's own circuit, and `declaration.test.mjs` fails when the two disagree. All 28 of its
checks hold, the three new cases among them.

Then run on staging, on the selected revision:

| The request | What came back |
| --- | --- |
| `https://www.sidefx.io/`, pressing *See the system* then *Read the method* | `NO_BROWSER` ([319bd42c](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=319bd42c-adba-eee1-6916-9c638defbcc5)) |
| `ftp://example.test/` | `REFUSED` · *Name the page's address: one of this application's, such as /circuit/agent, or a web address beginning with http:// or https://.* ([c33f6714](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=c33f6714-0109-25fb-a7e6-3dbe3581e86d)) |
| `\\example.test/x` | `REFUSED`, the same reason ([67fe70ef](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=67fe70ef-363b-3e7c-5acf-326e5de9212a)) |

The first is the one that matters: before this revision that address was `REFUSED` by the rule. Now
the rule admits it and the walk step is reached, and staging answers `NO_BROWSER` because nothing
there drives a browser — [the walk port's own difference](#the-walk-port-cant-walk-a-page), named
earlier and unchanged.

One thing to know before reading the port: `sfx-application-walk-port.v1`'s own declared story still
says *"Open a page of the application at its own address…"*, quoted twice earlier in this record. That
is accurate about the port and says nothing about the capability. The port cannot walk any page at
all — it has no browser, which is the difference named above — so its story is narrower for a reason
that has nothing to do with which addresses Walk A Page admits, and it is a catalogue object, changed
through the catalogue and not from here.

### Walked from a command line: `sfx walk`

The owner, 1 January 2027: *"If it works in the desktop, it should work via CLI as well."* It does now.
`sfx walk --input <json|@file|->` opens no window of the app, makes the walk in a window of its own,
writes the capability's own answer as JSON and goes. It is the same `walkPage` the page's host
delegates to, so the command line and the app answer alike — one rule, three places.

```
.\sfx walk --input '{"address":"https://finance.yahoo.com/","ready":"main","presses":[{"does":"fill","name":"Search for news, tickers or companies","text":"MSFT"},"Search"],"settle":5}'
```

Three things the app does differently for a walk, each of which cost a wrong answer before it was
understood:

- **It does not take the single-instance lock.** A walk is not the app: it opens no window of the
  app and keeps nothing, so it runs beside a SideFX already open instead of being turned away.
- **It holds a `window-all-closed` listener of its own.** The walk closes the window it opened, and
  with no window of the app open, Electron's default ended the app before it had answered — exit 0,
  nothing written, nothing said.
- **It answers through a file the command line names.** The app is a window program, and on Windows
  a window program has no console to write to; `stdio: 'inherit'` loses every byte.

A request that is not JSON, or that names no address or no ready control, is refused in plain words
before any app is started (`desktop/test/cli.mjs`).

#### It was headless, and a walk is meant to be watched

The owner, 1 January 2027: *"I don't see the browser pop up and visually navigate through yahoo finance. It does work
in terms of web scraping. But that's not the behavior I asked for."* They were right, and the cause was one word.

The app already decides this correctly: `const watched = wants !== 'fresh'`, and `if (watched) w.show()`. A walk with
no browser named is `mine`, so it is watched, so the window is shown. It was not shown, because the command line
started the app hidden. `run()` takes `windowsHide` last and defaults it to `true`; `sfx start` passed `false` and
`sfx walk` passed `true`. On Windows that is not about a console: node asks for `STARTF_USESHOWWINDOW` with
`SW_HIDE` in the child's `STARTUPINFO`, which starts every window of that process hidden, and `w.show()` inside the
app cannot undo it.

Measured, both ways, on the same walk of `https://www.sidefx.io/`:

| The walk's app, started | Its top-level windows |
| --- | --- |
| `windowsHide: true` | `MainWindowHandle 0` on all four processes — no visible window at all |
| `windowsHide: false` | `MainWindowHandle 9308980`, titled *"SideFX — The product development system for teams and agents"* — the walked page's own title |

Then the owner's line again, watched end to end: filled the ticker with `MSFT`, pressed **Search**, and landed at
`https://finance.yahoo.com/quote/MSFT/`, both steps `offered` and `done`.

The guard is in `desktop/test/cli.mjs` and it reads the shipped command, because `windowsHide` does nothing on the
platform CI runs the desktop on: only the source can say which way it was passed, and one token is what went wrong.

#### What a read reads, when the page animates its number

The owner, 1 January 2027: *"Does it still extract from the page (e.g., price, etc.)?"* It does — the walk reads
the whole screen back after every step, and a `read` names one thing on it. Asked for MSFT's price on Yahoo Finance
the first time, it came back like this:

```
text ":where(number-flow-svelte){line-height:1}number-flow-svelte > span{font-kerning:none;…}457.31"
```

The number is in there, with the element's own stylesheet in front of it. `textOf` read `textContent`, which is
every character an element carries, a `<style>` among them. The obvious repair — read `innerText` instead, the
words actually laid out — made it worse: the same read came back **empty**. Yahoo animates that price with a custom
element that lays out its digits and leaves the number itself unrendered, so the one reading carries code the screen
shows nobody and the other loses the value the screen is there to show.

Neither of the page's own readings is the promise. So the element is copied, the code the copy carries is taken out
of it, and what is left is read; the copy is never in the document, so nothing in it runs and the page is not
touched. Measured on the same walk after the repair:

```
step: read "[data-testid=\"qsp-price\"]"        offered true  done true  text "457.31"
step: read "[data-testid=\"qsp-price-change\"]" offered true  done true  text "-4.86"
```

`says`, which names a control rather than reading one, still reads `textContent`. No recorded control name carries a
stylesheet today, so there is no evidence it is wrong; it is the same class of mistake and worth knowing about.

#### A popup is pressed, not coded around

The picture the walk took of the quote page had Yahoo's subscription dialog across it. Nothing in the capability
needed changing: the screen offered a control saying **Close**, so the walk was asked for one more press.

```json
{"address":"https://finance.yahoo.com/","ready":"main","settle":12,
 "presses":[{"does":"fill","name":"Search for news, tickers or companies","text":"MSFT"},
            "Search", "Close",
            {"does":"read","name":"[data-testid=\"qsp-price\"]"},
            {"does":"read","name":"[data-testid=\"qsp-price-change\"]"},
            {"does":"picture"}]}
```

Six steps, every one offered and done, and the picture came back 520,860 base64 characters of the page with the
dialog gone. That is the shape of the thing: what a person would press is a press, and the capability learns no
site's furniture.

One run in between stopped at `read` with `offered: false` because the press of **Search** had not navigated yet —
the same race recorded above. The walk said which step did not come and made nothing after it, which is the contract.
A page that answers slowly wants a larger `settle`: 8 was not enough for this sequence and 12 was.

#### Whose walk it is

A walk keeps nothing, which means it is nobody. The app keeps its session in the place it runs in, and
a walk is given a place of its own that is removed with it, so a page of this application that asks who
you are answers with its sign-in screen. Walked at `/circuit/estate-foundry`, the answer is
`ready: true` and `ranIn: "mine"`, and the words it reads back are *"Choose your workspace · Connect
SideFX to your estate · Sign in"*. That is correct for an outside page and wrong for the engineer's own
application, so a walk can now be given a place that is already signed in:

```
.\sfx walk --place <directory> --input '{"address":"/circuit/agent","ready":"main"}'
```

The place is used as it stands and left as it stands — the walk's answer is still written in a throwaway
of its own, never into the place — and the app must not be open on it, because two of them cannot hold
one place at once. A place that is not there is refused by name before any app is started.

**That reading of it was wrong, and what follows corrects it.** The original comment said the app reads
the saved `sfx` session, so a page of this application is walked as the person it signed in as. I called
that false and wrote that the app keeps its own session under `sessions` in the place it runs in, and
that neither store reads the other's. The comment was right and I was wrong. `desktop/src/session.mjs`
reads `const store = process.platform === 'win32' ? sessionStore() : sessionStore(secureRoot, {…})`:
`<userData>/sessions` is the **other** branch. On Windows the app calls `sessionStore()` with no root, which
is `%LOCALAPPDATA%\sfx\user-sessions` — the very store `sfx login` writes. One store, not two. I read one
arm of a conditional and reported it as the rule.

`--place` stands and is still worth having: on macOS and Linux the app's session really is in the place it
runs in, so a walk of our own pages there needs one that is signed in. It was not the cause here.

#### Why the sign-in sheet was there: the bridge, not the session

The cause is two lines away from the walk and has nothing to do with sessions. The app answers a page
only through its bridge, and the bridge's gate was `windows.has(w)`. A walked window is deliberately kept
out of `windows` — so that nothing is broadcast to it, no menu command reaches it, and it cannot ask for a
walk of its own — which also meant **every** `desktop:*` call it made was refused with
`NATIVE_CALLER_REJECTED`. That shows up in a walk's own stderr, where I had already seen it and read it as
noise:

```
Error occurred in handler for 'desktop:preference': Error: NATIVE_CALLER_REJECTED
Error occurred in handler for 'desktop:status': Error: NATIVE_CALLER_REJECTED
```

A page that cannot ask who the person is draws its sign-in sheet. The session was there the whole time.

So a walked window of one of our pages is now kept in `walked`, which the bridge answers **reads** for and
nothing else (`walkedMayAsk`, in `desktop/src/addresses.mjs` beside the other walk policies): `status`,
`verify`, and a preference read. It is never answered anything that acts as the person — `login`,
`logout`, `connect`, a preference **write**, `open-tab`, the three file dialogs, or `walk` itself. A walk
reads the app and presses it, and decides nothing. `desktop/test/frame.test.mjs` holds that list both ways.

Walked afterwards at `/circuit/agent?frontend=project`, the words read back begin
*"SideFX · Search or jump to… · CODING AGENT · New conversation · Projects · Reading your conversations…"*
and end ***"Session verified · api-staging.sidefx.io · Desktop 0.2.3"***.

#### Naming the control that says the screen is up

The same walk then answered `NOT_READY` for a control that was plainly on the screen. `walkUp` ran
`page.querySelector(ready)`, so `ready` was a CSS selector while every press is a control's *name*. The
project's tab is `release:show`, which is not a valid selector, and `Release` is a tag no page has — so
both said the screen never came up, with nothing pressed, on a screen that was up.

The feature says only *"the control whose presence says the screen is up and may be pressed"*, and says
nothing about selectors, so `ready` now finds its control the way a press finds its own: the selector
where one is given, and otherwise the name the application gave it or the words it says. Selector first,
so every recorded case — `main`, `[data-t="act:new-project"]` — answers exactly as before.

#### The same `ready`, answered twice: one rule, and the names a control answers to

Covering that in the kernel's own test found two more of the same defect, both because one rule had been
written in two places.

**The host that opens its own window never got the fix.** The walk a client makes asks `walkUp`; the walk a
page makes — `hosts.js`, the `walk` host opening a window beside itself — ran
`live()?.querySelector(q.ready)` of its own. It already imported `walkUp` and did not use it. So one `ready`
answered two ways depending on which browser made the walk, which is the thing the provider exists to make
one of. The finder is now `upOn` in `walking.js`, read afresh each attempt by both, and `walkUp` is
`waitFor(() => upOn(page, ready))` — nothing else. Editing `hosts.js` cost the 27-file re-pin, and
`parity.mjs` proved against the digest that was pinned, which is the evidence rather than the pin.

**A control says more than one thing.** `ready: "Inspect"` then still answered not-ready on the screen whose
tab reads Inspect, because `says()` returns `aria-label` first and the console's tabs carry a sentence there:

```html
<button data-t="view:inspect" title="The original code, its circuit and its SEJ as one selection: a line finds
  its part, a part finds its lines, and every form says who wrote it."
  aria-label="The original code, its circuit and its SEJ as one selection: …">
  <svg class="ic" aria-hidden="true"><use href="#i-inspect"></use></svg><span>Inspect</span>
</button>
```

The word the person reads is in the `span`; the `aria-label` is a description, not a name, and "inspect" is
not even a substring of it, so no pass matched. `aria-label` first is still right for reporting — an
icon-only control has no words at all — so `says()` is unchanged and `namesOf` was added beside it: the
names a control answers to, the one it primarily says and then the words on it and its title. Exact, then
begins-with, then holds, over all of them. A field keeps its old reading, because the text inside a field is
the person's own and never the field's name.

Both are proved by `live-circuit/circuit/kernel/walk.test.mjs` in a real page of this checkout's web image,
which is the only thing that exercises a host's body: the recorded cases prove the capability's rules and can
say nothing about the host that answers it.

#### Our own app, walked, signed in

```json
{"address":"/circuit/agent?frontend=project&project=c8599127-aba6-f993-04d0-a67da9f8d3c5&view=assembly",
 "ready":"release:show","presses":["release:show",{"does":"picture"}],"settle":8}
```

`ready: true`, **Release** offered and pressed, and the page photographed at 215,356 base64 characters —
with no window of the app open, from `sfx walk` alone.

One thing this does **not** reach: our app at the address it is *deployed* to. A walk of
`https://sidefx-web-staging.azurewebsites.net/circuit/…` is an outside page by origin, so it gets a fresh
partition with no cookie of ours and is signed out, correctly. The desktop's own address serves the same
application from this checkout and carries the person's session, which is the one to walk. Walking a
deployed origin as the person would need the estate to say which origins are ours, and that is a
declaration, not a repair.

### Walked from the Project code IDE

The owner asked to see it walk from the Project code IDE. It does. The saved project `840bb551-0fac-035b-dd37-f6b532c1f794`
was opened at its own address on the deployed web app, **Run** was pressed, and this request was typed into Live
preview and sent:

```json
{"address":"/circuit/estate-foundry","ready":"main","presses":["view:inspect"],"settle":3,"browser":"mine"}
```

The Response panel answered `WALKED`:

```json
{"contractId":"walk-a-page-result.v1","status":"WALKED","why":null,
 "address":"/circuit/estate-foundry","ready":"main","browser":"mine","ranIn":"mine",
 "at":"https://sidefx-web-staging.azurewebsites.net/circuit/estate-foundry",
 "opened":{"controls":["connect","view:estate","view:inspect","view:modules","view:repository","view:verify","view:work"]},
 "presses":[{"control":"view:inspect","does":"press","offered":true,"done":true,"text":null,
   "at":"https://sidefx-web-staging.azurewebsites.net/circuit/estate-foundry",
   "controls":["ask:go","input:ask","view:estate","view:inspect","view:modules","view:repository","view:verify","view:work"]}],
 "notOffered":null}
```

It walked: Foundry opened on **Estate**, `view:inspect` was offered and pressed, and the screen that came back is
**Inspect** — *"Nothing to inspect yet"*, with `ask:go` and `input:ask` now on it and `connect` gone. The words of both
screens came back with it. Nothing was typed into the page by hand: the request went in, the walk came out.

The project's `walked` step is bound to the declared provider **`walk`**, the frontend kernel host, and the page's
panel says so; the estate port is not in it. A host answers in the page, and that is how.

#### What the saved project is still behind on

Asked for an outside page from the same panel, the same project answers:

```json
{"contractId":"walk-a-page-result.v1","status":"REFUSED",
 "why":"Name the page's address in this application, such as /circuit/agent.",
 "address":"https://www.sidefx.io/","ready":"main","browser":"mine","ranIn":null,"at":null,
 "opened":null,"presses":[],"notOffered":null}
```

That is the **old** reason, word for word. The repository and the estate both say *"Name the page's address: one of this
application's, such as /circuit/agent, or a web address beginning with http:// or https://."* The project's panel reads
**Fixtures · 14**, and among them *Another application* and *An address off this origin*, both retired. So one thing,
and only one, is behind: the project's saved Gherkin, at revision `f24f5b8b26`. Its binding is current, its provider is
current, and it runs.

Correcting it is done in that project and never in a new one. The IDE holds a feature read-only
(`project-files.js:103` marks the circuit and the bindings editable and the feature not), and opens it for editing only
in a repair: `editor.js:166` allows an estate file at `ide.repairPath`, and `project-file-presses.js:436` sets that path
when a step of a verb's run is opened for repair. So the path is to run the verb, open the step that refused, correct
the Gherkin there, save the repair and run it again — which is also the only path that puts the correction back where
the project reads it from.

#### What a press promises, and what it does not

Asked five times for the same walk of Yahoo Finance — fill the ticker field, press **Search** — four
landed on `https://finance.yahoo.com/quote/MSFT/` and one stopped on the front page with the
suggestion list open. Both answers report `done: true` for both steps, and both are right: a press's
promise is that the screen offered the control and it was pressed, never that the site then
navigated. Which is why every step carries `at`, the address the walk was at when the step finished.

For robotic process automation that is the difference between a tool and a guess. **Read `at`, not
`done`, to know where a walk got to.** A page that answers slowly wants a larger `settle`; the walk
never invents a navigation that did not happen, and never hides one that did.

### The obligations the behaviour needs, declared (2 January 2027)

The owner, 2 January 2027: “you know what the behavior is supposed to be. Declare whatever obligations are
missing to fulfill the behavior.” Under the law of the day before — [a declared capability is SEJ in the
estate](../sla/product-contract.md#a-declared-capability-is-sej-in-the-estate) — rules that `walking.js` was
deciding are now the feature's, and the contract carries what they say.

**A read answered from a button.** Asked to read `secret` on the vault screen, the walk came back
`offered: true, done: true, text: "Add a secret"` — a button's caption. The masked field was not on that
screen yet, and `controlSaying`'s last pass matches a name a control merely *holds*, so it found the button.
The same rule had already made `ready: "Build"` match the shell rail's own Build and call a screen up that
was not the page at all.

The obligation, now `@scenario:name-the-page-does-not-carry`: **a name the page gave is that name, or it is
not there.** A page that names its own controls (`data-t`, `data-form`) is walked by those names and by
nothing else; the words a control says are how a page that names none of its own is walked; and a CSS
selector names one exactly on any page, which is why `controlSaid` keeps that branch open everywhere. The
same rule now answers `ready`, because that was the other half of the same bug. Proven by run: `secret` comes
back `offered: false, text: null`, and the walk stops.

**Two refusals were strings in a code file.** `walking.js` wrote *“A password is the person's own…”* and *“A
page cannot take a picture of another page…”* into `step.says`, which the result contract had nowhere to put
— so the person was told which step failed and never why. Now the host says only the fact (`kind:
"password"`; no picture came), the contract carries `says` and `kind` on a step and on `notOffered`, and
`answer.shown` in the feature's own rules decides both reasons. Proven by run: a read of the masked field
comes back `offered: false, kind: "password"`, and the walk stops.

**What was red, and why that was right.** Declaring an obligation before its evidence exists leaves the checks
red, which is the honest state and not a defect. It was closed the same day, [below](#the-evidence-recorded-2-january-2027):

| Check | State |
| --- | --- |
| `live-circuit/circuit/kernel/*.test.mjs` | 45 pass |
| `deploy/frontend`, `desktop/test` | 23 and 15 pass |
| `tools/estate-changes/.../declaration.test.mjs` | 25 of 28 — three cases assert their whole `presses` array, and each step now carries five more fields |
| `live-circuit/circuit/agent/circuits.test.mjs` | red — two recorded fixtures are not yet written in, and `A picture the page cannot take` must be re-recorded |

`A picture the page cannot take` cannot be re-recorded with `sfx walk`: in the desktop, `mine` is the
desktop's own window, which photographs, so the refusal never fires there. It comes from Live preview in the
app, which is where the project's fixtures belong anyway.

#### The evidence, recorded (2 January 2027)

Nothing in that table is red now. Each missing value came from a run: the capability's own circuit on the
frontend kernel, with the real `walk` host answering in this checkout's web page. That page holds no
workspace data, so Project code could be walked without reading back anybody's projects.

| Check | Was | Is |
| --- | --- | --- |
| `declaration.test.mjs` | 25 of 28 | 31 of 31 |
| `circuits.test.mjs` | 35 of 36 | 36 of 36; 23 cases hold and no scenario is unproven |
| `walk.test.mjs` | 1 pass, 36 s | 1 pass, 22 s, with two more walks: each now has a tab of its own |

- **Recorded for the first time:** *A name the page does not carry*, where `Inspect` is what a control says
  and `view:inspect` is its name, and *A password never read back*, on the vault's own form.
- **Recorded again:** *A picture the page cannot take*, from a page, with its reason. *Three presses on
  Project code* and *A control on the wrong screen* had been written with the feature and never walked.
  They named no `does` or `done`, which the contract requires.
- **Brought up to date:** the checks of the two walks on the web. Their recorded answers are unchanged.
  The only differences were fields added since, each holding null.

**A password the walk typed came back in its answer.** Typed into the vault's masked field, a made-up value
was returned as the text of that step. A walk's answer is read by agents and models, and nothing they see
holds a secret's value. The page now says only that the field is a password and whether it holds what was
typed. `@scenario:password-not-shown` holds it, and the host's own check looks for the typed text in the
whole answer.

**`read-file` says what the walk does.** It reads the whole text of any control the walk names, so the
scenario now says *a named control*, and a read with no name is refused with *A read needs the control's
name.* `step-not-made` promises the reason where the walk has one.

The estate still holds the revision before these changes. Its declaration here is written from the feature
and waits to be declared.

**Still in code, and still to move:** what counts as offered, which of several names a control answers to, and
the walk's own loop with its stop at the first step not made. Each needs the circuit to see the screen's
controls as facts and choose among them, which the port cannot hand it: the port answers one opaque `walk`.
That is the next declaration — the port's operations become the browser's primitives.

#### How the walk's loop can be declared

Read from the kernels' source on 2 January 2027, before any of it is built.

- **A circuit can't call itself.** The estate refuses it with `ESTATE_COMPOSITION_CYCLE`, and a project's
  own runner refuses it too.
- **An item of a `for-each` never sees the item before it.** So *stop after a step that failed* can't be
  read from an earlier answer.
- **A `for-each` can call a capability for each item.** `keep-public-file` does this today through
  `generic-capability-invocation.v1`, and a feature writes it as `each(list, "field", limit)`.

So the loop is `walk-a-page` calling one capability for each step. That capability reads the screen's
controls, chooses one by the feature's rules, acts, waits and reads the screen again. **A step that was not
made closes the page**, which leaves a later step nothing to press. Stopping is then a rule of the circuit.

The browser follows [the MongoDB store](mongodb-document-store-2026-12-30.md): the estate declares the
library and the port, and opens a sealed connection to something the operator runs. Here that is a browser
which answers over the network. Nothing starts inside the runtime kernel, and its image doesn't change.

| Needed | Whose |
| --- | --- |
| A hosted browser | [Running since 2 January 2027](#the-hosted-browser) |
| Its connection, sealed under a reference | The person's. Not sealed yet |
| A dependency and port whose operations are open, list, press, type, read, photograph and close | To be declared |
| The one-step capability, and `walk-a-page` calling it for each step | To be declared, Gherkin first |
| In the page, the same one-step circuit answered by the page's own browser | To be built: Live preview sends a capability call to the estate today |

#### The hosted browser

Created on 2 January 2027 with the owner's approval. It is Chromium, driven by plain HTTPS requests in the
WebDriver protocol, so a provider needs no browser library. [One template](../../deploy/hosted-browser/template.json)
describes all of it.

| What | Where |
| --- | --- |
| Address | `sidefx-browser-staging.happysky-82114859.eastus2.azurecontainerapps.io` |
| Container app and its environment | `sidefx-browser-staging` and `sidefx-browser-staging-env`, in `sidefx_group`, East US 2 |
| Connection | The container app's secret `connection`: one `https://` address which carries the user and password |
| Size | One browser session at a time. It stops when idle and starts again on the next request |

It has an environment of its own. The staging web apps share one worker with the production site, and the
container environment that already existed belongs to another product.

**Only a gate faces the internet.** Tested locally first, the browser's DevTools WebSocket accepted a live
session's id with no password, and its own switches for that channel hid it without closing it. The gate
checks the password first, refuses every WebSocket and forwards only session and status requests. The browser checks
the password again behind it.

**The password was made by Azure during the deployment.** It is in no file, log or answer. Deploying the
template again replaces it, and the new connection then has to be sealed again.

To seal it, a person copies the secret `connection` from the container app's **Secrets** page in Azure. In
Maintenance they open the estate's [Store Credential](store-credential-2026-12-30.md), press **Run it**, and give
`referenceName` as `SFX_HOSTED_BROWSER` and the copied value as `secret`. The declared port will name that
reference and never the value. An earlier version of this note sent people to the API catalogue's **Security**
page. On 2 January 2027 that left no sealing run behind it.

| Checked at the live address | Result |
| --- | --- |
| 85 requests with no password, with a wrong one, or asking for a WebSocket | None got in |
| Open, list, press, type, read, photograph and close | Each did what was asked, on `www.sidefx.io` and on a small form |
| The password in either container's log | Absent |
| A first request after it had stopped | Answered in 27 seconds, and every check above held again. It had stopped within seven minutes of its last use |

Not established yet: that the runtime kernel can reach it, and how it opens a page which needs a sign-in. It
starts signed out.

### Where it leaves the feature

Twenty cases hold on the kernel and the circuits check names no scenario unproven. Every check this
change touches: kernel 45 (the new one included), `deploy/frontend` 23, desktop 14, the circuits 34,
the declaration 28, `shell-parity` and the rest of `live-circuit` 358, the agent's 271.

## How its cases stand

The repository's revision of the feature was run on the frontend kernel through
`check-what-changed`, which ran every case the change reaches:

```
status HELD · walk-a-page 18 cases, 0 failed
```

Eighteen cases hold across all fifteen scenarios, and none is named as unproven. Seven of the
eighteen are recorded rather than authored:
the `NO_BROWSER` case holds what the wired circuit answered when it was asked for a browser the page
has not got; five hold what the `walk` host answered in the signed-in web browser — three walks that
were made, a picture the page cannot take and a file the screen does not offer; and the seventh holds
what it answered in the desktop client, where a picture can be taken. The other eleven were written
with the feature, so they show the rules hold, not that the host does.

**The checks run once Node 24 is on the path.** `tools/page-circuits/reads.mjs` imports
`registerHooks` from `node:module` to note what each check reads, and `node` on this machine's path
is v20.19.0, which does not export it — so with that Node all 233 checks answer the same
`SyntaxError` whatever the change, and the 233 in `known` above are that, not the change.
`registerHooks` arrived in Node 22.15. Putting `~/.unsloth/node` (v24.22.2) on the path first runs
them: that is how the declaration check above ran, held in 0.4 s, and was recorded with the three
files it reads.

## The walk port can't walk a page

Its declarations were read from the estate on 1 January 2027, in [d2aa87f9](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d2aa87f9-d812-4688-b7a3-c64e1fe6f445) and
[137870ef](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=137870ef-2090-4b97-96b7-53465dbdb51e). This is what its source says, and why
the `walked` step now names [the frontend kernel's `walk` host](#the-walked-step-wired) instead.

| What a walk needs | What the estate holds |
| --- | --- |
| A browser | The provider `sfx-application-walk` is Python that starts Chromium through Playwright. It names the library `python-playwright-v1`, which the estate doesn't hold. The image files in `sfx-api` name no browser |
| To be signed in | It takes a session cookie from the vault. The circuit has no vault step, so it would open the page signed out |
| To fill, picture and read | It only presses |

Live runs of the declared capability agree: in each one that reached it, the walk step answered `WALK_BROWSER_NOT_REALIZED`. Declaring the
capability did not change that. Playwright also starts programs of its own from files, and a run may not install or write a library.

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

1. ~~**Let Project code run a host.**~~ **Done**, and walked from Live preview — the section above.
2. ~~**Fix the terminal wiring in the estate's copy.**~~ **Done** — the section above. The
   terminal was never the fault: `answer` addressed `asked.*` and `walked.*`, names the page
   circuit has and the estate does not, and it now reads `input` and `root`. Every refusal reason
   is reached from the estate and the declared variant reaches the caller. Two things it did not
   close are named there: the walk still runs on a refused request, and no check in this
   repository reads the declaration.
3. **Press safety**, from the review of 1 January 2027, is **done** — the section above. A control
   the page refuses is no longer offered, a step that did not do what was asked stops the walk
   before the next effect, the answer keeps every step it made, and the estate no longer reaches the
   provider for a refused request. An external origin is
   refused at `asked` now, with its own reason, and nothing is opened — the section above. The review's last open
   point — `fresh`, `desktop`, pictures and files waiting on a provider that drives a browser from
   outside the page — is closed too: the desktop client is that provider.
4. ~~**`take-picture` is the one scenario still unproved.**~~ **Done** — the section above. The
   provider that drives a browser from outside the page is the desktop client, which opens the
   walk's window itself and photographs it. Every scenario of the feature is proved: 18 cases hold
   and the circuits check names none as unproven. `fresh`, `desktop` and a picture are realized
   there, and the web still answers `WALK_BROWSER_NOT_REALIZED` for the two browsers it has not got,
   which is what the feature says it should.
5. ~~**Bring the estate's declaration back in step with the feature.**~~ **Done** — the section
   above. The repository holds the rule that writes it from the feature's own circuit and a check
   that fails when the two disagree, and the revision is declared and run on staging. Its `walked`
   still binds `sfx-application-walk-port.v1`, which is the one difference the feature and the
   declaration are allowed, and it stands until something in the estate can drive a browser.
6. ~~**The saved project carries its own copy, and it is behind again.**~~ **Done on 2 January 2027**, in the
   project itself. Its editor takes the feature as it is typed and compiles it, so no repair was needed first.
   Version 18 holds the repository's feature without the desktop picture case, whose one line is 215,000
   characters. Run `a6868ff4` compiled it, and 22 of 22 fixtures hold. What follows is how it stood before.

   **The saved project carried its own copy, and it was behind.** Generation 12's feature was
   byte-identical to this checkout when it was brought up to date and walked from Live preview on
   staging — the section above. Six cases have been added here since: the two Foundry cases, the
   two `step-not-made` cases, `read-file` and the desktop's `take-picture`. Nothing keeps the two in step by itself, and the
   thing to know is that a project has a draft and a kept version: the draft follows the engineer,
   and the version is kept only when they pause after a save, so the IDE can show one feature while
   everyone else opens another.

   Right now nobody can read it at all. `open-project-version` on generation 12 answers
   `UNAVAILABLE · MONGODB_REQUEST_REFUSED`, seven reads across three hours, while
   `read-declared-identities` answers `READ` with 928 declarations — so the estate and the host are
   healthy and it is the project store that is refusing.
7. ~~**No run of this capability has been read in Run analysis.**~~ **Done** — the section
   above. Run `36bb163b` opened on its own circuit names `sfx-application-walk` on the walk step and
   `walk-a-page-result.v1` / `NO_BROWSER` on the answer, and the same outcome is read for every run
   of the capability in one SQL statement. Nothing reads *Unmatched or missing*.
8. ~~**It walks only this application's pages.**~~ **Done** — [Walk any page](#walk-any-page). The
   feature, the rule, the declaration and both clients now take any address; sidefx.io and Yahoo
   Finance are walked as fixtures, the estate revision is declared and run, and the host has a check
   that runs its body in a real page. What remains is that only the desktop client can walk a page
   outside this application, because a page may only read a page of its own origin — which is what
   the feature says, not a gap.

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

### How 2 was read wrong at first

'The scenario's terminal is not taking `answer`'s value' is what this record said, from
`outcomeVariant: VALUE` on the answer cell and a raw answer at the caller. The terminal was taking
it. The expression built a value its own contract refused. Reading a second capability of the same
shape settled it in one run, and reading the graph first — 336 cells, every port and edge correct
— had settled nothing.

### Why 3 waited

> Closed since. Four of the five were proved — the Foundry cases, the two `step-not-made` cases and
> `read-file` — and `take-picture` alone is left, waiting on a provider. See
> [How its cases stand](#how-its-cases-stand).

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
