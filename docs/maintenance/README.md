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
| In the estate | the run named by `run=<id>`, else the newest retained run, then each circuit it reached | the model roles and their providers |
| Ontology review | the reviews kept for the person; Run checks reads the sample | — |
| MCP catalogue | `read-mcp-catalog`'s newest output: each tool's ID and its example inquiries | the registry, the servers, a tool's intent, keywords and scenarios |
| The API catalogue | the 66 receipts `publish-host-capabilities` answered on staging: 27 generations, the pointer on `20@329cf3c8` | its commands, each generation's contents, its own three circuits (`404 NOT_FOUND` from their details read), the host |

Submit, a trial with staged changes, Publish and Try it each say they are not available. All of these absences are
asked of sfx-api in [the request](../request-maintenance-backends-2026-12-07.md).

## Defects found and repaired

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

## Evidence

- `design/`: the designs' bundles at the adopted revision: `workbench.json.gz`, `api-catalogue.json.gz` and
  `review.json.gz`. The scene replays and the review tie-out read them. Neither client serves them.
- `evidence/2026-12-07/`, each read from api-staging with the saved `sfx login` session through the client's
  workspace adapter. Every read was a GET, and nothing was admitted.
  - `run-8de5b103/`: the run, its events and its graphs.
  - `publish-host-capabilities/`: the 66 receipts.
  - `read-mcp-catalog/`: run abc4af4d's output.

## Tests

- **Scene replays.** Each scene of both designs replays against the page's own step and ends where the design says:
  - Maintenance (`workbench/scenes.test.mjs`): troubleshoot, compose, ontology and mcp;
  - the API catalogue (`api-catalogue/scenes.test.mjs`): catalogue and retire.
- **Projections held to the evidence:**

  | Test | What it holds |
  | --- | --- |
  | `workbench/run-of.test.mjs` | run 321bffd5 and its circuits |
  | `workbench/mcp-of.test.mjs` | the MCP catalogue |
  | `api-catalogue/catalogue-of.test.mjs` | the generations and the pointer |
  | `workbench/review-of.test.mjs` | the review |
  | `run-graphs.test.mjs` | the graph read |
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
- **Not yet done:** the owner's own use of both places in both apps, and any admission. Every run here is admitted
  only on the person's word, and none was admitted in this verification.
