# Project code opens on what the page does

[Project scenarios feature](page-project.feature) · [Scenarios contract](../../live-circuit/circuit/agent/frontend/contracts/project-scenarios.schema.json) · [Running a page project](page-project.md) · [Needs](../request-scenario-resolution-backends-2026-12-21.md)

**Owner's decision, 21 December 2026.** Project code opens on a project's scenarios,
not on a source's circuit. The board and the fixtures that prove each outcome
variant are built together. The coding agent proposes a revision's scenarios
through a catalogue command. A proposal stays **Proposed** until the person
accepts it. This applies the [observation altitudes](../observation-altitudes.md)
and the [scenario decomposition](scenario-decomposition.md) that converted
console files already use. It adds no second model.

**Adopted the same day: deterministic scenario resolution.** The team's review
found that Project code deviated in three places. It drew each scenario as an
HTML card of its own. It fed each operation the one before it. It asked a model
which events belong together, capped at four scenarios each tied to an event
port. The owner adopted the design that removes all three. Scenarios are resolved
by rule, and Project code opens on the circuit assembly (OA2). Every scenario is
the ontology's canonical chip, and every level beneath it is a drill-down on the
chip's own parts. The [product contract](../sla/product-contract.md) governs it
(*Deterministic scenario resolution*). The
[needs](../request-scenario-resolution-backends-2026-12-21.md) name what meets
each step. The sections below say what Project code does under that design. The
model's grouping it replaces is kept as a dated record under
[What the live runs showed](#what-the-live-runs-showed-december-21).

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

Implementation granularity never determines architectural granularity. For every
supported conversion, Project code shows the declaration or rule that connects
each scenario to its implementation. Where that connection can't be established,
the implementation is kept and the specific missing fact is reported.

## What Project code shows

Project code (`/circuit/agent?frontend=project&project=<id>`) has two views, on
the board's head: **Assembly** and **Rules**. Each has its own address
(`view=<id>`), so Back returns to it. The trail reads Coding agent, Project code,
the project and the view. Both views share the IDE's bar, the camera, the agent's
dock and the player's controls. The files, source and preview panes, and the
panes under the board (Checks, SEJ, Change, Path, Receipt), stay where they are
and do what they do. The board's Expand gives a view the whole width, with the
bar above and the dock beside it.

Above every view stand the tiles:

- the revision, with its digest;
- discovered: the triggers observed, of the triggers found;
- resolved: the actions settled, of the actions observed;
- the steps claimed;
- the rule set;
- the meaning's and the binding's digests.

Beside them are the revisions landed, each pressed to show it. Discovery and
resolution are separate tiles, so an action nobody found can't inflate
resolution.

### The assembly (OA2)

Project code opens on **Assembly**, at the circuit assembly. Conversion is
agentic from the start (the owner's decision, 2026-12-21): once conversion makes
a revision, the coding agent makes its assembly itself, and the engineer's first
sight is an assembled architecture to review. Opening, refreshing or selecting
starts nothing. Project code never falls back to a wall of source circuits: once
a revision runs and no scenario is kept for it, the board stands where the
assembly goes and says how it stands (being made, not made and why, not
available, or not made yet), and **As read** shows the revision as the code reads
it. A revision kept before its conversion was agentic has its assembly made on
the person's press until a governed migration makes it. Once resolved, the board
shows the assembly. **As read** and **Assembly** switch between the two on the same
revision, so the person sees the granular reading become a few chips.

The assembly is drawn by `console-layout.js`. Its chips are the scenarios the
resolution writes and the members the assembly declares. Each chip is `wideView`
of its circuit, sized to its blueprint and placed by `estateGrid`. Each call one
chip makes to another is an arrow:

- it leaves from a pin over the calling operation and runs along the lane above,
  into the callee's side;
- it is labelled by the operation and typed by the callee's request and product;
- it is dashed while proposed, and solid with its count once a recorded run went
  through it.

What is still unresolved stands on a band of guides beneath, never as an edge.
The band holds each open action, each call to a chip the assembly doesn't hold,
each operation whose range no longer stands, and the steps no scenario claims, by
kind. Each guide is pressed to open what it stands for. **Observe again** and
**Accept the proposals** stand beside the assembly while anything is proposed.

### The canonical chip

Every scenario and every declared member is drawn as the ontology's chip, the one
`wideView` draws for `request-capability-from-objective-v3`. The chip holds:

- the capability boundary;
- Given, with its fields;
- the Event, with its operations inline;
- the providers, each under the kernel that runs it;
- Then, with its variants;
- the observation band.

A scenario's circuit is written by rule from its declaration, so the same kind of
chip comes from a converted page, a catalogue capability or an estate capability.
Nothing draws a scenario as a card, a summary tile or a simplified stand-in, at
any level.

The chip's head names the scenario and its actions. Each action stands at its
disposition and is pressed to tie it out. A member shows what starts it in place
of actions. Beside the chip stand the six facets, each a guide that lights the
parts it governs:

| Facet | Lights |
| --- | --- |
| Identity | The capability boundary |
| Intent | The Event |
| Contracts | Given and its fields, Then and its variants |
| Policies | The providers and the kernels over them |
| Evidence | The observation band |
| Bindings | The operations and their slots |

The facets are not a level of their own. An open action is tied on its
candidate's chip, one numbered tie for each facet, with the candidates as tabs
showing their verdicts. A tie pressed opens expected beside observed over its two
ends, with the verdict. The acts the answer calls for stand beside it, each
showing its change as SEJ, before beside after.

### The drill-down

Each level beneath the assembly is reached by pressing a part of the chip, never
chosen from a list:

| Altitude | Pressed | What opens |
| --- | --- | --- |
| OA2, Circuit assembly | Project code opening | Every chip, its typed calls and the unresolved boundary |
| OA3, Capability circuit | A chip, or its **Open circuit** | The chip at full size, its Event's operations inline |
| OA4, Scenario network | The chip, open | A cell for each case the chip declares, beside the chip |
| OA5, Scenario cell | A cell | The case run on the chip through the kernel: the path it took lit, the variant it reached. A recorded run's own visit answers it where one was kept |
| OA6, Event execution | An operation | An operation that invokes another capability opens that capability's chip in its place, with the path back above. One bound to the project's own circuits goes down to OA7 |
| OA7, Mechanic circuit | A bound operation | The project's circuits behind the operation, at full size, the steps its ranges claim lit, and in a run the steps the kernel ran. **Open complete execution circuit** gives every bound circuit of the chip at once |
| OA8, Provider realization | A step | Its SEJ, its provider and the kernel that runs it |

Every level above the one open stays on the path as a crumb with its code, and
pressing it goes back. The drawing project's 778 steps stay inspectable this
way, and the reading is never drawn in their place. No list of circuits stands
beside the chip: **All circuits**, the list beside the board, is gone, and
*As read* shows every circuit at once.

A press on a chip, a part, a call, a guide, an action, a tie or a cell changes
only the altitude and the focus. It admits no run and changes nothing kept.
Zoom, Fit and resizing never change the altitude.

### A recorded run lights the assembly

A run of a member's entry, such as the save on each of its cases, is recorded
through the page kernel as visits. Each visit names its chip, the visit it came
from, the operation it came through and the variant it reached. The run is
joined to the assembly by run, revision, parent visit and operation, and held:

- every visit's chip is in the assembly;
- its parent came earlier;
- the operation is one its parent declares as a call to it;
- its result is a variant its chip declares;
- the run has one root.

A mismatch is reported apart, and the run is drawn only where it holds.

The runs stand as a row above the assembly, each with its visit count. A run
pressed turns each call it went through solid, with its count, and marks each
chip with its visits and the variant it reached. Every chip stays where it was,
and a call the run didn't take stays dashed. A run moves nothing: it never adds,
removes or rearranges a chip or a call. On a chip, the run is that chip's
scenario cell (OA5), answered by its own visits. At OA7 it lights the steps the
kernel ran.

### Rules

**Rules** draws the resolver's own circuit, its kernel above it, and its fixtures
as chips, each with what it expects. A twin says it is reversed. **Run the
fixtures** runs each through the kernel with `fixtureRunOf`. A fixture holds only
by reaching the disposition it declares, and a twin holds only when it answers
what its twin answers. A fixture caught at a contract, or one no step answers, is
a failure to repair, never a pass. The circuit and its fixtures are read from the
catalogue by the resolver's digest, never kept as a copy.

### The dock and what each scene saves

Pressing any tile, chip, call, guide, facet, part, run, action, tie, cell, step,
unassigned range or fixture shows in the dock the record it is drawn from, at its
exact pointer, and the process that produced it. The agent's turns are a
headline filled from the record's facts, with the evidence they rest on.

The **Saves** tile sets the way before beside this way. One side counts the
judgements a person would otherwise make by hand: every facet the resolver
compared, every step its scenarios placed, every bound range checked by content,
and every visit of a recorded run held to its call. The other counts the presses
it took. Each count is read from the real record, the document, the scenario
reader's checks and the held runs, so nothing simulated is counted.

## The scenarios document

The scenarios are kept in the project at `scenarios/scenarios.json`, as a
project edit, like a [drawing](page-project.md#save-a-drawing-and-open-it-again).
Beside it the resolution record is kept at `scenarios/resolution.json`: one
answer for each action (contract `project-resolution.v1`). Both are data beside
the executable draft. They are never part of its reading or its revision digest.
The
[contract](../../live-circuit/circuit/agent/frontend/contracts/project-scenarios.schema.json)
(`project-scenarios.v1`) holds:

- the revision whose circuits the bindings name, by digest. `proposed` holds
  the command, the resolver's digest (`rules`) and the run that answered;
- each scenario's identity (`proposed` or `declared`), label, obligation, input,
  event and outcome variants. Each variant is classified `success`, `refusal`
  or `failure`;
- each scenario's `actions`, and the dispositions it `stands` at;
- a declared member's `trigger` (an entry of the page, or a caller outside the
  project) and `kernel`, with its basis `declared` and no disposition to stand
  at, since no action of the page resolves to it;
- each operation of the Event, with what it does and exactly one binding. The
  binding is one of three. It can be the ranges of the revision's circuits that
  discharge it (`at`: a circuit, and a first and last step where the range is
  part of one). It can be the obligation it `invokes`, whose request it sends and
  whose product it takes back. Or it can be the `adapter` that discharges it
  outside the project. A range that no longer stands marks its operation
  `broken`. Ranges say what the operation is responsible for, not the order
  steps run in. A source can serve several operations and scenarios;
- the fixtures that prove each variant, each a case and the variant it expects;
- each unassigned range, its step count and its `kind`;
- `coverage`: the revision's steps, how many are claimed, and how many are
  unassigned;
- `digests`, the semantic and the binding;
- whether each element was derived by rule, declared or inferred (`basis`). The
  resolution writes `derived` for what an action's facts resolve and `declared`
  for a member. It never writes `inferred`.

### The members the assembly declares

The drawing project's assembly declares four members beside what its buttons
resolve to: the IDE's save (`ide.save-drawing`), the drawing's capture
(`drawing.capture-drawing`) and the project's file reads and writes
(`project.read-file`, `project.write-file`). No button of the page presses them.
Each is declared with the trigger that starts it and the kernel it runs on, and
each is drawn as the same canonical chip.

### Two digests

- **Semantic** covers obligations, actions, outcomes and operations, with labels
  and locations left out.
- **Binding** covers every bound range by its content.

A wording change moves neither digest. A move of code moves the binding's
digest, never the meaning's. A person and a check tell a change of meaning from
a change of location at a glance. A document kept before this change has no
digests. It is drawn as before, with **Resolve scenarios** offered, and resolving
writes it in the new form. The assembly is computed from this document and the
declarations, and nothing about it is stored beside them.

### Bound by content

Each bound range holds by the digest of its content, never by name alone. A range
whose content is where it was holds. One whose content moved to another circuit
is followed there and drawn with the move (`from → to`, by content). One whose
content is gone is `STALE`, and its scenario stands at it until the person binds
it again. Step names stay anchors inside a range, never the test of one. A
binding that names a source or step the revision doesn't hold is never drawn as
if it resolved.

### Every step claimed or given its reason

Every step of the revision is claimed by an operation, or unassigned under one
of six kinds. The kind is assigned by the first of the reading's rules that
holds (`data/resolution/reading.json`, `assign`), and `unassigned[].says` is
written from the kind's words, never typed:

| The first rule that holds for a circuit | Kind | What it says |
| --- | --- | --- |
| An operation claims some of its steps: the rest | `outside` | No operation of a resolved obligation claims it |
| The library's own module | `library` | The library's own module, run when it loads |
| The module starting | `start` | The page starting: it builds the board and registers each control. No obligation is settled by it |
| Reached by an action still awaiting resolution | `unresolved` | Reached by an action whose resolution has not settled the obligation it serves: its steps are claimed once it does |
| Reached by an entry | `entry` | An export the page offers. The observation adapter reads and sets the drawing through it; no declared obligation names it |
| Reached by a gesture | `gesture` | A gesture the reading found and no declared case exercises yet. It counts against discovery, never against resolution |
| Any other | `outside` | No operation of a resolved obligation claims it |

Each step is claimed at least once or unassigned, never both. Unassigned work is
never made into a scenario to raise the count.

Accept and Reject are the person's. Each is kept as a project edit of the
document: Accept turns a scenario's identity to `declared`, Reject removes it.
Nothing is promoted by opening, navigating or proposing again.

## Proving an outcome variant

Each fixture belongs to one outcome variant. It sets the page up (`given`),
makes the Event happen as a person would (`do`), then checks what the page shows
(`expect`).

- A step presses an element, sends a pointer event at an element, or calls an
  export of the entry with JSON arguments. An element is found by its text or by
  a selector.
- A press can say how many `times` it repeats. Each press waits until the
  circuit the previous press started has completed, or until `live.fixtureRepeat`
  in `look.json` has passed. This fills a page the way a person does, so a full
  drawing is 64 presses of **+ Circle**, not 64 rows written out.
- An expectation reads a probe: the elements a selector matches, or an export's
  answer. It can pick the first row that matches given fields, follow a path,
  then require a value (`equals`), or require the value it had before the Event
  (`unchanged`).

A fixture runs on the revision's SEJ on node-page in a sandboxed frame of its
own, never the project's code. The frame is drawn in the preview pane while it
runs, and each step and observation is drawn in place as it happens. The frame
keeps the page's live objects. It reports only what each expectation saw and
which sources completed, with their outcomes.

The [shared verifier](../../live-circuit/circuit/sej/js/verify.js) decides
results from those observations, under the
[claim rules](../../live-circuit/circuit/sej/data/dispositions.json):

| What the fixture saw | Result |
| --- | --- |
| Every expectation held, for a `success` variant | `FIXTURE_PASSED` |
| Every expectation held, for a `refusal` variant | Nothing claimed, `EXPECTED_REFUSAL`: evidence that the page refuses as declared, never a pass |
| Every expectation held, for a `failure` variant | Nothing claimed, `DECLARED_FAILURE` |
| An expectation failed | `COUNTEREXAMPLE`, with the fixture as its witness |
| The frame or a probe could not run | Nothing claimed, `NOT_RUN` or `ERROR` |
| The bindings or the revision moved since | `STALE` |

A scenario stands proven by fixtures only when each of its `success` variants
has a passing fixture. A `RETURNED` outcome is evidence that a circuit
completed, kept beside the result. It never stands for a variant.

These results are the verifier's. They are not the resolver's dispositions, and
neither is drawn as the other.

For the drawing project the first two fixtures are the ones that failed to tell
two outcomes apart. **Add an item** has the variants `added` (success),
`at-capacity` (refusal) and `drag-active` (refusal).

| Fixture | Given | Do | Expect |
| --- | --- | --- | --- |
| The 64th item is added | `openDrawing` with 63 rows | Press **+ Circle** | `saveDrawing` has 64 rows, and the selected row is Circle 64 |
| The 65th item is refused | `openDrawing` with 64 rows | Press **+ Circle** | `saveDrawing` is unchanged, and the caption reads "Drawing full (64 items)" |

## The agent's proposal

The coding agent starts one run of `propose-project-scenarios`, a catalogue
command of its own, by itself: once for each revision conversion makes that has
no scenario kept for it (the owner's decision, 2026-12-21). The person never has
to ask first, and opening a project asks nothing. A proposal that fails says why
on the board, and **Resolve scenarios** asks again. Its request carries the
project, the revision's digest, an index of its SEJ and the project's files.
The command resolves by rule. No model decides which actions serve which
obligation, what an operation is bound to or a disposition, and nothing caps how
many scenarios a project has.

### Every action gets an explicit answer

The resolver, `resolve-scenario-obligation`, is a rule set written as SEJ and run
by the `node` kernel. It reads an action's facts beside every obligation declared
in scope. For each candidate it compares identity, policy and effects, and then
each case the obligation declares, expected against observed. Each comparison
reaches one facet verdict: `satisfied`, `contradicted`, `unknown`, `unbound`,
`match` or `outside`. The action is answered at one of nine dispositions:

| Disposition | When |
| --- | --- |
| `PROPOSED` | One declaration matches on every facet and no other is left open. It stays proposed until the person accepts it |
| `RETAINED` | The obligation accepted for this action still matches on every facet |
| `AMBIGUOUS` | More than one declaration matches on every facet. The person settles which one the action serves |
| `INCOMPLETE` | A facet that could decide it isn't known: a case not observed, a binding that doesn't name this action, effects no rule classes |
| `NO_MATCH` | No declaration in scope fits |
| `CONFLICT` | The obligation accepted for this action is contradicted by what it now does. Nothing is replaced silently |
| `STALE` | The evidence belongs to another revision |
| `INVALID_RULESET` | The declarations in scope contradict themselves |
| `NO_PROFILE` | No declaration is in scope for this project |

Only `PROPOSED` and `RETAINED` put an action in a scenario. Each disposition
names the fact that is settled or missing. No total, percentage or confidence is
drawn, and no disposition is typed: each is what the resolver's run reached
through the kernel. The answer is the same in either order of declarations.

### Obligations are declared in six facets and bound

An obligation is declared in six facets: identity, intent, contracts, policies,
evidence and bindings. Its canonical feature spec is linked by identity. The
evidence facet names the cases it is observed on, each a setup that says which
variant it expects, and the probe that observes it. Declaring is
`declare-feature-obligation`. Binding it to a project is
`bind-feature-obligation`, which keeps the action's request and each
operation's binding: its ranges by the digest of their content, the capability
it invokes or its adapter. Where an operation runs only after another
operation's change, the binding keeps that guard (`when`: the operation and its
change). Both are the catalogue's authoring, and the estate stores what they
compose as given.

The scenario reader (`scenarios.js`) writes each scenario's SEJ from those
declarations: one step for each operation, its provider the callee, the adapter
or the page's provider, and its guard where one is declared. No operation reads
the one before it, and nothing reads an operation's position. An operation
depends on what its binding declares: the ranges it is bound to, the capability
it invokes, the adapter that discharges it, or the change it waits on. A
scenario's step runs on node-page's `embody` provider over its ranges, by the
capability it invokes, or by its adapter, on `node-page` unless its binding names
another kernel. A callee stands under its own binding's kernel.

### What the person settles is kept

Accept turns each `PROPOSED` action's identity to `declared`. It is kept two
ways: as a project edit of the document, and by `retain-scenario-identity` in
the catalogue, by project, action and revision. From then on the resolver reads
it as accepted and answers `RETAINED` while the facts still fit. When they no
longer fit, it answers `CONFLICT`.

Three acts (`data/resolution/acts.json`) each stand beside the answer that calls
for them, and each names the capability that does it:

- **Bind** supplies the binding an `INCOMPLETE` action lacks, through
  `bind-feature-obligation`.
- **Declare** declares the obligation a `NO_MATCH` action serves, from the
  feature spec the agent scaffolds from its facts, through
  `declare-feature-obligation`.
- **This action serves**, the act `choose-obligation`, settles an `AMBIGUOUS`
  action on the candidate's chip, kept through `retain-scenario-identity`.

Reject removes a scenario. A question settled once doesn't come back while the
evidence holds.

### How the command is built (December 21)

The command's source is
[`docs/coding-agent/propose-project-scenarios/`](../coding-agent/propose-project-scenarios/form.mjs):
the form the API catalogue's New command takes, and its words in `question.json`.
It keeps its id, its request and its place in the catalogue. It has four steps:

1. **derive.** This step holds the request to
   [its contract](../../live-circuit/circuit/agent/frontend/contracts/propose-project-scenarios-request.schema.json)
   and refuses anything else. It then derives by rule from the revision's SEJ index:
   - The events are the ports some step binds, each a callback handed to the page.
   - What each event reaches is the circuits its raises call, closed over by
     `directed-graph-closure`.
   - The guards are the completions in those circuits that end them early under a
     condition.

   It also reads each action's facts from `read-code-into-circuit` by the
   revision's digest: its trigger, what it reaches, its effects and reads, and
   whether its inventory is complete.
2. **resolve** runs `resolve-scenario-obligation` once for each action, through
   the kernel, on the action's facts and the declarations in scope.
3. **word** asks `ask-model` one question, and only when the person has wording
   on: a label for each scenario whose identity, boundaries and bindings are
   already fixed. The answer is held to a form with labels only, and anything
   else in it is dropped. It changes no id, no operation, no binding and no
   disposition. With wording off, every label is the declaration's own, and the
   meaning's digest is the same either way.
4. **answer** gives back two documents: the scenarios document and the
   resolution record, one answer for each action.

`question.json` no longer asks the model to propose or group scenarios. Its cap
and its association of each scenario with an event port are gone: how many
scenarios a project has, and which actions each serves, is what the resolver
answers.

The page builds the request with `proposalRequestOf`. The index carries each
step's name and provider, the action and port of a step the host carries out,
and whether the step is a guard. It never carries a step's expression. The page
holds the answer to the
[result contract](../../live-circuit/circuit/agent/frontend/contracts/propose-project-scenarios-result.schema.json)
and keeps both documents as project edits. An answer for a revision other than
the one the board shows is dropped, even in the same project.

The command is published and activated from the API catalogue page, one
capability per generation, by `tools/foundry/publish-source.mjs`. Its `revise`
step replaces the published command's steps with the form's. Its fixture twin
keeps derive, resolve and answer, and `word` is answered from a recorded run
(`recorded.json`). The twin ends at `PROPOSED` with wording off and with wording
on, and the meaning's digest is the same both ways.

### Evidence is kept by the revision's digest

**Observe again** presses each action on each case in scope, on node-page in a
sandboxed frame of its own, as fixtures run. It records four things apart: the
setup, the probe before, the event and the probe after. The probe after reads
what the event left. What each action did is kept by the revision's SEJ digest at
`scenarios/evidence/<digest>.json`. A revision whose SEJ has the same digest
reads that evidence and runs nothing. A revision whose digest differs is observed
again. Its old evidence is never relabelled with the new digest.

### What the live runs showed (December 21)

*A dated record of the model's grouping, which deterministic resolution replaces.*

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

## Acceptance

The six scenes of the design are the acceptance, replayed against Project code by
`agent/frontend/resolution.test.mjs` and done against staging by the owner:

- **Resolve.** The drawing project opens as read, then resolves into its
  assembly. Each add control is `PROPOSED` for the add obligation on one chip,
  every other action stands at its own disposition on the boundary, and *As read*
  stays one press away. Wording on and off gives the same meaning's digest.
- **Assembly.** The save flow is run over the same assembly and drilled down on
  its chip, from the assembly to one step's provider. Each recorded run lights
  its path, and every chip stays where it was.
- **Ambiguous.** A button two obligations both fit stands `AMBIGUOUS`, is settled
  by the person once, and reads back as `RETAINED`.
- **Counterexample.** A change that breaks an accepted scenario is caught,
  observed at its own revision and repaired. The old evidence stays with its own
  revision.
- **Stale.** A scenario is kept when its code moves: each range is followed by
  its content, the binding's digest moves and the meaning's doesn't.
- **Rules.** The resolver's fixtures each reach their disposition, in either
  order of declarations, twins alike.

Proposing, accepting, choosing and rejecting are kept only on the person's
press. Nothing else writes the document. The 64th-item fixture is
`FIXTURE_PASSED`, and the 65th-item fixture claims nothing, for
`EXPECTED_REFUSAL`.

## Open

- A scenario network (OA4) is drawn only for routes the document declares.
  Proposals carry none yet. One callback calling another, shared state or
  adjacent lines establish no route.
- The SEJ downloads stay as they are. A review export that carries the
  scenarios document, its bindings and the export's own byte digest is not
  built yet.
