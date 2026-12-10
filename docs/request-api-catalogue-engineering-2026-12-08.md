# Request: the API catalogue's engineering commands

Dated record, 2026-12-08. Addressed to sfx-api, which owns the API host's declared interface and the API capability
catalogue's commands. sfx-platform adds no operation of its own. Until each command below is published, the page
draws its absence and says why.

The API catalogue (`/circuit/api-catalogue`) adopts the sfx-website design `api-catalogue-maintenance` at
`ed0ac6b0`. That revision adds an **Engineering** row below the catalogue, with six areas a person changes from the
page:

- the estate database's SQL objects;
- the identity database's SQL objects;
- the infrastructure's OpenTofu configuration;
- the credential references;
- the declarations;
- sfx-api's releases.

The page runs in the browser and the desktop app. The design draws what each change does and which capability each
step calls. This request names each of those capabilities as one command, with the contract it reads or takes and
answers.

The platform keeps the commands as data, held to their contracts when the page loads:

- [`data/commands.json`](../live-circuit/circuit/api-catalogue/data/commands.json): every command, with its kind,
  status, owner, route or request, answer, what it does, and what serves part of it today.
- [`contracts/engineering.schema.json`](../live-circuit/circuit/api-catalogue/contracts/engineering.schema.json):
  every request and answer, one `$defs` entry each.

Where this document and those files disagree, the files are what the page sends and expects. These are the page's
reading of the design, not a contract it imposes. Once the catalogue publishes its own, the page is aligned to them.

## Status, 2026-12-08

Every read answers `404 OPERATION_NOT_DECLARED` on api-staging. The evidence was read with GET only, through the saved
session, and nothing was admitted:
[`docs/maintenance/evidence/2026-12-08/api-catalogue-engineering/routes.json`](maintenance/evidence/2026-12-08/api-catalogue-engineering/routes.json).
No run command has been admitted. Each is admitted only on the person's word.

The estate lists 862 capabilities (`estate-capability-ids.json`, beside `routes.json`). No command the catalogue
would own takes one of their IDs. Each capability named under "Today" in the tables below is one of them.

## Status, 2026-12-09

- sfx-api `5acb2e8` built the four SQL reads as catalog capabilities: `read-estate-sql-inventory`,
  `read-estate-sql-object`, `read-engineering-change-record` and `read-retained-sql-source`.
- The catalogue's generation 25, which adds them, is published on api-staging and not yet active:
  - candidate `sha256:834faca4a4cae391faba5a8acdf4656810de52e27d50ac3a5ebb03be9283307a`;
  - publish run `8afe87ec-df8a-2e6c-03f1-178faed2fed3`;
  - on generation 24, `sha256:8c0f8a1cd3118615eddc8064dfc78ea9ab76ad1fd93ce5f804e97a42100dad03`.
- Until it is activated, `/engineering/sql/estate/objects` still answers `404`.
- The design's revision `8580dfd1` adds the SQL view. Its F5 needs one more run, `execute-estate-sql`, asked
  [below](#4-one-run-sqls-f5-admits-added-2026-12-09).

## Status, 2026-12-09, later

- Generation 25 was activated, and the four SQL reads answer.
- `execute-estate-sql` is published. It was declared from the API catalogue page, *New command*, *Declare the
  steps*, as any command is: no sfx-api code, builder or image release. Its three steps are the SQL reads' own:
  - prepare;
  - the declared `sql-database-reader` through `generic-capability-invocation.v1`;
  - answer.
- Publication and activation:
  - published as candidate `26@436bd6fc` by run `e879d734-3fa3-d2fd-e6f7-37e69734c901`;
  - activated by run `b035e95e-d21c-1b2f-53e4-ee56d5964898`.
- Generation 26, `sha256:436bd6fcf36d9bff0e284594037f0f25251a0516cca3589d515ca74360ba5ba2`, serves 42 commands.
- F5 queries a table on either database in both apps.
- The declaration, its statement and what each batch answers are in the
  [maintenance record](maintenance/README.md#f5-executes-2026-12-09).
- The other commands of this request are not published yet. Each is declared in the catalogue the same way.

## Status, 2026-12-09, SQL's Cancel and Parse

- The design's revision `d78f9548` works SQL the way SSMS does: Execute becomes a red square while a query runs, and
  the square, Alt+Break or closing the running tab cancels it. Parse (Ctrl+F5) compiles without running.
- Cancel needs one more command, `cancel-estate-sql`. Parse needs a parse-only mode of `execute-estate-sql`. Both
  are asked [below](#5-sqls-cancel-and-parse-added-2026-12-09).
- On api-staging, admitting `cancel-estate-sql` answers `422 CAPABILITY_NOT_DECLARED`. The page draws that as not
  available yet, and the query runs on to its end.

## Status, 2026-12-09, Google Cloud

- The design's revision `e534a699` adds Google Cloud, the platform sfx-api runs on, as a tab of its own. Its six
  commands are asked [below](#6-google-cloud-added-2026-12-09).
- On api-staging, its three reads answer `404 OPERATION_NOT_DECLARED`. They were read with GET only, through the
  saved session, and nothing was admitted:
  [`docs/maintenance/evidence/2026-12-09/api-catalogue-gcp/routes.json`](maintenance/evidence/2026-12-09/api-catalogue-gcp/routes.json).
- No run has been admitted. Each command is declared in the catalogue from the API catalogue page, as
  `execute-estate-sql` was.

## What the page does until each command is published

| Where | Until it is published |
| --- | --- |
| The Engineering row | Each area's chip says *Not available yet · {its read}*. |
| An area | Its canvas is one box: the read, the code it answered (`OPERATION_NOT_DECLARED`) and why it is drawn so. Its lens draws every command it calls, each with its status, owner, contracts and what serves part of it today. |
| The estate's record | Where the objects answer and the record does not, the record's tile says the record is not published yet. Nothing is drawn as drifted. |
| An object opened | Its source says what `read-estate-sql-object` answered. Edit is off until a source is read. |
| Preflight, Plan, Apply | The command is admitted on the click. A code the page counts as "not published" says so: nothing ran, and the change stays staged. |
| Store a value | The value is sent only when a published read names `store-engineering-credential` as served: the commands of the catalogue's active generation. Until then the page says the value was not sent, and clears the field. |
| Declarations | Opens Maintenance in the same shell, on the capability a step runs. There is no frame in the page. |

The staged engineering changes are kept in the tab, in session storage, as the catalogue's change set is. A
credential's value is never staged and never kept.

## What is asked

### 1. Eight reads, each answered by its route

Each answers `GET /sfx/v1{route}`. The page reads them through its workspace adapter, one at a time, after the
catalogue. Only the parameters below leave the client.

| Command | Route | Answers | Today |
| --- | --- | --- | --- |
| `read-estate-sql-inventory` | `/engineering/sql/{database}/objects` | `estate-sql-inventory.v1` | — |
| `read-estate-sql-object` | `/engineering/sql/{database}/objects/{object}` | `estate-sql-object.v1` | — |
| `read-engineering-change-record` | `/engineering/sql/estate/changes` | `engineering-change-record.v1` | `read-engineering-change-history` |
| `read-retained-sql-source` | `/engineering/sql-sources/{digest}` | `retained-sql-source.v1` | — |
| `read-infrastructure-configuration` | `/engineering/infrastructure/configuration` | `infrastructure-configuration.v1` | — |
| `read-infrastructure-state` | `/engineering/infrastructure/state` | `infrastructure-state.v1` | — |
| `list-credential-references` | `/engineering/credentials` | `credential-references.v1` | — |
| `read-api-revisions` | `/engineering/releases` | `api-revisions.v1` | — |

The parameters:

- `{database}` is `estate` or `identity`.
- `{object}` is `schema.name`.
- `{digest}` is 64 lower-case hex characters.
- The record is answered in pages, oldest first. `next` is the cursor of the following page, sent back as
  `?after=<next>`, or null on the last page. The page reads every page.

The record answers every change of the estate's ledger. The page draws the SQL kinds the area keeps
(`engineering-change`, `engineering-revision`, `owner-sql`). It counts the rest as the declarations' history.

The retained source has its own first segment, `/engineering/sql-sources/`. Under `/engineering/sql/{database}/` it
would overlap the inventory's route at `/engineering/sql/sources/objects`, and the publisher refuses a route that
another also matches. This is how `/conversation-events` came to have its own route.

### 2. Six runs, each admitted through `POST /sfx/v1/runs`

Each request is sent whole, at the input's root, with `namespaceId: sidefx:capabilities`
(`hostAdmissionOf(command, namespace, request)`). The page follows the run to its output and reads the answer's
`status`.

| Command | Takes | Answers | Status | Today |
| --- | --- | --- | --- | --- |
| `apply-estate-sql-change` | `estate-sql-change-request.v1` | `estate-sql-change-result.v1`: `PREFLIGHTED`, `COMMITTED` or `REFUSED` | Approved, not built (`features/apply-estate-sql-change.feature`) | `apply-data-source-revision` |
| `record-estate-sql-object` | `record-estate-sql-object-request.v1` | `record-estate-sql-object-result.v1`: `RECORDED` or `REFUSED` | Needed | — |
| `plan-infrastructure-change` | `plan-infrastructure-change-request.v1` | `infrastructure-change-plan.v1`: `PLANNED`, `PLAN_FAILED` or `REFUSED` | Needed | `plan-gcp-infrastructure`, `plan-infrastructure` |
| `apply-infrastructure-change` | `apply-infrastructure-change-request.v1` | `infrastructure-change-apply.v1`: `APPLIED`, `APPLY_FAILED` or `REFUSED` | Needed | `apply-gcp-infrastructure-plan` |
| `store-engineering-credential` | `store-engineering-credential-request.v1` | `engineering-credential-receipt.v1`: `STORED` or `REFUSED` | Needed | `store-credential` |
| `roll-out-api-revision` | `roll-out-api-revision-request.v1` | `api-revision-rollout.v1`: `SERVED`, `FAILED` or `REFUSED` | Needed | — |

**`apply-estate-sql-change`**

- One command, in two modes:
  - `preflight` runs the statement in one transaction and rolls it back. It answers what the statement would do
    (`would`), the objects it names and whether each is held (`uses`), and, for a drop, what still refers to the
    object (`still`).
  - `commit` runs the same statement only if `preflightRunId` names a preflight of the same `digest`, and only if
    the object is still at `baseDigest`. It reads the installed definition back and answers its SHA-256 (`after`).
    It records the change and answers `changeId`.
- `digest` is the SHA-256 of `statement`'s UTF-8 bytes, as lower-case hex.
- `baseDigest` and `after` are the SHA-256 of the installed definition, exactly as the database returns it. This is
  the same digest the inventory answers and the record keeps. An object whose installed digest is not the record's
  last is drawn as changed outside the record.
- Refusal codes:
  - `SQL_CHANGE_TOKEN_REFUSED`
  - `SQL_CHANGE_BASE_MOVED`
  - `SQL_CHANGE_PREFLIGHT_MISSING`
  - `SQL_CHANGE_TOO_LARGE`, for a statement over 524,288 characters.

  The page checks these before it admits anything (`checks.json` `sql`). The command is still the gate.
- The approved feature covers revising an estate object. The design also asks the command to create, retire and add
  a column, and to change the identity database in the same way. The `verb` field and `database: identity` carry
  this (`kinds.json` `areas.needs`).
- The identity database keeps no record of changes. A commit there answers `changeId: null`.
- It must not call `apply-engineering-change`. That capability commits through the estate's own writer, which the
  2026-12-07 decision retires.

**`record-estate-sql-object`**

- Makes an object's installed definition a change in the record, so the record holds what is installed.
- Refused if the object is not at the `digest` named.

**`plan-infrastructure-change`**

- Plans one file's new text against Google Cloud with OpenTofu, with the rest of its revision as kept.
- Refused if the file's kept digest is not `baseDigest`.
- Answers every resource it would create, change or destroy, with each setting that changes, and the saved plan's
  SHA-256 (`planDigest`).

**`apply-infrastructure-change`**

- Applies only the plan named by `planDigest`, made for that `digest`.
- Then keeps the new text as the configuration's.
- Answers what the cloud holds after it.

**`store-engineering-credential`**

- Takes a reference and a value.
- Stores the value in the host's vault and answers the reference's next `version` and `storedAt`.
- The value is never answered, displayed, traced or kept, in the run's input or anywhere else.
- The page sends it only once a published read names the command as served.

**`roll-out-api-revision`**

- From a commit, it does each of these as one run:
  - builds the image (`build-api-image`);
  - proves its kernels (`accept-hosted-execution-profile`);
  - serves it as the next revision;
  - sums the release's checks (`summarize-release-checks`).
- From a revision the cluster served before, it serves that revision again, its image unchanged.
- Its answer is every step's result.

### 3. What the runs call, never this page

| Command | Status | Owner | Called by |
| --- | --- | --- | --- |
| `build-api-image` | Needed | The catalogue | `roll-out-api-revision` |
| `accept-hosted-execution-profile` | Served today | sfx-api's host | `roll-out-api-revision` |
| `summarize-release-checks` | Served today | An estate capability | `roll-out-api-revision` |
| `author-capability` | Needed (today: `author-capability-in-estate-database`) | The catalogue | Maintenance |
| `store-declaration` | Needed | The catalogue | `author-capability` |

The Declarations area draws `author-capability` and `store-declaration`, and opens Maintenance, where a declaration
is authored. Its new-command template "Author a declaration in the catalogue" calls `store-declaration`. That is the
2026-12-07 decision: the catalogue authors each declaration whole, and the estate only stores it.

### 4. One run SQL's F5 admits, added 2026-12-09

The design's revision `8580dfd1` ("SQL now works like SSMS") adds a **SQL** view to the top bar. It works the estate
and the identity database the way SSMS does:

- Object Explorer on the left, from `read-estate-sql-inventory`.
- Click an object and its whole source opens in a tab, from `read-estate-sql-object`. A plain CREATE is scripted as
  CREATE OR ALTER.
- F5 executes what is open, or what is selected. Nothing is staged and nothing is preflighted.

| Command | Takes | Answers | Status | Today |
| --- | --- | --- | --- | --- |
| `execute-estate-sql` | `execute-estate-sql-request.v1` | `execute-estate-sql-result.v1`: `EXECUTED`, `BATCH_FAILED` or `REFUSED` | Needed | — |

**`execute-estate-sql`**

- Runs T-SQL as the operator, on `database`: `estate` or `identity`.
- Takes the text split at its GO lines into `batches`, as SSMS sends them; the page sends no GO line.
- Each batch runs in its own transaction, in order, whatever it holds: CREATE, ALTER or CREATE OR ALTER of a
  module, CREATE TABLE, ALTER TABLE … ADD, DROP, a grant, several statements, or a SELECT.
- Each batch answers:
  - `status`, `COMPLETED` or `FAILED`;
  - its `messages` as SQL Server gives them: `severity` (`info` or `error`), `number`, `line` and `text`;
  - each SELECT's `results`: `columns`, `rows` and whether they were `truncated`;
  - every object it changed in `changes`: `object`, `type`, `verb` (`created`, `altered`, `dropped` or
    `column-added`), `before`, `after` and `changeId`.
- `before` and `after` are the SHA-256 of the installed definition, the inventory's digest, read back after the
  batch.
- Every change on the estate is kept in the record and answers its `changeId`. The identity database keeps no
  record, so `changeId` is null there.
- A batch that fails does not stop the ones after it, as in SSMS. The run answers `BATCH_FAILED`.
- `REFUSED` means nothing ran, and its `code` says why.
- It must not call `apply-engineering-change`, for the same reason as `apply-estate-sql-change`.

Until it is published, F5 admits it, and the Messages pane says it is not available yet, marked *Not published
yet*. Nothing changes, and the tab keeps what was typed. *Record what's installed* on an object's history admits
`record-estate-sql-object`, as the Estate SQL area does.

### 5. SQL's Cancel and Parse, added 2026-12-09

The design's revision `d78f9548` ("SQL, the way SSMS works it") makes Execute a red square while a query runs, and
adds Parse.

| Command | Takes | Answers | Status | Today |
| --- | --- | --- | --- | --- |
| `cancel-estate-sql` | `cancel-estate-sql-request.v1`: the `runId` of a running `execute-estate-sql` run | `cancel-estate-sql-result.v1`: `CANCELED`, `ENDED` or `REFUSED` | Needed | — |
| `execute-estate-sql`, parse only | its request with each batch compiled and none run | its answer: each syntax error as SQL Server gives it, or that the commands completed | Needed | — |

**`cancel-estate-sql`**

- Cancels a running `execute-estate-sql` run, named by its run ID, as SSMS's Cancel Executing Query does.
- The batch in progress is rolled back. The batches that finished before it stay committed and recorded.
- It answers `CANCELED` when it stopped the run, and `ENDED` when the run had already ended. `REFUSED` means nothing
  was stopped, and its `code` says why.
- The `execute-estate-sql` run then answers as it ended: the batches that completed, and the one canceled.

**Parse only**

- `execute-estate-sql` takes a parse-only mode, as SSMS's Parse sets `PARSEONLY`: each batch is compiled and nothing
  runs.
- It answers each syntax error with its message number and line, or that the commands completed.

What the page does until each is published:

- The square, Alt+Break, and closing a running tab admit `cancel-estate-sql` once the execute run's admission has
  answered with its ID. A code the page counts as not published says so on the Messages pane, marked *Not published
  yet*, and the query runs on to its end. Closing the tab says so in a toast.
- Parse admits nothing. Sending today's `execute-estate-sql` would run the batches, so the Messages pane says Parse is
  not available yet, and that nothing was sent.

### 6. Google Cloud, added 2026-12-09

The design's revision `e534a699` ("Google Cloud, narrow and deep") draws sfx-api's platform on GKE Autopilot in
us-east4 on one canvas:

- each tier's settings, Pods and cost, and the findings they raise;
- the classes of service, the stages to 10K users and the load test.

A tier is changed from the page as a file is: Plan, then Apply the plan reviewed. The strategy it is drawn against
is the platform's own data (`data/scale.json`). What it runs is read.

| Command | Kind | Takes | Answers | Status | Today |
| --- | --- | --- | --- | --- | --- |
| `read-gcp-platform` | read, `/engineering/gcp/platform` | — | `gcp-platform.v1` | Needed | `plan-gcp-infrastructure`, for the cluster's own settings only |
| `read-gcp-cost` | read, `/engineering/gcp/cost` | — | `gcp-cost.v1` | Needed | — |
| `read-service-levels` | read, `/engineering/gcp/service-levels` | — | `service-levels.v1` | Needed | — |
| `plan-gke-workload` | run | `plan-gke-workload-request.v1`: a tier, its digest, each setting that changes | `gke-workload-plan.v1`: `PLANNED`, `PLAN_FAILED` or `REFUSED` | Needed | — |
| `apply-gke-workload-plan` | run | `apply-gke-workload-plan-request.v1`: the tier's digest and its plan's | `gke-workload-apply.v1`: `APPLIED`, `APPLY_FAILED` or `REFUSED` | Needed | — |
| `run-declared-load-test` | run | `run-declared-load-test-request.v1`: the cost of a request and the loads | `declared-load-test.v1`: `MEASURED`, `FAILED` or `REFUSED` | Needed | — |

**`read-gcp-platform`**

- Answers what Google Cloud runs for sfx-api:
  - the cluster and its version;
  - each Deployment's replicas, rollout, requests and limits;
  - the autoscalers, the disruption budgets, the Gateway and the volumes;
  - each Pod with its zone and the kernels it runs.
- With them, it answers the host's roles, staging's traffic by class, the databases, and the measured cost of a
  request.
- `gcp-platform.v1` is the design's platform contract (its `contracts/platform.draft.schema.json`), with the
  answer's `contractId` and `readAt` in place of the file's `$schema` and `about`. A member it could not read is
  named in `unread`, with why.
- Today, the cluster `sfx-api-staging` answers Google Cloud's container API with the vault's
  `gcp-sidefx-514513-infrastructure`. Its Kubernetes objects, in namespace `sfx-api`, are reached through the
  control plane. The cluster's DNS endpoint accepts no external traffic and no Kubernetes tokens.

**`read-gcp-cost`**

- Answers what each tier costs, from the billing export:
  - Autopilot's billed requests per Pod-second;
  - the load balancer, Filestore and Cloud SQL;
  - this month so far, and a month at rest.
- Each line names the SKU it was read from.
- The project has no billing export today.

**`read-service-levels`**

- Answers each class of service over its window: its good and bad events, its ratio or percentile, its objective
  and the error budget left.
- The ledger's run classes are in the identity database, which `sql-database-reader` reads.

**`plan-gke-workload` and `apply-gke-workload-plan`**

- A scaling tier's Plan sends each setting that changes, on the Kubernetes object and field it sets.
- The plan is a server-side dry run that keeps nothing. It answers every object it would create, change or destroy,
  each setting before and after, and is kept by its SHA-256.
- Apply takes the tier's digest and the plan's SHA-256, and applies only that plan. It waits for the rollout and
  answers what the cluster runs after it. Without a plan of that digest for that change, it is refused.

**`run-declared-load-test`**

- Plays the strategy's mix at each declared load against the platform as it stands, leaving the autoscaler to do
  its work.
- For each load, it answers:
  - each request's server time, kernel wait and refusals;
  - the Pods the autoscaler added, and how long that took;
  - what it cost an hour;
  - each class measured against its objective.
- It lands a ledger observation of every class.
- No load generator is declared today.

**The infrastructure pair, a tier's change**

The provisioning tiers (shared state, the vault, the databases and the cluster) plan and apply through
`plan-infrastructure-change` and `apply-infrastructure-change`:

- `plan-infrastructure-change-request.v1` is one file's change, or a tier's `{ tier, digest, changes }`;
- `apply-infrastructure-change-request.v1` is a file's `{ path, digest, planDigest }`, or a tier's
  `{ tier, digest, planDigest }`;
- their answers carry `path` null and the `tier` for a tier's change.

What the page does until each is published:

- The Google Cloud tab is drawn as `read-gcp-platform`'s absence: its command, the code it answered and why. Its lens
  draws every command the area calls, with each one's status.
- Plan, Apply and Run the load test admit their command on the click. A code the page counts as not published says
  so, nothing ran, and the change stays staged. A tier with no setting changed sends nothing.

### 7. Foundations in a generation (added 2026-12-10)

**Withdrawn 2026-12-10.** The owner's rule: the API host is a stable surface, and every change applies through the
catalogue ([product contract](sla/product-contract.md#architecture-components-and-vocabulary)). This section asked
for changes to `publish-host-capabilities` and `verify-capability-evolution`, which the image keeps. Neither is asked.
A foundation is made by the declarations that realize what it adds, which are the catalogue's commands or the estate's
declarations. The text below is kept as the record of what was asked.

The design's revision that adds the integration plan of 2026-12-10 (“API catalogue maintenance in sfx-platform: the integration
plan”) lets a consumer's need be made as a foundation: an addition to a contract the catalogue publishes (the scenario circuit, SEJ,
the reading profiles, the runtime or OV3's turn), with its fixtures. A generation's manifest names the foundations it publishes,
each by its ID and by the SHA-256 of its addition. Activating the generation runs every foundation's fixtures, on every kernel where
its contract is one the kernels evaluate.

What is asked:

- `publish-host-capabilities` takes foundations in a publication, and writes `foundations` in every manifest it makes, an empty list when there are none, so a reader can tell that it publishes them;
- `verify-capability-evolution` runs each foundation's fixtures on each kernel, and its receipt carries each kernel's observation.

What the page does until then:

- The publisher carries foundations once the active manifest from `GET /sfx/v1/host-catalog/active` has a `foundations`
  member. Then Publish sends the staged foundations in the publication, each with its ID, contract, addition, fixtures and
  digest, beside the commands, and checks the receipt against them as it does for commands.
- Until then, staged foundations wait in Changes, each saying the publisher does not publish foundations yet. Publish publishes
  the commands and leaves the foundations staged, and a change set of foundations alone keeps Publish disabled, saying so.
- The generation lens's foundations tile draws each kernel's observation from `verify-capability-evolution`'s newest
  receipt, and *Not read yet* until a receipt carries one.

## Where the design was resolved

The design named some steps with capabilities that are already the estate's, or that do another thing. The
platform's table resolves each one, so that one ID means one thing in `POST /runs {capabilityId}`:

| The design named | The table names | Why |
| --- | --- | --- |
| `plan-infrastructure`, `apply-infrastructure-plan` | `plan-infrastructure-change`, `apply-infrastructure-change` | The estate already declares both IDs, with other contracts. |
| `store-credential` (drawn as the host's) | `store-engineering-credential` | `store-credential` is the estate's. No published read carries its request contract, and its receipt names no version. |
| `read-credential-non-disclosure` as the read-back of a stored value | `list-credential-references` | That capability reads a vault sweep's verdict, not a reference's version. |
| Files read from sfx-website's repository (`infra/gcp-integration`) | `read-infrastructure-configuration` | No repository owns anything. The configuration is kept where the backend keeps it, and read from there. |
| Revisions and commits read from sfx-api's repository | `read-api-revisions` | No published read carried them. |
| Build, prove, serve and check as four steps the page runs | `roll-out-api-revision`, one run | The page admits one command. The command composes the four. |
| The declarations as Maintenance's workbench framed in the page | A link to `/circuit/maintenance` | Every page is drawn inside the one shell, and no page frames another. |
| A drift on identity objects | None | The identity database keeps no record to drift from. |

## How a refusal is told from an absence

The page counts these codes as "not published" (`data/commands.json` `absent`):

- `OPERATION_NOT_DECLARED`, observed on 2026-12-08 for every read;
- `CAPABILITY_NOT_FOUND`;
- `LIVE_CIRCUIT_CAPABILITY_NOT_FOUND`;
- `CAPABILITY_NOT_DECLARED`.

An answer with `status: REFUSED` is drawn as the command's refusal, with its code. Nothing changes, and the change
stays staged. If the catalogue answers an unpublished command with another code, the page needs only that code added
to the list.

## What the page holds itself to

The platform's tests hold everything above before anything is drawn (`live-circuit/circuit/api-catalogue/`):

- `engineering.test.mjs`: every command the areas call is in the table once. Every request and answer is a contract
  definition. No catalogue command reuses an estate ID. Every read is unpublished today and forwarded by the workspace
  adapter. The design's data, as each read would answer it, holds to the read's contract and projects back to what
  the design draws. Every request a scene's change sends holds to its command's request, and so does every
  `execute-estate-sql` request the sql scene's F5 sends. A run's answer reads as done, refused or not published. The
  square's `cancel-estate-sql` request holds to its contract, and its answers are drawn as not published or sent.
  Parse sends nothing.
- `scenes.test.mjs`: all five of the design's scenes (`catalogue`, `retire`, `sql`, `ssms`, `engineering`) replay on
  that projection, and each ends where the design says.
