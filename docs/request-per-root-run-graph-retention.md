# Request: retain every captured execution graph for an API run

Status: requested from the identity transport and DAL owners, 2026-10-12.
This document records the request; it has not been sent to another chat.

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
