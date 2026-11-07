# Local desktop Estate

> **Historical record.** This describes the composite staging host, which retired on 2026-11-01
> with its `deploy/staging` release. The platform no longer hosts a kernel, an identity host or
> an API. The [product contract](sla/product-contract.md) and [platform SLA](sla/product-sla.md) govern current behavior.
> Its launcher has been removed from this repository.

This runbook starts a local hosted execution stack. It does not provide automatic
estate-wide discovery of direct CLI/MCP executions. See [the monitoring path and
gaps](desktop-estate-monitoring.md) before treating it as a global live receiver.

This starts the platform observer directly, a local installed SDA API/kernel, and
the source desktop. The Estate-only launcher does not qualify Explorer UI providers.
Identity still comes from the configured identity origin; each local endpoint has
its own protected user-session profile.

From the platform checkout, in PowerShell with Node 22.12 or newer:

```powershell
$env:SFX_ESTATE_CAPTURE_DIR = "$PWD/artifacts/local-estate/capture"
$env:SFX_LOCAL_RUN_LOG_DIR = "$PWD/artifacts/local-estate/runs"
node tools/live-circuit/start-local.mjs `
  C:/lab/repos/scenario-driven-architecture/services/sda-api/dist/src `
  C:/lab/repos/sfx-embody `
  https://sidefx-staging-fyfhb9gubneqbpaz.eastus2-01.azurewebsites.net `
  8792 8799 --estate
```

The source API must be built, and the estate's `database-memory` delivery must
point to an installed kernel. The launcher generates a private machine credential,
checks readiness, and stops its owned children on Ctrl+C. It prints no credentials.
`--estate` requires `SFX_ESTATE_CAPTURE_DIR` and enables native identity forwarding
only on the loopback host. Normal host startup does not expose these native routes.

In another PowerShell window:

```powershell
$env:SFX_SESSION_HOME = "$PWD/artifacts/local-estate/sessions"
.\sfx start --source --endpoint=http://127.0.0.1:8792
```

Sign in in SideFX, open Estate, and enter `What's MSFT price today?`. The explicit
endpoint permits HTTP only for localhost or 127.0.0.1. Normal remote sessions
still require HTTPS. The desktop uses a separate local application profile so
the usual remote window can stay open. Tokens remain in the native protected
store; the renderer does not receive them.

The actual message path is:

| Boundary | Endpoint | Purpose |
| --- | --- | --- |
| Installed SDA kernel → SDA API | Local process observation channel | Parent and nested execution facts/testimony |
| SDA API | `http://127.0.0.1:8799/v1/runs/<runId>/events` | Cursor-addressed authoritative run event pages |
| API bridge → platform | `POST http://127.0.0.1:8792/events` | Observer frames; consumed over authenticated SSE |
| Estate capture worker → installed ingestion capability | Local SDA API on 8799 | Stores declared admission/return facts and parent/call-site identity |
| Desktop renderer → native desktop host | Ephemeral loopback port, `/api/circuit/v1/estate-execution/*` | Native Estate adapter builds authorized snapshots |
| Native desktop adapter → platform | `http://127.0.0.1:8792/api/circuit/v1/runs` and run read routes | Invokes only the five fixed declared Estate readers under the verified user session |

Estate membership currently refreshes through those readers. It is not a direct
subscription to the observer SSE stream. Opening an execution circuit reads that
run's retained graphs and events. This distinction matters when diagnosing a run
whose raw messages exist but whose Estate membership is absent.

With `SFX_LOCAL_RUN_LOG_DIR`, the API host saves each exact captured message to
`<runId>.ndjson` and each captured graph to `<runId>-graph-<cursor>.json`. These are
local diagnostic evidence, not replay input injected into the application. Match
the run ID shown by the Estate form; collection-reader runs have different IDs.
The separate capture directory is a delivery journal, not the full message log.

After signing in, run the real native acceptance (one fresh objective):

```powershell
$env:SFX_SESSION_HOME = "$PWD/artifacts/local-estate/sessions"
$env:SFX_ESTATE_EVIDENCE_DIR = "$PWD/artifacts/local-estate/acceptance"
node desktop/test/estate-objective-live.mjs --live --endpoint=http://127.0.0.1:8792
```

It uses the real local session, submits the exact objective from Estate, requires
the exact `resolve-equity-market-price-evidence-v2` nested admission and captured
NodePlatform invoking mechanic, and saves screenshots and identity-based assertions.
No routes, IPC handlers or replies are replaced with fixtures.

To enable Explorer alongside Estate, configure the selected UI providers before
starting the stack and omit `--estate`. Use a checkout of the commit named in
`deploy/staging/ui-provider-selection.json`, rather than an arbitrary provider
checkout. For example, if that checkout is at `C:/lab/providers-pinned`:

```powershell
$env:SFX_UI_PROVIDER_SELECTION = "$PWD/deploy/staging/ui-provider-selection.json"
$env:SFX_UI_PROVIDER_DIR = 'C:/lab/providers-pinned/providers'
$env:SFX_LOCAL_DESKTOP_AUTH = '1'
# Keep SFX_ESTATE_CAPTURE_DIR and SFX_LOCAL_RUN_LOG_DIR from above.
node tools/live-circuit/start-local.mjs `
  C:/lab/repos/scenario-driven-architecture/services/sda-api/dist/src `
  C:/lab/repos/sfx-embody `
  https://sidefx-staging-fyfhb9gubneqbpaz.eastus2-01.azurewebsites.net `
  8792 8799
```

This validates all five Explorer regions before starting either service. Open
`http://localhost:8792/circuit/explorer` in a browser, or use Explorer in the
desktop connected to `http://127.0.0.1:8792`. `--estate` skips this provider
preflight; it does not supply Explorer's missing provider configuration. A local
stack restart resets its in-memory Run API history; saved diagnostic files and
ingested Estate facts remain available.

`objective-input.json` records the actual click/submit events, request-key digests
and admitted run IDs. `native-transport.json` records admission forwarding and
native transport error codes/timing, without credentials, request bodies or
upstream error text. A second objective request fails acceptance. Do not infer a
timeout or an automatic retry from the generic `HOSTED_SERVICE_UNAVAILABLE` banner.

The native session is decrypted when it is verified and retained only in native
memory. Every request checks its public session profile and expiry; logout,
replacement, workspace change and remote rejection invalidate it. Reopening the
Windows DPAPI helper on every reader poll previously blocked Electron's event
loop and reproduced an Estate connection reset even without ingestion writes.
