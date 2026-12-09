# Why the run's circuit draws late, and the plan to fix it

Research and implementation strategy, 2026-12-09. The research is a dated record of what was measured that day. The
strategy is a proposal: none of it is current behavior until its owner implements and verifies it. The targets in
[Targets](#targets-proposed) are proposed, not governing; only `docs/sla/` governs.

Owners named here:

- the SFX platform: this repository, with both apps and the web gateway;
- the estate database: the declaration of a read shaped for the drawing. That read's route is declared in the API
  catalogue page and published from the app, with no API host code or release;
- the API host (sfx-api), with [its request](../request-run-circuit-reads-2026-12-09.md).

## Summary

**What the person sees.** Under a coding agent turn, the person opens "The run's circuit". Its chips are drawn empty
within seconds, then fill slowly, and the turn can end with most of them still being read. Run `1ff23d6a` is the run
of a turn the owner reported, admitted 13:28:41 UTC on 2026-12-09 from the desktop app:

- the run reached its eight capabilities between 7.5 s and 34.8 s and exited at 64.1 s;
- its end reached the page at 93.1 s. The page then read the run's output and answered the turn at 97.7 s, with
  three of the eight circuits filled;
- the last circuit filled at 145.7 s, 47.9 s after the turn was answered.

The next turn, run `a11ed877`, came nine minutes later on a page opened again. It read the same eight circuits again
from scratch: the same 18 reads, of the same sizes to within 25 bytes.

**Why.** Three causes stack, in this order of weight:

1. **The page waits for the slowest read before it fills a chip.** Each circuit takes two reads, plus one for each
   other scenario the run executed (four for request-capability-from-objective-v3 in run `1ff23d6a`):
   - its entry scenario first;
   - then, side by side, its details and those other scenarios.

   A chip fills only when all of them have answered. The details read is the slowest: 14 to 37 s for run
   `1ff23d6a`'s circuits (all but one finished after the run exited), and up to 715 KB. Yet it changes only the
   chip's words: drawn with and without details, every layout is identical.
2. **The page asks in the wrong order and keeps nothing between turns.** All the circuit drawing's reads go through
   one queue, two in flight, first come first served. So a later capability's scenario waits behind an earlier
   capability's details. The page keeps a run's circuits only for that run, and nothing across a page load, so every
   turn reads its circuits from nothing.
3. **Something in the API host, or behind it, answers these reads slowly and one at a time.**
   - Alone, a details read took 5.4 to 16.5 s. The smallest scenario read (52 KB) took 1.6 to 3.6 s.
   - Every declared-API request measured took at least 1.06 s, even a 404 for an undeclared route.
   - With one, two or four details reads in flight, they finished at the same rate, about one every 7 s. Meanwhile
     the API container used 0.2 to 0.4 of its 4 requested cores.
   - Its declared 30 s read cache is not served. sfx-api's README says so, and no repeat answered at cache speed.

Replayed alone from one client, through the page's own modules, run `1ff23d6a`'s 18 circuit reads still took 84 to
117 s.

The page also costs itself time. While a turn works, its clock redraws the whole view every 250 ms, every open circuit
included. With one circuit open, that is a fifth to a half of the page's main thread, measured in Chromium on a
workstation.

**"Pub/sub".** What is pushed is the run's live stream (server-sent events): it lights the circuit with what ran and
names each capability as the run reaches it. The circuits themselves are not on it. They are pulled, two to four reads
per capability, once the stream names the capability. GCP Pub/Sub is used nowhere in the product, and adding it would
not draw a circuit sooner: the documents still have to be produced and read.
[What pub/sub covers](#what-pubsub-covers-and-what-it-does-not) has the detail.

**Caching in GCP.** Yes, these reads qualify under the GCP plan's own rule: a measured read's latency matters to a named
user. Each read names a content identity:

- for a scenario, its snapshot and presentation digests;
- for details, the capability version, the estate model and the reading definition.

That identity can decide whether a kept answer is still current. First a test must show which fields change between
two answers under the same identity. Where the cache goes matters more than which product holds it:

1. first in the page, in both apps, for bounded memory and no infrastructure;
2. then in the API host, by request and identity rather than a 30 s timer;
3. then Memorystore, once the API host runs more than one Pod.

Cloud CDN is not one of the places: every read is authorized per session, and a cache hit never stands in for
authorization. Cloud Storage preserves results; it does not make a slow read fast.
[Should we cache in GCP?](#should-we-cache-in-gcp) has the detail.

**The plan.** Phases 1 to 3 run independently, and none waits on another owner. Phase 4 follows Phase 3's evidence.
Phase 1 is this repository's alone.

- **Phase 1, the page:**
  - draw each chip's layout from its scenarios, and add the words when the details answer;
  - ask for every scenario before any details;
  - keep reads across turns, with the identities they answered;
  - redraw only what changed, so the clock stops parsing every open circuit again.

  Simulated with run `1ff23d6a`'s logged read times, every chip's layout would have been drawn by 54.6 s. That is
  before the run exited at 64.1 s; today the last chip filled at 145.7 s. The same simulation puts four chips' words
  12 to 28 s later than today. Within one page's life, a turn's repeated capabilities would draw with no read.
- **Phase 2, the estate database:** smaller reads shaped for the drawing, declared and published from the API catalogue
  page.
- **Phase 3, the API host:** the cache, the serialization, the floor and the turn's ending.
- **Phase 4, GCP infrastructure:** Memorystore, only when Phase 3's evidence calls for it.

## How a circuit reaches the page today

A turn's run is admitted with `POST /sfx/v1/runs`. The page then follows its live stream,
`GET /sfx/v1/runs/{id}/events/stream`. Run `1ff23d6a` sent 1,316 events (2.8 MB) on it, including:

- `nested-capability-invocation.v1` as each capability is invoked;
- `execution-graph-captured.v1` with each executed graph and its `canonicalGraphDigest`;
- `delivery-phase`, observation and outcome events, and `run.exited`.

The page keeps these events (`agent/js/page.js` `keptStream`). When the person opens "The run's circuit", it draws
the run's circuit with Maintenance's engine (`workbench/js/run-circuits.js`):

1. **Every 2 s while the run works** (`LOOK.circuit.live`), if more events have arrived or another circuit was read,
   it draws again from the kept events, with a chip for each capability reached so far. The first drawing has empty
   chips. Separately, the page's clock redraws the whole view every 250 ms while the turn works (`LOOK.live.tick`),
   every open circuit's drawing included.
2. **For each capability reached**, it reads that capability's circuit once per run (`circuitCache`, held in
   `caches` by run id), through `readCircuit` (`experience-derive.js`):
   - the entry scenario, `GET /workspace/circuits/{capability}/scenario`;
   - then, together, `GET …/details` and every other scenario the run executed (`ranScenarios`).

   The chip fills when all of them have answered. `readCircuit` can report a circuit early through its `early`
   callback. It reports the entry scenario as soon as that answers, and every scenario again only after it re-reads a
   disputed variant. The capability experience uses it; the agent page does not.
3. **All the circuit drawing's reads share one queue**, `reads.paced(fetched, 2)`: two in flight, earliest asked
   first, for every run on the page. `read.first`, which jumps the queue, is not used for the agent page's circuits.
   The conversation, output and stream reads go around the queue.
4. **When the stream ends**, the page reads the run's output, then answers the turn. A run whose stream sent its exit
   (`whole`) is drawn again from all the kept events, reading any circuit not read yet. Any other run is read whole,
   through the same queue: the run, its event pages and their graphs.

The web app reads through its gateway (`deploy/frontend/gateway.mjs`, on Azure App Service), and the desktop app
calls the API host directly. Both use `clients/api/workspace.mjs` to turn the host's answers into the page's reads.

## Measurements, 2026-12-09

The live figures come from staging. They are the load balancer's log, the Pod's and Cloud NAT's metrics, and reads
(GET) through the saved `sfx login` session, at most four in flight, 99 requests in all. Figures computed on a
workstation are marked where they appear. The evidence is in [evidence-2026-12-09/](evidence-2026-12-09/), and
[Evidence](#evidence) says how each file was made.

Both measured turns were asked from the desktop app: the balancer's log tells its requests from the web gateway's by
their client. The agent page's code changed several times that day.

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
| read-dsl-authoring-fingerprint | 34.8 | 110.2 | 145.7 | 145.7 | 110.8 |

The run exited at 64.1 s. Its end reached the page at 93.1 s, when the stream closed. The page then read the run's
output, for 4.6 s, and answered the turn at 97.7 s.

- **When the reads started.** The first circuit read went out at 13.0 s, 5.5 s after the first capability was
  reached. Part of that gap is the live drawing's 2 s interval. Another part, the first time a circuit is opened, is
  loading the drawing engine (70 modules). The rest is the stream's own delay and when the person opened the circuit:
  - "Reached" is each event's own time, and an event reaches the page only once `run.events` has projected it on the
    API host's bookkeeping kernels. That delay was not measured.
  - The run's events came in bursts: 638 of them (1.05 MB) between 30 and 35 s.
- **How long the reads took.**
  - Run `1ff23d6a`: scenario reads took p50 6.7 s (10 reads) and details reads p50 20.3 s (8 reads). 11 of its 18
    reads answered after the run exited.
  - Over both runs in the window: scenario reads took p50 8.2 s and p95 16.7 s (20 reads), and details reads p50
    20.2 s and p95 37.3 s (16 reads), nearest rank
    ([summary](evidence-2026-12-09/balancer-run-window-summary.txt)).
- **The second turn read everything again.** Run `a11ed877` made the same 18 reads of the same eight circuits, the
  same sizes to within 25 bytes. It was asked from a page opened again at 13:37:11: the balancer's log shows the
  page's opening reads, the session and then the conversation list. So a keep in the page's memory would not have
  spared those reads. Its last circuit filled 40.5 s after its turn was answered. Run `1ff23d6a`'s page had also just
  been opened (13:28:18), so neither measured turn was a later turn on the same page.
- **The first answer read the run whole.** After run `1ff23d6a`'s answer, the page read the run (13:30:30) and its
  events (13:31:04) through the circuits' queue, although its stream had sent the run's exit. After run `a11ed877`'s
  answer it did not. This matches the page's code before `ea82f84`, committed at 13:40 UTC, which draws such a run
  from its kept events.

### The same reads, replayed alone from one client

[The replay](evidence-2026-12-09/replay-run-circuits.mjs) drives `runCircuits` from the page's own modules for run
`1ff23d6a`, with `paced(fetched, 2)`, as the page does after a reload: the run and its events, then its 18 circuit
reads. It ran three passes:

| Pass | First drawing | First chip filled | Last chip filled | Scenario read p50 | Details read p50 | Details waited in queue, p50 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [direct, first](evidence-2026-12-09/replay-cold.json) | 6.1 s | 44.5 s | 122.9 s | 5.2 s | 20.8 s | 42.5 s |
| [direct, again](evidence-2026-12-09/replay-warm.json) | 3.4 s | 39.5 s | 87.5 s | 4.5 s | 14.9 s | 30.1 s |
| [through the web gateway](evidence-2026-12-09/replay-gateway.json) | 4.3 s | 35.6 s | 94.4 s | 3.9 s | 14.5 s | 34.0 s |

Times count from the start of each pass, and p50 is nearest rank, as the balancer's are. Every pass made 20 reads,
all answered 200. The 18 circuit reads took 84 to 117 s, from the first asked to the last answered. The host's other
load was not measured. Its container was already using about 1.5 cores before the first pass
([host-cpu-samples.txt](evidence-2026-12-09/host-cpu-samples.txt)).

### What the API host does with one read, a repeated read and several at once

- **Alone** (one read in flight from this client).
  - The smallest scenario read (read-dsl-authoring-fingerprint, 52 KB) took 1.6 to 3.6 s. No larger scenario read was
    measured alone.
  - Four details reads, one at a time, took 6.1, 10.6, 6.5 and 5.4 s (185, 715, 241 and 181 KB). The same 185 KB
    read had taken 16.5 s two minutes before.
  - Time to first byte is nearly all of it: the 715 KB details read had its headers at 10.5 s and its last byte
    0.2 s later ([concurrency-details.json](evidence-2026-12-09/concurrency-details.json)).
- **Repeated.**
  - The same scenario read, five times in a row, took 2.4, 2.6, 2.1, 1.6 and 3.6 s.
  - The same details read, three times in 31 s, took 16.5, 14.1 and 8.8 s
    ([repeat-scenario.json](evidence-2026-12-09/repeat-scenario.json),
    [repeat-details.json](evidence-2026-12-09/repeat-details.json)).
  - No repeat answered at cache speed. Every answer said `Cache-Control: no-store` and had no `Content-Encoding`.
  - The operations declare `cache {ttlMilliseconds: 30000}`, and the request's SEJ limits declare a read cache of 24
    entries. sfx-api's README (Performance, item 5) records "the declared read cache is not served".
- **Several at once.** The same four details reads, with `refresh=1`:

  | In flight | All four took | Each read took |
  | ---: | ---: | --- |
  | 1 | 28.7 s | 5.4 to 10.6 s |
  | 2 | 27.9 s | 9.9 to 17.5 s |
  | 4 | 30.1 s | 23.0 to 30.0 s |

  Throughput does not change with the number in flight. Something in the API host or behind it answers these reads
  one at a time; the estate database's reads are among the candidates. That holds although GKE runs four request
  kernels. During these passes the API container used 0.2 to 0.4 of its 4 requested cores, and 0.2 to 1.5 across all
  the measurements ([host-cpu-samples.txt](evidence-2026-12-09/host-cpu-samples.txt)). Only details reads were
  measured this way.
- **The floor.**
  - A `GET` of an undeclared route took 1.06 to 1.30 s to answer 404, p50 1.11 s. A signed-in session read took p50
    1.66 s. Each is five samples, timed at the client ([floor.json](evidence-2026-12-09/floor.json)).
  - On fresh connections, DNS, connect and TLS took 0.6 s the first time and under 0.1 s after. The server's own time
    for a 404 was 1.3 to 2.4 s ([connection-timing.json](evidence-2026-12-09/connection-timing.json)).
  - The host's `frontdoor-warm-latency` sets p50 ≤ 0.88 s of server time for requests without a credential on its
    governed origin. These are client times on GKE staging, not samples of that objective, but they sit above it.
  - The signed-in session read is a dispatched request. `dispatched-request-latency` would cover it, and its target
    is not set yet.

### Bytes

- **Per run.** Run `1ff23d6a`'s circuit reads carry 4.4 MB from the API host, uncompressed:
  - ten scenario reads of 52 to 316 KB;
  - eight details reads of 181 to 715 KB.
- **What the drawing uses of the details read.** The details read answers 45 sets of rows. The capability document
  the drawing is made from (`console-documents.js`, `rowsOf`) reads eight of them
  ([details-sets.txt](evidence-2026-12-09/details-sets.txt), computed on a workstation from retained runs `321bffd5`
  and `ebf2933f`):
  - In the three capabilities counted, they are 15 to 24% of the bytes, so the details read is 4.2 to 6.5 times
    larger than the drawing needs.
  - `capability_navigation` alone is 148 KB of the largest answer.
  - What the drawing uses of the scenario reads has not been counted.
- **What details change in the drawing.** For each of eight capabilities, drawn with and without details: identical
  layout and identical chip ends. Only the words differ (actor, intent, outcome), plus the names of outcomes on two of
  the eight ([drawing-with-and-without-details.txt](evidence-2026-12-09/drawing-with-and-without-details.txt),
  computed on a workstation from retained runs).
- **In the adapter both apps share** (`clients/api/workspace.mjs`):
  - It adds an image link (a data URL of the slide's SVG) to every slide of a scenario read: 1.32 MB for retained run
    `321bffd5`. Every reader through `readCircuit` removes them (`plain`), and no page uses them.
  - It decodes the events read's retained chunks: run `1ff23d6a`'s 158 KB from the API host became 2.78 MB of events.
- **In the web app**, all of that goes to the browser uncompressed. These figures were computed on a workstation:
  - Brotli would carry run `321bffd5`'s 7.79 MB of circuit reads as 0.59 MB
    ([payload-321bffd5.json](evidence-2026-12-09/payload-321bffd5.json)).
  - Every static module is answered `Cache-Control: no-store`, uncompressed. Opening the agent page loads 42 modules
    (466 KB). Opening a circuit for the first time loads 70 more (784 KB), in import chains five deep
    ([module-graph.json](evidence-2026-12-09/module-graph.json), repository at `a4c58f8`).
  - The gateway itself adds about 5 to 26 ms to a read, measured against a stub
    ([gateway-transport.json](evidence-2026-12-09/gateway-transport.json)).

### What the page itself costs

Measured on a workstation (Node v20.19.0 and Chromium), for retained runs `321bffd5` and `ebf2933f`
([client-drawing-cost.json](evidence-2026-12-09/client-drawing-cost.json)):

- **Layout.** Laying out a run's drawing takes 12 to 53 ms (medians).
- **Drawing in Chromium.**
  - The first render takes 215 to 498 ms.
  - A clock tick's redraw takes 56 to 117 ms with one circuit open, and 180 to 310 ms with three.
  - A redraw after one circuit's drawing changed takes 110 to 327 ms.
- **How often.** The clock redraws every 250 ms while a turn works (`LOOK.live.tick`), from Send until the answer,
  whether anything changed or not. Each redraw parses every open circuit's drawing again (`circuitHtml` in
  `agent/js/app.js`, then `morph`). So with one circuit open, the clock alone takes a fifth to a half of the page's
  main thread. With three, it takes three quarters of it or more. The live circuit drawing adds its own redraw, every
  2 s while events or reads change.

The reads, which the balancer timed, take seconds, so a busy main thread holds each back by a fraction of a second at
most. The cost falls on the page itself while a turn works, and it grows with each circuit open.

### Other load on the same API host

- **Session checks.**
  - The balancer's window ran from 13:25 to 13:45 UTC. In it, the web pages open at the time sent 138 session reads
    through the gateway: the session guard checks again 15 s after each check finishes (`session-guard.js`). Each
    read holds a request kernel for about 1.2 s.
  - The agent page's own requests in the window were 58.
- **Steady inbound traffic.** The API host's Pod receives about 2 GB an hour, at 0.05 to 0.1 core.
  - In the steadiest stretch, 2026-12-08 07:00 to 20:00 UTC, it received 1.80 to 1.85 GB an hour at 0.05 core,
    except 2.16 GB at 0.1 core in the 11:00 hour.
  - It began on 2026-12-06 at 03:00 UTC; before that it was 0.01 GB an hour
    ([pod-network-hourly.txt](evidence-2026-12-09/pod-network-hourly.txt)).
  - Cloud NAT carries about the same from 2026-12-08 07:00 UTC, when its series starts
    ([nat-hourly.txt](evidence-2026-12-09/nat-hourly.txt)).
  - The requests in those hours were not counted, so what the Pod reads is not known.
  - The catalogue refresh is not it: Private Google Access is on, and a refresh that finds no change transfers only
    the pointer.

### Why the turn is answered 34 s after its run exits

The API host writes a run's end to its streams only after three steps, in order (`finish` in sfx-api
`host/serve.py`):

1. `run.events` projects every observation of the run (`settle`);
2. the run's trace is stored, chunk by chunk;
3. its completion is stored.

Each step goes through the host's bookkeeping kernels, which also recheck open streams' sessions. Run `1ff23d6a`
exited at 64.1 s. Its end reached the page at 93.1 s, after its 1,316 events (2.78 MB) were stored. How the 28.9 s
divides among the three steps is not measured.

The page then reads the run's output before it answers the turn (`started` in `workbench/js/runs.js`). That read took
4.6 s for run `1ff23d6a` and 6.8 s for run `a11ed877`. This is not why circuits draw late, but the 33.6 s from exit to
answer was about a third of this turn.

### Ruled out

- **A stream holding a request kernel.** `Facade.answer` returns the request kernel before it streams.
- **The web gateway's processing.** It adds milliseconds per read. Its cost is bytes.
- **More reads in flight.** The host's throughput is flat at one, two and four.
- **The network.** Time to first byte is nearly all of each read.

## Root causes, ranked

| # | Cause | Evidence | Owner |
| --- | --- | --- | --- |
| 1 | A chip fills only when its details read answers, the slowest read, though details change only its words | The drawing with and without details; run `1ff23d6a`'s details reads took 14 to 37 s | SFX platform |
| 2 | One queue, first come first served: later capabilities' scenarios wait behind earlier capabilities' details | [Simulated](evidence-2026-12-09/order-simulation.txt) with the run's logged read times: every layout by 54.6 s instead of 109.7 s | SFX platform |
| 3 | Circuits are kept per run and not across a page load, so every turn reads its circuits from nothing | `page.js` keeps reads by run (`caches`). Run `a11ed877`, on a page opened again, made run `1ff23d6a`'s 18 reads again. No later turn on the same page was measured | SFX platform |
| 4 | Details reads are slow, and something in the API host or behind it answers them one at a time | Alone 5.4 to 16.5 s; the same rate with 1, 2 or 4 in flight, at 0.2 to 0.4 cores | API host, to trace (3b) |
| 5 | The declared read cache is not served | No repeat answered at cache speed (details 16.5, 14.1 and 8.8 s); sfx-api README | API host |
| 6 | The details reads are 4.2 to 6.5 times larger than the drawing needs | 15 to 24% of their bytes used, in three capabilities; the scenario reads not yet counted | Estate database (the read), API host (its cost) |
| 7 | Every declared-API request measured costs at least 1.06 s | 404 p50 1.11 s; signed-in session read p50 1.66 s | API host |
| 8 | The turn's end waits for the run's events to settle and its trace and completion to be stored | Exit at 64.1 s, end at the page at 93.1 s (the 28.9 s not yet split), answer at 97.7 s after the output read | API host |
| 9 | While a turn works, the page's clock redraws every open circuit every 250 ms | 56 to 117 ms per tick with one circuit open, 180 to 310 ms with three (Chromium, workstation) | SFX platform |

Causes 1 and 2 are why "The run's circuit" was still reading when the measured turns ended. Cause 3 is why every turn
starts its reads from nothing. Causes 4 to 7 are why each read is slow. Cause 8 is why the turn is longer than its
run. Cause 9 slows the page itself while a turn works.

## What pub/sub covers, and what it does not

- **Pushed.**
  - The run's live stream pushes every event of the run as it happens. This is what lights the circuit and names each
    capability the run reaches.
  - The estate channel (`GET /events`, or `GET /sfx/v1/estate-execution/stream`) pushes the estate's changes to
    whoever subscribes. Drawing changes are among them, for a capability's scenarios but not its details. The agent
    page follows no estate channel today.
- **Pulled.** The circuit is the capability's declared scenarios and their details. It is a read per scenario and a
  read per capability, asked once the stream names the capability.
- **What the stream carries that could help.** Each executed graph arrives with its `canonicalGraphDigest`. In two
  earlier runs, each capability had the same digest every time it ran
  ([graph-digests.txt](evidence-2026-12-09/graph-digests.txt)).
  - A different digest tells the page that the capability's graph changed, so it reads that capability again
    (Phase 1c).
  - The same digest proves less: it is not the circuit's content identity. The words, the presentation and the details
    can change under the same graph, and the stream does not carry the reads' own identities.
- **GCP Pub/Sub** is not used, and these reads do not call for it. The GCP plan takes it up when "One event has more
  than one independently authorized consumer" ([implementation plan](../gcp-integration/implementation-plan.md)).
  Several Pods of the one API host are one consumer, and each Pod's own drawing reader already reads every drawing
  change. Pub/Sub does not make a read faster.

## Should we cache in GCP?

The GCP plan sets the rules. Its [implementation plan](../gcp-integration/implementation-plan.md) says to optimize the
read, then test a cache if the evidence supports it.
[Provider vertical 4](../gcp-integration/provider-verticals.md#4-artifact-storage-and-caching) adds:

- cache an immutable result by its content identity and presentation identity;
- cache a mutable one only with an explicit freshness rule and its own timestamp;
- never let a hit stand in for authorization;
- test a hit, a miss, an eviction, an unavailable cache and an authorization change;
- measure "improved authorized retrieval, not the hit rate".

It is "taken up when a measured read's latency matters to a named user". These reads now meet that: the person is
waiting on a turn's circuit, and details reads take 14 to 37 s.

### What makes these reads cacheable

- **The scenario read** names its `snapshotDigest` and `presentationDigest`.
- **The details read** names its `capabilityVersionPk`, `estateModelPk` and `readingDefinitionSha256`.
- **The run's events** name each executed graph's `canonicalGraphDigest`.

A cache is looked up by the request, so a read's identity is known only once it has been read. The identity is kept
with the answer and decides whether that answer is still current. Before any layer treats a read as unchanging, two
things must be settled:

- **Which body fields change.** A test must show which fields change between two answers under the same identity.
  `readAt` does, and the balancer saw sizes vary by a few bytes, headers included.
- **When a details answer goes stale.** Drawing changes cover a capability's scenarios only.
  The estate's `declaration_generation` moves on every committed write. It is one rule the API host could state for
  details.

### Where, in order of value

| Where | Key | Gain | Cost |
| --- | --- | --- | --- |
| The page, both apps (Phase 1c) | A scenario read by namespace, capability and scenario; a details read by namespace and capability; each with the identities it answered | Within one page's life, a turn's repeated capabilities draw with no read. The three reference-objective runs measured (`ebf2933f`, `1ff23d6a`, `a11ed877`) reached the same eight capabilities. Run `321bffd5`, of the executive financial report, shared six of them | Memory, bounded; emptied at sign-in and sign-out |
| The API host, in its process (Phase 3a) | The request, with the identities its answer names, not a 30 s timer. A scenario is dropped on a drawing change, which the host already reads (`[sfx-api drawings]` in its log); details by a freshness rule the host states | Both apps, every page and every person in the organization share one answer per declaration. A hit still pays the floor until 3c lowers it | Memory in the Pod; vertical 4's tests |
| Memorystore (Phase 4) | The same | One answer shared by every Pod | Only once the API host runs more than one Pod; a bounded fallback |
| Cloud CDN | Not used | None | Every read is authorized by the person's session: a bearer token from the desktop app, a session cookie through the web gateway. A hit must never stand in for that |
| Cloud Storage | Not a cache | None for speed | Vertical 4 keeps it for preserving a result when continuity or size goes beyond existing retention, not for making a slow read fast |

The measure is the person's wait: the first chip's layout, every chip's layout and the words, against the
[targets](#targets-proposed). Hit rates are diagnostics only.

## Missed opportunities

Ranked by what the person gains for the effort:

| # | Opportunity | Gain | Effort | Owner |
| --- | --- | --- | --- | --- |
| 1 | Draw a chip's layout from its scenarios; add the words when details answer | With 2, simulated: every chip's layout of run `1ff23d6a` by 54.6 s (today the last filled at 145.7 s); four chips' words 12 to 28 s later, the last at 150.1 s | Small to medium: `readCircuit` reports again once the run's executed scenarios answer, through `circuitRead` and `runCircuits` | SFX platform |
| 2 | Ask every scenario before any details; the newest turn first | Part of 1; the turn on screen is never behind an older one | Small | SFX platform |
| 3 | Keep reads across turns, with the identities they answered | Within one page's life, no read for a repeated capability. Run `a11ed877`, on a page opened again, does not show this gain | Small to medium | SFX platform |
| 4 | Redraw only what changed: keep the clock's tick from parsing open circuits again | Most of the page's main thread back while a turn works: a fifth to a half with one circuit open, three quarters or more with three | Medium | SFX platform |
| 5 | Compress answers in the web gateway; stop adding image links in the shared adapter | 7.8 MB to about 0.6 MB per 15-capability run for web users; 1.32 MB of image links less in both apps | Small | SFX platform |
| 6 | Make static modules cacheable by release | 1.25 MB less per web visit; a faster first circuit | Small | SFX platform |
| 7 | A read shaped for the drawing: one per capability, only what it uses | 4.2 to 6.5 times fewer details bytes (the scenario reads not yet counted); one read instead of two to four | Medium | Estate database |
| 8 | Serve the read cache by request, with the identities each answer names | Repeats and second readers answered without the read's own work | Medium | API host |
| 9 | Find what answers details reads one at a time | Up to four times the throughput on four request kernels | Unknown until traced | API host |
| 10 | Lower the floor of about 1.1 s per declared-API request | Every read, every session check | Unknown | API host |
| 11 | Split the 28.9 s between a run's exit and its end reaching the page, and remove the largest part | Run `1ff23d6a`'s turn answered up to about 24 s sooner, if its end reached the page within 5 s of its exit | Medium | API host |
| 12 | Check the session less often than every 15 s | About three quarters of the 138 session reads in 20 minutes, at a 60 s interval | Small, but the owner's decision: a revoked session's private views would stay longer | SFX platform |
| 13 | Explain the steady 2 GB an hour inbound | Capacity and Cloud NAT cost | Unknown | API host |

## Implementation strategy

### Phase 0: measure what the person waits for (SFX platform, first)

- **Keep the replay as a tool.** Move it under `tools/live-circuit/`, reads only, run against any retained run. For
  each capability it reports:
  - when it was reached;
  - when its layout could be drawn;
  - when its words could be drawn.

  For live runs, report the same from the balancer's log, as this record did, and say which app asked.
- **Write the tests first.** They test what each phase changes, taken from the page's contracts:
  - a chip drawn from its scenarios before its details answer;
  - no details read sent before a queued scenario read;
  - a kept read not asked again;
  - a clock tick that parses no unchanged circuit.

  They stay red until the page meets them. The [targets](#targets-proposed) are measured with the replay and the
  balancer's log, and reported in the dated verification. No build asserts them until they are adopted into
  `docs/sla/`, and no platform test waits on the API host's phases.

### Phase 1: the page, in both apps (SFX platform)

`experience-derive.js`, `workbench/js/run-circuits.js`, `workbench/js/reads.js`, `agent/js/page.js` and
`agent/js/app.js` are shared by both apps, so one change serves both. Which pages gain:

- Only the agent page draws through `runCircuits` and redraws on the turn's clock, so 1c, 1d and 1f reach the agent
  page alone.
- 1a changes `readCircuit`, which the capability experience also calls with `early`. There too, a circuit's executed
  scenarios then draw before its details, so 1a is tested in the experience as well.
- Maintenance and the API catalogue make their own queues with the same `paced`, so 1b reaches them too. Maintenance
  asks for a circuit the person opens with `read.first`.
- The capability experience reads through Explorer's own queue, which already takes scenario reads first. 1b and 1c
  do not change it.

The steps:

- **1a. Draw from the scenarios; the words follow.**
  - Today `early` reports only the entry scenario, and the scenarios the run executed come back with the details.
    Have `readCircuit` report again once those scenarios have answered, before the details. Pass that through
    `circuitRead` (`reads.js`) and `runCircuits`.
  - Draw the chip's layout then, and mark its words as still being read. When the details answer, draw it again.
  - `reading` counts chips with no layout yet.
  - A details read that fails leaves the words absent and says why, as the page does today for a refused read.
  - Tests:
    - a run whose details never answer still draws every chip's layout;
    - the words appear when the details answer;
    - a failed details read never removes a drawn layout.
- **1b. Ask in the order the person sees.**
  - One queue, ranked:
    1. a run read whole, which every chip waits on;
    2. entry scenarios, the newest turn first, then in the order the run reached them;
    3. executed scenarios;
    4. details.

    A read asked with `read.first` still goes before every rank, as a circuit opened in Maintenance does today.
  - The [simulation](evidence-2026-12-09/order-simulation.txt) shows the trade:
    - every chip's layout by 54.6 s instead of 109.7 s;
    - four chips' words 12 to 28 s later than today, the last chip's at 150.1 s instead of 145.7 s.

    Each read keeps the time it took in the run, with another read in flight, on a host that answers one at a time.
    So a reordered read may not keep its time. If the words matter more, rank a capability's details right after its
    own scenarios, and compare the two orders with the replay.
  - Reads already queued for a run that is no longer on screen are dropped; reads already in flight finish.
  - Two in flight stays: the API host's throughput does not grow with more.
  - Tests:
    - with two runs' reads queued, the newest turn's entry scenarios go first;
    - no details read goes before a queued scenario read, unless it was asked with `read.first`;
    - in Maintenance, a circuit the person opens is still read before every queued read.
- **1c. Keep reads across turns.**
  - **What is kept.** Keep each read, not each run's circuit:
    - a scenario read by namespace, capability and scenario;
    - a details read by namespace and capability.

    Each holds the identities it answered. A turn builds each chip from the reads its run needs, its entry scenario
    and the scenarios it executed, and asks only for those not kept.
  - **When a kept read is read again.**
    - A run whose `canonicalGraphDigest` for a capability differs from the one its reads were kept under reads that
      capability again.
    - A drawing change seen on the estate channel would drop that capability's scenario reads. But the agent page
      follows no estate channel today, and in the balancer's window each connection to it carried 3.7 to 5.3 MB.
      Measure what following it costs the page first.
    - Details have no drawing change, so they are kept by an explicit freshness rule with its own timestamp: a
      bounded age, stated with the change. Until the page follows drawing changes, a kept scenario read has a
      bounded age too.
  - **Bounds and clearing.** The keep is bounded (least recently drawn goes first) and lives in the page's memory.
    The page empties it on `pp-signed-in`, which it already takes, and on sign-out. The shell dispatches no sign-out
    event yet. 1c adds one, and as a shell change it is recorded in both apps with
    `tools/live-circuit/parity-record.mjs`. `forgetReads` clears only the web app's Cache Storage copies, and only the
    web app calls it at sign-in and sign-out.
  - **What it spares.** It spares reads within one page's life. Run `a11ed877` was asked from a page opened again,
    so it would still have made its 18 reads.
  - **Keeping reads across a page load** would mean the web app's short-lived copies (`workspace-reads.js`), extended
    to the agent page and cleared in both apps. Explorer's console starts them (`maintenance.js`) and Explorer reads
    them; the Maintenance page uses neither. Decide that from how often a turn follows a page load, which the
    balancer's log shows: both measured turns did.
  - **Revalidating a kept read** with `ETag` and `304` would need the gateway and the shared adapter to pass both
    through. Neither does: the gateway forwards three request headers and four answer headers, and the adapter takes
    any answer but 200 as a failure. Ask the API host for it only with that change.
  - **Nothing of a conversation is kept.** These are declaration reads, not conversation data.
  - Tests:
    - a second turn on the same page, reaching the same capabilities, asks no circuit read;
    - a turn that executed a scenario not kept reads only that scenario;
    - a changed graph digest asks again;
    - a kept read older than its bounded age is read again;
    - a keep at its bound drops the least recently drawn read;
    - sign-in and sign-out empty the keep.
- **1d. The hand-over at the turn's answer.** Today's page draws a run whose stream sent its exit from its kept
  events (`whole`). Run `1ff23d6a`'s answer still read the run whole, and its events read waited about 30 s behind
  circuit reads. That matches the page's code before `ea82f84`. Test that it stays fixed: a run whose stream sent
  `run.exited` is drawn after its answer from its kept events, with no run or events read.
- **1e. The web gateway and the shared adapter.**
  - In the gateway, compress JSON and event-stream answers by the browser's `Accept-Encoding`.
  - In the shared adapter (`clients/api/workspace.mjs` `scene`, used by the gateway and the desktop app), stop adding
    image links. Update `desktop/test/auth.mjs`, which asserts them.
  - In the gateway, answer static modules so a browser can keep them for a release: immutable addresses with the
    release in them, or `ETag` and revalidation.

  Tests sit beside the gateway's and the adapter's existing ones.
- **1f. Redraw only what changed.** A clock tick mostly changes the turn's clock, yet each tick parses every open
  circuit's drawing again (56 to 310 ms with one to three open). Keep an unchanged circuit out of the tick's redraw,
  and redraw a circuit only when its drawing changed.
  - Tests:
    - a clock tick with circuits open does not parse their drawings again;
    - a circuit whose drawing changed is drawn again.
- **1g. The session check interval** is the owner's decision (opportunity 12). Until it is decided, nothing changes.

Verify Phase 1 in both apps with a live run of the reference objective ("What's MSFT market price today?") on
sidefx-web-staging and in the desktop app. Record what the person waited for, from the balancer's log and the replay,
in a dated verification beside this record.

### Phase 2: reads shaped for the drawing (estate database)

- **Count the fields the drawing reads.** First, take a census of the scenario fields the drawing reads, like
  [details-sets.txt](evidence-2026-12-09/details-sets.txt) for the details.
- **Declare one read per capability.** It answers what the drawing uses:
  - the entry and executed scenarios, without slide images;
  - the eight details sets, in the columns the drawing reads.

  The estate database holds the capability that produces it. Its route is declared in the API catalogue page and
  published from the app (New command, Publish, Activate).
- **Publication is no longer blocked.** Catalogue generation 28 was published and activated from the desktop app on
  2026-12-09 (publish run `b4226c53`, [record](../request-coding-agent-backends-2026-12-08.md)). The earlier hang was
  not a size limit. C# kernels hung on lines in a band of about 4 KB every 64 KiB, and revision 13's kernels read
  each line to its end.
- **Keep the response small.** In one pass, alone, the host's time grew with the answer: details reads of 181, 185 and
  241 KB took 5.4, 6.1 and 6.5 s, and the 715 KB one took 10.6 s. So a read for one capability is better than one
  read for a whole run. sfx-api's `features/host-facade.feature` (not built) records the cost of a large request
  body: on revision 13, 9.8 MB sent without a session was refused after 188.7 s. It records no response size.
- **Then switch the page.** It asks the new read, and keeps today's reads for any capability whose read is not
  published yet.

### Phase 3: the API host (sfx-api)

Asked in [the request](../request-run-circuit-reads-2026-12-09.md), each with its evidence:

- **3a.** Serve the read cache by request, keeping the identities each answer names. It never answers in place of the
  session's authorization. Drop a scenario answer on a drawing change; keep details by a freshness rule the host
  states. First, a test shows which fields change between two answers under the same identity.
- **3b.** Trace where details reads are answered one at a time: in the host, or behind it.
- **3c.** Explain and lower the floor of about 1.1 s per declared-API request. The measurement of
  `frontdoor-tail-explained` is not built, and `dispatched-request-latency` has no target yet.
- **3d.** Compress JSON answers.
- **3e.** Split the time between a run's exit and its end reaching its streams into its three steps: settling its
  events, storing its trace and storing its completion. Then remove the largest part, for instance by appending the trace while the run
  works.
- **3f.** Explain the steady inbound traffic.

### Phase 4: GCP infrastructure (API host), when Phase 3's evidence calls for it

- **Memorystore**, when the API host runs more than one Pod. It comes with vertical 4's five tests and a bounded
  fallback, so an unavailable cache never sends every read to the databases at once.

Neither Pub/Sub nor Cloud Storage is in this plan.
[What pub/sub covers](#what-pubsub-covers-and-what-it-does-not) and [Where, in order of value](#where-in-order-of-value)
say why.

## Targets (proposed)

These are proposed targets for the reference objective on staging, in both apps. They govern nothing until adopted
into `docs/sla/`.

| Target | Today, run `1ff23d6a` | Proposed |
| --- | --- | --- |
| A chip's layout after its capability is reached | 55 to 112 s (filled) | ≤ 10 s, p95, after Phases 1 and 3 (Phase 1 alone: 13 to 39 s in the simulation) |
| Every chip's layout before the turn is answered | 3 of 8 filled at the answer | 8 of 8 |
| A capability already drawn on the page, drawn again | Not measured: both measured turns were the first on a page just opened. Run `a11ed877` made 18 reads; its last filled 40.5 s after its answer | No read; under 0.5 s |
| A chip's words after its capability is reached | 55 to 112 s | ≤ 30 s, p95, after Phase 3 |
| The turn answered after its run exits | 33.6 s: 28.9 s for the end to reach the page, then 4.6 s to read the output | ≤ 5 s, after Phases 3c and 3e |

## Risks and invariants

- **Authorization.** The page's keep belongs to the signed-in page and is emptied at sign-in and sign-out. The API
  host's cache answers only after the session is checked. If a read's answer depends on who asks, who asks is part of
  its key.
- **Freshness.**
  - Each kept read holds the identities it answered.
  - A different graph digest, a drawing change or the read's own freshness rule reads it again.
  - A kept read is an API projection the person was answered. The page never makes one up.
- **Bounded memory** in the page and in the API host.
- **Both apps.** The changes are in shared modules. Each phase is verified in the web app and the desktop app,
  deployed.
- **Wording.** A chip whose words are still being read says so in the person's terms, as an absence, never as a
  failure.

## Evidence

[evidence-2026-12-09/](evidence-2026-12-09/), made on 2026-12-09:

- **The live reads** were made on staging between 17:35 and 17:48 UTC.
- **The balancer's log and the Pod and Cloud NAT series** were read from staging's logs and metrics.
- **On a workstation**, from the repository at `a4c58f8` and from retained runs `321bffd5` and `ebf2933f`:
  - layout and render times, payload and module sizes, and the gateway's own cost;
  - the graph digests, the drawing with and without details, and the details sets the drawing reads.
- **The order simulation** was computed offline from run `1ff23d6a`'s logged read times.

| File | What it holds |
| --- | --- |
| [replay-run-circuits.mjs](evidence-2026-12-09/replay-run-circuits.mjs) | The method: run `1ff23d6a`'s circuit reads through the page's own modules, direct or through the web gateway |
| [replay-cold.json](evidence-2026-12-09/replay-cold.json), [replay-warm.json](evidence-2026-12-09/replay-warm.json), [replay-gateway.json](evidence-2026-12-09/replay-gateway.json) | Its three passes: each read's ask, start, end, bytes and headers |
| [order-simulation.mjs](evidence-2026-12-09/order-simulation.mjs), [order-simulation.txt](evidence-2026-12-09/order-simulation.txt) | Run `1ff23d6a`'s 18 circuit reads, each taking its logged time, through two lanes, as asked and with scenarios first. It leaves out the run's two whole-run reads. The as-asked order reproduces the logged fills within 3.4 s |
| [repeat-scenario.json](evidence-2026-12-09/repeat-scenario.json), [repeat-details.json](evidence-2026-12-09/repeat-details.json) | One read repeated within seconds |
| [concurrency-details.json](evidence-2026-12-09/concurrency-details.json) | Four details reads at one, two and four in flight |
| [floor.json](evidence-2026-12-09/floor.json), [connection-timing.json](evidence-2026-12-09/connection-timing.json) | Undeclared-route and session reads; DNS, connect, TLS and server time |
| [host-cpu-samples.txt](evidence-2026-12-09/host-cpu-samples.txt) | The API container's CPU and memory during the passes (`kubectl top`) |
| [balancer-run-window.tsv](evidence-2026-12-09/balancer-run-window.tsv), [balancer-run-window-summary.txt](evidence-2026-12-09/balancer-run-window-summary.txt) | The load balancer's log of the agent page's requests for runs `1ff23d6a` and `a11ed877`, 13:28 to 13:40 UTC (conversation ids removed), and a summary of every request from 13:25 to 13:45 UTC |
| [balancer-repeats-since-2026-12-04.txt](evidence-2026-12-09/balancer-repeats-since-2026-12-04.txt) | Circuit reads repeated within 30 s since 2026-12-04, none answered fast |
| [run-1ff23d6a-events.json](evidence-2026-12-09/run-1ff23d6a-events.json) | The run's events, analyzed: when each capability was reached, the exit, the largest events |
| [drawing-with-and-without-details.txt](evidence-2026-12-09/drawing-with-and-without-details.txt), [details-sets.txt](evidence-2026-12-09/details-sets.txt) | What details change in the drawing, and which of their sets it reads |
| [graph-digests.txt](evidence-2026-12-09/graph-digests.txt) | Each capability's graph digest across runs `321bffd5` and `ebf2933f` |
| [client-drawing-cost.json](evidence-2026-12-09/client-drawing-cost.json) | Layout and Chromium render times for runs `321bffd5` and `ebf2933f`: the first render, a clock tick's redraw and a redraw after a circuit changed |
| [payload-321bffd5.json](evidence-2026-12-09/payload-321bffd5.json), [gateway-transport.json](evidence-2026-12-09/gateway-transport.json), [module-graph.json](evidence-2026-12-09/module-graph.json) | What the web gateway sends and adds; the page's modules |
| [pod-network-hourly.txt](evidence-2026-12-09/pod-network-hourly.txt), [nat-hourly.txt](evidence-2026-12-09/nat-hourly.txt) | The API host's Pod traffic by hour from 2026-12-05 19:00 UTC, and Cloud NAT by hour from 2026-12-08 07:00 UTC, both to 2026-12-09 17:00 UTC |
