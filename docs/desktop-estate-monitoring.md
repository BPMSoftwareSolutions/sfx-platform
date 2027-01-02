# Estate live monitoring

> **Historical — Estate workspace retired (2026-12-03).** The separate Estate workspace at
> `/circuit/estate` and its flight screens were removed. Explorer's [capability console](implementation-skills/capability-maintenance/README.md),
> whose estate look draws a run and every nested execution, is the only estate observability
> surface ([product contract](sla/product-contract.md#invariants-enforcement-and-evidence)).
> Retained as a design record, not current behavior.

Live Estate in web and desktop consumes the selected remote workspace's authenticated `GET /events` stream. Execution happens in the remote API. No workstation kernel, local observation service, SQL connection, database activity read, or ingestion acknowledgement participates in live delivery.

## Delivery

Remote execution publisher → remote SDA API bridge → remote observer → workspace HTTPS `/events` → Estate projection.

The API bridge preserves the producer event ID, occurrence/recording times, run ID, root execution ID and parent/call-site identity. Root capability identity comes from the admitted request; nested capability identity comes from its admission. The observer supplies the configured namespace when the admitted request uses the default. No capability identity is guessed from a graph name.

Both clients subscribe to the same feed. The desktop's private UI listener only proxies the selected HTTPS workspace; it is not an execution endpoint. For staging, when this was written, the feed was the declared API's authenticated
`https://sfx-api-test.azurewebsites.net/events`.

## Screen behavior

- Opening Live establishes the event subscription. Its connection state, last receipt and cursor are visible.
- Running shows invocations observed on this subscription and their call trees. A capability return closes that invocation. A run-end removes the entire run from Running, including children whose return was missed. Invoked keeps those children inspectable with their outcome unconfirmed within the selected window.
- Returned short runs remain visible in Recently completed with their run IDs. Invoked displays completed invocation trees.
- All capabilities explicitly reads the catalog through the platform API. It does not drive live activity.
- Retained is an explicit historical inspection mode through the declared reader API. Live never falls back to it. The browser has no direct database access.
- Refresh verifies the session and estate scope. The same authorized workspace keeps its feed and cursor through refresh, filter and window changes, navigation within Live, and objective submission.

Opening Live subscribes at the current position with no replay selector. After an interruption the client resumes from its last observed cursor and waits for catch-up before showing Running again. A publisher restart starts a fresh subscription. If the connection dropped before its first cursor, the API provides no position to resume and the view reports the gap. After a sequence gap, earlier open executions need new activity before they can seed the Running view.

The feed sends a keep-alive every 15 seconds while idle. A minute without transport bytes triggers reconnection. Capability inactivity alone never triggers a disconnect. Trace testimony has a separate memory bound from lifecycle evidence.

## Live chips and canvas

Each chip starts with Input, Event and Outcome. The selected execution's own
admission highlights Input; its cell or edge testimony highlights Event; its
explicit return highlights Outcome. A failure receipt highlights Outcome in red.
Late activity cannot reverse a terminal outcome. These are the latest observed
phases, not a timer-based claim that a disconnected execution is still running.
Child receipts never become a parent's own activity. When a capability has
multiple instances, its selector identifies the exact run and root; by default
the most recently admitted open instance is shown.

Click the chip (or focus its toggle and press Enter/Space) to switch that chip
between the phase view and its execution trace. The trace uses the canonical
circuit renderer, the current declaration and that root's captured graph and
testimony. Other chips keep their views. Inspect opens the existing interactive
execution/evidence navigation. Completed trees still follow the Running filter's
membership rules; Invoked keeps their Outcome highlights available.

Scroll over the session canvas or use +/− to zoom around the pointer or canvas
center. Drag the background (or middle-drag anywhere) to pan. Fit shows the full
canvas; 100% resets its scale. A focused canvas accepts arrow keys to pan, +/− to
zoom and 0 to fit. Zoom, pan and chip choices survive incoming receipts.

The inline trace uses the same `/events` subscription as the compact chips.
Opening a trace reads its declaration once; toggling it again reuses that read.
No run-event polling, database reads, invocation or secondary subscription is
added. Graph/cell/edge receipts are held in a separate bounded cache (64 MiB of
serialized UTF-16 data, at most 200 runs). Eviction, oversized records, sequence
gaps or missing run starts withhold an incomplete overlay explicitly; they do
not remove lifecycle membership. Session changes and feed restarts clear private
trace data. Retained inspection continues to use its existing evidence API.

## Acceptance for this defect

1. Open Estate in Live on one client (`sfx start` → Estate, or the staging web `/circuit/estate`).
2. Independently open staging Explorer with `read-law-registry` and click Observe, or submit OV3 through staging `sfx-api` with `What's MSFT price today?` from another machine.
3. Correlate the admitted run ID with the remote stream and Estate. Admission must appear without a refresh or a database reader request. For OV3, the `resolve-equity-market-price-evidence-v2` admission must appear under its actual parent, and its return must update that same execution.
4. The parent's return closes its execution. Short executions remain inspectable after completion.

On 2026-10-18, the original staging implementation reproduced the failure: the browser run completed while desktop Estate remained empty. The independent remote listener then received OV3 parent admission, nested equity admission, child return and parent return from another machine. That proves the publisher path; it does not by itself prove this UI fix has deployed.

Regression scripts qualify projection, bridge custody and UI behavior, including the absence of live database-reader requests. Their synthetic runs are not remote acceptance evidence. The deployed acceptance result must be reported separately.

## Implementation

- `live-circuit/circuit/estate-live.mjs`: lifecycle/phase projection, bounded trace and resumable subscription.
- `live-circuit/circuit/estate-canvas.js`: persistent per-chip views, execution selection and canvas camera.
- `live-circuit/circuit/estate.js`: shared web/desktop screen; no live snapshot-polling timer.
- `live-circuit/circuit/observer-record.mjs`: producer identity beside unchanged testimony.
- `deploy/sda-kernel/api.mjs`: remote publication adapter.
- `live-circuit/dispatch-pair/observe-server.mjs`: authenticated workspace stream.
- `desktop/src/server.mjs`: native proxy preserves stream instance identity.

The former five-reader live polling path is removed. Persistence remains separately documented in [hosted capture](estate-live-capture.md); explicit history reads are described in [retained inspection](desktop-estate-execution.md).

`verify-estate-live.mjs` checks phase identity, terminal precedence and independent
trace bounds. `tools/live-circuit/verify-estate-stream-browser.mjs` (also with
`--desktop`) checks actual SSE-to-DOM phases, inline rendering, keyboard toggling,
zoom/pan persistence, a single declaration read and absence of run/database
polling. Its screenshots are explicitly synthetic regression evidence.

## Session view and captured playback

Web and desktop ship the same Estate modules. A fresh login starts in Live,
Running, Linear/Combined with a fitted canvas. Within that login and client tab,
The canvas toolbar has a **Default view** switch beside zoom: **Input / Event / Outcome**
or **Execution trace**. Selecting it immediately sets existing and future chips;
clicking an individual chip then overrides only that chip. The selection lasts
for this login. Estate also remembers activity/search filters, link toggles, interval window, chip
expansion/selected execution and zoom/pan in sessionStorage. Explicit URL view
options win. Preferences are keyed to the verified principal and login session;
a different login starts fresh. No captured receipts or credentials are saved.
This presentation scope does not limit the remote feed to executions submitted
by that login: activity from another machine still appears.

Opening a completed execution exposes Replay run, pause/resume, Step, speed and
a seek bar. Playback uses Explorer's captured scenario clock and canonical nested
renderer. Seeking backwards removes future testimony and child invocations.
Return to latest receipts leaves replay; it never submits a new execution.
The shared live trace supplies already-observed runs; otherwise the existing
run evidence API supplies capture. A partial or missing capture cannot replay.
Current declaration scenes and historical execution authority remain separate.

The web Estate browser check and native Estate check exercise those controls.
The shared SSE browser/native check reopens Estate and verifies restoration of
the filter, expanded chip and camera. These are fixture qualifications, not a
claim of deployed remote acceptance.

Recently completed runs, execution instance lists and execution details show
Started, Finished and Duration. Timestamps are explicitly UTC and retain
millisecond precision. Duration uses the owning execution admission and outcome
occurrence times, excluding transport delay; missing or contradictory timestamps
remain unavailable rather than using the current clock or another circuit.
