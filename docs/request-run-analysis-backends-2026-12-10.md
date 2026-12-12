# Request: what Run analysis needs behind it

Dated record, 2026-12-10, revised 2026-12-11. Run analysis (`/circuit/run-analysis`) is built from the run analysis design
([the record](run-analysis/README.md), [the skill](implementation-skills/run-analysis/README.md)). It runs in the
browser and the desktop app.

This request names everything the page draws that nothing serves yet, and where each need lands among the five
components. It is made two ways:

- **From the platform's API catalogue page.** Every catalogue command and every identity database store is made there:
  in its Consumers view, where Run analysis is a consumer (`api-catalogue/data/consumers/run-analysis.json`), published
  and activated from the page, with SQL run in its SQL view batch by batch. Nothing here asks sfx-api for host work.
- **Of sfx-api, for the kernel.** The kernel's records (N-02, N-03, N-09) and its part in `control-run` are kernel
  changes, asked of sfx-api here.

Until each need is served, the page draws it as *Not available yet*, with what it calls for, and admits nothing in its
place. Nothing exists today that shapes this request: the design's screens decide what is needed.

## Where each need lands

| Need | What | Lands in | Made as |
| --- | --- | --- | --- |
| N-01 | Every request kept with its correlation, a refused one included | The identity database (`evidence.run_request`, `evidence.find_request`), written by the API host at admission | SQL in the identity database; the read `find-run-request` |
| N-02 | Each attempt of a run | The kernel records it in `evidence.run_attempt` | A kernel change; read through the attempts grain |
| N-03 | What the lease service saw | The kernel records it in `evidence.lease_observation` | A kernel change; read through `read-run-diagnostics` |
| N-04 | When each diagnostic source was captured | The identity database (`diagnostics.capture_interval`) | SQL; read through `read-run-diagnostics` |
| N-05 | Waits and blocking as sampled | The identity database (`diagnostics.wait_capture`), sampled by the engine | SQL; read through `read-run-diagnostics` |
| N-06, N-07 | A claim as said; a finding beside it | The identity database (`analysis.claim`, `analysis.claim_finding`) | SQL; `keep-run-claim`, `keep-run-claim-finding`, `read-run-claim` |
| N-08 | Database session commands | The catalogue | `execute-estate-sql` and `cancel-estate-sql`, revised |
| N-09 | An operation's model binding, per run | The kernel, and the run's record | A kernel change: `pins.bindings` on the run request |
| N-10 | Investigations and packages kept | The identity database | SQL; `keep-run-investigation`, `keep-evidence-package` and their reads |
| N-11 | An authoring session linked to its runs | The identity database | SQL; `read-authoring-session` |
| N-12 | A statement described without running it | The catalogue | `describe-sql-statement` |
| The build's | Every grain listed, by route | The catalogue | `read-run-grain` |
| The build's (`trace-events`) | Every event of every run listed | The identity database | A trace's events read in SQL. A trace is kept Brotli-compressed, and `evidence.brotli_decompress` is a procedure, so `read-run-grain` answers the events grain as not held until a statement can read them |
| The build's | A run replayed from what it retained | The catalogue | `replay-retained-run` |
| The build's | A run controlled while it runs | The catalogue, and the kernel at the operation boundary | `control-run`, with a kernel change |
| The build's | A model binding's contracts | The catalogue | Each model a binding names, with what it takes and answers |
| The build's | A capability's result contract kept whole | The estate's declaration | The schema stored by name and digest, returned by the declaration read |

The design's register says *Estate* for N-01, N-04 to N-07, N-10 and N-11. Its own proposed objects are objects of the
identity database, and the product contract gives runs, evidence, identity and durable conversations to the identity
database. So they are made there.

## Each need: its request, its answer and its evidence

These are the design's register, as the screens ask.

### N-01: every request kept, found by correlation (identity database)

Every request the API receives is kept with its correlation ID, idempotency key, digest, response and run. A refused
request keeps its row with no run. A client that lost its response finds the request by correlation and attaches to its
run.

- **Objects:** `evidence.run_request`, `evidence.find_request`.
- **Screen:** New run, a submission whose response was lost.
- **Request:** `EXEC evidence.find_request @correlation_id = 'corr-…', @idempotency_key = NULL`, read by route as
  `find-run-request` (`/sfx/v1/run-requests?correlation=&idempotencyKey=`).
- **Answer:** the request row: the requested and responded instants, the response `ADMITTED` or `REFUSED`, and the run ID
  or the refusal code.
- **Evidence:** the request row's digest, cited by the run's request document and every view that shows when a run was
  requested.
- **Accepted:** the scene *Recover an uncertain submission*.

### N-02: each attempt a run made (kernel)

Each attempt of a run's execution is kept by worker, with its own start, end, state and failure. A retried run keeps
both attempts, and an attempt still running reads as active.

- **Objects:** `evidence.run_attempt`.
- **Screen:** Run, its attempts; an evidence package's cited rows.
- **Request:** `SELECT * FROM evidence.run_attempt WHERE run_id = @run ORDER BY attempt`, through the attempts grain.
- **Answer:** one row per attempt: worker, started, ended, state, failure code.
- **Evidence:** the attempt rows, keyed by run and attempt, cited as packed.
- **Accepted:** the scene *Prove portability*.
- **Asked of sfx-api:** the kernel writes each attempt's row as the attempt starts and ends.

### N-03: what the lease service saw (kernel)

Each acquisition, renewal, denial, expiry and release the application's lease service observed, on the lease's own
clock, with the holder and the run that asked.

- **Objects:** `evidence.lease_observation`.
- **Screen:** Check a claim, the lease line; the blocking chain.
- **Request:** `SELECT * FROM evidence.lease_observation WHERE lease_key = @lease AND observed_at BETWEEN @from AND @to`,
  through `read-run-diagnostics` (`lease`).
- **Answer:** the lease's observations in order, each with its run, holder and kind.
- **Evidence:** the lease rows a finding cites, with their source keys.
- **Accepted:** the scene *Challenge the blocker*.
- **Asked of sfx-api:** the kernel writes each lease observation as the lease service makes it.

### N-04: when each source was being captured (identity database)

When each diagnostic source was captured, and whether completely. An empty answer proves absence only where capture was
running, and a gap is drawn as a gap.

- **Objects:** `diagnostics.capture_interval`.
- **Screen:** Check a claim, the database line's coverage.
- **Request:** `SELECT * FROM diagnostics.capture_interval WHERE source = @source AND to_at >= @from AND from_at <= @to`,
  through `read-run-diagnostics` (`capture`).
- **Answer:** the intervals that cover the window, and what lies between them.
- **Evidence:** the intervals and the gaps a finding keeps.
- **Accepted:** the scene *Challenge the blocker*.

### N-05: waits and blocking as sampled (identity database)

The engine's waits and blocking as they were sampled: session, statement, transaction age, wait type and resource, the
blocker, and the run the session served.

- **Objects:** `diagnostics.wait_capture`.
- **Screen:** the blocking view; Check a claim, the database line.
- **Request:** `SELECT * FROM diagnostics.wait_capture WHERE sampled_at BETWEEN @from AND @to`, through
  `read-run-diagnostics` (`waits`).
- **Answer:** each sample, with its waiter, resource and holder.
- **Evidence:** the samples a finding cites.
- **Accepted:** the scene *Challenge the blocker*.

### N-06: a claim kept as said (identity database)

A statement someone or some model made about runs, kept as it was said: who said it, in which session and round, when,
and the runs it names.

- **Objects:** `analysis.claim`.
- **Screen:** Check a claim.
- **Request:** kept by `keep-run-claim`; read by `read-run-claim` (`/sfx/v1/run-claims/{id}`).
- **Answer:** the claim, with its speaker, harness, session and round.
- **Evidence:** the claim row, which every finding on it names.
- **Accepted:** the scene *Challenge the blocker*.

### N-07: a finding beside the claim (identity database)

A finding on one proposition of a claim, by an engineer or a rule, kept beside the claim and every finding before it,
with the rows it cites and the stretches capture missed.

- **Objects:** `analysis.claim_finding`.
- **Screen:** Check a claim, a proposition's findings.
- **Request:** kept by `keep-run-claim-finding` (`claim_id`, `proposition`, `finding`, `cites_json`, `gaps_json`, …).
- **Answer:** the finding's ID and when it was recorded.
- **Evidence:** the cited rows and their keys, carried into the evidence package.
- **Accepted:** the scene *Challenge the blocker*.

### N-08: database session commands (catalogue)

`execute-estate-sql` executes SQL text on a named session of the identity database, taking batches and parameters as
data. It answers every result set, message, plan, rows affected and transaction state, with a receipt for each
cancellation. Sessions are independent, and a temporary table lives as long as its session.

- **Screen:** SQL Studio, and the API catalogue's SQL view: Execute, Execute selection, Include actual plan, Begin a
  transaction, a second session.
- **Request:** `{ database, session, batches: [ { text, parameters } ], plan: none | estimated | actual }`.
- **Answer:** `{ session, results: [ { columns, rows } ], messages, plans, rowsAffected, tranCount, isolation, receipt }`.
  `cancel-estate-sql` answers its cancellation receipt.
- **Evidence:** a query receipt: the text, the session, the target, the instant and the rows' digest.
- **Accepted:** the scene *Work like SSMS*.

### N-09: an operation's model binding, per run (kernel)

A run request may override the model one operation is bound to, by operation name. The run's record keeps the binding
each operation ran with, so a fork can change exactly one binding and a comparison can name it.

- **Screen:** New run, Fork and run, Settings, Bindings.
- **Request:** `POST /runs { capabilityId, version, input, pins: { bindings: { "operation.3": "deepseek-flash" } }, correlationId }`.
- **Answer:** the admitted run, and its execution testimony naming the model each exchange reached.
- **Evidence:** each exchange's provider evidence (provider, model, host), and the run's bindings beside its version.
- **Accepted:** the scene *Explain a regression*.
- **Asked of sfx-api:** the kernel honours `pins.bindings` per operation and records each operation's binding with the
  run.

### N-10: investigations and evidence packages kept (identity database)

A named investigation kept in versions (tabs, layout, selections, the SQL as typed, frozen memberships, snapshots, claims
and notes), and evidence packages kept whole with their digest. A package opens in a fresh workspace by link, and its
rows and queries reproduce without the workspace that made it.

- **Screen:** Save (Ctrl+S), Package evidence, the investigation's versions and packages in the tree.
- **Request:** save a version `{ name, doc }` (`keep-run-investigation`); keep a package `{ body }` under its digest
  (`keep-evidence-package`); read either by its ID (`read-run-investigation`, `read-evidence-package`).
- **Answer:** the version or package, with its number, instant and digest.
- **Evidence:** the package's digest over its own bytes, checked when it is opened.
- **Accepted:** the scene *Prove portability*.

### N-11: an authoring session linked to its runs (identity database)

An authoring agent's session keeps each round's model run, its response by digest and where to read it, and the
approval that takes a held blueprint into the workbench. The session reads from request to capability without a link
worked out by hand.

- **Screen:** Agent session: a round's run, the blueprint, the approval.
- **Request:** `read-authoring-session` (`/sfx/v1/authoring-sessions/{id}`):
  `{ stations, rounds: [ { run, response digest, findings } ], approval }`.
- **Answer:** every round with its run ID and response reference, and the approval or its absence.
- **Evidence:** the round's run, opened on its circuit, and the approval record.
- **Accepted:** the scene *Follow the authoring agent*.

### N-12: a statement described without running it (catalogue)

`describe-sql-statement` answers, for T-SQL text and a database, whether it changes anything, the server's own refusal
when a name doesn't bind, and each result set's columns with the table and column each one comes from. It runs nothing.
It is also the API catalogue's Parse (Ctrl+F5). SQL Studio's agent checks every draft this way before the person sees
it, and runs only the probes the model asks for, through `execute-estate-sql`.

- **Screen:** SQL Studio, Parse, and the agent's checks on a draft: binds, reaches each column as declared, returns what
  it declares.
- **Request:** `POST /runs { capabilityId: describe-sql-statement, input: { database, text } }`.
- **Answer:** `{ writes, error: { number, level, line, text } | null, results: [ { columns: [ { name, type, sourceTable, sourceColumn } ] } ] }`.
- **Evidence:** the describe run's output beside the agent's round, by run ID, so a finding cites what the database
  said.
- **Accepted:** the scene *Work like SSMS*.

## The build's additions

The design lists, replays and controls from its own engine, so its register names no need for these. The screens need
them. The last two were added on 2026-12-11: a fork's fixture run draws both absences in the engine's words, and
neither stops the run.

### `read-run-grain`: every grain listed, by route (catalogue)

- **Route:** `GET /sfx/v1/run-grains/{grain}?query=<query>`, through `/workspace/run-grains/{grain}`. A read, so it
  admits nothing.
- **Request:** the query as data (grain, scope, search, time, filters, sort, continuation and membership), parsed by the
  command and never pasted into SQL.
- **The statement:** the grain's SQL from `grains.json`, every predicate bound as a parameter.
- **Answer:** the page's rows; `matched`, the exact count, or `pending` while it is counted; `loaded`, the groups and the
  distinct count; the continuation key (time, with identity as the tie-breaker); and `statement`, the text and
  parameters it ran.
- **The search box and the calendar** read it too: the query's `suggest` member answers the values of a column that start
  with the text typed or contain it, each counted; the query grouped by `day`, its time member the month shown on the
  zone's clock, answers the date picker's day counts.
- **What the identity database does not keep yet** (a grain, a time field or a column a need makes) is answered 404
  `RUN_GRAIN_NOT_HELD` with that need.
- **Accepted:** the scene *Find the invisible run*: the export's count is the count *Open as SQL* gives on the database.

### `replay-retained-run`: a run replayed from what it retained (catalogue)

- **Request:** `POST /runs { capabilityId: replay-retained-run, input: { runId } }`.
- **What it does:** evaluates each step against what the run retained, with the kernels' own evaluator. It contacts no
  provider, and creates no run of the capability it replays.
- **Answer:** the replay record: each step, whether it had its material, and a missing dependency by name.

### `control-run`: a run controlled while it runs (catalogue and kernel)

- **Request:** `POST /runs { capabilityId: control-run, input: { runId, control } }`, the control one of `cancel`,
  `stop`, `pause`, `resume`, `retry` or `checkpoint`.
- **Answer:** the control's acknowledgment, at once.
- **The effect** is read from the run's own events: canceled, stopped, paused, resumed, already ended, or a new run (a
  retry, or a run from the checkpoint, each with its own identity and its lineage to the run it came from).
- **Asked of sfx-api:** the kernel carries the control out at the run's next operation boundary, and writes its effect
  to the run's events.

### A model binding's contracts (catalogue)

- **What the page draws without it:** a fork's fixture run binds an operation to a model that is not a capability in the
  dock's world (`gpt-5-mini` before the bind, `deepseek-flash` after it, for `operation.3` of
  `generate-executive-financial-report-v13`). Nothing declares what such a model takes, so the run draws
  *no contract* for that request (the engine's `panels.fixture.noContract`).
- **The need:** each model a binding can name (N-09 pins them) is offered with the contract of what it takes and the
  contract of what it answers.
- **Answer:** the binding's offer carries both contracts, by name and digest.
- **Accepted:** with both served, the fork's fixture run holds its request to the model's contract with no change to the
  page. The engine already holds every contract the world declares.

### A capability's result contract kept whole (estate declaration)

- **What the page draws without it:** the estate keeps a capability's result contract by its name only
  (`then.contract`, such as `generate-executive-financial-report-v13-result.v1`), never its schema. So no source in the
  world declares what it answers, and the fixture run draws *no answer contract* on every call (the engine's
  `panels.fixture.noAnswer`).
- **The need:** the estate keeps each capability's result contract whole, stored by name and digest as the catalogue
  authors it, and the declaration read the page makes returns it.
- **Accepted:** with it served, each mocked answer is held to its provider's result contract with no change to the page.

## Order

Each need is made in this order, each unlocking a scene's live check:

1. `read-run-grain`: *Find the invisible run*.
2. N-08 and N-12: *Work like SSMS*.
3. N-01, N-09, `replay-retained-run` and `control-run`: *Recover an uncertain submission* and *Explain a regression*. A
   model binding's contracts go with N-09; a capability's result contract kept whole goes with them.
4. N-03 to N-07: *Challenge the blocker*.
5. N-11: *Follow the authoring agent*.
6. N-02 and N-10: *Prove portability*.

As each one is served, this request records it, and its scene's live check is run.

## Status

2026-12-10: `read-run-grain` is served.

- It was published as generation 43@93a7a5d4 (activated in run 8bafbb20).
- It was revised as 45@0a85582a (run a7f03bd5) to read the page on its keys first. Before that, reading every run met
  the reader's 30 s limit.
- It was revised as 50@737fb977 (run 653d6e8e) to ask the database for little memory. Under load, a statement waited
  for its memory before it ran. Calls now answer in 3–4 s, of which their statement is about 0.3 s.
- Run analysis's Explorer on staging lists the identity database's runs in both apps: 78,050 runs, the first 50 rows
  after 16–18 s while another publication was running. Its calls view lists 64,636 calls in both apps.
- Requests, attempts, claims and events are answered as not held yet: N-01, N-02, N-06 and N-07, and `trace-events`.

The other needs are not served yet.
