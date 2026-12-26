# Maintenance and the API catalogue: integration, evidence and verification

See the [integration register](../integration-status.md) for the current shared SEJ and
catalogue checks. The dated sections below record the state on each named revision.

Dated record, 2026-12-07. The [implementation guide](../implementation-skills/maintenance/README.md) describes both
places as built. The [product contract](../sla/product-contract.md) governs, through its rows *Maintenance*, *The
API catalogue* and *One shell*.

## What was built

The build followed the parity design's "What the build does in sfx-platform", in its order.

1. **The shell in both apps, from the navigation.** Maintenance and the API catalogue are places of the one
   navigation. Maintenance's three views keep the change set as the person moves between them.
   - The parity check observes four pages: Explorer, a run's experience, Maintenance's Ontology review and the API
     catalogue. That is 125 cells an app and 250 in all. The check stayed red until both apps were recorded
     ([the recordings](../app-parity/README.md)).
2. **Maintenance**, one page answering `/circuit/maintenance`, `/circuit/ontology` and `/circuit/mcp`.
   - Ontology review replaces the eleven ontology screens. Their page, modules, data, tests and desktop check were
     removed.
   - An address of the retired screens (`/circuit/ontology/<screen>`) is no page. Signing in returns from one to
     Explorer.
3. **The API catalogue** at `/circuit/api-catalogue`, drawn by Maintenance's engine.

Both designs' JSON, CSS and script logic were adopted as they stand. Each design's prototype controller became the
platform's page controller (`js/page.js`).

## What each page reads, and what it draws as absent

| Page | Reads | Drawn as absent |
| --- | --- | --- |
| In the estate | the run named by `run=<id>`, else the newest retained run of a capability the estate lists; the circuit the address opens, then each other circuit the run reached, behind the drawn page; the model roles and the providers each selects, from `analysis-read-capability-model-invocation-declaration`'s kept outputs; the kept run the experience preview names, its output and events | a role of a capability with no kept read |
| Ontology review | the reviews kept for the person; Run checks reads the sample | — |
| MCP catalogue | `read-mcp-catalog`'s newest output: each tool's ID and its example inquiries; `read-provider-registry`'s newest output: the registry's searches, listings, surfaces and connections | the registry's analyses, scenarios and verification; the servers and their tools; a tool's intent, keywords and scenarios |
| The API catalogue | the 66 receipts `publish-host-capabilities` answered on staging: 27 generations, the pointer on `20@329cf3c8`; behind the page, the host from the hosted-execution profile and the newest completed `publish-host-capabilities` and `verify-capability-evolution` runs, and its own three circuits from what those runs carry | its commands, each generation's contents, the parts of the host no read carries, what only a root graph would give its circuits |

At that revision, a trial with staged changes, Publish and Try it each said they were unavailable. See [publishing from the API catalogue](#publishing-from-the-api-catalogue) for the later change. Every absence is asked of sfx-api in
[the request](../request-maintenance-backends-2026-12-07.md), with the evidence for it.

## Publishing from the API catalogue

Both clients read `GET /sfx/v1/host-catalog/active` through the workspace adapter. The declared
read checks the caller against the publisher operator and reads the pointer, manifest and documents
from the same store as the publisher. Receipt history remains useful when this read is absent.
The page disables Publish if the complete catalogue cannot be verified.

In **New command**, choose the named capability form for prepare, call and answer. Supply the
request and answer expressions and route input mapping as needed. For a different single scenario,
enter ordered ports with their names, platform capability IDs and configurations. Stage the command,
review **Changes**, then click **Publish**. Only this click submits the whole edited catalogue.
The tab keeps the draft if publication fails or its receipt cannot be verified. Check generation
history before retrying an uncertain submission. If the basis changed, copy the edits before
discarding and staging them again. **Activate** is a separate decision.

To change what a published command does, open it and choose **Revise its steps**. It is offered for a command
declared as one scenario of ordered steps, the form *Declare the steps* writes. The test is exact: the page rebuilds
the command's document from its steps and must get the stored document back byte for byte. The editor opens with
each step's name, platform and configuration as JSON. Stage the revision, review **Changes**, then **Publish**.

The publication carries that command's document rebuilt with the steps staged. Nothing else of it changes but the
closure's digest of what it declares: its route, callers, contracts, outcomes and fixtures stand. A command declared
with several scenarios, such as `send-agent-message`, is not offered it (`publication.test.mjs`).

On 2026-12-09 the one-time bootstrap publication on staging returned `PUBLISHED` in run
`f20dad2b-f8eb-b911-e48e-86f06e8dc681`. The pointer stayed at `24@8c0f8a1c`.
Choose **25@833c0a1e** for the four SQL reads plus the operator read (41 documents, 31 routes).
The SQL-only **25@834faca4** has the same parent. Activating it first would invalidate the
bootstrap candidate's basis. After activation and route refresh, reload the updated client.
Live verification of that read and a subsequent page publication requires those separate actions.

[Retained publication evidence](evidence/2026-12-09/api-catalogue/publication.json.gz) contains the
publisher receipt and the five added entries, documents and routes from the submitted catalogue.
The document hashes match the receipt. The tests assemble smaller catalogues from these inputs.
This evidence is independent of the live GET and is never loaded by the page.

Both client transports showed the two candidates separately against staging. In a local browser
check through each transport, the active read replayed generation 24 reconstructed against its
receipt. The page staged a SQL read and retained it across reload and a refused submission.
An intercepted successful submission selected the candidate, cleared the draft and left 24 active.
Neither replay sent a publication or activation to staging.

## Completed after the first release

An audit of every absence the pages drew found four that published reads or operations already carried. Each was read
from its runs before it was built ([the request](../request-maintenance-backends-2026-12-07.md), items 5 to 8).

- **Submit.** It sends the change set to the estate's governed change, `submit-ontology-change-set`, on the person's
  word through `POST /sfx/v1/runs` (`workbench/js/submission.js`).
  - The change set is `contracts/change-set.schema.json`, as the estate validates it. It carries the review's cleared
    finding and the rule the person keeps from coming back, and a check that no finding blocks.
  - The answer, `ontology-change-set-submission.v1` (`contracts/submission.schema.json`), is drawn in the change set:
    - its status, each hold and the open checks;
    - each change's receipt;
    - whether the rule kept from coming back is registered.
  - Only what the estate committed leaves the tab; its parts are settled. What it held stays, saying why.
  - A change for which the change set has no field (an operation, a slot, a new capability) stays in the tab, saying so.
  - The estate writes a provider's role today. A held change says the estate has no writer for its field yet.
  - Submitting is the estate's governed change: whether the person may submit is the estate's to decide.
- **The model roles and their providers.** These come from the newest kept output of
  `analysis-read-capability-model-invocation-declaration` for each capability: the role, its operations, its provider,
  the model it configures, its format, schema and instructions (`workbench/js/models-of.js`). On staging, seven runs
  are kept. OV3's newest read resolves `objective-select-identity` and `objective-summarize-result` to Gemini
  `gemini-3.8-flash`. A staged role change is kept over the read.
  - A role is drawn at the operation it names. OV3's newest read is from 2026-10-20, and its operations are `select`
    and `summarize`. The scenario published for OV3 on 2026-12-07 declares one operation, `prepare-catalogue`. Its
    roles are therefore read but drawn on no operation of its circuit.
- **The MCP registry's stages.** These come from `read-provider-registry`'s newest output (`provider-registry.v1`):
  7 searches, 99 listings, 21 surfaces and 2 connections, each by source. Its analyses, scenarios and verification
  stay *not read yet*, because that output carries no count for them.
- **The API catalogue's host.** It comes from the hosted-execution profile the host publishes, and from the newest
  completed publisher run. That run keeps `read-api-host-configuration`'s answer inline, with its image, its pin and
  its bootstrap. The evolution proof comes from `verify-capability-evolution`'s newest receipt
  (`api-catalogue/js/host-of.js`). The workspace adapter passes the profile through; it is a read the API host
  already publishes.
- **The API catalogue's own circuits.** Each is drawn from what its newest completed run carries
  (`api-catalogue/js/run-circuit-of.js`): the publisher's and the evolution proof's from their executed cells, and the
  fixture's from the graph the publisher's run captured for it. The ends a run did not reach stay *not read yet*.
- **The experience preview's figures.** These come from the kept run `data/experience.json` names (McDonald's, run
  2fc04e79): its output and its events, read once behind the page and held in memory (`workbench/js/evidence-of.js`).
  The run keeps 7 of the 8 binds' values and 37 calls across 14 capabilities, each with its time and its end, and one
  outcome inline at a named cell.

## Corrected

- **The API catalogue's own circuits were wrongly called unreadable.** This record and the request said no published
  read carried them. That was claimed after four declaration reads answered `404`, without reading the runs. The runs
  carry them:
  - `run-host-catalog-fixture`'s whole graph, inline;
  - `publish-host-capabilities`'s executed cells and edges (322 and 308 in run bf2465db);
  - `verify-capability-evolution`'s executed cells and edges (58 and 54 in run e59dd518).

  Maintenance's run reader refuses these runs because their root graph is missing: the graph read answers
  `graphs: null` for it ([the request](../request-maintenance-backends-2026-12-07.md), item 2). The API catalogue
  now draws each circuit from what its runs carry (below).

## Defects found and repaired

- **Maintenance refused to stand once a host capability ran last.** With no `run=<id>`, the page stood on the newest
  retained run, whatever its capability. After Submit's run on staging, 8c92d832 of `submit-ontology-change-set`,
  that was a host capability's run. Its events name no execution of the estate, so every way in said "Run 8c92d832
  could not be read as a run", the desktop's first. The page now stands on the newest retained run of a capability
  the estate's catalogue lists (`reads.js` `newestEstateRun`, `workbench/reads.test.mjs`, held to the run list and
  catalogue staging answered: `evidence/2026-12-07/newest-run/`).

- **Every host capability the pages admitted refused its run.** Six admissions sent their request inside a
  `{ contractId, payload }` envelope, as an estate capability reads it:
  - Submit;
  - Run checks' two runs;
  - the API catalogue's Publish, Activate, Roll back and Read again.

  A host capability sfx-api publishes reads its request object whole, at its input's root, and refused each one.
  Nothing was applied.
  - Submit's first run on staging, 8c92d832, was answered `REFUSED`, `ONTOLOGY_CHANGE_SET_INVALID`.
  - The declaration-set runs Run checks admitted, b3fae763 among them, were answered
    `ONTOLOGY_DECLARATION_SET_INVALID`.

  Each is now admitted with its request whole: `{ changeSet }`, `{ capabilityIds, sets }` and `{ review }`. The
  publisher is admitted with the command itself, `{ operation, candidateDigest }`: the host keeps the admitted input
  under its own `command`, beside the principal and the run it adds. The first repair sent `{ command }`, and Read
  again's run on staging, 4f83d856, was refused `HOST_CATALOG_OPERATION_INVALID`, reading a command inside a command.
  `workbench/admission.test.mjs` holds each admission to the inputs each capability accepted and refused, and reads
  where the host places what was sent from the runs the pages admitted (`evidence/2026-12-07/host-capability-inputs/`).
  Run it on an estate capability keeps the envelope where its input contract declares one. Since 2026-12-26 a capability
  whose contract takes its fields at the root is sent them there (`inputAdmissionOf`, `workbench/admission.test.mjs`): the
  envelope had made `compile-capability-dsl` and [`convert-estate-capabilities`](../../tools/estate-changes/convert-estate-capabilities/README.md)
  refuse or answer nothing.

- **The graph read answers every graph of a run in one answer.** Its shape is `{ status, runId, graphs: [{
  rootExecutionId, projection }] }`. The readers took it for one graph, so run 8de5b103 was refused ("its events name
  no execution"). Three readers now read each marker once through `graphsRead` (`observe-panel.js`):
  - the console's observer;
  - the generated page session;
  - Maintenance's run read.

  The run's events and graphs are retained (`evidence/2026-12-07/run-8de5b103/`). `run-graphs.test.mjs` holds the
  28 graphs, the 28-execution timeline and Maintenance's single graph read.
- **A circuit opened before the review is read** threw in the lens. Each review-backed tile and editor now draws *not
  read yet* until the review arrives, and the circuit draws again when it does.
- **In the estate waited on every circuit the run reached before it drew.** Run 8de5b103 reached 12 circuits, and
  its circuit `generate-executive-financial-report` opened in 140 s: each circuit's reads queued on the API host's
  two kernels. The page now stands once the run and the circuit its address opens are read. The other circuits are
  read behind it, two at a time in the run's order, and each is drawn as it arrives. The run is lit again by every
  circuit read, and the person's edits and runs stay. A chip still being read is read when it is opened. The same
  circuit, opened locally against api-staging, drew in about 21 s.
- **A chip whose circuit is not read said how the run matched it.** It said "No declared outcome matched", though no
  one had read its circuit, whether it was still being read or its reads were refused. It now says "its circuit is not
  read yet", in a neutral tone, and its popup gives no shape (`workbench/estate-unread.test.mjs`).
- **A circuit the person opens waited behind every queued read.** A read the person waits on now goes first
  (`reads.js` `read.first`, `workbench/reads.test.mjs`).
- **The notice of circuits that could not be read was never shown.** The page set it, and the first step cleared it.
  It is now said once the reads behind the page end.
- **The first page a desktop launch opened could be refused.** The desktop host verifies the saved session when a
  page's shell first asks for it. Maintenance reads as soon as it mounts the shell, so its first read reached the host
  before the session was verified and was answered `401 DESKTOP_SIGN_IN_REQUIRED`. The page then said it could not
  read what it stands on. The parity recording did not show it, because it opens Explorer first. Now a read waits for
  the session's verification (`desktop/src/server.mjs` `ready`; `desktop/test/frame.test.mjs`).
- **The first key typed into an empty field was lost.** On 2026-12-09, typing `SELECT` into the API catalogue's new
  SQL query left `ELECT`, in both apps. Drawing in place moved the new drawing's text into the field, then read the
  new drawing's value, which by then was empty, and set the field to it. The same held for a choice drawn with its
  first options. The value is now read before anything moves (`workbench/js/morph.js`). The repair holds in a real DOM
  (`workbench/morph.test.mjs`). The engine draws Maintenance, the API catalogue and the coding agent, so the defect
  was in all three.
- **Object Explorer drew no objects once the inventories answered.** Generation 25 was activated on staging on
  2026-12-09. `read-estate-sql-inventory` then answered 936 objects for `sidefx` and 139 for `sfx-identity`. In the
  desktop, the databases took their names from that read, but every folder counted 0. The objects of each database
  were kept per `D`, and the page applies a read that lands to the same `D`, so what was kept while the read was
  pending stood in for it. They are now kept per read (`js/engineering.js` `baseOf`). `api-catalogue/engineering.test.mjs`
  draws SQL with nothing read, then applies the inventory as the page does.
- **A command not published said so twice, as the backend's to add.** F5 before `execute-estate-sql` was published
  said *execute-estate-sql is not available yet: Nothing ran. Nothing ran.*, under *The backend must add ·
  execute-estate-sql*. The message appended "Nothing ran." to a reason that already says what did not happen, in SQL
  and in the engineering toasts. A command is declared in the API catalogue and published from it, so nothing
  unpublished is the backend's to add. Each message now says the reason once, and the label is *Not published yet*
  (`data/surface.json`, `data/checks.json`). `api-catalogue/engineering.test.mjs` holds the message whole. The test
  that held each read's status to the routes as read on 2026-12-08 now reads them again on 2026-12-09
  (`evidence/2026-12-09/api-catalogue-engineering/routes.json`), so a read drawn as served must answer.

## Evidence

- `design/`: the designs' bundles at the adopted revision: `workbench.json.gz`, `api-catalogue.json.gz`, `lifecycle.json.gz` and
  `review.json.gz`. The scene replays and the review tie-out read them. `engine.json.gz` is the shared SEJ engine's design evidence,
  which `sej/sej.test.mjs` reads ([its section](#the-engines-own-evidence-the-rest-of-its-tests-and-maintenances-panels-2026-12-12)).
  Neither client serves them.
- `evidence/2026-12-07/`, each read from api-staging with the saved `sfx login` session through the client's
  workspace adapter. Every read was a GET, and nothing was admitted.
  - `run-8de5b103/`: the run, its events and its graphs.
  - `publish-host-capabilities/`: the 66 receipts.
  - `read-mcp-catalog/`: run abc4af4d's output.
  - `submit-ontology-change-set/`: the two runs sfx-api retained, ebf1ac9b (`SUBMITTED`, its change `COMMITTED`) and
    cec8b1a5 (`HELD`), with their outputs.
  - `read-provider-registry/`: run f26cabc5's output.
  - `model-invocation-declarations/`: `analysis-read-capability-model-invocation-declaration`'s seven kept runs and
    their outputs.
  - `experience-preview-run/`: run 2fc04e79's output and its 2,079 events.
  - `host-capability-inputs/`: the input each host capability the pages admit read at its root, in runs it accepted
    and in runs it refused, with each run's answer.
  - `newest-run/`: the 20 newest retained runs and the estate's catalogue, when a host capability's run was the
    newest.
  - `api-catalogue-host/`: the hosted-execution profile, run bf2465db's events, and run e59dd518's receipt and run.
  - `api-catalogue-circuits/`: run e59dd518's events. The publisher's circuit and the fixture's come from run
    bf2465db's events, under `api-catalogue-host/`.
- `evidence/2026-12-08/api-catalogue-engineering/`, read the same way, GET only:
  - `routes.json`: what api-staging answered on every engineering read's route. Each answered `404
    OPERATION_NOT_DECLARED`.
  - `estate-capability-ids.json`: the 862 capability IDs the estate's catalogue lists.

## Tests

- **Scene replays.** Each scene of both designs replays against the page's own step and ends where the design says:
  - Maintenance (`workbench/scenes.test.mjs`): troubleshoot, compose, ontology and mcp;
  - the API catalogue (`api-catalogue/scenes.test.mjs`): catalogue and retire.
- **Projections held to the evidence:**

  | Test | What it holds |
  | --- | --- |
  | `workbench/run-of.test.mjs` | run 321bffd5 and its circuits |
  | `workbench/mcp-of.test.mjs` | the MCP catalogue and the registry's stages |
  | `workbench/models-of.test.mjs` | the model roles and their providers |
  | `workbench/evidence-of.test.mjs` | the experience preview's figures |
  | `workbench/submission.test.mjs` | the change set Submit sends, and the estate's answers |
  | `workbench/admission.test.mjs` | each host capability admitted with its request whole |
  | `api-catalogue/catalogue-of.test.mjs` | the generations and the pointer |
  | `api-catalogue/host-of.test.mjs` | the host |
  | `api-catalogue/run-circuits.test.mjs` | the catalogue's own circuits |
  | `workbench/review-of.test.mjs` | the review |
  | `run-graphs.test.mjs` | the graph read |
- **Reading behind the page:**
  - `workbench/reads.test.mjs`: the reads' pace, and a read the person waits on first;
  - `workbench/estate-unread.test.mjs`: a chip whose circuit is not read;
  - the desktop's frame test: a read that reaches the host before the session is verified.
- **Shell and serving:**
  - `shell.test.mjs`;
  - the gateway and prepare tests;
  - the desktop's frame test, which now checks every address the navigation names.

## Verification

- **Parity, before deployment.** Both apps were recorded at `b271a2a`: the web image of this checkout on its own
  gateway against api-staging, and the desktop app from this checkout. Each held 125 of 125 cells, with reads only
  ([the recordings](../app-parity/README.md)).
- **The pages, locally against api-staging.** These were opened inside the shell with reads only; nothing was
  admitted:
  - In the estate on run 8de5b103 drew its 12 circuits. Its circuit `generate-executive-financial-report` opened
    in 140 s: the reads queue on the API host's two kernels.
  - The API catalogue drew its 27 generations from the receipts, with the pointer on `20@329cf3c8`, in about 13 s.
- **Deployed.** Release `618cc91` reached sidefx-web-staging, and its build's parity and page checks passed.
  - sidefx-web-staging was recorded at that release: 125 of 125 cells.
  - On staging each page drew with no error, no refused read and no request but a GET:

    | Page | Drawn in | What it drew |
    | --- | --- | --- |
    | The API catalogue | 16 s | the pointer `20@329cf3c8` from the newest receipts, the rest arriving as read |
    | Ontology review | 28 s | Run checks, with no review drawn |
    | MCP catalogue | 27 s | 277 tools from run abc4af4d, registry and servers not read yet |
    | In the estate | 21 s | the newest run, 533f4bae |
- **Release `6b95117`**, which says so, reached sidefx-web-staging and was recorded there: 125 of 125 cells.
  Ontology review drew in 27 s with no error.
- **Ontology review drew no review: the six kept were blank.** The six reviews kept for the person on staging are
  blank test keeps from 2026-12-06. None has findings, and none is in the form these checks lay out. The page said
  "No review kept yet", which was not true, so it now says how many are kept and that none is laid out. A review
  appears once the person's Run checks keeps one.
- **In the estate on run 8de5b103, reading behind the page, from this checkout against api-staging.** Reads only;
  nothing was admitted.

  | | Web (this checkout's gateway) | Desktop (first page of a launch) |
  | --- | --- | --- |
  | Stood, 12 chips each *not read yet* | 9.0 s | 10.0 s |
  | A queued chip opened, its circuit drawn | 21.9 s | 20.7 s |
  | All 12 details reads answered 200, each chip drawn with its outcome | 127 s | 118 s |
  | Errors, refused reads, requests but a GET | none | none |

  The API catalogue, Ontology review and MCP catalogue also stood as the desktop's first page, each with what it reads.
- **Release `84bb5a0`** reached sidefx-web-staging and was recorded there: 125 of 125 cells. The desktop from this
  checkout at `84bb5a0` also held 125 of 125. On staging, with reads only:
  - In the estate on run 8de5b103 stood in 11.2 s, with its 12 chips each *not read yet*. A queued chip opened in
    19.6 s. All 12 details reads answered 200, and each chip drew with its outcome by 128 s.
  - Each page drew with no error, no refused read and no request but a GET:

    | Page | Drawn in | Was | What it drew |
    | --- | --- | --- | --- |
    | The API catalogue | 13.6 s | 16 s | the pointer `20@329cf3c8`, from 4 publisher receipts |
    | Ontology review | 12.5 s | 27 s | Run checks, saying how many reviews are kept |
    | MCP catalogue | 16.7 s | 27 s | 277 tools from run abc4af4d |
    | In the estate | 12.7 s | 21 s | the newest run, 533f4bae |
- **Releases `2117fbc` to `35e3bfc`**, after the audit, each reached sidefx-web-staging, and each build's checks
  passed, the shell's parity among them. The desktop ran from this checkout (0.2.3), with the saved `sfx login`
  session. Reads only, unless named below:

  | What | Web (staging) | Desktop |
  | --- | --- | --- |
  | MCP catalogue's registry | 7 searches, 99 listings, 21 surfaces, 2 connections; analyses, scenarios and verification *not read yet* | the same |
  | The API catalogue's host | served by sfx-api at api-staging.sidefx.io; the store `active.json`, read every 10 s; 36 bootstrap capabilities; 45 governed writers; the proof 6 of 6 held in 43 s; installed providers *not read yet* | the same |
  | Its own circuits | `publish-host-capabilities`, 20 steps, opened in 13.4 s | `verify-capability-evolution`, 11 steps; `run-host-catalog-fixture`, 2 steps |
  | The experience preview's kept run | its output and events read behind the page, each answered 200 | — |
  | Errors, refused reads, requests but those named | none | none |

- **Admitted on the person's word in this verification.** Each run was one the page's own control admits; a check
  let through only that request:
  - **Submit**, with one change, a capability's intent, which the estate has no writer for. Run 8c92d832 was
    refused for the envelope, and the defect is above. After the repair, on staging, run 51f441f0 answered `HELD`:
    `ONTOLOGY_CHANGE_UNWRITABLE`, change set cs-0008, nothing applied. The change set drew it, and the change stayed
    in the tab, saying why. In the desktop, run 8162bf39 answered the same.
  - **Read again**, the publisher's read. Run 4f83d856 was refused for a command inside a command, and the defect
    is above. After the repair, run f6ffe530 on staging answered `READ`: no writes, the pointer's generation
    unchanged, on `329cf3c8`. In the desktop, run 8f8e577d answered `READ`.
  - Activate and Roll back move the pointer, and were not admitted. Their admission is the same command,
    held to the accepted runs by `workbench/admission.test.mjs`.
  - After Submit's runs, a host capability's run was the newest retained run. In the estate then stood on run
    533f4bae, the newest of an estate capability, in 13.6 s, and the desktop's first page stood with no error.

## The API catalogue's engineering, 2026-12-08

The API catalogue adopts the API catalogue maintenance design at `ed0ac6b0`, its revision of 2026-12-08. That
revision adds the **Engineering** row below the catalogue and six areas, each one level deeper:

- the estate's SQL objects, with the record's timeline;
- the identity database's SQL objects;
- the infrastructure's OpenTofu files;
- the credential references;
- the declarations;
- sfx-api's releases.

Each area has its own editors, steps and change set. The revision also adds the new-command templates, among them
*Author a declaration in the catalogue*, and the checks' `sql` and `infra` rules.

### What was built

- **The design's data and contracts**, merged with the platform's own words where they depart: `kinds`, `checks`,
  `surface` and `look`.
- **The command table**:
  - `data/commands.json` names every command the areas read and run;
  - `contracts/commands.schema.json` holds the table;
  - `contracts/engineering.schema.json` holds every request and answer.

  The design named some steps with capabilities that are already the estate's, or that do another thing. The table
  resolves each one, so that an ID means one thing in `POST /runs`. [The request](../request-api-catalogue-engineering-2026-12-08.md)
  says which, and why.
- **The design's modules adopted:** `js/engineering.js` (the model) and `js/areas.js` (the drawing and the step),
  with `app.js`, `canvas.js`, `lens.js` and `model.js` changed as the design changed them.
- **Two modules of the platform's own:**
  - `js/engineering-of.js` projects the reads into what the areas draw;
  - `js/engineering-runs.js` gives each step its command and request, and reads a run's answer.
- **The page** reads each area's reads behind the catalogue, one at a time. It reads an object whole when it is
  opened. It keeps the area in the address and the staged changes in the tab. It admits Preflight or Plan, Apply and
  Store on the person's word.
- **The workspace adapter** forwards the engineering reads, with each parameter validated
  (`clients/api/workspace.mjs` `engineeringRoute`).
- **The stylesheet** takes the design's styles for the areas, in `api-catalogue.css`.

### Where the platform departs from the design

| The design | The platform | Why |
| --- | --- | --- |
| Each area's data read from repositories and the design's own files | Each area's reads, from `data/commands.json`; drawn as their absence until they answer | The platform's only data dependency is the API host. No repository owns anything. |
| Runs simulated in the page | The command admitted on the person's word, its answer folded in through the same step | Ship nothing synthetic. The simulation remains for the scene replays only. |
| `kinds.json` `areas.capabilities` | `data/commands.json` | Several of the design's names are the estate's, or do another thing. |
| The credential's version simulated | `list-credential-references`'s version, or *Not in the vault* | Ship nothing synthetic. |
| The releases from the host's profile and sfx-api's history | `read-api-revisions` | No published read carried them. |
| Declarations as the workbench in a frame | A link to Maintenance, on the capability a step runs | Every page is drawn inside the one shell, and no page frames another. |
| A preflight's note, *Simulated in this design* | *As its run answered it* | It is the run's answer. |

### Tests

- `api-catalogue/engineering.test.mjs` holds:
  - the table against the areas, verbs, steps and needs, and every command against the contract's definitions;
  - command IDs against the estate's 862 IDs;
  - every read's route against what api-staging answered;
  - the adapter's forwards;
  - the design's data, answered by each read, against the read's contract, and projected back;
  - every request a scene's change sends, at each step;
  - a run's answer, and folding answers into the model;
  - each area unread and not published.
- `api-catalogue/scenes.test.mjs` replays all four of the design's scenes on that projection. Each ends where the
  design says.
- The design's bundle at `ed0ac6b0` (`design/api-catalogue.json.gz`) was regenerated by the design's own
  `bundle()`. Its inputs are unchanged at sfx-website `a7ad3068`.

### Verification

Release `980079c` reached sidefx-web-staging, and its build's checks passed. The desktop ran from this checkout at
`980079c`, with the saved `sfx login` session. Both opened `/circuit/api-catalogue` and each of its six areas.
Reads only: nothing was admitted.

| What | Web (staging) | Desktop |
| --- | --- | --- |
| The page stood, its Engineering row drawn | 12.5 s | 12.5 s |
| Every engineering read answered, after the catalogue's own circuits | 52.3 s | 58.9 s |
| Estate SQL, Identity SQL, Infrastructure, Credentials and Releases | Each chip *Not available yet* with its read; each area drew its absence: the command, `OPERATION_NOT_DECLARED` and what is drawn once it answers | the same |
| Declarations | *862 capabilities declared*; its area links to `/circuit/maintenance`, with no frame | the same |
| The engineering reads' routes | `sql/estate/objects`, `sql/estate/changes`, `sql/identity/objects`, `infrastructure/configuration`, `credentials` and `releases`, each answered `404 OPERATION_NOT_DECLARED` | the same |
| Each area's address | `?area=sql` and so on, and back to the catalogue by its crumb | the same |
| Errors, and requests but a GET | none | none |

## The API catalogue's SQL view, 2026-12-09

The API catalogue adopts the design's revision `8580dfd1`, "SQL now works like SSMS". It replaces the Estate SQL
area's own canvas with a **SQL** view, one click from the top bar anywhere. That view works the estate and the
identity database the way SSMS does:

- Object Explorer on the left: each database, its folders by kind, every object, filtered as you type. Enter opens the
  first match.
- Click an object and its whole source opens in a tab, scripted to change. A table opens a `SELECT TOP (1000)`.
- New query (Alt+N), the tab's database picker, Execute (F5, Ctrl+E or Alt+X) on what is open or selected, and Find
  and Replace.
- Results, Messages and the object's History under the editor.

### What was built

- **The design's data, merged with the platform's words:** `kinds.json` `sql` (folders, statement patterns, types,
  keywords), `look.json` `sql`, and `surface.json` `top.sql`, `viewbar.sql` and `sql`. The SQL area's retired words
  were removed. The contracts were changed to match (`kinds`, `look`, `surface` and `scene` schemas).
- **`js/sql.js`**, the design's module adopted as the platform's own. Its departures are in its header.
- **`app.js` and `areas.js`** changed as the design changed them. The SQL area's canvas, lens, editors and forms are
  gone. The area's chip opens the SQL view, and the top bar and the view bar carry **SQL**.
- **A new command** in `data/commands.json`: `execute-estate-sql`, with its request and answer in
  `contracts/engineering.schema.json`. [The request](../request-api-catalogue-engineering-2026-12-08.md#4-one-run-sqls-f5-admits-added-2026-12-09)
  asks sfx-api for it.
- **The page** keeps the view in the address (`?view=sql`, with `&db=identity` for the identity database). It reads an
  object's source when it is clicked, once. F5 admits `execute-estate-sql` on the person's word, and *Record what's
  installed* admits `record-estate-sql-object`. The keys are the design's: F5, Ctrl+E, Alt+X, Alt+N, Enter in the
  filter and Tab in the editor.
- **The stylesheet** takes the design's SQL styles in `api-catalogue.css`. Both clients serve `sql.js`
  (`web-assets.mjs`).

### Where the platform departs from the design

| The design | The platform | Why |
| --- | --- | --- |
| Object Explorer from the design's estate | From `read-estate-sql-inventory`; a database whose read has not answered is drawn as that absence (its command, code and why), never as empty folders | Ship nothing synthetic. |
| F5 simulated in the page | `execute-estate-sql` admitted with the tab split into its batches; its answer folded in through `applyChange`: messages, rows and each change read back by its digest | The design's simulation remains for the scene replays only. |
| An object's source from the design's files | `read-estate-sql-object` when it is clicked; a source that did not answer keeps the tab unread, saying why | No repository owns anything. |
| History from the design's record | `read-engineering-change-record`; until it answers, History says the record is not read | It is the record's answer or nothing. |
| A need's popup in the design's words | The command's own `does` from `data/commands.json` | One table says what each command does. |

### Tests

- `api-catalogue/scenes.test.mjs` replays the sql scene on the new view. F5 changes the object's digest, a
  rollback run restores the scripted source, and a created object stands as created. Recording clears the drift.
- `api-catalogue/engineering.test.mjs` holds:
  - the three `execute-estate-sql` requests and the one `record-estate-sql-object` request the sql scene sends, each
    to its contract, with the grant as its own batch and no GO line sent;
  - an execute answer folded in: the digest, the record's change, the grids with NULL, `Msg 208` as an error;
  - `execute-estate-sql` not published: the message says so, with what the backend must add, nothing changes, and the
    tab stays as typed;
  - nothing read: SQL opens from anywhere, and each database is drawn as its absence.
- The design's bundle at `8580dfd1` (`design/api-catalogue.json.gz`) was regenerated by the design's own `bundle()`.
  Its inputs are unchanged at sfx-website `ff6c21ed`.
- Every circuit test, the desktop frame test and the frontend build's checks pass, and both apps' recorded parity
  holds, 161 cells each.

### Verification

Release `17e040b` reached sidefx-web-staging, and its build's checks passed. The desktop ran from this checkout at
`17e040b`, with the saved `sfx login` session. Both opened the API catalogue, clicked **SQL**, opened a new query and
typed into it, chose the identity database, opened `?view=sql&db=identity` directly, and went back by the first
crumb. Reads only: F5 was not pressed, and nothing was admitted.

| What | Web (staging) | Desktop |
| --- | --- | --- |
| The catalogue stood, **SQL** in its top bar | 12.9 s | 20.4 s |
| **SQL** drew the view at once: the view bar's *The catalogue / Its circuit / Engineering / SQL*, its hint, Object Explorer and *Query 1* | at once | at once |
| Each database while its inventory was read | *Reading read-estate-sql-inventory…* | the same |
| Each database once read, after the catalogue's own circuits | 49.5 s: *Not available yet · read-estate-sql-inventory*, `OPERATION_NOT_DECLARED`, and that the objects are drawn once it answers; no folders | 58.8 s, the same |
| New query, typing, the database | *Query 2*, Execute enabled; `SELECT TOP (10) name FROM sys.objects;` kept whole; `?view=sql&db=identity` | the same |
| The address and the crumb | `?view=sql&db=identity` opened SQL; the first crumb went back to the catalogue | the same |
| The engineering reads | `sql/estate/objects`, `sql/estate/changes`, `sql/identity/objects`, `infrastructure/configuration`, `credentials` and `releases`, each `404 OPERATION_NOT_DECLARED` | the same |
| Errors, and requests but a GET | none but the six reads' 404s | the same |

At `09c6388`, the first key typed into the new query was lost in both apps. `17e040b` repairs it, as *Defects found
and repaired* says.

Object Explorer draws the objects once the catalogue's generation 25 is active. sfx-api `5acb2e8` built the four SQL
reads, and generation 25 is published but not yet activated. F5 executes once sfx-api publishes `execute-estate-sql`.

### F5 executes, 2026-12-09

Generation 25 was activated later that day; it served the four SQL reads and not `execute-estate-sql`, so F5 answered
`422 CAPABILITY_NOT_DECLARED` in both apps. `execute-estate-sql` was then declared from the page, as any command is:
no sfx-api code, builder or image release.

- **Declared** in the desktop app's API catalogue: *New command*, *Declare the steps*, `execute-estate-sql`, no
  route, callers *user*, response contract `execute-estate-sql-result.v1`, three steps as the published SQL reads
  have them. The form as entered is `evidence/2026-12-09/api-catalogue-engineering/execute-estate-sql.form.json`;
  its statement, readable, is `execute-estate-sql.sql` beside it.
  - `prepare`: the request for the declared `sql-database-reader`: `sfx-estate-database` or
    `sfx-identity-database`, the statement, and `{ database, batches }` as `@input`.
  - `read`: `generic-capability-invocation.v1`.
  - `answer`: the reader's one JSON value as `execute-estate-sql-result.v1`.
- **Published** as candidate `26@436bd6fc` by run `e879d734-3fa3-d2fd-e6f7-37e69734c901`, and **activated** by run
  `b035e95e-d21c-1b2f-53e4-ee56d5964898` (`activate-desktop.json`). Generation 26,
  `sha256:436bd6fcf36d9bff0e284594037f0f25251a0516cca3589d515ca74360ba5ba2`, serves 42 commands.

What the statement does with each batch, in order:

- A batch runs in its own transaction. SQL Server's error ends it: rolled back, answered `FAILED` with
  `Msg <number>, Level, State, Line` and the message. The batches after it still run, and the run answers
  `BATCH_FAILED`.
- A batch whose first result SQL Server describes before it runs answers its rows: at most 5,000 rows or
  1,000,000 characters a result, `truncated` beyond them. Other batches answer `(n rows affected)` or *Commands
  completed successfully.*
- A batch whose result SQL Server cannot describe before it runs, such as a SELECT from a temporary table the same
  batch creates, runs only if it returns no rows; if it does, it fails with Msg 213.
- PRINT and other informational messages are not carried: the reader answers one value.
- Every object a batch creates, alters or drops is read back after it. On the estate, each is kept in
  `model.engineering_change` as `owner-sql`, evidence `owner`, and answers its `changeId`. A row that cannot be kept
  is said on the batch's messages, and the change stands.
- It runs with the rights of `sql-database-reader`'s credential on each database.

Before the declaration was published, its statement was compiled and run once in a throwaway LocalDB database:
SELECTs, DDL, DML, an error and the estate's record. That database was then dropped.

| What | Desktop (`f05ce9d` build) | Web (staging, `f05ce9d`) |
| --- | --- | --- |
| `sidefx`, `model.capability`, F5 | run `f6b48f20`: 866 rows, 11 columns, in 34 s | 866 rows, in 29 s |
| `sfx-identity`, `identity.inference_model`, F5 | run `da604123`: 3 rows, 6 columns, in 26 s | 3 rows, in 22 s |
| Errors, and requests but a GET | none; two `POST /workspace/runs` | the same |

The desktop's steps are `evidence/2026-12-09/api-catalogue-engineering/f5-desktop.json`.

At `f0a2df1`, which corrects the not-published words, F5 answered the same in both apps:

- the desktop installed machine-wide from a clean export of the commit: 866 rows in 21 s, 3 rows in 20 s;
- staging's web release of the commit: 866 rows and 3 rows.

## SQL, the way SSMS works it, 2026-12-09

The API catalogue adopts the design's revision `d78f9548`, "SQL, the way SSMS works it", in both clients.

- **Running and cancelling:** while a query runs, Execute becomes a red square, the tab spins, and the status bar is
  striped and its clock runs. The square, or Alt+Break, cancels it.
- **Windows:** Object Explorer, Properties and Results each have a splitter and hide to a dock (F8, F4, Ctrl+R).
  The results maximize, Shift+Alt+Enter makes the workspace full screen, and Reset Window Layout puts the windows
  back. The layout is kept across reloads, on the device.
- **Grid:** cells, rows and columns are selected with Shift, Ctrl, a drag and the arrow keys, and columns are
  resized. Ctrl+C copies tab-separated values, and Ctrl+Shift+C copies them with their headers. A selection also
  copies as CSV or JSON. A result saves as CSV, text or JSON, and prints as text (Results to Text) or to a file
  (Results to File).
- **Editor:**
  - its own zoom slider, Ctrl+wheel and keys, and a separate grid zoom;
  - word wrap and line numbers;
  - comment and uncomment (Ctrl+K Ctrl+C, Ctrl+K Ctrl+U), indent and change case, all undoable;
  - Find and Replace with case, whole-word and regular expressions;
  - Go To Line, IntelliSense, F12 and Parse (Ctrl+F5).
- **Menus:** the menu bar, the toolbar and the right-click menus. Help › Keyboard Shortcuts lists every key.
- **Tabs:** dragged to reorder and closed with a middle click. Closing an unsaved or running tab asks first.
- **Status bar:** the query's state, its database, elapsed time, rows, line and column.

The workspace is shared (`live-circuit/circuit/sql/`): Run analysis opens it on the identity database. Sessions,
transactions, plans, Parse through `describe-sql-statement`, and the SQL agent are the workspace's, in both places.

### What was built

- **The design's modules, adopted as the platform's own.** `js/sql.js` (the state and the one step for SQL's
  commands) was rewritten from the design's. It is drawn by the new `js/sql-draw.js`. The new `js/sql-text.js` (the
  editor's text) and `js/sql-grid.js` (the grid) are adopted unchanged. `js/scene.js` is the design's.
- **The design's data, merged with the platform's words.** These are the design's `sql` sections at `d78f9548`:
  `kinds.json` (commands with their keys, menus, toolbar, right-click menus, formats and scripts), `look.json`
  (window sizes, zoom, clock) and `surface.json`. The platform keeps its own not-published words, and adds Parse's
  and Cancel's, the truncated result's, and *Not available yet* on the status bar. The `kinds`, `look` and `surface`
  contracts take them.
- **A new command:** `cancel-estate-sql` in `data/commands.json`, with its request and answer in
  `contracts/engineering.schema.json` and its done states in `js/engineering-runs.js`. The
  [request](../request-api-catalogue-engineering-2026-12-08.md#5-sqls-cancel-and-parse-added-2026-12-09) asks for it,
  and for a parse-only mode of `execute-estate-sql`.
- **`app.js`** draws SQL from `sql-draw.js`. The page's clock and the caret step without redrawing anything else.
  Full screen omits the top bar and the view bar.
- **The page** (`js/page.js`):
  - Keys: SQL's keys are `kinds.json` `sql.commands`, read before the shell's. A chord begins only with the focus
    in SQL, so Ctrl+K is still the shell's palette elsewhere.
  - Pointer: the splitters, column edges and grid selection, the right-click menus, tab drag and middle click, an
    object dragged into the editor, and Ctrl+wheel.
  - What a command asks of the page: the clipboard, a download, a file to open, an edit through the text box's own
    undo, a selection and a focus.
  - The clock, and the layout kept in `localStorage['sfx.api-catalogue.sql-ui']`.
- **The stylesheet** takes the design's SQL styles, scoped to the page's surface. Full screen covers the shell's bar,
  rail and status bar. Both clients serve the three new modules (`web-assets.mjs`).
- **The design's bundle** at `d78f9548` (`design/api-catalogue.json.gz`) was regenerated by the design's own
  `bundle()`. It holds five scenes, the new one being `ssms`.

### Where the platform departs from the design

| The design | The platform | Why |
| --- | --- | --- |
| A query's batches run on the page's clock, each in its own time | F5 admits `execute-estate-sql`. The run starts in the page at once, and the clock moves only its elapsed time. Its answer ends it and is folded in | Ship nothing synthetic. The design's simulation remains for the scene replays only. |
| Cancel stops the simulated run | The square admits `cancel-estate-sql` with the run's ID, once its admission has answered. Not published, the message says so and the query runs on to its end | Only the host can stop a run. |
| Parse compiles each batch in the page | Parse admits nothing, and says that `execute-estate-sql` does not compile without running yet | Today's `execute-estate-sql` would run the batches. |
| Closing a running tab ends its run | It admits `cancel-estate-sql`, and a toast says if the query runs on. An answer for a closed tab reads Object Explorer's inventories again | The run's changes are drawn where they stand. |
| Refresh redraws | Refresh reads the inventories and the record again | Object Explorer is what the reads answer. |
| A NULL drawn from the design's data | The answer's null, drawn as NULL; a result the answer cuts short says so over its grid | It is the answer's. |
| Object Explorer, History and a need's popup | As before: an unread inventory or record drawn as its absence, and a command's own `does` | See the section above. |

### Tests

- `api-catalogue/scenes.test.mjs` replays all five scenes. The new `ssms` scene's checks are the design's own:
  - Execute is the square while the query runs, and cancels it with its need;
  - Shift selects five whole rows, and they copy with headers and save whole as CSV;
  - Results to Text prints as text, Reset Window Layout restores the layout, and Script as Execute opens its EXEC.
- `api-catalogue/engineering.test.mjs` follows F5 live:
  - `{ exec, live }`, the clock moving nothing, and `{ executed }` folding the answer in, with a NULL kept as null;
  - an unpublished `execute-estate-sql`, drawn as *Not available yet* on the status bar;
  - the square's `cancel-estate-sql` request held to its contract, unpublished and sent;
  - Parse sending nothing.
- Every circuit test and the frontend build's checks pass.

### Verification

Release `4b634c1` reached sidefx-web-staging. The desktop ran from this checkout, and then installed machine-wide from
a clean export of `4b634c1`. Each used the saved `sfx login` session against api-staging. Their steps are
`evidence/2026-12-09/api-catalogue-engineering/ssms-desktop.json`, `ssms-web.json` and `ssms-installed.json`.
Every query run was a read: a SELECT and a WAITFOR.

| What | Web (staging, `4b634c1`) | Desktop (installed, `4b634c1`) |
| --- | --- | --- |
| The menu bar (File, Edit, View, Query, Results, Window, Help), the toolbar and the status bar | drawn at once | the same |
| F8, F4 | hide Object Explorer and Properties to their docks, and bring them back | the same |
| Ctrl+K Ctrl+C, then Ctrl+Z | the selection commented, then put back; the shell's palette stayed shut | the same |
| Ctrl+F5 | *Parse is not available yet*; nothing sent | the same |
| F5 on `SELECT TOP (5) …` | the square, the spinning tab and the striped status bar at once; the clock one second a second; *Query executed successfully*, 5 rows, in 29 s | the same, in 22 s |
| A click, then Shift+click | 6 cells selected; a right-click opened the grid's menu, and Escape closed it | the same |
| Save as CSV | `Query 2.csv` downloaded | `Query 2.csv` saved |
| Ctrl+R | the results hidden, and the page not reloaded | the same: the app's own Reload key did not reload |
| Ctrl+Shift+., then Ctrl+0 | the editor's zoom 110%, then 100%; the page's zoom unchanged | the same: the app's own zoom unchanged |
| Shift+Alt+Enter, then Escape | the workspace over the whole window, then back | the same |
| Help › Keyboard Shortcuts | the list opened | the same |
| A reload | the layout kept | the same |
| The square on `WAITFOR DELAY '00:00:12'` | `cancel-estate-sql` answered `422 CAPABILITY_NOT_DECLARED`: *cancel-estate-sql is not available yet*, marked *Not published yet*; the query ran on and ended | the same |
| Errors, and requests but a GET | only reads the host does not publish yet (404) and the cancel's 422; three `POST /workspace/runs` | the same |

The desktop run from this checkout before the commit answered the same, F5 in 40 s.

## Google Cloud, narrow and deep, 2026-12-09

The API catalogue adopts the design's revision `e534a699`, "Google Cloud, narrow and deep", in both clients.
Google Cloud, the platform sfx-api runs on, is a tab of its own (`?area=gcp`), drawn on one canvas:

- **Tiers:** each tier's settings, Pods (each kernel a tick) and cost, with the findings they raise.
- **Classes and stages:** the nine classes of service against their objectives, and the stages to 10K users.
- **The load test:** each declared load as it measured.
- **Commands:** what each change and read calls.
- **OpenTofu:** the configuration's files, one level under Google Cloud.

A tier is changed as a file is: its editor, then Plan, then Apply the plan reviewed. Run the load test plays the
declared loads. Pictures stand in for glyphs: a product's logo, an estate provider's emblem, the language of each
kernel.

### What was built

- **The design's modules, adopted as the platform's own.**
  - `js/gcp.js` holds the state, the findings, the Pods, the cost and the load model.
  - `js/gcp-draw.js` draws the canvas, the lens, the editors and the popups.
  - `js/art.js` draws the pictures.
  - `app.js`, `areas.js`, `canvas.js`, `lens.js`, `sql.js`, `sql-draw.js` and `engineering.js` were merged three
    ways with the platform's, keeping its unread and live handling.
- **The design's data.**
  - `data/scale.json` (the strategy: tiers, settings, rules, classes, stages and the load model) and `data/art.json`
    (24 pictures, each file under `art/` checked against its SHA-256) are new documents, with their contracts.
  - `kinds.json`, `look.json` and `surface.json` take the design's Google Cloud sections. Their contracts take them
    too, and so does the scene contract.
- **Six commands** in `data/commands.json`, with their contracts in `contracts/engineering.schema.json`:
  - the reads `read-gcp-platform`, `read-gcp-cost` and `read-service-levels`;
  - the runs `plan-gke-workload`, `apply-gke-workload-plan` and `run-declared-load-test`.

  The infrastructure pair also takes a tier's change. The
  [request](../request-api-catalogue-engineering-2026-12-08.md#6-google-cloud-added-2026-12-09) names each.
- **What Google Cloud runs** is `read-gcp-platform`'s answer (`js/engineering-of.js`, `platform`). The workspace
  adapter forwards the three reads (`clients/api/workspace.mjs`). The areas are read in order, each followed by those
  within it, so OpenTofu's read is still sent.
- **The page** (`js/page.js`):
  - Plan and Run the load test admit their commands (`js/engineering-runs.js` `requestOf`, `loadRequestOf`), and
    the platform is read again after an apply.
  - A row's icons open their popups above them.
- **The stylesheet** takes the design's Google Cloud and picture styles, scoped to the page's surface.
- **Serving:** both clients serve the three new modules and every picture (`web-assets.mjs`). The image carries
  `art.json` beside the server (`deploy/frontend/prepare.mjs`).
- **The design's bundle** at `e534a699` (`design/api-catalogue.json.gz`) was regenerated from a clean export of
  that revision. It holds six scenes, the new one being `scale`.

### Where the platform departs from the design

| The design | The platform | Why |
| --- | --- | --- |
| Plan, Apply and the load test run in the page | Each admits its command. Plan sends each setting that changes; Apply sends the plan's SHA-256; the load test sends the cost and the loads. Their answers are folded in (`planRun`, `applyScale`, `loadTest` with `ran`) | Ship nothing synthetic. The design's simulation remains for the scene replays only. |
| `data/platform.json`, read from sfx-api's files | `read-gcp-platform`'s answer. Until it answers 200, the tab is drawn as its absence: its command, its code and why | What a client shows is the API's projection. |
| `plan-infrastructure` and `apply-infrastructure-plan` | `plan-infrastructure-change` and `apply-infrastructure-change`, which take a tier's change as well as a file's | The table's commands, not new names for one thing. |
| `publish-host-capabilities` among Google Cloud's commands | Not among them | It publishes the catalogue and changes nothing in Google Cloud. |
| A command's status from the design's capability list | From `data/commands.json` and what the active generation serves | One table of commands. |
| The provisioning tiers plan through OpenTofu, the scaling tiers through a dry run | The same, each by the commands its verb's steps name | The steps the person sees are the commands called. |
| A tier with nothing changed plans an empty plan | Nothing is sent; a toast says nothing changes | A plan request names at least one change. |

### Tests

- `api-catalogue/scenes.test.mjs` replays all six scenes. The new `scale` scene's checks are the design's own:
  - every change it stages is applied from its own plan;
  - no finding stands, and stage 4's exit holds;
  - the proposed cost needs fewer Pods than today's at 10K users.
- `api-catalogue/engineering.test.mjs`:
  - holds every command called and listed once;
  - holds the three reads to the retained route evidence
    (`evidence/2026-12-09/api-catalogue-gcp/routes.json`, `404 OPERATION_NOT_DECLARED`);
  - holds the design's platform, as `read-gcp-platform` would answer it, to `gcp-platform.v1`;
  - checks that the adapter forwards each read;
  - draws the tab as its absence while nothing is published.
- Every circuit and API client test, and the frontend build's checks, pass.

### Verification

Release `c696717` reached sidefx-web-staging (its `x-sfx-frontend-revision`). The desktop ran from this checkout at
the same commit. Each used the saved `sfx login` session against api-staging, and nothing was admitted. Their steps
are `evidence/2026-12-09/api-catalogue-gcp/gcp-web.json` and `gcp-desktop.json`.

| What | Web (staging, `c696717`) | Desktop (this checkout, `c696717`) |
| --- | --- | --- |
| The view bar | *Google Cloud* between Engineering and SQL | the same |
| The catalogue's pictures | the host's and the Engineering row's logos and emblems, 16 files, each 200 | the same |
| The Engineering row's Google Cloud chip | *Not available yet · read-gcp-platform* | the same |
| Google Cloud (`?area=gcp`) | *read-gcp-platform answered OPERATION_NOT_DECLARED. Google Cloud is drawn once it answers.* | the same |
| Its lens | the ten commands it calls, each with its status | the same |
| OpenTofu (`?area=infrastructure`) | its read still sent, and drawn as *read-infrastructure-configuration answered OPERATION_NOT_DECLARED* | the same on the first load; on the second, every read the page sent answered 502 at that moment, the catalogue's run outputs and the SQL inventories too, and OpenTofu said *answered HTTP_502* |
| Errors | only the two unpublished reads' 404s | the same, and the 502s above |

## Estimate, consumers and foundations, 2026-12-10

The API catalogue adopts four design revisions in both clients: `d381567f`, `6fb8ea7b`, `839382b3` and `b7a9d7ba`. The
integration plan, sfx-website commit `f0ba1357`, governs them. They add:

- **The Estimate** under Google Cloud (`?area=estimate`): the month today and as the person changes it, line by line,
  scaled down beside scaled up.
- **Google's prices**, read through `read-gcp-sku-prices` once the active generation serves `estimate-gcp-cost`.
- **The Consumers view** (`?consumer=coding-agent`): the coding agent's 13 use cases and its 38 needs, in five lanes,
  by how each need is made.
- **Code and JSON in colour**, drawn by the coding agent's own module.
- **Foundations in a generation.**
- **Fourteen scenes.**

### What was built

- **The design's data and contracts.**
  - `data/consumers/coding-agent.json` is the consumer, with its contract `contracts/consumer.schema.json`, listed in
    `registry.json`. The registry's file pattern admits one folder.
  - The kinds, look, surface, scale and scene contracts and their data take the design's estimate and consumer
    sections.
  - `scale.json`'s bill names the currency its prices are read in.
- **`read-gcp-sku-prices`** is in `data/commands.json`. Its request and answer are in
  `contracts/engineering.schema.json`. A served command, `estimate-gcp-cost`, is the capability it waits for.
  - The page sends it once the estimate is open and the capability is served. It asks for the platform's region, the
    bill's currency, and each service the bill's prices name (`js/engineering-of.js` `pricesRequestOf`, `pricesPathOf`).
  - The workspace adapter forwards those parameters, and refuses any other (`clients/api/workspace.mjs`).
  - The [request](../request-api-catalogue-engineering-2026-12-08.md) asks for it.
- **The estimate** (`js/bill.js`, `js/estimate-draw.js`): each line of the bill is priced for today and for the
  estimate.
  - A price with a SKU takes the read's price. One the answer lacks stays as declared and says so.
  - Until `read-gcp-platform` answers, the estimate is drawn as its absence.
- **Consumers** (`js/consumer.js`): each need's status is read, never assumed.
  - A command or a foundation: from the active catalogue.
  - A store: from its database's inventory.
  - An authored capability: from the estate's catalogue.
  - A need whose read has not answered is *not read yet*, and counts as not served.

  Make it opens the need's editor:
  - the New command editor, filled from the data with its fixtures. On the live catalogue each fixture also asks for
    its expected answer beneath it, and OK waits until every one is a JSON object;
  - the foundation editor;
  - SQL with the store's whole script, which F5 runs as any query.

  Author it opens the author editor. Its OK admits `author-capability` with the declaration whole and no expected
  digest. The answer is folded in by the template's variants, and the estate's catalogue is then read again.
  - *Open in the coding agent* opens the consumer's place in the shell's navigation.
- **Foundations** (`js/model.js`, `js/lens.js`, `js/publication.js`): a foundation made is staged beside the changes
  (`found`, kept with them in `sessionStorage`).
  - The publisher carries foundations once the active manifest has a `foundations` member. Then every publication
    names them, an empty list when none is staged. The receipt must name each at its digest. The candidate is checked
    against the manifest the request asks for: the active manifest's foundations, then those staged, each by its ID
    and digest.
  - Until then, they wait in Changes saying so. Publish publishes the commands and leaves them staged, and a change
    set of foundations alone keeps Publish disabled.
  - **Departs from the product contract since 2026-12-10.** The API host is a stable surface, and the publisher is
    never changed to carry foundations ([the rule](../sla/product-contract.md#architecture-components-and-vocabulary)).
    The active manifest will never have a `foundations` member, so this staging waits forever. Each foundation is
    made by the declarations that realize what it adds, and the page is to draw it that way.
- **Code in colour:** the catalogue imports `agent/js/syntax.js`. The stylesheet takes the design's estimate, consumer
  and code rules, scoped to the page, in both themes. It also takes the editor's line and role rules, as the agent
  page carries them.
- **The SQL view** moved to `live-circuit/circuit/sql/`, the API catalogue's one SQL workspace, which Run analysis
  shares. The catalogue imports it from there. The frontend's push paths name the folder.
- **Serving:** both clients serve `bill.js`, `estimate-draw.js` and `consumer.js` (`web-assets.mjs`).
- **The design's bundle** at `b7a9d7ba` (`design/api-catalogue.json.gz`) was regenerated from a clean export of that
  revision, for the scene replays.

### Where the platform departs from the design

| The design | The platform | Why |
| --- | --- | --- |
| Each price assumed until the commands are activated, then marked as read | Google's prices read through `read-gcp-sku-prices` when the active generation serves `estimate-gcp-cost`, each price from the answer | Ship nothing synthetic: a price is read or said to be assumed |
| Today's configuration from `data/platform.json` | `read-gcp-platform`'s answer; the estimate drawn as its absence until it answers | What a client shows is the API's projection |
| The consumer's use cases and needs read from two other designs | Resolved whole into the platform's consumer document at adoption | No repository owns anything; the platform reads nothing of sfx-website |
| **Open in the coding agent** opens the coding agent's design at the step | It opens the consumer's `place` at its address in the shell's navigation | The coding agent is the platform's own place |
| A fixture's *From the coding agent's example* links to that step | The same words, with no link | No URL to sfx-website |
| A status from the design's state | From the reads above, with *not read yet* for a read that has not answered | Unknown stays unknown |
| A foundation published and activated in the page | Published once the publisher carries foundations. Withdrawn 2026-12-10: the publisher is never changed, and each foundation is made by the declarations that realize it | The API host is a stable surface ([product contract](../sla/product-contract.md#architecture-components-and-vocabulary)) |
| An authored capability stored by the simulation | `author-capability` admitted, its answer folded in, and the estate's catalogue read again | Ship nothing synthetic |
| A command from the `author-declaration` template composed by the page | On the live catalogue, declared through the step form, filled from the template's own steps; the person can change any of it | The publisher takes a command by its steps, or by a target's request and answer |
| A made command's fixture is its input and the outcome it ends at | On the live catalogue each fixture also takes its expected answer, beneath it, and the command stages only once every one is given | The publisher holds every fixture to the whole answer it declares, as it holds every command's; the answer is the person's word, as Add fixture takes it |

### A made command's fixtures

The design's plan stages a made command with its fixtures, then publishes and activates it as every command is. The
live publisher holds every fixture to the whole answer it declares. Generation 38's receipt (run `641706ee`) shows
each fixture's answer and `passed` beside it. A fixture that declares no answer is refused with
`HOST_CATALOG_FIXTURE_INVALID`. The consumer document gives each fixture its input and the beat it comes from, so the
answer is the person's word, as Add fixture takes it on the live catalogue. Before `6505b72` a made command staged
without its answers and Publish refused it.

### Tests

- `api-catalogue/scenes.test.mjs` replays the scenes: the original six, and the estimate, scaled up, scaled down, real
  prices and the consumer scenes.
- `api-catalogue/consumer.test.mjs` is new. It holds every consumer the registry lists, whichever it is:
  - each need has one make; every beat a need or a fixture comes from is one of its use cases'; every lane is a way a
    make is made;
  - every command calls what the estate, the catalogue or the consumer has, from one of the catalogue's templates, and
    its fixtures end at that template's variants;
  - a foundation adds to a contract the consumer names; a store's script parses and creates every object it names
    (`sql/sql-text.js`); an authored capability comes after makes the consumer has;
  - every command the consumer's place sends is one of its command makes;
  - the statuses: with nothing read, on generation 25's catalogue, staged, and as staging answered
    (`evidence/2026-12-10/api-catalogue-consumers/reads.json.gz`);
  - on the live catalogue, a command made asks for each fixture's expected answer and stages nothing until each is
    given; once given, Publish's payload carries each fixture whole, its input and its answer.
- `api-catalogue/engineering.test.mjs` adds:
  - `read-gcp-sku-prices`'s route, request and answer held to their contracts, with its parameters drawn from the
    bill's prices, and held to the retained route (`evidence/2026-12-10/api-catalogue-estimate/routes.json`,
    `404 OPERATION_NOT_DECLARED`);
  - the adapter forwarding it, and refusing anything else;
  - the estimate drawn as `read-gcp-platform`'s absence;
  - every price kept as declared while the price read is not published;
  - `author-capability`'s request held to its template's, and its four answers folded in;
  - a publication with staged foundations, on an active manifest with and without `foundations`.
- The tests build each generation from the publisher's receipts, as the page does. A receipt does not carry a
  generation's commands. Read as a list, they threw in `statusOf`, and on staging the catalogue drew nothing. That
  was found walking the web image, and repaired in `6d23f30`.

### Verification

Both clients ran from this checkout at `6d23f30` against api-staging, signed in with the saved `sfx login` session:

- the web image, on its own gateway at a local origin;
- the desktop app.

Staging answered generation 38 (50 commands, no `foundations` member). Nothing was admitted, and neither client sent a
request other than a GET. The steps are `evidence/2026-12-10/api-catalogue-consumers/consumers-web.json` and
`consumers-desktop.json`.

| What | Web (this checkout's image, `6d23f30`) | Desktop (this checkout, `6d23f30`) |
| --- | --- | --- |
| `?consumer=coding-agent` | 13 use cases, none ready; 12 of 38 needs served (10 commands, 2 its own), 26 open | the same |
| A use case selected | the needs it relies on lit (6 for the first) | the same |
| An open command need's Make it (`author-capability`) | the New command editor from its template's own steps, its code in colour, OK enabled; Cancel closes it | the same |
| An open foundation's Make it | the foundation editor, its addition in colour; Cancel closes it | the same |
| A served need | no Make it | the same |
| The authored capability | Author it disabled until the makes it comes after are served | the same |
| Open in the coding agent | `/circuit/agent` | the same |
| The estimate (`?area=estimate`) | *read-gcp-platform answered OPERATION_NOT_DECLARED. Google Cloud is drawn once it answers.* | the same |
| Errors | only the unpublished reads' 404s | the same |

The frontend deploy of `6d23f30` passed the publication check, then stopped at shell parity on the run-analysis
recordings. The deploy of `4892092` passed, and staging serves it.

At `6505b72` both clients were walked again the same way: `answers-web.json` and `answers-desktop.json`, beside the
first walk. Uncommitted agent page files from other work were in the tree, so each record marks its commit as
uncommitted; the catalogue's files were as committed. Nothing was admitted or staged, and neither client sent a request other than a GET.

| What | Web (this checkout's image, `6505b72`) | Desktop (this checkout, `6505b72`) |
| --- | --- | --- |
| `author-capability`'s Make it | an expected answer field for each of its 2 fixtures, beneath it; OK disabled | the same |
| Each answer given as a JSON object | OK enabled, each answer kept as typed; Cancel closes it | the same |
| Everything else in the first walk | as before | the same |

## Every command with a fixture, 2026-12-10

The person asked that every command in the API catalogue have a fixture. Generation 38 (`38@4612cda8`) had 4 of 50.
Each round was done through the page: Add a fixture, *Revise its steps* where a command's answer could not hold a
fixture, Publish, Activate. The page was driven in the desktop app by Playwright (scratch `stage-fixtures.mjs`).
After three rounds, 48 of 50 commands have a fixture. The two numpy commands cannot run on the Python
kernel, so they have none (below).

### What a fixture holds

At activation the publisher runs each fixture as a generic invocation under the candidate. A fixture passes only
when its run completes and the answer deep-equals the fixture's expected answer. A failure refuses the activation
with `HOST_CATALOG_FIXTURE_FAILED`, and the receipt lists each fixture's answer and `passed`. A fixture therefore needs
an answer that is the same every time and changes nothing. That rules out timestamps, run IDs, writes and model asks.
The fixtures given use:

- a made-up principal;
- an unknown ID, answered `NOT_FOUND`;
- a cursor past the end;
- a request the command refuses by value.

Since 2026-12-11 the last three prove only a refusal or an absence. A fixture proves a command only when it ends in the
command's success on the kernel, with its data mocked
([Fixtures that end in a success](#fixtures-that-end-in-a-success-2026-12-11)).

The page takes only a JSON object as an expected answer, and it only appends fixtures; it cannot replace or remove one.

### What was built

- **Revise its steps replaces only the steps** (`f68c9ae`, `js/declaration.js` `revisedOf`, `stepsOf`). Before, it
  rebuilt the whole document as the page builds a new command. It was offered only where that rebuild matched the
  stored document byte for byte: 20 of generation 39's 50 commands.
  - It now replaces each scenario's operations and the port bindings its steps use. Contracts, scenarios, edge groups,
    a binding no step uses, and the members of each kept operation and binding stand as stored.
  - The command's own closure rows take the digest of the graph it now declares, as the publisher computes it (sfx-api
    `tools/stage-host-catalog.py`).
  - A for-each step is `{ name, kind, configuration }`, its configuration the operation's own members. A command of
    several scenarios names each step's `scenario`.
  - All 50 of generation 39's commands read back exactly, so Revise is offered for every one.
- **`invokesOf`** names only rows that are not the command's own.
- **The steps editor's words** say how a for-each step and a scenario are given (`data/surface.json`).

### The rounds

| Round | Generation | Publish | Activate | Fixtures passed | Commands with a fixture |
| --- | --- | --- | --- | --- | --- |
| 1 | `39@831be586` | `70af8095` | `0fc277f4` | 51 of 51 | 41 |
| 2 | `40@e743bb75` | `d8dc5ea3` | `3a4eafab` | 55 of 55 | 45 |
| 3 | `41@e6a820d1` | `95e9ce33` | `ac2f9378` | 60 of 60 | 48 |

- **Round 1** added 41 fixtures to 37 commands and revised none.
- **Round 2** revised four commands so that their answers could hold a fixture:
  - `parse-python-syntax` and `parse-node-syntax` answer `source-syntax.v1` as the object it declares, with the tree
    under `tree`. Before, they answered the bare tree, an array.
  - `read-code-into-circuit` reads `result.tree` accordingly.
  - `execute-estate-sql`'s refusal names no instant and no database it does not serve (`84d76b0`).

  It added fixtures to those three commands that answer and to `read-api-estate-scopes`. The `read-code-into-circuit`
  proof held afterwards:
  - `add.py` was KEPT with the same 4 constructs from `cpython-ast@3.12` as before (run `45d3017a`; baseline
    `c65246f8`). Only the model's words and the IDs differ.
  - `add.mjs` was KEPT with 4 constructs from `typescript@5.9.3` (run `9f5925bd`).
- **Round 3** revised the three ontology reads with the new Revise. Each now checks its request before reading the
  estate, and refuses an invalid one by value. Its `prepare` sends a one-row SQL echo in place of the read, and its
  `answer` returns the refusal.
  - `read-ontology-declaration` refuses a request without a `capabilityId` of at least one character, as its own
    request contract requires: `ONTOLOGY_DECLARATION_REQUEST_INVALID`. Its fixtures are `{}` and `{ "capabilityId": "" }`.
    Before, every answer, `NOT_FOUND` included, carried `readAt`.
  - `list-ontology-declarations` lists every declaration and takes no selection. A request naming one is refused, not
    ignored: `ONTOLOGY_DECLARATIONS_SELECTION_UNSUPPORTED`. Its route sends `{}`.
  - `read-ontology-topology` takes the estate read's own limits, 500 and 2000 when not given. A limit that is not a
    whole number above zero is refused: `TOPOLOGY_LIMIT_INVALID`. The estate read fails the run on such a limit
    (run `8631e79f`). Its route sends `{}`.
  - Each still reads what it read before, on the requests its routes send:
    - `read-ontology-declaration` on `list-capabilities`: READ, 45 sets (run `da3e67a5`);
    - `read-ontology-topology` on `{}`: READ at 500 and 2000 (run `2e47a755`), and at 5 and 10 when given them
      (run `6225ec1c`);
    - `list-ontology-declarations` on `{}`: all 866 entries (run `93d29fa7`).

### The two numpy commands

`deliver-numpy-package` and `describe-numbers-numpy` cannot run on staging, so no fixture can hold.

- The Python kernel refuses every filesystem write after it starts (sda-line-main
  `languages/python/src/scenario_kernel/kernel/bootstrap/process_isolation.py`).
- It imports a declared external dependency only when that dependency is installed in its image and admitted by the
  plan (`adapters/load_memory_scenario.py`).
- `describe-numbers-numpy`'s numpy provider writes, so its run fails `FILESYSTEM_WRITES_MUST_BE_DISABLED` (run
  `497fbe1a`).
- `deliver-numpy-package` ships numpy's wheel into a run, which that kernel does not take. Its run failed
  `PROVIDER_LANGUAGE_UNAVAILABLE` (`54781daf`).

The gap is that nothing defines when a declared dependency becomes loadable in the kernel:

- the estate declares `python-numpy-v1` and holds its wheel;
- sfx-api's hosted profile (`contracts/sfx-api-hosted-csharp.v1.profile.json`) declares that its Python takes
  `cp312` manylinux wheels;
- the kernel admits only the dependencies its own source lists (`python-mechanic-registry.authority.v1.json`,
  `admittedExternalDependencies`, empty).

Installing numpy in the kernel image would be a kernel implementation change for an estate variation, which
[boundary independence](../sla/product-contract.md) excludes. Retiring `deliver-numpy-package` would settle the path
before a rule does. Neither is the resolution. The kernel has to realize a declared dependency from the estate without
a per-library change and without a write inside a run.

### Findings

- Direct admission accepts any `principalId` in a request. A caller can read another principal's reviews and change
  sets.
- `read-api-estate-scopes`'s fixture holds the estate's published model, `estate:34`. When the estate publishes
  another, the fixture fails and refuses activation until it is replaced. The page cannot replace a fixture.
- The content fixtures use fixed `requestExecutionId`s. If a run dies partway, that key stays in use on its kernel for
  195 s.

### Tests

`api-catalogue/publication.test.mjs` holds generation 39's active read
(`evidence/2026-12-10/api-catalogue-fixtures/active-39.json.gz`):

- every one of its commands is offered to revise, and its steps read back to its stored document exactly;
- a revision of `read-ontology-declaration`'s answer changes that binding and the digest only. Its request contract
  and its lack of edge groups stand;
- in `read-api-estate-scopes`, a step added gets its operation and binding; the binding no step uses stands where it
  was; removed again, the graph is as it was;
- `list-ontology-reviews` is revised scenario by scenario, and its for-each step is given by kind. The page refuses an
  unknown scenario, a scenario left with no step, a step with both a platform and a kind or with neither, the kind
  `invoke-port`, and a name given twice;
- a command whose steps do not read back exactly is not offered to revise.

All 96 API catalogue tests pass.

### Verification

- **Web:** sidefx-web-staging at release `f68c9ae`, signed in with the saved `sfx login` session. *Revise its steps*
  is offered for `list-ontology-reviews`, `read-api-estate-scopes` and `keep-agent-attachment`, which the old page did
  not offer. Each editor shows the steps with their scenario and kind. Nothing was sent but GETs.
- **Desktop:** this checkout's desktop (`SFX_FROM_SOURCE=1`, `f68c9ae`). Round 3's three revisions were made there, and
  the page staged each with no alert. The installed desktop (`ebbd2c2`) predates both this Revise and `invokes`.
- **Evidence:** in `evidence/2026-12-10/api-catalogue-fixtures/`, for each round:
  - the plan;
  - the page's steps (`round-N-steps.log`);
  - the activation receipt.

  Also there: the proofs and the probes named above.

## JSON in colour as it's typed, 2026-12-10

The API catalogue adopts decision 8 of the integration plan at sfx-website revision `d582dc9d`, "Code in colour", in
both clients. The owner, 2026-12-10: "All components that accept JSON needs to ensure the JSON is displayed with the
right CSS colors."

### What was built

- **The coding agent's module** (`agent/js/syntax.js`) takes the design's `editOf` and `paintOf` as they are. They
  take the platform's profiles (`L`), where the design passes its bundle.
  - `editOf` draws a field that takes code. Its text is drawn in the language's colours, with the indentation guides,
    under the field itself, and the field's own glyphs are clear. The two share one font, one tab stop and one
    wrapping, so each character sits on its own colour. The caret, the selection and the value stay the field's.
  - The page draws itself again on each key through its morph, which changes only the colours under the field.
  - `paintOf` colours a text inside a frame a page draws itself. The catalogue does not use it yet.
- **Maintenance's `input`** (`workbench/js/lens.js`) takes `lang` and the profiles `L`, as the design's does. Such a
  field is drawn with `editOf`: 5 rows for an area and 1 for a value, growing with its text. Maintenance's own fields
  are unchanged.
- **Every catalogue field that takes JSON** is drawn this way (`api-catalogue/js/lens.js` `jsonIn`):
  - a fixture's input, and on the live catalogue its expected answer;
  - in *Revise its steps*, the steps and the commands it invokes;
  - a new command's route inputs, its request and answer (SEJ, written in JSON), its steps and what it invokes;
  - a consumer's made command: each fixture's expected answer (`js/consumer.js`).
- **`api-catalogue.css`** takes the field's `.ca-edit` rules and sets the palette under the field (`.ca-edit-paint`)
  in both themes. It also names the code font (`--mono`) for `.ca-code`, `.ca-json`, `.ca-edit` and a fixture's
  outcome (`.cn-out`). The page's look defines no `--mono`, so the catalogue's JSON blocks and values were drawn in
  the page's sans font.

### Where the platform departs from the design

| The design | The platform | Why |
| --- | --- | --- |
| Only a fixture's input takes JSON in colour | Every field the catalogue draws that takes JSON or SEJ | The live catalogue's other JSON fields are the platform's own: the expected answer, the steps, what a command invokes, its route inputs, request and answer. The owner's rule covers each one |
| `editOf(D, 'json', …)`, with the language named | `jsonIn(D)`: the profile every value is drawn in (`languages.json` `values`) | No language is named in code (`agent/js/syntax.js`) |
| The code font for `.ca-code`, `.ca-json` and `.ca-edit` | Also for `.cn-out` | The same missing font, on the same row as a fixture's JSON |

### Tests

- `agent/syntax.test.mjs`: a field's colours say its text exactly, half-typed JSON included. They keep the field's
  attributes, break no line of their own, and a last line with nothing on it keeps its height. `paintOf` does the same
  in a frame.
- `api-catalogue/code-in-colour.test.mjs`, on the live catalogue of generation 25's retained publication:
  - every field the editors draw whose word or example names JSON or SEJ is in colour, and no other is (eight kinds
    of field, in six editors);
  - a field's colours follow what is typed;
  - the stylesheet gives every part such a field draws its rule and a code font, and the palette its colours read
    in both themes. Run against the stylesheet before this change, these two tests fail.

All 294 tests of the coding agent, the API catalogue and Maintenance pass, with the shell's 241 and the frontend's 23.

### Verification

- **Desktop:** this checkout's desktop, run from source and signed in with the saved `sfx login` session.
  `read-api-estate-scopes` had *Add fixture* opened and JSON typed into its input.
  - The colours said the field's text exactly. The field and its colours shared one font (JetBrains Mono,
    12.5px on 20px lines), padding, tab stop and box (944×138).
  - The field's own glyphs were clear and its caret was the theme's ink. With those glyphs made red, each sat on its
    coloured one.
  - Properties, strings, literals and punctuation each had their own colour, with the light theme's values in light.
  - In Consumers, a fixture's JSON and its outcome were in the code font.
  - Nothing was sent but GETs.
- **Web:** sidefx-web-staging at release `6d60f6d`, signed in with the same session, with the same steps in each
  theme. The results matched the desktop's exactly: the same text, font, box (944×138) and overlay, with the dark and
  light role colours. The frontend deploy (run 48685166797) succeeded. Nothing was sent but GETs, and the page raised
  no error.

## JSON in colour in Maintenance and Run analysis, 2026-12-10

The owner's rule now holds on Maintenance and on Run analysis too, in both clients. Run analysis's part is also recorded
in [its own record](../run-analysis/README.md#json-in-colour-2026-12-10).

### What was built

- **One loader for the profiles** (`agent/js/profiles.js` `profilesOf`). It reads the profiles where a page's data says
  they are kept (`{ path, uses }`), holds them to their contract, and keeps the ones the page uses. The API catalogue's
  own copy of it is gone: the catalogue, Maintenance and Run analysis each call it.
  - Maintenance: `kinds.json` `languages` (JSON), held by `contracts/kinds.schema.json`. `W.languages` carries them.
  - Run analysis: `look.json` `languages` (JSON), held by `contracts/look.schema.json`. `R.languages` carries them.
- **`jsonIn(D)`** moved to Maintenance's lens (`workbench/js/lens.js`). The catalogue's lens passes it on.
- **Maintenance's fields that take JSON:**
  - a verifying scenario's arguments, in the MCP catalogue (`workbench/js/mcp.js`, *Arguments (JSON)*);
  - in *Run it*, each input whose type's control is `json` (`kinds.json` `types`: object, any), 3 rows.
- **The stylesheet.** The code-in-colour rules and their palette moved from `api-catalogue.css` to `workbench.css`,
  which all three pages link. `.ca-paint` (a value in a frame the page draws) joined them. The word above a run's
  input (`.ins .fld > span`) no longer restyles a field that takes JSON. `api-catalogue.css` keeps only the code font
  for a fixture's outcome (`.cn-out`).

### Where the platform departs from the design

| The design | The platform | Why |
| --- | --- | --- |
| Maintenance's JSON fields are in its raw document, SEJ, provider and configuration editors | The platform's MCP arguments and *Run it*'s JSON inputs | The platform serves none of those editors. These are the fields it does serve that take JSON |
| Each page reads its own profiles | One loader, `agent/js/profiles.js` | The same read, held the same way, on three pages |

### Tests

- `workbench/code-in-colour.test.mjs`: every field on every screen of every scene in the design's bundle is in colour
  exactly when it takes JSON. A field takes JSON when its word or example names JSON or SEJ, or it is a run's input
  whose type's control is `json`. *Run it*'s JSON inputs show what is typed.
- `code-in-colour.test.mjs`: for Maintenance, the API catalogue and Run analysis, the stylesheets each page links give
  every part the module draws a rule and a code font, and the palette its colours read in both themes.
- Run against the code before this change, each of these fails.

All 575 tests of the pages, the shell and the frontend deploy pass, with the desktop's frame tests.

### Delivery

- The owner's sweep ba1f5ab pushed the new loader and the catalogue's import of it, but not the line in
  `web-assets.mjs` that serves it. Staging answered 404 for `/circuit/agent/js/profiles.js`, and the API catalogue did
  not load.
- b5b19b3 serves it. The frontend deploy (run 48689227676) succeeded, and staging answers 200 for the module.

### Verification

Both apps were checked: the desktop run from this checkout and sidefx-web-staging at release `b5b19b3`. Each was
signed in with the saved `sfx login` session. The two apps read the same, value for value. Nothing was sent but GETs,
and no page raised a script error. The only failed reads were Run analysis's grains that staging does not serve yet.

- **Run analysis, *Check a claim*:** claim `a93ece49`, *The catalogue publisher published generation 46…*. Both of
  its cited rows were painted, and no frame was left plain. Each was drawn in JetBrains Mono at 12px, with properties,
  strings, numbers and punctuation in their own colours, the dark theme's values in dark and the light's in light.
- **Maintenance, *Run it*:** with no run named, staging's 20 newest retained runs are all host capabilities', so
  Maintenance says it has no run to stand on. It was checked standing on ask-model's run `95998d41` (2026-12-10).
  ask-model's inputs are drawn plain, because the live circuit does not carry their types. The details read publishes
  no field type (`/given/fields/type` is unread), so no input can be known to take JSON. The tests cover it.
  - Each input was labelled "· null" there. Since 1fdb521 a type no read carried is said in `surface.json`'s words
    (`panels.run.typeUnread`, *type not read yet*), held by `workbench/run-it.test.mjs`. Since c4c57be, where the
    longer words wrap, the inputs of a row still line up.
- **Maintenance, MCP arguments:** staging's MCP catalogue holds no server or tool, so no verifying scenario can be
  opened. The tests cover it.
- **The inspector:** the first row of each grain staging answers held no JSON document. The tests cover it.

## Inspecting a scenario circuit, 2026-12-13

The circuit board is the inspection surface in the browser and on desktop. Explorer shows
**Fixtures**, the example picker, **Run fixture** and **Run all** directly above the circuit.
If several scenarios share the estate view, choose the board first. On compact drawings,
including miniatures and comparisons, **Fixtures** opens the same controls inside that board.
The capability experience links each scenario to its board in Explorer.

**Creating fixtures on the board**

- **Ask agent to create fixtures** sends one Coding agent message for the selected board.
  The message carries circuit and run identifiers only. The board stays open and selects
  the returned draft when the conversation, turn, scenario, definition and fixture data
  agree. **Open conversation** opens the exchange. A saved message alone proves nothing.
- Explorer also prepares a draft from the selected run. Without a selection it can use
  the latest complete capture of the same capability and namespace. If the agent supplies
  no usable draft, the board identifies the run that supplied the data and reports the
  agent's result separately. Changing boards discards a late reply.
- For a recorded publication, the active catalogue can supply the original request only
  when the generation, predecessor, catalogue digest, every write and the admission digest
  agree. The receipt supplies the expected response. A drawing made from testimony alone
  still needs the matching executable declaration before **Run fixture** is available.
- **Apply agent draft** also accepts a reviewed JSON response. Its `scenario` must match the
  board. Each entry in `fixtures` supplies `given`, provider `answers` by operation and
  `expect` with an `outcome` and full `response`. The board ignores any claimed verdict.
- **Use run evidence** lists recent runs for this capability or accepts a run ID. Choose
  **Review run** and check the ID, response status and input digest. The run and its
  admission must agree on identity. A captured input or existing request must match the
  recorded SHA-256 digest. If the opening events carry no match, you can still apply the
  recorded expectation. **Complete fixture** takes the original request. An incomplete
  fixture cannot pass.
- With **In the estate** selected, reviewing the displayed run covers the parent and child circuits
  on the drawing. **Review each scenario and event** shows which occurrences have a
  response, which still need input or provider data and why others were skipped.
  Opening a child from the run report limits review to that invocation.
- **Apply run data** adds a draft for each eligible occurrence. The scenario picker shows
  draft counts. Use the event number in the fixture picker to distinguish repeated calls.
  Applying the same evidence again preserves existing drafts and edits. Missing data
  stays missing even when another invocation of the same circuit has it.
- **What each draft needs** lists the scenario, event and first missing requirement
  of each incomplete draft in this run. This count is separate from the number of
  failed executions in the original run. A replay stopped for a missing provider
  answer is incomplete and never counts as verified.
- **Full circuit** starts with the invocation's request. Each scenario must take its
  recorded, admitted transition. The kernel passes its computed value to the next
  scenario, including on repeated visits. At a child call the kernel executes the
  matching child with the request the caller computed, then binds its result back into
  the caller. A recorded call result cannot stand in for executing that child.
- The full fixture requires the pinned executable steps, the original input, provider
  answers and independent terminal expectations for the invocations it reaches.
  A digest can check a value. It cannot reconstruct a missing provider answer. A
  complete event stream can still lack these values. To support later verification,
  the published capture must retain safe, invocation-specific data at those boundaries.
  Keep classified data and secret values out of fixtures.
- **Recorded run** lists the original outcomes, including failures even when the parent
  returned successfully. **Run opening scenario** is available with a separate opening
  expectation. **Scenario matched** reports agreement at that boundary only. A full
  verification requires the parent and every called child to reach declared success
  and agree with their independent expectations.
- The OV3 declaration starts evidence collection automatically on each root
  admission, including requests with a conversation ID. The client supplies
  only the objective request. Turns and nested calls share the root receipt.
  Anyone allowed to read the retained result can see the included business
  data. Protected bindings are separated from public HTTP answers before
  the secret and classified-field checks. A reference can verify a result
  but cannot replace the answer. Excluded data that cannot be verified from
  independent evidence leaves replay incomplete. Rerunning
  creates separate evidence and leaves the earlier run intact.
  The current collector stores each public answer as ordered, independently
  compressed 48 KiB slices of the original UTF-8. The size is a processing unit.
  A SQL connection holds the packets transiently during the run and releases
  them on close. The identity database keeps the finished receipt with the
  result. Saved fixtures keep addresses and replay from that same run. The
  reader checks the terminal digest before decoding, enforces expansion per
  slice, verifies byte length and digest, then checks each invocation. It
  continues to read older receipts under their original contracts.
  Use `node tools/fixture-drafts/chunks.mjs ACTION` for the incremental estate
  batches in API catalogue → SQL → Estate. Review `preview`, then `publish`,
  compare `readback`, run `activate` separately and repeat `readback`. Check
  every selected digest against the published digest. The guarded `rollback`
  restores the earlier behavior. Run `tools/fixture-drafts/chunk-probe.sql`
  to check transport. Verify a real run separately. The earlier
  `receipt.mjs` batches reproduce the previous installation only.
- Match a port without an explicit operation ID through its pinned drawing,
  checking its ordinal, port and operation name. A credential chain leading
  directly to a terminal statement can use opaque references only when the
  chain is connected and the statement, scenario and caller agree on the
  public result. Each child still requires its own declared success variant.
- Drafts belong to the signed-in person and the circuit revision. **Apply run data** saves
  all selected parent and child occurrences together. **Remove draft** deletes just that
  occurrence. Changes leave the published declaration untouched. Explorer confirms a save
  by reading the collection back and offers **Retry** if a read or save fails.
  The catalogue commands `read-fixture-draft` and `keep-fixture-draft` bind the caller
  and read or replace the compressed `explorer-v1` collection at `/fixture-drafts`.
  Retained runs are referenced by their execution, cell and cursor. Opening a saved draft
  rechecks its evidence and published revisions. Only supplied edits and authored fixture
  data accompany those references. The collection contains no runnable steps or verdicts.
- A saved fixture link in Maintenance starts the account read when the page mounts.
  Explorer and Maintenance share `read-fixture-circuits` at `GET /fixture-circuits`.
  Each selection contains at most 24 capability and scenario pairs. The read joins
  published operations, referenced transformations, fixture cases and drawings.
  The estate checks the model and projection stamp again before returning the batch.
  Only the published drawings use the estate's existing projection cache.
  Unsupported selections and unavailable batches use the individual published reads.
  Both paths check the saved revision, execution, event cursor and payload digests.
  Other saved runs load when selected or reached by **Run all**.
  To check a retained run in a fresh signed-in client, run
  `node --import ./tools/frontend-kernel/register.mjs tools/fixture-drafts/verify.mjs RUN_ID --batch`.
  That check requires the batch route and reports elapsed restore time separately from replay.

**Run fixture** runs the selected example. **Run all** runs the examples in order.
Follow each operation through its bound slot and provider to the kernel. Blue wires
show the request. Teal wires show the return to the caller after any child circuits
finish. A skipped call leaves its provider unlit. The result names the expected and
observed outcomes and the steps reached. **Stop** cancels the remaining steps. Closing
the result clears its lights. Changing circuits ends the old trace.

In Maintenance, **One circuit** follows the current scenario. **In the estate**
adds a tile the first time the fixture reaches a capability and connects it to the
caller. Each tile shows its latest scenario and counts each invocation once,
including repeated calls through the same step. A loop within an invocation
keeps the same count. Switch views during or after a run without replaying it.
The address keeps the estate choice with `look=estate`. Reload starts with a
clean parent drawing. **Run all** starts a fresh estate for each fixture.

Displaying fixture controls admits no live operation. For an estate scenario they read published
fixtures and operations. The capability, model, version and scenario digests must agree with
the drawing. Missing executable dependencies, an input kept only by reference or a different
revision leave the example unverified. The shared SEJ engine executes the declared steps
using the fixture's provider answers. An expectation supplies no provider answer.

Explorer can also draw an API command from the active catalogue after both estate readers
report it missing. The console shows the catalogue generation and digest. A failed read,
a different namespace or a different scenario cannot establish that identity. A fixture for
a command must match its complete recorded response and reach a declared success with
a usable answer. A matching refusal, missing answer or failed outcome never counts.

Use `sej/js/inspect.js` for full drawings and compact controls. Resolve the displayed revision,
dependencies, kernel and examples together. On Lifecycle the same SEJ produces the drawing
and the starting document for a trial. A saved trial uses its own declaration.

Check the result in the browser and on desktop.

- In **Explorer**, open `arrange-agent-conversation` in **Scenario circuit blueprint**.
  The capability heading must clear the legend. The event, execution heading, return
  instruction, control and page caption must stay inside **When / Event**. Resize the
  window and check that the camera controls leave the observation text visible.
  Choose **Run fixture** directly on the board. Watch `answer` light up with its provider
  and kernel. No dialog should appear.
  In the retained generation 55, all five examples returned `RETURNED`. Three returned
  `KEPT` and verified. Two returned `REFUSED`, so **Run all** must show **3 / 5**.
- In **Coding agent → Frontend kernel → navigation.sej.json**, choose **Fixtures** on the
  render-detail circuit. **Run all** shows `DRAWN` twice on the successful row and `NOT_DRAWN` twice on
  the expected failure row. Only one fixture verifies.
- In **API catalogue → Lifecycle**, open `compare-kernel-evidence`. Stop during `evidence`
  and confirm `compare` never lights. Run both examples again. The results must match
  `COMPARABLE` and `DIFFERS` on that board. Only `COMPARABLE` verifies.

## The shared SEJ engine, 2026-12-11

Adopted from sfx-website `7d555c59` (`docs/sej-engine-integration.md`, with the engine in
`designs/circuit-maintenance/`, unchanged there since `25a3f2ef`). Work in progress: steps 1 to 4 of the plan's order of
work are done (step 4: the shell, then Maintenance's adapter on its capability and catalogue pages: the dock, a part's
SEJ beside its spec, the fixtures, and approvals kept across a reload). What is still to do is listed at the end.

### What was built

- **The engine, `live-circuit/circuit/sej/`.**
  - Contracts: `sej-source`, `sej-edit`, `sej`, `feature-spec`, `repairs`, `kernels`, `panels`, `sej-vectors` and the registry.
  - Data: `sej.json`, `repairs.json`, `kernels.json`, `operators.json` and `sej-vectors.json`.
  - Functions: `sej.js`, `from-sej.js`, `feature.js`, `sej-strip.js`, `repair.js`, `dock.js`, `operators.js`, `splitter.js`
    and `schema.js`. `declaration.js`, `model.js` and `draw.js` hold the five functions `dock.js` uses, and replace `digest.js`.
  - `sej.css`.
  - `web-assets.mjs` serves all of it at `/circuit/sej/`, and every page that mounts the shell links `sej.css`.
- **Maintenance on the engine.** Two sets of copies were deleted, and their 44 importers now import from `sej/js/`:
  - `esc`, from `workbench/js/draw.js`, `agent/js/parts.js` and `run-analysis/js/ui.js`;
  - `get`, `live` and `fill`, from `workbench/js/model.js`.

  The coding agent's `fill`, the SQL workspace's `fill` and `experience-fill.js` are different functions, and stay.
- **The redraw's handle rule.** Neither `workbench/js/morph.js` nor the shell's `redraw` (`console-blocks.js`) removes,
  reuses or moves a splitter's handle.
- **The shell.**
  - **Agent in the bar** (Ctrl J, ⌘ J), between Dark or light and the account. It is also in the palette, in the
    shortcuts and in the desktop's View menu.
  - **The dock.** The navigation's `dock` names it. It is the shell's panel `agent` (`.pp-shell-dock`, `--dock-w`, 240
    to 900 px, first 340) beside the page, and stays open across places on the device (`sfx.dock`). On a phone it
    slides over the page.
  - **The dock's frame**, `pp-dock`, carries `data-pp-dock` and `data-pp-panel`. A page hands its dock adapter to
    `mountShell({ dock })` and draws into the body it is given. On a page that hands it nothing, the dock says so.
  - **The panels.** `shell/data/panels.json` declares the rail, the sections or list and the dock, under
    `shell/contracts/panels.schema.json`, which bundles the engine's panels contract. `resizable` runs after every render.
- **The parity check** gains the dock's row: the dock's name, its panel and the bar's Agent. The recorder opens the dock
  with its keys. That makes 210 cells an app, six pages each.
- **The shell's dock, for pages with more than one view.** A page's `dock(body)` may answer `false`, meaning this view
  hands the dock nothing, and the dock then says `dock.none` as on a page without an adapter. `shell.redock()` tells the
  page `null` and asks it again with a new body, for a page whose view changed while the dock was open (Explorer's two
  views). (Amended 2026-12-12: Explorer's Live circuit view now draws its own dock, `console-dock.js`, over the
  circuits the console has read. Its world, its Agent and its tests are in the
  [capability maintenance skill](../implementation-skills/capability-maintenance/README.md#the-repair-agents-dock).)
- **Maintenance's dock adapter**, `workbench/js/repairs.js`, wired in `app.js` and `page.js`. The page keeps only its
  world, its handler and its words; the dock is the engine's.
  - **Its world** is every circuit Maintenance has read whole, each as its SEJ source (`sourceOfCircuit`), with each
    repair the person approved applied in order (`applySejEdits`).
  - **Where it is.** Agent in the toolbar, with how many findings the dock lists, toggles the shell's dock (the same
    dock Ctrl J opens, and the state follows it). On a capability's page the dock lists its repairs, then its circuit
    checks that carry a repair of their own (`fix`, the page's own edit path). On the catalogue page it opens on
    *Repair across the estate*. The dock's own button opens that in the ontology review too, as panel `repairs`.
  - **Its handler** takes the dock's commands: open, estate, visit, inspect, start, approve, approveRule, auto, pilot
    and pause.
  - **Authoring.** An approved repair is held as the source it leaves. The change set lists each such capability with
    its declaration whole, as `author-capability` takes it. *Author them* admits one `author-capability` per capability,
    on the person's word alone. The catalogue read's `definitionDigest` is its expected digest, so a declaration changed
    since the read is refused rather than overwritten.
  - **Its words** are `agent.repair` in `workbench/data/surface.json`, with the strip's, the spec's, the fixture's and
    the reveal's (`panels.strip`, `feature`, `fixture`, `reveal`). The design's 18 spec rules are in `checks.json`
    under the design's `spec` test: `findingsOf` raises them from a spec the circuit holds, and from none it doesn't.
    `look.agent.checks` sets the chips on a pattern card.
  - **A clicked part's SEJ beside its spec** (`revealOf`). Under a part's actions the lens shows the SEJ the part holds
    in its source: a step's expression or an outcome's selection, in colour, with each approved repair in place. It is
    previewed on each fixture the source keeps. Beside it is the piece of the spec it comes from, linked
    (`linkedRevealHtmlOf` of `specOfPart`). Where no read carried the SEJ, the reveal says *Not read yet*, and why
    (`panels.reveal.unreadTitle`, `unread`). Where no read carried the spec, it says that too, in the spec's place.
  - **Fixtures in Run it** (`fixturesHtmlOf`, `fixturesStep`). Each fixture the source keeps is a chip, and *Run the
    fixtures* runs them in the page (`fixtureRunOf`, every provider mocked, through a kernel). Each run is drawn by
    `fixtureHtmlOf`. Nothing is admitted. A capability that keeps none says so (`panels.run.noFixtures`), and the
    action is off.
  - **Approvals survive a reload.** The tab keeps them with the change set (`keptRepairOf`, in
    `sfx.maintenance.changes`): what was approved, the digests it stands on, what was learned and done, and what the
    estate answered. An approved source stands in the world once its capability's circuit is read, and waits, kept,
    until then.
  - **The digest at approval.** Each approval records the `definitionDigest` the catalogue read for its capability as
    it was approved. That is the expected digest *Author them* sends, so a declaration changed since, a reload
    included, is refused rather than overwritten. A capability whose digest the catalogue hasn't given is not sent
    (`undigested`). Once authored, the digest the estate answered takes its place, and a capability approved again
    is authored again.
  - **A slot's lens before the review is read.** It asked the ontology review for its mechanic finding and failed
    while the review was unread. `reviewFinding` now answers nothing until the review is read.
- **The engine.** The dock takes `o.unread(key)`, why a capability's spec isn't read, and says so in place of what it
  can't check. `circuitDocOfSej` draws a statement whose text no read carried as its absence (no binding, no digest),
  where it used to fail.

### Where the platform departs from the design

- **`kernels.json`** keeps Node, Python and C# only (AGENTS.md), so it has no Java kernel. Since 2026-12-23 it keeps Java
  too: the owner amended AGENTS.md to the four languages the deployed image delivers. It also has no `art` member:
  each kernel's art is an asset id of the page's own art catalogue. Its `profiles` are `{}`, because the design's
  profiles are example code and stay in the tests.
- **`sej-edit` and `sej-source` are bundled**, with what they refer to inlined as `$defs`. The reason is that
  `contract-check.js` takes only a reference within the same contract. The shell's panels contract is bundled the same way.
- **The navigation's `dock.close` and `dock.none`** are the platform's own words. The dock says `dock.none` on a page that
  hands it nothing.
- **No published read serves a capability's feature spec.** This was checked live on 2026-12-11, signed in to staging:
  - `read-declaration` (`GET /sfx/v1/declarations/{digest}`) answers an estate capability's declaration with `text: null`. The
    declaration is `sidefx-semantic-definition.v1`, and it names its spec only as a `contributions` fragment
    (`role: feature`). `read-declaration` refuses that fragment's digest (`DECLARATION_NOT_FOUND`).
  - The details read carries `feature_id` and `selected_feature_version_pk`. Its `semantic_definitions` name no FEATURE kind.
  - None of the active catalogue's 268 operations serves one.

  So every spec in Maintenance is *Not read yet*, and the dock says why (`agent.repair.specUnread`, `specsUnread`,
  `unserved`). It never says "Nothing here needs repair." of a capability nothing was checked against. The plans read
  `read-declaration` as the spec's read; it isn't one yet.
- **`author-capability` stores no spec.** Its live declaration composes from the declaration's `id`, `intent`, `outcome`,
  `given.fields`, `then.variants`, `steps` (`name`, `platform`, `configuration`), `port` and `words`. It reads the
  whole declaration only to check that it is an object. So a repair approved in the spec alone isn't in what it
  stores, and the change set says so (`specNotSent`).
- **A capability not read whole is never sent to `author-capability`.** That covers:
  - an unread mark on its steps, slots, inputs, outcomes or intent;
  - a step with neither a configuration nor a binding;
  - an input without a type.

  Its declaration would lose what no read carried. Today's details read publishes no input's type, so Maintenance can't
  yet author any capability whole.
- **Agent in Maintenance's toolbar has a count**, as the plan's table asks; the design's has none. The design's
  `look.agent.calls` belongs to its authoring agent, which the platform doesn't have, and isn't taken.
- **The reveal reads the part's SEJ from its source**, the world the dock reasons over, not from `revealOfDoc`.
  Maintenance's parts are the estate's own steps and outcomes. `circuitDocOfSej` would draw a call as a derived
  request step and its invocation, and Maintenance's own circuits carry no expression for `revealOfDoc` to read.
- **No read carries a step's binding, an outcome's selection or a fixture.** The details read publishes no binding.
  Its `SCENARIO_INPUT` and `SCENARIO_OUTCOME` definitions name contracts, not values. Maintenance's circuits never
  carry an outcome's selection. So today every step and outcome reveals *Not read yet*, and every capability keeps
  no fixtures.
- **The design's *Write a fixture* is not offered.** `author-capability` takes no fixtures, so one written here would
  have nowhere to go.

### Tests

- **Every suite:** 571 of 574 circuit tests pass, the frontend publication tests 20 of 20, and the desktop frame tests 8
  of 8. The engine's own tests are `sej/sej.test.mjs` (4) and `api-catalogue/sej.test.mjs` (8).
- **One test is red, and stays red until what it holds is aligned:**
  - **`agent/scenes.test.mjs`, the Consumers replay.** The coding agent design added three reveal beats at
    `f2ec7deb`, and the API catalogue's `consumers/coding-agent.json` carries them. The agent's kept evidence is still at
    `b7a9d7ba`. The coding agent plan aligns them.
- **`shell-parity.test.mjs` holds again** (amended later on 2026-12-11). Agent and the dock added twelve cells an app.
  The observed contract now names the dock's fact. The desktop at `f22a8a5` and sidefx-web-staging release `615b7d6`
  were recorded: 210 of 210 cells hold in each ([the recordings](../app-parity/README.md#the-recordings)). Circuit
  tests: 573 of 574 pass.
- **Maintenance's adapter** (amended later on 2026-12-11). `workbench/repairs.test.mjs` holds it to the kept evidence
  of run `321bffd5`, read as Maintenance reads it, with 11 tests:
  - the world, the strip and the dock;
  - an unread spec said, never clean;
  - the circuit checks' fixes and the toolbar's count;
  - the estate's panel, and the dock opening and closing;
  - authoring: sent whole, or held as not read whole or without a digest;
  - a clicked part's reveal, for every step, outcome, input, slot and provider;
  - Run it's fixtures, admitting nothing;
  - approvals kept and restored across a reload, one waiting for its circuit.

  No read carries a step's expression or a fixture yet, so what the tests can hold today is these absences. Drawing an
  expression and a fixture run is the engine's. Circuit tests: 618 of 619 pass, with the Consumers replay above still
  red. The frontend publication tests pass 20 of 20, and the desktop frame tests 8 of 8.
- **Live, signed in to staging, standing on `?run=321bffd5-2dc3-7ed3-c468-1eaba69bf3b1`.** Checked in the desktop
  app from this checkout, and in the web app from this checkout's image, served by its own gateway over HTTPS on
  127.0.0.1. Then checked on sidefx-web-staging release `98174d4`, deployed by frontend run 48878031328, where the
  circuit tests at that commit also pass 618 of 619, with only the Consumers replay red. In all three:
  - Ctrl J opens the dock on *Repair across the estate*, saying the specs aren't read.
  - A capability's dock says its spec isn't read, never clean.
  - A step and an outcome each reveal *Not read yet*, with why, and the spec's absence beside it.
  - Run it says no fixtures, and *Run the fixtures* is off.
  - The dock's edge drags from 340 to 463 px and keeps it.
  - The toolbar's Agent closes the dock.
  - Dark and light follow on the page and in the dock.
  - No request but reads was sent, and no page error was raised.

### Still to do

- **A read that serves a capability's feature spec**, the estate's FEATURE definition, and `author-capability` keeping
  the spec it is given. Both are declarations, made in the API catalogue. Until the read is served, Maintenance draws no
  finding against a spec and offers no spec repair. Until `author-capability` keeps the spec, an approved spec repair has
  nowhere to go.
- **Input types and bindings in the details read.** Until a read carries them, Maintenance can't author a capability
  whole, and *Author them* stays held. Until a read carries bindings and selections, the reveal has no SEJ to show.
- **A read that carries a capability's fixtures**, and `author-capability` keeping fixtures. Both are declarations.
  Until then Run it's fixtures say there are none, and the design's *Write a fixture* stays out.
- **Maintenance needs `?run=` when the newest retained runs are a host capability's.** In that case it says "No retained
  run to stand on". On 2026-12-11 the twelve newest were all host capabilities' runs. The page has done this since before
  the engine.
- The rest of `sej.test.mjs`, from the plan's Tests list.
- The owner's first look: Maintenance in both clients.

## Specs, the dock, the Lifecycle and security, 2026-12-11

Adopted from sfx-website `5bc7d284` (`docs/api-catalogue-maintenance-integration.md`): the API catalogue maintenance design at that
revision, on the shared SEJ engine above. The design's bundle at the pin is `docs/maintenance/design/api-catalogue.json.gz` (24 scenes),
and the Lifecycle's is `docs/maintenance/design/lifecycle.json.gz`.

### What was built

- **The data and contracts at `5bc7d284`.**
  - `data/sej/` holds the design's SEJ sources whole. `open-pull-request` is gone, and `triage-support-ticket` stays in the tests.
  - The consumer document and its contract carry each declaration's `fixturesFrom`, `pasted` and `repairs`. A declaration's source stays in
    `data/sej/`.
  - `flow`, `kinds`, `look`, `scene` and `surface` were taken by patch, each on the base the adoption map names.
  - `security.json` and its contract were added without the design's example members.
  - The 49 feature specs are `data/features/*.feature`. The registry lists them, `data.js` reads each as text through `featureOfGherkin`, and
    `web-assets.mjs` serves them as `text/plain`.
- **Every command and capability carries its spec** (decision 11):
  - a lens heads with its spec's description;
  - a clicked part reveals its piece of the spec beside its SEJ;
  - every lens and the change set raise where a spec and its SEJ disagree (`featureFindingsOf`).
- **Authoring spec first** (decision 12). A new capability's first edit is its spec, which scaffolds its first SEJ. Its expressions are
  pasted or typed and resolved one at a time. Its fixtures run virtually, each resolved to the kernel that would run it, and are drawn
  by the engine's `fixtureHtmlOf`. It is bound into the command's call step through its port. The editor reads each source with the SEJ edits
  the person approved applied (`declare.js` `declAt`), so what is authored is what was approved.
- **The repair agent's dock in the shell** (decision 13). `js/dock.js` is the page's adapter to the engine's dock. The page hands it to
  `mountShell({ dock })` and draws `dockHtmlOf` into the body the shell gives it, so the dock is the shell's panel `agent` (`--dock-w`). Agent
  on the bar and Ctrl J open the same dock, and the state follows the shell. The dock's SEJ edits, the sources a scene creates, what it
  learned, its repairs and the Lifecycle's applied repairs are kept in `sessionStorage['sfx.api-catalogue.repairs']` (`vault.js`
  `keptEditsOf`), never a secret's value.
- **Security, the vault** (decision 15), at `?area=credentials`, drawn by `js/vault.js` from `list-credential-references`.
  - Opening a secret reads `read-credential-uses` and admits nothing.
  - Each admission carries its request whole at the input's root, on the person's word only:
    - *Seal it*: `store-engineering-credential`, `{ reference, value }`;
    - *Rotate it*: `rotate-credential`, `{ reference, value, ifMatch }`;
    - *Grant it*: `grant-credential`, `{ reference, scope }`;
    - *Revoke it*: `revoke-credential`, `{ reference, ifMatch }`;
    - *Run it*: the declaration's `run.input`;
    - the agent's turn that asks for a value: `read-credential-non-disclosure`, answered by its refusal.
  - **The masked field alone holds a value while it is typed.** It is drawn with no value (`data-typed-only`), the page steps only whether
    something is typed in it (`secretTyped`), and a drawing in place keeps what was typed (`workbench/js/morph.js`). As *Seal it* or
    *Rotate it* is pressed, the page reads the value from the field into the request and empties the field. A value goes nowhere else.
  - The credentials projection carries each reference's `etag`, `sealed`, `rotatedAt`, `revokedAt` and `scope`. `engineering-runs.js` reads
    each vault command's done statuses.
  - The area's absence and its capabilities are drawn by `areas.js` `absentTile` and `capTile`, as every engineering area's are.
- **Classified data** (decision 16). A field's class is declared in its schema, and a model step never reads a classified value unredacted.
- **The Lifecycle view** (decision 14), at `?view=lifecycle` with `sel` and `run`: the capability foundation design's lifecycle on the
  page's own state.
  - `js/lifecycle.js` answers it and `js/lifecycle-draw.js` draws it, both pure. Its documents are `data/lifecycle/`: the lifecycle, its use
    cases, needs, kinds, words and look, each circuit it draws, its SEJ world and specs, and the places of its sibling designs in the shell.
  - A run is a `capability-lifecycle` run's output as the run output read answers it, held to `contracts/lifecycle-run.schema.json`. None is
    kept, so with no run read, readiness is dark and each state says which receipt lights it.
  - A provider's standing is read: served where the estate lists it or the active generation names it. A recorded standing stands only until
    those reads answer, and is said to be unread until then.
  - *Run it* admits `capability-lifecycle` on the person's word, and only where a published read serves it. Until then it is off.
  - Everything SEJ is the engine's: each fixture is run resolved through a kernel, and the strip, the spec, its findings and the world the dock
    reads are the engine's. The dock is the shell's, through `js/dock.js`.
- **The desktop serves every file of the app's as the web types it.** Its server took a file's type from its own list of extensions,
  which had no `.feature`, so the desktop answered every spec with 404 and the page never stood. It now takes the type the web's asset
  map gives (`desktop/src/server.mjs`), and keeps its own list for its own files.

### Where the platform departs from the design

- **Foundations are not published in a manifest** (decision 7 not taken). AGENTS.md verifies a foundation through the declarations that
  provide it and their results, and never requires a separate manifest entry. It also forbids a change to `publish-host-capabilities` and asking
  sfx-api for host work. So no section 7 was added to the engineering request. A foundation stands as its commands' activation receipt says
  (`consumer.js` `foundationEvidence`), as before.
- **Store names stay the platform's**, and the design's `store-credential` feature is `store-engineering-credential`, the command the
  platform's table names.
- **`kinds.json` keeps the template circuit** the live publication sends. The design's `kinds.art` is dropped: art is `data/art.json`.
- **`look.json` bundles the engine's panels**, and the dock's panel `agent` is sized by the shell (`shell.css`, `--dock-w`). The page draws no
  dock of its own.
- **`security.json` keeps no example secret, scene or classified capability.** Those, and the triage capability, stay in the tests.
- **The engineering reference pattern was widened** to take the estate's `vault:` references beside the host's own.
- **The vault's admissions are real runs.** The design's simulated step is reached only by the tests. Opening a secret admits no
  `read-credential-non-disclosure`, which the design reads per secret, because opening admits nothing.
- **The masked field never draws its value.** The design draws the field with the typed text as its value, from the form, so a value
  being typed was in the page's markup and its state. The platform's field holds it alone, as above. The scenes' replay still types into
  the form, and only the tests replay.
- **The classify editor is the platform's.** The scenes reach it through the design's classes, translated by the test helper
  `replay.mjs`.
- **The scene contract keeps no copy of the engine's contracts.** A beat's edits and a scene's world are held to the engine's `sej-edit` and
  `sej-source` by the tests.
- **`spec-audit.schema.json` is the tests'.** The page draws no audit.
- **The design's declare scenes end with a fixture that does not hold.** Each of the seven ends with its command keeping its template's
  placeholder example (*An example request*, which gives nothing). Once the capability is bound into the call step, that run is caught at
  its request. The design's check never runs it against the bound capability. The platform publishes no such fixture: on the live catalogue,
  a command made asks for each of the consumer's fixtures and its expected answer, and stages nothing until each is given. So the
  authoring test holds the consumer's fixtures on the evaluator, never the placeholder.
- **The Lifecycle:**
  - **The dock is the shell's** (panel `agent`, `--dock-w`), not the design's own `.ag-dock` with `--lc-dock`.
  - **The trail, view bar and Agent are the page's top bar and crumbs.** The view contract drops `trail`, `viewbar`, `dock` and `player`.
  - **No scene player and no travel animation.** The scenes are replayed only in the tests, so nothing synthetic ships.
  - **A sibling design's screen is never framed.** A beat from another design opens a panel linking to that design's place in the shell
    (`sources.json` `places`). Nothing reads sfx-website.
  - **A readiness state's click selects it**, and its receipt opens from its lens tile, as every chip selects before it opens.
  - **The dialog is the design's**, centred over the view and dragged from its right edge (2026-12-12; it sat beside the view before).
    A sibling design's panel sits beside the view, in a sticky column. The design's `lifecycle.css` stands in `api-catalogue.css` rule for
    rule, translated by `tools/coverage/style-translations.mjs`.
  - **The view contract is adapted.** A blueprint is where the page keeps the circuit (`data/lifecycle/circuits/`). A status, `served`, and
    the detail, part and trial dialogs are drawn from the page's state, not carried in the view.
  - **The run and scene contracts make `$schema` optional.** A run is what the run output read answers, not a kept document, and the
    platform keeps no scenes.
  - **The circuit contract is the design's newer circuit-maintenance contract**, and `sources.json` drops `open`.
  - **A spec resolves from a `data/sej` source, then `data/lifecycle/features`, then `data/features`.**
  - **The fold width is measured from the drawing**, falling back to the look's columns.
  - **The specify stage is the stage whose request reads `subject.source`**, so the code holds no stage of its own.
  - **A need in another design resolves through `needs.json` `shared`**, or where the platform keeps that design's needs: a consumer
    document at its place, or the place's own registry.
  - **The tests' replay reaches a target the page draws only after another press through that press first.** The design's own step
    changes its state directly.
  - **`deploy/frontend/prepare.mjs` takes assets three folders deep**, for `data/lifecycle/circuits/`. Frontend run 48907673109 on
    `1b37071` failed without it: "Invalid frontend asset: /circuit/api-catalogue/data/lifecycle/circuits/append-run-trace-chunks.json".

### Tests

- **Every suite.** Circuit tests: 655 of 658 pass. The desktop frame tests pass 8 of 8, and the desktop's host checks
  (`test/verify.mjs`) pass. The frontend publication tests pass 19 of 20. The one that fails is the coding agent's work in flight:
  `agent/js/program.js` imports `./operators.js` before the web's asset map lists it.
- **Three tests are red, each until what it holds is aligned:**
  - **`sej/sej.test.mjs`, the kept sources against Maintenance's circuit contract.** That contract is 56 members behind the design's at
    `5bc7d284`. Maintenance's part of the shared engine plan takes it.
  - **`agent/scenes.test.mjs`, the repair scene, twice.** The coding agent plan at `5bc7d284` is being taken.
- **The API catalogue's own pass 140 of 140.**
  - `scenes.test.mjs` (18) replays each of the 24 scenes beat by beat on the page's own step. Its panel test leaves the panels the
    Lifecycle's look declares to the Lifecycle's test, and holds them, like every other panel, to their CSS sizing.
  - `lifecycle.test.mjs` (9) holds the Lifecycle from its contracts, its documents and the design's bundle. Each of 13 mutations was
    caught.
  - `authoring.test.mjs` (5) holds every source to at least one fixture that ends at a success, so none proves itself by a failure alone.
    Every fixture the page keeps or a consumer makes ends as it expects when the engine runs it, its kernel and each call's resolution
    named, and nothing caught. A success turned to a failure was caught.
  - `security.test.mjs` (7). A value a scene types is, once sealed, nowhere. While it is typed, the screen holds none of it: this test was
    red until the masked field stopped drawing its value. Every vault request holds its command's request contract.
  - `spec.test.mjs` (2) and `sej.test.mjs` (8): each spec round-trips, and each part's reveal carries its piece of the spec.
- **`sej/sej.test.mjs` (11)** now holds the plan's Tests list: the registry's documents hold their contracts; each spec round-trips and
  `formatGherkin` is idempotent; every fixture of every kept source holds through a kernel, each call with its resolution; optional inputs;
  the repairs, the dock and the estate are the plan's, and each auto repair holds; `classified-to-model` is raised at its rule's level, and
  the redact repair clears it. A changed expectation was caught.
- **`workbench/morph.test.mjs` (7).** A field only the typing holds keeps what was typed through a drawing in place, and never as markup.
  It was red until `morph.js` left such a field's value alone.
- **`desktop/test/frame.test.mjs` (8).** Every file of the app's that the web serves, the desktop serves at its address and as the web
  types it. It was red: the 56 feature specs answered 404 in the desktop, and every other file's type lacked the web's charset.

### Verification

Signed in to staging, from this checkout: the web app from this checkout's image, served by its own gateway over HTTPS on 127.0.0.1, and
the desktop app. Both walks went the same way:

- **No request but reads was sent, and no page error was raised.**
- **The catalogue** opens with Agent on the bar: "findings: 5 · the pointer names 54@3c4779c6".
- **A command** (`publish-api-content`) opens to its circuit. A clicked operation reveals its piece of the spec beside its SEJ: "In its
  feature spec at /providers/0, And it calls its providers", then what the step holds.
- **Ctrl J** opens the dock on *Repair across the estate*: "27 kept capabilities, read beside the catalogue's 27 entries. 0 findings
  repaired here, and 17 still stand". Its edge drags from 340 to 463 px.
- **The Consumers' need lens** opens on a served need. A need that names a store opens at its address.
- **Author it** opens the spec-first editor, with its five tabs: the feature spec, the expressions, the fixtures, the checks and the
  binding. Before a spec is pasted, the fixtures tab draws no run.
- **Estimate** says it is reading `read-gcp-platform`.
- **Security** opens on the vault: no reference is drawn, and the classified data's eight chips are drawn. A capability's classes open
  on its fields.
- **Typing a secret into *Add a secret*, key by key:** the field holds it, and it is in neither the page's markup, the session or local
  storage, nor the address. The field carries no value attribute, and *Seal it* comes on. After Cancel, the value is nowhere.
  Nothing was sealed.
- **The Lifecycle** opens with Agent on the bar and no run read.

The desktop walk first found the 56 feature specs refused by the desktop's own server, so the page never stood. With the fix above, it
stands as the web's does.

Then checked on sidefx-web-staging release `914a189`, deployed by frontend run 48913617585, the same way and with the same results.

### Still to do

- **`capability-lifecycle`**, declared, published and activated through the catalogue. Until then the Lifecycle's *Run it* is off.
- **The Lifecycle follows no running run's stream.** Only an ended run is read, through the run output read. Its specs come from kept
  data, not the read-declaration read. Only its dock takes typed words.
- **Real kernel runs for the catalogue's refusal-only fixtures.** The authoring test runs each fixture on the engine's evaluator, resolved
  to the kernel that would run it. It now holds every source to at least one fixture that ends at a success, so none proves itself by a
  refusal alone. Running each through a kernel with its data mocked is the next step.
- **Maintenance's circuit contract at `5bc7d284`.** It is 56 members behind the design's, so `sej/sej.test.mjs` stays red on the kept
  sources until it is taken.

## Scenarios, the graph and the sweep, 2026-12-11

Maintenance at sfx-website `5bc7d284`, decisions 9 and 10 of the shared engine plan, on the engine above.

### What was built

- **Every scenario a capability lists** (decision 9).
  - The reader keeps the scenario a step runs: `console-documents.js` keeps `targetScenarioId`, and the console's capability contract
    admits it. `workbench/js/circuit-of.js` draws such a step as `invoke-scenario` calling its target.
  - `workbench/js/graph-of.js` makes each capability's scenario graph and its list of scenarios from the reads: the scenario read and the
    details read. The boundary, the lens's scenario chip and head, the estate chip and the crumbs carry the design's scenario words.
  - Maintenance's circuit contract holds every member the design added since `5a9a315e`.
  - The engine gains `returnOf` (`sej/js/declaration.js`), as the design has it.
- **The sweep across both designations** (decision 10).
  - `workbench/js/sweep-of.js` makes it from `/workspace/circuits` and, once *Repair across the estate* first shows,
    `/workspace/host-catalog/active`. Each finding is a class of `sej/data/repairs.json` with its route and its landing.
  - The classes the reader settles are drawn settled, because this page's reader reads their field.
  - Where no read counts a designation's operations, the dock says so (`estateUncounted`), never 0.
  - `workbench/data/needs.json` keeps only the need a class waits on: `operations-whole-read`.

### Where the platform departs from the design

- **No whole graph.** The design lays it out from each scenario's SEJ, which no read serves. The graph is made from the reads without SEJ,
  and the chip says the whole graph is not read yet.
- **A scenario of another capability** that a step runs is listed, not drawn in the graph. Its facts are its own capability's.
- **The sweep counts only what the reads count.** The operation classes count the circuits the page has read. Per-designation operations
  by kind, what sits behind a boundary, `unbound` and `worked` are left out, because no read gives them.
- **`needs.json` keeps only what a class waits on.** The design's file also names kernel and host needs. A need is met by more
  declarations, never by a change to the API host, the kernel or their images, so none of those is kept.
- **Provider profiles are not taken.** The design's `kernels.json` profiles only the coding agent design's sample programs.
  Since 2026-12-12 Maintenance takes the profiles its estate keeps (`kernelsHeld`), and the live page reads none yet: see
  [Maintenance at sfx-website 5172b181](#maintenance-at-sfx-website-5172b181-2026-12-12).
- **The graph and sweep contracts' `format` is a pattern**, because the platform's contract checker takes no `format`.

### Tests

- **Circuit tests: 705 of 709 pass.** The four that fail are the coding agent's repair scene (see its record). `sej/sej.test.mjs` passes
  11 of 11, its kept sources now holding Maintenance's circuit contract.
- **`workbench/graph.test.mjs` (7) and `workbench/sweep.test.mjs` (8)** hold the graph and the sweep to retained reads from staging
  (`docs/maintenance/evidence/2026-12-11/maintenance-graph/reads.json.gz`, GET only, holding no session or secret). They were written after
  the code, so eight mutations were made to check them: five went uncaught at first, and the tests were strengthened until all but one
  were caught. The one left, counting a capability without a boundary by "no root and no scenario" instead of "no root or no scenario",
  cannot be told apart on these reads: the 68 capabilities with no root are exactly the 68 with no scenario.
- **The frontend publication tests** pass 20 of 20, and the desktop frame tests 8 of 8.

### Verification

On a local gateway serving this tree's image, signed in to staging, on `?run=7e027bd6…` (`request-capability-from-objective-v3`):
the boundary reads "One of its 9 scenarios"; the lens's chip lists the nine and marks those the run passed through; *Repair across the
estate* draws all five classes, the reader's two settled; the designations read 761, 106 and generation 54 with 60 capabilities and 39
routes. 72 reads, no write and no page error. Without `?run=`, the page says "No retained run to stand on": none of the newest 20 runs is
of a capability the estate lists, as before this change.

Then checked the same way on sidefx-web-staging release `1c85ff2`, deployed by frontend run 48921260657, and in the desktop app from
this checkout, with the same results. *Repair across the estate* draws the sweep about 25 seconds after it opens: the page reads the
other circuits' details first, two at a time, and the active catalogue after them.

### Still to do

- **A read of each scenario's SEJ and fixtures**, a declaration. It opens the whole graph, the design's `scenarios` scene and nested
  fixture runs.
- **`read-capability-operations`**, a catalogue read of a for-each's collection, element, body and bound (`operations-whole-read`).
- **An estate-wide count of operations by kind**, so every operation is placed by its kind.
- **Worked repairs**, from `author-capability` with fixtures run through a kernel. Until then the author-route classes have nothing to
  approve.
- **The design's `scenarios` and `sweep` scenes are not replayed.** Maintenance's design bundle is still at `5a9a315e`.

## Fixtures that end in a success, 2026-12-11

The owner, 2026-12-11: "We also need to ensure that the fixture runs are real executions through the kernel with data
mocks. This strategy is to be applied in testing the API catalogue and the estate database capabilities. We should never
get a refusal in testing mocks." The rule is now the authoring SLA's
[fixtures prove a success](../sla/authoring-sla.md#authoring-invariants).

### Where the catalogue stood

The publisher passes a fixture whose answer deep-equals the one declared, so a refusal declared as the answer passes. It
proves only that the command refuses. Generation 54 had 60 commands, sorted here by what their fixtures expect:

- 14 expect an answer that is not a refusal;
- 41 expect only a refusal, a `NOT_FOUND`, a 4xx or an empty list;
- 5 have no fixture.

A candidate generation that is never activated cannot stand a mock in for a command's calls. Every one of generation 54's
75 invocations is a `generic-capability-invocation` with `authoritySource: DATABASE`. Each names an estate capability by a
literal `executionTarget`, and 23 of them call `sql-database-reader`. The call resolves in the estate, not in the
catalogue. So the mock goes into a declaration of its own: a fixture twin.

### The fixture twin

`read-estate-sql-object-fixture` is the twin of `read-estate-sql-object`, whose only fixture expects
`ENGINEERING_SQL_OBJECT_NOT_FOUND`.

- **Its `prepare` and `answer` steps are the command's own**, byte for byte.
- **Its `read` step mocks the data.** Where the command invokes `sql-database-reader`, the twin has a declared read:
  `sda-embodiment-plan-port.v1` through `sda-declared-read-graph-provider.v1`, declared as `read-api-estate-scopes`
  declares it. Its statement selects one literal and touches no table: the envelope the reader's invocation hands the
  answer step, with `result.value` the object as JSON text.
- **The answer it holds is a real read.** It is `model.declare_fixture_provider` as
  `/workspace/engineering/sql/estate/objects/` answered it on staging: a procedure with digest `2b1fc8e6…`, 5,605
  characters of source, 4 objects it uses and 1 that uses it.
- **Its fixture** asks for that object in the estate and expects the object found, whole.
- **It has no route.** Only its fixture and a direct invocation run it.

It was made through the page, in the desktop app from this checkout:

1. New command, by its steps;
2. Add a fixture;
3. Publish (run `adc3c110`);
4. Activate (run `f761c6aa`).

Before anything was sent, the SEJ engine evaluated the answer step on the fixture's input and the mock's value
(`predict.mjs`). The first mock wrapped the object once more than the reader does, and the engine answered
`ENGINEERING_SQL_UNAVAILABLE`. It was fixed and matched before publishing. The publish request carried the other 60
commands and their fixtures exactly as served, and the same 39 routes.

### What the kernel did

At activation, the publisher's `run-host-catalog-fixture` invoked the twin as a nested capability (event 5087).

- **Delivery** read the twin's authority in 188 ms and executed its declared graph in 86 ms.
- **The graph:** prepare, read, answer, 110 cells. The read cell is `sda-embodiment-plan-port.v1`.
- **Its scenario ended `RETURNED`**, a success.
- **The receipt** lists its answer as fixture 70 of 70, `passed`, deep-equal to the object expected.

All 70 fixtures passed, and the pointer moved to generation 55, `55@7aadbfa0`, by one write. Of its 61 commands:

- 15 expect an answer that is not a refusal;
- 41 expect only a refusal, a `NOT_FOUND`, a 4xx or an empty list;
- 5 have no fixture.

`read-estate-sql-object`'s own fixture still expects `NOT_FOUND`. The page cannot replace or remove a fixture.

### Keeping a twin faithful

A twin is a second declaration, so a revision of its command's steps does not reach it. `twin-drift.mjs` lists every
member where the served twin differs from its command. On generation 55, 14 members differ, and they are only:

- the mocked step's binding: its platform, its provider and its configuration;
- the meaning;
- the graph's digest.

### Still to do

- **A test that holds each twin to its command** on the active read. It fails on any difference outside the mocked step's
  binding, the meaning and the digest.
- **Twins for the other 40 commands that expect only a refusal or an empty answer, and fixtures for the 5 with none.**
  Each twin mocks only its command's data steps, with a declared read of the answer the data gives, and keeps every other
  step as declared.
- **Each mock as a declared `FIXTURE` object.** OV3's twin reads one (`object_kind FIXTURE`, `fixture-database-result`),
  so its answer is the estate's declaration, not a literal in the statement. No catalogue command declares one yet:
  `store-declaration` stores a declaration but does not declare it.

### Evidence

`docs/maintenance/evidence/2026-12-11/fixture-twins/` holds:

- the plan;
- the page's steps (`steps.log`);
- the publish and activation receipts;
- the activation's events 5085 to 5095: the twin's admission, its delivery and its captured graph;
- generation 55's active read;
- `predict.mjs` and `twin-drift.mjs`.

## Asking the agent for a fixture, on every board, 2026-12-14

The owner, 2026-12-14: "The agent creating fixtures needs to work in the explorer as well. Needs to work everywhere there
are circuits," and then "the agent executions need to be observable as well." Every board's **Ask agent to create
fixtures** is now the shared engine's, in `sej/js/`. Explorer, the API catalogue, Maintenance, Run analysis and the
Frontend kernel's converted files all ask the same way.

### What the agent is given

It reads the circuit itself, not its name. Until this change Explorer sent `send-agent-message` the circuit's
identifiers alone. The Coding agent could find nothing by them, so it saved the request and wrote no fixture. Now
`fixture-author.js` asks `ask-model` with the circuit's steps, what it takes and returns, how it ends and, where they
fit, the catalogue's own cases. It names every call the agent must answer. It asks again, at most five times, naming what
was wrong. It is never told what the circuit answered, so a fixture that holds is a comparison.

### A published circuit runs as its kernel runs it

A circuit the estate or the catalogue publishes passes one value from step to step, as the SDA kernel does. A
transformation replaces the value. A named call answers an envelope with its result at `resultPath`. A for-each makes one
call for each item. Until this change the page ran these by the law of a circuit being written, in which each step reads
the others by name, so no fixture on such a board could run. `published.js` holds the law, and `from-sej.js` runs it.
Of generation 67's 78 published fixtures, every one that makes no call answers exactly what the catalogue expects. The
others name the call nothing here answers, rather than failing.

A board opened from a run holds only what the run did. When the agent is asked, it reads the run's declaration, from the
catalogue or the estate, and uses it only where it declares the same steps in the same order.

### What the person watches

Each ask is a row on the board while it goes:

- its `ask-model` run, linked to Run analysis and drawn on its circuits from its stream, as the Coding agent draws a
  turn's run (`workbench/js/run-circuits.js`), fitted whole to the row;
- how long it took, and what the page found when it ran the draft: a call with no answer, an answer under no step's
  name, a reply cut off, or a refusal;
- what the agent read and what it answered, as it came.

The page's check of each draft is played on the circuit itself, as **Run fixture** plays one. It lights each step and
shows where it stopped. The newest ask is open and earlier ones fold to one line, so nothing in the toolbar scrolls. A
draft keeps its asks under **How the agent wrote it**.

### What the replies showed

On 2026-12-14 the agent's first replies failed for two reasons, and both are now handled:

- It filed a call's answer under the provider's name. The page now takes it as the step's where only one step calls
  that provider, and names the steps outright.
- It copied a whole published example into a reply that was then cut off. The cases shown are now short, and a reply
  that was not JSON is asked for again, shorter.

Checked in the desktop app from this checkout:

| Board | Circuit | Asks | Result |
| --- | --- | --- | --- |
| Explorer, opened from its run | `parse-frontend-syntax` | 1 | added in 5.7 s; before, 5 asks and no fixture |
| Explorer | `list-ontology-declarations` | 2 | the first expected a refusal and was asked again |
| API catalogue | `list-ontology-declarations` | 2 | added |
| Maintenance | `ask-system-one` | 1 | added |
| Run analysis | `ask-model` in a run | 1 | added |

### Worked out from the circuit before any model is asked

The owner, 2026-12-14: "The scenario circuit already has a freakin input shape and outcome shape so the payloads are very
predictable." A press of **Ask agent to create fixtures** now tries three sources in turn, each a row on the board:

1. **A run of the circuit.** Its records hold every step's payload (`from-run.js`). Staging's runs record each step's
   contract but no values today, so the row says so after the first run it reads.
2. **The circuit's own structure** (`from-structure.js`). Each step says what it reads of an answer and what it compares
   it with. Each call is answered with exactly that, and every choice of those values is run on the steps until one reaches
   a declared success. No model writes any part of it.
3. **The agent**, as above, only where the structure reaches no success. The structure's row says which step stopped it
   and why.

A published circuit takes its input from a published case, else one its schema accepts. Where a step names the capability
the next one calls, and its structure can't say which, TypeSafe System One is asked one typed question per step: which of
the ids that step's own statement names, or unknown (`choose.js`). Of generation 67's 70 commands, 64 are worked out this
way and verify.

A circuit the rules wrote from code takes the same approach:

- In a page controller, the page's own rules answer every step they decide (`fixture-author.js answered`).
- A call nothing else decides gives what its kind gives: an object the page makes, or the fields read of it.
- When an operator refuses a value, the engine names the part that refused. The page evaluates that part's operands on the
  run's own values. The input or answer that held the refused value gets one of the kind the refusal names, and the search
  starts again. For example, `OPERAND_NOT_NUMBER` gives a number and `OPERAND_NOT_LIST` gives a list.

A converted file's circuits also run the circuits of the files it links to: `convertedOf` now keeps the reader's
`linked` sources, and the board's world holds them.

Checked over 21 files as Convert to SEJ reads them, with the local reader (`tools/frontend-kernel/writing/linked.mjs`):

| Files | Circuits | Verified from structure | Left to the agent, and why |
| --- | --- | --- | --- |
| `circuit-runtime.js` | 99 | 99, each in under 0.2 s but `render` (239 steps, 1.1 s) | none |
| 20 others, page controllers and libraries | 60 | 53 | 4 in `when.js` need a date such as `2026-12-14`; 1 in `playback-clock.js` needs a position inside its range; 2 more |

System One is asked nothing for these. No choice in them is left open by structure that a typed question could settle:
the seven left need a value of a shape the code checks but never states.

## The engine's own evidence, the rest of its tests and Maintenance's panels, 2026-12-12

The shared engine plan at sfx-website `5bc7d284` (`docs/sej-engine-integration.md`, unchanged there since `72ec4e04`), taken to the
end of its own scope. The engine's code was already at that revision, with the departures recorded above. Two things were not:

- The plan's Tests list was held over the API catalogue's sources and scenes alone. The engine design's own scenes, graphs and sweep
  were in no test, so the nested scenario runs of decision 9 and the worked repairs of decision 10 were never run.
- Maintenance's lens was a frozen panel (`max-height: 44vh`), and Maintenance declared no panel at all (decision 7).

### What was built

- **The engine's design evidence**, `design/engine.json.gz`. It is the circuit maintenance design at `5bc7d284`, read from git at that
  revision, never from a working tree:
  - the 11 scenes that author (`data/sej.json` `authors`), each as the SEJ world it starts with and each beat's edits: 317 beats, 91
    of them with edits;
  - the 7 scenario graphs, with each scenario's SEJ and fixtures;
  - the sweep, and the classes, routes and landings it is held to;
  - the 63 canonical feature specs.

  Only `sej/sej.test.mjs` reads it. Neither client serves it. No script in this repository reads sfx-website (see `2be1909`), so it was
  made by a scratch script from `git show 5bc7d284:designs/circuit-maintenance/…`.
- **The rest of the plan's Tests**, in `sej/sej.test.mjs`. The worlds it holds the dock and the classified-data rule over are now the
  kept sources, every world the API catalogue's scenes pass through, every world the engine design's scenes pass through and every
  scenario graph. Six tests were added:
  - every scene's edits apply, and after each beat every source they touched carries its spec in step with its SEJ (`featureOfSource`);
  - every scenario graph holds `sej/contracts/graph.schema.json`, each scenario resolves into a circuit as the estate keeps it
    (`circuitDocOfSej` with `estate`), and every fixture reaches its declared outcome through a kernel. Each scenario a step runs is
    executed through the same kernel, never answered by the fixture. That is OV3's ten fixtures and `call-mcp-tool`'s for-each;
  - the sweep holds `sej/contracts/sweep.schema.json`, every class it finds has one route and one landing, and every author-route
    class's worked repair (`sweepRepairOf`) holds on its fixtures through a kernel;
  - an optional input is required by no call made to its capability in a fixture run, and its Gherkin type cell reads back as optional;
  - a rule whose findings are all repaired, each repair applied as the dock applies it, keeps its row (`rp-done:<rule>`) with what was done;
  - no kept source, kept spec, scene world or dock view names a credential by anything but a reference, and no value a scene types is
    kept anywhere, the engine design's evidence included.
- **Maintenance's panels** (decision 7).
  - `workbench/data/look.json` declares `panels` under the engine's panels contract, bundled into
    `workbench/contracts/look.schema.json`:
    - the lens beneath the canvas: `.stage > .below`, its top edge, `--below-h`, 120 to 1,200 px, first 380;
    - the experience board in the lens: `.below .xp-board`, its bottom edge, `--xp-h`, 160 to 2,000 px, first 900.
  - `workbench/js/page.js` runs `resizable` after every redraw. Sizes are kept in `localStorage['cm-panels']`, and the handle's words
    are `surface.split`.
  - `workbench.css` sizes each panel by its variable. The lens's `max-height: 44vh` is gone, and so is the rule that lifted it for the
    experience page.

### Where the platform departs from the design

- **Maintenance declares no `agent` panel.** The design's dock is `.stage > .ag-dock`. The platform's dock is the shell's panel `agent`.
- **No strip or source panel.** The design's `strip` (`.below > .sej-strip`) and `source` (`.below > [data-t="source-panel"]`) panels
  belong to its authoring screens. Maintenance draws neither beneath its canvas, so neither is declared. The strips the platform draws
  are in the dock.
- **No review page width.** The design's review page (`.rv`) is a page of its own. Maintenance's ontology review is a view in the same
  stage, so the lens is its panel.
- **The reference rule is held over what the platform keeps.** The design's OV3 graph mocks its `routed-credential` step's answer as
  `{"credential": "reference only"}`. That is a placeholder, neither a secret's value nor a reference, and the design's own check never
  walks its graphs. The platform keeps no graph, so the rule is held over its own sources and specs, the API catalogue's scene worlds
  and the dock over each. The engine design's evidence is held only for a value a scene types.
- **Still no carrier step on a fixture.** The design's carrier case is Run Analysis's fork fixture. It holds only after that plan's
  feature specs and its repair chapter, so it is that plan's to hold.

### Tests

- **`sej/sej.test.mjs`: 17 of 17.** The new tests were written after the engine, so ten mutations were made in a scratch copy of the
  tree. Each was caught:
  - `applySejEdits` no longer brings a touched source's spec back in step;
  - a step that runs a scenario is answered by the fixture;
  - a nested run goes through another kernel;
  - a worked sweep repair writes no fixture;
  - what a capability takes requires its optional inputs;
  - the Gherkin type cell drops `(optional)`;
  - a rule whose findings are all repaired loses its row;
  - a kept fixture names its credential by a value;
  - a kept fixture keeps a value a scene types;
  - the lens's `max-height: 44vh` comes back (caught by the panel test below).
- **`workbench/scenes.test.mjs`** gains *no frozen panels*. Every panel the look declares is drawn on a screen the four scenes pass
  through, and sized by its variable alone. It was red until the panels were declared.
- **Every suite.** Circuit tests: 712 of 720 pass. Eight fail, none of them in this work:
  - the coding agent's repair scene, four, as before;
  - the experience export, four: its kept exports no longer match, because the capability experience's data is being changed in this
    checkout by that work, in flight (the digests of `experience/data/kinds.json` and of the authored OV3 contract).

  The frontend publication tests pass 20 of 20, and the desktop frame tests 8 of 8.

### Verification

Signed in to staging, on `?run=321bffd5-2dc3-7ed3-c468-1eaba69bf3b1` (`request-capability-from-objective-v3`). Checked in the web app from
this checkout's image, served by its own gateway over HTTPS on 127.0.0.1, and in the desktop app from this checkout. Both went the same
way:

- The lens opens at 380 px, with its handle on its top edge, titled in the splitter's words.
- Dragged up 150 px, it is 530. ArrowUp on the focused handle makes it 546.
- A double click hides it, with its handle still in reach. Enter brings it back at 546.
- A click on a part redraws the page: still one handle, still 546.
- After a reload it is 546, kept as `{"lens":{"size":546}}`.
- Dark and light both hold it.
- No request but reads was sent, and no page error was raised.

Run `321bffd5`'s UI/UX contract draws no experience board, so the board's handle is held by the scene replay alone. Nothing was
deployed. The plan's order of work ends with the owner's local proof, then one push on the owner's word.

### Still to do

- **Everything the sections above leave to declarations, unchanged.** That is a read that serves a capability's feature spec, and
  `author-capability` keeping it; input types, bindings and fixtures in a read; a read of each scenario's SEJ and fixtures;
  `read-capability-operations`; an estate-wide count of operations by kind; and worked repairs authored through `author-capability`.
- **Run Analysis's dock and panels** are its own plan's (decisions 13 and 14), which is being taken in this checkout.
- **A carrier step on a fixture**, with Run Analysis's fork fixture.
- **The owner's local proof, then one push.**

## The estate's declarations in the API catalogue, 2026-12-12

This section covers what the sections above left to declarations. Each change was declared from the API catalogue page and
published and activated there, in the desktop app from this checkout. Nothing changed in the API host, the kernel or their images.

### What was declared

**Three reads of a capability as the estate declares it** (generation 56).

Each read is routed `GET /sfx/v1/circuits/{id}/feature|operations|fixtures` for the person (`callers: ["user"]`). The capability's ID
is its only input (`$path.capabilityId`). Each is a command of three steps:

- `prepare` builds the reader's request: one statement over `sfx-estate-database`, with the ID bound as `@input`. The statement
  refuses an ID with any character outside `[a-z0-9.:_-]`.
- `read` invokes the estate's `sql-database-reader`, configured as `read-estate-sql-object` invokes it.
- `answer` gives an `api-response.v1`:
  - 200 with the read's members;
  - 400 `CAPABILITY_SELECTION_INVALID`;
  - 404 `CAPABILITY_NOT_FOUND`, or for the feature read 404 `CAPABILITY_FEATURE_NOT_DECLARED`;
  - anything else `…_UNAVAILABLE`.

| Command | Answers | From the estate |
| --- | --- | --- |
| `read-capability-feature` | `capability-feature.v1`: the feature's ID and namespace, its version and binding role, its definition and source digests, its source path, name, description and scenarios, and its Gherkin text | the capability's feature version (its CANONICAL binding, else the newest), that version's semantic definition, and the source content it names |
| `read-capability-operations` | `capability-operations.v1`: each scenario with its inputs and their schemas, its execution authority's operations whole, its ports with their configuration, and its outcomes | each scenario's execution authority, its port and contract definitions, and its outcomes |
| `read-capability-fixtures` | `capability-fixtures.v1`: each fixture the capability owns, with its profile, digest and document, its cases and their port mocks | `model.fixture`, `fixture_case` and `fixture_port_outcome` |

**A fixture twin for each read** (generation 56): `read-capability-feature-fixture`, `read-capability-operations-fixture` and
`read-capability-fixtures-fixture`.

- Each twin keeps its command's `prepare` and `answer` steps.
- Its `read` step is a declared read (`sda-embodiment-plan-port.v1`) that answers a real staging answer, as the twin above does:
  - `sql-database-reader`'s feature;
  - `analyze-provider-bindings`' operations;
  - `deliver-capability-change-api`'s fixtures.
- Each fixture expects that answer, with status 200. The SEJ engine evaluated each answer step on its fixture before anything was sent.
- The commands themselves carry no fixture. A fixture on the real command would read the estate, not a mock.

**`author-capability` keeps the spec and fixtures it is given** (generation 57). Its compose step writes two members into the document
it stores. Every other step is as served.

- `feature`: the declaration's feature, as text or an object, else null.
- `fixtures`: the declaration's fixtures, else an empty list.

**`author-capability-fixture`**, its twin (generation 57).

- Its compile, compose, digest, complete and answer steps are the command's.
- Its store step is a declared read that touches no table. It reads back the document the steps composed, with the digest they
  computed, as the estate reads back what it stores.
- Its fixture authors `analyze-financial-position-modules` whole, from the estate's reads:
  - its intent;
  - its root scenario's given, when and then;
  - its two input fields, typed;
  - its variants `NORMALIZED` and `NO_EVIDENCE`;
  - its five ports with their configuration, the model lane's credential named by reference only;
  - its 2,571-character feature spec.
- It expects `AUTHORED` with digest `sha256:5bca72aa…`. That is the digest of the document compose made with the spec in it, so the
  run proves the spec was kept.

**Maintenance reads a circuit's operations whole.**

- `clients/api/workspace.mjs` forwards `/workspace/circuits/{id}/feature|operations|fixtures` to the routes, in both clients. Only
  the ID leaves; a client query is refused (`CAPABILITY_DECLARATION_QUERY_INVALID`).
- `workbench/js/page.js` `operationsFor` reads the operations once, for the circuit the person stands on.
- `workbench/js/graph-of.js` takes two things from that read, and says it did (`read.operations`):
  - each call's scenario;
  - each for-each's collection, element paths, body, provider and bound.

  Without the read, those are drawn absent, as before.
- The engine's graph contract admits a call whose target no read gives (`targetScenarioId` null) and the graph's `read.operations`.
- The sweep (`workbench/js/sweep-of.js`):
  - no longer counts a for-each read whole as an operation read only by its id and position (`operation-unread`);
  - names the operations read among its reads;
  - still counts a project-state, because the graph draws nothing it projects.

  The class's words (`sej/data/repairs.json`) and the need's (`workbench/data/needs.json`) say what landed.

### What the kernel did

| | Generation 56 | Generation 57 |
| --- | --- | --- |
| Published | run `58a50490`, candidate `56@84457022` | run `74c216ff`, candidate `57@e0e3763f` |
| Activated | run `1fcc6efa`, `ACTIVATED` | run `5c49695e`, `ACTIVATED` |
| Fixtures | 73 of 73 passed. The three twins are 71 to 73, each ending in its 200. | 74 of 74 passed. The twin is 74, `AUTHORED` with exactly the digest the engine predicted. |
| Served after | 67 commands, 42 routes | 68 commands, 42 routes |

- **Each publish request was checked before it was sent.** It carried every other command, its fixtures and every route exactly as
  served, checked against the active read taken just before publishing.
- **The twin's digest matching the engine's** shows that the kernel's `json-canonical` and `sha256` and the engine's agree on a
  canonical document of 7,771 characters.
- **`author-capability`'s own two fixtures (68 and 69) expect `INCOMPLETE`.** That is a refusal, so it proves nothing. Those fixtures
  were published before this work, and the page cannot remove a fixture.
- **Live, each route answered in 1.6 to 1.9 s.** An unknown capability answers 404 `CAPABILITY_NOT_FOUND`.

### What the estate holds

Statements run through `execute-estate-sql` on staging read these counts. No published read gives them.

- **Features.** 867 capabilities are in the current model. 581 have a feature, and 571 of those have text (the largest is 54 KB).
- **Fixtures.** 222 capabilities own fixtures: 1,171 fixtures, 1,157 cases and 710 port mocks.
- **Operations by kind:**
  - invoke-port: 3,781, in 755 capabilities;
  - invoke-scenario: 500, in 99;
  - for-each: 21, in 18;
  - project-state: 3, in 2.

### Where the platform departs from the plan

- **No SEJ is read, because no read serves one.** What the estate keeps of a scenario is its execution authority, ports, contracts,
  outcomes and fixtures, and the operations and fixtures reads give those whole. The engine lays its whole graph out from SEJ, so that
  graph stays closed.
- **The estate's specs are not the engine's canonical spec.** The engine's `featureOfGherkin` refuses them:
  - `sql-database-reader`'s spec has no `@capability` tag;
  - OV3's spec has a data table with no step before it (line 18).

  So Maintenance draws nothing from the feature read yet and runs no spec finding over it.
- **No count of operations by kind was declared.** The capability experience's `read-estate-scenario-graphs` (committed in `48e6ec8`,
  not yet published) gives every capability's scenarios and their operations by kind, a page at a time. The count will be made from
  it, not declared twice.
- **`author-capability`'s language can't declare every capability whole.**
  - It types every field, from six JSON types. `sql-database-reader`'s `input` has no type, so that capability can't be authored
    whole. Of 60 capabilities with one scenario, ports alone and a spec, 14 have a field with no type, or one typed only by `const` or
    `enum`.
  - It names each port `{capability}-{step}`, so a port the estate names otherwise (`sim-model-compose`) gets a new ID.
  - It keeps a field's type, not its bounds (`minLength`, `maximum`).
- **Worked repairs were not authored.** `author-capability` now keeps a spec and fixtures, but the dock does not yet send it a
  repair's declaration on the person's word. What it stores is kept in the declaration store, not declared into the estate model.

### Tests

- **`workbench/operations.test.mjs`, 6 tests**, over the retained reads. They check:
  - each call names its authority's scenario;
  - each for-each carries its authority's members;
  - a target no read gives is null, and the contract holds;
  - the sweep counts a for-each as unread until the read gives it whole, and names that read.

  The tests were written after the code, so 12 mutations were made in a scratch copy, and 11 were caught. The one missed, not counting
  a project-state once its circuit is read whole, can't be told apart on these reads: `analyze-provider-bindings` has no project-state,
  and only 2 capabilities in the estate have one.
- **`deploy/frontend/gateway.test.mjs`** checks that the three reads pass through. A client query is refused before anything is read,
  and only the ID leaves. Of four mutations, three were caught. The fourth, sending the query on with the forward, is equivalent: the
  refusal returns first.
- **Every suite.**
  - Maintenance's and the engine's tests (`workbench/*.test.mjs`, `sej/sej.test.mjs`): 140 of 140.
  - Circuit tests: 765 of 778 pass. Thirteen fail, none of them in this work:
    - the coding agent's repair scene, four, as before;
    - Run Analysis's claim checks, nine (`agent/inspection.test.mjs` and `run-analysis/scenes.test.mjs`), whose data that work is
      changing in this checkout.
  - The frontend publication tests pass 20 of 20, and the desktop frame tests 8 of 8.

### Verification

Signed in to staging, on `?run=321bffd5-2dc3-7ed3-c468-1eaba69bf3b1` (`request-capability-from-objective-v3`). Checked in the web app
from this checkout's image, served by its own gateway over HTTPS on 127.0.0.1, and in the desktop app from this checkout. Both went the
same way:

- The page read `/workspace/circuits/request-capability-from-objective-v3/operations` once and got 200: `capability-operations.v1`,
  6 scenarios and 26 operations. The web app read it 98 s in, behind the circuit's other reads; the desktop app read it 42.8 s in.
- The circuit and its lens drew with it, and a redraw did not read it again.
- No request but reads was sent, and no page error was raised.

Nothing was deployed. The code stays in this checkout for the owner's proof.

### Still to do

- **The count by kind**, from `read-estate-scenario-graphs` once it is published, so the sweep places every operation.
- **Spec findings over the estate's own specs.** The engine reads the estate's Gherkin (its tags, and tables after a step), or the
  estate's specs are made canonical.
- **Worked repairs** sent to `author-capability` on the person's word, and a declaration that takes a stored document into the estate
  model.
- **`author-capability`'s language:**
  - a field of any JSON;
  - the estate's own port IDs;
  - a field's bounds.
- **Retire `author-capability`'s two `INCOMPLETE` fixtures.**
- **What a project-state projects**, drawn and read.

### Evidence

`docs/maintenance/evidence/2026-12-12/` holds two files, scanned for anything that reads as a credential's value:

- `estate-reads/reads.json.gz`: the reads the tests hold, GET only through the saved `sfx login` session.
- `catalogue/generations.json.gz`: generations 56 and 57, each with the plan staged, the page's steps, the activation receipt and the
  active manifest after.

## Scene and screen coverage, and the runtime kernel on every page, 2026-12-12

The owner adopted sfx-website `5172b181`. Its integration README (`docs/integration/README.md` there) gives each of the five plans
written for this repository a coverage map. A plan is done only when its gate exits 0. The same revision stands the runtime
kernel over every provider in every circuit: the shared engine plan's decision 11, Run analysis's 17, the coding agent's 25, API
catalogue maintenance's 17 and the capability experience's 16.

### What was built

- **The runtime kernel on every page**, by the one rule `sej/js/kernels.js` keeps: the kernel the provider's profile names, else
  the run's, so the estate's providers stand under Node.
  - Maintenance's layout and lights: `5593e7b`.
  - The console's five views: `039f0d5`.
  - The alignment page's "runs on Node": `be3725b`.
  - The API catalogue, the Lifecycle's route and fold, Run analysis, New run's fork and the coding agent: `943eeb2`.
- **The coverage gate** (`d215fa2`, [the guide](../coverage/README.md)):
  - the five maps and their two contracts in `docs/coverage/`, each map the design's byte for byte;
  - the recorder, `tools/coverage/evidence.mjs`;
  - the gate, `tools/coverage/coverage.mjs`, with the design's verifier.
- **Every replay writes its beats** under `SFX_COVERAGE=<plan>`. Each names a beat as its map does, and each hook as the design's act
  names it: Maintenance's, the API catalogue's, the Lifecycle's, Run analysis's and the coding agent's.
- **Maintenance's replay plays every scene the map lists.** `design/workbench.json.gz` is now the circuit maintenance design's own
  `bundle()` at `5172b181`, made from `git archive` of that revision in scratch: 17 scenes, each the document the map names by
  digest. It was at `5a9a315e`, with 4 scenes. The replay stops a scene at the first act the page can't do yet, and stays red until it can.

### Where the plans stand

Each gate's last lines, at `2ba0162`. The ledgers are `docs/coverage/<plan>.evidence.json`:

```
sej-engine: 36/431 beats held, 0/108 screens captured, 922 findings (run 1, beat 420, capture 482, panel 8, contract 10, style 1)
sej-engine: not complete
api-catalogue-maintenance: 799/799 beats held, 0/161 screens captured, 725 findings (capture 682, panel 22, contract 19, style 2)
api-catalogue-maintenance: not complete
coding-agent: 258/281 beats held, 0/69 screens captured, 343 findings (run 1, beat 24, capture 304, panel 4, contract 9, style 1)
coding-agent: not complete
run-analysis: 61/119 beats held, 0/32 screens captured, 225 findings (run 1, beat 65, capture 142, panel 9, contract 7, style 1)
run-analysis: not complete
capability-experience: no tool has written evidence into .coverage/capability-experience/ (run each with SFX_COVERAGE=capability-experience)
```

No plan is complete. The capability experience's plan has no scenes, so only the capture tool can write its evidence.

### What the gates found

- **Maintenance holds 36 of its 431 beats at `5172b181`.** Each scene stops at the first act the page can't do yet:

  | Scene | Beats held | Stops at |
  |---|---|---|
  | agent | 0 of 44 | `view:agent`: the page has no agent view |
  | compose, kernels, sej | 1 of 54, 1 of 28, 1 of 37 | `input:feature`: New takes no feature spec |
  | mcp | 18 of 21 | the hover on `reveal-spec` |
  | ontology | 2 of 23 | `spec-check:spec-outcome-unsaid` |
  | provider-cloud, -library, -model, -scraper, -service | 0 of each | `view:providers`: the page has no providers view |
  | repair-estate, sweep | 0 of 11, 0 of 20 | `rv:repair-estate`: the review can't repair across the estate |
  | repair | 1 of 12 | `rp:fetch-finance15-module:…` |
  | scenarios | none | its start: the page doesn't know the `graph` verb |
  | source | 1 of 20 | `act:source` |
  | troubleshoot | 11 of 21 | `act:write-outcome` |

- **The spec reveal throws in Maintenance once a circuit carries a feature.** Its `data/kinds.json` uses only the `json` language
  profile. The design adds `gherkin`, so `Cannot read properties of undefined (reading 'tabWidth')` is thrown for any feature.
  The coding agent's languages, Run analysis's look and the API catalogue's kinds already carry Gherkin.
- **The API catalogue and the Lifecycle hold every beat,** 799 of 799.
- **Run analysis holds 61 of its 119 beats.** The invisible, recover and regression scenes hold all their beats. The others stop:
  - blocker, at a `pick:`;
  - agent, at `station:choose`;
  - ssms, at `tree:db:evidence:table`;
  - portable, after 3 of its 9 beats, at `tree:package:1`.
- **The coding agent holds 258 of its 281 beats.**
  - The repair scene stops at `rp-auto:scenario-unproved`.
  - 21 beats press an example, an attachment, the way back or the list. The replay answers these without a drawn control, so
    their hooks read as missing.
- **No screen is captured.** No panel and no contract or stylesheet has evidence. Their tools aren't built yet.

### Departures and findings in the design

- **The maps were never committed in sfx-website:** its `.gitignore` ignores `coverage/`. They were taken from a clean export at
  `5172b181`, and each map's digest is the one its plan names.
- **The capability experience's map names `live-circuit/circuit/experience.html`,** which doesn't exist. `/circuit/experience` is
  served by `explorer.html`.
- **Paths:** the contracts' descriptions and `exampleOf` name `docs/<plan>/coverage`, but the README places them in `docs/coverage/`.
  The platform keeps the README's place.
- **The kept Run analysis and coding agent scenes are evidence made from the design,** mapped to the pages' contracts, not the scene
  documents. Their beats are the map's: Run analysis's at `72ec4e04` and the agent's at `5bc7d284`, and neither design's scenes
  changed up to the pin. Each test holds that the kept acts line up with the map's hooks.

### Still to do

- **`tools/coverage/capture.mjs`,** for 2,010 captures across the five plans. Each opens the web app in the inspection browser and the
  desktop in Electron, as `desktop/test/experience-desktop.mjs` does, with the page's reads answered from the kept evidence. Maintenance's
  scenes need the design's estate answered as the page's reads answer it.
- **Panel evidence,** on the first capture of each panel's surface.
- **Contract and stylesheet evidence:** each design contract held by every document registered to the platform contract it became, and
  each stylesheet carried value for value.
- **Maintenance at `5172b181`:** the agent view, the providers view, the feature spec typed in, the review's repair across the estate,
  the sweep, scenarios (the `graph` verb), source, and the spec reveal. Adopted the same day, apart from the departures
  [the next section](#maintenance-at-sfx-website-5172b181-2026-12-12) records.
- **The coding agent's replay** presses the person's examples, attachments, way back and list through the page's own controls.
- **Run analysis's** blocker, agent, ssms and portable scenes, and the coding agent's repair scene.
- **The engine's own design evidence,** `design/engine.json.gz`, at `5172b181`.

## Maintenance at sfx-website 5172b181, 2026-12-12

The circuit maintenance design at `5172b181` was merged into Maintenance three ways. The base is `5a9a315e`, the revision last
adopted, and the platform's files were kept wherever they had departed from it. The owner's sweep committed the merge as `cef0fc3`
and `2c63512`. The commit after them makes it stand on the live page and draws its new panels.

### What was adopted

- **Modules.** The merge covers `app`, `draw`, `estate`, `experience`, `lens`, `lights`, `mcp`, `model`, `ontology` and `scene`.
  - New: `components`, `declaration`, `needs`, `providers`, `raw`, `sejed`, `source` and `strip`.
  - `declaration` takes `sha256`, `canonical`, `configurationOf`, `selectsOf` and `returnOf` from the engine
    (`sej/js/declaration.js`); it doesn't copy them.
  - `layout` and `morph` stay the platform's, because the platform's layout already stands the kernels over the providers.
- **Data and contracts**, merged as JSON. The new `kernel` and `authoring` documents are in the registry.
- **`workbench.css`** gains the styles for:
  - the providers' view;
  - the authoring receipt and the declaration whole;
  - a capability's source and its raw editors' findings;
  - what the backend must add;
  - the expression editor;
  - a composed component;
  - a run's resolutions.

  Three things stay out:
  - the agent view's, the review page's and the scene player's styles, because none of them is served;
  - the design's colour block, because the platform's is kept;
  - the kernel wires and art plates, because `sej/sej.css` already holds them.

### What the platform holds

- **The engine's view of the page's data** (`js/engine.js` `engineOf`). It is the page's data, with the engine's own `sej`, repairs
  and operators beside it. Every other member is read through to the page's data as it stands, so what the page reads later is the
  engine's too.
  - Every call into the shared engine goes through it.
  - Before it, the live page threw on the strip, the spec reveal and the expression editor. The live page holds none of the design's
    `sej`, so they failed with `Cannot read properties of undefined (reading 'identity')`.
- **One way to run fixtures.** Run it's fixtures are `js/repairs.js` `fixturesHtmlOf`, drawn over `worldOf`: every circuit read,
  with the approved repairs in place.
  - Each fixture is a chip named by its label, with *Write a fixture* beside them.
  - `js/app.js` runs them (`fixtureRunsOf`), and the circuit lights along the one shown.
  - The design's second world, made of the open and added circuits only, is gone.
- **Kernels through one helper** (`js/model.js` `kernelsHeld`). It takes the engine's kernels, then the provider profiles the estate
  keeps (`D.kernels.profiles`), then a port's entry language. The live page reads no profiles yet, so its providers stand under the
  run's kernel.
- **The providers aren't read.** No published read serves the providers, their ports or their sources.
  - Their view says so (`providersUnreadOf`, `surface.providers.unread`), and opening one opens nothing.
  - Before this, the viewbar's *Providers* threw on the live page.
- **The kernel's schemas aren't read.** Where `D.kernelSchemas` doesn't hold a schema, a part is judged by its contract keywords alone
  (as `memberSchemaOf` already did), and the raw editor says so (`source.raw.unchecked`).
  - Before this, every operation with a binding was refused for a `$ref` that couldn't resolve.
- **Code in colour.** A field whose words name a language Maintenance keeps a profile for is drawn in that language's colours.
  - The code-in-colour test now holds Gherkin as well as JSON.
  - Five fields that take JSON now say so: the sample input, a provider's entry, its host authority, the port and the provider
    contract.
  - A node's `value` is typed in JSON's colours.
- **The dock on the replay's screen.** `workbench/replay.mjs` `screenOf` is the page plus, while it's open, the shell's dock, as the
  API catalogue's replay draws it. The repair scene now plays whole.
- **The live page's data in the tests.** `workbench/live-shape.test.mjs` replays every scene on Maintenance's data without the
  design's extra documents. It holds that no act crashes, that the providers' place says they aren't read, and that the engine reads
  the page's data as it stands.

### What stops the six scenes, and what holds them

Each stop below is open work, item 1 of [what remains](../coverage/README.md#what-remains). None is a departure: the scene is held
when it plays whole. The rule for each is the API catalogue's: the design's act stands in for the backend only on the design's
estate in a replay, and the live page admits it through the API or draws it as not available yet.

- **`agent` stops at `view:agent`.** Held by drawing the design's agent view, with its session on the design's estate and the
  person's own conversations, through the coding agent's commands, on the live page. Its dock stays the shell's panel `agent`.
- **`kernels` stops at `kernel:java`.** Held by drawing the kernels the estate keeps (`D.kernels`). The design's estate keeps a
  Java kernel; the live page's are the runtime kernel's Node, Python and C#. Since 2026-12-23 the live page keeps Java too.
- **`repair-estate` stops at `changes:submit`.** Held by Submit sending the change set, approved repairs included, to
  `author-capability`, and drawing its receipt (`rc-stage`). *Author them* (`rp-author`) stays as the one-capability way in.
- **`sej` stops at `run-worked`.** Held by Run it working the capability's own steps on the design's estate; on the live page it
  admits the run on the person's word and reads its evidence.
- **`source` stops at `need:keywords`.** Held by the change set naming every need the backend must meet by declarations, the
  kernel's needs among them, not only what a sweep class waits on.
- **`sweep` stops at `sweep-open:scenario-call-unread`.** Held by a read class settling by the person's read where the sweep is the
  design's; the reader settles it beforehand only where the sweep is the page's own.

The design's provider profiles stay in the tests' estate. They profile the coding agent design's sample programs, and `kernelsHeld`
takes them there as it would take the estate's. The record above that says provider profiles are not taken describes the engine's
data, which still holds none.

### Where the scenes stand

| Scene | Beats held | Stops at |
|---|---|---|
| compose, mcp, ontology, repair, scenarios, troubleshoot | all | — |
| provider-cloud, -library, -model, -scraper, -service | all | — |
| agent | 0 of 44 | `view:agent` |
| kernels | 11 of 28 | `kernel:java` |
| repair-estate | 9 of 11 | `changes:submit` |
| sej | 18 of 37 | `run-worked` |
| source | 18 of 20 | `need:keywords` |
| sweep | 8 of 20 | `sweep-open:scenario-call-unread` |

Eleven of the 17 scenes played whole at the time. All six stops subsequently cleared in
[saved replay](../integration-status.md#saved-scene-coverage). The shared engine plan's gate, at
`8aa2f80`:

```
sej-engine: 335/431 beats held, 0/108 screens captured, 609 findings (run 1, beat 107, capture 482, panel 8, contract 10, style 1)
sej-engine: not complete
```

It held 36 at `2ba0162`. No screens had been captured at that point.

### Work listed on December 12

- **Providers as their own place** (the design's decision 7, `/circuit/providers`), once a read serves them.
- **The kernel's schemas**, read from where the kernel publishes them.
- The six scenes and the capture, panel, contract and stylesheet checks for this map
  later passed. See the [current register](../integration-status.md#shared-sej-engine)
  for the separate live checks.

## Publishing any number of capabilities, 2026-12-17

The API catalogue maintenance design at sfx-website `de630e6d` adds decision 18 of its integration plan: a **Publishing** tab
(`?view=publish`) that publishes one capability, two, three or any number, and never the whole catalogue. It answers
[the design request of the same day](../request-catalogue-publishing-design-2026-12-17.md). The platform had adopted the plan
through `6b6cae97`; this adds only Publishing.

### What was adopted

- **Modules.** `js/publishing.js` (the model) and `js/publishing-draw.js` (its drawing), the design's whole, with their imports
  moved to the platform's paths. `js/app.js` is merged: the tab on the view bar, its canvas and lens, its popups and trail.
  The scenes' person switch is drawn in the replays only.
- **Data and contracts.** `data/publishing.json`; the `publishing`, `change-request` (`host-catalog-change.v2`), `receipt`
  (`host-catalog-receipt.v2`) and `plan` (`host-catalog-activation-plan.v1`) contracts, registered. Also:
  - `surface.json` gains the design's `publishing` words;
  - `look.json` gains the `lens-publish` panel and the publishing sizes;
  - `scene.schema.json` gains the publishing covers and a scene's `start.basis` and `start.faults`.
- **`api-catalogue.css`** carries the publish lens's panel rule and the `.pb-*` rules value for value.
- **The design bundle** (`docs/maintenance/design/api-catalogue.json.gz`) was made by the design's own `bundle()` from an export
  at the pin. It adds the nine publishing scenes and the store the design's readers took on 2026-12-17 (its active index, the
  publisher's runs and the Foundry's drafts). `design-answers.mjs` puts that store under `store`, so the page's `D.active` stays
  the active read. It is the tests' evidence only.
- **Coverage.** The map is the design's at the pin, and `docs/coverage/design/styles.json.gz` keeps the pin's `catalogue.css`.

### What the page does

- **It reads nothing of its own.** `js/publishing-of.js` projects what the page has already read into the shape the model takes:
  - the active read gives the pointer, the active generation and its index. Each command is named by its document's digest and
    UTF-8 size, its route, callers and calls, and its outline. Each fixture is named by its digest, with the outcome it expects and
    what that proves, as the command's variants classify it.
  - the publisher's retained runs give the runs whose receipts are read so far, and the runs that ended with none.
  - the change set gives the drafts: each command it adds or revises, whole.

  The view is drawn as its absence, with what it waits on, until the active read, a receipt naming the pointer's version, a whole
  publication and an activation have answered.
- **It stands on the active generation alone.** No manifest before it is read, so an earlier generation's index would be a guess.
  The Catalogue view keeps the history.
- **It says what it read.** No published read answers the index alone, so the page reads the active catalogue whole, every
  document with it. Opening a command reads nothing more. The live words (`surface.json` `publishing.live`) say so in the three
  places where the design's words say the page read only the pointer and the index.
- **What it admits**, each on the person's word:
  - *Read again* is the publisher's read.
  - *Publish* is the page's own publication, when what is picked is the whole change set and one command added or revised. It
    publishes only when that request is `host-catalog-change.v1`. When a run with no receipt heads the history, the page's
    publication falls back to the whole catalogue, whose delivery passed the kernel's 195 s limit twice on 2026-12-17. Publishing
    then says the `delivery` need and sends nothing.
  - Anything more says *Not available yet* with the step it waits on (`publishing.json` `exception`), never a refusal: two or
    more together (`change-v2`), Rebase (`pointer`), Activate of a planned candidate (`plan`), Roll back with its checks (`rollback`).
- Staging, ticking, opening a command, a draft, a run or the request admit nothing.

### What waits, and on whom

- **The publisher's exception.** `publish-host-capabilities` stays in the image. The [product contract](../sla/product-contract.md#api-catalogue-change-granularity)
  covers `host-catalog-change.v1`, one addition or revision. What decision 18 needs is `publishing.json` `exception`, made where
  the publisher is kept: any number of changes, an idempotent key, the index by digest, the activation plan, deliveries bounded by
  the change, the conditional pointer, roll back's checks, Read again's index and lost runs, and the v2 receipt. The owner
  decided that on December 17 and the contract covers it. Until the publisher is built, the page holds each step as above.
- **Runs that ended with no receipt.** The tab draws each with the design's evidence: past the delivery limit, no output, no
  generation, the pointer unmoved. The page's `publisherGuard` still blocks pointer moves on them, as it did on 2026-12-17 for
  `799cb6b9` and `9fda3e5c`. The design closes such a run by evidence that includes the time past the kernel's limit. The guard
  derives supersession from retained evidence, never from elapsed time. Which rule closes a lost run is the owner's to decide.
- **What is ticked is not kept.** The drafts are the change set, kept in its session storage. Which of them are staged and ticked
  lives in the page's state, and a reload clears it.

### Verification

- `api-catalogue/scenes.test.mjs` replays all 33 scenes. It holds the nine publishing scenes' ends as the design's `publishingHolds`
  does, with each generation counted from the scene's `start.basis`. It also holds that each authority outcome is a fixture's and
  each revision a change the store recorded.
- `api-catalogue/publishing.test.mjs` (6 tests) holds the projection on the five declarations retained on 2026-12-09:
  - the index and the whole form's size;
  - fixture classification;
  - the pointer's version and what the view waits on;
  - the runs and the runs with no receipt;
  - the view drawn over the change set's command, its request holding `change-request` and weighing less than the whole form;
  - each button's command, never the whole catalogue.
- The API catalogue's other tests and the Maintenance, shell, console sources and kernel contract tests pass. One exception,
  `consumer.test.mjs` "every need has one make", fails with `foundry: github-source has no one make`. It fails the same way on a
  clean export of `57a1b039`, before this change. Later on December 17 `read-source-file` was given its own need,
  `source-file-text`, and the test passes ([Foundry's request](../request-foundry-backends-2026-12-16.md)).
- Coverage: 965/965 beats held, 27/27 contracts held, and every declaration of the three stylesheets carried. 180/208 screens are
  captured. The 28 publishing screens (112 captures) and the `lens-publish` panel need the capture tool. It shoots the web app in
  headless Chromium, which the owner ruled out on 2026-12-13, so it was not run.
- Not verified yet: the walk on sidefx-web-staging and the desktop app. That means opening the tab, opening a command, staging the
  change set's draft, opening What is sent against the whole form, and dropping it. It needs the frontend deploy, which a push to
  `main` starts, and a desktop build.

#### Staging at `2e601ba2`, December 17

- [Run 50181202143](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50181202143) deployed `2e601ba2`. Signed in,
  the web page's Publishing tab said *The catalogue's store could not be read: HOST_CATALOG_RECEIPTS_UNREAD* and never drew.
  The window allowed GET only, and no request was blocked.
- Cause: the page reads the publisher's receipts four at first, then eight at a time, only while a view asks for more
  (`needsHistory`). Publishing did not ask. On staging the newest runs are two with no receipt, so the first receipts held no
  whole publication and no activation, and `storeOf` waited on receipts that were never read.
- Fix: `readsMoreHistory` (`js/publishing-of.js`) reads on while the store waits on the pointer's receipt or on a whole publication
  and an activation, and some of the history is unread. The lens says it is reading until then, and names the failure only once
  every listed run is read. `publishing.test.mjs` holds both.
- This checkout's desktop app, signed in to staging with GET only, drew the tab after 196 s, most of it reading the 5.9 MB active
  catalogue whole. It showed generation 83 active, 17 publisher runs and four runs with no receipt. It read 18 receipts, blocked
  nothing and logged no page error.
- [Run 50194119272](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50194119272) deployed `edf30a64`. Signed in,
  with GET only, the web page drew the same tab after 194 s, with the same generation and runs, and Read again offered. It blocked
  nothing and logged no page error. Most of the wait is the whole active read. The design's budget is the index alone, which waits
  on the publisher's exception.

## Capability, query and command, 2026-12-18

The API catalogue maintenance design at sfx-website `ef3ede04` revises decision 18 (Publishing) and adds decision 19 (Capability,
query and command). The design's [catalogue contract record](https://github.com/BPMSoftwareSolutions/sfx-website/blob/ef3ede04/docs/catalogue-contract-2026-12-17.md)
(`bcf2ad57`) answers the platform's binding of the [capability catalogue contract](../sla/capability-catalogue.md), and its
vocabulary record (`ef3ede04`) answers [the platform's vocabulary request](../request-capability-vocabulary-design-2026-12-18.md).
The platform last adopted at `de630e6d`. Each change was merged three ways, from the old pin to the new one, onto the platform's copy.

### What was adopted

- **Decision 18, bound to the contract.**
  - `publishing.json` `objectives` are the contract's ten service levels and replace `budgets`. `judgeOf` decides every figure the
    page draws, in one of four states. Each objective carries its feasibility, and `reachOf` computes its verdict.
  - The board draws a verdict beside each state. The findings row shows the floor, the wait before admission and a warm request.
    The reach lens draws a bar for each check.
  - A run with no receipt is drawn from its admission: writing within the delivery bound, settled past it. Nothing is withheld for
    it. The receipt has no `closed`. The plan gains the `revision` reason.
  - `HOST_CATALOG_CHANGED` replaces `POINTER_MOVED`. Two scenes are new: `publish-release` and `publish-reach`.
  - `js/publishing.js` and `js/publishing-draw.js` are the design's whole again. `api-catalogue.css` gains the legend, signal and
    reach rules.
- **Decision 19, the words.**
  - Every entry the catalogue serves is a capability. The top bar says **New capability**.
  - Every route shows its operation: `kinds.json` `operations`, read by `model.js` `operationOf` and `operationWord`. The operation
    appears on the capability's *Operation* tile and in its popup, under a route in Publishing, and in a consumer's how line.
  - The coding agent's `follow-agent-conversations` record says `result: stream`.
  - The coding agent page's capabilities (`agent/data/commands.json`) each carry their `operation` in the product contract's four
    characteristics. A read is a synchronous query, a write a synchronous command, and a run an asynchronous command kept as a
    run. `follow-agent-conversations` answers as a stream.
- **Evidence.** The design bundle (`docs/maintenance/design/api-catalogue.json.gz`, 35 scenes) and the frontend kernel's reader
  bundle (`docs/frontend-kernel/design/reader.json.gz`) were rebuilt by the designs' own scripts from an export at the pin. The
  coverage map is the design's at the pin. `docs/coverage/design/styles.json.gz` keeps the pin's `catalogue.css`.

### What the page does now

- **Read again reads.** It reads the active catalogue and the publisher's receipts again, as queries, and admits no run
  (`js/page.js` `readAgain`). The publisher's `read` run `f7c50fdd` is kept as the measured floor of every publisher operation.
- **Nothing waits on a receipt (CAT-STATE).** The page's `publisherGuard` is removed:
  - `moveBlock` reads no run history;
  - before a move, the page reads the pointer again, and the publisher's conditional pointer write refuses a move whose basis moved;
  - Publish stands on the newest receipt read (`publicationBasis`). A run with no receipt at the head no longer turns the page's
    publication into the whole form.
- **The store stands on the measured runs.** The runs `publishing.json` `measured` names (the activation `e8718364`, which is
  also the measured click, and the floor `f7c50fdd`) are read by their IDs through the published receipt read
  (`js/page.js` `readMeasured`). Until each is listed and read, the store says `HOST_CATALOG_MEASURED_UNREAD`.
- **It draws its own figures.** The reads are the page's timed reads of the active catalogue. The opening is the time from
  navigation to its first draw of the capabilities. The design's simulated reads and page never stand in for them. The image
  that serves is the host read's. Its revision is not read, and the tile says so.
- **Who is publishing** is the signed-in person alone. They are an operator once the active catalogue is read, because that read
  is the operator query. The host's binding still decides each action on admission.

### The contract and its documents

- `docs/sla/capability-catalogue.v1.json`:
  - pins the adopted `change-request`, `plan` and `receipt` schemas;
  - binds CAT-STATE to the receipt's `status`;
  - names the publisher's read as the floor;
  - links CAT-SLO-UNBLOCKED's evidence to `moveBlock`.
- Evidence links that commit `700a22d3` and the new `publishing.json` had moved are corrected in the contract and in
  [capability-catalogue.md](../sla/capability-catalogue.md).
- The governing text on Read again is corrected in [capability-catalogue.md](../sla/capability-catalogue.md#terms) and the
  [product contract](../sla/product-contract.md), and the AGENTS.md list of run-admitting actions drops it.
- Departure 4 records the guard's removal. The ledger keeps CAT-STATE and CAT-SLO-UNBLOCKED breached until a client observes it.

### Verification

- `api-catalogue/scenes.test.mjs` (22 tests) replays all 35 scenes, the eleven publishing scenes held as the design's
  `publishingHolds` holds them, with the cost strip's tones and the reach tests.
- `api-catalogue/publishing.test.mjs` (8 tests) holds the projection:
  - a run with no receipt is writing or settled;
  - the measured runs are read by ID;
  - the page's own reads and opening are drawn;
  - who is publishing is the signed-in person;
  - Read again leaves the state to the page's queries.
- `api-catalogue/publication.test.mjs` (27 tests) holds that no run withholds Activate and that Publish stands on the newest receipt.
- `agent/agent.test.mjs` (35 tests) holds each capability's operation to the product contract.
- The other API catalogue tests pass.
- `tools/slo/capability-catalogue.test.mjs` passes 21 of 22. CAT-PAGES stays red, as the contract says it must until the platform
  conforms: the page reads the active catalogue whole (`read-active-host-catalog`), 5.9 MB, and a list of 77 capabilities took
  59.5 s on staging. The fix is the platform's, within today's authority (the governing contract's departure 1): a new read
  declared and published through the API catalogue page. `read-active-host-catalog` already reads the pointer, then the
  manifest, then every document, through `sfx-api-host-catalog-read-port.v1` (`read-pointer`, `read-documents`). The index
  read is the same declaration without the documents, answering each capability by its digest. It needs no host or image change.
- The index read is live. Generation 84 on staging declares `read-host-catalog-index` (GET `/host-catalog/index`, answering
  `host-catalog-list.v1`), and the page served at `bcdff048` opens on it alone. Two visible openings of the web app on
  2026-12-18 asked only the index. Each answered 78 capabilities and 49 routes in 19,437 bytes (249 bytes a capability) in
  8.4 s and 8.6 s, and the list was drawn at 12.2 s and 12.1 s from navigation. That is down from 59.5 s, but it still misses
  the contract's objectives: CAT-SLO-DISCOVER (1,000 ms) and CAT-SLO-PAGE (5,000 ms). The index keeps the active read's
  manifest step, so each list still reads the whole manifest from the store, about 4.3 MB with its fixtures inline
  (departure 2), to answer 19 KB.
- The earlier ledger held 958/1014 beats and 180/219 screens. The refreshed captures include all eleven publishing scenes.

### Catalogue generation 85

On 2026-12-18 the signed-in operator published and activated two staging generations through the API catalogue.
The operator read `read-host-catalog-index` was the only changed capability in each.

| Generation | Publish | Activate | Selected catalogue digest |
| --- | --- | --- | --- |
| 84 | [Published](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=b07a71f9-f7db-38b9-beaa-f3c89eef4429) | [Admitted](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=91d63560-6df3-c8c3-1c83-93100976f7c6) | `sha256:829c3d8b3f3a6468fb67a035a1feb8a485b692b474d5f7a9b090c9ae1ee8c1c8` |
| 85 | [Published](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=3520a48f-ca37-5859-40f2-df625147cdce) | [Activated](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=a866bd42-3c4f-bcf4-e6f2-bf0d79380401) | `sha256:83d3f3c9d17bb0872e853e400e6e8bedf84ee2ae15239808e65be93451af75f8` |

Generation 84 was observed active. Its activation capture remained incomplete when checked. Generation 85's
activation receipt names 84 as its predecessor and reports 96 passing fixtures, zero failures. The API returned HTTP 502
temporarily around each activation. It recovered without a second admission. The new query had no fixtures of its own
in that activation. The independent comparison after recovery verified the selected nine-step declaration
`sha256:daeb9791f85ca9b05185674d7f2236a9089f33ae85fad1ae28dba276d1630e69`, both response shapes, all
78 capability IDs and all 49 routes against the verified active catalogue.

The shared workspace adapter pins `GET /sfx/v1/host-catalog/index?view=list`. The query uses the revision selected
for the request and requests zero document digests, including the manifest. Omitting the view still answers with
document digests. The new list is 8,089 bytes (104 B per capability). Neither form supplies a publication basis.

#### List timing on staging

In 20 consecutive direct operator queries against generation 85, only one met the 1,000 ms discovery target.
The p95 was 1,626 ms. Every response had the same revision and content. All timings in milliseconds, in order.

```text
6793 1419 1453 1626 1384 1289 1117 1135 1198 1354
1188 1244 1107 1246 1072 1444  997 1248 1047 1124
```

A second set after deployment on the same generation had a median of 951 ms and a p95 of 1,171 ms.
Thirteen of twenty reads met the target. All 78 entries and 49 routes remained identical.

```text
1598 1005  892  943 1015  868  867 1171 1149 979
 925  875 1053  984  939  894  959  897 1131 854
```

[Deployment 876099b6](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50332568684)
switched the gateway to the selected list. The web probe showed it after 6,515 ms.
[Deployment 6839613b](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50335002949)
groups 215 existing static design files into one request. Both deployment jobs succeeded and both served their exact revisions.
The shared data loader still checks every document against its registered schema.

Every final page probe listed the 78 entries using one index request, with zero whole-catalogue requests,
attempted writes or page errors. These are individual observations at `6839613b`. Page time starts at navigation.

| Surface | Index read | List shown |
| --- | --- | --- |
| Signed-in Chrome on staging, page's own measurements | 1.4 s | 4.4 s |
| Signed-in desktop from source, generation selected | 4.9 s | 5.7 s |
| Signed-in desktop from source, Publishing | 1.9 s | 2.5 s |
| Deployed web, fresh catalogue probes | 1,466 and 1,267 ms | 4,775 and 4,190 ms |
| Deployed web, fresh Publishing probes | 2,649 and 1,274 ms | 5,969 and 3,970 ms |
| Checkout desktop, isolated staging index, catalogue | 2,264 ms | 4,033 ms |
| Checkout desktop, isolated staging index, Publishing | 2,082 ms | 3,561 ms |

The isolated desktop probe uses the test shell session and a real signed-in staging index through the workspace
adapter. It blocks other workspace reads. The signed-in desktop observations above used the real app and its
normal transport. No desktop release was made. CAT-SLO-PAGE and CAT-SLO-DISCOVER remain breached.

#### Using and checking the list

Filter the readable list under the diagram by name or route. Enter opens the exact ID or the first match.
Selecting a row shows the route, operation and **Revise its steps** without reading a declaration.
The signed-in desktop search for `/host-catalog/active` returned one match. Opening its editor showed all ten
original steps. No change was staged. It required the full 5.9 MB read. The window was in the background for part
of the observation, so there is no reliable completion time. CAT-PAGES still detects this overread. A published
single-document query is missing. The check stays red.

From the platform root, use `node --import ./tools/frontend-kernel/register.mjs` followed by the command in the first column.

| Command | Evidence |
| --- | --- |
| `tools/live-circuit/catalogue-index.mjs check-list` | Compare both list shapes and the declaration with the verified full staging read. |
| `tools/live-circuit/catalogue-index.mjs sample` | Twenty staging reads with revision, contents, size and p95 checks. |
| `tools/live-circuit/catalogue-open.mjs` | Fresh deployed web opening. Add `--publishing` for Publishing or `--local desktop` for the isolated desktop probe. A missed timing target fails the check. |
| `tools/live-circuit/catalogue-open.mjs --local web --retained --exercise` | Repeat with `desktop`. Check the empty state, route filter, keyboard selection and the ten steps against retained generation 55. Only the explicit edit reads the declarations. |

The 180 catalogue tests and 106 follow-up checks passed. The latter cover packaging, gateway, shell, publication,
the index and its evaluators. The design ledger uses the recorded web and desktop scene captures. The final
live-only list and editor were checked separately above. All 27 adopted contracts held. Collection and independent
verification of the local ledger both ended with

```text
api-catalogue-maintenance: 1014/1014 beats held, 219/219 screens captured, 0 findings
api-catalogue-maintenance: complete
```

## Readiness before publication, 2026-12-19

The API catalogue maintenance design at sfx-website `afde37dd` adds a tenth tab, **Readiness** (`?view=ready`), with six chained scenes:
`ready-objective`, `ready-graph`, `ready-compose`, `ready-scenarios`, `ready-report` and `ready-publish`. The tab asks whether every
scene of a consumer's design runs on a change set before the change set is published. The platform last adopted at `ef3ede04`.

### What was adopted

- **Modules.** `js/readiness.js` (the model) and `js/readiness-draw.js` (its drawing) are the design's, with their imports moved.
  `js/readiness-of.js` is the platform's: what the page has read, in the shape the model takes.
- **Data.** `data/readiness/readiness.json` (the 11 Foundry scenes, their ties, the needs, the proposed declarations and the profiles)
  and `data/readiness/sources.json` (32 SEJ sources). They hold no example, recorded answer or run. `readiness-sources.schema.json`
  refuses `examples`. Each expected value names the record it comes from by pointer, and the page says *Not read yet* for it.
- **Loaded when opened.** The registry's `later` lists both documents. They are served but not loaded with the page.
- **Words, look and style.** `surface.json` gains the `readiness` words and the live ones. `look.json` gains the `lens-ready` panel and the
  readiness sizes. `api-catalogue.css` gains the `.rd-*` rules.
- **Evidence.** The design bundle, the coverage map and the kept `catalogue.css` are the pin's.

### What the page does

The process is a circuit, `verify-feature-readiness`. Each step opens its stage under it.

| Stage | In the page today |
| --- | --- |
| Objective | *Translate* writes the 11 scenes as acceptance and shows the SEJ each one wrote. |
| Dependency graph | *Resolve* walks what the scenes call against the active list. *Add* puts the missing `lock-dependencies` in the change set. |
| Isolated composition | *Compose* validates the declarations and names the composition by its digest. |
| Scenarios | *Run* is held: `run-objective-scenarios` is not served. Every scene reads *Unverified*. |
| Report | It says *not run yet*. No level is judged, and nothing is counted as a pass. |
| Publication | *Publish* is held: the publisher takes one change at a time. |

- **Nothing here admits a run.** Opening, translating, resolving, adding and composing are worked out in the page from the active list
  and the receipts already read. A held step says *Not available yet*, names its capability and says what the person gets then.
- **A new status, `unpublished`.** The design's estate serves `read-source-repository` and `read-source-file`. Staging does not. A
  capability the design counts as served, and the active list does not have, is drawn *Not available yet*, in neutral grey.
- **What is worked out is not kept.** It lasts while the page is open, across its tabs. A reload starts again. It also starts again when
  the active pointer moves, because the basis has changed.
- **The change set here is the readiness process's own.** Adding to it stages nothing in **Changes**.

### Verification

- `api-catalogue/readiness.test.mjs` (12 tests) holds the design's checks on its evidence, and the page on the retained active catalogue:
  what is served, what is held, what is refused a pass, and the restart when the pointer moves. `scenes.test.mjs` replays the six scenes
  to the design's ends: 11 ready, 83 of 83 behavior ties and 18 of 18 end to end.
- Coverage is complete: 1044/1044 beats, 231/231 screens, 27/27 contracts and every stylesheet declaration. The 48 readiness captures were
  shot in visible windows, in both clients and both themes, with no errors and nothing admitted.
- **This checkout's desktop app, signed in to staging, GET only.** The tab was opened by its button and drew generation 93 in 7 to 9 s.
  Translate, Resolve, Add, Compose, the held Run and Publish, the report, both themes, the resized lens, and leaving and coming back all
  held. It sent nothing but reads. Two details it showed wrongly were fixed first: the Publication step's popup said the publisher was
  not in the generation, and *End to end* was amber before anything had run.
- **The web app on staging.** [Run 50448957529](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50448957529) deployed
  `a203c813`. Signed in, with GET only, the tab opened by its button and drew generation 93 in 5.7 s from navigation. The same walk held,
  with Run and Publish held, no page error and nothing sent but reads.
- **Not done:** no desktop release was made, so an installed desktop does not have the tab yet.
- Of 693 tests that touch these files, 11 fail. The same 11 fail on a clean export of `538e4b88`: nine in the conversion
  tool's `migration.test.mjs` and `repair-transitions.test.mjs`, the Consumers replay in `agent/scenes.test.mjs`, and CAT-PAGES, which is
  left red on purpose.

### What waits, and on whom

[The readiness backends request](../request-readiness-backends-2026-12-19.md) lists the four process capabilities, the publisher's two steps and
the declarations the scenes call. Nothing in it waits on a choice of the owner's.

### The design's names, December 19

sfx-website answered the two open questions. Its Foundry design now names what meets each need (`by` in its `data/needs.json`), and those names
stand. Publishing any number had been the owner's decision since December 17.

- **One list.** The Foundry consumer (`data/consumers/foundry.json`) gives each need's names in `by`. Readiness reads them there, and
  `readiness.json` lost its own list. `readiness.test.mjs` holds them to the design's.
- **A new kind of make, `declared`.** Twenty capabilities whose SEJ Readiness keeps are made there under the same id. In **Consumers** each
  says so and offers *Open Readiness*, where it once offered a template that called an estate capability the platform had made up.
- **A need can be met by several.** `github-source` is met by three capabilities. It is served once all three are, and each stands there
  with its own status.
- **What is already served is bound.** TypeScript reading is checked against `read-code-into-circuit` and `parse-frontend-syntax`, and the model's
  reading against `name-source-reading`. Each stays *Open* until the active generation's activation observes the answer it needs.
- **Consumer launch is Foundry's own page.** The catalogue makes nothing for it, so Consumers counts it with Foundry's own screens.
  Foundry's page doesn't launch anything yet. `tools/foundry/check-live.mjs` lists it under `ownScreens`, which only a walk of the page can prove.
- **Words.** Consumers said *the coding agent* in Foundry's view. It now names the consumer it shows.
- **On staging.** [Run 50499134315](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50499134315) deployed `5305246e`. Signed in,
  GET only, the walk showed each need under the design's name, *Open Readiness* leading to the declared ones, and 5 of 31 needs served.

### Running the scenes, and what each stage saves, December 19

sfx-website `16186705` ends every readiness scene on what it saves. The platform adopts that, and builds the run the tab was waiting for.

- **The run.** `run-objective-scenarios` ([tools/readiness](../../tools/readiness/commands.mjs)) reads the design's scene files at one commit of a
  public repository and runs every acceptance on the declarations sent. Each declaration the change set holds is executed. A call to
  anything else is answered by what the scene recorded, and a call to something nothing serves stops the scene there.
- **How it runs.** Its rules are SEJ. They write each scene as a list of steps, and the Python kernel's own value-graph provider evaluates
  them in order. There is no second engine, and no host, kernel or image change. The rules are 425 KB of SEJ, held packed (about 13 KB) in the
  one step that runs them, so no other run reads them.
- **Never a pass by default.** A scene passes only if it ends where it should and every behavior tie is reached and agrees. It is *Unverified* when its
  file, its recorded answers or its acceptance isn't there, or when a declaration isn't the one its digest names.
- **In the page.** *Run* sends the composition as drawn, on the person's press, once the catalogue serves the capability. Until then it is held as
  before. The answer is held to `contracts/objective-scenarios.schema.json`, and to the composition, commit and scenes that were asked for. If the
  change set has changed since, the answer is not shown on it.
- **What each stage saves.** The band under a stage's head compares the way before with this way. Both come from what the page read: the
  publisher's finished runs, and the stage's own work. A stage that is held, or that found nothing, shows no saving. Nothing in it is typed.

Verified locally, not on staging:

- `tools/readiness/scene-rules.test.mjs`: all 11 scenes come out as the page's engine has them, tie by tie, and so do four broken
  declarations. A call with no recorded answer, a missing declaration and a wrong digest never pass.
- `tools/readiness/kernel-check.py`: the declared program on the SDA Python kernel's own code answers the same for all 11 scenes, in 1.35 s.
- With `read-source-repository` and `list-source-repositories` served by nothing, 4 of the 11 scenes pass and 7 stop at one of those two. That is known
  before anything is published.
- Coverage is complete at the new revision: 1050/1050 beats, 231/231 screens and 29/29 contracts. The web's 24 readiness screens were shot
  again in a visible window, with no errors.

**Not done:** nothing is declared or published on staging, so *Run* is still held there. The change-set publisher is not built.
