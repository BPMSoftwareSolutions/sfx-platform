# Run analysis: the record of its adoption

Dated record, from 2026-12-10. It is kept as each step lands. The current guide is
[the run analysis skill](../implementation-skills/run-analysis/README.md), and the
[product contract](../sla/product-contract.md) governs through its row *Run analysis*.

Run analysis is adopted from the sfx-website run analysis design: first as it stood on 2026-12-10, with its explorer's
enhancements (the search box's suggestions and the date and time picker) later that day, then its revision of
2026-12-11 (below). Each adoption commit's message names the design commit it was read at; no file does. The design was
read once, as the specification, and written into sfx-platform's own source. From then on those files are sfx-platform's, changed in
place. Nothing in sfx-platform reads, imports, links or pins sfx-website.

What the backend must add is [the request](../request-run-analysis-backends-2026-12-10.md).

## The steps

| Step | What | State |
| --- | --- | --- |
| 1 | The governing documents: the product contract's rows *One shell* and *Run analysis*, `AGENTS.md`, the skill, the SQL section of `docs/maintenance/README.md`, the request and this record | Done, 2026-12-10; revised 2026-12-11 |
| 2 | The place and the page's data: the place in the shell, the page mounted with its layout, contracts and data; SQL's modules moved to `live-circuit/circuit/sql/`; `scenes.json.gz` made from the design. Tests 1, 4 and 5 | Done, 2026-12-10 |
| 3 | The documents from the kept evidence: Explorer, Run, Check a claim, SQL Studio with the agent, Agent session, New run, Analyze, Compare and Evidence package, with the reveal, the findings, the fork's strip and fixture run, the dock and the panels. Tests 2, 3, 7 and 9 | In progress: Run, Compare, Analyze, New run and the dock; test 2 passes for `invisible`, `regression` and `recover` |
| 4 | The needs, each made in order and its scene checked live | In progress: `read-run-grain` served (generation 45) |
| 5 | The links: *Analyze* from Explorer, *Watch live in Explorer*, the coding agent's claim lines with `back` | |
| 6 | The owner's local proof, then one push on the owner's word | |

## The revision of 2026-12-11

The design gained, and the plan with it:

- a click on any part of any circuit a scene draws reveals its feature spec beside its SEJ (decisions 10 and 11);
- spec findings on every run circuit's side panel;
- a fork's binding as an SEJ edit, drawn as the shared strip, and the fork's fixture run on a synthetic fixture
  (`forks.json`), every call resolved through a kernel, before anything is admitted (decision 12);
- the repair agent's dock on every view, and the regression's and the recover scene's chapter `repair`
  (decision 13);
- twelve resizable panels (decision 14);
- two absences the fixture run draws, recorded as needs (decision 15), and classified data (decision 16).

The scenes now count 114 steps.

### Step 1, revised

- **The product contract's row** *Run analysis* says what the plan says, as written. The row *One shell* already holds
  `run-analysis`.
- **`AGENTS.md`** says the page's reveals, findings, strips, fixture runs, dock and splitters are the shared engine's,
  and that the page keeps only the dock's adapter.
- **The skill** gains the engine's table, the reveal and findings, the fork's strip and fixture run, the dock, the
  panels, classified data, the new tests and their costs. The documentation and skill indexes say so.
- **The request** gains the build's two new needs: a model binding's contracts, and a capability's result contract
  kept whole.
- **`docs/maintenance/README.md`** already says the SQL workspace is shared, with sessions, transactions, plans, Parse
  and the agent its own.

### Where the platform departs from the plan

- **The dock is the shell's panel `agent`.** The plan (decision 13) has the page draw the dock beside its body, in
  `.ra-stage`, with the shell's container left empty. The product contract's row *One shell* governs, and says the
  dock is the shell's panel `agent` beside the page, on every place, which every page draws into through its own
  adapter. Run analysis does the same, as Maintenance and the API catalogue do: `mountShell`'s `dock` hands the
  page the dock's body, and `js/dock.js` draws the engine's dock there. What the plan asks of it holds: one dock,
  toggled by the bar's **Agent** (Ctrl J), beside the body and never over it, open as the person moves between places,
  and resized by the shell's handle (`shell/data/panels.json` `agent`: `--dock-w`, 240 to 900 px, first 340).

## Step 2, as it stands on 2026-12-10

**Done, in the working tree:**

- **The place.** `run-analysis` is a place of `shell/data/navigation.json`, after Explorer, at `/circuit/run-analysis`, needing a
  session. The page (`run-analysis.html`, `run-analysis.css`, `run-analysis/`) is served by `web-assets.mjs` from its registry,
  prepared by `deploy/frontend/prepare.mjs`, checked by `deploy/frontend/build.sh`, served the same by the desktop (which takes the
  web's asset map), and reserved in `reservedCircuitSlugs` with `sql`. `.github/workflows/frontend.yml` lists `run-analysis/**`.
- **The page.** `js/page.js` mounts the shell and the workspace before any read. Then it makes every read the state names, two in
  flight, each answer held to its contract. A code the catalogue gives for a command it does not publish is drawn as *Not available
  yet* with what follows. Any other refusal keeps its code and a way to read it again. The address is the active document, and the
  page's keys are read before the shell's (Ctrl+K stays the shell's palette).
- **The reads.** `clients/api/workspace.mjs` `runAnalysisRoute` forwards the seven new routes of the request to `/sfx/v1/...`, and
  refuses a parameter a read does not take (`RUN_ANALYSIS_READ_INVALID`). A grain's query leaves as the JSON object it is.
- **The look.** The design's stylesheet, value for value, under `@scope (.ra-surface)`. The surface is also a workbench surface
  (`wb-surface`), so circuit maintenance's tokens, controls and tones are `workbench.css`'s own, not copied.
- **The first document.** The Explorer, its object tree from `read-estate-sql-inventory` (`identity`), and the evidence inspector
  for a grid row and an object.
- **Tests 1 and 4.** `run-analysis/contracts.test.mjs` and `run-analysis/guard.test.mjs` pass. The guard was checked by planting a
  command, a word, a column and an unknown glyph in a module: it caught each one.
- **Test 5.** The API catalogue's tests pass with SQL's modules in `sql/` (engineering 27, scenes 12, consumer 14).

**Observed against staging**, on this checkout's web image served by its own gateway at a local origin, signed in with the saved
`sfx login` session, at 12:15Z. Reads only; no run admitted:

- `read-estate-sql-inventory` (`identity`) answers `sfx-identity`, 139 objects in 7 schemas. The tree draws them, a search finds
  them, and a picked object is drawn in the inspector as the inventory read it.
- `read-run-grain`, `find-run-request` and `read-run-claim` answer 404 `OPERATION_NOT_DECLARED`. The Explorer draws *Not available
  yet* where its grid would stand, its head and filters mounted and usable.
- Both themes at 1600 × 1000 and narrow (one pane at a time); a scope and grain change, the key Ctrl+Shift+H, and a deep link
  reopened on the same document.

**Departures from the design, recorded:**

- The design's `app.js`, `time.js`, `ui.js` and `shell.js` are kept as separate modules (`app.js`, `time.js`, `ui.js`,
  `views/frame.js`), with `views/absence.js` for a read not answered. The layout the plan names is otherwise kept.
- The design names a grain's default time field, an id column's door and a capability's version in code. They are data:
  `grains.json` `timeField`, and a column's `opens` and `version`.
- A catalogue command is called on by its role (`commands.json` catalogue `as`), never by its id in code.
- The object tree's types and glyphs are keyed by the database's own type codes (`U`, `V`, `P`, `FN`, `IF`, `TF`, `TR`), as
  `read-estate-sql-inventory` answers them. The design's proposed objects, its fixed agent session leaf and its simulation note
  are not drawn, because nothing reads them.
- The engineering reads' answers are held to the API catalogue's own contract (`engineering.schema.json`), named from
  `commands.json`, not copied.

**Finished in step 2:**

- **The kept evidence.** `docs/run-analysis/design/scenes.json.gz` replays each of the design's scenes at `bfd5b173`. Every
  read the platform's page names is answered from the design's world, mapped to the platform's contracts: 7 scenes, 95 beats
  and 26 answers, 70,570 bytes gzipped (579,981 raw). At every Explorer beat the platform's step matches the design's: its
  query, search, From and To, and the date picker. The guard reads its inventory answers. No kept evidence is served
  (`contracts.test.mjs`).
- **The shell's parity** was recorded again in both apps with this place.
- **The consumer document** moves to step 4, with the commands it names.

**The explorer's enhancements, adopted at `bfd5b173`:**

- **The search box's suggestions.** The capabilities that start with what is typed, then those that contain it, each with
  its count, under *Search for* and *Filter by*. Keys move through them, and Enter or a click applies one.
- **The date and time picker.** A calendar on each of From and To, with each day's count, the time to the tick in parts,
  presets, the zone's offset or UTC, and the window's length. Typing a time reads nothing.

**Departures from the design in them:**

- `surface.json` `instantHint` is the format (`YYYY-MM-DD hh:mm:ss.fffffff`), not an example date: no example data ships.
- The column the suggestions list is data: `grains.json` `suggestField`.
- Suggestions and the calendar's day counts are `read-run-grain` answers: the query's `suggest` member, and the query
  grouped by day for the month shown. The page lists and counts nothing itself.
- A suggestions read goes `look.json` `explorer.suggest.wait` after the last key, outside the two-reads-at-a-time pace, one
  at a time: the next abandons it, and its answer is dropped.

## Step 3, as it stands on 2026-12-12

**In the working tree:**

- **The kept evidence, remade at `72ec4e04`.** `docs/run-analysis/design/scenes.json.gz` replays the design's revised
  scenes: 7 scenes, 119 beats and 54 answers, 108,577 bytes gzipped. A run is answered as the console's reads answer it
  (`/workspace/runs/{id}`, its events and its graphs), and a circuit as Maintenance's circuit read does, with the design's
  feature spec in the contract's `feature` member. A claim is answered as `read-run-claim` does (`run-claim.v1`). Each
  refusal the design keeps is kept, and each beat keeps who acted (`by`) and what it did to the SEJ (`sej`).
- **The Run document.** `js/inspect.js` is the platform's run model. It reads the run, its events and graphs as the console
  does, and its executions come from the console's timeline (`experience-timeline.js`). Each operation's state is its
  testimony; an execution that returned with no testimony for it reads *Skipped*, or *Unknown* where cursors are missing.
  `js/views/run.js` draws its head, the six milestones each with the read and key it came from, the timeline and
  transport, and the six views. The circuit is Maintenance's: its layout, drawing, lights and camera. The side panel holds
  the shared engine's spec findings. The panel beneath a clicked part holds what the declaration obliges, the part's spec
  beside its SEJ (`linkedRevealHtmlOf`), what was observed, its testimony and the page of events it came from.
- **Test 2.** `run-analysis/scenes.test.mjs` replays each kept scene through the page's own steps and folds each read
  from its kept answer: a read with none is a finding. The `invisible` scene passes whole. Its Run document opens on its
  run, and a click on `operation:read` and on `slot:sql-database-reader-read` reveals the SEJ beside the spec. The other
  six stay red until their documents are built.

**Added since, on the same day** (the owner's commits `0e41ffc` and `48e6ec8` hold the first of it):

- **The repair agent's dock** (`js/dock.js`). It is the adapter only. Its world is every circuit the page has read that
  carries a feature spec, with every approved repair applied. It opens on the capability the open document shows. Each
  approval names one `author-capability` run per capability it changes, composed as Maintenance composes it. Under the
  dock's list, the shared strip shows what the last approval did.
- **Compare and Analyze** (`js/views/compare.js`, `js/views/analyze.js`). Compare pins each run's model, made from the
  reads a Run document makes. Runs like one come from the `runs` grain. Analyze reads its whole population through
  `read-run-grain`, page after page until the continuation ends. A brushed window's operations are the `events` grain's
  testimonies in that window, read whole.
- **New run** (`js/views/newrun.js`):
  - **Choosing what to run.** The capability comes from the circuit catalogue (`/workspace/circuits`). The declaration and
    its input contract come from the circuit read. The models a binding can name are the `models` grain's rows.
  - **The fork.** A fork's binding is an SEJ edit, drawn by the shared strip (`data-t="nr-strip"`). The fork runs on its
    fixture (`forks.json`) in the dock's repaired world, through a kernel, before anything is admitted.
  - **Submitting.** Submit sends the request exactly as the preview shows it, to `POST /workspace/runs`. It carries the
    page's correlation ID, the idempotency key as a header and, where the form sets them, `pins.model` and
    `pins.bindings`. Admission's answer is kept as it comes: admitted with its run, refused with its code, or no response.
  - **Recovery.** A submission with no response is found again through `find-run-request` by its correlation.
  - **Replay and controls.** These are runs of `replay-retained-run` and `control-run`, each answer kept with its request.
- **Following a run.** While a Run document's run is going, the page reads its event stream after the last cursor it
  holds. It draws the records as they arrive, and drops and counts any it already holds. *Drop the connection* lets the
  stream go, and *Reconnect* reads it again from the last cursor. *Freeze here* draws the run as it stood while records
  keep arriving. The stream's pacing is `look.json` `follow`.
- **The kept evidence**, remade: 7 scenes, 119 beats and 100 answers, 217,294 bytes gzipped. It answers the circuit
  catalogue, the `models` grain and New run as the design's admission answered. Each submission is kept by its key. A run's
  stream is kept with the act it arrived at, and the replay folds it no sooner. Find-run-request is answered with the
  design's request row.
- **Test 2.** `invisible`, `regression` and `recover` pass whole.
  - The regression's New run binds `operation.3` to `deepseek-flash`. The strip draws the edit, its fixture run holds through
    the Node kernel, and its submission is compared with the other two.
  - The recover scene's submission loses its response and is found by its correlation. Its run is followed through a
    dropped connection, and its nested execution opens once its records arrive.
  - `blocker`, `agent`, `ssms` and `portable` wait on Check a claim, SQL Studio with the agent, the Agent session and
    the Evidence package. `node --test run-analysis/`: 47 pass, 8 fail, all of them those four scenes.

**Added later on 2026-12-12** (the owner's commit `4eda71f` holds the first of it):

- **The kept evidence, remade at `5172b181`:** 7 scenes, 119 beats and 142 answers, 264,247 bytes gzipped. It also answers
  `read-run-diagnostics` (lease, waits and capture over an interval, from the design's `evidence.lease_observation` and
  `diagnostics.*` rows at its clock), the claims grain, and `read-evidence-package`. A package is answered as
  `keep-evidence-package` kept it: the text the page sent, numbered as the design numbered its packages.
- **The investigation** (`js/investigation.js`). *Save* keeps a version through `keep-run-investigation`. *Package
  evidence* first reads each cited run's rows where no document has read them. It then packs what the page read and keeps
  it whole under its digest through `keep-evidence-package`. The tree says whether each is kept, being kept, or not. A
  package opens in a fresh workspace on the version saved.
- **The Evidence package** (`js/views/package.js`). It is read back by its digest (`contracts/evidence-package.schema.json`).
  Its digest is checked over the bytes the read answered. Its rows are checked by asking again the reads they came from. A
  packed query runs again through `execute-estate-sql`.
- **The scene contract** (`contracts/scene.schema.json`). It is the design's scene grammar as the kept evidence holds each
  scene. The scenes test holds every kept scene to it.
- **The Agent session** (`js/views/session.js`). It reads `read-authoring-session`
  (`contracts/authoring-session.schema.json`, N-11). It draws the stations, the rounds and the round opened, the blueprint
  held, and the approval. Where the session keeps no approval, it says the approval is not recorded. Kept apart from
  authoring, it draws the runs execution began. The kept evidence answers the read from the design's captured session
  and its runs.
- **Test 2.** `blocker` and `agent` pass whole. `portable` holds 7 of 9 beats and stops at *rerun* (`pkg:rerun:1`). Its
  package holds no query, because SQL Studio does not run in this page yet. `ssms` waits on SQL Studio, the object
  document and the SQL agent.

**SQL Studio, added later on 2026-12-12:**

- **The SQL tab** (`js/views/sql.js`) runs on the shared SQL workspace's `sql/sql-studio.js`. F5 runs `execute-estate-sql`
  on the tab's named session, sending each batch with the line it starts on. That request is N-08's revision
  (`contracts/sql-studio.schema.json`). The tab draws:
  - the session and its transaction;
  - results, and messages under SQL Server's own header;
  - the plan, the workspace's sessions and the history.

  A refused run is drawn with its code. The diagram editor draws the FROM clause and its joins. Changing a join's kind, or
  adding a suggested join, changes only those words of the statement.
- **The object document** (`js/views/object.js`) reads `read-estate-sql-object`. *Script* opens the object's script in a
  new SQL tab. A table's keys and indexes are a proposed revision of that read (`contracts/estate-sql-object.schema.json`),
  not yet requested. Until the read answers them, the page says they are not read.
- **The SQL agent** (`js/views/sqlagent.js`, `sql/sql-agent.js`). Each round is one `ask-model` run. The harness
  describes each statement the round drafts through `describe-sql-statement` (N-12). It runs the round's probes through
  `execute-estate-sql`. It holds the reply to its checks:
  - the draft contract;
  - read only;
  - every name binds;
  - joins on keys;
  - lineage;
  - shape;
  - for a repair, the least change.

  A round that holds ends the loop.
- **The scene test** answers every run the page starts from the kept evidence: an F5, a probe, a describe, a round, a
  rerun and a package. A run the design never ran is a finding. The scene contract keeps these answers as a fourth form.
- **The kept evidence, remade at `5172b181`:** 7 scenes, 119 beats and 182 answers, 321,309 bytes gzipped. It answers each
  run as the design's world ran it.
- **Test 2.** Every scene passes whole: 52 of 52. The gate reads `run-analysis: 119/119 beats held`.
- **The panels.** The page calls the shared splitter after every draw, naming each panel in its own words. The SQL agent's
  panel resizes once the stylesheet reads `--sq-agent`.
- **Not drawn yet:**
  - Cancel. The page learns a run's id only when the run answers, and `cancel-estate-sql` needs that id.
  - A session's locks. No read serves them.

**Departures in the investigation:**

- **A package holds what the page read.** The design packs every row its world holds for each cited run. The platform packs
  each cited run's `runs`, `requests` and `attempts` rows with the read each came from, and each finding's cited rows as its
  lines read them. A row a line of inquiry read is drawn as *Not read again*, because no read serves it by its key.
- **A fresh workspace opens on the version this page saved.** Reading a version by its link (`read-run-investigation`) is
  not drawn yet.

**Departures from the design, recorded:**

- **A chunk's stored digest is drawn as not read.** The design reads `evidence.run_trace_chunk` and compares each chunk's
  kept digest with the one recomputed. No published read serves a chunk or its digest. The `events` grain decodes the
  chunks and keeps neither. So the page shows events by the pages they were read in, 40 to a page, recomputes each page's
  digest, and draws the stored digest as *—*, with words saying no read serves it.
- **A capability's spec is the circuit read's `feature`.** No published read on staging serves a feature spec beside its
  circuit. The page takes the spec from the circuit contract's `feature` member, as Maintenance does. Where a circuit
  carries none, the side panel says so in Maintenance's words and draws no findings.
- **The head and the state are the `runs` grain's row.** The run's capability version, on whose behalf, origin, attempt
  and state are its `runs` row from `read-run-grain`. The run read supplies only what that row lacks.
- **The reveal paints Gherkin.** The page's look loads the `gherkin` language profile beside `json`.
- **New run starts from the declaration.** A real run's input is not served: the run read's `probeInput` is null. The
  model each operation ran with is not recorded either (N-09). So the form starts with an empty input, and offers a
  binding for every operation of the declaration with none inherited. The diff against the source says *Not recorded
  then* for both, and only the form's choices travel as `pins.bindings`. The design's experiment and saved recipes are
  not adopted yet.
- **Recovery reads the request row.** `find-run-request` (N-01) is read as the row `evidence.find_request` returns, with
  its columns as `evidence.run_request` names them (`response`, `run_id`, `request_id`). That is the answer contract the
  need names.
- **Analyze draws what a runs row cannot carry as missing.** A row keeps neither when the run was dispatched nor its
  attempts, so the queue's share and the retries are counted missing for every run.
- **Compare does not compare bindings.** A run's model bindings are compared once N-09 records them.
- **Two new needs on `read-run-grain`, made in step 4.** The `events` grain gains `elapsed`, each testimony's
  `durationMilliseconds` in ticks, for Analyze's operations. The new `models` grain lists `[identity].inference_model`
  for New run's bindings. It opens nothing (`sql.key` `model`) and is not offered in Explorer's list. Both are a
  republish of the command from the API catalogue page.

## Step 4, as it stands on 2026-12-10

### `read-run-grain`

Declared from the API catalogue page as a new command with three ports, like `follow-agent-conversations`:

- `prepare` builds the identity read;
- `read` runs the declared `sql-database-reader` through the generic capability invocation;
- `answer` gives the grain's answer as `api-response.v1`.

Its route is `GET /sfx/v1/run-grains/{grain}?query=<query>`, given the caller, the path's grain and the query.

**Served on staging:**

- It was published as generation 43@93a7a5d4 (activated in run 8bafbb20).
- It was revised as 45@0a85582a (run a7f03bd5) to read the page on its keys first.
- It was revised as 50@737fb977 (run 653d6e8e) to ask for little memory. Generation 48 had carried most of that revision
  already: another session published it from this checkout while it was being written.
- Explorer lists the identity database's runs in the web app (release 60023fb) and in the desktop from the same commit:
  78,050 runs, the first 50 rows after 16–18 s. On 50, its calls view lists 64,636 calls in both apps (web release
  b3e4af1).
- **Where a read's time goes.** The answer's `at` is the database's clock when the statement starts. Read against the
  caller's clock, it splits a read into the wait before the statement (the API host's queue) and the statement itself.
  The database's clock ran about 1.6 s ahead. The 30 s limit is the statement's alone: a 29.4 s read answered.
- Reads of the first 50 rows each, while other sessions were publishing and replaying runs:

  | Read | Matched | On 45 | On 48 | On 50 | In its statement on 50 |
  |---|---|---|---|---|---|
  | Calls | 64,636 | 8.6–23.1 s | 6.5–29.4 s | 3.1–3.6 s | about 0.3 s |
  | Every run, with the chart's days | 78,157 | 6.3–8.3 s | 4.4–12.7 s | 8.5 s | about 5 s, the first read |
  | Sessions | 915 | 9.0–21.6 s | 5.8–13.9 s | 3.0–4.6 s | about 0.1 s |

  On 48, calls spent 0.3–10 s in their statement and the rest in the queue. The first calls read on 50 took 21.7 s,
  about 17 s of it in the statement: the new statement compiled, and the calls were read cold. Every read after it took
  under 4 s.

- **Its source** is [`read-run-grain/read-run-grain.sql`](read-run-grain/read-run-grain.sql) and
  [`read-run-grain/form.mjs`](read-run-grain/form.mjs), which writes the New command form.
- **Its data** is Run analysis's own: `grains.json`'s columns and SQL, its time field and its digests' runs, and `look.json`'s
  zones (each zone's `sql` name on the database's clock). They are written into the statement whole, so revising them is a
  republish of the command.
- **The query is data.** The statement parses it and pastes nothing of it into SQL: every value is bound as a parameter,
  typed by its column's kind. The statement it answers declares each parameter with its type and value, so *Open as SQL*
  opens it as it is.
- **It answers** the page; the exact count (counted with the page, never `pending`); where the page starts; the runs the
  population names; the continuation after the last row's sort keys and unique key, with nulls last at every key; and, as
  the query asks, the groups (count, failures and median elapsed), the chart's days by state, the day counts, and the
  suggestions.
- **The page is read on its keys first.** The statement orders and filters the population by what those read alone,
  keeps the page's unique keys, then draws the page's columns for those keys only. The chart's days read only the rows in
  its days. Its *outside* count is the count less them.
- **It asks for little memory.** A busy database makes a statement wait for its memory before it runs, so the statement
  keeps only the page's keys in order and numbers them afterwards. That statement is compiled with the page size. It
  parses the grain's columns into a heap, and it counts states as short words.
- **What the identity database does not keep yet** is answered 404 `RUN_GRAIN_NOT_HELD` with its need, and the page draws it
  as *Not available yet* with `surface.json` `platform.unheld`'s words for that need:
  - requests, the runs grain's origin, and its requested time field: N-01;
  - attempts: N-02;
  - claims: N-06 and N-07;
  - events: `trace-events`. A trace is kept Brotli-compressed, and `evidence.brotli_decompress` is a procedure, so no
    statement can list every event of every run. A run's own events are its Run document's reads.

  A query it cannot read is answered 400 `RUN_GRAIN_QUERY_INVALID`. A statement the database refuses is answered 422
  `RUN_GRAIN_QUERY_FAILED`, with the database's number and message.

**`grains.json` departs from the design** where staging's identity database differs. Its objects were read with
`read-estate-sql-object` on 2026-12-10:

- the runs grain does not join `evidence.run_request`, which N-01 makes;
- a run's trace chunks are read only where its row needs them. A run with no completion sums its chunks for its state,
  *evidence* asks only whether one chunk is kept, and *observed* reads its last chunk. Summing every run's chunks first
  read the whole trace table, and staging's reader stopped it at 30 s;
- the calls grain compares a run id in `evidence.run`'s collation (`Latin1_General_100_BIN2`), because
  `evidence.run_call_chain_call.run_id` is in the database's default (`SQL_Latin1_General_CP1_CI_AS`). A digest's runs are
  named in the default, so each grain can compare them;
- the `identity` schema is bracketed, because `IDENTITY` is a reserved word;
- `claims` gains its `claim` column, the key its rows open;
- each grain names its unique key (`unique`) and what a need makes (`reads`, `needs`).

**Checked before publishing**, in a throwaway LocalDB database with staging's run tables and their collations (scratch
only, dropped after): 32 queries, each answer held to `grain-answer.schema.json`, each statement run as *Open as SQL*
opens it. The queries covered:

- paging across a tie;
- ids, digests and words with wildcards;
- a subsecond window on New York's clock;
- running during;
- recurring hours and weekdays;
- nested filters;
- nulls last across pages;
- groups;
- a month's day counts;
- suggestions;
- frozen membership;
- calls, a run's calls by its digest, and sessions;
- refused values;
- the not-held grains.

Injected text stayed a value. The packed statement, as declared, gave the same answers.

**At scale**, measured on 40,000 runs with four 2 KB chunks each:

| The query | First statement | Keys first |
|---|---|---|
| The opening: every run, 50 rows, the chart's 14 days | 92.8 s; 107,600 chunk pages read | 1.5 s; 1,958 |
| Mine, 50 rows | 4.9 s | 0.6 s |
| A word | 3.3 s | 1.6 s |
| Grouped by capability | 6.8 s | 2.6 s |
| State is failed | 3.3 s | 2.7 s |
| Sorted by evidence | 4.5 s | 5.4 s |

The last two still read the chunks of every run, because each run's state or evidence is read before it is kept.

**Memory**, measured the same way with 62,000 calls over 8,860 runs added. Each figure is a statement's requested
memory grant, from its actual plan:

| Statement | On 45 | On 50 |
|---|---|---|
| The grain's columns, parsed on every read | 14,816 KB | under 2 MB |
| Calls: the page's keys | 24,576 KB | under 2 MB |
| Runs: the page's keys | 16,120 KB | 8,456 KB |
| The chart's days | 7,736 KB | under 2 MB |

Two remain. The runs page's keys are kept by a sort that the database sizes by every run it reads. A filter on state
counts by hash-joining each run's completion (29,528 KB). On LocalDB that grant once waited 215 s before it ran.

## JSON in colour, 2026-12-10

The owner, 2026-12-10: "All components that accept JSON needs to ensure the JSON is displayed with the right CSS
colors." Run analysis takes it as Maintenance and the API catalogue do. The shared parts are in
[Maintenance's record](../maintenance/README.md#json-in-colour-in-maintenance-and-run-analysis-2026-12-10).

### What was built

- **The profiles.** `look.json` `languages` names where they are kept and the one the page uses (JSON). Its contract
  holds it, and `R.languages` carries the profile, read through `agent/js/profiles.js`.
- **A finding's cited rows** in *Check a claim* are drawn in colour in their frame (`ui.js` `jsonHtml`, which is the
  coding agent's `paintOf`), each row exactly as it was kept.
- **The inspector.** A row's value that is a JSON document, held as one or as its text, is drawn in colour on its line
  (`inlineOf`). It is copied as it was held. Any other text stays as it is.
- **A field that takes JSON** (`ui.js` `field` with `lang`) is drawn in colour as it's typed (`editOf`). No served
  document has one yet.
- **The stylesheet.** The old JSON highlighter's rules (`.j-k`, `.j-s`, `.j-n`, `.j-b`) are gone with it. The
  code-in-colour rules are `workbench.css`'s. `run-analysis.css` adds only that the word above a field never
  restyles a field that takes JSON.

### Where the platform departs from the design

| The design | The platform | Why |
| --- | --- | --- |
| JSON in colour in a run, a comparison, an evidence package and a new run's body | A finding's cited rows and the inspector's values | The platform serves *Explorer* and *Check a claim* so far. These are the JSON they show |

### Tests

`run-analysis/code-in-colour.test.mjs`, on the coding agent design's retained claims and a grain answer held to its
contract:

- the profile is read where `look.json` says;
- every row a finding cites is drawn in colour and says the row exactly;
- the inspector draws a JSON document in colour and copies it, and leaves words as words;
- a field that takes JSON is drawn by `editOf`, and `jsonHtml` by `paintOf`.

Run against the code before this change, each fails.

### Verification

Both apps were checked: the desktop run from this checkout, and sidefx-web-staging at release `b5b19b3`. Nothing was
sent but GETs.

- **A kept claim:** `a93ece49`, *The catalogue publisher published generation 46…*. Both rows its findings cite were
  painted in their frames, in JetBrains Mono at 12px, with each role in its colour in the dark theme and the light.
- **The inspector:** the first row of each grain staging answers held no JSON document, so the tests cover it. Staging
  answers 404 for the events, requests and attempts grains, which are not served yet.

The shared parts, and how the module came to be unserved for a few minutes, are in
[Maintenance's record](../maintenance/README.md#json-in-colour-in-maintenance-and-run-analysis-2026-12-10).

## Scene coverage and the runtime kernel, 2026-12-12

At sfx-website `5172b181`, Run analysis's decision 17 stands the runtime kernel over every provider in every circuit the page
draws. The run's circuit, its lights, the lens and New run's fork now carry it, under the rule `sej/js/kernels.js` keeps (`943eeb2`).
Each scene's test holds that every run circuit it draws stands each provider under the kernel that runs it.

The replay writes its beats to the plan's coverage ledger under `SFX_COVERAGE=run-analysis`. A test holds the kept scenes to the
[plan's map](../coverage/run-analysis.json): the same scenes, the same beats in order, each naming the hooks the map names. The gate
at `2ba0162` reads `run-analysis: 61/119 beats held, 0/32 screens captured`. Invisible, recover and regression hold every beat.
Blocker, agent, ssms and portable stop at their first act the page can't do yet. The rest is in
[Maintenance's record](../maintenance/README.md#scene-and-screen-coverage-and-the-runtime-kernel-on-every-page-2026-12-12).
