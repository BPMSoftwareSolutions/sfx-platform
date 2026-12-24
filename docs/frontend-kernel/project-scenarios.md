# Project code transforms a repository into scenario circuits

[Governing principle](../scenario-driven-architecture.md) · [Project scenarios feature](page-project.feature) · [Scenarios contract](../../live-circuit/circuit/agent/frontend/contracts/flow/project-scenarios.v1.schema.json) · [Flow contracts](../../live-circuit/circuit/agent/frontend/contracts/flow/) · [Running a page project](page-project.md) · [Needs](../request-scenario-resolution-backends-2026-12-21.md)

> **What it does today.** This page says what Project code must do. On December 22, no scenario of its five scenes was
> fulfilled. Transform is the only verb that sends a request, and the page can't read its answer. The other four verbs
> name the command they wait on. [Contract traceability](contract-traceability-2026-12-22.md) gives each scenario's
> status, scenario by scenario, with its evidence.

**Owner's decision, 22 December 2026.** The engineer's experience is the first upstream contract
([Scenario-Driven Architecture](../scenario-driven-architecture.md)). In Project code an engineer
presses five verbs, and the coding agent does the work behind each: **Transform**, **Verify**,
**Publish**, **Execute** and **Debug**. They are the five scenes of one service,
`repository-transformation`, each with one canonical `.feature` file whose scenarios are the scene's
steps. The [product contract](../sla/product-contract.md) governs it (*Repository transformation*),
and the [needs](../request-scenario-resolution-backends-2026-12-21.md) name what meets each step.

> As an engineer, I want my AI agent to successfully transform an entire repository of code to
> canonical features, monotonic scenario circuits, with an upstream-to-downstream-consumer flow
> that is formally verifiable with computational fixtures. There should be very little friction in
> this process. I shouldn't see all these unresolved steps and meaningless circuits. (The owner,
> 2026-12-22.)

This replaces what Project code did on December 21: a list of steps no scenario claimed left for the
engineer, a circuit for each function, an HTML card for each scenario, a model asked which events
belong together, and proposals accepted one by one. Those are kept below as dated records only.
Where a record here differs from the governing principle, the principle wins.

> Every project converted to SEJ must resolve into the same canonical scenario
> circuit representation used by the SideFX ontology. The origin of the
> implementation may vary. The meaning, contractual structure, execution
> relationships and inspection behavior must remain invariant. (The review.)

## What failed

An outside review of the editable drawing project
([tiny-svg-editor · fe49bb40](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=f6180f81-a232-3d96-fcf1-87a678e95529))
read its downloaded revision 1 SEJ. Every figure below was reproduced on
21 December 2026 against that file and the platform's current runtime.

| Revision 1 | Observed |
| --- | ---: |
| Modules | 2 |
| Circuit sources, one per port | 31 |
| Step declarations | 778 |
| Steps calling the `embody` provider | 470 |
| Outcomes per source | 1 (`RETURNED`) |
| Scenarios the revision declares | 0 |

The board opened on one source's whole circuit, such as the 76 steps of
`src-main-initialize`. A reviewer had to work out the page's purpose from its
implementation.

The same press also reached two different results that no evidence told apart.
Pressing **+ Circle** on a drawing of 63 items adds Circle 64 and selects it.
Pressing it on a drawing of 64 items leaves the drawing unchanged, and the
caption reads "Drawing full (64 items)". Both runs end in `src-main-on-line-225`
with `RETURNED` and the same result. The kernel's outcome says a circuit
completed. It cannot say which promise the page kept.

On 22 December the owner, looking at the same project with hundreds of steps listed as unassigned:
“are these scenes implicating that the engineer is manually fixing the code conversion to SEJ??”

## The rule

> A scenario is one obligation: one Input, one Event and one Outcome with its
> variants. The Event owns the operations that discharge the obligation. The
> execution's granularity never sets the scenario's granularity.

Extracting a helper, moving a callback to another line or replacing a provider
with an equivalent one keeps the scenarios, their inputs, outcomes and variants.
Only the bindings from operations to steps are checked again. An operation
becomes a scenario of its own only when it has an independent obligation, with
its own input and a result someone can check. Inline the operation: if the
promise to the person is unchanged, its source boundary was never a scenario.

Implementation granularity never determines architectural granularity. A function
gives implementation evidence. It cannot establish the responsibility, outcome or
downstream consumption required of a scenario, so it is never drawn as a circuit of
its own.

## Inspect Project code locally

The web and desktop clients share Project code's addresses. The project identifier is one
encoded query value. Switching views keeps the revision and adds an entry to Back and Forward.

- A project opens at `/circuit/agent?frontend=project&project={project}`, on Assembly.
- Assembly opens at `/circuit/agent?frontend=project&project={project}&view=assembly`.
- Rules opens at `/circuit/agent?frontend=project&project={project}&view=rules`.

Every project opens at its own address on this experience. The views the replay plays
(`agent/js/resolution-view.js`) draw it from the project's own reads, put together by
`agent/js/project-experience.js`. The page shows the project's imported files in Explorer and its
source, with Transform ready to press. The revision is named by its import's commit while every
pinned file still stands, and by the digest of its code otherwise. Opening the address admits no run.
Transform reads the selected catalogue first. The command index and active declarations must agree
on generation and digest. The page checks the proposal's eight steps before it asks the agent once.
Its request is `repository-transformation-request.v1`: the repository's owner and name on its host,
never the project id, and the full commit hash, held to its contract before it is sent. Until then the
dock names the need `agent` and the missing commands.
The page checks the returned project, input revision, SEJ digest, triggers, choices, step coverage,
bindings and circuits before it sends one edit containing the three documents. The inference record
keeps the agent run and input revision. Reopening the project reads that run's output and checks all
three saved files against it. A stale answer cannot supply an assembly. Later actions name their
own needs until their commands can answer them.
Rules names the `resolver` need the same way. Transform is never drawn disabled or called
unavailable. The earlier IDE's Files and GitHub tree, its board and its notes are gone from the
address.

A replay or a capture from the kept evidence proves the views. It never proves the address.
Walk the address itself on a real project, as a person does. The walk reads staging and
aborts every write:

~~~powershell
$env:SFX_SHOW_BROWSER = '1'
$env:NODE_OPTIONS = '--import=./tools/frontend-kernel/register.mjs'
node tools/frontend-kernel/page/project-address.mjs web <project> --missing-agent
node tools/frontend-kernel/page/project-address.mjs desktop <project> --missing-agent
node tools/frontend-kernel/page/project-address.mjs web <project> --missing-agent --deployed
~~~

The first two walk this checkout's clients. `--deployed` walks the web app that
sidefx-web-staging serves. Add `--github` to check the displayed revision and hash the source
shown in the editor for every pinned file. On December 22 all three walks opened the drawing
project `f6180f81-a232-3d96-fcf1-87a678e95529` at `fe49bb40`, checked its one pinned file,
switched views, reloaded Rules and pressed Transform. The dock named the missing agent.
No write was attempted. This walk does not establish a successful transformation. The desktop
walk also checks that Explorer reads the installed version from the shell at launch. The desktop
has no web gateway to answer a release request at `/healthz`.

The inspection tool opens the chosen client on the kept project. It blocks workspace traffic
and admissions. The inspection window alone supplies the project and its scene state.

~~~powershell
$env:NODE_OPTIONS = '--import=./tools/frontend-kernel/register.mjs'
node tools/frontend-kernel/inspect-project.mjs web transform inspect-assembly
node tools/frontend-kernel/inspect-project.mjs desktop transform inspect-assembly
~~~

Run each command in its own terminal. Omit `inspect-assembly` to start with the imported
source. Alt+Right and Alt+Left step through the canonical scenarios. The bottom control
opens the current step's caption. Use the shell's Back and Forward controls to revisit views.

### Check the saved screens

~~~powershell
$env:NODE_OPTIONS = '--import=./tools/frontend-kernel/register.mjs'
$env:SFX_COVERAGE = 'scenario-resolution'
node --test live-circuit/circuit/agent/frontend/resolution-contracts.test.mjs live-circuit/circuit/agent/frontend/resolution.test.mjs
node tools/coverage/styles.mjs scenario-resolution
node tools/coverage/capture.mjs scenario-resolution web
node tools/coverage/capture.mjs scenario-resolution desktop
node tools/coverage/coverage.mjs scenario-resolution
node tools/frontend-kernel/check-project-captures.mjs
~~~

The [Project code map](../coverage/scenario-resolution.json) is the design's map as adopted, byte
for byte: 73 beats ending on 15 screens, 70 captures and 21 adopted contracts. The adoption commit
names the design commit it was read at; no file here does. The Project code map and the
[frontend kernel map](../coverage/frontend-kernel.json) pin the same kernel document.
The resolver runs on `node`. The `embody` profile selects `node-page`, and a callee
uses its own project binding. The gate checks every captured provider and its wire.
The separate capture check verifies PNG digests and dimensions, checks the console and
admissions, and compares each wire with the project bindings and
[shared profiles](../../live-circuit/circuit/sej/data/kernels.json).

## What Project code shows

Project code (`/circuit/agent?frontend=project&project=<id>`) opens on the imported repository in
the editor, with the Explorer sidebar beside it and **Transform** as its primary command. It has
two circuit views on the board's head: **Assembly** and **Rules**. Each has its own address
(`view=<id>`), so Back returns to it. The trail reads Coding agent, Project code, the project and the
view. The two views share the IDE's bar, the camera, the agent's dock and the player's controls.
The board's Expand gives a view the whole width, with the bar above and the dock beside it.

Above every view stand the tiles, each with its icon, its short value and its popup with the full
value: the revision with its digest, discovered, resolved, steps accounted for, fixtures holding,
published, and the binding's digest. Beside them are the project's revisions, each pressed to show
it. Discovery and resolution are separate tiles, so an action nobody found can't inflate resolution.

### The five verbs

The next command follows the revision in the editor, Assembly and the selected circuit:

| Verb | What the engineer gets | Offered |
| --- | --- | --- |
| **Transform** | The agent reads the revision, decomposes every behavior into the responsibilities it serves, infers what no feature explains and accounts for every step. It comes back as canonical features and monotonic scenario circuits, and only a choice no case can decide comes back, once | Until the revision is transformed |
| *(none)* | The one choice is made on the candidates' chips | While a choice is left for the engineer |
| **Verify** | Every case of every scenario runs through its kernel to the outcome it declares, failures included, and the deciding rule runs on its own fixtures in either order | Once every action stands for a feature |
| **Publish** | One approval of the pattern: the catalogue declares each drafted feature, each identity is retained, and the features and their circuits are kept by digest in the identity database through `project-store` | Once every case holds |
| **Execute** | The published circuit runs on project input, a working copy of a fixture or the whole integrated set, through its bound kernels, with the application or terminal beside the active calls | Once the revision is published |
| **Debug** | A failure from Verify or Execute is reproduced, followed to its first difference and source, and a reviewed repair is proved on a separate working revision | When a check or an execution exposes an issue |

Before Transform the board says the project at its revision isn't transformed yet, with Transform as
its one button and the dock's suggested request (“Transform this project into canonical features and
scenario circuits.”). Transform is the engineer's one request: no other press starts any of it, and
opening, refreshing or selecting starts nothing.

### The project in the editor

The original repository is read-only evidence at the commit it was imported at. After Transform, the
editable SEJ files are the executable source of truth. Explorer is a left sidebar, visible by default
beside the open file tabs, source comparison, Assembly, Rules, execution output and debugging:

| In the Explorer | What the engineer can inspect |
| --- | --- |
| Original repository | The pinned source. Compare source opens the corresponding original lines beside the selected SEJ operation |
| `features/` | The canonical Gherkin linked from the selected circuit |
| `circuits/` | One `.sej.json` file per scenario circuit. Expand a file's declared calls, open a callee and return through a caller. Two calls to the same file stay distinct |
| `bindings/` | Executable provider definitions shared by the operations that use them. A binding supports a responsibility and introduces no scenario |
| `fixtures/` | Inputs, expectations and case identities for the circuit |
| `project.json` | The publication manifest with paths and content digests, linking each circuit to its feature, fixtures and calls. The imported repository stays outside it |

Its toggle and Ctrl+B change only the layout. Selecting a chip, operation or nested call reveals the
owning SEJ file in the tree without replacing the drawing; opening a file is a separate action. While
hidden, Explorer keeps tracking the selection, and on restore it expands the ancestors and scrolls the
selected file into view. The tab set, edits, revision, case and paused stack survive the layout change.

Completion candidates are resolved against the schema, the declared providers, the selected
operation and the pinned source, and applying one changes only the selected token. A changed buffer
invalidates prior proof. A named fixture runs against the working content, identified by its digest.
A fixture can be stepped through: pause at an operation, enter its callee, step over a call or return
to the caller. The selected tab, highlighted line, circuit, stack, input, provider and returned value
identify the same invocation. Publish stores only a verified revision, never the imported tree,
cursor state, drafts or unverified changes.

### The assembly (OA2)

**Assembly** opens at the circuit assembly. Its chips are the scenarios the resolution writes and the
members the assembly declares. It is drawn by `console-layout.js`: each chip is `wideView` of its
circuit, sized to its blueprint and placed by `estateGrid`. Each call one chip makes to another is an
arrow:

- it leaves from a pin over the calling operation and runs along the lane above, into the callee's
  side;
- it is labelled by the operation and typed by the callee's request and product;
- it is dashed while declared but not yet run, and solid with its count once a run went through it.

A drafted chip says so on its line until Publish declares it. Beneath stands one band: what is left
for the engineer to decide, each a guide pressed to open it, or, when nothing is, that every step is
accounted for and nothing is left unresolved. Anything left stands on that band, never as an edge.
After Transform the band says nothing is left. Wording on and off changes the labels and never the
meaning's digest.

### The canonical chip

Every scenario and every declared member is drawn as the ontology's chip, the one `wideView` draws
for `request-capability-from-objective-v3`. The chip holds:

- the capability boundary;
- Given, with its fields;
- the Event, with its operations inline;
- the providers, each under the kernel that runs it;
- Then, with its variants;
- the observation band.

A scenario's circuit is written by rule from its declaration, so the same kind of chip comes from a
converted page, a catalogue capability or an estate capability. Nothing draws a scenario as a card, a
summary tile or a simplified stand-in, at any level.

The chip's head names the scenario and its actions. Each action stands at its disposition and is
pressed to tie it out. A member shows what starts it in place of actions. Beside the chip stand the
six facets, each a guide that lights the parts it governs:

| Facet | Lights |
| --- | --- |
| Identity | The capability boundary |
| Intent | The Event |
| Contracts | Given and its fields, Then and its variants |
| Policies | The providers and the kernels over them |
| Evidence | The observation band |
| Bindings | The operations and their slots |

The facets are not a level of their own. An action is tied on its candidate's chip, one numbered tie
for each facet, with the candidates as tabs showing their verdicts. A tie pressed opens expected
beside observed over its two ends, with the verdict. A candidate the agent inferred is marked as
inferred, with the trial's line: what the rule answered for it.

### The drill-down

Each level beneath the assembly is reached by pressing a part of the chip, never chosen from a list:

| Altitude | Pressed | What opens |
| --- | --- | --- |
| OA2, Circuit assembly | Assembly opening | Every chip, its typed calls and the band |
| OA3, Capability circuit | A chip, or its **Open circuit** | The chip at full size, its Event's operations inline |
| OA4, Scenario network | The chip, open | A cell for each case the chip declares, beside the chip |
| OA5, Scenario cell | A cell | The case run on the chip through the kernel: the path it took lit, the variant it reached. A run's own visit answers it where one was kept |
| OA6, Event execution | An operation | Its responsibility, its SEJ and its original lines beside the current case. After code moves, its binding is followed to the new location while the behavior stays the same. A separate action follows a declared call to its canonical scenario, with the path back above |
| OA8, Provider and kernel | A provider | The kernel that ran it and the result its caller received, each returned item checked against the visits and their parent |

The engineer never enters a mechanic circuit (OA7). The drill-down goes from OA6 to OA8, and nothing
on any level opens a function's own circuit. Every level above the one open stays on the path as a
crumb with its code, and pressing it goes back. The drawing project's 778 steps stay inspectable as
the ranges each operation is bound to, and the reading is never drawn in their place. No list of
circuits stands beside the chip.

A press on a chip, a part, a call, a guide, an action, a tie or a cell changes only the altitude and
the focus. It admits no run and changes nothing kept. Zoom, Fit and resizing never change the
altitude.

### A run lights the assembly

A run of a circuit, a fixture's during Verify or an executed one, is recorded through its kernels as
visits. Each visit names its chip, the visit it came from, the operation it came through and the
variant it reached. The run is joined to the assembly by run, revision, parent visit and operation,
and held:

- every visit's chip is in the assembly;
- its parent came earlier;
- the operation is one its parent declares as a call to it;
- its result is a variant its chip declares;
- the run has one root.

A mismatch is reported apart, and the run is drawn only where it holds.

The runs stand as a row above the assembly, each with its visit count. A run pressed turns each call
it went through solid, with its count, and marks each chip with its visits and the variant it
reached. Every chip stays where it was, and a call the run didn't take stays dashed. A run moves
nothing. On a chip, the run is that chip's scenario cell (OA5), answered by its own visits. An
operation that collects results shows each one its callee returned, joined to the child visit by
revision, run, parent and operation; a raw step count never proves a handoff. Two runs can follow the
same calls in the same order and still reach different results, and the overlay shows where they part.

### Any part opens its original lines

On a verified circuit, an input, a provider, an outcome or an operation selected opens the original
lines it came from beside the circuit and the case's result, so the team reviews the circuit against
the code. The selected component and the case stay in view, and selecting an operation leaves its case
lit. `scenarios.js` answers `component-source.v1` from the imported revision and its bindings, never
from a step's name:

- the scenario, the component, the revision and its SEJ digest;
- each contributing range, in the order the circuit runs them, even across modules: the operation it
  serves, the repository, the immutable commit, the file, and its first and last lines;
- each range's link, written from the project's link template, naming the commit and never a branch.

An input's ranges are where its fields are read. An outcome's are where its variant is reached. An
operation's are the ranges it is bound to. A provider's are those of every operation it carries out.
A part with no lines of its own, such as an observation or the boundary, shows the code that
contributed to its result. A range at a later revision claims the imported lines only when its
content still matches them. Otherwise, and wherever a file the range names isn't at that commit, the
component says no verified range exists at this revision, and no link is guessed. The source shows in
colour with the shared editor renderer, the contributing lines marked and a line of context either
side, with Open on GitHub and Copy link on each range.

### Rules

**Rules** draws the resolver's own circuit, its kernel above it, and its fixtures as chips, each with
what it expects. A twin says it is reversed. **Run the fixtures** runs each through the kernel with
`fixtureRunOf`. A fixture holds only by reaching the disposition it declares, and a twin holds only
when it answers what its twin answers. A fixture caught at a contract, or one no step answers, is a
failure to repair, never a pass. The circuit and its fixtures are read from the catalogue by the
resolver's digest, never kept as a copy.

### Execute

Execute is available after publication. The engineer selects current project input, an individual
computational fixture or the integrated circuit's complete set. Execute is no agent turn: the circuit
view sends a `scenario-run-request.v1` straight to `run-scenario-circuit`, with the circuit's content
digest, the mode, the fixture (left out on project input), the input and the input's digest
(`inputRevision`), held to its contract before it is sent. The runner resolves the feature, scenario
and circuit by identity and digest, runs each step through the kernel its binding names (a callee
under its own binding's kernel) and records each visit in `scenario-run.v1` with its parent, the
operation it came through and the variant it reached. Project runs call the bound providers
directly. Only declared external answers can be controlled in isolated fixtures.

- **Run one fixture.** The case's input, expected outcome, actual result, provider visits and
  application output stand together.
- **Edit a fixture.** A working copy of its input and external answers is edited in isolation. Every
  valid edit starts a new invocation and replaces the path and output together; late events from an
  earlier input are discarded. Invalid input clears the prior result and names the field and
  constraint. Reset restores the original case and runs it again. No edit changes the project, the
  canonical fixtures, the verification evidence or the publication.
- **Run the integrated set.** One action starts every fixture of the selected entry circuit, the
  working copy included, every other case from its original data. It keeps running after a
  difference, compares outcomes, values, visit order and effects (including effects a refusal should
  have prevented), and keeps each expected and observed result. Selecting one restores its own path,
  input and output.

What the user received stands beside the circuit. For a project with a user interface, the run keeps
the application's rendered state from this invocation: the selection, what visibly changed, and any
refusal or error. For a command-line project, it keeps the command, its standard output, its standard
error and its exit status, in a terminal. The runner keeps that output as `run-output.v1`.
`invocation-join` ties it to the run, the revision, the input, the circuit and the visits responsible
for it, and answers the scene's outcome, `scenario-execution-result.v1`: `EXECUTED` only when the
declared outcome reached the consumer and the output belongs to this run, revision, input and circuit.
If the output is missing, or belongs to another run, the run ends `UNEXECUTED` with that reason, and
nothing confirms the outcome. A fixture's verdict, an earlier run or a publication record never stands
in for the new run.

### Debug

Debug starts from a failure in Verify or Execute. A declared refusal that matches its contract is an
expected outcome, never an issue.

1. **Reproduce.** The circuit and revision digests and the original fixture or invocation go in a
   `scenario-debug-request.v1`, with the expected and observed outcomes. The case replays with the
   same inputs, controlled external answers and bound kernels, in isolation.
2. **Find the first difference.** Ordered effects are compared from the first difference, and the
   binding is followed to the responsible operation, provider and original source. The imported
   commit is told apart from a changed working line. If reproduction or localization fails, the
   issue stays `ISSUE_OPEN` with the missing evidence.
3. **Review the fix.** The agent proposes a bounded repair in `scenario-repair.v1`: its cause on the
   circuit and in the original lines, the change as SEJ before and after, every affected consumer and
   the revision identities. A repair is `PROPOSED`, then `APPLIED` with its working revision; it is
   never the verified outcome. The reviewed change is applied only on an isolated working revision.
   The original failure, expectation and published revision are kept.
4. **Prove the repair.** The same case reruns, then every affected scenario and downstream consumer.
   Missing or failing checks keep publication blocked. `verify-scenario` answers the scene's outcome,
   `scenario-debug-result.v1`, and the agent's turn ends on it as written. `FIX_VERIFIED` returns to
   the Publish flow and grants no approval.

The request in step 1 is `scenario-debug-request.v1`; its `evidence` is the failing fixture or
invocation with its input, answers, expected outcome and observed effects.

### The dock and what each scene saves

Pressing any tile, chip, call, band guide, facet, part, run, action, tie, cell, step, range or fixture
shows in the dock the record it is drawn from, at its exact pointer, and the process that produced it.
Each is shown in colour, with where it is read from, and pressed again it lets go. The agent's turns
are a headline filled from the record's facts, with the evidence they rest on.

Every scene ends on the **Saves** tile. It sets the way before beside this way. One side counts the
judgements a person would otherwise make by hand: every facet the resolver compared, every step its
scenarios placed, every bound range checked by content, every case run and held, every artifact
stored by digest, and every visit of a run held to its call. The other counts the presses it took.
Each count is read from the real record, the document, the scenario reader's checks, the proof, the
publication and the held runs, so nothing simulated is counted.

### What the engineer sees at every step

Each step of a scene is one scenario of its scene's `.feature` file, with the same id. Its caption is
that scenario's Given, When and Then, drawn by `captionOf`, with the providers that drive its effects
highlighted in the clauses they drive and the scenario's reference beside it. With the caption hidden,
the engineer can still see each clause on the screen:

| Clause | What must be visible in Project code |
| --- | --- |
| Given | The actual input and conditions that distinguish this case |
| When | The operation or interaction and the provider responsible for it |
| Then | The observed result, the comparison that establishes it and its consequence for the consumer |

Each step's `shows` names the field each clause shows, with its glyph, its label and the value it
reads from the state. A caption, a hidden transcript, an offscreen element or a provider's name alone
never satisfies a clause. The replay records the fields on screen in reading order and compares their
values with the contracts and the run data.

## The scenarios document

The scenarios are kept in the project at `scenarios/scenarios.json`, as a project edit, like a
[drawing](page-project.md#save-a-drawing-and-open-it-again). Beside it are the resolution record at
`scenarios/resolution.json`, one answer for each action (contract `project-resolution.v1`), and the
inference record at `scenarios/inference.json`, the model's alternatives, recommended default,
rationale and case comparisons for each unexplained action. All three are data beside the executable
draft, never part of its reading or its revision digest. The
[contract](../../live-circuit/circuit/agent/frontend/contracts/flow/project-scenarios.v1.schema.json)
(`project-scenarios.v1`) is the resolution's document contract with its `contractId` fixed. The old
shape of `project-scenarios.schema.json`, and every reader of it, retire in the same step. It holds:

- the revision whose circuits the bindings name, by digest. `proposed` holds the command, the
  resolver's digest (`rules`) and the run that answered;
- each scenario's identity (`proposed` or `declared`), label, obligation, input, event and outcome
  variants. Each variant is classified `success`, `refusal` or `failure`;
- each scenario's `actions`, and the dispositions it `stands` at;
- a declared member's `trigger` (an entry of the page, or a caller outside the project) and `kernel`,
  with its basis `declared`, or `proposed` while the agent's draft is unpublished;
- each operation of the Event, with what it does and exactly one binding: the ranges of the
  revision's circuits that discharge it (`at`: a circuit, the digest of its bound steps' content and
  their count, `{circuit, content, steps}`), the obligation it `invokes`, whose request it sends and
  whose product it takes back, or the `adapter` that discharges it outside the project. A range that no longer stands marks its
  operation `broken`. Ranges say what the operation is responsible for, not the order steps run in. A
  source can serve several operations and scenarios;
- the fixtures that prove each variant, each a case and the variant it expects;
- each unassigned range, its step count and its `kind`, while Transform is still accounting for it;
- `coverage`: the revision's steps, how many are claimed, and how many are unassigned;
- `digests`, the semantic and the binding;
- whether each element was derived by rule, declared or inferred (`basis`).

A document kept before the digests existed is reprocessed before a completed transformation is shown.
The assembly is computed from this document and the declarations, and nothing about it is stored
beside them.

### The members the assembly declares

The drawing project's assembly declares four members beside what its buttons resolve to: the IDE's
save (`ide.save-drawing`), the drawing's capture (`drawing.capture-drawing`) and the project's file
reads and writes (`project.read-file`, `project.write-file`). No button of the page presses them. Each
is declared with the trigger that starts it and the kernel it runs on, and each is drawn as the same
canonical chip. These are the example's data; nothing in sfx-platform is written for them.

### Two digests

- **Semantic** covers obligations, actions, outcomes and operations, with labels and locations left
  out.
- **Binding** covers every bound range by its content.

A wording change moves neither digest. A move of code moves the binding's digest, never the
meaning's. A person and a check tell a change of meaning from a change of location at a glance.

### Bound by content

Each bound range is found by its content: its circuit, the digest of its steps and their count
(`{circuit, content, steps}`), as a run of steps in a circuit whose digest is the range's. A range
found in its own circuit holds. One found in exactly one other circuit has moved, and is followed
there and drawn with the move (`from → to`, by content). One found nowhere, or in more than one
circuit, doesn't hold: it is `STALE`, and the agent binds it again on the next Transform. No step's
or function's name or position finds a range; step names only label a range already found. A binding
that names a source the revision doesn't hold is never drawn as if it resolved.

### Every step accounted for

Every step of the revision is claimed by a scenario's ranges or a member's. While Transform is still
accounting, a step no responsibility claims is kept as unassigned under one of six kinds, assigned by
the first of the reading's rules that holds (`data/resolution/reading.json`, `assign`), its
`unassigned[].says` written from the kind's words, never typed. The kind tells the agent which
behavior to infer:

| The first rule that holds for a circuit | Kind | What the agent infers |
| --- | --- | --- |
| An operation claims some of its steps: the rest | `outside` | The responsibility the rest serves |
| The library's own module | `library` | What the library is loaded to provide |
| The module starting | `start` | The start-up behavior: what it builds and registers |
| Reached by an action still awaiting resolution | `unresolved` | Claimed once that action is resolved |
| Reached by an entry | `entry` | The behavior the export serves, though no button presses it |
| Reached by a gesture | `gesture` | The behavior the gesture serves |
| Any other | `outside` | The responsibility it serves |

A step no responsibility claims is a gap in the transformation that the agent closes by inferring the
behavior it serves. Transform isn't done while one is left, and none is ever listed for the engineer
to claim. A transformed revision has none. Unassigned work is never made into a scenario to raise the
count.

## Verify: every case reaches its outcome

Each fixture belongs to one outcome variant. It sets the page up (`given`), makes the Event happen as
a person would (`do`), then checks what the page shows (`expect`).

- A step presses an element, sends a pointer event at an element, or calls an export of the entry
  with JSON arguments. An element is found by its text or by a selector.
- A press can say how many `times` it repeats. Each press waits until the circuit the previous press
  started has completed, or until `live.fixtureRepeat` in `look.json` has passed. This fills a page
  the way a person does, so a full drawing is 64 presses of **+ Circle**, not 64 rows written out.
- An expectation reads a probe: the elements a selector matches, or an export's answer. It can pick
  the first row that matches given fields, follow a path, then require a value (`equals`), or require
  the value it had before the Event (`unchanged`).

A fixture runs through its kernel exactly as a real run is resolved, only a provider's answer mocked,
each payload held to its provider's contract. For a page, that is the revision's SEJ on node-page in a
sandboxed frame of its own, never the project's code. The frame is drawn in the preview pane while it
runs, and each step and observation is drawn in place as it happens.

A case holds only by reaching the outcome it declares, failures and refusals included: a case that
declares a refusal holds by reaching that refusal, with the effects it prevents absent, never by being
refused a run. A case caught at a contract, a call no fixture answers, or an outcome missed fails, and
Publish isn't offered while one does. The [shared verifier](../../live-circuit/circuit/sej/js/verify.js)
decides results from the observations, under the [claim rules](../../live-circuit/circuit/sej/data/dispositions.json):

| What the fixture saw | Result |
| --- | --- |
| Every expectation held, for a `success` variant | `FIXTURE_PASSED` |
| Every expectation held, for a `refusal` variant | `EXPECTED_REFUSAL`: the declared refusal reached; it claims no success |
| Every expectation held, for a `failure` variant | `DECLARED_FAILURE`: the declared failure reached |
| An expectation failed | `COUNTEREXAMPLE`, with the fixture as its witness |
| The frame or a probe could not run | `NOT_RUN` or `ERROR`: a failure, never a pass |
| The bindings or the revision moved since | `STALE` |

These results are the verifier's. They are not the resolver's dispositions, and neither is drawn as the
other. In the same turn, the deciding rule runs on its own fixtures (see [Rules](#rules)).

Verify's request is `scenario-verification-request.v1`, which goes to `verify-scenario` directly; the
agent hands it on and its turn ends on what comes back. The verifier answers the scene's outcome,
`scenario-verification.v1`: `VERIFIED` only when every case, handoff and rule fixture holds, bound to
the working SEJ digest it ran on, and `UNVERIFIED` otherwise. A changed buffer makes it stale.

For the drawing project the first two fixtures are the ones that failed to tell two outcomes apart.
**Add an item** has the variants `added` (success), `at-capacity` (refusal) and `drag-active`
(refusal).

| Fixture | Given | Do | Expect |
| --- | --- | --- | --- |
| The 64th item is added | `openDrawing` with 63 rows | Press **+ Circle** | `saveDrawing` has 64 rows, and the selected row is Circle 64 |
| The 65th item is refused | `openDrawing` with 64 rows | Press **+ Circle** | `saveDrawing` is unchanged, and the caption reads "Drawing full (64 items)" |

## Publish: features and circuits stored by digest

Publish is offered once every case holds. One press approves the pattern across every verified
feature of the revision: the `authorization` of its `scenario-publication-request.v1`, which is the
approved pattern's digest, who approved it and when. (`publication-request.v1` is the estate's
publication lifecycle's id, with another shape, and stays there.) The request goes to
`publish-project-scenarios`, and the agent's turn ends on what it answers. The publisher:

1. declares each feature the agent drafted through `declare-feature-obligation`, in its six facets
   with its feature spec in Gherkin, and the estate stores it as given;
2. turns each `PROPOSED` identity to `declared` and retains it through `retain-scenario-identity`;
3. keeps the canonical features, their executable scenario circuits and the scenarios document by
   digest in the identity database, through the catalogue command `project-store` (the owner's decision
   of 2026-12-23, [product contract](../sla/product-contract.md#project-documents-in-identity)), reusing
   content already kept;
4. retrieves the stored artifacts, checks their digests against the verified revision and returns
   the scene's outcome, `published-scenarios.v1`, with the revision, feature and scenario identities,
   digests and storage references. A fixture that misses its outcome, or a revision whose
   verification is stale, is never published.

When the feature and circuit digests are unchanged, only the new binding is stored. That is what a
revision that only moves code does: the agent follows each moved range by content, transforms and
verifies the revision, and Publish stores one document. The *Published* tile stands at the record.
Nothing is published without the engineer's press, and the agent never presses it.

## The agent's proposal

Transform is the engineer's first request to the agent: “Transform this project into canonical
features and scenario circuits.” The transformation agent runs the whole of it in one turn, under the
engineer's authorization, and again on every revision landed after it. It reads the revision into SEJ
with `read-code-into-circuit`, then runs `propose-project-scenarios` on it. No model decides which
actions serve which obligation, what an operation is bound to or a disposition, and nothing caps how
many scenarios a project has.

The turn starts from `repository-transformation-request.v1` and ends on the scene's outcome,
`repository-transformation-result.v1`, as its producer wrote it. `TRANSFORMED` is answered only when
every step is claimed, every operation is bound and every provider stands under a kernel. It claims
no verification, which is Verify's. A choice no case can decide ends the turn on `EXCEPTION`, with the
evidence on both sides. The turn never sets a `contractId` over the one its producer wrote, and never
ends on a status its scene doesn't declare.

### Every action gets an explicit answer

The resolver, `resolve-scenario-obligation`, is a rule set written as SEJ and run by the `node`
kernel. It reads an action's facts beside every obligation declared in scope. For each candidate it
compares identity, policy and effects, and then each case the obligation declares, expected against
observed. Each comparison reaches one facet verdict: `satisfied`, `contradicted`, `unknown`,
`unbound`, `match` or `outside`. The action is answered at one of nine dispositions:

| Disposition | When |
| --- | --- |
| `PROPOSED` | One declaration matches on every facet and no other is left open. Publish declares and retains it |
| `RETAINED` | The obligation published or chosen for this action still matches on every facet |
| `AMBIGUOUS` | More than one declaration matches on every facet. It comes back to the engineer once |
| `INCOMPLETE` | A facet that could decide it isn't known: a case not observed, a binding that doesn't name this action, effects no rule classes. The agent seeks the missing evidence or binding |
| `NO_MATCH` | No declaration in scope fits. The agent infers the responsibility |
| `CONFLICT` | The obligation accepted for this action is contradicted by what it now does. Nothing is replaced silently |
| `STALE` | The evidence belongs to another revision |
| `INVALID_RULESET` | The declarations in scope contradict themselves |
| `NO_PROFILE` | No declaration is in scope for this project |

Only `PROPOSED` and `RETAINED` put an action in a scenario. Each disposition names the fact that is
settled or missing. No total, percentage or confidence is drawn, and no disposition is typed: each is
what the resolver's run reached through the kernel. The answer is the same in either order of
declarations.

### Obligations are declared in six facets and bound

An obligation is declared in six facets: identity, intent, contracts, policies, evidence and
bindings. Its canonical feature spec is linked by identity. Some are declared before Transform. The
rest are the ones the agent inferred and drafted, each marked with what it was inferred from. The
evidence facet names the cases it is observed on, each a setup that says which variant it expects,
and the probe that observes it. Declaring is `declare-feature-obligation`. Binding it to a project is
`bind-feature-obligation`, which keeps the action's request and each operation's binding: its ranges
by the digest of their content, the capability it invokes or its adapter. Where an operation runs
only after another operation's change, the binding keeps that guard (`when`: the operation and its
change). A binding names the revision it holds from (`since`), and a revision reads the latest binding
in its own lineage. Both are the catalogue's authoring, and the estate stores what they compose as
given.

The scenario reader (`scenarios.js`) writes each scenario's SEJ from those declarations: one step for
each operation, its provider the callee, the adapter or the page's provider, and its guard where one
is declared. No operation reads the one before it, and nothing reads an operation's position. A
scenario's step runs on node-page's `embody` provider over its ranges, by the capability it invokes,
or by its adapter, on `node-page` unless its binding names another kernel. A callee stands under its
own binding's kernel.

### How the model selects a default

For an action no declaration explains, and for a behavior no button presses (a gesture, an export, the
start), the agent asks the inference model for a `scenario-inference.v1` answer. The model owns the
recommendation. The resolver independently determines whether it holds. Neither can publish a
declaration.

Every value a declaration classifies reaches the model only through its `x-redact`: its digest, or
masked where it stands. A classification never refuses the transformation, and nothing the model sees
holds a secret's value.

1. The model identifies the action, its source circuit and the revision. It proposes competing
   responsibilities as obligations in six facets, with the computational fixtures that tell them apart.
2. It selects **one default** and explains why the observed effects favor it, with each candidate's
   prediction and the actual observation for every case, including the cases where the candidates
   agree. The default must explain every observation, and every rival must disagree on at least one.
3. The agent checks those claims against the code, bindings, obligations and observations of the
   same revision. An omitted case, a stale observation, a confidence score or list position never
   establishes the choice.
4. The resolver runs on the candidates and facts without the default or its rationale. Only a unique
   result that agrees with the model is drafted. A missing, contradicted or stale recommendation
   returns to the model with the failed comparison, in the same conversation, until it holds. Where
   the cases don't distinguish the alternatives, the agent seeks more evidence. A genuine business
   choice between equally supported declarations comes back once (below).

Only Publish declares a draft. For the drawing project's **Move right**, the model recommends the
nudge: with room on the right the item advances one step, which only the nudge predicts; at the edge
both candidates predict it stays, and that case alone can't decide.

### What the engineer decides is kept

The engineer decides one thing in the whole flow: an `AMBIGUOUS` action, which Transform brings back
once with both consequences, on the candidates' chips. The engineer chooses the obligation it serves
on the candidate's chip. That choice is the act `choose-obligation` (`data/resolution/acts.json`),
pressed beside the answer that calls for it and naming the capability that does it. It is kept as a
project edit and by `retain-scenario-identity` in the catalogue, by project, action and revision, and
the agent never makes it.

Everything else is kept by Publish. Each `PROPOSED` action's identity turns to `declared` and is
retained the same way. From then on the resolver reads it as accepted and answers `RETAINED` while
the facts still fit. When they no longer fit, it answers `CONFLICT`, never a silent replacement.
Reject removes a scenario. A question settled once doesn't come back while the evidence holds.

### How the command is built

The command's source is
[`docs/coding-agent/propose-project-scenarios/`](../coding-agent/propose-project-scenarios/form.mjs):
the form the API catalogue's New command takes, and its words in `question.json`. It keeps its id,
its request and its place in the catalogue. Its steps:

1. **derive.** This step holds the request to
   [its contract](../../live-circuit/circuit/agent/frontend/contracts/propose-project-scenarios-request.schema.json)
   and refuses anything else. It derives by rule from the revision's SEJ index the events (the ports
   some step binds, each a callback handed to the page), what each reaches (the circuits its raises
   call, closed over by `directed-graph-closure`) and the guards (the completions that end those
   circuits early under a condition). It also reads each action's facts from `read-code-into-circuit`
   by the revision's digest, as `project-facts.v1`: its trigger, what it reaches, its effects and
   reads, whether its inventory is complete, and each circuit's original lines. The reader reads every
   file of the commit, with no cap on files, characters or languages, and lists a construct no rule
   writes as a hole the model reads. The page never works the facts out itself.
2. **observe.** Each case runs on the kernel its binding names, asked for as
   `observation-request.v1` and answered as `project-observations.v1`. Where evidence is already kept
   for the revision's SEJ digest, it reads that and runs nothing.
3. **bind.** For each obligation in scope with no binding for this revision, the agent supplies it
   through `bind-feature-obligation`: the action's request and each operation's ranges by content. A
   later revision whose code changed under a binding is bound again the same way.
4. **resolve** runs `resolve-scenario-obligation` once for each action, through the kernel, on the
   action's facts, the evidence and the declarations in scope.
5. **infer** asks the inference model about each unexplained action, as
   [above](#how-the-model-selects-a-default), and drafts only what the resolver confirms.
6. **account.** Every step of the revision is claimed by a scenario's ranges or a member's. A step no
   responsibility claims is a gap the agent closes by inferring the behavior it serves.
7. **word** asks the wording model one question, and only when the engineer has wording on: a label
   for each scenario whose identity, boundaries and bindings are already fixed. The answer is held to
   `scenario-wording.v1`, labels only, and anything else in it is dropped. It changes no id, no
   operation, no binding and no disposition, and names the meaning's digest it leaves as it is. Every
   word of a label is the project's own (its identifiers split into words, its strings and its
   comments), its feature's, or one of the design's plain words (articles, conjunctions and
   prepositions). A label that uses another goes back to the model with the words it failed on. On
   the assembly the engineer can turn the wording off and see each chip's feature title with the same
   meaning's digest.
8. **answer** gives back three documents: the scenarios document (`project-scenarios.v1`), the
   resolution record (`project-resolution.v1`) and the inference record (`scenario-inference.v1`), the
   resolver's verdicts kept distinct from the model's recommendation. The turn ends on
   `repository-transformation-result.v1`.

`question.json` no longer asks the model to propose or group scenarios. Its cap and its association
of each scenario with an event port are removed. The inference question asks for explanations of one
behavior, never for scenarios, and caps nothing. The page keeps the three documents as project edits.
An answer for a revision other than the one the board shows is dropped, even in the same project.

The [local form](../coding-agent/propose-project-scenarios/form.mjs) and
[agent](../coding-agent/transformation-agent/form.mjs) run in
`node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/page/propose.test.mjs`.
The tests use retained readings and fixture model responses. Catalogue generation 102 still selects
the three-step command and twin. `tools/foundry/publish-source.mjs` refuses to reuse the grouped
recording. The revised command and twin need reviewed declarations and fresh governed responses
for inference and wording. Publish and activate separately from the API catalogue page. Check the
selected revisions and verify the twin accounts for every step with the same meaning digest with
wording off and on.

### Evidence is kept by the revision's digest

Transform runs each action on each case in scope through the kernel its binding names: for a page,
node-page in a sandboxed frame of its own, as fixtures run. It records four things apart: the setup,
the probe before, the event and the probe after. The probe after reads what the event left. What each
action did is kept by the revision's SEJ digest at `scenarios/evidence/<digest>.json`. A revision
whose SEJ has the same digest reads that evidence and runs nothing. A revision whose digest differs is
observed again. Its old evidence is never relabelled with the new digest. The observations are
`project-observations.v1`, asked for by `observation-request.v1`, and are read only for a revision with
the same digest: nothing carries an earlier revision's observations into a later one, and a revision
with none of its own is observed, never answered from another's.

### What the live runs showed (December 21)

*A dated record of the model's grouping, which repository transformation replaces.*

The command was published and activated on staging as generations 95, 96 and
97. Each generation was revised from the evidence of the last.

- **Generation 95, run `f0b6ff75`.** The answer was `PROPOSED`: six scenarios
  and 17 fixtures, with every operation derived. The page refused the document
  because three expectations used `find` without a value to require. The
  instructions now say that every expectation requires `equals` or `unchanged`.
- **Generations 96 and 97, runs `d9da87da` and `e7061380`.** Both runs ended
  `RESPONSE_FORMAT_NOT_SATISFIED`. A direct `ask-model` run with the same
  request (`c3339ffa`) stopped normally after 3,553 tokens. Its text is not
  JSON: one closing bracket is missing after a 64-row `openDrawing` argument.
  The model wrote a full drawing as a long nested list and lost count of its
  brackets. A press with `times` removes the list: the instructions now ask for
  presses, never a list of many rows.
- **Generation 98, run `1c4eb196`.** The answer was well formed and `PROPOSED`,
  and the model filled the drawing with a press made 60 times. The page refused
  two scenarios with no input, so the instructions now ask every scenario for at
  least one.
- **Generation 99, run `ba81b776`.** The answer was `PROPOSED` and kept. Its
  fixtures ran in the preview, and the press made 60 times took the drawing to
  "Drawing full (64 items)". Every variant was still a `COUNTEREXAMPLE`. The
  expectations guessed names and transforms the page doesn't show. They also
  required whole elements or left out the element's index. The request now
  carries `shown`, and the instructions say how a value is read.
- **Generation 100, run `8127b2d2`.** The page looked at the revision first
  (24 elements), and the answer was kept. The model named the new items
  correctly (Rectangle 4, Container 2), and every check of the drawing's size
  and caption held. Both at-capacity variants stood `EXPECTED_REFUSAL`: 60
  presses of **+ Rectangle**, then "Drawing full (64 items)" with the drawing
  still at 64. Each success variant still failed on one expectation, which read
  a selector's list as if it were one element (`at: ["attributes", "stroke"]`,
  with no index). The instructions now say that a selector always reads a list.
- **Generation 101.** Each client proposed, kept the answer and ran every
  fixture in its preview, by the person's controls
  (`tools/frontend-kernel/page/project-scenarios.mjs`, 9 of 9 checks in each):
  - The desktop app from this checkout ran run `b29ca0e8`. **Add a rectangle**,
    **Add a container**, **Move right** and **Paint it red** stood
    `FIXTURE_PASSED`, and both at-capacity variants stood `EXPECTED_REFUSAL`.
  - Staging web, release `e408d4e9`, ran run `ccb8d4f7`. All four success
    variants, including **Drop a dragged shape**, stood `FIXTURE_PASSED`. Both
    at-capacity variants and the drop with no drag stood `EXPECTED_REFUSAL`.

  The page sent only the reading, the proposal and the edit that keeps it.
- **The twin, generation 102.** `ask-model` was asked once with the command's
  own question for `ccb8d4f7` (run `20367348`), and its answer is kept in
  `recorded.json`. `propose-project-scenarios-fixture` was published and
  activated with that fixture. The activation receipt didn't arrive within the
  publisher's window. A run of the twin on the kernel (`1b00cb51`) ended
  `PROPOSED` with four scenarios, every operation derived. Its answer equals,
  value for value, what the engine works out for the fixture.

These runs proved that the page fixtures run and decide each variant. They also
showed the model grouping four scenarios out of seven controls, at the cap the
question set. The review named that cap and the port association as no
legitimate boundary, and the resolver now answers both.

## Every contract has its schema

Owner's decision, 22 December 2026 (decision 23 of the plan). Every contract a consumer of the
experience consumes or produces, and each scene's request and outcome, is a JSON Schema of its own,
one file per id, at `live-circuit/circuit/agent/frontend/contracts/flow/<id>.schema.json` (29
contracts, listed in `agent/registry.json`). A versioned one requires its own `contractId` as a
constant. Every value is held to its contract where it is produced and where it is consumed. A
contract named by id and held by no schema binds nothing.

| Scene | Request | Decided by | Outcome | Statuses |
| --- | --- | --- | --- | --- |
| Transform | `repository-transformation-request.v1` | `transformation-agent` | `repository-transformation-result.v1` | `TRANSFORMED`, `EXCEPTION` |
| Verify | `scenario-verification-request.v1` | `verify-scenario` | `scenario-verification.v1` | `VERIFIED`, `UNVERIFIED` |
| Publish | `scenario-publication-request.v1` | `publish-project-scenarios` | `published-scenarios.v1` | `PUBLISHED` |
| Execute | `scenario-run-request.v1` | `invocation-join` | `scenario-execution-result.v1` | `EXECUTED`, `UNEXECUTED` |
| Debug | `scenario-debug-request.v1` | `verify-scenario` | `scenario-debug-result.v1` | `FIX_VERIFIED`, `ISSUE_OPEN` |

- Each request carries exactly its feature's input fields, and the circuit view holds it to its
  contract before it sends it.
- Each outcome states exactly its feature's outcomes and has one producer, the consumer that decides
  it. None is wrapped in another.
- The agent's turn for Transform, Verify, Publish and Debug ends on its scene's outcome as its producer
  wrote it. It never sets another `contractId` and never ends on a status its scene doesn't declare.
- Execute is no agent turn. Verify and Publish reach their outcomes without the agent's direct step:
  the agent hands each request on and ends its turn on what comes back.
- The contracts in between are named the same way: `project-facts.v1`, `observation-request.v1`,
  `project-observations.v1`, `scenario-inference.v1`, `scenario-wording.v1`, `project-resolution.v1`,
  `project-scenarios.v1`, `feature-obligation.v1`, `accepted-identity.v1` (with the evidence it was
  accepted on, by digest), `identity-choice.v1` (the engineer's one choice), `component-source.v1`,
  `circuit-selection.v1`, `project-assembly.v1`, `working-project.v1`, `scenario-run.v1`,
  `run-output.v1`, `scenario-repair.v1`, `sej-source` and `feature-spec`.
- A consumer serves exactly the scenarios whose captions name it, each provider row of a feature is of
  its consumer's kind (`capability`, `model`, `statement`, `platform`, `agent` or `module`), and within
  each scene every provider stands on a path from the scene's request to its outcome.

The catalogue's forms are published whole from the API catalogue page, each on the owner's word: the
resolver from its own SEJ source in this repository, discovery as the whole form its consumer contract
names, the publisher beyond a local form, the reader over the whole repository, and the binding,
declaring and identity services declared and activated there. The transformation agent is bound in
the catalogue generation that serves Project code.

`agent/frontend/resolution-flow.test.mjs` holds these rules. Each consumer's behavior is proven by its
fixtures, kept as data under `tools/frontend-kernel/page/fixtures/consumers/`, one file per consumer,
each fixture naming the clause of the consumer contract it proves.

## Acceptance

The five scenes of the design are the acceptance, each walked by its own `.feature` file scenario by
scenario, replayed against Project code by `agent/frontend/resolution.test.mjs` and done against
staging by the owner:

- **Transform.** The project opens not transformed yet, with Transform as its one button. One press
  comes back as the assembly with every step accounted for and nothing unresolved, every chip a named
  scenario of a canonical feature, drafted ones marked, and the one choice no case can decide brought
  back once. Wording on and off gives the same meaning's digest.
- **Verify.** Every case runs through its kernel and holds, a declared failure by reaching it, and the
  resolver's fixtures each reach their disposition, twins alike. Any input, provider, outcome or
  operation of a verified circuit opens its original lines at the imported commit.
- **Publish.** The drafted features are declared, every action stands `RETAINED`, and the features,
  their circuits and the document are stored and read back by digest. A revision that only moves code
  stores only its new binding, the meaning's digest unchanged.
- **Execute.** A published circuit runs on project input, a working copy of a fixture and the whole
  integrated set, through its bound kernels, lighting its path on the same assembly with the
  application or terminal beside it, and the published project and verification evidence unchanged.
- **Debug.** A failing case is reproduced, followed to its first difference and original source, and
  a reviewed repair is proved on a new revision against the unchanged case and its consumers, the
  original failure and publication kept.

Nothing writes the documents but the engineer's verbs and the one choice. The 64th-item fixture is
`FIXTURE_PASSED`, and the 65th-item fixture reaches its declared refusal, `EXPECTED_REFUSAL`.

## Open

- A scenario network (OA4) is drawn only for routes the document declares.
  Proposals carry none yet. One callback calling another, shared state or
  adjacent lines establish no route.
- The SEJ downloads stay as they are. A review export that carries the
  scenarios document, its bindings and the export's own byte digest is not
  built yet.
