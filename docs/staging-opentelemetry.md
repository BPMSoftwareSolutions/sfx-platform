# Azure staging OpenTelemetry

> **Historical record.** This describes the composite staging host, which retired on 2026-11-01
> with its `deploy/staging` release. The platform no longer hosts a kernel, an identity host or
> an API. The [product contract](sla/product-contract.md) and [platform SLA](sla/product-sla.md) govern current behavior.
> This telemetry is not an SLI source for the current frontend image.

The deployed API sends reader telemetry to OpenTelemetry Collector **0.163.2**
inside the Azure App Service container. Its OTLP HTTP receiver listens only on
`127.0.0.1:4318`. The collector exports to Application Insights **sidefx-staging**
and Log Analytics workspace **sidefx-staging-monitor** in `sidefx_group`, East US 2.
No workstation service or public OTLP port participates in this deployment.

The [SideFX staging dashboard](https://sidefx-grafana-878efc24.azurewebsites.net/d/sidefx-staging)
runs on Grafana OSS in the existing Azure App Service plan. Select **Sign in with
Microsoft** using the assigned organization account. The main view subscribes to
Grafana Live over WebSocket, with no scheduled data queries. The collector sends
reader spans through an unbatched loopback adapter to that stream. The History
view uses the Grafana app's managed identity to query Azure Monitor. Deployment,
access and verification are documented in [Grafana OSS](grafana-oss.md).

## Signals and scope

`reader-telemetry.mjs` emits OTLP/HTTP JSON with no added circuit-host dependencies.
The collector binary and configuration are verified in CI and in the image build;
the binary archive is pinned by SHA-256. The collector's Azure Monitor exporter is
a community component with beta stability for traces and metrics.

- Traces cover the circuit catalog, scenario, capability details, page, crosswalk
  and provider-inspection routes, plus hosted Estate scopes/snapshot and each of
  its five declared readers. Estate child spans share their request's trace.
- Spans carry reader name, outcome, the last admission/poll/output phase, a named
  error code, and the actual admitted SDA run ID when the reader has one.
- `sfx.reader.duration` is a cumulative histogram in seconds, partitioned only by
  the fixed reader name and success/error/timeout/cancelled outcome. Its count
  supplies operation and failure counts. Run IDs are trace attributes, not metric labels.
  The collector converts cumulative histograms to interval values before Azure
  export so repeated exports do not count earlier reads again. A collector restart
  establishes a new baseline for an existing process, which can lose counts during
  that interruption but does not recount the process's earlier work.
- Resource attributes name `sidefx-staging`, the exact release ID, staging, and
  a fresh process instance ID. No input/output bodies, session/principal IDs,
  arbitrary exception text or credentials are exported.
- Azure diagnostic settings collect App Service console, HTTP and platform logs
  where those categories are supported. Existing SDA evidence/capture is unchanged.

This is reader instrumentation, not full kernel/provider distributed tracing.
The delegated `SFX_ESTATE_PROJECTION_ENDPOINT` path and direct desktop reads are
outside the current instrumentation scope. In-flight reads interrupted by process
termination may have no completed span; absence of a span is not proof of success.

## Operation and configuration

`node deploy/staging/provision-observability.mjs` provisions only staging resources,
secret-scoped managed-identity access, the workflow's workspace query role, and
diagnostic settings. Existing resources owned by another configuration are refused.
It stores the Application Insights connection in Key Vault and marks its setting
sticky. The release transaction applies `APPLICATIONINSIGHTS_CONNECTION_STRING`
as a Key Vault reference and restores the prior reference on rollback.

The gateway passes this connection only to the collector. It supplies the observer
with the in-container OTLP endpoint, `http/json` protocol, service name and release
identity. The API/identity/kernel children never receive the backend connection.
Collector failure cannot stop the API; the supervisor retries startup with bounded
backoff. Its sanitized warnings appear in App Service console logs.

The host exports completed spans at the end of the current event-loop turn and
exports cumulative metrics every five seconds, with a two-second export timeout
and a 512-span queue. It drops overflow/failed trace batches with a rate-limited warning;
cumulative metric counts survive a failed export during that process's lifetime.
No execution waits for telemetry delivery. The Azure Monitor pipeline uses
batching and a bounded queue; a separate unbatched live pipeline delivers the
same spans through the credential-isolated Grafana adapter. Its publishing token
is a slot-sticky Key Vault reference restored on rollback. Telemetry is best-effort operational data;
it does not provide the durability guarantees of SDA evidence.

Initial retention is 30 days, with a 1 GB/day workspace ingestion cap. Hitting the
cap suspends workspace ingestion until reset; review it as staging traffic grows.
Resource selections are in `deploy/staging/observability.json`.

## Acceptance and investigation

After smoke's small-fixture success and unknown-capability refusal,
`node deploy/staging/verify-observability.mjs` queries Azure Monitor for both
outcomes and metrics **from the candidate release**. It polls observed ingestion
for at most ten minutes and records `observability.json` plus the gate ledger.
A missing signal fails acceptance and invokes the existing rollback path.
No estate-wide snapshot is required by this check.

In the workspace Logs view, investigate reader failures with:

```kusto
AppDependencies
| where TimeGenerated > ago(1h) and AppRoleName == "sidefx-staging"
| where Success == false
| project TimeGenerated, AppVersion, Name, DurationMs, OperationId,
          ReaderRunId=tostring(Properties["sfx.run.id"]),
          Phase=tostring(Properties["sfx.reader.phase"]),
          Error=tostring(Properties["error.type"])
| order by TimeGenerated desc
```

Filter `OperationId` to join request and reader spans, and use `sfx.run.id` to
inspect the authoritative run evidence through the existing owner-scoped API.
Grafana can use the same KQL through its Azure Monitor data source.

References: [OTLP JSON encoding](https://opentelemetry.io/docs/specs/otlp/),
[collector Azure Monitor exporter](https://github.com/open-telemetry/opentelemetry-collector-contrib/tree/main/exporter/azuremonitorexporter),
[Grafana Azure Monitor configuration](https://grafana.com/docs/grafana/latest/datasources/azure-monitor/configure/).
