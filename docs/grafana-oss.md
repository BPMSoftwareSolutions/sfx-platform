# Grafana OSS for Azure staging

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

The dashboard includes reader completions, failures, latency, releases, recent
failures with trace/run identifiers, trace inspection, HTTP logs, CPU and memory.
Use `*` for all releases/readers or enter an exact value. Copy a failure's TraceId
to the Trace ID filter to inspect its reader spans. Counts and percentiles use
received completed spans; they are not inferred from periodic metric exports.
The collector metric-age panel shows ingestion freshness, not API availability.
This remains platform reader instrumentation, not full SDA/provider tracing.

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
node infra/grafana/verify.mjs
```

Use a new immutable build tag for changes. The provisioner resolves the image to
its registry digest, refuses independently owned resources and a multi-worker
plan, and verifies all Key Vault references before enabling Grafana. It does not
create or scale an App Service plan or modify the API app. It is separate from
the API release workflow. Stop this Grafana app to release its compute resources;
staging API telemetry ingestion remains independent.

`verify.mjs` checks database/version health, anonymous refusal, Microsoft login
redirect, the provisioned dashboard and managed-identity data source, and every
panel through Grafana's query API. Positive evidence is required for reader
telemetry and Azure infrastructure metrics. Receipts in `artifacts/grafana/`
contain panel row counts and URLs, never credentials.

References: [Grafana OSS Docker image](https://grafana.com/docs/grafana/latest/setup-grafana/installation/docker/),
[Microsoft sign-in](https://grafana.com/docs/grafana/latest/setup-grafana/configure-access/configure-authentication/entraid/),
[Azure Monitor data source](https://grafana.com/docs/grafana/latest/datasources/azure-monitor/configure/).
