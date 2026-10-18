# Estate live monitoring

Live Estate in web and desktop consumes the selected remote workspace's authenticated `GET /events` stream. Execution happens in the remote API. No workstation kernel, local observation service, SQL connection, database activity read, or ingestion acknowledgement participates in live delivery.

## Delivery

Remote execution publisher → remote SDA API bridge → remote observer → workspace HTTPS `/events` → Estate projection.

The API bridge preserves the producer event ID, occurrence/recording times, run ID, root execution ID and parent/call-site identity. Root capability identity comes from the admitted request; nested capability identity comes from its admission. The observer supplies the configured namespace when the admitted request uses the default. No capability identity is guessed from a graph name.

Both clients subscribe to the same feed. The desktop's private UI listener only proxies the selected HTTPS workspace; it is not an execution endpoint. For staging, the public feed is:

`https://sidefx-staging-fyfhb9gubneqbpaz.eastus2-01.azurewebsites.net/events` (HTTPS port 443).

## Screen behavior

- Opening Live establishes the event subscription. Its connection state, last receipt and cursor are visible.
- Running shows admitted executions without a terminal receipt, plus their actual invocation trees. Nested calls use producer parent and call-site IDs.
- Returned short runs remain visible in Recently completed with their run IDs. Invoked displays completed invocation trees.
- All capabilities explicitly reads the catalog through the platform API. It does not drive live activity.
- Retained is an explicit historical inspection mode through the declared reader API. Live never falls back to it. The browser has no direct database access.
- Refresh reconnects to the feed. It does not invoke Estate reader capabilities or resubmit objectives.

The subscription starts with bounded recent replay, then follows new events. Reconnect resumes its cursor; sequence gaps, publisher restarts and missing execution identity are visible. Duplicates do not create another execution. A run-end or quiet connection cannot manufacture a capability return. Cell/model testimony remains in the individual circuit stream and cannot exhaust Estate's lifecycle buffer.

## Acceptance for this defect

1. Open Estate in Live on one client (`sfx start` → Estate, or the staging web `/circuit/estate`).
2. Independently open staging Explorer with `read-law-registry` and click Observe, or submit OV3 through staging `sfx-api` with `What's MSFT price today?` from another machine.
3. Correlate the admitted run ID with the remote stream and Estate. Admission must appear without a refresh or a database reader request. For OV3, the `resolve-equity-market-price-evidence-v2` admission must appear under its actual parent, and its return must update that same execution.
4. The parent's return closes its execution. Short executions remain inspectable after completion.

On 2026-10-18, the original staging implementation reproduced the failure: the browser run completed while desktop Estate remained empty. The independent remote listener then received OV3 parent admission, nested equity admission, child return and parent return from another machine. That proves the publisher path; it does not by itself prove this UI fix has deployed.

Regression scripts qualify projection, bridge custody and UI behavior, including the absence of live database-reader requests. Their synthetic runs are not remote acceptance evidence. The deployed acceptance result must be reported separately.

## Implementation

- `live-circuit/circuit/estate-live.mjs`: lifecycle projection and resumable subscription.
- `live-circuit/circuit/estate.js`: shared web/desktop screen; no live snapshot-polling timer.
- `live-circuit/circuit/observer-record.mjs`: producer identity beside unchanged testimony.
- `deploy/sda-kernel/api.mjs`: remote publication adapter.
- `live-circuit/dispatch-pair/observe-server.mjs`: authenticated workspace stream.
- `desktop/src/server.mjs`: native proxy preserves stream instance identity.

The former five-reader live polling path is removed. Persistence remains separately documented in [hosted capture](estate-live-capture.md); explicit history reads are described in [retained inspection](desktop-estate-execution.md).
