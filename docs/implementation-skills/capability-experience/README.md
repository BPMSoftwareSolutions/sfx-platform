# The capability experience

Implementation guide. The [product contract](../../sla/product-contract.md) governs
(its row *The capability experience*).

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
3. **Invent no reads.** No new API operation. Opening, switching, refreshing or exporting admits no
   run, starts no reader job and polls nothing.
4. **Ship nothing synthetic.** The kept evidence stays in `docs/`, read by the tests through
   `experience-kept.mjs`. The made-up figures that make a chart draw every mark it has are in
   `experience-guard.test.mjs` alone. Neither client serves or calls either.
5. **Change nothing of the look.** Palette, typography, spacing, radii, motion, glyph choices, chart
   forms and their layout, and words are the experience's own data and stylesheet, value for value.
6. **Write no test that restates a schema rule, or types an expected word, value, selector or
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

### The experience switch

One block type, `experience-switch`, in the experience's data: two links, the current one with
`aria-current="page"`, named **How to watch it**.

| Link | Glyph |
|---|---|
| Live circuit | `route` (the console's glyph for its scenario circuit blueprint) |
| Live experience | `target` (the objective component's glyph) |

It is drawn with `console-blocks.js` in two places: in the console bar after the toolbar, with the
console view choice's classes (`cm-views`, `cm-view`, `cm-now`); and on the experience's top row,
at the right, before Dark and Light, in the pill look.

The switch opens the owning run, including from a child circuit. The return link
restores the console's current capability, child, scenario, look and level. A direct
experience URL resolves the run through its published read. The switch and browser
history navigate inside the mounted document. Modified links can open a separate tab.

## The engine

The engine is environment-neutral ES modules (no DOM, no `fetch`, no `fs`), so the page, the Node
tests and the export's verifier run the same code.

| Module | What it does |
|---|---|
| `experience-data.js` | Loads the registered documents and validates them against their contracts. If loading or validation fails in an open tab, it reads the static registry, documents and schemas once more outside the browser's module cache. A persistent failure is shown in the Live experience pane. This recovery leaves the shared run and playhead untouched. |
| `experience-fill.js` | `fill(template, values)`: a template of the words, filled. A module of its own so that the console fills the switch's links without loading the experience. `experience-data.js` re-exports it |
| `experience-derive.js` | `derive(capability, kinds)`: a capability document becomes a derived UI/UX contract, plus the operations no derive rule names |
| `experience-align.js` | `align(...)`: a UI/UX contract against its capability document, the run's timeline and the vocabulary. Returns problems, notes and each step's status |
| `experience-timeline.js` | `timelineOf(records, runRead)`: the timeline document, from `nested-execution.js` and the run's cell testimony. A running run gives executions with `returned: null` and runs with `to: null` |
| `experience-stage.js` | The run's stage, a capability's alignment stage, and the vocabulary's stage |
| `experience-document.js` | A markdown document as blocks, and a selection's part of it |
| `experience-chart.js` | The twelve chart forms laid out from a run's figures |
| `experience-values.js` | `valuesOf(stage, sources)`: the value at every pointer the stage names, from the output or the kept outcome a panel names. `shown(values)`: each number said as the page says it |
| `experience-export.js` | The playback export and its tie-out |
| `explorer.html`, `live-watch.js`, `experience.js` | The page and its controller: mounts, reads, lays out, draws with `console-blocks.js`, follows a live run, switches, sets the theme and exports |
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

On an ended run, **Print / Save PDF** prepares a separate drawing at the end of the
shared timeline. The open playhead stays where it was. The browser opens its print
dialog. Select Save as PDF and use the CSS paper sizes where available. Desktop opens
a file dialog and renders the same sheets through Electron.

The landscape sheets retain the stage, charts and source outcomes. Portrait pages
carry content that would otherwise require scrolling, including the full delivered
document. Stage details preserve the text normally shown on hover. The execution
record lists each invocation, its reported outcome and timing.
The PDF is static. Keep the playback JSON for replay and evidence verification.

### PDFCraft

For a reproducible local export, save **Export experience playback** and use the
[PDFCraft CLI](https://github.com/storytold/pdfcraft/releases) with Chrome and the
desktop Playwright dependencies installed. Tested with PDFCraft 0.23.2.

```sh
node desktop/scripts/export-experience-pdf.mjs playback.json experience.pdf
```

The command checks the playback against this checkout, renders the shared sheets
offline, then uses PDFCraft to write and reopen the PDF. It reports any existing
playback findings and leaves an existing destination untouched. The command uses
`pdfcraft-cli` on PATH or the executable named by `PDFCRAFT_CLI`.

Set `PDFCRAFT_CLI` when launching Desktop to use the same PDFCraft finishing step
in its save dialog. On Windows with the Linux CLI, set `PDFCRAFT_WSL` to the
distribution name and `PDFCRAFT_CLI` to the absolute Linux executable path.
Without either setting Desktop saves Chromium's PDF directly. Browser printing
uses the browser's PDF writer. Neither route uploads the report to PDFCraft.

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
   the `live` contract's chart and draws only classes `experience.css` styles. Every value box a
   kept playback lays out is at least its kind's height and its label's width. `experience.css`
   sets the box's lines to `kinds.json` `stage.value` and each kind's `line`, as the design's
   `stage.mjs --check` `fits` holds them. The box's classes are read from the stage block.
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

   For live visual qualification, submit **Generate a financial performance report for AVGO**
   through Live experience in the signed-in app. Observe the same run in both views while it is
   active, then replay, pause, step, seek and export it. Inspect the console looks and the report
   panels against that run's evidence. Record the run ID and the export findings.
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
| The sweep | Not yet run |
