# Local Live Circuit development stack

The Estate Execution Topology workspace is `/circuit/estate`. For a labelled,
synthetic local review of all seven screen areas, run:

```text
node tools/live-circuit/preview-estate.mjs --fixtures --port=8792
```

Open `http://localhost:8792/`. This uses isolated fixture identity and captured
example testimony; it never calls the installed runtime. The entry opens its
retained fixture interval so old sample admissions do not age out of the view.
Some fixture instances deliberately have unavailable detailed captures.
The existing nested renderer is exercised through the Objective participant.

For actual data, use the hosted launcher below, then open `/circuit/estate`.
Without `SFX_ESTATE_PROJECTION_ENDPOINT`, the configured Run API invokes the
five declared Estate readers under the signed-in user's session. An explicit
projection endpoint remains supported. See [local desktop Estate](../../docs/local-desktop-estate.md)
for the local API/capture setup and enabling Explorer alongside Estate.
See [the owner/PM handoff](../../docs/estate-execution-topology-handoff/frontend-requirements.md)
for the proposed contract, source-declared bindings and remaining live acceptance.

Verification: `node live-circuit/circuit/verify-estate.mjs` and, with the same
browser environment as the existing candidate gates,
`node tools/live-circuit/verify-estate-browser.mjs`. Both are registered in the
release checks. Neither substitutes for a fresh user-observed live flow.

For the checked-out Explorer with a hosted runtime, use:

```text
node tools/live-circuit/start-explorer.mjs <hosted-HTTPS-origin> [local-port=8788]
```

Open the printed loopback URL. This is the normal Explorer: Run submits a fresh
objective to the hosted runtime and streams its parent and nested execution
back to the local UI. Replay remains available afterward. The installed
`sfx-api login` user session is used only by the local server; the browser does
not receive its token. There are no fixtures or cached event responses. This
starts only the frontend host; use the stack below for local kernel execution.

From this repository, run:

```text
node tools/live-circuit/start-local.mjs <built-SDA-API-dist/src-directory> <estate-directory> <identity-origin> [observer-port=8788] [api-port=8799]
```

Supply a previously built API (its `config.js`, `server.js`, `supervisor.js` and
associated authority files must be present), and an estate whose `sfx.config.json`
selects an admitted installed kernel. This tool does not build SDA or change its
source, the estate configuration, the database, or Azure. It has no embedded
checkout paths and is not part of the staging image.

The current region loader also requires these explicit environment settings:

- `SFX_UI_PROVIDER_SELECTION`: the path to a `ui-provider-selection.v1` JSON document.
- `SFX_UI_PROVIDER_DIR`: the directory containing the selected provider packages.

The launcher does not read `.env.local`. Keep these settings with the identity
origin and API/estate arguments in the local launch profile. Startup verifies
every selected region returns `AUTHORED` with a conforming shape before starting
the observer or Run API. `/health` and a successful capability-details read alone
do not establish that the region providers can load.

Use the staging HTTPS origin to sign in through staging's real identity API, or
an explicitly configured local identity host. View the circuit on **localhost**;
the browser session uses a Secure cookie. The port defaults avoid the established
8787 observer. Occupied or equal ports are refused without stopping their owners.

The launcher creates a random machine token for these two child processes only,
keeps it out of logs and kernel children, and waits for observer/API readiness.
Ctrl+C or either child exiting stops this stack's owned processes. Windows uses
the owned process trees so an executing kernel cannot be left behind. No existing
CLI profile or machine credential is changed.

`PROCEDURE_EXTRACT_ENDPOINT`, if set by the operator, is inherited by the observer.
A remote authenticated retrieval endpoint needs its own credential configuration;
this stack's ephemeral machine token is valid only for its local Run API. Use a
local retrieval service for full provider inspection, or the hosted circuit.

The sign-in gate remains enabled. Signing in is separate from accepting local
Observe: use a real contract payload, watch the run while live and retain its
actual graph, outcome, provider visits and timestamps. API readiness alone does
not prove a capability executes.

## Run the same acceptance locally and in CI

After preparing the real stack, use `node tools/live-circuit/verify-live.mjs --help`.
The [shared verification guide](../../docs/live-circuit-verification.md) gives the
private-stdin command, pinned dependencies, evidence ordering and limits. The
Azure adapter invokes the same smoke, browser and fresh-capture verifier.
