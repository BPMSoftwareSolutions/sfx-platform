# Request: retain every captured execution graph for an API run

Status: retention accepted on staging, 2026-10-12 16:04 UTC; primary live W2
case accepted at 17:41 UTC.

[Release `38272849470`](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/38272849470)
accepted source `5ff87d0` after all eight required gates passed. The
[acceptance receipt](per-root-run-graphs-staging-acceptance.json) records exact
parent/child projection equality across a confirmed container restart.

Microsoft run `e4c3748a-ae30-4a27-8fda-5969691c7d53` then reopened its equity
child from SQL: both graph routes returned 200, 16 components mapped, and
replay reached `EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED`. The original SDA
in-memory run returned 404. Its retained run contains 2,911 events, including
1,444 cell and 1,433 edge observations. The focused live-navigation test had
a faulty mapped-count regex; the corrected retained-run check passed.

The subsequent exact Microsoft objective, run
[`9abf8371-d5e2-4ead-aea4-5bb807e04c8e`](https://sidefx-staging-fyfhb9gubneqbpaz.eastus2-01.azurewebsites.net/circuit/explorer?capability=resolve-equity-market-price-evidence&namespace=sidefx%3Acapabilities&run=9abf8371-d5e2-4ead-aea4-5bb807e04c8e&view=linear),
establishes the primary live W2 case. Its equity view followed the parent run
before nested admission. At 17:41:25.878 UTC it showed `observe exchange:
admitted · busy`, with 832 cell / 826 edge records and a live transition naming
`observe-equity-price-exchange`. At 17:41:26.911 it showed the resolved child
outcome while the parent remained running. The parent continued to its summary
provider and returned at 17:41:38.484. Its invoked-child button retained the
run through navigation; reloading the child showed capture complete, 1,444
cell / 1,433 edge records and its own mapped receipts and return. A subsequent
`sfx-api run` read returned RETURNED and resolved MSFT evidence. This repeat did
not restart the host; the release acceptance above supplies restart evidence.

The owner authorized sending this request to **Review sfx-providers** and
**Research object model strategy**. Both received the updated delivery status
on 2026-10-12 and found no remaining transport/database retention gap. The DAL
review checked the live column/procedure definitions and its 219 generated
artifacts; the provider review checked the transport and existing fixture
without rerunning tests. No duplicate implementation was requested.

Identity migration `005-per-root-run-graphs` is installed. The regenerated
[DAL `82ebd0b`](https://github.com/BPMSoftwareSolutions/sfx-dal/commit/82ebd0b8442541879ef20ac82de3f6f9f14837cd)
stores the collection in one nullable JSON column. The
[provider transport `e3aad0e`](https://github.com/BPMSoftwareSolutions/sfx-providers/commit/e3aad0e3ff90a5c37dacdfe77bab309b8d4a8f4e)
passes it through unchanged. Both revisions are pinned in
`deploy/staging/identity-sources.json`.

The first identity CI publish exposed a separate lockfile regression inherited
from DAL `c81bee7`: its Linux target entries had been removed since the prior
platform pin. The final DAL revision restores those entries and preserves the
Linux target during regeneration. The exact self-contained, locked Linux
identity publish then passed locally.

SQL rollback preflight, installation, idempotent reapplication and generated
DAL integrity checks passed. Live identity-host tests retained two roots with
the same graph ID after a host restart and rejected a contradictory collection.
The platform capture check retained 1,893 events and both graph projections,
then read them with its execution server stopped.

[Fresh execution acceptance](per-root-run-graphs-candidate-acceptance.json)
also passed for Microsoft run `5f47e3c4-0712-4056-9087-72275b6dd9a1`:
2,911 events, both parent and equity child projections, and the `RETURNED`
timeline matched SQL material exactly. All graph routes then returned those
projections with the candidate host's execution connection removed. This used
candidate circuit/identity hosts with staging execution and real SQL; it is
not deployed browser/restart acceptance. An earlier fresh-execution attempt
failed without exposing the child test's diagnostic; it is not counted as a
pass. The online acceptance below remains separate.

The platform no longer retries a refused completion without its graph
collection. Release restart snapshots now compare every root projection,
alongside the existing parent graph, event bytes and output. Old completions
whose child projections were never stored cannot be reconstructed by this fix.

## Observed gap

Microsoft objective run `50ff3bc0-28ec-4ecb-8e1d-d66c1843ab14` admitted
`resolve-equity-market-price-evidence` through NodePlatform while the parent was
running. Its child button appeared at 39 seconds. A subsequent `sfx-api run`
read returned RETURNED, child disposition EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED,
and symbol MSFT after the image rollback.

Reopening the child circuit on `composite-fbdae514c6f8-38267085340-1` after
restart retrieved 1,444 cell and 1,433 edge records, but no usable child graph:
zero mapped components and `Replay held: Captured graph and declared mapping
must match`. This does not establish child replay acceptance.

The pinned identity transport (`sfx-providers` `d95a84a`) explains the missing
material. Its `RunEvidenceApplication` completion handler passes only `run`,
`graph`, `output` and `latestCursor` to `EvidenceCompleteRunRepository`.
Its read handler returns only `row.GraphJson` as `graph`. Neither stores or
returns the platform's top-level `graphs` collection. This collection can be
silently ignored; HTTP success does not establish its retention.

The platform already obtains every root from SDA's run resource and requests
its graph by `rootExecutionId`. At completion, `captureRun` sends a `graphs`
array. Every entry contains `rootExecutionId`, `graphId` and
`canonicalGraphDigest` copied from the SDA run resource, plus `projection`
containing the complete object returned by that root's graph endpoint. The
platform transmits that object unchanged. The existing `graph` member remains
the parent projection for older readers.

## Requested delivery

Declare per-root graph retention in the identity database, regenerate its DAL,
and update the private identity transport to write and read all entries. Keep
the API run envelope and testimony verbatim. Each root has its own captured
graph even when two invocations share a graph ID. Return the collection under
`graphs` in the retained-run resource, alongside the existing parent `graph`.

Supply the installed migration identity and accepted provider/DAL commits so
the platform can pin the resulting transport. No SDA execution change, new
admission stage, write-blocking trigger or retry policy is requested.

## Online acceptance

Run the exact Microsoft objective, open the equity circuit while NodePlatform
is active, then reopen that same child after completion and a confirmed host
restart. `/graph?rootExecutionId=<actual child root>` must return the same
captured graph and digest; its own cells, edges and return must remain mapped.
Exercise two invocations sharing a graph ID and confirm distinct roots retain
their own graphs. Record the online run references and counts.

The platform's packaged graph bridge (`fbdae51`) and child-navigation fix
(`e1a67fa`) address separate consumer defects. Their local checks do not prove
this database retention mechanic.
