# The capability experience

Implementation guide. The [product contract](../../sla/product-contract.md) governs
(its row *The capability experience*).

The capability experience shows a run the way the person who asked for it lives it. Each
capability the run executes stands as a UI component under its own **UI/UX contract**: a JSON
document aligned with the capability's contract and its scenario circuit. Its steps light and act
out what they do. A capability that a step hands the work to opens as its own card. The sources it
consults fill as they return, its values appear as they become known, and every end reads in its
tone.

It is a second way to watch a run, beside the live circuit console, on its own page in both
clients: `live-circuit/circuit/experience.html`, served at `/circuit/experience`. The experience
switch takes the person there and back. One generic engine draws it from data for any run of any
capability. With it comes an export of the playback, tied out against the scenario circuits and the
run's evidence.

## What stays exactly as it is

The live circuit console keeps every function it has and behaves exactly as before, in both
clients: its five looks, the estate home, the trail, the lens and its levels, the Runs level and the
catalogue, the run strip, the panel dock and the status line, Observe, Download evidence, Copy link,
Say the summary, the estate playback export and `verify-estate-export.mjs`, the camera and Fit, the
theme and every URL it understands. Its files keep their content, with these additions only:

1. the experience switch, mounted in the console bar (`#cm-bar`) after the toolbar:
   `console-view.js` `createConsole({ after })` draws it each time the toolbar is drawn,
   `maintenance.js` `experienceSwitch` gives it its links, and `maintenance.css` spaces it from what
   follows as the toolbar is spaced. The console imports only what the switch needs: the words
   (`experience/data/words.json`), its one block (`experience/data/blocks/experience-switch.json`)
   and `experience-fill.js`. It never loads `experience-data.js`, so it never loads the experience's
   registry or holds the experience's documents to their contracts;
2. `console-blocks.js` `withBlocks({ blocks, sizes }, draw)`: while the experience draws, its own
   block types and glyph sizes. The console never sets one, so it draws exactly as before;
3. the experience's files in `web-assets.mjs`, the desktop server (`/circuit/experience` serves
   `experience.html`), `deploy/frontend/prepare.mjs` (asset paths up to two folders under
   `experience/`, and `experience/registry.json` copied beside the console's) and
   `.github/workflows/frontend.yml`;
4. a memo in `contract-check.js` `problems()`: within one call, each check of a value against a
   schema at a place is made once and its findings reused. The findings are the same, case for
   case. Holding the experience's documents at load took 6.1 s without it (the stage contract's
   `oneOf` branches check the same values again and again) and takes about 0.1 s with it;
5. the reads it receives kept in the browser for a while (`workspace-reads.js`, see
   [Kept reads](#kept-reads)): `maintenance.js` imports `experience/data/kinds.json` for how long
   and calls `keepReads` once. The console's requests, the responses it gets and what it does
   with them are unchanged. `login.js` and `site.js` `signOut` forget the kept reads at sign-in and
   sign-out;
6. the governing documents.

Every console test passes unchanged. A change to any console behaviour is a defect.

## What you must not do

1. **Do not retrofit the console to the experience.** Restyle, re-lay out, rename and rewire
   nothing of the console. It keeps its own palette, layout and words.
2. **Do not fit the experience into the console's layout.** It is not a sixth look, a pane, a dock
   panel, a lens level, a mode of the run strip, or anything drawn inside the console's landmarks.
3. **Do not leave anything out because the console has something like it.** The Runs level, the
   objective run panel, the evidence panel, the estate look and the estate playback export are no
   substitute for any part of the experience.
4. **Write no capability-specific code.** No `experience*.js` module holds a capability's id, an
   operation's name, a port platform's id, an input field's name, a pointer into an output, a
   figure's name, a document's heading, a region or stage id, or a word. A capability's experience
   is the data of its UI/UX contract. `experience-guard.test.mjs` enforces this from the data.
5. **Put no words in code.** Every word the pages draw is in `experience/data/words.json`, the
   vocabulary (`experience/data/kinds.json` `words`), a UI/UX contract or a capability document.
6. **Invent no reads.** No new API operation. Opening, switching, refreshing or exporting admits no
   run, starts no reader job and polls nothing.
7. **Ship nothing synthetic.** The kept evidence stays in `docs/`, read by the tests through
   `experience-kept.mjs`. The made-up figures that make a chart draw every mark it has are in
   `experience-guard.test.mjs` alone. Neither client serves or calls either.
8. **Change nothing of the look.** Palette, typography, spacing, radii, motion, glyph choices, chart
   forms and their layout, and words are the experience's own data and stylesheet, value for value.
9. **Write no test that restates a schema rule, or types an expected word, value, selector or
   count.** The contracts and the kept evidence drive the tests.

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
reserved circuit slug. The desktop server serves `/circuit/experience` as `experience.html`.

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

The page loads neither `console-theme.css` nor `console-design.css`, and no other stylesheet. The
theme control is the Dark/Light pill. It reads and writes the console's `localStorage` key
`sfx.console.theme` and sets `data-theme` on the root as the console's `theme()` does, so the theme
carries across the switch.

Glyphs come from the console's sprite (`console/data/glyphs.json`), mounted once with
`mountSprite()`. Artwork is by reference: the console registry's emblems through `console-data.js`
`marks`. A capability with no emblem draws its glyph.

### The experience switch

One block type, `experience-switch`, in the experience's data: two links, the current one with
`aria-current="page"`, named **How to watch it**.

| Link | Glyph |
|---|---|
| Live circuit | `route` (the console's glyph for its scenario circuit blueprint) |
| Experience | `target` (the objective component's glyph) |

It is drawn with `console-blocks.js` in two places: in the console bar after the toolbar, with the
console view choice's classes (`cm-views`, `cm-view`, `cm-now`); and on the experience's top row,
at the right, before Dark and Light, in the pill look.

- From the console, Experience goes to `?run=<the run the console holds>`, else to the run its
  address asks for (the experience reads a run on its own, so it opens even where the console
  could not read the run's capability), else `?cap=<the selected capability>`, else
  `/circuit/experience`.
- From the experience, Live circuit goes to the console's own link for that run (its `linkFor`),
  on the alignment page to the console's link for that capability, and on the empty state to
  `/circuit/explorer`.
- They are plain links. Switching admits and stops nothing. The choice is not remembered.

The switch moves between two pages at the owner's decision of 2026-12-04. It is not one of the
retired Explorer view switches, which switched presentations inside one page.

## The engine

The engine is environment-neutral ES modules (no DOM, no `fetch`, no `fs`), so the page, the Node
tests and the export's verifier run the same code.

| Module | What it does |
|---|---|
| `experience-data.js` | Loads `experience/registry.json`. Holds every document to its contract at load with `contract-check.js`. A departure stops the page and is said in full |
| `experience-fill.js` | `fill(template, values)`: a template of the words, filled. A module of its own so that the console fills the switch's links without loading the experience. `experience-data.js` re-exports it |
| `experience-derive.js` | `derive(capability, kinds)`: a capability document becomes a derived UI/UX contract, plus the operations no derive rule names |
| `experience-align.js` | `align(...)`: a UI/UX contract against its capability document, the run's timeline and the vocabulary. Returns problems, notes and each step's status |
| `experience-timeline.js` | `timelineOf(records, runRead)`: the timeline document, from `nested-execution.js` and the run's cell testimony. A running run gives executions with `returned: null` and runs with `to: null` |
| `experience-stage.js` | The run's stage, a capability's alignment stage, and the vocabulary's stage |
| `experience-document.js` | A markdown document as blocks, and a selection's part of it |
| `experience-chart.js` | The twelve chart forms laid out from a run's figures |
| `experience-values.js` | `valuesOf(stage, sources)`: the value at every pointer the stage names, from the output or the kept outcome a panel names. `shown(values)`: each number said as the page says it |
| `experience-export.js` | The playback export and its tie-out |
| `experience.html`, `experience.js` | The page and its controller: mounts, reads, lays out, draws with `console-blocks.js`, follows a live run, switches, sets the theme and exports |
| `workspace-reads.js` | Shared with the console: `keepReads(keep)` keeps the workspace reads a page receives in this browser for a while, `keptRead(path)` gives a read's copy, `forgetReads()` forgets them all (see [Kept reads](#kept-reads)) |
| `experience-observe.mjs` | What a browser check reads of the stage shown (its clock, each animation's schedule and what its element shows now, each value panel's text), and what the kept playback says for the same moment |
| `experience-kept.mjs` | Node, tests only: the kept evidence's reads, answered through the client's workspace adapter, and a run read as the page reads a retained run |
| `verify-experience-export.mjs` | Node: verifies an export from its sources alone |
| `experience-sweep.mjs` | Node, reads only: derive and align across the estate's catalogue |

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
`unmatched` end. When no `kinds.json` `derive` rule names an operation's platform or kind, the step
stands as the vocabulary's `derive.call` beat and the estate sweep fails until a rule names it.
Closing it is a new `kinds.json` `derive.platforms` entry, never code.

The registry holds two authored contracts: `request-capability-from-objective-v3` (OV3) and
`generate-executive-financial-report`. Authoring another is a new data file under
`experience/contracts/experience.schema.json`, held by the alignment check. It is never code.

### OV3

OV3 heads every objective run. Its contract's `aligns` names OV3's authority id, version and digest,
its scenario's digest and its input and output contracts, as its capability document carries them.
Its `act` step hands the work to the capability OV3 chose and presents it as a card:
`child.output` `/invocationResult/result` and `child.input` `/turns/0/input`. The card is drawn from
the chosen capability's own contract, authored or derived, so OV3's contract names nothing of any
one capability. Its ends are `RETURNED`, the one variant its outcome contract
(`objective-pursuit.v1`) declares, and `unmatched`.

When OV3's declaration moves: set `aligns` to the current values; give every new operation a step as
derive draws it (its beat by the derive rules, its words the operation's name, spoken); keep the
existing steps' words; and keep `ran: true` on each step whose operation the declaration no longer
has.

### What `capabilityDocument` leaves unread

The console's adapter publishes no authority version and no scenario digest: it lists both in the
document's `unread`. A contract whose `aligns` names them is aligned on the members the document
carries, and each unread member is noted, never a problem. A derived contract carries `null` for
them.

## Reads

| What | Read | When |
|---|---|---|
| The run's state | `/workspace/runs/<runId>` | On opening |
| A retained run's records | `/workspace/runs/<runId>/events?after=<cursor>`, paged, as the console replays a run opened by its ID | Once |
| A running run's records | `/workspace/runs/<runId>/events/stream?after=<cursor>`, as `observe-panel.js` follows a run | While it runs |
| A graph a record only marks | `/workspace/runs/<runId>/graph?rootExecutionId=<id>`, for a `graph.captured` record that carries no graph; a 409 is a graph not kept | Once per marker |
| The run's output | `/workspace/runs/<runId>/output` | Once: on opening an ended run, or as a running run's exit record arrives; read again at the stream's end only if the host did not serve it then |
| Each capability's document | `/workspace/circuits/<capability>/scenario` and `/details` (with `namespaceId` where the run names one, and `scenarioId` for each other scenario its executions ran), as `experience-derive.js` `readCircuit` reads them; built by `capabilityDocument` | Once per capability the run executed |
| A kept outcome | The inline `outcomeShape.payload` of the cell testimony a region panel names, in the records already read | No further read |

There is no other read. A read that fails is drawn as not read, with its reason. A read this browser
kept stands for asking it again where it cannot have changed ([Kept reads](#kept-reads)).

Every read is asked for as soon as it is known, and the page waits for none of them. The run read,
its records and, for a retained run, its output are asked for together on opening. A graph read is
asked for when its marker arrives, and the stage is laid out again when it lands. A capability's
document reads are asked for when the timeline first names the capability. The capability is drawn
as soon as its entry scenario is in (`readCircuit`'s `early`), and drawn again when its details and
other scenarios land. Until the run's own capability is in, the stage frame stands and says that it
is reading. A layout takes milliseconds, so no layout ever waits on a read.

The page asks for reads early, but it sends them in turn. The API host answers every request on one
of its request kernels, one request a kernel at a time. A request that finds no kernel free waits
for one, and is refused as busy after the host's wait (sfx-api `host/serve.py` `Facade.answer`; its
`sfx-api.config.json` starts two). Reads sent all at once take no less time than the same reads in
turn, and the reads that draw the stage wait behind reads that only fill it. On staging on
2026-12-04, a 432-byte run read took 0.6–0.85 s alone and 28.5 s sent 0.5 s after six circuit reads.
So the page keeps at most `kinds.json` `reads.atOnce` reads in flight, and sends the next by its
rank, first asked first within a rank:

1. the run and its records;
2. the graphs their markers name;
3. the run's own capability's scenarios;
4. the output;
5. each other capability's scenarios;
6. each details read, which the stage does not need to draw.

`experience-sweep.mjs` keeps the same number in flight.

### Kept reads

The page reads a run once, whichever page read it first. Both the console and the experience call
`workspace-reads.js` `keepReads(kinds.json reads.keep)` as they load. From then on, each workspace
read the page receives (a GET under `/workspace/` answered 200) is copied into the origin's Cache
Storage (`sfx-workspace-reads`), with when it was asked and when it arrived. An event stream that
reaches its end frame is kept as the records it carried; one cut off is not kept. The page gets the
response it asked for, unchanged. A copy older than `reads.keep` (15 minutes) is never used and is
removed when a page next loads. A sign-in or sign-out (`login.js`, `site.js` `signOut`, or a write
to `/workspace/session` through a page that keeps reads) and any workspace read refused with 401
forget every copy. The desktop's browser session lives in memory for the app's life, so there the
copies never reach the disk.

The experience lets a copy stand for a read only when the read cannot have changed since:

- the run read, once it says the run has ended;
- an ended run's records: from its kept event stream when that stream ran from the first record to
  its end frame, with no record missing or cut short and the run's exit among them; otherwise from
  its retained pages, a kept page only when it was asked after a run read said the run had ended;
- an ended run's output, and the graphs its markers name;
- each circuit read asked after the run started.

Every other read goes to the host. So the experience opened after the console has read a run asks
the host for none of the run's reads, and an ended run opened again asks the host for nothing. The
read note says where the values were read, when the output read arrived (kept or not) and how long
this browser keeps reads (`words.json` `page.read`).

### The clock and the layouts

A retained run plays from its start on its own clock, holds for `kinds.json` `stage.hold` and plays
again. A layout that lands while it plays fills the stage without restarting its clock. Each layout
runs in a task of its own, and a new one starts only once the last has finished and something has
arrived since.

A running run rebuilds its timeline on each event that changes it. While it runs, its layouts are
at least `stage.between` apart, and its clock plays in real time at the run's elapsed time. Its
stage runs to the end of the `stage.ahead` span after the one now under way, so it ends between one
and two spans past now. It is laid out again as each span passes, so the clock never runs off the
stage's end, and the stage's length changes once a span, not on every event. The clock is set to the
run's elapsed time only when the stage is new, paused or a new length; otherwise it plays on.

When the run's own capability returns, nothing more happens on the stage, and the stage is held at
that return. The host publishes the run's exit record only once it has completed the run (sfx-api
`features/complete-api-run.feature`: "A run's end is published only after its output is stored").
It ends the event stream only once the estate has recorded the run. On staging on 2026-12-04, the exit
record came 16 s and 85 s after the run's exit time. When it arrives, the output is asked for, and
the stage is held if the return did not already hold it. Until the output is in, the note says the
run has returned and that its output is read once the estate has recorded the run (`words.json`
`reasons.returned`). When the stream ends, the page reads the records it did not carry and the run.
It waits for the output read already asked for, and reads the output again only if the host did not
serve it then. It then lays the stage out a last time and offers the export.

Values fill as they become known: from the output once the run has returned, and from a kept outcome
when the record that keeps it arrives. Until then a panel keeps its waiting look. What a read does
not carry is drawn as not read: the `warn` note with the reason, "Not read" or "Not in the output".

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
| `contract-steps` | circuits, contracts | Every operation of each circuit has a step. Every step names an operation of its circuit or says `ran`. Every folded step folds into a beat of its own stage |
| `contract-ends` | circuits, contracts | Each contract has an end for every variant its circuit declares and for `unmatched`, and no other |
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

## Tests

1. **`experience-contracts.test.mjs`:** every file is registered once; every file registered to
   serve is served by `CIRCUIT_FILES`, and none of the kept evidence is; every contract is Schema
   2020-12 and fully readable by `contract-check.js`; every document holds its contract.
2. **`experience-export.test.mjs`:** on the kept evidence of runs 321bffd5 (OV3 handing the work to
   the executive financial report) and ebf2933f (OV3 answering a market price question), it builds
   the export from the reads and requires it to equal the kept `export.json` except `exported.at`,
   and verifies the kept export: it reproduces and its tie-out is the one recorded. When the engine
   or data changes on purpose, the kept exports are made again from the same reads and the
   difference is what is reviewed.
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
   the `live` contract's chart and draws only classes `experience.css` styles.
4. **`desktop/test/experience-desktop.mjs`** (`npm run verify:experience` in `desktop/`): answers the
   page's reads in Electron with the kept retained reads, as the client's workspace adapter answers
   them, and opens each kept run in each theme the page offers. At the end of its clock and in its
   middle it holds what the stage shows (`experience-observe.mjs`) to the kept export: every
   schedule the stage plays is one the playback names and every one it names is played, every
   appearance and light stands as its schedule says for that moment, and each value's panel says
   the value the export carries, as the page says it. It holds that the theme carries across the
   switch both ways, and that each switch links the run. The desktop keeps its window on its shell
   and lets only the console's frame navigate, so, as the console's check does, it opens each page
   at the window and follows each switch by the address it links. It then forgets the kept reads,
   opens the run on the console and follows the switch: the experience asks for nothing the console
   received, and the ended run opened again asks for nothing. It makes no workspace write.
5. **`experience-sweep.mjs`** (Node, reads only, the `sfx login` session through the client's own
   `configuration`; the bearer goes in each read's header and is never printed): reads every
   catalogue capability as `readCircuit` reads it, builds its document with `capabilityDocument`,
   derives its UI/UX contract where none is authored, aligns every contract against its
   capability's current document, prints every capability it could not read, every refusal and
   every alignment problem, and exits 1 when there is any (2 when it cannot read the catalogue).
   Run it whenever `kinds.json` `derive` or an authored contract changes. It never runs in CI or on
   a schedule.

## Kept evidence

`docs/capability-experience/evidence/<short>/` holds a run's reads in the estate export's evidence
format (`reads.json` indexes each read and its body file) and the export made from them,
`export.json`. 321bffd5 holds every read the page makes. ebf2933f's run, events and scenario reads
are the estate export's (`docs/estate-playback-export/evidence/ebf2933f/`), read unchanged; its
folder here holds only the reads that folder lacks. Neither client serves either folder.

## Measurements

Recorded as each is taken.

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
| The sweep | Not yet run |
