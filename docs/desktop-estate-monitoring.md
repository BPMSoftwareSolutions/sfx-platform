# Desktop Estate monitoring: intent, actual wiring and gaps

Audited 2026-10-18 against platform `f1c9c917b83b15afdf39b0174179e8972ce0f13f`.
This describes the current implementation, not a claim of completed monitoring.

## Intended behavior

Estate observes executions across the authorized estate, regardless of whether
they originate in desktop, web, CLI, or MCP. It displays each invoked capability
and its actual nested calls as execution facts arrive. The user should not have
to choose a particular invocation surface to make monitoring work.

The live path should be execution publisher → estate event feed → desktop
subscription → circuit state. Retention and database readers support history,
recovery and inspection; they should not gate delivery of a live admission.

## What is implemented

The estate is hosted in the remote API. The desktop connects to the selected
HTTPS workspace; it does not require a workstation observation server. There
are two separate paths inside that deployment. The Estate screen uses the
second one.

```mermaid
flowchart LR
  K[Remote kernel observations] --> B[Remote SDA API bridge]
  B --> O[Remote observer]
  O --> S[Workspace HTTPS GET /events SSE]
  S --> X[Explorer live circuit]
  H[Hosted Run API admission] --> C[Per-run capture worker]
  C --> I[Declared fact ingestion]
  I --> D[Estate database]
  D --> R[Five declared reader capabilities]
  R --> P[Desktop replacement snapshot]
  P --> E[Estate Running filter]
```

There is **no subscription from Estate to the observer SSE feed**. Loading the
capability catalog or showing a verified session does not establish live capture.

| Boundary | Address / route | Role |
| --- | --- | --- |
| Desktop → selected remote workspace | Endpoint shown in Workspace; HTTPS port 443 | User-authenticated remote API requests |
| Remote live feed → desktop proxy | `GET /events` on that same HTTPS workspace | SSE route supported by the proxy, but not subscribed to by Estate |
| Remote SDA API bridge → remote observer | Private container port 8787, `POST /events` | Publishes API run observations inside the remote deployment |
| Remote capture worker → remote SDA API | Private container port 8799, `/v1/runs/<id>/events` | Reads retained event pages for enrolled runs |
| Remote capture worker → estate writer | Declared `execution-fact-ingestion` change | Persists selected lifecycle facts |
| Desktop Estate adapter → hosted Run API | `POST /api/circuit/v1/runs`, then run status/output reads | Executes the five fixed Estate readers |

The private ports above are inside the remote deployment, not on the user's
computer. The desktop's embedded UI host is an implementation detail; it proxies
the selected remote workspace. The optional [local-stack runbook](local-desktop-estate.md)
describes a different development setup and is not a prerequisite for remote
estate monitoring. A local checkout's `observability.url` does not establish
the remote deployment's publisher configuration or health.

## Why active work can be absent

1. **Estate does not subscribe to the remote live feed.** `estate.js` requests
   replacement database snapshots. Its native adapter intercepts those requests
   and executes readers through the selected remote workspace. The proxy's
   support for `GET /events` does not connect Estate to that feed.
2. **Hosted capture is partial by construction.** `captureEstateRun` is called
   after an authenticated platform Run API admission. It enrolls that run, reads
   its event pages, and waits for committed ingestion receipts. It does not
   enumerate or enroll arbitrary direct kernel, MCP or direct SDA API runs.
   Merely receiving a frame at the observer does not enroll it in this writer.
3. **Live Estate is snapshot polling.** The native adapter reads topology
   (cached for up to 30 seconds), then activity, coverage, provenance and revision.
   Those four independent reads must all succeed before a snapshot is returned.
   Each reader is a separate admitted run polled every 250 ms. The adapter's
   request deadline is 60 seconds; the UI refreshes five seconds after completion.
4. **Running filters the returned snapshot.** A completed independent invocation
   is absent from Running. If an invocation starts and returns between available
   snapshots, it can be missed by Running entirely even when eventually retained
   under Invoked. An active invocation admitted before the selected interval is
   also excluded by the current admission-window query.

The reducer is deterministic for a given snapshot. Whether a snapshot ever
contains an in-flight invocation depends on capture, ingestion and read timing.
That is not deterministic live event delivery. Faster polling does not remove
the database dependency or provide missing source coverage.

The source badges also need care: the reader projection currently labels sources
`not-captured` because historical source-status timestamps are absent, retaining
the reader's current state in the detail text. That badge is not a socket-health
check. Neither an empty Running view nor a connected Explorer stream proves
estate-wide completeness.

## Verified desktop and remote-feed findings

On 2026-10-18, the source desktop was opened and its existing session verified
against staging. Its UI listener was `127.0.0.1:58611` (a launch-specific port).
The desktop reported release `composite-f1c9c917b83b-38996086165-1`, loaded 469
capabilities, and showed zero Running executions at the sampled cutoff.

The selected remote endpoint was
`https://sidefx-staging-fyfhb9gubneqbpaz.eastus2-01.azurewebsites.net`.
At 17:12:28–17:12:53 UTC, a read-only probe using the existing user session
received HTTP 200 and `text/event-stream` from that endpoint's `/events?since=0`:

- 2,000 replayed records, followed by the explicit `replay-complete` boundary.
- 171 new records after that boundary, including nine admissions and nine returns.
- Observer sequences 651146–653316 with no discontinuity in the collected sample.
- The live admissions were Estate reader executions; this probe submitted no
  executions. The detailed event metadata is retained locally, outside this
  document and pull request.

This proves the remote observer was publishing and delivering live events to an
authenticated subscriber. It does not yet prove the requested MSFT parent/child
journey. No fresh objective was submitted in this audit. The missing Estate
subscription is established by the source trace above; local port probes are
not evidence about this remote path.

## Repair boundary and acceptance

Connect all supported execution publishers to an explicit, authorized estate
feed at the selected remote workspace, and have Estate consume that feed. Opening
Estate must establish its subscription or display a concrete disconnected state.
Display the selected feed, connection state, last received event/cursor and any
delivery gap. Database
ingestion remains useful for history but must not delay the live circuit.

Preserve producer execution and parent/call-site identities, deduplicate event
IDs, and make replay/reconnect boundaries explicit. Do not invent outcomes from
process exit or a quiet connection. Existing scope and resource authorization
must remain in force; exposing the private producer endpoint publicly is not a fix.

Acceptance must prove remote estate executions initiated independently through
desktop, web, CLI and MCP;
concurrent roots; nested calls; short executions; duplicate delivery; and
disconnect/reconnect without missing or mixing identities. A hosted objective
test alone proves only its own path. The same ordered facts must produce the
same circuit state, regardless of reader speed or invocation surface.

## Implementation map

- [Desktop startup](../desktop/src/main.mjs) and [native transport](../desktop/src/server.mjs): ephemeral listener, selected endpoint, route allowlist.
- [Estate reader adapter](../live-circuit/circuit/estate-reader-service.mjs): five readers, caching, deadlines and snapshot assembly.
- [Estate screen](../live-circuit/circuit/estate.js) and [activity filter](../live-circuit/circuit/estate-model.mjs): refresh cycle and Running membership.
- [Reader projection](../live-circuit/circuit/estate-readers-model.mjs): aggregate state and source-status limits.
- [Hosted admission](../live-circuit/circuit/run-api.mjs) and [capture worker](../live-circuit/circuit/estate-fact-capture.mjs): enrollment, durable pending batches and ingestion.
- [Observer](../live-circuit/dispatch-pair/observe-server.mjs), [API bridge](../deploy/sda-kernel/api.mjs), [gateway](../deploy/sda-kernel/gateway.mjs): producer ingress, SSE and deployed ports.
- [Explorer runtime](../live-circuit/circuit/circuit-runtime.js): the existing EventSource subscriber, distinct from Estate.
- [Local-stack setup](local-desktop-estate.md) and [hosted capture scope](estate-live-capture.md): current operational paths, not complete estate-wide coverage.
