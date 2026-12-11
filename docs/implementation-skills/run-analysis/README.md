# Run analysis

This is an implementation guide. The [product contract](../../sla/product-contract.md) governs, through its rows
*Run analysis* and *One shell*.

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
                                    package and authoring-session, the answers its reads give
    data/                           surface.json  look.json  commands.json  grains.json  claims.json
    js/
      app.js                        the state and the one step
      page.js                       the controller: mounts, reads, admits, keys, addresses
      views/                        explorer, run, claim, session, newrun, analyze, compare, package, tree, inspector
      runs.js  claims.js            the grain model and the claim rules, over the reads' answers
    scenes.test.mjs  contracts.test.mjs  guard.test.mjs
  sql/                              the one SQL workspace: sql.js, sql-draw.js, sql-text.js, sql-grid.js, sql-agent.js,
                                    contracts/sql-draft.schema.json
  sql-agent.test.mjs
  api-catalogue/data/consumers/run-analysis.json   its needs, in the API catalogue's Consumers view
clients/api/workspace.mjs           the reads
docs/run-analysis/design/           scenes.json.gz and scene.schema.json: test evidence, never served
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
   the command. Each scene ends where the design says, and every word it draws is in `surface.json`.
3. `sql-agent.test.mjs` runs the harness on the recorded rounds, with the kept answers for `describe-sql-statement` and
   the probes. Each round holds or fails exactly the checks the design finds.
4. `run-analysis/guard.test.mjs` fails when a page module holds a capability ID, table, column, run ID or a word of two
   or more words as a string literal, or when a glyph the data names is not in the console's sprite.
5. The API catalogue's tests pass with SQL's modules in `sql/`. `engineering.test.mjs` holds sessions, plans and
   Parse's request.
6. Explorer's tests pass, apart from the *Analyze* link. The shell's tests take the new place, and both apps are
   recorded again with `tools/live-circuit/parity-record.mjs`.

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
| The kept evidence | `scenes.json.gz`: 7 scenes, 95 beats and 26 answers, 70,570 bytes gzipped (579,981 raw) at design `bfd5b173`, as [the record](../../run-analysis/README.md) measured it | The design's scenes |

Opening and reading admit no run, start no reader job and poll nothing. A grain read answers a page and a count, never
the history.
