# Request: circuit reads fast enough for the run's circuit

Dated record, 2026-12-09. Addressed to sfx-api, which owns the API host. The research and the whole strategy are in
[run-circuit performance](run-circuit-performance/README.md), with its evidence. The platform's own changes do not
wait on any of this: nothing here is a prerequisite.

The coding agent's "The run's circuit" reads each capability a run reaches:

- `GET /sfx/v1/circuits/{capabilityId}/scenario`, once for each scenario the run executed;
- `GET /sfx/v1/circuits/{capabilityId}/details`, once.

In run `1ff23d6a` on staging, the run exited at 64.1 s and its turn was answered at 93.1 s. Its eight circuits filled
between 62.5 s and 145.7 s. During the run, scenario reads took p50 8.2 s and details reads p50 20.2 s.

## 1. Serve the read cache by content identity

The operations `read-circuit-scenario` and `read-circuit-details` declare `cache {ttlMilliseconds: 30000, refresh:
$query.refresh}`. `sej/serve-api-request.sej.json` declares a read cache of 24 entries and 32 MiB. The README
(Performance, item 5) says "the declared read cache is not served", and the measurements agree:

- the same scenario read, five times in a row, took 1.6 to 3.6 s each;
- the same details read, three times in 31 s, took 16.5, 14.1 and 8.8 s.

What we ask:

- Answer a repeated read from memory, keyed by what the answer names:
  - for a scenario, `snapshotDigest` and `presentationDigest`;
  - for details, `capabilityVersionPk`, `estateModelPk` and `readingDefinitionSha256`;
  - not by a 30 s timer.
- Drop an entry when the drawing changes. The host already reads drawing changes (`[sfx-api drawings]`).
- Check the session before every answer from the cache.
- Answer `ETag` with `304` on `If-None-Match`.

We will verify:

- a second read of the same circuit answers in under 0.3 s;
- an ended session is still refused;
- a published change to the drawing is read fresh.

## 2. Find what answers details reads one at a time

Four details reads finished in 28.7 s one at a time, in 27.9 s two at a time and in 30.1 s four at a time. Each read
took longer by as much as more were in flight. GKE runs four request kernels, and the API container used 0.4 to 1.5 of
its 4 requested cores.

What we ask:

- Trace each stage of a details read at one, two and four in flight.
- Name what serializes the reads, and record it under the host SLA's `frontdoor-tail-explained`.

We will verify: four reads in flight finish in about the time of one.

## 3. Explain and lower the floor

A `GET` of an undeclared route answered 404 in p50 1.11 s, and the session read in p50 1.66 s, against
`frontdoor-warm-latency` p50 ≤ 0.88 s. Every circuit read and every session check pays this.

What we ask:

- Say where the 1.1 s goes.
- Set `dispatched-request-latency` from its first baseline.

## 4. Compress JSON answers

Circuit reads answer with no `Content-Encoding`: 4.4 MB for run `1ff23d6a`'s 18 reads.

What we ask: answer gzip when the client accepts it.

## 5. Store a run's trace while it works

`finish` in `host/serve.py` writes a run's end to its streams only after two steps:

1. every chunk of its trace is stored;
2. its completion is stored.

Run `1ff23d6a` exited at 64.1 s. Its end reached the page at 93.1 s, after 1,316 events (2.78 MB) were stored.

What we ask:

- Append the trace chunks while the run works, so that only the last chunk and the completion remain at its exit.
- Keep the rule that a run's end reaches its streams only once its completion is stored.

We will verify: a turn is answered within 5 s of its run's exit.

## 6. Explain the steady inbound traffic

Since 2026-12-06 at 03:00 UTC, the API host's Pod has received about 2 GB an hour through Cloud NAT, at about 0.1
core, even when nothing is asked of it. Before that it was 0.01 GB an hour.

What we ask: say what it reads, and whether it shares the database connections or request kernels with circuit reads.

## For information: the cost of a large body

`features/host-facade.feature` already records, as not built, that a 9.8 MB request took 188.7 s and 5.3 GB on
revision 13. The platform will ask for one smaller read per capability, shaped for the drawing ([Phase 2 of the
strategy](run-circuit-performance/README.md#phase-2-reads-shaped-for-the-drawing-api-catalogue-and-estate)), not one
large read per run. That read is declared in the API catalogue and needs no release of the host.
