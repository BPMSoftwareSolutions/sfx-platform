# Run circuit verification, December 10

This is a checkout verification. The proposed targets in the [plan](README.md) remain proposals.

## What changed in both clients

The coding agent draws a layout once all the scenarios that run used have answered. It names the
capabilities whose words are pending and reports a refusal without erasing the drawing. The capability
experience receives the complete scenarios early too. A run followed through its exit still uses its
stream events at handover.

The queue keeps two reads in flight. An explicit Maintenance open goes first, then whole runs,
entry scenarios, other executed scenarios and details. Within a rank the newest open turn wins.
Closing a turn drops its queued work. In-flight reads can finish.

The agent page reuses up to 64 successful declaration answers for ten minutes from receipt,
evicting the least recently used first. These are initial bounds chosen for this implementation.
The request path distinguishes namespace, capability and scenario. The graph digest must match.
The full projection retains the source identities. Without a usable graph digest the page skips
cross-turn reuse. Signing in, signing out, losing the session or reloading discards the store.
There is no persistent cache or new subscription. Until the estate reports drawing and details
changes, edits under an unchanged digest may take ten minutes to appear on another turn.

A clock tick leaves unchanged drawing elements in place. Chromium kept the same SVG through
40 updates, parsed it zero additional times and replaced it when the drawing changed.
The shared adapter keeps SVG and its digest and drops duplicate image links. The gateway negotiates
gzip on workspace JSON and event streams, flushes stream chunks and revalidates static modules,
styles and JSON by content. Session check frequency is unchanged.

## Checks

All 406 tests in the selected suites passed. They cover the coding agent, Maintenance, the API
catalogue, capability experience, shell and parity, gateway, frontend preparation and desktop
authentication. The Chromium redraw check ran separately.

The [web recording](../app-parity/observed/web.json) used the checkout gateway against staging.
The [desktop recording](../app-parity/observed/desktop.json) used the checkout desktop against staging.
Both passed 198 of 198 shell checks. These checks cover navigation and session presentation.
They do not measure a newly admitted turn on deployed builds.

The [eight-capability replay](evidence-2026-12-10/eight.json) made 18 circuit reads cold and
zero warm. Its warm pass took 70 ms. The [15-capability replay](evidence-2026-12-10/fifteen.json)
went from 32 to zero and took 165 ms warm. Both used retained files. These single observations
include rebuilding the run and drawing markup. They exclude browser layout and network latency.

Run these from the repository root.

```sh
node tools/live-circuit/replay-run-circuits.mjs ebf2933f --kept
node tools/live-circuit/replay-run-circuits.mjs 321bffd5 --kept
node tools/live-circuit/check-circuit-redraw.mjs
node tools/live-circuit/circuit-fields.mjs
```

Omit `--kept` and supply a full retained run ID for authenticated GETs. Each pass reads the
whole retained run. The read count covers circuit requests only. Layout and words times start
at the beginning of that pass. Reach times are the original event timestamps. For live log
analysis add `--log isolated.tsv desktop` or `--log isolated.tsv web` with a single run's UTC
window in the [balancer format](evidence-2026-12-09/balancer-run-window.tsv). The caller identifies
the app. The log gives answer availability, with ambiguous or missing answers left empty.
It cannot establish when pixels appeared. Use a single day for time-only timestamps.

## Staging replay

The [first staging pass](evidence-2026-12-10/five-minute.json) replayed the December 9 reference
run through the shared adapter while other staging reads were active. All eight layouts were
available by 197.3 seconds. The final words arrived at 431.1 seconds. With a five-minute age
limit, four early answers had expired by the immediate repeat, which took 40.0 seconds.
That observation led to the ten-minute limit. The first pass preceded the change that groups
answers arriving together into one drawing.

The [ten-minute replay](evidence-2026-12-10/staging.json) made 18 circuit reads cold.
All eight layouts were available by 67.0 seconds and all words by 204.7 seconds. The repeat made
**zero circuit reads**. It still took 27.2 seconds including the whole retained run and event reads.
A live turn followed through exit can reuse those events. Neither pass measures a deployed live
turn. Staging load varied, so the difference between cold passes cannot be attributed to the cache.

The balancer times in that file come from the December 9 desktop window, 13:28:40 through
13:31:06 UTC. They describe the original traffic. Reach timestamps use the [retained event analysis](evidence-2026-12-09/run-1ff23d6a-events.json).
For the outer chip the first visible graph is the reference point. The replay tool was corrected
after the pass to exclude its earlier wrapper invocation.

The [repeat comparison](evidence-2026-12-10/identity.json) requested the same scenario and details
twice each with refresh. Each pair had matching source identities. Only `readAt` changed in
either pair. This is one capability, with no guarantee that other declarations behave identically.
Reproduce it with `node tools/live-circuit/compare-circuit-reads.mjs sidefx:capabilities read-dsl-authoring-fingerprint`.

## Catalogue evidence

Generation 44 had no drawing route. The published estate inventory and object reads identify
`analysis.read_live_scenario_circuit` and `analysis.read_capability_details_document`. Both accept
the model pin, an input document and an output parameter. The scenario procedure also constructs
slide SVG. Wrapping it and dropping the SVG afterwards would still pay that construction cost.

The [field census](evidence-2026-12-10/fields.json) checks executed scenario selection and exact
document equality after projecting the observed fields. The 15-capability run fell from 6,473,170
to 267,344 serialized bytes. The eight-capability run fell from 3,900,435 to 156,877. These are
offline projection sizes. The observed fields cover only those runs. A published contract must
also preserve selection, authorization, source identities and refusal information. Keep the
existing reads until the catalogue serves and verifies a replacement.

Three read-only diagnostics are ready for the API catalogue's `execute-estate-sql`. They have
not been admitted or validated against live databases. Take [procedure counters](procedure-cost.sql)
in each database before and after a measured pass, then the [estate resource samples](estate-load.sql).
Compare deltas only for the same cached plan. The [identity timing query](finish-timing.sql) uses the
reference exit and matches each chunk to its own index digest. These timestamps locate gaps.
Concurrent work, later indexing and queue time can all affect them.

The [subsequent rollout](catalogue/README.md) records publication, deployment and measurements after this baseline.

No catalogue generation, database object, API host, kernel, infrastructure or release changed
in this verification. The database timing split, shared estate reuse, publication and deployed
reference turns remain open. There is no evidence here for adding Memorystore.
