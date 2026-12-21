# Project code opens on what the page does

[Project scenarios feature](page-project.feature) · [Scenarios contract](../../live-circuit/circuit/agent/frontend/contracts/project-scenarios.schema.json) · [Running a page project](page-project.md)

**Owner's decision, 21 December 2026.** Project code opens on a project's scenarios,
not on a source's circuit. The board and the fixtures that prove each outcome
variant are built together. The coding agent proposes a revision's scenarios
through a catalogue command. A proposal stays **Proposed** until the person
accepts it. This applies the [observation altitudes](../observation-altitudes.md)
and the [scenario decomposition](scenario-decomposition.md) that converted
console files already use. It adds no second model.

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

## What Project code shows

| Altitude | What the board draws | How to move |
| --- | --- | --- |
| Scenario cell (OA5) | The chosen scenario's Input, Event and Outcome, its outcome variants and what stands proven for each | The scenario picker changes scenarios. Pressing the Event descends |
| Event and its operations (OA6) | The operations that discharge the Event, in order, each with what it does. The engine draws them as a circuit written by rule from the scenarios document, as a decomposition's composition is | Pressing an operation descends |
| Mechanic circuit (OA7) | The circuit an operation is bound to, with the operation's steps framed, as the board draws a source today | The crumbs go back up to the same operation, Event and scenario |

The board opens on the first scenario's cell. A press on the picker, the Event,
an operation or a crumb changes only the altitude and the focus. It admits no
run and changes nothing kept. Zoom, Fit and resizing never change the altitude.
Every source stays one press away under **All circuits**, the explicit
inspection of the implementation. A source shared by several operations keeps
one identity, and the crumbs return to the scenario the person came through.

The cell's identity says where it came from: **Proposed** for the agent's
proposal, **Accepted** once the person accepts it. Coverage stays visible:
the steps the operations claim, out of the revision's steps, and every range no
operation claims under **Unassigned**. Unassigned work is never made into a
scenario to raise the count. Each unassigned circuit is a row named by where it
stands in the code, its file and the lines its reading credits there, and the
row opens that circuit. A circuit's id never appears at this altitude.

A project with no scenarios says so. Its board shows the circuits as before,
beside **Propose scenarios**.

## The scenarios document

The scenarios are kept in the project at `scenarios/scenarios.json`, as a
project edit, like a [drawing](page-project.md#save-a-drawing-and-open-it-again).
They are data beside the executable draft. They are never part of its reading
or its revision digest. The
[contract](../../live-circuit/circuit/agent/frontend/contracts/project-scenarios.schema.json)
holds:

- the revision whose circuits the bindings name, by digest, and the run that
  proposed it;
- each scenario's identity (`proposed` or `declared`), label, obligation, input,
  event and outcome variants. Each variant is classified `success`, `refusal`
  or `failure`;
- each operation of the Event, with what it does and its bindings. A binding is
  a source and a first and last step of that source, by name. Ranges say what
  the operation is responsible for, not the order steps run in. A source can
  serve several operations and scenarios;
- the fixtures that prove each variant;
- the ranges no operation claims, each with why;
- whether each element was derived by rule or inferred (`basis`).

Step names are anchors local to a revision. When the project runs a revision
whose digest differs from the document's, every binding is checked again. A
range that still resolves stands. One that doesn't is drawn as stale, and the
scenario's results are `STALE` until the agent proposes again or the person
accepts the rechecked bindings. A binding that names a source or step the
revision doesn't hold is never drawn as if it resolved.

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

For the drawing project the first two fixtures are the ones that failed to tell
two outcomes apart. **Add an item** has the variants `added` (success),
`at-capacity` (refusal) and `drag-active` (refusal).

| Fixture | Given | Do | Expect |
| --- | --- | --- | --- |
| The 64th item is added | `openDrawing` with 63 rows | Press **+ Circle** | `saveDrawing` has 64 rows, and the selected row is Circle 64 |
| The 65th item is refused | `openDrawing` with 64 rows | Press **+ Circle** | `saveDrawing` is unchanged, and the caption reads "Drawing full (64 items)" |

## The agent's proposal

**Propose scenarios** admits one run of `propose-project-scenarios`, a catalogue
command of the coding agent, on the person's press. Its request carries the
project, the revision's digest, an index of its SEJ and the project's files. Its
answer is a scenarios document whose every scenario is `proposed`.

As with reading code into circuits, the rules derive what they can first:

- the events, from the ports and the controls and listeners that bind them;
- the operations each event reaches, from the sources its port calls;
- the outcome variants, from the guards that end a source early.

A model then answers typed questions only: what to call each scenario, which
events serve one obligation, and what each input and variant says. Every element
says whether it was derived or inferred.

The page checks the answer against the contract. It resolves every binding
against the revision before drawing anything. It then keeps the document as a
project edit. Until the active catalogue serves the command, **Propose
scenarios** is drawn as not available yet.

### How the command is built (December 21)

The command's source is
[`docs/coding-agent/propose-project-scenarios/`](../coding-agent/propose-project-scenarios/form.mjs):
the form the API catalogue's New command takes, and its words in `question.json`.
It has three steps:

1. **derive.** This step holds the request to
   [its contract](../../live-circuit/circuit/agent/frontend/contracts/propose-project-scenarios-request.schema.json)
   and refuses anything else. It then derives by rule from the revision's SEJ index:
   - The events are the ports some step binds, each a callback handed to the page.
   - What each event reaches is the circuits its raises call, closed over by
     `directed-graph-closure`.
   - The guards are the completions in those circuits that end them early under a
     condition.

   It then asks the governed `ask-model` command one question: the derivations,
   the code, the circuits' step names and the answer's form. The form is the
   scenarios contract without `identity` and `basis`, with the event's `port`.
2. **ask** invokes `ask-model`.
3. **answer** derives the same again, holds the model's answer to the form asked,
   and gives back each scenario as the contract takes it: proposed and inferred.
   An operation whose circuits the event all reaches is marked derived, and any
   other is marked inferred. Every circuit no operation names is listed as
   unassigned, by rule. An answer outside that form comes back `NOT_PROPOSED`,
   with why.

The page builds the request with `proposalRequestOf`. The index carries each
step's name and provider, the action and port of a step the host carries out,
and whether the step is a guard. It never carries a step's expression.

When the revision runs in the preview, the page first opens it in a fresh frame
there, where the person can see it, nothing pressed. It sends what that frame
shows as `shown`: each element by its tag, its text where it holds no element,
and its short attributes (`shownOf`, limited by `live.shown` in `look.json`).
Fixtures start from that page, so the model takes the names, counts and texts it
expects from what the page shows rather than guessing them from the code. A
revision that runs but cannot be looked at proposes nothing. The page sends no
code or page text that could hold a credential. It holds the answer to the
[result contract](../../live-circuit/circuit/agent/frontend/contracts/propose-project-scenarios-result.schema.json)
and makes the scenarios document with `proposalOf`, proposed by the run that
answered.
[`propose.test.mjs`](../../tools/frontend-kernel/page/propose.test.mjs) runs the
steps with the SEJ engine on the drawing project's revision:

- The rules find the six controls, Move right and the drag as events.
- **+ Circle** reaches `shape`, `full`, `make-shape`, `place` and `select`.
- The guards include `full`'s `completion-7` and `shape`'s `completion-9`.

The command is published and activated from the API catalogue page, one
capability per generation, by `tools/foundry/publish-source.mjs`. Its `revise`
step replaces the published command's steps with the form's. Its fixture
twin keeps `derive` and `answer`, and a declared read answers `ask` with what
`ask-model` answered in a recorded run (`recorded.json`). The twin is published
once that run exists, so its fixture ends in `PROPOSED` on the kernel with only
the model's answer mocked.

### What the live runs showed (December 21)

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

## Acceptance

- Opening a project with scenarios shows one readable cell and the scenario
  picker. No callback names, raw steps or provider calls appear before the
  person descends. Fit and resizing keep the altitude.
- The Event shows only its operations. An operation opens its circuit with its
  steps framed. The crumbs return to the same revision, scenario and fixture.
- The 64th-item fixture is `FIXTURE_PASSED`. The 65th-item fixture claims
  nothing, for `EXPECTED_REFUSAL`. A capture during a drag produces no rows.
- Every binding resolves against the revision, or is shown as stale. Shared use
  is allowed. The coverage counts every step once, and unassigned ranges stay
  listed.
- A changed revision rechecks the bindings, and stale results never stand as
  current.
- Proposing, accepting and rejecting are kept as project edits only on the
  person's press. Nothing else writes the document.

## Open

- A scenario network (OA4) is drawn only for routes the document declares.
  Proposals carry none yet. One callback calling another, shared state or
  adjacent lines establish no route.
- The SEJ downloads stay as they are. A review export that carries the
  scenarios document, its bindings and the export's own byte digest is not
  built yet.
