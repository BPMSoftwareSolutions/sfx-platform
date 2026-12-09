# Why the run's circuit draws late, and the plan to fix it

Research and implementation strategy, 2026-12-09. The research is a dated record of what was measured on staging
that day. The strategy is a proposal: none of it is current behavior until its owner implements and verifies it.
The targets in [Targets](#targets-proposed) are proposed, not governing; only `docs/sla/` governs.

Owners named here: the SFX platform (this repository: both apps, the web gateway), the API catalogue and the estate
(declared reads), and the API host (sfx-api), with [its request](../request-run-circuit-reads-2026-12-09.md).

## Summary

**What the person sees.** A coding agent turn opens "The run's circuit". Its chips are drawn empty within seconds,
then fill slowly, and the turn can end with most of them still being read. In run `1ff23d6a` (the screenshot's run,
admitted 13:28:41 UTC on 2026-12-09):

- the run reached its eight capabilities between 7.5 s and 34.8 s and exited at 64.1 s;
- the turn was answered at 93.1 s, with three of the eight circuits filled;
- the last circuit filled at 145.7 s, 52.6 s after the turn was answered.

The next turn, run `a11ed877` nine minutes later, read the same eight circuits again from scratch: the same 18
reads, of the same sizes.

**Why.** Three causes stack, in this order of weight:

1. **The page waits for the slowest read before it fills a chip.** Each circuit takes three or four reads:
   - its entry scenario first;
   - then, side by side, its details and every other scenario the run executed.

   A chip fills only when all of them have answered. The details read is the slowest: 14 to 37 s during the run, and
   up to 715 KB. Yet it changes only the chip's words: drawn with and without details, every layout is identical.
2. **The page asks badly and forgets everything.** All reads go through one queue, two in flight, first come first
   served. So a later capability's scenario waits behind an earlier capability's details. The page keeps a run's
   circuits only for that run, so every turn reads the agent's own capabilities again.
3. **The API host answers these reads slowly, and one at a time.**
   - Alone, a details read takes 5 to 11 s and a scenario read 1.6 to 3.6 s.
   - Even a 404 for an undeclared route takes 1.1 s.
   - With one, two or four details reads in flight, the host finished them at the same rate, about one every 7 s.
   - Its declared 30 s read cache is not served. sfx-api's README says so, and repeating a read within seconds took
     as long as the first.

Replayed with nothing else running, through the page's own modules, the same 20 reads still took 88 to 123 s.

**"Pub/sub".** What is pushed is the run's live stream (server-sent events): it lights the circuit with what ran and
names each capability as the run reaches it. The circuits themselves are not on it. They are pulled, three or four
reads per capability, once the stream names the capability. GCP Pub/Sub is used nowhere in the product, and adding
it would not draw a circuit sooner: the documents still have to be produced and read.
[What pub/sub covers](#what-pubsub-covers-and-what-it-does-not) has the detail.

**Caching in GCP.** Yes, these reads qualify under the GCP plan's own rule: a measured read's latency matters to a
named user. They can be cached safely because each names its content identity (snapshot and presentation digests,
the capability version). Where the cache goes matters more than which product holds it:

1. first in the page, in both apps, at no cost;
2. then in the API host, keyed by content identity rather than a 30 s timer;
3. then Memorystore, once the API host runs more than one Pod;
4. Cloud Storage for precomputed projections, if producing them stays slow.

Cloud CDN is not one of the places: every read is authorized per session, and a cache hit never stands in for
authorization. [Should we cache in GCP?](#should-we-cache-in-gcp) has the detail.

**The plan.** The phases below run independently. None waits on another owner. Phase 1 is this repository's alone.

- **Phase 1, the page:**
  - draw each chip from its scenarios and add the words when the details answer;
  - ask for every scenario before any details;
  - keep circuits across turns, keyed by their digests.

  Replayed with run `1ff23d6a`'s own read times, every chip's layout would have been drawn by 54.6 s. That is before
  the run exited at 64.1 s, where today the last chip filled at 145.7 s. The next turn's repeated capabilities would
  draw with no read at all.
- **Phase 2, the API catalogue and the estate:** smaller reads shaped for the drawing.
- **Phase 3, the API host:** the cache, the serialization, the floor and the turn's ending.
- **Phase 4, GCP infrastructure:** only when Phase 3's evidence calls for it.

## How a circuit reaches the page today

A turn's run is admitted with `POST /sfx/v1/runs`. The page then follows its live stream,
`GET /sfx/v1/runs/{id}/events/stream`. Run `1ff23d6a` sent 1,316 events (2.8 MB) on it, including:

- `nested-capability-invocation.v1` as each capability is invoked;
- `execution-graph-captured.v1` with each executed graph and its `canonicalGraphDigest`;
- `delivery-phase`, observation and outcome events, and `run.exited`.

The page keeps these events (`agent/js/page.js` `keptStream`). When the person opens "The run's circuit", it draws
the run's circuit with Maintenance's engine (`workbench/js/run-circuits.js`):

1. **Every 2 s while the run works** (`LOOK.circuit.live`), it draws again from the kept events, with a chip for
   each capability reached so far. The first drawing has empty chips.
2. **For each capability reached**, it reads that capability's circuit once per run (`circuitCache`, held in
   `caches` by run id), through `readCircuit` (`experience-derive.js`):
   - the entry scenario, `GET /workspace/circuits/{capability}/scenario`;
   - then, together, `GET …/details` and every other scenario the run executed (`ranScenarios`).

   The chip fills when all of them have answered. `readCircuit` can report the scenarios early (its `early`
   callback), but no page uses it.
3. **All reads share one queue**, `reads.paced(fetched, 2)`: two in flight, earliest asked first, for every run on
   the page. `read.first`, which jumps the queue, is not used for circuits.
4. **When the stream ends**, the turn is answered and the page draws again from all the kept events, reading any
   circuit not read yet. A run whose stream was not followed to its exit is read whole: the run, its event pages and
   their graphs.

The web app reads through its gateway (`deploy/frontend/gateway.mjs`, on Azure App Service), and the desktop app
calls the API host directly. Both use `clients/api/workspace.mjs` to turn the host's answers into the page's reads.

## Measurements, 2026-12-09

Every figure comes from staging. The evidence is in [evidence-2026-12-09/](evidence-2026-12-09/), and
[Evidence](#evidence) says how each file was made. All live measurements were reads (GET) through the saved
`sfx login` session, at most four in flight, 99 requests in all.

### The run as the load balancer saw it

The GKE load balancer's request log for the window around run `1ff23d6a`
([balancer-run-window.tsv](evidence-2026-12-09/balancer-run-window.tsv)) is set against the run's own events
([run-1ff23d6a-events.json](evidence-2026-12-09/run-1ff23d6a-events.json)). Times are seconds after admission:

| Capability | Reached | Its scenarios answered | Its details answered | Filled | Waited |
| --- | ---: | ---: | ---: | ---: | ---: |
| request-capability-from-objective-v3 | 7.5 | 56.1 | 62.5 | 62.5 | 55.0 |
| ask-system-one | 9.3 | 22.6 | 76.4 | 76.4 | 67.1 |
| http-exchange | 10.8 | 25.1 | 86.6 | 86.6 | 75.8 |
| ask-model | 12.2 | 28.4 | 105.8 | 105.8 | 93.6 |
| resolve-equity-market-price-evidence-v2 | 28.3 | 98.7 | 130.9 | 130.9 | 102.6 |
| skip-provider-exchange | 30.2 | 107.0 | 129.2 | 129.2 | 99.0 |
| apply-declared-change | 31.9 | 109.2 | 143.6 | 143.6 | 111.7 |
| read-dsl-authoring-fingerprint | 34.8 | 110.2 | 145.7 | 145.7 | 110.9 |

The run exited at 64.1 s, and the turn was answered when the stream closed, at 93.1 s.

- **When the reads started.** The first circuit read went out at 13.0 s, 5.5 s after the first capability was
  reached. Part of that gap is the 2 s drawing tick and, the first time a circuit is opened, loading the drawing
  engine (70 modules). The rest depends on when the person opened the circuit.
- **How long the reads took.** Over both runs in the window, scenario reads took p50 8.2 s and p95 16.7 s (20 reads).
  Details reads took p50 20.2 s and p95 37.3 s (16 reads)
  ([summary](evidence-2026-12-09/balancer-run-window-summary.txt)).
- **The second turn read everything again.** Run `a11ed877` read the same 18 circuits again, the same sizes to
  within 25 bytes. Its last circuit filled 47.3 s after its turn was answered.

### The same reads with nothing else running

[The replay](evidence-2026-12-09/replay-run-circuits.mjs) drives `runCircuits` from the page's own modules for run
`1ff23d6a`, with `paced(fetched, 2)`, as the page does after a reload. It ran three passes:

| Pass | First drawing | First chip filled | All filled | Scenario read p50 | Details read p50 | Details waited in queue, p50 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [direct, first](evidence-2026-12-09/replay-cold.json) | 6.1 s | 44.5 s | 122.9 s | 5.6 s | 22.0 s | 43.5 s |
| [direct, again](evidence-2026-12-09/replay-warm.json) | 3.4 s | 39.5 s | 87.8 s | 5.4 s | 15.1 s | 35.1 s |
| [through the web gateway](evidence-2026-12-09/replay-gateway.json) | 4.3 s | 35.6 s | 94.5 s | 4.0 s | 15.0 s | 34.2 s |

Every pass made 20 reads, all answered 200.

### What the API host does with one read, a repeated read and several at once

- **Alone.**
  - A scenario read took 1.6 to 3.6 s.
  - Four details reads, one at a time, took 6.1, 10.6, 6.5 and 5.4 s.
  - Time to first byte is nearly all of it: the 715 KB details read had its headers at 10.5 s and its last byte
    0.2 s later ([concurrency-details.json](evidence-2026-12-09/concurrency-details.json)).
- **Repeated.**
  - The same scenario read, five times in a row, took 2.4, 2.6, 2.1, 1.6 and 3.6 s.
  - The same details read, three times in 31 s, took 16.5, 14.1 and 8.8 s
    ([repeat-scenario.json](evidence-2026-12-09/repeat-scenario.json),
    [repeat-details.json](evidence-2026-12-09/repeat-details.json)).
  - Every answer said `Cache-Control: no-store` and had no `Content-Encoding`.
  - The operations declare `cache {ttlMilliseconds: 30000}`, and the request's SEJ limits declare a read cache of 24
    entries. sfx-api's README (Performance, item 5) records "the declared read cache is not served".
- **Several at once.** The same four details reads, with `refresh=1`:

  | In flight | All four took | Each read took |
  | ---: | ---: | --- |
  | 1 | 28.7 s | 5.4 to 10.6 s |
  | 2 | 27.9 s | 9.9 to 17.5 s |
  | 4 | 30.1 s | 23.0 to 30.0 s |

  Throughput does not change with the number in flight. Something in the API host or behind it answers these reads
  one at a time. That holds although GKE runs four request kernels, and although the API container used 0.4 to 1.5 of
  its 4 requested cores during the passes ([host-cpu-samples.txt](evidence-2026-12-09/host-cpu-samples.txt)).
- **The floor.**
  - A `GET` of an undeclared route took 1.06 to 1.30 s to answer 404, p50 1.11 s.
  - The session read took p50 1.66 s ([floor.json](evidence-2026-12-09/floor.json)).
  - On fresh connections, DNS, connect and TLS took 0.6 s the first time and under 0.1 s after. The server's own time
    for a 404 was 1.3 to 2.4 s ([connection-timing.json](evidence-2026-12-09/connection-timing.json)).
  - The host's own objective, `frontdoor-warm-latency`, is p50 ≤ 0.88 s.

### Bytes

- **Per run.** Run `1ff23d6a`'s circuit reads carry 4.4 MB from the API host, uncompressed:
  - ten scenario reads of 52 to 316 KB;
  - eight details reads of 181 to 715 KB.
- **What the drawing uses of the details read.** The details read answers 45 sets of rows. The capability document
  the drawing is made from (`console-documents.js`, `rowsOf`) reads eight of them, 15 to 24% of the bytes
  ([details-sets.txt](evidence-2026-12-09/details-sets.txt)). `capability_navigation` alone is 148 KB of the largest
  answer.
- **What details change in the drawing.** For each of eight capabilities, drawn with and without details: identical
  layout and identical chip ends. Only the words differ (actor, intent, outcome), plus the names of outcomes on two of
  the eight ([drawing-with-and-without-details.txt](evidence-2026-12-09/drawing-with-and-without-details.txt)).
- **In the adapter both apps share** (`clients/api/workspace.mjs`):
  - It adds an image link (a data URL of the slide's SVG) to every slide of a scenario read: 1.32 MB for run
    `321bffd5`. The agent page then removes them (`plain` in `readCircuit`).
  - It decodes the events read's retained chunks: run `1ff23d6a`'s 158 KB from the API host became 2.78 MB of events.
- **In the web app**, all of that goes to the browser uncompressed.
  - Brotli would carry run `321bffd5`'s 7.79 MB of circuit reads as 0.59 MB
    ([payload-321bffd5.json](evidence-2026-12-09/payload-321bffd5.json)).
  - Every static module is answered `Cache-Control: no-store`, uncompressed. Opening the agent page loads 42 modules
    (466 KB). Opening a circuit for the first time loads 70 more (784 KB), in import chains five deep
    ([module-graph.json](evidence-2026-12-09/module-graph.json)).
  - The gateway itself adds only 7 to 28 ms to a read ([gateway-transport.json](evidence-2026-12-09/gateway-transport.json)).

### What the page itself costs

- **Layout.** Laying out a run's drawing takes 12 to 53 ms ([client-drawing-cost.json](evidence-2026-12-09/client-drawing-cost.json)).
- **Drawing in Chromium.**
  - The first render takes 215 to 498 ms.
  - Each live redraw takes 56 to 310 ms, with one to three circuits open. It runs every 2 s while anything changes.

This is small beside the reads, but not free.

### Other load on the same API host

- **Session checks.**
  - In the balancer's window, 13:25 to 13:45 UTC, the web pages open at the time sent 138 session reads through the
    gateway: the session guard checks every 15 s (`session-guard.js`). Each read holds a request kernel for about
    1.2 s.
  - The agent page's own requests in the window were 58.
- **Steady inbound traffic.** The API host's Pod receives about 2 GB an hour through Cloud NAT, at about 0.1 core,
  even when nothing is asked of it. This began on 2026-12-06 at 03:00 UTC; before that it was 0.01 GB an hour
  ([pod-network-hourly.txt](evidence-2026-12-09/pod-network-hourly.txt), [nat-hourly.txt](evidence-2026-12-09/nat-hourly.txt)).
  The catalogue refresh is not it: Private Google Access is on, and a refresh that finds no change transfers only the
  pointer.

### Why the turn ends 29 s after its run

The API host writes a run's end to its streams only after it has done two things, in order (`finish` in sfx-api
`host/serve.py`):

1. stored the run's trace, chunk by chunk;
2. stored its completion.

Run `1ff23d6a` exited at 64.1 s, but its 1,316 events (2.78 MB) were stored before its end reached the page. So the
turn said "Worked for 93s", though the run worked for 64 s. This is not why circuits draw late, but it is about a
third of every turn.

### Ruled out

- **A stream holding a request kernel.** `Facade.answer` returns the request kernel before it streams.
- **The web gateway's processing.** It adds tens of milliseconds per read. Its cost is bytes.
- **The page's own computing.** It takes milliseconds per drawing.
- **More reads in flight.** The host's throughput is flat at one, two and four.
- **The network.** Time to first byte is nearly all of each read.

## Root causes, ranked

| # | Cause | Evidence | Owner |
| --- | --- | --- | --- |
| 1 | A chip fills only when its details read answers, the slowest read, though details change only its words | The drawing with and without details; details reads 14 to 37 s in the run | SFX platform |
| 2 | One queue, first come first served: later capabilities' scenarios wait behind earlier capabilities' details | [Simulated](evidence-2026-12-09/order-simulation.txt) with the run's own read times: every layout by 54.6 s instead of 109.7 s | SFX platform |
| 3 | Circuits are kept per run, so every turn reads the agent's own capabilities again | Run `a11ed877` repeated run `1ff23d6a`'s 18 reads | SFX platform |
| 4 | Details and scenario reads are slow, and the API host answers them one at a time | Alone 5 to 11 s; the same rate with 1, 2 or 4 in flight | API host |
| 5 | The declared read cache is not served | Repeats as slow as the first; sfx-api README | API host |
| 6 | The reads are four to six times larger than the drawing needs, and size costs the host time | 15 to 24% of the details read used; the host's cost grows with the body | API catalogue and estate (the read), API host (the cost) |
| 7 | Every request costs at least 1.1 s | 404 p50 1.11 s | API host |
| 8 | The turn's end waits for the trace to be stored | Exit at 64.1 s, answer at 93.1 s | API host |

Causes 1 to 3 are why "The run's circuit" is still reading when the turn ends. Causes 4 to 7 are why each read is
slow. Cause 8 is why every turn is longer than its run.

## What pub/sub covers, and what it does not

- **Pushed.**
  - The run's live stream pushes every event of the run as it happens. This is what lights the circuit and names each
    capability the run reaches.
  - The estate channel (`GET /sfx/v1/events`) pushes the estate's changes, drawing changes among them, to whoever
    subscribes.
- **Pulled.** The circuit is the capability's declared scenarios and their details. It is a read per scenario and a
  read per capability, asked once the stream names the capability.
- **What the stream carries that could help.** Each executed graph arrives with its `canonicalGraphDigest`. In two
  earlier runs, each capability had the same digest every time it ran
  ([graph-digests.txt](evidence-2026-12-09/graph-digests.txt)). That makes the digest a key for a circuit the page
  already holds (Phase 1c).
- **GCP Pub/Sub** is not used. The GCP plan takes it up when "One event has more than one independently authorized
  consumer" ([implementation plan](../gcp-integration/implementation-plan.md)). Here that would be a declaration
  change reaching every Pod's cache once the API host runs more than one Pod (Phase 4). It does not make a read
  faster.

## Should we cache in GCP?

The GCP plan's [provider vertical 4](../gcp-integration/provider-verticals.md#4-artifact-storage-and-caching) sets
the rules:

- optimize the read first;
- cache an immutable result by its content identity and presentation identity;
- never let a hit stand in for authorization;
- test a hit, a miss, an eviction, an unavailable cache and an authorization change;
- measure "improved authorized retrieval, not the hit rate".

It is "taken up when a measured read's latency matters to a named user". These reads now meet that: the person
waiting on a turn's circuit, and details reads of 14 to 37 s.

### What makes these reads cacheable

- **The scenario read** names its `snapshotDigest` and `presentationDigest`, and accepts an `expectedSnapshotDigest`
  input.
- **The details read** names its `capabilityVersionPk`, `estateModelPk` and `readingDefinitionSha256`.
- **The run's events** name each executed graph's `canonicalGraphDigest`.

Two answers to the same read differ in `readAt`. The balancer also saw response sizes vary by a few bytes. It counts
headers, so before any layer treats a read as immutable, a test must show which body fields change between two
reads of the same digests.

### Where, in order of value

| Where | Key | Gain | Cost |
| --- | --- | --- | --- |
| The page, both apps (Phase 1c) | Namespace, capability, scenario, the digests above | Every repeated capability of a turn draws with no read. Each of the four reference-objective runs measured reached the same four agent capabilities | Memory, bounded; cleared at sign-in and sign-out |
| The API host, in its process (Phase 3a) | The same digests, not a 30 s timer; dropped on a drawing change the host already reads (`[sfx-api drawings]` in its log) | Both apps, every page and every person in the organization share one answer per declaration | Memory in the Pod; tests per vertical 4 |
| Memorystore (Phase 4) | The same | One answer shared by every Pod | Only once the API host runs more than one Pod; a bounded fallback |
| Cloud Storage (Phase 4) | Content digest, like the catalogue's `documents/sha256/` | A projection produced once per publication and read in milliseconds | Only if producing a projection stays slow after Phases 2 and 3 |
| Cloud CDN | Not used | None | Every read is authorized by the person's session: a bearer token from the desktop app, a session cookie through the web gateway. A hit must never stand in for that |

The measure is the person's wait: the first chip's layout, every chip's layout and the words, against the
[targets](#targets-proposed). Hit rates are diagnostics only.

## Missed opportunities

Ranked by what the person gains for the effort:

| # | Opportunity | Gain | Effort | Owner |
| --- | --- | --- | --- | --- |
| 1 | Draw a chip from its scenarios; add words when details answer | With 2: every chip of run `1ff23d6a` drawn by 54.6 s; today the last filled at 145.7 s | Small: `readCircuit` already reports early | SFX platform |
| 2 | Ask every scenario before any details; the newest turn first | Part of 1; the turn on screen is never behind an older one | Small | SFX platform |
| 3 | Keep circuits across turns, keyed by digests | 18 reads to none for a repeated turn | Small to medium | SFX platform |
| 4 | Compress answers in the web gateway; stop adding image links the agent page removes | 7.8 MB to about 0.6 MB per 15-capability run, for web users | Small | SFX platform |
| 5 | Make static modules cacheable by release | 1.25 MB less per visit; faster first circuit | Small | SFX platform |
| 6 | Redraw only the chips that changed | Up to 0.3 s less per live redraw with several circuits open | Medium | SFX platform |
| 7 | A read shaped for the drawing: one per capability, only what it uses | Four to six times fewer bytes, one read instead of two to four | Medium | API catalogue and estate |
| 8 | Serve the read cache by content identity | Repeats and second readers answered at once | Medium | API host |
| 9 | Find what answers details reads one at a time | Up to four times the throughput on four request kernels | Unknown until traced | API host |
| 10 | Lower the 1.1 s floor per request | Every read, every session check | Unknown | API host |
| 11 | Store a run's trace while it works | Each turn answered about 29 s sooner | Medium | API host |
| 12 | Check the session less often than every 15 s | 138 requests in 20 minutes off the request kernels | Small, but the owner's decision: a revoked session's private views would stay longer | SFX platform |
| 13 | Explain the steady 2 GB an hour inbound | Capacity and Cloud NAT cost | Unknown | API host |

## Implementation strategy

### Phase 0: measure what the person waits for (SFX platform, first)

- **Keep the replay as a tool.** Move it under `tools/live-circuit/`, reads only, run against any retained run. For
  each capability it reports:
  - when it was reached;
  - when its layout could be drawn;
  - when its words could be drawn.

  For live runs, report the same from the balancer's log, as this record did.
- **Write the targets' tests first.** They come from the drawing's contracts and stay red until the page meets them;
  no expectation is lowered to fit today's behavior.

### Phase 1: the page, in both apps (SFX platform)

`workbench/js/run-circuits.js`, `workbench/js/reads.js` and `agent/js/page.js` are shared by both apps, so one change
serves both. Maintenance and the experience draw circuits through the same engine and gain the same.

- **1a. Draw from the scenarios; the words follow.**
  - Pass `early` to `readCircuit`, and draw a chip as soon as its entry scenario (and its executed scenarios) have
    answered.
  - Mark the chip's words as still being read. When the details answer, draw it again.
  - `reading` counts chips with no layout yet.
  - A details read that fails leaves the words absent and says why, as the page does today for a refused read.
  - Tests:
    - a run whose details never answer still draws every chip's layout;
    - the words appear when the details answer;
    - a failed details read never removes a drawn layout.
- **1b. Ask in the order the person sees.**
  - One queue, ranked:
    1. entry scenarios, the newest turn first, then in the order the run reached them;
    2. executed scenarios;
    3. details.
  - Reads already queued for a run that is no longer on screen are dropped; reads already in flight finish.
  - Two in flight stays: the API host's throughput does not grow with more.
  - Tests: with two runs' reads queued, the newest turn's entry scenarios go first; no details read goes before a
    queued scenario read.
- **1c. Keep circuits across turns.**
  - Key a circuit by namespace, capability and scenario, and hold the digests it was read under.
  - A run whose `canonicalGraphDigest` for that capability differs reads it again, and so does a drawing change for
    it on the estate channel.
  - The keep is bounded (least recently drawn goes first), lives in memory for the page's life, and is cleared with
    the page's other reads at sign-in and sign-out (`forgetReads`).
  - Nothing is kept per device. The page still keeps nothing of a conversation but its own screen: these are
    declaration reads, not conversation data.
  - Tests:
    - a second turn reaching the same capabilities asks no circuit read;
    - a changed graph digest asks again;
    - sign-out empties the keep.
- **1d. The hand-over at the turn's answer.** The live drawing and the after-run drawing share one keep, so a circuit
  read during the run is never read or counted again. Test: the count of circuits still being read never goes up at
  the hand-over.
- **1e. The web gateway.**
  - Compress JSON and event-stream answers by the browser's `Accept-Encoding`.
  - Do not add image links to the scenario reads that the agent page and Maintenance's engine remove.
  - Answer static modules so a browser can keep them for a release: immutable addresses with the release in them,
    or `ETag` and revalidation.

  Tests sit beside the gateway's existing ones.
- **1f. Redraw only what changed** in the live drawing. Lower priority.
- **1g. The session check interval** is the owner's decision (opportunity 12). Until it is decided, nothing changes.

Verify Phase 1 in both apps with a live run of the reference objective ("What's MSFT market price today?") on
sidefx-web-staging and in the desktop app. Record the targets from the balancer's log and the replay in a dated
verification beside this record.

### Phase 2: reads shaped for the drawing (API catalogue and estate)

- **Count the fields the drawing reads.** First, take a census of the scenario fields the drawing reads, like
  [details-sets.txt](evidence-2026-12-09/details-sets.txt) for the details.
- **Declare one read per capability.** It answers what the drawing uses: the entry and executed scenarios without
  slide images, and the eight details sets, in the columns the drawing reads. The estate authors the capability
  that produces it. The API catalogue declares its route and publishes it from the app (New command, Publish,
  Activate).
- **Publication is no longer blocked.** Revision 13 removed the 400 KB publication cliff: a 406,100-byte request
  that hung now answers in 2.9 s.
- **Keep the response small.** The API host's cost grows with the body: on revision 13, a 9.8 MB request took 188.7 s
  and 5.3 GB (sfx-api `features/host-facade.feature`, not built). So a read for one capability is better than one
  read for a whole run.
- **Then switch the page.** It asks the new read and keeps today's reads for any capability whose read is not
  published yet.

### Phase 3: the API host (sfx-api)

Asked in [the request](../request-run-circuit-reads-2026-12-09.md), each with its evidence:

- **3a.** Serve the read cache by content identity, never in place of the session's authorization. Drop entries on
  drawing changes, and answer `ETag` with `304` on `If-None-Match`.
- **3b.** Trace where details reads are answered one at a time.
- **3c.** Explain and lower the 1.1 s floor. The objective `frontdoor-tail-explained` is not built.
- **3d.** Compress JSON answers.
- **3e.** Store a run's trace while it works, so its end reaches its streams within seconds of its exit.
- **3f.** Explain the steady inbound traffic.

### Phase 4: GCP infrastructure, when Phase 3's evidence calls for it

- **Memorystore**, when the API host runs more than one Pod.
- **Cloud Storage** projections, when producing a projection stays slow.
- **Pub/Sub**, to fan a drawing change out to every Pod's cache.

Each comes with vertical 4's five tests and a bounded fallback, so an unavailable cache never sends every read to
the databases at once.

## Targets (proposed)

These are proposed targets for the reference objective on staging, in both apps. They govern nothing until adopted
into `docs/sla/`.

| Target | Today, run `1ff23d6a` | Proposed |
| --- | --- | --- |
| A chip's layout after its capability is reached | 55 to 112 s (filled) | ≤ 10 s, p95 |
| Every chip's layout before the turn is answered | 3 of 8 filled at the answer | 8 of 8 |
| A capability already drawn on the page, drawn again | 18 reads; the last filled 47.3 s after the answer | No read; under 0.5 s |
| A chip's words after its capability is reached | 55 to 112 s | ≤ 30 s, p95, after Phase 3 |
| The turn answered after its run exits | 29 s | ≤ 5 s, after Phase 3e |

## Risks and invariants

- **Authorization.** The page's keep belongs to the signed-in page and is cleared at sign-in and sign-out. The API
  host's cache answers only after the session is checked.
- **Freshness.**
  - Digests key everything.
  - A drawing change or a different graph digest reads again.
  - A kept circuit is an API projection the person was answered. The page never makes one up.
- **Bounded memory** in the page and in the API host.
- **Both apps.** The changes are in shared modules. Each phase is verified in the web app and the desktop app,
  deployed.
- **Wording.** A chip whose words are still being read says so in the person's terms, as an absence, never as a
  failure.

## Evidence

[evidence-2026-12-09/](evidence-2026-12-09/), made on 2026-12-09 between 17:35 and 17:48 UTC on staging, except where
noted:

| File | What it holds |
| --- | --- |
| [replay-run-circuits.mjs](evidence-2026-12-09/replay-run-circuits.mjs) | The method: run `1ff23d6a`'s circuit reads through the page's own modules, direct or through the web gateway |
| [replay-cold.json](evidence-2026-12-09/replay-cold.json), [replay-warm.json](evidence-2026-12-09/replay-warm.json), [replay-gateway.json](evidence-2026-12-09/replay-gateway.json) | Its three passes: each read's ask, start, end, bytes and headers |
| [order-simulation.mjs](evidence-2026-12-09/order-simulation.mjs), [order-simulation.txt](evidence-2026-12-09/order-simulation.txt) | Run `1ff23d6a`'s 18 reads, each taking its logged time, through two lanes as asked and with scenarios first. The as-asked order reproduces the logged fills within 3.4 s |
| [repeat-scenario.json](evidence-2026-12-09/repeat-scenario.json), [repeat-details.json](evidence-2026-12-09/repeat-details.json) | One read repeated within seconds |
| [concurrency-details.json](evidence-2026-12-09/concurrency-details.json) | Four details reads at one, two and four in flight |
| [floor.json](evidence-2026-12-09/floor.json), [connection-timing.json](evidence-2026-12-09/connection-timing.json) | Undeclared-route and session reads; DNS, connect, TLS and server time |
| [host-cpu-samples.txt](evidence-2026-12-09/host-cpu-samples.txt) | The API container's CPU and memory during the passes (`kubectl top`) |
| [balancer-run-window.tsv](evidence-2026-12-09/balancer-run-window.tsv), [balancer-run-window-summary.txt](evidence-2026-12-09/balancer-run-window-summary.txt) | The load balancer's log of the agent page's requests for runs `1ff23d6a` and `a11ed877`, 13:28 to 13:40 UTC (conversation ids removed), and a summary of every request from 13:25 to 13:45 UTC |
| [balancer-repeats-since-2026-12-04.txt](evidence-2026-12-09/balancer-repeats-since-2026-12-04.txt) | Circuit reads repeated within 30 s since 2026-12-04, none answered fast |
| [run-1ff23d6a-events.json](evidence-2026-12-09/run-1ff23d6a-events.json) | The run's events, analyzed: when each capability was reached, the exit, the largest events |
| [drawing-with-and-without-details.txt](evidence-2026-12-09/drawing-with-and-without-details.txt), [details-sets.txt](evidence-2026-12-09/details-sets.txt) | What details change in the drawing, and which of their sets it reads |
| [graph-digests.txt](evidence-2026-12-09/graph-digests.txt) | Each capability's graph digest across runs `321bffd5` and `ebf2933f` |
| [client-drawing-cost.json](evidence-2026-12-09/client-drawing-cost.json) | Layout and Chromium render times for runs `321bffd5` and `ebf2933f` |
| [payload-321bffd5.json](evidence-2026-12-09/payload-321bffd5.json), [gateway-transport.json](evidence-2026-12-09/gateway-transport.json), [module-graph.json](evidence-2026-12-09/module-graph.json) | What the web gateway sends and adds; the page's modules |
| [pod-network-hourly.txt](evidence-2026-12-09/pod-network-hourly.txt), [nat-hourly.txt](evidence-2026-12-09/nat-hourly.txt) | The API host's Pod traffic and Cloud NAT by hour, 2026-12-05 to 2026-12-09 |
