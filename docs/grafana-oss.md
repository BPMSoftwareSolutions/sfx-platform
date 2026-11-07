# Grafana OSS for Azure staging

> **Historical record.** This describes the composite staging host, which retired on 2026-11-01
> with its `deploy/staging` release. The platform no longer hosts a kernel, an identity host or
> an API. The [product contract](sla/product-contract.md) and [platform SLA](sla/product-sla.md) govern current behavior.
> This telemetry is not an SLI source for the current frontend image.

[Open the staging dashboard](https://sidefx-grafana-878efc24.azurewebsites.net/d/sidefx-staging)
and choose **Sign in with Microsoft**. The Entra application **SideFX Grafana OSS**
requires assignment; the provisioning operator is assigned its Grafana Admin role.
Additional users must be assigned Viewer, Editor or Admin on that enterprise app.
Anonymous access and public signup are disabled.

Grafana OSS 13.2.4 runs in the separate Linux App Service
`sidefx-grafana-878efc24`, on the existing `ASP-sidefxgroup-ad2e` plan. No Azure
Managed Grafana resource, license or per-user charge is involved. The plan was
not resized. The app shares its CPU and memory; hosting, registry and existing
Azure Monitor usage remain ordinary Azure infrastructure costs. Review capacity
before increasing users, adding alerts or increasing refresh frequency.

The built-in Azure Monitor data source uses system-assigned managed identity.
Monitoring Reader is scoped individually to the staging Log Analytics workspace,
Application Insights component and App Service slot. Grafana has no API machine
token and cannot admit SDA executions. Its separate permissions are AcrPull and
access to its three Key Vault secrets. Microsoft login is single-tenant, with
strict application-role mapping. The OAuth client secret expires after one year;
rotate it in Entra and update `sidefx-grafana-oauth` in the existing Key Vault.
The local administrative password and database encryption key also stay in Key
Vault; the normal sign-in uses Microsoft, and the local login form is hidden.

The main dashboard subscribes to **Grafana Live** over a persistent WebSocket;
scheduled refresh is disabled. Completed platform reader spans are exported at
the end of the current event-loop turn, then the collector fans them into a
separate unbatched OTLP pipeline. A loopback-only adapter projects the same fixed
reader fields into Grafana Live. No data queries run on a refresh timer. The
dashboard shows arriving reader durations, outcomes, trace/run IDs and counters
since the stream process started. Delivery is soft real-time and best effort;
bounded queues and two-second network timeouts keep monitoring off the read path.
The drop counter reports adapter queue/transport losses when delivery resumes.
The browser buffer is bounded to 2,000 events over fifteen minutes; reconnects
do not replay all missed events. These are platform reader completions, not full
SDA/provider execution tracing.

**History and Azure infrastructure** opens the retained Azure Monitor dashboard.
It queries on opening or manual refresh, including reader totals, percentiles,
failures, traces, HTTP logs, CPU and memory. Azure's collection/ingestion latency
still applies to those measurements. Use `*` for all releases/readers or enter an
exact value, and use Trace ID to inspect retained reader spans. The collector
metric-age panel measures ingestion freshness, not API availability.

The separate **SideFX OpenTelemetry Live** service account has the Editor role,
the least built-in OSS role allowed to publish Live streams. Its one-year token
is in Key Vault (`sidefx-grafana-live-token`). Only the staging gateway receives
it; the gateway removes it from the environment before launching the observer,
SDA, identity or provider processes. Rotate it through Grafana and Key Vault.
The collector sends to the adapter on loopback and receives no Grafana credential.

The dashboard and data source are provisioned from `infra/grafana/dashboard.mjs`.
The image pins the upstream OSS digest. Grafana stores its SQLite database under
persistent App Service `/home/grafana`, with WAL disabled and one plan worker.
Keep one worker; migrate to a supported external Grafana database before scaling
out. App Service storage is persistent but is not a backup policy. Dashboard
definitions remain reproducible from this repository; UI changes can be replaced
when a newer source-defined dashboard is deployed.

To build and deploy from an authenticated Azure administrator session:

```powershell
node infra/grafana/dashboard.mjs
az acr build --registry bpmaiengineacr --image sidefx/grafana:13.2.4-staging-1 --file infra/grafana/Dockerfile infra/grafana
node infra/grafana/provision.mjs sidefx/grafana:13.2.4-staging-1
node infra/grafana/provision-live.mjs
pnpm install --dir infra/grafana --frozen-lockfile
node infra/grafana/verify.mjs
node infra/grafana/verify-live.mjs
```

Use a new immutable build tag for changes. The provisioner resolves the image to
its registry digest, refuses independently owned resources and a multi-worker
plan, and verifies all Key Vault references before enabling Grafana. It does not
create or scale an App Service plan or modify the API app. It is separate from
the API release workflow. `provision-live.mjs` prepares the publishing token and
slot identity permission; the normal API release transaction installs its Key
Vault reference and the collector adapter. Stop this Grafana app to release its compute resources;
staging API telemetry ingestion remains independent.

`verify.mjs` checks database/version health, anonymous refusal, Microsoft login
redirect, the provisioned dashboard and managed-identity data source, and every
panel through Grafana's query API. Positive evidence is required for reader
telemetry and Azure infrastructure metrics. Receipts in `artifacts/grafana/`
contain panel row counts and URLs, never credentials.
`verify-live.mjs` subscribes first, performs a bounded authenticated read and an
unknown-capability refusal in staging, and requires fresh events from the exact
deployed release over the WebSocket. It records observed delivery delay and trace
identities, without exporting credentials. An isolated protocol qualification
channel, when used during development, never supplies the staging dashboard.

References: [Grafana OSS Docker image](https://grafana.com/docs/grafana/latest/setup-grafana/installation/docker/),
[Microsoft sign-in](https://grafana.com/docs/grafana/latest/setup-grafana/configure-access/configure-authentication/entraid/),
[Azure Monitor data source](https://grafana.com/docs/grafana/latest/datasources/azure-monitor/configure/).
