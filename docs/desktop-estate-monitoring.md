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

There are two separate paths. The Estate screen uses the second one.

```mermaid
flowchart LR
  K[Kernel observations] --> B[Launcher or SDA API bridge]
  B --> O[Observer POST /events]
  O --> S[Authenticated GET /events SSE]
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
| Local estate launcher → local observer | `observability.url` in the estate's `sfx.config.json`; audited value `http://localhost:8787/events` | Sends kernel observations and run boundaries |
| Desktop renderer → native host | `http://127.0.0.1:<ephemeral port>` | Private authenticated UI/proxy; not the configured local observation sink |
| Native host → selected workspace | Endpoint shown in Workspace; staging uses HTTPS port 443 | User-authenticated API requests |
| Staging API bridge → staging observer | Container loopback `127.0.0.1:8787/events` | Publishes API run observations |
| Staging SDA Run API | Container loopback `127.0.0.1:8799/v1/runs/<id>/events` | Per-run retained event pages and streaming route |
| Hosted capture worker → SDA API | Port 8799, declared `execution-fact-ingestion` change | Persists selected lifecycle facts |
| Desktop Estate adapter → hosted Run API | `POST /api/circuit/v1/runs`, then run status/output reads | Executes the five fixed Estate readers |

The workstation's localhost and the staging container's localhost are different
receivers. `sfx start` starts the desktop UI host, not a listener on port 8787.
The desktop proxy permits `GET /events`; it is not a producer `POST /events` sink.
The optional local-stack runbook uses observer port 8792 and API port 8799; those
ports do not replace an estate's separately configured publisher destination.

## Why active work can be absent

1. **A missing local receiver loses the live delivery path.** The installed
   launcher sends to the estate's configured observability URL. Its bounded
   asynchronous queue reports `SFX_OBSERVATION_DELIVERY_INCOMPLETE` on incomplete
   delivery; the desktop does not surface that publisher receipt.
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
That is not deterministic live event delivery. Faster polling cannot connect a
missing receiver or provide missing source coverage.

The source badges also need care: the reader projection currently labels sources
`not-captured` because historical source-status timestamps are absent, retaining
the reader's current state in the detail text. That badge is not a socket-health
check. Neither an empty Running view nor a connected Explorer stream proves
estate-wide completeness.

## Verified workstation findings

On 2026-10-18, the source desktop was opened and its existing session verified
against staging. Its UI listener was `127.0.0.1:58611` (a launch-specific port).
The desktop reported release `composite-f1c9c917b83b-38996086165-1`, loaded 469
capabilities, and showed zero Running executions at the sampled cutoff.

The local `sfx-embody/sfx.config.json` enabled observation to
`http://localhost:8787/events`. The installed CLI delegation chain resolves to a
launcher implementing that configuration. Listener inspection found no listener
on 8787, 8792 or 8799. An IPv4 health probe to `127.0.0.1:8787` was refused; a
three-second `localhost:8787` probe timed out. Opening desktop did not create
that receiver. This establishes the current disconnected local path, not the
delivery outcome of every earlier execution. No fresh objective was submitted
in this audit.

## Repair boundary and acceptance

Connect all supported execution publishers to an explicit, authorized estate
feed, and have Estate consume that feed. Startup must establish the receiver
and subscription or display a concrete disconnected state. Display the selected
feed, connection state, last received event/cursor and any delivery gap. Database
ingestion remains useful for history but must not delay the live circuit.

Preserve producer execution and parent/call-site identities, deduplicate event
IDs, and make replay/reconnect boundaries explicit. Do not invent outcomes from
process exit or a quiet connection. Existing scope and resource authorization
must remain in force; exposing the private producer endpoint publicly is not a fix.

Acceptance must prove independent desktop, web, local CLI and MCP executions;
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
