# Request: reads and runs for Maintenance and the API catalogue

Dated record, 2026-12-07. Addressed to sfx-api, which owns the API host's declared interface and its published
host capabilities. sfx-platform adds no operation of its own. Until each call below is published, the page draws
its absence and says why.

Maintenance (`/circuit/maintenance`, `/circuit/ontology`, `/circuit/mcp`) and the API catalogue
(`/circuit/api-catalogue`) are built from the sfx-website designs `circuit-maintenance` and
`api-catalogue-maintenance`, at the revision the adoption commit names. Both run in the browser and the desktop app, and both read only
published reads ([the integration](maintenance/README.md)). What they read today:

- **Maintenance:** the circuits through `GET /sfx/v1/circuits` and each circuit's `details` and `scenario`. The run
  it stands on comes from `run=<id>`, or else the newest retained run, through the run, events and graph reads. The
  ontology review comes from the reviews kept for the person (`GET /sfx/v1/ontology/reviews`). The MCP catalogue
  comes from the newest `read-mcp-catalog` run's output.
- **The API catalogue:** its generations and pointer come from the receipts `publish-host-capabilities` answered,
  read through the retained-run list and each run's output.

On the person's word alone, the pages admit runs through `POST /sfx/v1/runs`:

- **Maintenance:** Run it (a capability as declared), the MCP call (`call-mcp-tool`) and Run checks.
- **The API catalogue:** Activate, Roll back and Read again (`publish-host-capabilities`, operations `activate`,
  `rollback` and `read`).

## What is asked

Each item names what the page shows until it is published.

1. **The catalogue's contents.** The active catalogue's commands are needed: each capability document and
   operation, and its route. So is each generation's commands and changes, and the documents a candidate is made of.
   A receipt names a generation by its number and digest only. A `publish` needs `previousCatalogDigest`,
   `capabilities` and `operations`, so no client can build one from a published read.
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
   *Until then:* the platform draws each circuit from what its runs carry. That is platform work, not this request.
3. **The host's configuration.** This covers the host, its catalogue store and refresh, the image's lane, the
   governed lane, installed providers, bootstrap, the evolution proof and the incident record.
   *Until then:* each of those parts draws *not read yet*.
4. **A trial under a candidate.** This runs a command under a published candidate, and a circuit with its staged
   changes.
   *Until then:* the API catalogue's **Try it** and Maintenance's Run it with staged changes say they are not
   available. Run it runs a capability as declared.
5. **An authoring run.** This takes Maintenance's change set: a capability's words, its parts, its outcomes and
   the review's repairs.
   *Until then:* **Submit** says it is not available. The change set stays kept in the tab
   (`sfx.maintenance.changes`).
6. **The model selection.** This is the estate's model roles and the providers each role selects.
   *Until then:* roles and providers draw *not read yet*, and no check stands on them.
7. **The MCP registry and its servers.** This covers the registry, each server and its tools, and a tool's intent,
   keywords and scenarios. `read-mcp-catalog` gives each tool's ID and up to three example inquiries.
   *Until then:* the registry and servers rows and those parts of a tool draw *not read yet*.
8. **Figures per source.** This is what each source a capability called answered in its newest kept run, for the
   experience preview.
   *Until then:* each panel draws its form and says its figures fill when the capability runs.

## Status

Nothing in this request is published yet. sfx-api will say when each call is live. The page that waits on it then
reads it, and this record is amended.
