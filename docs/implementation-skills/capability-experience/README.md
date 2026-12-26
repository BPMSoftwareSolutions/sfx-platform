# The capability experience

Implementation guide. The [product contract](../../sla/product-contract.md) governs
(its row *The capability experience*). Every tool this work needs is a [deterministic SEJ project in Project code](../../sla/product-contract.md#every-tool-is-an-sej-project-in-project-code). A script may only check.

The capability experience shows a run the way the person who asked for it lives it. Each
capability the run executes stands as a UI component under its own **UI/UX contract**: a JSON
document aligned with the capability's contract and its scenario circuit. Its steps light and act
out what they do. A capability that a step hands the work to opens as its own card. The sources it
consults fill as they return, its values appear as they become known, and every end reads in its
tone.

Live experience has its own address and artwork. Both addresses mount Explorer once.
`live-watch.js` changes the visible presentation on navigation and keeps the same
objective composer, observer, run records, declaration reads and replay clock in memory.
Run submits the typed or dictated objective to OV3 through the existing controller.
Playback controls act on that same clock in both directions. Only explicit submission admits a run.

## Implementation boundaries

Keep the five console looks, their lens and the estate home. Load the experience engine
on first use. Draw its stage and alignment from its registered data. Its stylesheet is
scoped to the experience surface. Both routes use the same authenticated browser or desktop session.

1. **Write no capability-specific code.** No `experience*.js` module holds a capability's id, an
   operation's name, a port platform's id, an input field's name, a pointer into an output, a
   figure's name, a document's heading, a region or stage id, or a word. A capability's experience
   is the data of its UI/UX contract. `experience-guard.test.mjs` enforces this from the data.
2. **Put no words in code.** Every word the pages draw is in `experience/data/words.json`, the
   vocabulary (`experience/data/kinds.json` `words`), a UI/UX contract or a capability document.
3. **Invent no reads.** No new API operation. Opening, switching, refreshing, exporting or walking
   the dock admits no run, starts no reader job and polls nothing. The page's only admissions of its
   own are the dock's two approvals, each on the person's own press, through `author-capability`.
4. **Ship nothing synthetic.** The kept evidence stays in `docs/`, read by the tests through
   `experience-kept.mjs`. The made-up figures that make a chart draw every mark it has are in
   `experience-guard.test.mjs` alone. Neither client serves or calls either.
5. **Change nothing of the look.** Palette, typography, spacing, radii, motion, glyph choices, chart
   forms and their layout, and words are the experience's own data and stylesheet, value for value.
6. **Write no test that restates a schema rule, or types an expected word, value, selector or
   count.** The contracts and the kept evidence drive the tests.
7. **Keep no dock on disk.** The dock's states are worked out in the page's memory from what it has
   read. Nothing of them is stored, served or written, in either client.
8. **Build no second dock, repair engine or splitter.** The dock is the shared engine's
   (`sej/js/dock.js`, `sej/js/repair.js`), its requests are Maintenance's
   (`workbench/js/repairs.js`), and every panel's handle is `sej/js/splitter.js`.

## The page

| Address | Page |
|---|---|
| `/circuit/experience?run=<runId>` | The run page: that run, retained or running, as the person lives it |
| `/circuit/experience?cap=<capability>&run=<runId>` | The alignment page: that capability's UI/UX contract beside its scenario circuit, with the capabilities that run executed in its strip and that run's notes, then the vocabulary |
| `/circuit/experience?cap=<capability>` | The alignment page with that capability alone in its strip |
| `/circuit/experience` | The empty state: the page head and a note that no run is open, with a link to the console's estate home |

The page mounts its chrome before any read: its top row, page head, notes and stage frame. Reads
fill what is mounted. The cards, tiles and panels that appear as a run proceeds are parts drawn
inside the stage from data, not panes. The page uses the console's session: the web gateway's
sign-in and the desktop's session.

`web-assets.mjs` `CIRCUIT_FILES` serves the page, its modules, `experience.css` and every file
`experience/registry.json` registers to serve, at `/circuit/experience/<file>`. `experience` is a
reserved circuit slug. Both clients serve the shared `explorer.html` at that address.

### The look

The page carries the experience's own look in Dark and Light: its colour tokens, the `--font`
stack, spacing, radii, borders, shadows, motion and the charts' palette, including the warm token
for figures below zero (`--cx-warm`). `experience.css` holds it all:

- the stage, beat, chart and panel rules;
- the page rules the two pages draw (tokens on the root for Dark and `[data-theme="light"]`, the
  body, the glyph sizes, the crumbs, the page head, notes, sections, buttons, the pill choice
  `.ws-themes`/`.ws-theme`, the capability marks and the `wb-rise` entrance);
- the top row's placement of the export action, the switch and the theme pill side by side at the
  right (the only rules the platform adds: the design draws the theme pill alone there).

The shared strip uses console styles. The experience theme pill sets the same preference
as the strip and applies it to both surfaces.

Glyphs come from the console's sprite (`console/data/glyphs.json`), mounted once with
`mountSprite()`. Artwork is by reference: the console registry's emblems through `console-data.js`
`marks`. A capability with no emblem draws its glyph.

### The switch: the trail's views

The switch is the [one shell](../../app-parity/README.md)'s, not the experience's. Explorer's place in the
shell's navigation (`shell/data/navigation.json`) has two views, named **How to watch it**. The shell's trail
(`pp-trail`) draws them after the page's steps, each link marked `data-pp-view`, the open one with
`aria-current="page"`.

| View | Glyph | Address |
|---|---|---|
| Live circuit | `route` (the console's glyph for its scenario circuit blueprint) | `/circuit/explorer` |
| Experience | `target` (the objective component's glyph) | `/circuit/experience` |

The page tells the shell each view's address for the run or capability it holds. The theme is the shell
bar's, and the experience's Export row stands at the head of the run, under the run strip.

The switch opens the owning run, including from a child circuit. The return link
restores the console's current capability, child, scenario, look and level. A direct
experience URL resolves the run through its published read. The switch and browser
history navigate inside the mounted document. Modified links can open a separate tab.

## The repair dock

Both pages carry the repair agent's dock on the page's capability: the run's root capability on the
run page, and the capability in `cap=` on the alignment page. The dock is the shell's panel `agent`
(`shell/data/panels.json`), beside the page. The shell bar's **Agent** button opens and closes it
(`shell/data/navigation.json` command `agent`, Ctrl J or ⌘ J). The shell's splitter resizes it.
The page draws the dock's body: `explorer.js` hands `mountShell` a `dock(body)` adapter,
`live-watch.js` passes it to the open view, and `experience.js` draws in it. The Live circuit view
draws its own dock with the same view data and blocks (`console-dock.js`, in the
[capability maintenance skill](../capability-maintenance/README.md#the-repair-agents-dock)).
Where the open view hands the dock nothing, the shell says so in its own words (`navigation.json`
`dock.none`). That is the experience page with no run or capability.

What the dock shows is `experience-dock.js`'s view data (`experience/contracts/dock.schema.json`).
Two blocks draw it with no code:

- `repair-dock`, in the shell's dock body, inside its own `.xp-surface` that wears the page's theme;
- `dock-estate`, *Repair across the estate*, in the page, only in the states that have `across`.

Every word is the shared surface's (`workbench/data/surface.json` `agent.repair`), the walk's, or
the experience's (`words.json` `dock`).

*Repair across the estate* also draws **the sweep across both designations** (`walk.json` `sweep`,
`data-t="rp-sweep"`):

- each designation with its count (`rp-designation:<id>`): the estate's `sidefx:capabilities` and
  `sidefx:platform-capabilities`, and the API catalogue's active generation;
- each finding's class with its count (`rp-class:<class>`), what it says, its route and where its repair
  lands. These are the vocabulary's `kinds.json` `derive.findings`.

The counts are the walk's data, a measurement drawn with where and when it was read (`from`). They are
not a read of the page. The look values the design writes in code are data: each act's glyph
(`words.json` `dock.acts`) and a class's count (`dock.sweepAbout`).

### The walk

`experience/data/repair/walk.json` names the walk's rule and its six states: closed, open, written,
approved, estate and done. The page's address carries the state (`agent=<state>`, `words.json`
`dock.param`):

1. The **Agent** button opens the dock: open.
2. Each of the dock's links names the state it leads to, as the page's address up to the state
   (`words.json` `dock.run` and `dock.cap`) followed by the state. Following a link that changes only
   the state moves the address and the dock without a reload. Back and forward walk it back.
3. Closing the dock drops the state from the address. So does an address that names closed.
4. Approved and done are each the person's approval. They are reached only by the person's press on
   a link that names them. An address that names one before the person has pressed draws the dock
   open, and the address says open.

Each state's view data is worked out the first time it is asked for. That happens when the dock
first opens, and again as the page's reads land, unless the run is still running: then the dock's
world is what the page had read when it opened. Nothing is kept on disk.

### The dock's world, and why it is empty today

The world is every capability document the page has read. Each document is made into Maintenance's
circuit (`workbench/js/circuit-of.js`) and then into its SEJ source (`sej/js/dock.js`
`worldOfCircuits`), with the capability's canonical feature spec. **No published read serves a
capability's feature spec.** So every capability stays out of the world. The dock's head says so
once, in the shared surface's words (`agent.repair` `specUnread` or `specsUnread`, why `unserved`),
under the page's warn note. Over today's reads, the walk therefore draws no repair:

- open, written and approved show the head and the way across the estate;
- estate and done show *Repair across the estate* with no rows or cards.

A read that serves specs goes into `worldOf(documents, specs)` by capability id, and a failed spec
read says why (`words.json` `dock.specFailed`). Test 6 drafts specs from the kept circuits to hold
every repair, proof and card the walk then draws.

### The person's two approvals

A press on a link that names approved or done is the person's word. `experience.js` handles it and
admits one `author-capability` per capability the approval repairs:

1. `experience-dock.js` `requestsOf` makes each request with Maintenance's
   `workbench/js/repairs.js` `authorRequestOf`. It uses the circuit as read and the source with the
   approved repairs applied. The definition digest the catalogue read (`/workspace/circuits`) is
   the one the estate must still hold.
2. A capability that was not read whole, or whose digest the catalogue does not list, is never
   sent. Its repairs say why.
3. Each request is admitted through `workbench/js/runs.js` (`hostAdmissionOf`, `started`) and
   followed to its end. `authoredAnswerOf` reads the answer.
4. Only the capabilities the estate stored are read again. The dock is then worked out over what
   the estate holds, and a repair the estate did not store says why (`words.json` `dock.notStored`).

Neither the tests nor the checks press either approval: each one admits `author-capability` into
the real estate, and that is the owner's to do.

### Panels

No panel is frozen. `experience/data/panels.json` declares each page's panels:

- the run page: the run's stage frame (`.cx-run`);
- the alignment page: the alignment's frame and the vocabulary's frame.

Each frame takes its width from its variable (`--cx-*-w`), between its least and greatest size.
After every draw, `experience.js` hands them to `sej/js/splitter.js` `resizable`, which keeps a
handle on each frame's right edge. A person can drag the handle or use the arrow keys, and Shift
takes larger steps. A double click or Enter hides the panel and brings it back. Each size is kept in
the browser under the panels' key, so a redraw or a reload keeps it. The handle's title is
`words.json` `panels.handle`. The shell's own panels (rail, sections and the dock) are the shell's.

### Where the platform departs from the design

- **The dock is the shell's panel**, not a column of the page. The design's page-level dock column,
  its top-row button and the margin it leaves are not carried. The shell's Agent button and
  splitter take their place.
- **Look values the design writes in code are data:** the actions' glyphs and classes, the rule
  glyph, the tiles' glyphs and the open button's class (`words.json` `dock`: `start`, `approve`,
  `ruleGlyph`, `tiles`, `on`).
- **Put-backs in `experience.css`.** Explorer loads the shell's, the console's and `sej.css`'s rules
  globally, and some reach the dock. The put-backs restore the design's values for:
  - the dock's head words;
  - a card head's small words;
  - the counts' figures;
  - the sample's height;
  - the 34 px glyphs of the dock's and the estate's heads.

  The JSON code palette (`.wb-ls-syn-*`, the design's Maintenance values) and the toolbar's open
  state (`.tb.on`) are carried too, because the experience does not load Maintenance's stylesheet.
- **A chain of scenario calls that loops folds nothing.** The design's rule folds a scenario that runs itself
  into its own call, and the alignment then finds a step folding into one that folds itself. The platform
  leaves every beat of such a chain standing on its own.
- **The scenario graph is made from the published reads.** The design reads each capability's graph from
  the estate's database into files (`data/graphs`, `read-graph.mjs`, `graph.draft.schema.json`). The
  platform makes it in memory from the entry scenario read and the details read, with the shared
  engine's `graphOfReads`, and keeps no graph file or graph contract of its own.
- **Ends follow what the drawn scenarios return** (`endsOf`), not the document's single outcome. See
  [A capability's circuit is all its scenarios](#a-capabilitys-circuit-is-all-its-scenarios).
- **The dock's world holds no fixtures.** The design's world is circuit maintenance's kept circuits,
  with fixtures. The platform's world is made from the published reads, and no read serves a
  capability's fixtures. So the fixture check (test 6) holds over none today, and each proof's
  "fixtures unchanged" is over none. The check holds each fixture the moment a read serves them.
- **A hidden stage frame keeps the grip's height** (44 px, the design's grip). `sej.css` takes
  everything but the handle out of a hidden panel. A stage frame then has no height left, and its
  handle, as tall as the frame, would be gone with it, so a double click could not bring the frame
  back.

## The engine

The engine is environment-neutral ES modules (no DOM, no `fetch`, no `fs`), so the page, the Node
tests and the export's verifier run the same code.

| Module | What it does |
|---|---|
| `experience-data.js` | Loads the registered documents and validates them against their contracts. If loading or validation fails in an open tab, it reads the static registry, documents and schemas once more outside the browser's module cache. A persistent failure is shown in the Live experience pane. This recovery leaves the shared run and playhead untouched. |
| `experience-data.js` `circuitOf`, `endsOf`, `findingOf` | A capability's circuit, every scenario its graph lists or those a contract names, each operation with its scenario and kind; what that circuit returns; and the finding an operation the read leaves unplaced carries, the one rule derive and the sweep share (see [A capability's circuit is all its scenarios](#a-capabilitys-circuit-is-all-its-scenarios)) |
| `experience-fill.js` | `fill(template, values)`: a template of the words, filled. A module of its own so that the console fills the switch's links without loading the experience. `experience-data.js` re-exports it |
| `experience-derive.js` | `derive(capability, M)`: a capability document becomes a derived UI/UX contract, every operation of its whole scenario graph placed by its kind, none refused. `circuitGraph(reads)` and `graphsOf(circuits)`: each capability's scenario graph from its entry scenario read and details read (`workbench/js/graph-of.js`), with no further read |
| `experience-align.js` | `align(...)`: a UI/UX contract against its capability document, the run's timeline and the vocabulary. Returns problems, notes and each step's status |
| `experience-timeline.js` | `timelineOf(records, runRead)`: the timeline document, from `nested-execution.js` and the run's cell testimony. A running run gives executions with `returned: null` and runs with `to: null` |
| `experience-stage.js` | The run's stage, a capability's alignment stage, and the vocabulary's stage |
| `experience-document.js` | A markdown document as blocks, and a selection's part of it |
| `experience-chart.js` | The twelve chart forms laid out from a run's figures |
| `experience-values.js` | `valuesOf(stage, sources)`: the value at every pointer the stage names, from the output or the kept outcome a panel names. `shown(values)`: each number said as the page says it |
| `experience-export.js` | The playback export and its tie-out |
| `experience-dock.js` | The repair dock's view data, worked out in memory: `worldOf(documents, specs)` gives the dock's world, why it lacks a capability, and each circuit as read. `dockFor(world, cap, o)` gives one capability's dock in each state of the walk, the world each state stands on, and what each approval hands `author-capability`. `requestsOf(dock, id, circuits, digests)` gives one request per capability, or why not. Loaded when the dock first opens |
| `explorer.html`, `live-watch.js`, `experience.js` | The page and its controller: mounts, reads, lays out, draws with `console-blocks.js`, follows a live run, switches, sets the theme and exports. It draws the repair dock in the shell's dock, walks it by the address, resizes the panels and admits the person's two approvals |
| `workspace-reads.js` | Shared with the console: `keepReads(keep)` keeps the workspace reads a page receives in this browser for a while, `keptRead(path)` gives a read's copy, `forgetReads()` forgets them all (see [Kept reads](#kept-reads)) |
| `experience-observe.mjs` | What a browser check reads of the stage shown (its clock, each animation's schedule and what its element shows now, each value panel's text), and what the kept playback says for the same moment |
| `experience-kept.mjs` | Node, tests only: the kept evidence's reads, answered through the client's workspace adapter, and a run read as the page reads a retained run |
| `verify-experience-export.mjs` | Node: verifies an export from its sources alone |
| `experience-sweep.mjs` | Node, reads only: both designations from their lists, every operation of the estate by kind from the estate's scenario graphs read, and each authored contract held to its capability's whole graph (test 5). `sweep(read)` runs it over any read |

A capability's document is `console-documents.js` `capabilityDocument`, the console's adapter over
the published scenario and details reads, held to `console/contracts/capability.schema.json`. A
run's records come from the workspace reads. Nothing is written to disk. Every number the layout
uses is in `kinds.json`.

An operation run whose `to` is `null`, and an execution whose `returned` is `null`, are laid out as
running to the stage's end. The stage's `dur` is then the time elapsed so far, and such a part
stands in its doing state, with no end.

### Names, numbers and words

- **An operation's name** within its capability is its id without the capability's own prefix
  (`<capability>.`), else its id (`experience-data.js` `localName`). Steps, evidence and alignment
  all name operations this way.
- **A capability's name** is the one its document gives. Where the document gives none, or only
  its id, it is its id said in words: the first letter capital and each hyphen a space
  (`experience-data.js` `named`). A derived contract's title and a card's promise use it.
- **A number** a value carries is said as the design says it: `en-US`, with at most two decimals
  (`experience-values.js` `said`). Text values stand as the output writes them.
- **The capability strip** lists the capabilities by id.
- **A template** in `words.json` fills each `{name}`. A `[segment]` is said only where every name
  in it has a value, as in the switch's console links, whose namespace a run may not carry.

`words.json` holds every word the page, the export, its verifier and the sweep say: `page` (with
its notes, `read`, `unread`, `reading` and `empty`, its action look and its glyphs), the addresses
(`opens`, `opensAlone`, `runPage`), `stage` (a running run's words), `switch`, `theme`, `export`
(with its notes and the verifier's words, `verify`), `reasons`, `unread`, `align`, `derive`,
`through` (how the evidence and values layers were read, as each export says it) and `sweep`.
`experience-guard.test.mjs` fails on a word of two or more words in an `experience*` module that
the data names.

### Which UI/UX contract draws a capability

- **Authored:** when `experience/registry.json` registers an authored contract for the capability,
  that contract draws it.
- **Derived:** otherwise `experience-derive.js` derives one from the capability's document. It is
  held by capability digest for the page, never stored or written.

An operation the run executed with no step in an authored contract stands as derive draws it, and
the alignment page notes it (`st-missing`, "no step"). An outcome no end names is drawn as the
`unmatched` end.

**Derive never refuses.** It places every operation of every scenario the capability lists by the
estate's operation kind, with the rules in `kinds.json` `derive.operations`:

- **invoke-port:** its beat is the call it made in a run held, else its port's platform
  (`derive.platforms`), else its declared kind (`derive.kinds`), else the kind's own beat (`exchange`).
- **invoke-scenario:** an `enter` beat that enters the scenario it runs (`enters`, the read's
  `targetScenarioId`). Every beat of that scenario folds under it, and under what that one folds into.
  A chain of calls that comes back to a scenario it has passed (a scenario that runs itself, or two that
  run each other) folds nothing: each of those beats stands on its own.
- **for-each:** a `repeat` beat, its bound shown (`repeats.bound`).
- **project-state:** a `transform` beat of its own.

An operation the read can't place whole is still drawn as what it is, and its step carries a finding
(`finding`). The finding is one of `derive.findings`, which names its route and where its repair lands:

- an invoke-port bound to no port carries `operation-unbound`;
- an invoke-scenario whose target the read does not publish carries `scenario-call-unread`;
- a for-each whose body the read does not publish carries `operation-unread`. No published read serves
  a for-each's body, so every for-each carries it today.

A new estate operation kind is a new entry in `derive.operations`, never code. A new platform's beat
is a new `derive.platforms` entry.

### A capability's circuit is all its scenarios

The circuit is every scenario the capability's current version declares, each by its definition
digest, with each scenario's operations by kind. `experience-derive.js` `circuitGraph` makes it from
the two reads the page already makes of a capability, with `workbench/js/graph-of.js` `graphOfReads`,
the shared engine's graph that Maintenance draws:

- the entry scenario read lists the scenarios and their digests (`scenarios`, `owned`);
- the details read gives each declared scenario's operations by kind (`execution_operations`, with
  `target_scenario_id`) and which scenarios end a run (`scenario_outputs` `terminal`).

So reading the whole graph costs no read. A scenario another capability declares (`owned: false`) is
that capability's, and is not in the graph. Where the details read did not answer, there is no graph,
and the circuit is the document's own operations.

`experience-data.js` `circuitOf(M, cap, only)` gives the circuit's operations: every scenario's, or
those a contract's `aligns.scenarios` names, in that order. Derive, the alignment, the alignment page
and the export's tie-out all read it. A derived contract whose circuit spans several scenarios names
them all in `aligns.scenarios`.

**What a circuit returns** (`endsOf`) is the outcomes of the scenarios it draws that end a run
(`terminal`), each with the classification its document gives it. Where no graph is read, or none of
those scenarios is terminal, it is the document's own outcome variants. A contract has an end for each,
and for `unmatched`. This is the platform's rule. The design aligns ends against its captured document
of OV3, which was read before OV3's declaration split into root, turn and finish. A capability
document read without a run holds the entry scenario's outcome (OV3's `LOOP`). With a run it holds the
last scenario executed. Neither is what the capability returns. On both kept runs every capability
with one scenario returns exactly its document's variants.

The registry holds two authored contracts: `request-capability-from-objective-v3` (OV3) and
`generate-executive-financial-report`. Authoring another is a new data file under
`experience/contracts/experience.schema.json`, held by the alignment check. It is never code.

### OV3

OV3 heads every objective run. Its contract's `aligns` names OV3's authority id, version and digest,
its scenario's digest and its input and output contracts, as its capability document carries them.
It also names the three scenarios it draws, by id and digest (`aligns.scenarios`): the root
(`prepare-catalogue`), the turn (`compose` to `route`, ten) and the finish (`remember-prepare` to
`return`, five).
Its `act` step hands the work to the capability OV3 chose and presents it as a card:
`child.output` `/invocationResult/result` and `child.input` `/turns/0/input`. The card is drawn from
the chosen capability's own contract, authored or derived, so OV3's contract names nothing of any
one capability. Its ends are `RETURNED`, the one variant the finish scenario's outcome contract
(`objective-pursuit.v1`) declares, and `unmatched`. The finish is the only terminal scenario of the
three it draws, so `RETURNED` is what the contract's circuit returns.

**It aligns against its whole scenario graph, with no run.** OV3's version lists six scenarios of its
own: the root, the turn and the finish, then `-routed` (5 operations), `-model-summary` (4, two of them
invoke-scenario) and `-deterministic-summary` (1 invoke-scenario). Its entry read lists nine. The
other three, such as `finalize-objective-result-summary`, are declared by other capabilities. Each of
the 16 steps names an operation of the three scenarios the contract draws, and each of their operations
has a step: 16 of 16, 0 problems, with a run's reads and without them. The other three scenarios of its
own are notes on the alignment page (`kinds.json` `words.otherScenario`). A run that enters one draws
its beats by the derive rules. The 17 problems the sweep of 2026-12-11 found came from reading OV3 as
its entry scenario alone. Reading every scenario it lists closes all 17.

No step says `ran`. `ran` keeps its one meaning: an operation a kept run executed that no scenario of
the current declaration has.

When OV3's declaration moves: set `aligns` to the current values, `aligns.scenarios` included; give
every new operation a step as derive draws it (its beat by the derive rules, its words the operation's
name, spoken); keep the existing steps' words; and mark `ran: true` only on a step whose operation no
scenario of the current declaration has and a kept run executed.

### What `capabilityDocument` leaves unread

The console's adapter publishes no authority version and no scenario digest: it lists both in the
document's `unread`. A contract whose `aligns` names them is aligned on the members the document
carries, and each unread member is noted, never a problem. A derived contract carries `null` for
them.

## Reads and timing

The shared observer validates event identity and cursor, resolves graph markers and reads the
stored result and output. A retained deep link reads event pages. A running run uses its stream.
The experience consumes the owning run's records, including nested executions, independently
of the currently drawn console look or child. For a run already received on the estate channel
it uses those records and reads the stored result and output when needed. A gap stays visible.

When the run ID is known, the observer subscribes while the scenario is being read. Both
views use that subscription. An inline input or outcome can fill a panel as soon as its
record and the panel's declaration are available. The live page shows one status while it
waits for further events. It does not request the final output to fill a live panel.

`experience/data/stream-bindings.json` identifies the publishing operation, shape contract
and field. An inner expression can publish part of a result before its parent returns.
Resolve each value in its owning execution or an unambiguous child at the named call site.
A successful exchange nested under the declared Finance15 call can publish its JSON
response body before the enclosing operation returns. Only the declared body of that
exchange supplies these figures. Other calls to the same exchange provide no evidence
for the panel. When multiple turns use the same source and call site, keep the owning
card's execution key in the playback pointer.
A record containing only timing, disposition or a payload reference advances the circuit
without supplying financial figures. The final output supplies any report fields it is
the first to publish. If that read fails, retain the values received through the stream
and show the read error.

While watching a run, allocate a chart or table panel when it has a published value.
Until then, show the source activity and its observed return. Group missing fields by
source so an empty panel cannot imply that a financial result was delivered. A completed
report with missing source values keeps the same availability information in replay
and export.

### Publication needed for longer reports

Staging run `30a9ca71-50ad-4327-961d-37d4f83d6699` requested a financial report for
O'Reilly Auto Parts. Its 2,987 events have contiguous cursors and the closing capture
reports zero drops. Cursor 418 was the last cell to include an input or outcome shape.
OV3 called the report at cursor 1218. Its source calls returned, but no later event
contained the report's financial figures or a readable reference to them.

This matches the SDA observation filter's declared invocation byte budget. Its
`observation-filter.v1` conformance corpus specifies that once the cumulative budget
is exceeded, later events keep scalar testimony and suppress shapes. The default is
524,288 bytes. Counting the compact published observation payloads through the last
shape, excluding graph and lifecycle records, gives 523,038 bytes on this run and
523,690 bytes on the shorter AVGO run `45b4672f-c0ac-45d7-9653-07abff10b251`.
A contiguous stream alone therefore does not qualify live report delivery.

**Request for the API host and estate owner.** Publish the declared, redacted business
output or an authorized readable reference when a source returns, including after the
diagnostic shape budget is exhausted. Tie it to the run, execution, call site and output
contract. Preserve disclosure and size limits. Qualify with a multi-turn report whose
financial call starts after the last diagnostic shape. Verify that a financial figure
and its chart are visible before the root output can be read. Raising a client's read
limit or fetching the completed report cannot establish this property.

Both drawings use the same declaration promises. The declaration queue prioritizes scenario
reads and limits concurrency to `kinds.json` `reads.atOnce`. Each arriving declaration or graph
can fill a stage already on screen. An export waits for the declarations it needs.

When a return names a variant missing from its scenario, Live experience checks that scenario
once per run against a fresh API read. Both views can reuse the corrected declaration. The
check leaves the run subscription and playhead in place. A variant still absent stays unmatched.
Handoffs to later cards follow the outer margin so they clear earlier report panels.

### Kept reads

The open document shares run evidence in memory. Reopening a retained run by URL can also reuse
short-lived JSON reads from `workspace-reads.js`. Only an ended run's cached state qualifies.
A cached retained event page must have been requested after completion was known. A cached
declaration must have been requested since that run started. Sign-in, sign-out and session
refusals clear the stored copies. The observer consumes the event stream once.

### The clock and the layouts

A completed run opens on its recorded end. Replay starts only on user action. Both views
use the same `PlaybackClock`. To place the SVG, convert the console's admission-relative
position to time since the observed run start. Hold the stage before the first and after the
last record. Pause, step, seek and speed all take effect on this same timeline.

A live stage uses elapsed time from the observed start. It lays out received evidence up to
`stage.ahead` spans ahead so the clock can advance between records. The run's exit holds
the stage. A scenario return within a looping run does not end observation.

### Words fitted to their room

The stage measures every word at the vocabulary's `stage.advance`: how wide a character stands,
as a share of its size. A beat's words break into lines at it. A tile or an end panel fits its
words to its own width. They break between words, or within an identifier after one of its
separators (`EQUITY_MARKET_PRICE_EVIDENCE_` / `RESOLVED · 1.85 s`). Nothing is cut short, so the
tie-out still finds each end's words. Instead the tile or panel grows down to hold its lines,
and what stands below it moves down. A tile under one of a card's beats is at least
`stage.tile.w` wide and centred on its beat. It is placed clear of the row's beats and tiles,
however narrow the beat's span (a card with 15 beats gives each beat 98 px).

`advance` is 0.6. In the desktop's Chromium on Windows, the widest framed word measured 0.567
(sans, `Unmatched`) and the mono variant line 0.534 (Consolas). SF Mono on macOS is exactly 0.6.

### The value box

A value beside its step, a fact in a panel and a field in a card's head each stand in the
vocabulary's value box, as the design draws it (`designs/capability-experience` in sfx-website).
`kinds.json` `stage.value` sets its border, padding, label line and gap. Each beside kind sets its
value line (`line`: words 22, a number 24, a badge 22 with its pill). Nothing in a value box is
clipped or cut with "…":

- **Its height** is the sum of those numbers. A row of boxes stands as tall as its tallest.
- **Its least width** is its label's: the glyph, the gap and each character at `labelChar` (8.4).
  A number or a badge takes half a stage's row, or the whole row when its label needs it
  (`Tokens out`, `Validation`). A fact takes as many cells as its label needs.
- **A long value breaks into lines.** Words and a badge declare how wide a character stands at
  their size (`char`, and `caps` for a capital). Once the values are read, `playbackOf` lays the
  stage out again with the words each box says (`runStage` `said`). Those words break as a tile's
  do, and the box grows by its value line for each extra line. This is a platform addition: the
  design sizes a box from its label and type only. Examples are the capability id under
  *Capability chosen* and the report's file name. A number stays on one line.
- **The stylesheet sets every line exactly** (`line-height`, `height`, `padding`), never a
  line-height inherited from the page. The page's 1.5 had made a number's line 27 tall in a box
  with room for 21.
- **The label's glyph is 14 px.** The page is mounted on the console's surface, whose own glyph
  rule (`.console-surface .wb-i`, 20 px) outranks `.wb-i-xs`. `experience.css` sets the value
  label's glyph to its size again.

## PDF export

On an ended run, select **Export PDF** in Live experience. Both clients load
the bundled PDFCraft WebAssembly module and download the document locally.
The existing playback position and shared run subscription stay in place.
An export error appears on the page. There is no print dialog, CLI setup or
report upload.

The PDF uses the complete final drawing, including regions outside the viewport.
Landscape sheets preserve the stage artwork. Portrait appendices include
overflowing content, hover details and the execution record. The artwork is
rasterized at 192 dpi with a searchable Unicode text layer and section bookmarks.
Keep the playback JSON for interactive replay and evidence verification.

The [PDFCraft build guide](../../../tools/pdfcraft/README.md) records the source
revision and rebuild steps. For offline inspection of retained playback, the
following command verifies the JSON and runs the same exporter in Chrome with
the desktop Playwright dependencies installed.

```sh
node desktop/scripts/export-experience-pdf.mjs playback.json experience.pdf
```

## The experience playback export

An ended run's page offers **Export experience playback** (glyph `checklist`), the `actions` block on
the top row before the switch. It downloads `experience-playback-<short>.json`, format
`sfx-experience-playback-export.v1`, held to `experience/contracts/experience-export.schema.json`.
`experience-export.js` builds it in both clients and in Node from what the page already holds. It
reads, admits and writes nothing.

- **`exported`:** when, by what, and the digests of `kinds.json` and each authored contract used.
- **`run`:** its id, short id, root capability and state.
- **`sources`:** the run read, the run's records (without the API event each was made from), the
  output read or why it was not read, and every scenario and details read of the capabilities the
  run executed.
- **`layers`:** `evidence` (the timeline), `circuits` (each capability document), `contracts`
  (each UI/UX contract with its origin), `alignment`, `playback` (the stage) and `values`, each
  derived again from the sources alone.
- **`tieOut`:** the rules, what each checked, each finding with its words, and whether it ties out.

Each capability's scenario graph is made again from the sources (its entry scenario read and details
read) wherever a layer or a rule needs it. No layer carries it, so the export's contract is unchanged.

The rules' ids, layers and words are data in `experience/data/tie-out.json`. Each rule's check is in
`experience-export.js`, keyed by its id.

| Rule | Ties | Holds |
|---|---|---|
| `export-contract` | export | The export holds its contract |
| `export-reproduces` | export | Every layer, derived again from the sources alone, is the one the export carries |
| `evidence-run` | evidence | The timeline names every execution the run's records name, the run's own first, each once, with its parent and its invoking operation, and nothing else |
| `evidence-timing` | evidence | Every admission, return and operation run is at the records' instant on the run clock, within the estate export's tolerance |
| `circuit-reads` | evidence, circuits | Every capability the evidence executed has its document, built from its scenario read |
| `contract-chosen` | circuits, contracts | Each capability's UI/UX contract is the registered authored one where there is one, else exactly what derive makes of its document |
| `contract-aligns` | circuits, contracts | Each contract's `aligns` names its document's authority id, version and digest, its scenario's digest, and its input and output contracts |
| `contract-steps` | circuits, contracts | Every operation of each circuit (every scenario the capability lists, or those `aligns.scenarios` names, each by its digest) has a step. Every step names an operation of them, or says `ran` for one a kept run executed that no scenario declares. Every folded step folds into a beat of its own stage. Every finding a step carries is one of `derive.findings`, so it has its route |
| `contract-ends` | circuits, contracts | Each contract has an end for every variant its circuit returns (the outcomes of the scenarios it draws that end a run, else its outcome contract's) and for `unmatched`, and no other |
| `contract-vocabulary` | contracts | Every component, beat, kind of value, chart form, status, glyph and emblem a contract names is the vocabulary's and the app's |
| `evidence-steps` | evidence, contracts | Every operation the evidence shows ran has a step in its capability's contract |
| `evidence-calls` | evidence, contracts | Every call the evidence shows is made by a step that says how its child appears, and no step says so where no call was made |
| `evidence-ends` | evidence, contracts | Every variant an execution returned is an end of its contract, or is drawn as `unmatched` |
| `playback-contract` | playback | The stage holds its contract |
| `playback-executions` | evidence, contracts, playback | Every execution stands in the stage once, as its caller's step presents it: card, tile, folded, or gathered into a region |
| `playback-beats` | contracts, playback | Every step stands as its beat or folds into its host, in its stage, in its contract's order |
| `playback-timing` | evidence, playback | Each part appears at its execution's admission. Each beat is lit over its operation's runs. Each end appears at its return. The clock runs the run's length |
| `playback-ends` | evidence, contracts, playback | Each execution's end is drawn in the tone, glyph and words its contract gives the variant it returned |
| `playback-words` | contracts, playback | Every word the stage draws is one the vocabulary, a UI/UX contract or a capability document declares |
| `values-read` | sources, contracts, values | Every value the stage names is read at its pointer, in the output or in the kept outcome its panel names, and is what that source holds there. Otherwise it carries why it was not read |
| `values-timing` | evidence, playback, values | Every value appears when the step that shows it is done, or when the execution that keeps it returns |

`node live-circuit/circuit/verify-experience-export.mjs <export.json>` holds the export to its
contract, derives every layer again with the checkout's modules and data, compares each, and holds
the tie-out again. It prints one line per rule and each finding, and exits 0 when it reproduces and
ties out, 1 when it reproduces with findings, and 2 when it does not reproduce, departs from its
contract, cannot be read, or was made with a vocabulary or authored contract whose digest is not the
checkout's.

### `evidence-ends` findings are the estate's, not the export's

An `evidence-ends` finding means a run's record and its capability's published declaration
disagree. The page draws such an end as `unmatched`, and the export lists it. The estate publishes
how an outcome is matched: each scenario read's `observationMap.flowPolicy.boundaryPolicy` says
`variantMatch: "exact"`, with a slot for the reported variant that matches none. Never make such
an end match in the platform: do not map a reported variant onto a declared one, and do not add
reported variants to a derived contract. Either would hide a declaration that does not say what its
capability returns. The fix is the capability's declaration in the estate. The export ties out once
the estate's declarations name what their providers report.

The 26 findings in every report run so far (321bffd5, e97e9e00, abffad4a, 1719df18) come from six
capability declarations. Read on staging on 2026-12-04 (`/workspace/circuits/<id>/details` `sets`
`capability_routing` and `routing_evidence`, and the scenario read's `observationMap` boundaries),
none declares routing (`semantics.routing` and `semantics.requiredRouting` absent, no route
edge). Their declared variants are not what their return records carry
(`execution-outcome-returned.v1` `outcomeContractId` and `outcomeVariant`). Run 1719df18:

| Capability | Declared variants | Returned | Returns in 1719df18 |
|---|---|---|---|
| `http-exchange` | `EXCHANGED`, `HTTP_ERROR` (`http-exchange-result.v1`) | `completed`, with no outcome contract | 12 |
| `scrape-web-page` | `RETURNED` (`web-page.v1`) | `completed` | 6 |
| `apply-declared-change` | `RETURNED` (`declared-change-receipt.v1`) | `COMMITTED` | 3 |
| `ask-model` | `RETURNED` (`model-ask-evidence.v1`) | `MODEL_RESPONSE_OBTAINED`, with no outcome contract (2); `RESPONSE_FORMAT_NOT_SATISFIED` (1) | 3 |
| `download-artifact` | `RETURNED` (`artifact-download.v1`) | `DELIVERED` | 1 |
| `deliver-estate-artifact` | `RETURNED` (`artifact-delivery-receipt.v1`) | `DELIVERED` | 1 |

Each capability that matches in the same run, such as `generate-executive-financial-report`
(`GENERATED`) and `fetch-finance15-module` (`FETCHED`), also declares no routing. Its declared
variants are simply the values its provider reports.

## Tests

1. **`experience-contracts.test.mjs`:** every file is registered once; every file registered to
   serve is served by `CIRCUIT_FILES`, and none of the kept evidence is; every contract is Schema
   2020-12 and fully readable by `contract-check.js`; every document holds its contract.
2. **`experience-export.test.mjs`:** on the kept evidence of runs 321bffd5 (OV3 handing the work to
   the executive financial report) and ebf2933f (OV3 answering a market price question), it builds
   the export from the reads and requires it to equal the kept `export.json` except `exported.at`,
   and verifies the kept export: it reproduces and its tie-out is the one recorded. In each playback
   made from the reads, everything a tile or an end panel holds stands inside it and on nothing
   else it holds, with words measured at `stage.advance`. When the engine
   or data changes on purpose, the kept exports are made again from the same reads and the
   difference is what is reviewed (`node live-circuit/circuit/experience-export.test.mjs --write`).
   Made again on 2026-12-12 for the whole scenario graph, each kept export differs in 11 places:
   - the vocabulary's digest and OV3's;
   - OV3's `aligns.scenarios`;
   - OV3's three notes for the scenarios it does not draw;
   - `contract-steps` checking three more (those scenarios' digests);
   - the times it was made.

   The playback, the values and every derived contract are unchanged. The kept runs' capabilities each
   declare one scenario of invoke-ports. The tie-out still finds 26 and 8 `evidence-ends`, the estate's
   facts.
3. **`experience-guard.test.mjs`:** no `experience*` module (`verify-experience-export.mjs`
   included) holds, as a string literal or a part of a template, any capability id, operation
   name, port platform id, input field name, pointer, region id or stage id that the vocabulary,
   the authored contracts or the kept exports name, nor any literal holding a word of two or more
   words they name. A name that is also a member name of the experience's contracts, or of the
   console contracts it names, is the engine addressing a document it reads, and is not counted
   (a note's `read`, a circuit read's `body`). Every glyph the data names is in the console's
   sprite (a block's slot fields name field kinds, not glyphs). Every `tie-out.json` rule has a
   check and every check a rule. The vocabulary's chart forms are the ones `experience-chart.js`
   lays out, and the kept playbacks lay out every one. Each chart a kept playback lays out, laid
   out again over the test's own made-up figures so that it draws every mark its form has, holds
   the `live` contract's chart and draws only classes `experience.css` styles. Every value box a
   kept playback lays out is at least its kind's height and its label's width. `experience.css`
   sets the box's lines to `kinds.json` `stage.value` and each kind's `line`, as the design's
   `stage.mjs --check` `fits` holds them. The box's classes are read from the stage block. No
   `experience*` module holds the walk's rule, a state of the walk, or a panel's selector or variable
   as a string literal, and the shared surface's dock words (`agent.repair`) count among the words
   no module may hold.
4. **`desktop/test/experience-desktop.mjs`** (`npm run verify:experience` in `desktop/`): answers the
   page's reads in Electron with the kept retained reads, as the client's workspace adapter answers
   them, and opens each kept run in each theme the page offers. At the end of its clock and in its
   middle it holds what the stage shows (`experience-observe.mjs`) to the kept export: every
   schedule the stage plays is one the playback names and every one it names is played, every
   appearance and light stands as its schedule says for that moment, and each value's panel says
   the value the export carries, as the page says it. At the end of each run's clock, in each
   theme, every word a tile or an end panel holds stands inside it as Chromium renders it, and on
   no other word it holds. Every value stands whole: no box of a kind with a value line clips its
   label or its value, across or below. It also operates the real switch and browser history, exercises the shared replay
   controls, checks the objective draft and theme across switches, verifies the downloaded file,
   and counts run requests and workspace writes.

   It walks the repair dock on each kept run's run page and on the alignment page of each
   capability the run executed (16 pages for 321bffd5 and 9 for ebf2933f). It goes through every
   state of the walk by the dock's own means: the shell bar's Agent button, the dock's links, and
   the address for a state no link leads to. In each state, what the page shows is held to
   `experience-dock.js`'s view data for that state, laid out over the kept run's documents and drawn
   by `console-blocks.js`, word for word and link for link:
   - the dock is hidden only while closed;
   - the Agent button stands in each state;
   - *Repair across the estate* is drawn only where the state has `across`;
   - the address carries the state.

   It presses neither approval, so it admits nothing. Each panel each page declares is dragged by
   its handle and by the arrow keys, then hidden and brought back by Enter and by a double click. It
   must keep its size across a reload.

   On 2026-12-12, with the whole scenario graph and the sweep across both designations, it passed all
   four of its checks. The dock walked through 6 states on 25 pages, held to the view data, and
   admitted nothing. Every panel of both pages resized, hid, came back and kept its size. The shared run
   controls, the themes, the verified export and its PDF held, and so did the mixed-release recovery. In
   desktop/, `npm run verify:experience` cannot start on a machine whose npm shims are broken. Run its
   two steps instead: `node scripts/prepare.mjs && node test/experience-desktop.mjs`.

   For live visual qualification, submit **Generate a financial performance report for AVGO**
   through Live experience in the signed-in app. Observe the same run in both views while it is
   active, then replay, pause, step, seek and export it. Inspect the console looks and the report
   panels against that run's evidence. Record the run ID and the export findings.
5. **The sweep across both designations, in seconds.** It answers two questions separately. Neither of
   them reads every capability's circuit.
   - **Does the engine draw any capability, whatever its circuit holds?** This depends only on the code,
     and `experience-derive.test.mjs` proves it offline, in about a second:
     - derive has a rule for every operation kind the shared graph contract names
       (`sej/contracts/graph.schema.json`);
     - every shape a circuit can take is drawn: every kind read whole and in part, a scenario call, a chain
       of them, a scenario no call reaches, one that runs itself, two that run each other, terminal
       scenarios and none. The shapes are made from the contracts over a kept capability's own document.
       Each derived contract holds its contract and aligns. Each operation stands as its kind's beat, with
       its finding exactly where the read leaves it unplaced, folded by its calls as the graph's own walk
       says, and its ends are what its terminal scenarios return;
     - both kept runs' capabilities, read with no run, derive and align. Each authored contract aligns
       with its capability's whole graph, each step holding. OV3, derived as if it had no authored
       contract, places each of its scenario calls as the scenario it enters.

     Three mutations were made to check it: the design's fold rule, the for-each finding dropped, and ends
     taken from the document alone. Each failed it.
   - **What does the estate hold now, and do the authored contracts hold to it?**
     `experience-sweep.mjs` answers this (Node, reads only, the `sfx login` session through the
     client's own `configuration`; the bearer goes in each read's header and is never printed):
     1. Both designations, from their two lists (`/workspace/circuits` and
        `/workspace/host-catalog/active`), counted by Maintenance's own `workbench/js/sweep-of.js`
        `sweepOf`: each designation's capabilities, the API catalogue's generation and routes, and the
        boundaries the list shows as unpublished (no root scenario, or none).
     2. Every operation of the estate placed by its kind, from **the estate's scenario graphs read**
        (`/workspace/estate-model/scenario-graphs`, 100 capabilities a page; see
        [its declaration](../../capability-experience/estate-scenario-graphs/README.md)). Each operation
        is a finding of its class where the read leaves it unplaced, by the rule derive gives its step
        (`experience-data.js` `findingOf`). A capability is `boundary-unpublished` when no scenario of
        it has an event, or one leaves an input contract or authority unresolved. Until that read is
        published, the sweep says the operations are not counted yet, and counts none.
     3. Each authored contract held to its capability's whole scenario graph, from that capability's own
        two reads.

     It exits 1 when an authored contract has an alignment problem or its capability is not drawn, or when
     a finding's class has no route. It exits 2 when it cannot read a designation's list. A finding with its
     route is no failure. `sweep(read)` is exported, so `experience-sweep.test.mjs` runs it offline.

   `experience-sweep.test.mjs` holds five things:
   - the client lets out the estate's scenario graphs read with its cursor alone;
   - the prepared declaration compiles, through the API catalogue page's own *New command* form, into a
     publication over generation 54's commands;
   - its fixture twin is the command outside its mocked read, and its fixture ends at a success;
   - the statement's stub pages chain and carry every operation kind;
   - the sweep counts the estate from those pages and holds both authored contracts, exiting 0 whether
     the read answers or not.

   Run the sweep whenever `kinds.json` `derive` or an authored contract changes, and to measure the
   estate. It never runs in CI or on a schedule. Offline, over Maintenance's kept staging lists, it takes
   two list reads plus each authored capability's two. Once the estate's scenario graphs read is
   published it adds about nine pages for the whole estate. Its measurements go in its row of
   [Historical measurements](#historical-measurements).

   **The first sweep, 2026-12-11,** read every capability's circuit: 1,735 reads in 107 minutes, holding
   the host's request kernels, with derive refusing what no rule named. It is kept as a record. Each of its
   classes is now a rule or a finding:
   - 116 refusals named 65 platforms no rule named. Each platform now has a `derive.platforms` rule.
   - 514 operations named no platform. 493 run another scenario of their capability: the reader now keeps
     `targetScenarioId`, and each is an `enter` beat. The other 21 are for-each operations whose body
     no read publishes: each is a `repeat` beat carrying `operation-unread`.
   - 17 alignment problems were all OV3's, read as its entry scenario alone. They are closed by reading its
     whole graph ([OV3](#ov3)).
   - 112 capabilities could not be read, the API host answering "The selected scenario has no published
     boundary": 106 in `sidefx:platform-capabilities` and 6 in `sidefx:capabilities`. Each is
     `boundary-unpublished`. The lists show 68 of them (no root scenario or none). The estate's
     scenario graphs read shows every one.
6. **`experience-dock.test.mjs`:** the dock and the panels, over the kept evidence of both runs. It
   checks every capability of each run on its page (the run page's root, and each capability the run
   read on the alignment page) and every state of the walk. The page's view data holds the dock's
   contract and is drawn with `console-blocks.js` as the page draws it. Read back, it holds:
   - the dock is drawn on every page and state, hidden only while closed;
   - its panel is a declared panel of the shell, opened by the bar's command of the same name;
   - *Repair across the estate* is drawn only where the state has `across`;
   - over the kept evidence as it is, every capability is out of the world, said once in the dock's
     head, and no repair is drawn;
   - over specs drafted from the kept circuits (test data, never a client's), each repair drawn is
     `repairOf`'s and each proof `proveRepair`'s, and every approved repair holds;
   - each rule's counts are `repairPlanOf`'s, and each pattern card's are `patternOf`'s and
     `proveRepair`'s;
   - in done, every repair whose proof holds is applied and every other is still found;
   - each approval's requests are one per capability: `author-capability`'s, or why not;
   - across the estate, the sweep across both designations is drawn in the states that have `across`,
     and in no others. Each designation says its label and count. Each finding's class is the
     vocabulary's, says its route and where it lands, and counts what the walk's sweep counts. Every
     class the sweep holds is drawn, and none is drawn that the vocabulary gives no route;
   - every fixture a proof runs, in every world the walk stands on, names its declared outcome
     (`expect.outcome`) and holds only by reaching it, resolved through a kernel
     (`sej/js/from-sej.js` `fixtureRunOf`). A caught run never holds, and no refusal is a pass. The
     worlds made from the published reads hold no fixtures today, so this holds over none, and the
     diagnostic says so (`fixtures: 0`);
   - every glyph drawn is in the sprite, every class drawn is styled by `experience.css`, and
     every token that draws a value has its colour;
   - every panel each page declares is drawn on its page and sized by its variable.

   The sweep's check was mutated once: its counts drawn one higher. It failed on both runs.

   Over the drafted specs, it holds the following on 2026-12-12. On 2026-12-11, 321bffd5's counts were
   120, 72, 16, 160, 344 and 128. The committed tree before the graph and sweep change already gives
   the counts below, so the difference came with the shared engine taken since (`5bc7d284`).

   | Run | Pages × states | Repairs and proofs | Approved | Cards | Rule rows | Applied or found | Requests | Fixtures |
   |---|---|---|---|---|---|---|---|---|
   | 321bffd5 | 16 × 6 | 180 | 108 | 16 | 160 | 524 | 208 | 0 |
   | ebf2933f | 9 × 6 | 90 | 54 | 9 | 90 | 135 | 63 | 0 |

## Kept evidence

`docs/capability-experience/evidence/<short>/` holds a run's reads in the estate export's evidence
format (`reads.json` indexes each read and its body file) and the export made from them,
`export.json`. 321bffd5 holds every read the page makes. ebf2933f's run, events and scenario reads
are the estate export's (`docs/estate-playback-export/evidence/ebf2933f/`), read unchanged; its
folder here holds only the reads that folder lacks. Neither client serves either folder.

## Historical measurements

On 2026-12-04 the hosted browser submitted **Generate a financial performance report for
AVGO** to OV3. Run `5c1dde0f-3c97-4b70-b40d-857c676ec117` used one event stream.
Browser measurements found 19 visible value slots and five charts with painted marks at
42.3 seconds, before the final output read. After the read there were 68 slots and 12
charts. In contrast, withholding the final output from the retained multi-turn run
`30a9ca71-50ad-4327-961d-37d4f83d6699` left no published financial chart values.
The corrected browser showed the actual source returns and no empty chart frames.
Releasing that run's single output read produced 18 populated panels with eight charts.
The completed report did not contain all the source figures either. Its downloaded
playback reproduced from its sources. Its 38 findings concerned undeclared returned
variants. There were no value or layout contract findings.

On 2026-12-04 the local desktop submitted **Generate a financial performance report for AVGO**
to OV3 on staging. For run `447a2017-2335-4ca6-95c0-849ed5894536` the objective was visible
12.7 seconds after admission. At 30.3 seconds 19 panels, including five financial charts,
were visible before any final output request. Switching live views kept one subscription.
The completed view showed 68 panels and 12 charts. Chrome reproduced all 506 stage schedules
at completion and at the paused midpoint. Switching through all five circuit looks and back
made no additional run reads.

For upstream investigation, staging run `b51bf759-2c18-45ba-8fe0-9753dadd3fbd` published
the Finance15 response body at cursor 331. Its later report-building cells continued to
publish progress, but no cell after cursor 335 supplied an inline outcome. To show report
sections earlier for runs with this event pattern, the API host needs to publish their
values or a readable per-step projection when those sections are produced.

On 2026-12-04, the local desktop submitted **Generate a financial performance report for AVGO**
to OV3 through the staging API host. Run `1719df18-aeaf-4050-9093-3245f07360c9` completed
after one admission and one event stream. Switching views while the run was active kept that
stream open. In Chrome, all five console looks and Live experience kept the paused playhead
without an additional run read. All 506 stage schedules and 68 value panels matched the export
at completion and at the shared midpoint. The SVG geometry and accessible marks of all
12 financial charts matched their exported figures. The export reproduced its 36 executions across
15 capabilities. Its tie-out reported 26 returned variants absent from their published declarations.

The following measurements cover the earlier standalone experience implementation.

| What | Measured |
|---|---|
| Loading the experience's data (`experience-data.js`, every document held to its contract), Node | 154–168 ms |
| Kept evidence of 321bffd5, Node | Kept reads 255–273 ms; export 179–210 ms (11.2 MB); verify 116–123 ms; reproduces, 26 findings |
| Kept evidence of ebf2933f, Node | Kept reads 96–106 ms; export 31–35 ms (6.4 MB); verify 31–34 ms; reproduces, 8 findings |
| The console bar mounted, cold, over the same kept reads (medians of two rounds of 9 and 7 loads) | Before the experience (6bf5e4e): 415 and 772 ms; the same with only the `contract-check.js` memo: 400 ms; with the console loading `experience-data.js` (7d4b4b3): 254 ms, 27 experience files (212 KB); then: 186 and 293 ms, 3 experience files (15 KB); with the console keeping its reads (`workspace-reads.js`, `kinds.json`), against the same tree without, 9 loads each, interleaved: 203 ms against 200 ms, 4 experience files (30 KB) |
| The API host, staging, 2026-12-04 | A run read 0.6–0.85 s alone and 28.5 s behind six circuit reads; a scenario read 1.3–5 s; a details read 5–6 s; the body of each arrives in milliseconds |
| A live run, staging, 2026-12-04: e97e9e00, "Generate a financial performance report for MSFT", admitted on the console in the desktop app and followed on the experience from its first second | The run's stage first drawn 11 s after the run started (the "Reading the run…" frame 289 ms after opening); its clock against the run's elapsed time: median 16 ms, p95 33 ms, max 40 ms; frames p50 16.7 ms, p95 16.8 ms, 3 long tasks, the longest 102 ms; before the stage held at its capability's return, the stage held 16.3 s after the run's exit time, as its exit record arrived (the host publishes it only once it has completed the run: sfx-api `features/complete-api-run.feature`), and the output was read twice; every value and the export 34.3 s after the exit time; all 68 values; the export reproduces, 26 findings (`evidence-ends`, outcomes the contracts do not declare); one write, the admission |
| Kept reads, the same run | Opened again on the experience: no read asked of the host, laid out in 348 ms. After the kept reads were forgotten, the console opened the run and read its stream, run and output; the experience after it asked the host for none of them and no other run read, only the circuit reads the console had not made |
| A second live run, the same objective: abffad4a (output read once) | The exit record arrived with the stream's end, 84.8 s after the run's exit time; the root had returned at 85.7 s of its 87.6 s, so the stage played on past its last event until then. The output, asked for as the exit record arrived, took 4.2 s; every value and the export 92.0 s after the exit time. Opened again: no read asked of the host, laid out in 422 ms. Clock: median 14 ms; frames p95 16.8 ms, 2 long tasks, the longest 111 ms |
| The stage held at its capability's return, offline: the replay of 321bffd5 with the host's exit record and output held 30 s past the exit, as the host publishes them | Before: held 32.8 s after the root returned, at the host's completion. Now: held 0.8 s after the root returned, its clock at the return; the values and the export at the host's completion. Followed and opened again: 37 reads, then none (38 before, the output read twice) |
| A third live run, the same objective: 7eeec5ba | The host ended the experience's event stream 18.8 s in with a `session-ended` frame: its stream rechecks the session at a declared interval and ends the stream when the recheck cannot confirm it (sfx-api `host/serve.py` `Session.ended`). The run read just after answered 200, still running; the retained records answered 502, as the host serves none while a run runs. The page said its records could not be read and stopped following. The run completed on the host (1919 records, 99.5 s). The stage held at its capability's return is not yet seen live |
| The repair dock's states, in memory, Node, 2026-12-11 (every state of every capability of a run, `worldOf` and `docksOf`) | Over the kept evidence (no spec served): 321bffd5, 15 capabilities in 32 ms, 68 KB (4–5 KB each); ebf2933f, 8 in 4 ms, 36 KB. Over specs drafted from the circuits: 321bffd5 in 2.6 s, 609 KB (16–92 KB each, OV3 60 KB); ebf2933f in 0.45 s, 278 KB. Nothing on disk |
| The dock and the panels walked on the web, 2026-12-11. The local gateway over staging, signed in, on run 321bffd5: its run page and its `ask-model` alignment page, in both themes | The Agent button opened the dock and moved the address to open. On both pages, in both themes: the estate link drew *Repair across the estate*; the close link closed the dock and dropped the state; back walked to estate; an address naming closed drew it closed. Every panel stepped by its keys (1200 → 1216 → 1200), followed a drag (to 1080 or 1050), hid and came back by Enter and by double-click, and kept its size through a reload. No request but GET, and no page error. The dock's unread note counted the capabilities the page had read, 1 to 15 |
| The sweep, staging, 2026-12-11 (`experience-sweep.mjs`, two reads in flight) | 867 capabilities in the catalogue, 2 with an authored contract: 755 read and laid out (753 derived, 2 authored), 112 not read. 1735 reads, 274 MB (280,524 KB), in 6420.9 s (107 min, 3.7 s a read). While it ran, a page's reads on staging waited behind it: a run page's run and catalogue reads were asked and not answered. Found 630 refusals, 17 alignment problems and 112 capabilities not read. After the 65 platform rules, the 76 capabilities with a refusal that names a platform were swept again: 153 reads, 26 MB, 564.9 s, every one read, and none of them has a refusal that names a platform. The 43 left are refusals with no platform |
