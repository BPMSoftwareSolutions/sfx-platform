# Maintenance and the API catalogue: integration, evidence and verification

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

A trial with staged changes, Publish and Try it each say they are not available. Every absence is asked of sfx-api in
[the request](../request-maintenance-backends-2026-12-07.md), with the evidence for it.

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
  - the API catalogue's Activate, Roll back and Read again.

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
  Run it on an estate capability keeps the envelope.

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

## Evidence

- `design/`: the designs' bundles at the adopted revision: `workbench.json.gz`, `api-catalogue.json.gz` and
  `review.json.gz`. The scene replays and the review tie-out read them. Neither client serves them.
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
- **Not yet done:** the owner's own use of both places in both apps, and any admission. Every run here is admitted
  only on the person's word, and none was admitted in this verification.
