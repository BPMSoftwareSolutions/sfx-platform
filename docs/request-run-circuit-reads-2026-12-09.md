# Request: circuit reads fast enough for the run's circuit

Dated record, 2026-12-09. Addressed to the API host (sfx-api). The research and the whole strategy are in
[run-circuit performance](run-circuit-performance/README.md), with its evidence. The platform's own changes do not
wait on any of this: nothing here is a prerequisite.

The coding agent's "The run's circuit" reads each capability a run reaches:

- `GET /sfx/v1/circuits/{capabilityId}/scenario`, once for each scenario the run executed;
- `GET /sfx/v1/circuits/{capabilityId}/details`, once.

In run `1ff23d6a` on staging, the run exited at 64.1 s and its end reached the page at 93.1 s. The page answered the
turn at 97.7 s, after reading the run's output. Its eight circuits filled between 62.5 s and 145.7 s:

- Its scenario reads took p50 6.7 s (10 reads) and its details reads p50 20.3 s (8 reads).
- 11 of its 18 reads answered after the run exited.
- Over that turn and the next (runs `1ff23d6a` and `a11ed877`), scenario reads took p50 8.2 s (20 reads) and details
  reads p50 20.2 s (16 reads).

## 1. Serve the read cache, with the identity each answer names

The operations `read-circuit-scenario` and `read-circuit-details` declare `cache {ttlMilliseconds: 30000, refresh:
$query.refresh}`. `sej/serve-api-request.sej.json` declares a read cache of 24 entries and 32 MiB. The README
(Performance, item 5) says "the declared read cache is not served", and the measurements agree. No repeat answered at
cache speed:

- the same scenario read, five times in a row, took 1.6 to 3.6 s each;
- the same details read, three times in 31 s, took 16.5, 14.1 and 8.8 s.

What we ask:

- Keep each answer by its request (capability, namespace, scenario), with the identity it names:
  - for a scenario, `snapshotDigest` and `presentationDigest`;
  - for details, `capabilityVersionPk`, `estateModelPk` and `readingDefinitionSha256`.
- Answer a repeat from memory until what it was read under changes, not by a 30 s timer:
  - a scenario until a drawing change for it, which the host already reads (`[sfx-api drawings]`);
  - details until the estate's `declaration_generation` moves past the one they were read at, or by another freshness
    rule the host states. Drawing changes do not cover details.
- First show, by a test, which fields change between two answers read under the same identity. `readAt` does.
- Check the session before every answer from the cache.

We will verify:

- a second read of the same circuit answers without the read's own work, within the floor of item 3;
- an ended session is still refused;
- a published change to the drawing is read fresh.

## 2. Find what answers details reads one at a time

Four details reads finished in 28.7 s one at a time, in 27.9 s two at a time and in 30.1 s four at a time. Each read
took longer by as much as more were in flight. GKE runs four request kernels. While these reads ran, the API container
used 0.2 to 0.4 of its 4 requested cores, and 0.2 to 1.5 across all the measurements.

What we ask:

- Trace each stage of a details read at one, two and four in flight, including the estate database's reads behind it.
- Name what serializes the reads, and record it under the host SLA's `frontdoor-tail-explained`.

We will verify: four reads in flight finish in about the time of one.

## 3. Explain and lower the floor

A `GET` of an undeclared route answered 404 in p50 1.11 s, and a signed-in session read in p50 1.66 s. Each is five
samples, timed at the client on GKE staging. Neither is a sample of `frontdoor-warm-latency`, which sets p50 ≤ 0.88 s
of server time for requests without a credential on its governed origin, but both sit above it. The session read is a
dispatched request: `dispatched-request-latency` would cover it once its target is set. Every circuit read and every
session check pays this floor.

What we ask:

- Say where the 1.1 s goes.
- Set `dispatched-request-latency` from its first baseline.

## 4. Compress JSON answers

Circuit reads answer with no `Content-Encoding`: 4.4 MB for run `1ff23d6a`'s 18 reads.

What we ask: answer gzip when the client accepts it.

## 5. Split and shorten the time between a run's exit and its end

`finish` in `host/serve.py` writes a run's end to its streams only after three steps:

1. `run.events` projects every observation of the run (`settle`);
2. every chunk of its trace is stored;
3. its completion is stored.

Each goes through the bookkeeping kernels, which also recheck open streams' sessions. Run `1ff23d6a` exited at 64.1 s.
Its end reached the page at 93.1 s, after its 1,316 events (2.78 MB) were stored. The page then read the run's
output, for 4.6 s (6.8 s for run `a11ed877`), before it answered the turn. That read pays the floor of item 3.

What we ask:

- Measure how the 28.9 s divides among the three steps, before choosing the change.
- Remove the largest part. If it is the trace, append its chunks while the run works, so that only the last chunk and
  the completion remain at its exit.
- Keep the rule that a run's end reaches its streams only once its completion is stored.

We will verify: a run's end reaches its streams within 5 s of its exit.

## 6. Explain the steady inbound traffic

Since 2026-12-06 at 03:00 UTC, the API host's Pod has received about 2 GB an hour, at 0.05 to 0.1 core. Before that it
was 0.01 GB an hour. Cloud NAT carries about the same from 2026-12-08, when its series starts. The requests in those
hours were not counted.

What we ask: say what it reads, and whether it shares the database connections or request kernels with circuit reads.

## For information: the size of a read

`features/host-facade.feature` already records, as not built, the cost of a large request body on revision 13. A
9.8 MB request sent without a session was answered 401 after 188.7 s. Its kernel peaked at 5.3 GB resident, about
0.5 GB of it work.

Nothing measured here relates a response's size to the host's time beyond one pass. Alone, details answers of 181, 185
and 241 KB took 5.4, 6.1 and 6.5 s, and the 715 KB one took 10.6 s.

The platform will ask for one smaller read per capability, shaped for the drawing
([Phase 2 of the strategy](run-circuit-performance/README.md#phase-2-reads-shaped-for-the-drawing-estate-database)),
not one large read per run. Its capability belongs to the estate database. Its route is declared in the API
catalogue page and published from the app, so it needs no release of the host.
