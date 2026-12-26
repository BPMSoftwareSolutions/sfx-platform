# Run analysis

This is an implementation guide. The [product contract](../../sla/product-contract.md) governs, through its rows
*Run analysis* and *One shell*.

Every tool this work needs is a [deterministic SEJ project in Project code](../../sla/product-contract.md#every-tool-is-an-sej-project-in-project-code).
A script may only check.

Run analysis is every run the platform kept, read the way an engineer reads a database. It is a place of the one shell,
*Run analysis*, at `/circuit/run-analysis`, the same in the browser and the desktop app. The record of its adoption is
[docs/run-analysis/README.md](../../run-analysis/README.md), and what it asks of the backend is
[the request](../../request-run-analysis-backends-2026-12-10.md).

The page answers the commission's test: an engineer completes an investigation without asking a model what happened,
without leaving SideFX for a database console, and without losing the original evidence.

## The rules it is built on

- **One inspector.** A run's circuit is drawn by Maintenance's run drawing (`workbench/js/run-of.js`,
  `run-circuits.js`). A run's evidence is the console's evidence model (`run-context.js`, `run-evidence.mjs`). SQL is
  the API catalogue's one workspace (`live-circuit/circuit/sql/`). Run analysis extends each in place, and builds none
  of them twice.
- **Explorer is not retrofitted.** The console's run view, run strip, Runs level and run list (`list-retained-runs`)
  stay as they are. The only addition there is the *Analyze* link.
- **Ship nothing synthetic.** No example, fixture, simulated world, SQL engine, recorded agent reply or captured
  session is served. The design's scenes and recorded rounds are test evidence under `docs/run-analysis/design/`.
- **No SQL policy in the browser.** The page composes no SQL to read with. A listing's SQL is the catalogue command's,
  and comes back with its answer. The page never filters, bounds or rewrites what the person types.
- **No hidden limits.** No mandatory date, implicit owner predicate, hidden `TOP`, sampling, maximum history, fixed
  comparison count or export ceiling. A page size is a page, and a count is the whole population's.
- **Opening is looking.** Opening a document, switching tabs, paging, following live and reopening a package admit
  nothing. Only the person's word admits a run: F5, Parse, Ctrl+I, Submit, a control, Replay, Save and Package.
- **Ask no model what happened.** A finding is an engineer's or a rule's, with its predicate and the rows it cites.
  The SQL agent writes queries; it never says what a run did.
- **No words, capabilities, tables or columns in code.** Every word is in `run-analysis/data/surface.json`. A grain's
  columns are `grains.json`. An object is what Object Explorer reads. `guard.test.mjs` holds this.
- **JSON in colour, shown or typed.** Every JSON value is drawn by the coding agent's module (`agent/js/syntax.js`), in
  the profile `look.json` `languages` names:
  - a row a finding cites, in its frame (`ui.js` `jsonHtml`, which is `paintOf`);
  - a value in the inspector that is a JSON document, on its line (`inlineOf`), copied as it was held;
  - a field that takes JSON (`ui.js` `field` with `lang`), in colour as it's typed (`editOf`).

  The rules and the palette are `workbench.css`'s (Maintenance's rule 6). `run-analysis/code-in-colour.test.mjs`
  holds this.
- **One SEJ engine.** Every strip, linked reveal, fixture run, finding, repair, dock and splitter is
  `live-circuit/circuit/sej/`'s, imported. The page keeps no copy, adds no file to `sej/` and changes none there. Of the
  dock it keeps only its adapter (`run-analysis/js/dock.js`). What only a kept run holds stays the page's, small and
  named (below).
- **Author nothing.** Run analysis changes no capability. A fork's binding is shown as an SEJ edit and admitted as a
  run with `pins.bindings`, never through `author-capability`. Only the repair agent's dock authors: a repair the
  person approves there admits `author-capability`, once per capability it changes.
- **No frozen panels.** Every panel resizes: the three of the workspace by the page's own splitters, the rest by the
  shared one (below).

## The place

- **id** `run-analysis`, **label** *Run analysis*, **glyph** `inspect`, **group** `main` after Explorer, **address**
  `/circuit/run-analysis`, **needs** `session`.
- The rail, the bar and the theme are the shell's. The connection strip, document tabs, command bar, object tree,
  open document and inspector are the page's, in the shell's content area, at `look.json` `layout`'s sizes (the
  tree near 250 px, the inspector near 360 px).
- While the page is open, its commands (`data/commands.json`, with their keys) are read before the shell's. In SQL
  Studio the keys are the SQL workspace's (the API catalogue's `kinds.json` `sql.commands`), with Run analysis's keys
  for the same acts as second keys. Alt+Break is the workspace's Alt+Pause: the browser names that key Pause.
- The palette is the shell's (Ctrl+K), listing the open place's commands with their keys. A chord such as
  Ctrl+K Ctrl+D begins only with the focus in SQL, so Ctrl+K opens the palette everywhere else.

### Addresses

A direct link restores the investigation, the selected occurrence included.

| Address | Opens |
| --- | --- |
| `/circuit/run-analysis` | All history: the Explorer document at the runs grain |
| `?run=<id>` | The Run document |
| `?run=<id>&claim=<id>` | The Run document, with Check a claim beside it on that claim |
| `?claim=<id>` | Check a claim |
| `?investigation=<id>&version=<n>` | A kept investigation, every tab and selection as kept |
| `?package=<digest>` | An evidence package, in a fresh workspace |
| `?doc=<tab>` | Any other document: the tab's document as JSON |

The coding agent's claim lines open `?run=&claim=` with the claim active and its originating run beside it.
Only a canonical `back=/circuit/agent?conversation=<id>` adds the Coding agent return step to the shell trail.
The kept claim is read by ID through `read-run-claim`. The proposed answer is
[`run-claim.v1`](../../../live-circuit/circuit/run-analysis/contracts/run-claim.schema.json).
Check both IDs before showing findings. A finding can concern a different run. Show its own run,
cited rows and any missing capture. This handoff is read-only. Recording claims or findings is separate work.

## The look

`run-analysis.css` holds the design's stylesheet value for value under `@scope (.ra-surface)`, with the rules of
circuit maintenance's look it draws with, taken from `workbench.css`. The theme is the shell's (`data-theme`), and
glyphs are the console's sprite.

The tokens pair a colour with its label: gold input, blue execution, violet provider, magenta model, green outcome,
red failure, amber unmatched, cyan observation.

The connection strip says the database, the server, the engine and its compatibility level as the session answers
them (`{engine} · compatibility {compat}`), never as words in data. When the identity database moves to Cloud SQL, the
strip says so with no change of code.

## The documents

| Document | What it shows |
| --- | --- |
| Explorer | Every run, request, attempt, call, event, session or claim at its grain: filtered, ordered with ties broken by identity, continued by key, live as rows arrive, exported with the count the database holds, and opened as SQL |
| Run | A run on its scenario circuit: its operations and calls, its attempts, its evidence whole or with gaps, its documents and its raw rows |
| Check a claim | A claim split into propositions, each held to lines of evidence (lease, database, provider, capture), with findings kept beside it |
| SQL Studio | T-SQL against the identity database, with sessions, transactions and plans, and an agent beside the editor that composes and repairs queries under a harness's checks |
| Agent session | An authoring agent's stations and rounds, what each found, where authoring ended, and the runs it admitted |
| New run | A run from a capability or forked from one, with its inputs, per-operation model bindings and controls; the submission, its correlation and its recovery |
| Analyze | Runs over time as a distribution, brushed, split by a dimension, each revision marked and the time accounted for |
| Compare | Runs aligned by identity or by revision, step by step, with each step's provider testimony and the configuration that differs |
| Evidence package | A frozen investigation reopened: its digest, its cited rows reproduced against the database, its queries rerun beside what they returned |

Every document draws every state it can be in: not found, held, declared, not evidenced, frozen, live, a gap, a stand-in,
not held and no declaration.

### The Run document

- **The circuit** is Maintenance's run drawing, imported, never copied. **The evidence** is the console's evidence
  model, reading what the console reads, so a run opened in both places is the same record.
- **Milestones**, each independently evidenced: requested, admitted, dispatched, observed, persisted, fulfilled.
- **Six synchronized views:** Circuit, Waterfall, Calls, Events, Documents and Raw rows. A selection follows the exact
  occurrence across them.
- **On the circuit:** declared, observed, skipped, refused and unknown told apart. Repeated calls and attempts are kept,
  unmatched evidence is drawn beside the drawing, and the observed tree stands where the historical declaration is
  missing.
- **The transport:** scrub, play, step by cursor, first refusal, last observation and next gap. *Play recording* moves
  the evidence cursor and admits nothing.
- **The lens under a part:** its obligation, input, resolved values, SEJ, the provider's request and response, the
  outcome, its exclusive time and the time not accounted for.
- **The evidence:** every record with its source, cursor, pointer, recorded and retrieved times, the stored digest
  beside a digest recomputed in the page (`api-catalogue/js/sha256.js`), and missing chunks and unread sources each
  drawn as itself.
- **Attempts** (N-02) and **live follow**, resuming from the last cursor after a drop and deduplicating by identity.
- **Links both ways.** Explorer's Runs level rows and its Captured evidence panel have *Analyze*
  (`/circuit/run-analysis?run=<id>`). The Run document has *Watch live in Explorer*.

### SEJ and the feature spec, on every circuit

The page imports these from `live-circuit/circuit/sej/` and has no code of its own for any of them:

| What the page draws | The engine's |
| --- | --- |
| A fork's binding as an SEJ edit, applied to its source | `applySejEdits` |
| The strip of that edit: its change, spec lines and telemetry lines | `stripOfWorld`, `stripHtmlOf` |
| A clicked part's spec beside its SEJ | `specOfPart`, `linkedRevealHtmlOf` |
| A fork's fixture run, resolved through a kernel | `fixtureRunOf` with `{ kernels, kernel, world }`, `fixtureHtmlOf`, `sej/data/kernels.json` |
| A circuit's spec findings, at their levels | `featureFindingsOf`, `sej/data/sej.json` `feature.rules` |
| The repair agent's world, dock and estate view | `worldOfCircuits`, `dockViewOf`, `dockHtmlOf`, `estateViewOf`, `estateHtmlOf`, `patternOf`, `stableOf`, `draftOf`, `varsOf`, `wordsOf`, `rid`, `repairPlanOf`, `stripOfSources` |
| A classified input read by a model, and its repair | `classified-to-model`, raised by `featureFindingsOf`; the `redact` recipe |
| Every panel inside a document | `resizable` |

The words of the strip, the fixture panel, the reveal, the findings and the dock are the engine's, kept in
Maintenance's surface (`panels.strip`, `panels.feature`, `panels.fixture`, `feature.rules`, `agent.repair`).
`run-analysis/data/surface.json` copies none of them. Two sets are the page's own: `newrun.fixtureSynthetic` and
`newrun.fixtureKernel`, which the fixture panel reads only where Maintenance's `panels.fixture` keeps no word of its
own.

What only a kept run holds is the page's own, in `js/views/run.js`:

- **`sejSection`:** what the clicked part's step held in the run's historical declaration, in colour, with *On this
  run it answered* and the value the run testified. Where it held no expression, it says so and what the part is
  instead (`run.lens.sejBy`); where the declaration kept only the start of a binding, it shows it as far as it goes
  (`run.lens.sejPartial`). It is drawn inside `linkedRevealHtmlOf`, never instead of it.
- **`sourceOfCircuit`:** the run's capability as a bare SEJ source, read from the declaration the Run document draws,
  for the side panel's findings only. It is not the dock's `sourceOfCircuit(E, D, cap)`.
- **`findingsOf`:** the side panel's block, headed `run.specFindings`, each finding at its level, or `run.specHolds`.

**The reveal.** On every circuit the Run document draws, the root's and every nested execution's, a click on any part
opens the lens with its SEJ beside its piece of the capability's feature spec (`specOfPart`). The part asked of the
spec follows the design's `lensOf`: `given` as `field:`; a field, an operation, a variant or `then` as itself;
`unmatched` as `then`; a slot, a provider or a model as the operation bound through it. A capability with no spec kept
draws the SEJ alone.

**The findings.** The circuit's side panel (`.cx-side`), under the unmatched evidence, raises `featureFindingsOf`: red
at level `block`, amber otherwise, or *The spec and the SEJ agree.* A finding stops nothing here, because this page
submits only runs of what the estate already holds. Its repair is the dock's.

### A fork's binding, its strip and its fixture run

`data/commands.json` `builds` names the targets whose act builds or updates a circuit: `nr:bind:`, a binding chosen in
New run. When the person chooses one on a fork:

1. **The edit** `{ source, bind: { step, provider } }` is applied with `applySejEdits`, so the source's spec stays in
   step: its providers table names the new provider and the spec it is held to.
2. **The strip:** New run's preview draws the engine's strip of the source before and after every binding the form
   changes.
3. **The fixture run** (`.nr-fixtures`, `data-t="nr:fixtures"`, `newrun.fixtureOf`) runs the fork before anything is
   admitted, in the page, and `fixtureHtmlOf` draws it:
   - its source is the dock's repaired world's, read whole, with the form's bindings laid over it;
   - its given and answers are `run-analysis/data/forks.json` `forks[<capability>]`, under
     `contracts/forks.schema.json`: `{ run, answered, fixture }`, the mocks verbatim, a call's execution status drawn
     beside its answer (`nr:testimony`) and never written into it, a call the source run never made answered by the
     fork's own data and marked `made-up`;
   - its kernel is the form's pin (`nr:kernel:<tab>`), else the profile of the first step's provider in
     `sej/data/kernels.json`, else the engine's default. Every call is resolved through a kernel;
   - it holds only at the declared outcome it expects (`expect.outcome`), never at a refusal;
   - `newrun.fixtureSynthetic` (`nr:synthetic`) says the values are synthetic, no provider is called and no run is
     admitted;
   - a model binding's missing contract and a missing answer contract are drawn as the engine words them
     (`panels.fixture.noContract`, `panels.fixture.noAnswer`). Both are needs on the backend, in the request.
4. **Admission:** Submit admits the run through `POST /runs` with `pins.bindings`. Nothing is authored.

### The repair agent's dock

The dock is the shell's panel `agent`, toggled by the bar's **Agent** (Ctrl J), kept open as the person moves between
places. Run analysis draws into the body the shell hands it (`mountShell` `dock`), as Maintenance and the API
catalogue do, through its adapter `run-analysis/js/dock.js`:

- **Its world** (`repairWorldOf`): every circuit the page has read that has a kept feature spec, as its SEJ source with
  its spec (`worldOfCircuits`), then every edit of every repair the person approved (`applySejEdits`). A fork's
  fixture run takes its source from the same world.
- **The capability it opens on:** the one the person visited or inspected in the dock; else the Run document's run's,
  Compare's last run's, or New run's (its form's, else its source run's). With none, it opens on nothing.
- **Its commands** (`{ repair: … }` through the page's `step`): `open`, `estate`, `visit`, `inspect`, `start`,
  `approve`, `approveRule`, `auto`, `pilot`, `pause`. Each approval keeps a learned example. Under the dock's list,
  the shared strip shows what the last approval did (`rp-strip`).
- **Authoring:** an approval changes the world in the page at once, and admits `author-capability` with the approved
  edits, once per capability they change.
- **The agent's beats:** a scene beat with `by: "repair"` goes through the same `step`, and the page draws the agent's
  cursor (`.ghost.is-agent`).

### Panels

Twelve panels resize:

| Panel | Selector | Edge | Variable | By |
| --- | --- | --- | --- | --- |
| The object tree | the page's left pane | right | `layout.left` | the page's splitter (`data-split="left"`) |
| The inspector | the page's right pane | left | `layout.right` | the page's splitter (`data-split="right"`) |
| The results | under SQL Studio's editor | top | `layout.results` | the SQL workspace's splitter (`data-split="results"`) |
| The circuit's side panel | `.cx-side` | left | `--cx-side` | `resizable` |
| The circuit and its lens | `.cx` | bottom | `--cx-h` | `resizable` |
| The waterfall's names | `.wf-lab` | right | `--wf-label` | `resizable` |
| The SQL agent | `.sq-agent` | left | `--sq-agent` | `resizable` |
| New run's preview | `.nr-side` | left | `--nr-side` | `resizable` |
| The preview's circuit | `.nr-circuit` | bottom | `--nr-circuit` | `resizable` |
| The authoring blueprint | `.ses-auth` | right | `--ses-auth` | `resizable` |
| The repair agent's dock | `.ag-dock` | left | `--dock-w` | the shell's (`shell/data/panels.json` `agent`) |
| The calendar | `.dtp-cal` | right | `--dtp-cal` | `resizable` |

The nine declared are `look.json` `panels`, under `sej/contracts/panels.schema.json`, read from the data and never
typed. After every redraw the page calls `resizable` for each, keyed `ra-panels`, and the browser keeps their sizes.
The stylesheet sizes each only through its variable. The three of the workspace are the page's state, so an
investigation keeps them and a deep link restores them.

### Classified data

- The fork's fixture holds synthetic values only. `forks.json` holds no personal data, and New run says so above the
  run.
- A classified input sent to a model is a finding here too (`classified-to-model`), in the side panel and the dock.
  It stops nothing on this page, and its repair is the dock's `redact` recipe, approved by the person.
- No scene ends with a classified input reaching a model unredacted. The scene replay holds it.

### SQL Studio is the API catalogue's workspace

SQL Studio is the workspace in `live-circuit/circuit/sql/` (`sql.js`, `sql-draw.js`, `sql-text.js`, `sql-grid.js`, with
the `sql` sections of the API catalogue's `kinds.json`, `look.json` and `surface.json`), opened on the identity database.
Everything Run analysis adds goes into that one workspace, so it is there wherever SQL opens:

- **Sessions:** each editor shows its session's identity. *New session* opens an independent one, and *Same session*
  attaches a tab to another tab's session. Temporary tables, settings and transactions persist across executions in a
  session. A replaced session shows its new identity.
- **Transactions:** *Begin*, commit and rollback, the depth and the isolation, on the status bar and in Messages.
- **Plans:** *Estimated* and *Include actual plan*: operators, estimates against actuals, timing, reads and waits.
- **Parse** (Ctrl+F5) admits `describe-sql-statement`.
- **Open as SQL** arrives with every inherited predicate and parameter in editable source.
- **A returned run** opens on its circuit, in Run analysis's Run document.
- **The SQL agent** beside the editor (below).

### The SQL agent

`sql/sql-agent.js` is the harness, shared by both places SQL opens. Each round is an `ask-model` run, and its reply is
held to `sql/contracts/sql-draft.schema.json`: its statements, each with the columns it returns, the catalog column each
one is, the column its table is joined through, and a note.

The harness answers the model's tools: a table's columns and keys (from Object Explorer's reads), and a probe that
changes nothing, run on a session of the harness's own through `execute-estate-sql`. It checks each reply in order:

1. holds its contract;
2. changes nothing;
3. binds on the database (`describe-sql-statement`);
4. joins on declared keys;
5. reaches each column as declared;
6. returns what it declares;
7. a repair changes only what was named.

What fails goes back into the same conversation as the next round's given. The loop stops when a reply holds every
check, or when a reply changes nothing. There is no cap on rounds. The person does one thing at the end: use the
statements that held, or apply the repair.

### Claims, sessions, investigations and packages

- **Check a claim** opens beside a run, a request or a query. A statement is pasted or picked from an agent round, kept
  as said (`keep-run-claim`) and split into propositions. Each proposition is held to the lease line (N-03), the
  database line (waits and blocking, N-05, within capture's coverage, N-04), the provider line (the run's own
  testimony) and the capture line (`evidence.run_capture_issue`). A finding is supported, contradicted, unresolved or
  conflicting, and is kept with the rows it cites and the stretches capture missed (`keep-run-claim-finding`). Counts
  across claims drill to their populations through the claims grain.
- **Agent session** reads `read-authoring-session`: stations, rounds (each round's model run and its response by
  digest), findings, the approval and the runs it admitted. Blueprint approval stays distinct from execution.
- **Investigations** are kept in versions: tabs, layout and selections; the SQL as typed, frozen memberships and
  snapshots; claims and notes.
- **Evidence packages** are kept whole under their digest. A package opens in a fresh workspace by link: its digest is
  verified, each cited row is reproduced against the database (as packed, or changed), and each query is rerun beside
  what it returned, with both observations kept.

## What the page reads

Every read goes through `clients/api/workspace.mjs` to its route on the API host, and admits nothing.

| What | Read | Route |
| --- | --- | --- |
| A grain's rows: Explorer, Analyze, Compare | `read-run-grain` | `/workspace/run-grains/{grain}?query=<query>` to `/sfx/v1/run-grains/{grain}` |
| The identity database's objects (the tree, the SQL agent's tools) | `read-estate-sql-inventory`, `read-estate-sql-object` | as the API catalogue reads them, on `identity` |
| A run, its events, output and graph; a retained run | the console's reads | as the console reads them |
| A run followed live | the run's event stream | `/workspace/runs/{id}/events/stream?after=<cursor>` |
| A request found by its correlation | `find-run-request` | `/workspace/run-requests?correlation=&idempotencyKey=` |
| A lease's observations, waits, capture intervals | `read-run-diagnostics` | `/workspace/run-diagnostics/{source}?from=&to=` (`lease`, `waits`, `capture`) |
| A claim with its findings | `read-run-claim` | `/workspace/run-claims/{id}` |
| An authoring session | `read-authoring-session` | `/workspace/authoring-sessions/{id}` |
| An investigation, at a version | `read-run-investigation` | `/workspace/run-investigations/{id}?version=` |
| An evidence package | `read-evidence-package` | `/workspace/evidence-packages/{digest}` |

**`read-run-grain`** takes the query as data (grain, scope, search, time, filters, sort, continuation and membership),
parsed by the command and never pasted into SQL. Its statement is the grain's SQL from `grains.json`, every predicate
bound as a parameter. It answers the page's rows, `matched` (the exact count, or `pending` while it is counted),
`loaded` (the groups and the distinct count), the continuation key (time, with identity as the tie-breaker) and
`statement` (the text and parameters it ran). *Open as SQL* opens `statement` in SQL Studio as it is. *Export* pages
through every continuation and writes the count the answer gives. `grains.json` is the command's data in the catalogue,
and the page's for words and columns.

The command is declared from the API catalogue page's New command form, its source in
[`docs/run-analysis/read-run-grain/`](../../run-analysis/read-run-grain/): `read-run-grain.sql`, and `form.mjs`, which
writes the form with `grains.json` and `look.json`'s zones inside the statement. Revising either file is a republish.
Check a revision first in a throwaway LocalDB database with the run tables as `read-estate-sql-object` reads them, never
against a local copy standing in for staging. Note that variable names in T-SQL ignore case, and `identity` is a reserved
word.

- **Values.** Each value is bound typed by its column's kind: an instant for a time, a number for a number or a span,
  true or false for a bool, and text for the rest (an id compared as text). The statement it answers declares each
  parameter with its type and value, and *Open as SQL* opens it as it is.
- **Suggestions and day counts.** The search box's suggestions are the query's `suggest` member (`grains.json`
  `suggestField`, the text, `look.json` `explorer.suggest.max`). The date picker's marks are the query grouped by `day`
  for the month shown.
- **What isn't kept yet.** What the identity database does not keep yet is answered 404 `RUN_GRAIN_NOT_HELD` with its
  need (`grains.json` `reads` and `needs`), and drawn as *Not available yet* with `surface.json` `platform.unheld`'s words.
- **Cost.** Staging's reader stops a statement at 30 s, and the answer is then 422 `RUN_GRAINS_UNAVAILABLE`. The page is
  read on its unique keys first: the population is ordered and filtered by what those read alone, then the page's columns
  are drawn for its keys only. Keep a grain's SQL so that a column it does not draw costs nothing. Read a run's trace
  chunks inside the expression that needs them, never in an `APPLY` that sums every run's chunks. Measure a revision on
  a LocalDB copy with tens of thousands of runs before publishing it.
- **Memory under load.** On a busy database a statement waits for its memory grant before it runs, so the work it does
  matters less than the memory it asks for. Read each statement's `RequestedMemory` and waits from its actual plan
  (`SET STATISTICS XML ON`). Keep these shapes:
  - a table variable filled from JSON is a heap, because a key would sort `nvarchar(max)` rows on the way in;
  - the page's keys are kept in order and numbered afterwards, among themselves, never with `ROW_NUMBER` over the whole
    population. That statement is compiled with its values (`OPTION (RECOMPILE, MAXDOP 1)`), so the page size is known;
  - a state is grouped as a short word (`nvarchar(64)`), not the 4,000 characters a JSON value may hold;
  - where the unique key is the run, the runs a page names are its rows, counted rather than hashed.
- **Collations.** Staging's run ids are `Latin1_General_100_BIN2`, but `evidence.run_call_chain_call.run_id` is the
  database's default, `SQL_Latin1_General_CP1_CI_AS`. A join between them states the collation on the side it does not
  seek. The LocalDB copy keeps both collations, or it hides the conflict.

The routes are `run-grains`, `run-requests`, `run-diagnostics`, `run-claims` and `run-investigations`, never `runs/...`:
the catalogue refuses a route that a run's address (`/runs/{runId}`) would also match.

A read that has not answered is drawn as its absence: its command, its code and why. A command not yet published is
*Not available yet*, never an error.

## What the page admits, on the person's word

| The person's act | Admits |
| --- | --- |
| F5, Ctrl+E, a selection, *Include actual plan* | `execute-estate-sql` |
| Alt+Break, the red square | `cancel-estate-sql` |
| Parse (Ctrl+F5) | `describe-sql-statement` |
| Ctrl+I, *Repair with the agent* | the SQL agent's rounds: `ask-model`, `describe-sql-statement` and probes through `execute-estate-sql` |
| *Record* a claim | `keep-run-claim` |
| A finding | `keep-run-claim-finding` |
| *Save* | `keep-run-investigation`, a new version |
| *Package evidence* | `keep-evidence-package`, kept whole under its digest |
| *Run pinned revision*, *Fork and run*, *Run current* | the capability, through `POST /runs`, with a `correlationId` the page mints and, for a fork, `pins.bindings` per operation |
| *Replay* | `replay-retained-run` |
| Cancel, Stop, Pause, Resume, Retry, *Run from checkpoint* | `control-run` |
| A repair or a pattern approved in the repair agent's dock | `author-capability`, once per capability it changes |

*Play recording* moves the evidence cursor and admits nothing. Neither do choosing a binding, a fork's strip and its
fixture run, a click that reveals a part's spec, opening the dock, its repairs and proofs, or resizing a panel.

- **Replay** evaluates each step against what the run retained, with the kernels' own evaluator. It contacts no
  provider, and creates no run of the capability it replays. Its answer is the replay record: each step, whether it had
  its material, and a missing dependency by name.
- **Controls:** `control-run` takes the run and the control (`cancel`, `stop`, `pause`, `resume`, `retry` or
  `checkpoint`) and answers its acknowledgment at once. The kernel carries it out at the run's next operation
  boundary. The effect is read from the run's own events: canceled, stopped, paused, resumed, already ended, or a new
  run (a retry, or a run from the checkpoint, each with its own identity and its lineage). The console's Pause and
  Replay move its playback clock only, and stay as they are.
- **Recovery:** a submission whose response was lost is found with `find-run-request` by the correlation the page
  minted, and attached to through the run's stream by cursor. Repeated records are dropped and counted. A deliberate
  new submission gets its own identity.

## Where the source is

```
live-circuit/circuit/
  run-analysis.html                 the page
  run-analysis.css                  the look
  run-analysis/
    registry.json
    contracts/                      surface, look, commands, grains, claims; grain-answer, run-claim, investigation,
                                    package and authoring-session, the answers its reads give; forks, whose entry is
                                    sej/contracts/sej-source.schema.json's examples item. look's `panels` refers to
                                    sej/contracts/panels.schema.json, and commands keeps `builds`
    data/                           surface.json  look.json  commands.json  grains.json  claims.json  forks.json
    js/
      app.js                        the state and the one step
      page.js                       the controller: mounts, reads, admits, keys, addresses
      dock.js                       the dock's adapter: the world, the state, the handler
      views/                        explorer, run, claim, session, newrun, analyze, compare, package, tree, inspector;
                                    run.js holds sejSection, sourceOfCircuit and findingsOf, newrun.js the fork's
                                    strip and fixture run
      runs.js  claims.js  when.js   the grain model, the claim rules and the picker's arithmetic
    scenes.test.mjs  contracts.test.mjs  guard.test.mjs  reveal.test.mjs  dock.test.mjs  code-in-colour.test.mjs
  sql/                              the one SQL workspace: sql.js, sql-draw.js, sql-text.js, sql-grid.js, sql-agent.js,
                                    contracts/sql-draft.schema.json
  sql-agent.test.mjs
  api-catalogue/data/consumers/run-analysis.json   its needs, in the API catalogue's Consumers view
clients/api/workspace.mjs           the reads
docs/run-analysis/design/           scenes.json.gz and scene.schema.json: test evidence, never served. Each scene's
                                    steps, the reads each makes and the design's answers, the feature specs those
                                    reads return, each scene's `sejWorld` and each beat's `sej` edits and `by`
```

The page is served by `web-assets.mjs` from its registry, prepared by `deploy/frontend/prepare.mjs`, checked by
`deploy/frontend/build.sh`, and served the same by the desktop. `run-analysis` is one of `reservedCircuitSlugs`.

## The needs, and where each lands

The page draws every need as the target interaction. Until its command is served, it is *Not available yet*.

| Need | What | Lands in | Made as |
| --- | --- | --- | --- |
| N-01 | Every request kept with its correlation, a refused one included | The identity database (`evidence.run_request`, `evidence.find_request`), written at admission | SQL; the read `find-run-request` |
| N-02 | Each attempt of a run | The kernel records it in `evidence.run_attempt` | A kernel change; read through the attempts grain |
| N-03 | What the lease service saw | The kernel records it in `evidence.lease_observation` | A kernel change; read through `read-run-diagnostics` |
| N-04 | When each diagnostic source was captured | The identity database (`diagnostics.capture_interval`) | SQL; `read-run-diagnostics` |
| N-05 | Waits and blocking as sampled | The identity database (`diagnostics.wait_capture`) | SQL; `read-run-diagnostics` |
| N-06, N-07 | A claim as said; a finding beside it | The identity database (`analysis.claim`, `analysis.claim_finding`) | SQL; `keep-run-claim`, `keep-run-claim-finding`, `read-run-claim` |
| N-08 | Database session commands | The catalogue | `execute-estate-sql` and `cancel-estate-sql`, revised |
| N-09 | An operation's model binding, per run | The kernel, and the run's record | A kernel change: `pins.bindings` on the run request |
| N-10 | Investigations and packages kept | The identity database | SQL; `keep-run-investigation`, `keep-evidence-package` and their reads |
| N-11 | An authoring session linked to its runs | The identity database | SQL; `read-authoring-session` |
| N-12 | A statement described without running it | The catalogue | `describe-sql-statement` |
| The build's | Every grain listed, by route | The catalogue | `read-run-grain` |
| The build's | A run replayed from what it retained | The catalogue | `replay-retained-run` |
| The build's | A run controlled while it runs | The catalogue, and the kernel at the operation boundary | `control-run`, with a kernel change |

Every need is made from the API catalogue's Consumers view, where Run analysis is a consumer
(`api-catalogue/data/consumers/run-analysis.json`). A command is published and activated from the API catalogue page, and
SQL is run in its SQL view, batch by batch. A kernel change is sfx-api's, asked in [the request](../../request-run-analysis-backends-2026-12-10.md).

## Tests

All are driven by the contracts, the data and the kept evidence. None types an expected word, value, selector or count.

1. `run-analysis/contracts.test.mjs`: every file is registered once; every served file is in `web-assets.mjs`, and no
   kept evidence is; every document holds its contract.
2. `run-analysis/scenes.test.mjs` replays the seven scenes through the page's own `step`, each act held to the screen
   the state before it draws. Each read a step makes is answered from the answer kept for that step in
   `docs/run-analysis/design/scenes.json.gz`. Where a scene admits, the replay takes the kept answer and the page admits
   the command. Each scene ends where the design says, and every word it draws is in `surface.json` or the engine's
   words. A step on a target `commands.json` `builds` names carries `sej` edits, applied with `applySejEdits` to the
   scene's `sejWorld`, and New run draws the engine's strip of them. Every scene that draws a circuit has a step whose
   click on a part reveals its SEJ inside `linkedRevealHtmlOf`. A beat with `by: "repair"` goes through the same step
   and draws the agent's cursor. Every fixture run a step draws names a kernel of `sej/data/kernels.json`, each call
   the kernel that resolved it, ends at the declared outcome it expects (`data-holds="true"`), and the step draws
   `nr:synthetic`. No scene ends with a `pii` or `phi` input read by a model step outside `sha256` or `redact`.
3. `sql-agent.test.mjs` runs the harness on the recorded rounds, with the kept answers for `describe-sql-statement` and
   the probes. Each round holds or fails exactly the checks the design finds.
4. `run-analysis/guard.test.mjs` fails when a page module holds a capability ID, table, column, run ID or a word of two
   or more words as a string literal, or when a glyph the data names is not in the console's sprite.
5. The API catalogue's tests pass with SQL's modules in `sql/`. `engineering.test.mjs` holds sessions, plans and
   Parse's request.
6. Explorer's tests pass, apart from the *Analyze* link. The shell's tests take the new place, and both apps are
   recorded again with `tools/live-circuit/parity-record.mjs`.
7. `run-analysis/reveal.test.mjs`, from the kept circuits and specs: every part of every circuit a scene reaches (`add`
   parts aside) draws `sejSection` with no hole, an expression in colour where its step holds one, and otherwise that
   it holds none and why.
8. The shared engine's `sej/sej.test.mjs` holds the page's nine declared panels: each is drawn by a view, and
   `run-analysis.css` sizes it only by its variable.
9. `run-analysis/dock.test.mjs`, over every step of every scene: each repair the dock draws is `repairOf`'s, its JSON in
   colour, and each proof is `proveRepair`'s; every repair approved as a pattern clears its finding, and none whose
   proof fails is applied; autopilot is offered only on a stable pattern; `look.json` `panels` declares `.ag-dock`,
   and every view draws the dock when it is open.

## What it costs

| What | Cost | Grows with |
| --- | --- | --- |
| Opening the place | One `read-run-grain` page of runs and one inventory read of the identity database | Nothing beyond one page |
| Paging, filtering, re-sorting | One `read-run-grain` read each, its exact count counted with it | The page size, never the history |
| Typing in the search box | One suggestions read per pause in typing, the one before abandoned | The capabilities in scope, never the history |
| The date picker | One day-count read per month shown. Typing a time or picking a day reads nothing | The days of one month |
| Export | One read per page until the continuation ends | The population the person chose |
| Analyze, Compare | `read-run-grain` over the cohort's runs and calls grains, every page until whole | The cohort the person brushed or pinned |
| A Run document | The console's reads (run, events, output, graph), each once, through its cache; the attempts grain once | The run's records |
| Live follow | One stream, resumed by cursor | The run's events |
| A query | One run of `execute-estate-sql` per execution | What the person runs |
| The SQL agent | Per round: one `ask-model` run, one `describe-sql-statement` per statement, one probe run per probe the model asks | The rounds until a draft holds |
| A claim, a finding, a save, a package | One run each. A package is kept once, by digest | What it holds |
| A capability's feature spec | One read per capability a document draws, with each provider spec it names, through Maintenance's cache | The capabilities drawn |
| A part's reveal, the side panel's findings | Computed in the page from the declaration and spec already read; no read, no run | The capability's size |
| A fork's strip and fixture run | Computed in the page on each binding change, on the dock's world and `forks.json`; a kernel's resolution is read from `kernels.json`, never run; no read, no run | The capability's size |
| The dock's world | Made once from the circuits and specs already read, then each approved repair's edits applied in the page; no read | The circuits the page has read |
| The dock on one capability, and the estate view | Findings, repairs, proofs and the plan computed when it opens; no read, no run | The capabilities in the world |
| An approved repair or pattern | One `author-capability` admission per capability it changes | The capabilities repaired |
| A panel resized | Nothing but the browser's own storage (`ra-panels`), or the investigation's layout for the three of the workspace | Nothing |
| The kept evidence | `scenes.json.gz`, as [the record](../../run-analysis/README.md) measured it | The design's scenes |

Opening and reading admit no run, start no reader job and poll nothing. A grain read answers a page and a count, never
the history.
