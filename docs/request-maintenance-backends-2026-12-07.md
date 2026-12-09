# Request: reads and runs for Maintenance and the API catalogue

**Update, 2026-12-09.** Item 1 now has an operator read for the active catalogue in a staging candidate. The page can publish from that read once available. Historical contents remain separate. See [publication and evidence](maintenance/README.md#publishing-from-the-api-catalogue). The availability statements below describe the original request.

Dated record, 2026-12-07. Addressed to sfx-api, which owns the API host's declared interface and its published
host capabilities. sfx-platform adds no operation of its own. Until each call below is published, the page draws
its absence and says why.

Amended later on 2026-12-07, after every absence was checked against the runs and outputs that might carry it.
Items 5, 6 and 8 were already carried and are now built. Items 2, 3 and 7 are built from what published reads
carry, and what is still asked of them is narrower. Each item says which, with the evidence
(`maintenance/evidence/2026-12-07/`).

Maintenance (`/circuit/maintenance`, `/circuit/ontology`, `/circuit/mcp`) and the API catalogue
(`/circuit/api-catalogue`) are built from the sfx-website designs `circuit-maintenance` and
`api-catalogue-maintenance`, at the revision the adoption commit names. Both run in the browser and the desktop app, and both read only
published reads ([the integration](maintenance/README.md)). What they read today:

- **Maintenance:** the circuits through `GET /sfx/v1/circuits` and each circuit's `details` and `scenario`. The run
  it stands on comes from `run=<id>`, or else the newest retained run, through the run, events and graph reads. The
  ontology review comes from the reviews kept for the person (`GET /sfx/v1/ontology/reviews`). The MCP catalogue
  comes from the newest `read-mcp-catalog` run's output, and its registry from the newest `read-provider-registry`
  run's output. The model roles come from `analysis-read-capability-model-invocation-declaration`'s kept outputs,
  and the experience preview's figures from the output and events of the kept run it names.
- **The API catalogue:** its generations and pointer come from the receipts `publish-host-capabilities` answered,
  read through the retained-run list and each run's output. Its host comes from the hosted-execution profile the host
  publishes (`GET /sfx/v1/hosted-execution/profile`) and from the newest completed runs of `publish-host-capabilities`
  and `verify-capability-evolution`. Its own three circuits come from what those runs carry.

On the person's word alone, the pages admit runs through `POST /sfx/v1/runs`:

- **Maintenance:** Run it (a capability as declared), the MCP call (`call-mcp-tool`), Run checks and Submit
  (`submit-ontology-change-set`).
- **The API catalogue:** Activate, Roll back and Read again (`publish-host-capabilities`, operations `activate`,
  `rollback` and `read`).

## What is asked

Each item names what the page shows until it is published.

1. **The catalogue's contents.** The active catalogue's commands are needed: each capability document and
   operation, and its route. So is each generation's commands and changes, and the documents a candidate is made of.
   A receipt names a generation by its number and digest only. A `publish` needs `previousCatalogDigest`,
   `capabilities` and `operations`, so no client can build one from a published read.

   *Evidence:* run bf2465db of `publish-host-capabilities` keeps its manifests only by reference in its observations:
   `manifests` as `sha256:679efcdf…` (22,896 bytes) and `candidateManifest` as `sha256:50dce2e5…` (21,900 bytes).
   No published read answers a value by its digest (`api-catalogue-host/publisher-events.json.gz`).
   *Until then:* Commands and each generation's contents draw *not read yet*. **Publish** says it is not
   available. The change set stays kept in the tab (`sfx.api-catalogue.changes`).
2. **The catalogue's own circuits.** These are:
   - `publish-host-capabilities`;
   - `verify-capability-evolution`;
   - `run-host-catalog-fixture`.

   They are host capabilities (`sfx-api-host-capability.v1`), held in the host bundle (`sfx-api-host-bundle.v1`) and
   the host catalogue (`host-catalog.v1`), not estate declarations. The estate's reads do not carry their
   declarations. Read on 2026-12-07 at 18:00Z, with `namespaceId=sidefx:capabilities`:
   - `GET /sfx/v1/circuits/publish-host-capabilities/details` and
     `GET /sfx/v1/ontology/declarations/publish-host-capabilities` answer `404 NOT_FOUND` (estate model 34);
   - `GET /sfx/v1/circuits/publish-host-capabilities/scenario` answers `404 CELL_EXECUTION_FAILED`
     (`LIVE_CIRCUIT_CAPABILITY_NOT_FOUND`);
   - none of the three is in `GET /sfx/v1/circuits`.

   **Their runs do carry them.** This was read later on 2026-12-07, after an earlier version of this item claimed no
   published read carried them. That claim was wrong: it was made without reading the runs.
   - Run `bf2465db` of `publish-host-capabilities` carries `run-host-catalog-fixture`'s whole graph inline, as
     `execution-graph-captured.v1` with cells, edges, ports, contracts and outcome variants. It also carries the
     publisher's executed cells and edges in its observations: 322 cells and 308 edges.
   - Run `e59dd518` of `verify-capability-evolution` carries its executed cells and edges: 58 cells and 54 edges.

   **What is asked is narrower: each root graph.**
   - `GET /sfx/v1/runs/{runId}/graph?rootExecutionId=execution:graph:publish-host-capabilities` (run `bf2465db`)
     answers `200` with `graphs: null`. That run captured no graph of the publisher itself.
   - The same read for `execution:graph:verify-capability-evolution` (run `e59dd518`) answers `200` with
     `graphs: null`. That run's own event marks the graph `truncated`, at 5,914,664 bytes.
   - For an estate run, the same read answers the root graph: run 8de5b103 returned
     `generate-executive-financial-report`'s graph, 791 KB.

   Without the root graph, the branches a run did not take cannot be drawn. sfx-api's features
   `sfx-api-host-catalog-read` and `read-api-host-configuration` are proposed and not built.

   **Built: each circuit is drawn from what its runs carry** (`api-catalogue/js/run-circuit-of.js`,
   `api-catalogue-circuits/`):
   - `publish-host-capabilities`: 20 steps from run bf2465db's executed cells. `settings` calls
     `read-api-host-configuration`, and the selection step calls `run-host-catalog-fixture`. It returns
     `host-catalog-receipt.v1`, `ACTIVATED`.
   - `verify-capability-evolution`: 11 steps from run e59dd518's executed cells. `collect.read` calls
     `read-run-state`, `read-run-trace-chunks` and `read-run-output`. It returns `capability-evolution-receipt.v1`,
     `HELD`.
   - `run-host-catalog-fixture`: from the graph run bf2465db captured for it. `invoke` calls
     `select-api-run-language`, then `answer` returns.

   **What is still asked:** each root graph. Without it these stay *not read yet*:
   - the ends a run did not reach;
   - each circuit's words, label, callers and event;
   - its request's fields and slots;
   - each step's language, binding and digest.
3. **The host's configuration.** This covers the host, its catalogue store and refresh, the image's lane, the
   governed lane, installed providers, bootstrap, the evolution proof and the incident record.

   **Built in part** (`api-catalogue/js/host-of.js`, `api-catalogue-host/`):

   | Part | Read from |
   | --- | --- |
   | where it serves, its cluster, the languages it runs kernels for | the hosted-execution profile |
   | the image | run bf2465db's `run.started` |
   | the bootstrap pin | run bf2465db's `run.exited` authorities |
   | the catalogue store and the governed lane | `read-api-host-configuration`'s answer (`api-host-configuration.v1`), kept inline in run bf2465db's events |
   | the bootstrap's capabilities | the publisher's examination in run bf2465db |
   | the evolution proof | run e59dd518's receipt and run: `HELD`, 6 of 6 properties held, in 43 s |

   The profile is a read the API host already publishes; the workspace adapter now passes it through. The proof ran
   on another image than the publisher's, so the files it proved are not drawn as this host's.

   **What is still asked:**
   - the host's namespace, revision, build, acceptance and routes;
   - the store's document path;
   - the proof's pod and revision;
   - the bootstrap's routes, callers, meanings and digests;
   - the installed providers, the refusals and the incident record.

   *Until then:* each of those parts draws *not read yet*.
4. **A trial under a candidate.** This runs a command under a published candidate, and a circuit with its staged
   changes.
   *Until then:* the API catalogue's **Try it** and Maintenance's Run it with staged changes say they are not
   available. Run it runs a capability as declared.

   *Evidence:* `POST /sfx/v1/runs` admits a capability as the estate declares it: its body names the capability,
   its namespace and its input, and nothing names a candidate or a staged change.
5. **An authoring run.** This takes Maintenance's change set: a capability's words, its parts, its outcomes and
   the review's repairs.

   **Built: the estate's governed change takes it.** `submit-ontology-change-set` is a host capability published on
   staging. Submit admits it on the person's word with the change set. The answer
   (`ontology-change-set-submission.v1`) is drawn in the change set. Only what the estate committed leaves the tab.
   sfx-api retained two runs (`submit-ontology-change-set/`):
   - ebf1ac9b answered `SUBMITTED`, its provider-role change `COMMITTED`;
   - cec8b1a5 answered `HELD`: a check was open and a field had no writer.

   **What is still asked is narrower.**
   - The estate writes a provider's role, and no other field. A capability's words, its form's fields, its event and
     its ends are held as `ONTOLOGY_CHANGE_UNWRITABLE`.
   - The change set has no field for an operation, a slot or a new capability. Those stay in the tab, saying so.
   - The rule a person keeps from coming back is answered `ONTOLOGY_RECURRENCE_UNREGISTERED`: no estate capability
     registers it.
6. **The model selection.** This is the estate's model roles and the providers each role selects.

   **Built: already carried.** `analysis-read-capability-model-invocation-declaration` resolves one capability's
   model invocations each run. Its seven kept outputs on staging give each role, its operations, its provider, the
   model it configures, its format, schema and instructions (`model-invocation-declarations/`). A capability with no
   kept read has no role drawn.
7. **The MCP registry and its servers.** This covers the registry, each server and its tools, and a tool's intent,
   keywords and scenarios. `read-mcp-catalog` gives each tool's ID and up to three example inquiries.

   **Built in part.** `read-provider-registry`'s newest output (`provider-registry.v1`, run f26cabc5) counts the
   registry by source: 7 searches, 99 listings, 21 surfaces and 2 connections (`read-provider-registry/`). They are
   drawn.

   **What is still asked:**
   - the registry's binding analyses, its scenarios and their verification, which that output does not count;
   - the connected servers and their tools;
   - a tool's intent, keywords and scenarios.

   *Until then:* those draw *not read yet*.
8. **Figures per source.** This is what each source a capability called answered in its newest kept run, for the
   experience preview.

   **Built: already carried.** The kept run the preview names (McDonald's, run 2fc04e79) is read behind the page:
   its output and its 2,079 events (`experience-preview-run/`). They give 7 of the 8 binds' values, and 37 calls
   across 14 capabilities, each with the operation that made it, its time and its end. A value the run's events
   keep inline at a named cell fills that panel.

## Status

| Item | State |
| --- | --- |
| 1. The catalogue's contents | Asked |
| 2. The catalogue's own circuits | Built from their runs; each root graph asked |
| 3. The host's configuration | Built from the profile and the runs; the parts no read carries asked |
| 4. A trial under a candidate | Asked |
| 5. An authoring run | Built on `submit-ontology-change-set`; writers for the other fields and recurrence registration asked |
| 6. The model selection | Built from kept reads |
| 7. The MCP registry and its servers | Registry counts built; analyses, scenarios, verification, servers and tools asked |
| 8. Figures per source | Built from the kept run |

sfx-api will say when each call still asked is live. The page that waits on it then reads it, and this record is
amended.
