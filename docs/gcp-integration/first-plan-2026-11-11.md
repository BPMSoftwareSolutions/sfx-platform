# GCP integration: the first plan, organized by infrastructure phase

> **Superseded on 2026-11-11** by the [implementation plan](implementation-plan.md), which the owner
> reorganized around use cases ([the shift](gcp-integration-shift.md)). Nothing here was declared,
> provisioned or qualified. It is kept because the current plan defers, and does not discard, several
> of its designs: the estate-run OpenTofu and Helm route, the Google identity for exchanges, the
> Kubernetes-level readiness assessment, and the credential and disclosure rules that go with them.
> Its phase numbers and its ordering no longer apply. Nor does its step to sign in to the CLI with
> `--endpoint`: calling a capability from the CLI [needs no endpoint](../sla/product-contract.md#calling-a-capability-needs-no-endpoint).

**Status when written:** proposal, 2026-11-11. Nothing in it is declared, provisioned or qualified yet.
[`docs/sla/`](../sla/README.md) governs; where this document disagrees, correct this document.

**Kind of work:** estate database work, carried out by OV3 under the
[authoring SLA](../sla/authoring-sla.md), plus Google Cloud configuration that the estate declares and
the runtime kernel applies. Phases 0 to 5, 7 and 8 are designed to need no SFX platform, API host or
runtime kernel implementation change. Phase 6 is the API host's to take.

**Basis:**

- The [design discussion](../gcp-integration-discussion.md) and its three source documents, indexed in
  this folder's [README](README.md).
- The live capability catalogue on 2026-11-11, read through published reads that admit no run. The
  [catalogue baseline](catalogue-baseline-2026-11-11.json) keeps the identity of each declaration this
  plan reuses or copies.
- Google's documentation, listed under [Sources](#sources) with what was checked.

## Outcome

> Given a provider release and an environment, SideFX can establish whether that provider fulfilled
> its declared operation, show the supporting evidence, and use the same contract to verify a
> subsequent deployment or recovery.

The first milestone is one declared readiness assessment of one provider workload on GKE, over one
bounded operation, with one inspectable receipt. The second changes that provider's release and uses
the same assessment to establish what changed. Everything else in this plan either makes those two
possible or follows from them.

## Status

| Phase | Adds | Google Cloud skills it exercises | State |
| --- | --- | --- | --- |
| 0. Foundation | A development environment on Google Cloud, realized through the estate's own infrastructure route | Terraform-compatible infrastructure as code, GKE, IAM, Cloud Storage for state | Not started |
| 1. Assess | `assess-provider-workload-readiness` over Kubernetes observations and one bounded probe | GKE workloads, the Kubernetes API and its access control | Not started |
| 2. Google identity | A short-lived Google identity for exchanges; the Kubernetes token retired | IAM and service accounts | Not started |
| 3. Release | `realize-provider-release` through Helm, and recovery | Helm | Not started |
| 4. Telemetry | An instrumented provider and telemetry evidence in the assessment | OpenTelemetry, Cloud Trace, Cloud Logging, Cloud Monitoring, Artifact Registry, Cloud Build | Not started |
| 5. Infrastructure dependency | One cloud dependency for the provider, admitted by exact plan | Workload Identity Federation for GKE, plan and apply discipline | Not started |
| 6. Managed API | The declared API published through Apigee | Apigee | Not started; the API host's decision |
| 7. Evidence retention | `retain-execution-evidence` in Cloud Storage | Cloud Storage | Not started; waits for its trigger |
| 8. Read experiments | A cache and a read model | Memorystore, Spanner | Not started; each waits for its trigger |

Capability identifiers in this plan are proposed names. None is installed.

## Where Google Cloud sits

The product has five architecture components and no others
([product contract](../sla/product-contract.md#architecture-components-and-vocabulary)). Each has one
part in this integration.

| Component | Its part |
| --- | --- |
| Estate database | Declares everything: the capabilities and their contracts, the provider profiles and ports that reach Google Cloud, the environment and release profiles, the readiness contracts and the assessments. |
| Identity database | Owns identity, the runs and the evidence. Evidence copied to Cloud Storage is still owned here and is named by reference. |
| Runtime kernel | Runs the declared provider profiles: the HTTP exchanges with Google Cloud and Kubernetes, and the declared OpenTofu and Helm programs. It gains no mechanic and no Google-specific code. |
| API host | Admits the requests and projects the runs, events and results. Publishing the declared API through Apigee is its decision. |
| SFX platform | Submits the requests and shows the published results with the primitives it has today. It holds no Google credential and no Google client library. |

Google Cloud is where declared providers are physically realized and observed: the project, the
cluster, the workloads, the telemetry and the buckets. It is not a sixth component, and it owns no
meaning. Kubernetes owns the physical state of a deployed workload. The estate owns what the workload
is for and whether it did it. The estate already treats Azure infrastructure and outside suppliers
this way.

### Terms this plan adds

These are proposed. Each becomes real only as an estate declaration.

| Term | Meaning |
| --- | --- |
| Provider workload | A container workload on GKE that performs a provider operation and is reached by a declared provider profile through a governed exchange. Google Cloud runs it. |
| Environment profile | The declared infrastructure of one environment: its OpenTofu configuration and inputs, identified by digest. |
| Release profile | One provider release for one environment: image digest, chart digest, values digest, readiness contract revision and recovery behavior. |
| Readiness contract | The operation, expected result, required observations, limits and freshness rule that define ready for one provider operation. Pinned by revision. |
| Observation set | The retained, content-addressed record of everything one assessment observed. |
| Assessment | The typed result of evaluating one observation set against one readiness contract revision. |

### Where the discussion and the product contract differ

The discussion was written without this repository's governing documents or the live catalogue. The
plan keeps its outcome, capabilities, invariants and experiments, and changes these points.

| The discussion says | In this product |
| --- | --- |
| "The current SideFX host can participate from its proven environment." | The runtime kernel runs declared provider profiles that reach Google Cloud. The API host admits and projects. Neither changes. |
| Terraform is added third, after the assessment and Helm. | The estate already declares an OpenTofu plan and apply pair for Azure. Copying it is the cheapest first step, so the environment is realized through the estate from Phase 0. The discussion's deeper Terraform work, admission bound to a release and partial failure, stays later, as Phase 5. |
| Terraform. | OpenTofu 1.13.2, the Terraform-compatible tool the estate declares as the dependency `opentofu-cli`. The configuration language, the providers and the plan and apply workflow are the same. |
| "The first useful combination is GKE + identity + observability." | The first receipt uses Kubernetes observations only, because they need nothing new. Cloud telemetry follows in Phase 4, once a Google identity can read it and the release route can deploy an instrumented provider. |
| Deployment tools run in "a bounded deployment provider or existing CI/CD worker". | They are declared dependencies that the runtime kernel runs, as `opentofu-cli` is today. Cloud Build is used only to build an image. |
| SideFX owns release assessment and evidence relationships. | The estate database declares the assessment and its rules. The identity database owns the runs and the evidence. |
| Cloud Storage retains execution evidence. | The identity database owns evidence. Cloud Storage holds a copy that the evidence record names by bucket, object, generation and digest. |
| Apigee publishes the SideFX invocation and inspection interfaces. | The API host owns the declared API, so publishing it through Apigee is the API host's decision. The consumer-side check needs no client change, because the installed CLI already accepts `--endpoint`. |
| "Hosting the kernel itself on GKE is a separate target-admission exercise." | Kernel delivery belongs to sfx-api. It is outside this plan. |
| A saved plan can hold sensitive values, so retain a digest and a protected reference. | The plan and apply outcomes return the plan and the state as JSON, where OpenTofu prints sensitive values in plain text. The configuration therefore declares nothing that bears a secret. |

## What the estate already declares

The live catalogue held 836 entries on 2026-11-11. None targets Google Cloud, Kubernetes or Helm.
These cover most of what the integration needs. A catalogue entry shows that a capability is declared
at a digest; it is not evidence that the capability passes today.

| Need | Declared today | What it gives |
| --- | --- | --- |
| Call a Google Cloud or Kubernetes REST endpoint with a stored credential | `http-exchange` | The credential is named by reference, opened from the vault inside the exchange and injected as a declared header with an optional prefix such as `Bearer`. The outcome `http-exchange-result.v1` is `EXCHANGED` or `HTTP_ERROR`, with the status, body, body hash and allowed response headers. A vault failure is the refusal `VAULT_CREDENTIAL_FAILED`. The value never enters the run input or result. `ask-system-one` calls an outside API this way. |
| Call a public endpoint | `http-exchange-public` | The same exchange without a credential. |
| Put a credential in the vault | `store-credential` | A receipt that names the reference and never returns the secret. |
| Prove that a credential was not disclosed | `read-credential-non-disclosure` | A sentinel sweep of the observed channels and the durable rows. |
| Plan infrastructure and identify the plan | `plan-infrastructure`, `plan-azure-infrastructure` | `opentofu-cli`, acquired at a declared release and SHA-256, writes the configuration to a workspace, runs init, plan to a saved plan and show as JSON, and digests the saved plan. The outcome `infrastructure-plan.v1` is `PLANNED` or `PLAN_FAILED`. The Azure capability reads a client secret from the vault into the tool's environment. |
| Apply only the plan that was reviewed | `apply-infrastructure-plan`, `apply-azure-infrastructure-plan` | The saved plan is applied only when its digest is the one requested. The outcome `infrastructure-apply.v1` is `APPLIED` or `APPLY_FAILED`, with the resulting state. |
| Evaluate declared conditions over a captured outcome | `verify-provider-scenario` | The pattern to copy: SQL plans the call, an exchange runs it, SQL evaluates each condition (`analysis.fv_json_condition`) and declares one verification with its verdict, checks and evidence digests. Each run is a new definition, so the definitions are its history. |
| Retain and read exact artifacts | `apply-declared-change` as a content artifact, `read-retained-artifact`, `write-binary-artifact` | Content-addressed retention and readback. |
| Present a result | `render-markdown-html-page`, `author-workspace-file` | A verified HTML page from retained Markdown, or a workspace file with a delivery receipt. |
| Attribute time inside a SideFX run | `assess-run-timing` | Where one stored run spent its time: model cells, HTTP exchanges, each provider profile and the unattributed spans. |
| Build and qualify a capability | `draft-capability-from-spec`, `plan-capability-flight`, `approve-flight-plan`, `fly-flight-plan`, `read-flight-closure`; `compile-capability-dsl` with `apply-declared-change` | The proven chain: a build flight, then a first-call flight. |
| Wire a new provider | `model-declare-semantic-object`, `model-declare-platform-capability`, `model-declare-provider-identity`, `model-declare-port-overlay-rule` | The five declarations recorded under [build flight mechanics](../python-source-capability-authoring.md#build-flight-mechanics). |

## What is missing

The route column follows the authoring SLA's order: reuse, promote, compose, then author only what is
missing.

| Proposed capability | Phase | Route | Outcome contract and variants |
| --- | --- | --- | --- |
| `plan-gcp-infrastructure` | 0 | Author by copying `plan-azure-infrastructure` | `infrastructure-plan.v1`, reused: `PLANNED`, `PLAN_FAILED`; refusal `VAULT_CREDENTIAL_NOT_READ` |
| `apply-gcp-infrastructure-plan` | 0 | Author by copying `apply-azure-infrastructure-plan` | `infrastructure-apply.v1`, reused: `APPLIED`, `APPLY_FAILED`; a plan digest mismatch is refused |
| `observe-provider-workload` | 1 | Compose: SQL plans the exchanges, `http-exchange` runs them, SQL composes the set | `provider-observation-set.v1`: `CAPTURED`, `NOT_CAPTURED` |
| `evaluate-provider-readiness` | 1 | Author one read-only procedure on the [invariant SQL scaffold](../../tools/capability-composition/README.md#invariants-the-procedures-enforce) | `provider-readiness-assessment.v1`: `READY`, `NOT_READY`, `INDETERMINATE`; `NOT_EVALUATED` |
| `assess-provider-workload-readiness` | 1 | Compose the two above and declare the assessment | `provider-readiness-assessment.v1`: `READY`, `NOT_READY`, `INDETERMINATE`; `NOT_ASSESSED` |
| `exchange-google-credential` | 2 | Author a provider operation with the five-declaration wiring | `google-access.v1`: `SEALED` with the reference name, expiry and scopes; `NOT_SEALED` |
| `plan-provider-release` | 3 | Author over a new dependency `helm-cli`, declared by the `opentofu-cli` pattern | `provider-release-plan.v1`: `PLANNED` with chart, values, image and rendered-manifest digests; `PLAN_FAILED` |
| `realize-provider-release` | 3 | Author over `helm-cli`; compose `assess-provider-workload-readiness` | `provider-release.v1`: `ACCEPTED`, `NOT_ACCEPTED`, `NOT_REALIZED`; a plan digest mismatch is refused |
| `recover-provider-release` | 3 | Author over `helm-cli`; compose the assessment | `provider-release-recovery.v1`: `RECOVERED`, `NOT_RECOVERED` |
| `build-provider-image` | 4 | Compose over `http-exchange` to Cloud Build | `provider-image-build.v1`: `BUILT` with the image digest, build identity and source digest; `BUILD_FAILED` |
| `retain-execution-evidence` | 7 | Compose `read-retained-artifact` and `http-exchange` to Cloud Storage | `evidence-retention.v1`: `RETAINED`, `ALREADY_RETAINED`, `NOT_RETAINED` |

Every outcome declares its variants and a required `status`, so the declaration alone decides success
or failure.

## Environments and identity

### Environments

- **One Google Cloud project per SideFX environment.** The first is a development project. A staging
  project follows when the first capability is promoted. Promotion is the same environment profile and
  the same declarations with a different project and different credential references.
- **Which estate drives it.** Staging is the only governed environment today, so the staging estate
  declares and runs these capabilities against the development project. When a SideFX development
  environment exists, it takes the development project and staging takes the staging project.
- **Region.** `us-east4`, Northern Virginia, close to `eastus2` where the platform's Azure resources are.
- **Cluster.** GKE Autopilot, with the DNS-based control plane endpoint enabled and the IP-based
  endpoints disabled. The DNS-based endpoint presents a certificate from a public Google authority and
  is reachable from another cloud with no bastion or network path, which is what an exchange from the
  runtime kernel needs. Kubernetes ServiceAccount tokens are enabled on that endpoint for Phase 1 and
  turned off in Phase 2.
- **No workload is exposed to the internet.** A probe reaches a pod through the Kubernetes API server's
  proxy path, so the plan needs no ingress and no load balancer.
- **Cost.** Each phase records current prices before it provisions anything. A budget alert is part of
  the first owner bootstrap step. An experiment's resources are removed through the same plan and apply
  route when it ends.

### Owner bootstrap

Two steps per environment cannot be declared, because each creates the credential that the declared
route then uses.

1. **Before the first plan.** The project, billing and a budget alert; the bucket that holds OpenTofu
   state; an infrastructure service account whose roles cover only what the environment profile
   manages; and that account's key, stored with `store-credential`.
2. **After the cluster exists.** The namespace, the assessor's ServiceAccount with a read role in that
   namespace, the first subject workload, and the assessor's token, stored with `store-credential`.

Each is a short owner runbook in the source package. Phase 2 replaces the assessor token, and Phase 3
moves the namespace and the workload under the release route. After that a new environment needs only
step 1.

### Identity paths

| Caller | Target | Credential | Where it is held | From | Retired when |
| --- | --- | --- | --- | --- | --- |
| Runtime kernel, declared OpenTofu provider | Google Cloud resource APIs | Infrastructure service-account key, in the tool's environment as `GOOGLE_CREDENTIALS` | Vault | Phase 0 | The kernel's Azure identity can be federated |
| Runtime kernel, `http-exchange` | Kubernetes API on the DNS-based endpoint | Assessor ServiceAccount token with a namespace read role | Vault | Phase 1 | Phase 2 |
| Runtime kernel, `http-exchange` | Kubernetes API; Cloud Build, Cloud Trace, Cloud Logging, Cloud Monitoring and Cloud Storage | Short-lived access token from `exchange-google-credential`, for one named Google identity, applied by reference | Vault, sealed | Phase 2 | Not retired |
| Runtime kernel, declared Helm provider | Kubernetes API | A releaser Google identity with a namespace write role, through the same sealed token. A namespace token serves if Phase 3 starts before Phase 2 closes | Vault | Phase 3 | Not retired |
| Provider workload on GKE | The Google Cloud resources it is granted | Workload Identity Federation for GKE; no key exists | Nowhere | Phase 5 | Not retired |
| SFX platform | The API host only | The `sfx login` session | The operating system's protected store | Today | Not retired |

### Credential and disclosure rules

1. **Secrets enter only through `store-credential`.** No exchange is planned whose response carries a
   secret, such as a Kubernetes token request or a service-account key creation, because
   `http-exchange-result.v1` returns the response body.
2. **OpenTofu configuration declares nothing that bears a secret:** no such resource, data source or
   output. `tofu show -json` returns sensitive values in plain text, and the plan and apply outcomes
   return that JSON.
3. **A short-lived token is sealed and travels only as a reference.** The provider that uses it opens
   it inside its own call, as `http-exchange` does with a stored credential. The key, the signed
   assertion and the access token never appear in a run input, result or trace.
4. **Each credential has the least access its unit needs.** The infrastructure identity manages only
   what the environment profile declares, the assessor reads one namespace, the releaser writes one
   namespace, and a workload reaches only the resource it is bound to. They are distinct identities.
5. **Non-disclosure is proven.** Each credential path is qualified by a sentinel sweep, following
   `read-credential-non-disclosure`.
6. **Each hardening step removes a standing secret.** Phase 2 moves Kubernetes access to a Google
   identity and turns off Kubernetes tokens on the DNS-based endpoint. Federation from the runtime
   kernel's Azure identity would remove the service-account key. Whether the kernel has such an identity
   is a kernel delivery fact that belongs to sfx-api. Ask sfx-api in Phase 2; the key in the vault is
   the path until then.

## Phases

Each phase lists its units in order and the evidence that closes it. Where a phase names first
evidence, that is a verification task to do before building, not a condition that holds the phase back.

### Phase 0: foundation

**Objective.** A development environment exists on Google Cloud, created only by a plan whose digest
the owner approved.

**Units.**

1. First evidence that needs no Google Cloud project: `read-iac-tool-version` returns `READ`, which
   shows the OpenTofu dependency acquires and runs today; and `http-exchange-public` reaches a public
   Google endpoint, which shows the runtime kernel can reach Google.
2. Read the Azure pair: its request contracts, the `opentofu-cli` dependency definition and its recent
   runs. Establish how the configuration is supplied, where the workspace and state live between plan
   and apply, how the credential is assigned to the tool's environment, and how long an apply may run.
3. Owner bootstrap step 1.
4. Declare `plan-gcp-infrastructure` and `apply-gcp-infrastructure-plan` by copying the Azure pair's
   declarations under the new identities, through the `capability-from-dsl` route. The request contract
   changes: project, region, configuration and credential reference. So does the environment variable
   that carries the credential: the google provider reads `GOOGLE_CREDENTIALS`. The nine and ten
   operations, the `opentofu-cli` ports and both outcome contracts stay as they are.
5. Environment profile, revision 1: the network, the Autopilot cluster with the endpoint settings
   above, and the project services they need. Nothing else.
6. Plan, read the plan document, approve the saved-plan digest, apply. Apply the network before the
   cluster, so the first apply is short and its duration is known.
7. Owner bootstrap step 2.

**Exit evidence.**

- `PLANNED` with a saved-plan digest, and `APPLIED` for exactly that digest.
- A request that names a different digest is refused before anything is applied.
- One `http-exchange` read of the cluster's `/version` returns `EXCHANGED` with the assessor credential.
- A sentinel sweep finds neither credential in a run input, result or trace, or in the plan document
  or state.

### Phase 1: assess

**Objective.** One assessment of one provider workload, with a receipt anyone authorized can inspect.
[The first capability](#the-first-capability) gives its contracts.

**Units.**

1. Subject workload, applied in owner bootstrap step 2: Google's published sample `hello-app`
   (`us-docker.pkg.dev/google-samples/containers/gke/hello-app`), pinned by digest. It listens on port
   8080 and answers every request with its version and its pod's hostname. No image is built in this
   phase. Version 2.0 of the same sample gives Phase 3 a release to change to.
2. Readiness contract, revision 1, declared as a semantic object.
3. `observe-provider-workload`.
4. `evaluate-provider-readiness`, with the fixture cases as its first-call proofs.
5. `assess-provider-workload-readiness`.

**Exit evidence.** The Phase 1 rows of the [qualification table](#qualification): one live assessment
for each of `READY` and `NOT_READY`, the fixture verdicts, and a replay that reproduces the assessment
digest.

### Phase 2: Google identity

**Objective.** Exchanges with Google Cloud and Kubernetes use a short-lived Google identity, and the
Kubernetes token is gone.

**Units.**

1. `exchange-google-credential`: turns a stored Google credential into a short-lived access token for
   one named Google identity, seals it in the vault and returns only its reference, expiry and scopes.
   Whether a narrower identity is reached by impersonation or by its own stored credential is decided
   in this unit.
2. Move the assessor to a Google identity that holds the IAM permission `container.clusters.connect`
   and a namespace read role.
3. Turn off Kubernetes tokens on the DNS-based endpoint through an environment profile revision, and
   delete the assessor token.
4. Ask sfx-api whether the runtime kernel presents an Azure identity that Google Cloud can trust, and
   record the answer. If it does, federation replaces the stored key in a later revision of unit 1.

**First evidence.** Read how `http-exchange` and `store-credential` open and seal a vault entry inside
a provider call. The new operation copies those steps.

**Exit evidence.**

- A Kubernetes API read and a Google Cloud API read each return `EXCHANGED` with the sealed token.
- The Phase 1 assessment returns `READY` again with the new credential.
- The former Kubernetes token no longer authenticates.
- A sentinel sweep finds neither the key, the signed assertion nor the access token anywhere retained.

### Phase 3: release

**Objective.** A provider release changes only through an admitted plan, and the same readiness
contract decides whether the result is accepted.

**Units.**

1. Declare the dependency `helm-cli` by the `opentofu-cli` pattern: acquire a declared release at its
   SHA-256, render, release, read status and history, roll back. It takes the five-declaration wiring.
2. The workload's chart, retained by digest, and its release profile.
3. `plan-provider-release`: renders, and returns the chart, values, image and rendered-manifest
   digests, the difference from what is deployed, and a plan digest.
4. `realize-provider-release`: applies only the plan whose digest is requested, waits within its
   limits, then calls `assess-provider-workload-readiness` for the new release.
5. `recover-provider-release`: returns to the recorded prior revision and assesses again.
6. Bring the Phase 1 workload under the chart, so one source controls it. The release from version 1.0
   to version 2.0 of the sample is the first release change.

**First-call proofs.** The first call of a capability that changes a cluster has a real effect. Its
first-call proof is therefore the plan capability, or a call against the development project. No
flight's rollback is treated as undoing a cloud effect.

**Exit evidence.**

- A good release is `ACCEPTED`, with the assessment `READY` for the new image digest.
- During a rollout, evidence from a pod of the old release is attributed to the old release and does
  not support the new one.
- A controlled bad release is `NOT_ACCEPTED`, with the observed failure, for example the Deployment's
  `ProgressDeadlineExceeded` condition, and the state actually left behind.
- Recovery is `RECOVERED`, with a new assessment for the restored release.
- A request that names a different plan digest is refused before anything changes.

### Phase 4: telemetry

**Objective.** An assessment can cite what Google Cloud observed about the probe.

**Units.**

1. Environment profile revision: an Artifact Registry repository, the telemetry APIs, and the
   in-cluster OpenTelemetry collector (Managed OpenTelemetry for GKE, or the Google-built collector).
2. The instrumented provider and `build-provider-image`. The provider performs one bounded operation,
   the SHA-256 of bounded text, so the expected result of any fixture is known independently. It
   accepts W3C trace context and sends traces, logs and metrics over OTLP to the collector, with the
   capability, the probe and the release identity as attributes.
3. Release the instrumented provider through the Phase 3 route.
4. Readiness contract, revision 2: telemetry conditions and a bounded wait for ingestion.
5. `observe-provider-workload`, forward revision. Each probe carries an identifier, recorded in the
   observation set, as its trace context. The capability then reads the trace from Cloud Trace, the log
   entries from Cloud Logging and, where a condition needs one, a metric window from Cloud Monitoring.
   Telemetry is joined by that identifier, never by time alone.
6. Reuse `assess-run-timing` beside the trace to separate time before the provider, inside it and
   after it.

**First evidence.** What `http-exchange-request.v1` carries: which methods, which request headers
(`traceparent`, `content-type`), which body forms and what size. One exchange with a custom header
settles it. If it cannot send the header, the probe carries the identifier in its request and the
provider records it as a span attribute.

**Exit evidence.**

- A telemetry condition is `HELD` on a live probe, and the assessment names the trace and the log entries.
- With telemetry withheld, the assessment is `INDETERMINATE` and names the missing evidence.
- The image that answered is the digest `build-provider-image` returned.

### Phase 5: infrastructure dependency

**Objective.** The provider gains one Google Cloud dependency, and one request admits both the
infrastructure change and the release by their exact digests.

**Units.**

1. Environment profile revision: one bucket, and one IAM binding that lets the provider's Kubernetes
   ServiceAccount read it through Workload Identity Federation for GKE. No key is created.
2. Release request, forward revision, with an optional infrastructure plan digest. When it is present,
   the infrastructure plan is applied first under its own digest gate. If that fails, the release is
   not attempted and the outcome records the resulting state.
3. A provider operation revision that reads the bucket, and a readiness contract revision that
   requires it.
4. An isolation check. The binding names a namespace and a ServiceAccount. Any cluster in the same
   project with the same names shares that identity. Record what keeps environments apart: a separate
   project for each.

**Exit evidence.**

- The release request cites both digests, and each gate refuses a mismatch.
- An apply made to fail after part of it succeeded returns `APPLY_FAILED` with the state that shows the
  completed part. A new plan shows only the remainder, and applying it completes the change.
- The provider reads the bucket with no stored credential. A ServiceAccount without the binding is denied.

### Phase 6: managed API

**Objective.** The declared API means the same to its consumers while it is served through Apigee.

**Owner.** Publishing the declared API at another origin is the API host's decision (sfx-api). This
plan supplies the realization route and the consumer-side check. The phase starts when sfx-api takes it.

**Units.**

1. An Apigee organization, environment and hostname. The plan and apply route can realize them.
2. One proxy for the declared API. It passes the session bearer through, applies a quota and a spike
   arrest with named error bodies, streams server-sent events for run events, and returns a
   correlation identifier beside the run identifier.
3. The consumer-side check, with no client change: sign in with the installed CLI using `--endpoint`
   and the Apigee origin, then run the Phase 1 assessment through it.

**Exit evidence.**

- Acceptance, progress, completion and failure carry the same meanings through both origins.
- A quota refusal arrives as a named code, and an interrupted event stream reports its gap.
- The backend release changes while the consumer receives the same contract.

Making the Apigee origin the governed API origin is a separate accepted change. It would change the
platform's configured origin and the SLO catalogue's governed environment under
[platform SLA section 10](../sla/product-sla.md#10-changing-this-agreement).

### Phase 7: evidence retention

**Objective.** An exact evidence artifact can be retained in Cloud Storage and retrieved by reference.

**Units.**

1. Environment profile revision: an evidence bucket with object versioning.
2. `retain-execution-evidence`: upload with the precondition `ifGenerationMatch=0`; record the bucket,
   object, generation and content digest; read back by generation and compare. Its first subjects are
   the Phase 1 observation sets and assessments.

**Exit evidence.**

- A first upload is `RETAINED`.
- The same bytes again are `ALREADY_RETAINED`: Cloud Storage answers 412, and the stored object's
  digest matches.
- Retrieval by generation returns bytes whose digest equals the recorded one.

**Trigger.** An evidence artifact that existing retention cannot hold or serve, or a need to hand
evidence to someone outside the estate.

### Phase 8: read experiments

Each experiment answers one question and then stops. Neither becomes a system of record.

| Experiment | Question | Shape | Exit evidence | Trigger |
| --- | --- | --- | --- | --- |
| Cache, Memorystore | Can a read be faster and keep its meaning and its authorization? | Memorystore has no public endpoint, so its only caller is a provider workload on GKE. The provider caches an immutable completed result by content identity. A mutable status view is a separate declared case with a timestamp and a freshness rule. | A hit, a miss and a cache failure each return the declared result. A stale mutable read states its age. | A measured read whose latency matters to a named user. |
| Read model, Spanner | Can a read model be rebuilt from its declared sources, and does its query behavior serve an experience the published reads do not? | An execution-summary model in Spanner, written and read by declared capabilities through `http-exchange`. The SFX platform never reads it directly. | The model is dropped and rebuilt from its sources. A consumer can read its age. | A named query that the published reads cannot serve. |

## The first capability

### Scenario vector

| Element | Contract |
| --- | --- |
| Input | `provider-readiness-request.v1`: the environment reference, the provider identity, the intended release as an image digest, the readiness contract revision and the evaluation time |
| Event | An authorized assessment of that workload is requested |
| Outcome | `provider-readiness-assessment.v1`, with a required `status` |

### Composition

```text
assess-provider-workload-readiness
  -> observe-provider-workload      plans the exchanges from the readiness contract, runs each
                                    through http-exchange and retains one observation set by digest
  -> evaluate-provider-readiness    reads only that observation set, the contract revision and the
                                    evaluation time; makes no exchange and no inference call
  -> model-declare-semantic-object  declares the assessment; each run is a new definition
```

Capture and evaluation are separate capabilities so that a retained observation set can be evaluated
again. That is the replay test, and it lets every verdict be qualified from fixtures before a live run.

### What revision 1 observes

All through `http-exchange` with the assessor credential:

- The Deployment: its image, generation, observed generation, conditions and replica counts.
- Its ReplicaSets and pods: owner, pod template hash, pod identifier, readiness, and each container's
  resolved image digest.
- One probe per candidate pod, through that pod's proxy path on the Kubernetes API server. A candidate
  pod belongs to the Deployment's current ReplicaSet and runs the intended image digest.

Each observation keeps its request digest, response hash, status, time and exchange run. An exchange
that fails is recorded as a missing observation with its reason. It does not fail the capture.

### Conditions and verdict

| Condition | Evidence |
| --- | --- |
| C1. The Deployment has observed its current generation and reports `Available`. | The Deployment read |
| C2. At least the contract's minimum number of candidate pods are `Ready`. | The ReplicaSet and pod reads |
| C3. Each probed candidate pod returned the expected result within the time limit. | One probe per candidate pod |
| C4. Every probe response used as evidence came from a candidate pod. | The pod named in the proxy path, its resolved image digest, and the hostname the workload reports |
| C5. Every observation is within the contract's freshness limit at the evaluation time. | The observation times and the evaluation time |

Each condition is `HELD`, `VIOLATED` or `NOT_ESTABLISHED`.

| `status` | Kind | Meaning |
| --- | --- | --- |
| `READY` | Success | Every condition held for the tested release and window. |
| `NOT_READY` | Success | The observations establish that at least one condition was violated. |
| `INDETERMINATE` | Success | No violation is established, and at least one condition is not established. The assessment names each one and why: missing, stale or inaccessible evidence. |
| `NOT_ASSESSED` | Failure | The environment, the release or the contract revision did not resolve, or the observation set was not retained. |

A run that returns `NOT_READY` has succeeded. Establishing that a release is not ready is a completed
outcome.

An assessment binds these identities: the capability and contract revisions; the intended image digest;
the Deployment's generation and observed generation; the ReplicaSet; each answering pod's identifier
and resolved image digest; the observation window; the observation set digest; the evaluation time;
and the exchange runs.

### Qualification

The experiments are the discussion's, placed in the phase that can produce them.

| Experiment | Phase | How it is produced | Required observation |
| --- | --- | --- | --- |
| Expected release, valid fixture | 1 | Live, the sample workload | `READY`, naming the tested release |
| Workload available, operation fails | 1 | Live, with a contract revision that expects another result; and a fixture | `NOT_READY`, naming C3 |
| Older release answers during rollout | 1 as a fixture, 3 live | A fixture whose answering pod runs another digest; live, a rollout in progress | The response is attributed to the old release and does not support the candidate |
| Observation becomes stale | 1 | Replay with a later evaluation time | `INDETERMINATE` under the pinned freshness rule |
| Same captured evidence evaluated again | 1 | Replay with the same observation set, contract revision and evaluation time | The same assessment digest |
| Controlled bad release | 3 | Live | `NOT_ACCEPTED`, with the observed failure and resulting state |
| Applicable recovery executed | 3 | Live | `RECOVERED`, and a new assessment |
| Required telemetry unavailable | 4 | Live, telemetry export withheld | `INDETERMINATE`, naming the missing evidence |

The fixture cases also cover a cluster that cannot be reached and a credential the vault cannot open.
Both are `INDETERMINATE`.

### Traceability

The route taxonomy requires
[these fields](../sla/objective-routing-taxonomy.md#mandatory-traceability-for-every-engineering-unit)
in every unit's canonical estate definition. This is the mapping for the first capability; each later
unit carries its own.

| Field | `assess-provider-workload-readiness` |
| --- | --- |
| Identity and scope | Feature "Assess provider workload readiness", with one scenario for each of the four variants. Its use is route family OR-03, execute and compose. Authoring it is OR-04. |
| Inheritance | OI-01 to OI-11. It adds release identity, attribution of every response, and evaluation that reads only retained evidence. |
| Variability | OV-02: the environment, the release, the fixture and which observations are available. OV-03: the provider binding and credential reference. OV-05: an unreachable cluster or stale evidence. No inference, so OV-04 does not apply. |
| Boundary | The estate database is the one implementation owner. Its effects are reads of the Kubernetes API and one bounded probe per candidate pod, under the caller's authority to assess that environment and the assessor credential's role. |
| Transition | Preconditions: the contract revision, environment and release resolve. Every step is deterministic. Postconditions: the observation set is retained and the assessment is declared. Edges: the three success variants and `NOT_ASSESSED`. A repeat is a new observation, never a reuse of an old one. |
| Durability | The observation set by digest, the assessment's definition digest, the exchange runs and the original request identity. |
| Qualification | The fixture verdicts, the live experiments, replay equality and the non-disclosure sweep. Observed, unproved and refuted claims stay distinct. |
| Measurement | Authoring falls under AUT-DURABILITY, AUT-BOUNDARY-INTEGRITY, AUT-PROGRESS-PRESERVATION, AUT-DETERMINISTIC-REPLAY and AUT-AUTHORING-COMPLETENESS. Delivery is classified under PLT-CHANGE-INDEPENDENCE. This plan proposes no numerical target. |

## Invariants

These hold while the environment changes. Each inherits the taxonomy's universal predicates and names
who enforces it.

| Invariant | Predicate | Enforced by | Evidence |
| --- | --- | --- | --- |
| Release identity | A verdict cites only observations attributed to the candidate release. | `evaluate-provider-readiness` | The intended digest, each answering pod's resolved digest and identifier, the ReplicaSet and the generation |
| Completion meaning | Accepted, started, responded, outcome established and evidence retained are separate facts. None implies the next. | Outcome contracts with a required `status`; the consumer shows published state | Each fact's own receipt; readback under the admitted run |
| Deterministic evaluation | The same contract revision, observation set and evaluation time give the same assessment. | The evaluator reads nothing else | Equal assessment digests on replay |
| Scoped claim | An assessment states its window, fixture, load and freshness. `READY` claims nothing outside them, and no later operation treats an old assessment as its authorization. | The contract and the assessment document; a release assesses again | The fields are present; the release's own assessment |
| Declared probe authority | A probe runs only the operation and fixture the readiness contract names, within its limits. | The capture plans its exchanges from the contract alone | The planned exchanges match the contract |
| Exact change | An operation that changes Google Cloud applies only the artifact digests that were admitted. | The digest gates in apply and release | A refusal on mismatch |
| Honest resulting state | A failed or partial cloud operation records the state observed afterwards. A database rollback is never reported as undoing a cloud effect. | The apply and release outcomes; recovery is its own operation | `APPLY_FAILED` or `NOT_REALIZED` with state; the follow-up plan |
| Credential custody | No credential, assertion or token appears in a run input, result, trace, configuration, plan or state. | The vault ports; credential rules 1 to 3 | The non-disclosure sweep |
| One controlling source | Each piece of Google Cloud or Kubernetes configuration has one controlling source: the environment profile, the release profile or a Kubernetes controller. | The profile boundaries | No resource appears in two profiles |
| Evidence ownership | The identity database owns runs and evidence. A Cloud Storage object is a copy named by reference. | The `retain-execution-evidence` contract | The evidence record holds the digest and the object reference |
| API-only consumer | The SFX platform reaches all of this only through what the API projects. | This repository's dependency manifests and deployed configuration | No Google credential or client library in either |
| Read purity | Opening, refreshing or selecting an assessment admits no run. | The consumer and the API host's read handlers | Existing release acceptance |

## Change independence

The product objective counts accepted product changes that are delivered through estate and identity
data alone. This integration is designed to add to that count and to leave the exception allowance
untouched.

- The capabilities, contracts, provider profiles, dependencies, profiles and readiness contracts are
  estate declarations. Runs and evidence are identity data. Google Cloud configuration is content the
  estate declares.
- The runtime kernel gains no mechanic. `helm-cli` and the Google credential exchange are dependencies
  and provider profiles, declared the way `opentofu-cli` and `http-client` are.
- The SFX platform uses what its [primitive inventory](../sla/primitive-inventory.v1.json) already
  has: explicit run admission, run-scoped evidence and the sandboxed generated page.

These would be implementation changes. Each is named here so that it is counted if it happens.

| Change | Component | In this plan |
| --- | --- | --- |
| A new interaction, such as a link from an assessment out to a Google Cloud console page, if the supported primitives cannot express it | SFX platform | Not planned. The assessment carries trace and log references as data. Qualify against the primitive inventory before proposing one. |
| Whatever the API host must change to be served behind Apigee | API host | Phase 6, and the API host's decision. |
| Adopting the Apigee origin as the governed API origin | SFX platform and API host | A separate accepted change after Phase 6. |
| An Azure identity for federation, if kernel delivery does not already provide one | Runtime kernel; its delivery belongs to sfx-api | Asked in Phase 2. |
| Running the runtime kernel on GKE | Runtime kernel; its delivery belongs to sfx-api | Outside this plan. |

A unit that finds no conformant provider declaration can realize what it needs records that with the
four elements the authoring SLA requires under
[blocker classification](../sla/authoring-sla.md#blocker-classification), before any implementation
work is claimed in another component.

## This repository's part

- This folder: the plan, the baseline and the dated phase records.
- `tools/gcp-integration/`, created when Phase 0 starts and following
  [capability composition](../../tools/capability-composition/README.md): the sources for the estate
  changes and the Google Cloud configuration, their offline generators and their qualification inputs.

| Path | Holds |
| --- | --- |
| `environment/` | The OpenTofu configuration of the environment profile |
| `bootstrap/` | The two owner bootstrap runbooks and the step 2 manifest |
| `contracts/` | The request, outcome, readiness contract and observation set schemas |
| `capabilities/` | Each unit's specification or DSL source, and its first-call proofs |
| `fixtures/` | Observation sets for the evaluator's verdict cases |
| `chart/`, `workload/` | The Helm chart from Phase 3 and the instrumented provider from Phase 4 |
| `delivery/`, `RUNBOOK.md` | The generated live inputs and the owner's steps |

- It never holds a database client, a connection string, a Google credential or key file, or a Google
  client library in a shipped surface. Nothing in the browser, the desktop or the CLI names one of
  these capabilities.
- People and agents call these capabilities as they call any other, with
  `sfx-api capability observe <capability> --input - --input-type json --json`, and open the run in
  Explorer.

## Decision ledger

Recorded in the row format of the [decision rubric](19-sidefx-architecture-decision-rubric.md). "Agent
proposal" marks a choice this plan makes that no governing text or owner instruction decides.

| Decision | Authority and scope | Necessary now? | Benefit and burden | Disposition and revisit trigger |
| --- | --- | --- | --- | --- |
| Start with one assessment, one provider workload, one bounded operation and one receipt. | The rubric's starting constraint; the discussion's first milestone. | Yes. Without it there is no observable outcome to check anything against. | The earliest credible run. Narrow coverage that later phases widen. | Needed now. Phases 0 and 1. |
| Google Cloud is realization behind declared provider profiles, not a component. | Product contract, architecture components. | Yes. Any other framing puts estate meaning somewhere the contract does not have. | None beyond the contract's own. | Applied throughout. |
| Reuse `http-exchange` and copy the OpenTofu pair instead of adding mechanics. | Authoring SLA: reuse before authoring; adding a provider is estate work. | Yes. | No kernel change, and a proven non-disclosure path. Bound by those contracts' limits, which Phase 0 unit 2 reads. | Applied. Revisit if a limit prevents a required exchange. |
| Realize the environment through the estate from Phase 0, ahead of the discussion's order. | Agent proposal, supported by the live Azure pair. | Yes. The cluster has to exist, and the declared route already does. | No hand-built environment to replace later. Phase 0 depends on reading the pair first. | Proposed. The owner confirms it by approving the first plan. |
| Order the work as assess, Google identity, release, then telemetry. | Agent proposal. Reading telemetry needs a Google identity, and deploying an instrumented provider needs the release route. | Yes, for the order. | Each phase uses only routes that already exist. Cloud telemetry arrives after the first two milestones, not with the first. | Proposed. Phase 3 can start before Phase 2 closes. |
| Reach Kubernetes with a namespace ServiceAccount token in Phase 1. | Agent proposal. Google recommends IAM credentials unless the use requires otherwise. | Yes. It is the only path that needs no new declaration. | Phase 1 with existing exchanges only. One standing token to rotate. | Useful now. Retired in Phase 2. |
| Hold the Google credential as a service-account key in the vault first. | Agent proposal. Precedent: the Azure pair's client secret. | Yes, for OpenTofu. | The proven vault path. One standing key. | Needed now. Federate and delete the key when sfx-api can state the kernel's Azure identity. |
| Split the assessment into capture and evaluation. | Discussion section 3, determinism; AUT-DETERMINISTIC-REPLAY. | Yes. Without it the replay criterion cannot be tested. | Fixture-qualified verdicts and replay. One more capability. | Needed now. |
| Use Google's published sample workload as the first subject. | Agent proposal. Rubric: providers only as the outcome requires. | Useful. No image is built before the first receipt or the first release change. | The sample's operation has no SideFX meaning. | Phases 1 to 3. Replaced by the instrumented provider in Phase 4. |
| Run Helm as a declared dependency, `helm-cli`. The alternatives are OpenTofu's Helm provider and an in-cluster controller that reconciles a declared release object. | Agent proposal. Authoring SLA: adding a provider is estate work. | Not before Phase 3. | Typed plan, release, history and rollback operations behind the same digest gate. One dependency, five declarations and a releaser credential. | Decide at Phase 3 unit 1. Revisit the in-cluster controller if kernel-run releases meet run time limits, or if several teams release at once. |
| Use OpenTofu, not a second tool, for Terraform configuration. | The existing declaration `opentofu-cli`. | Yes. | No new dependency. | Applied. A HashiCorp Terraform binary only on the owner's instruction. |
| Apigee waits for the API host, and for capabilities worth publishing. | Product contract: the API host owns the declared API. Discussion section 6. | No. | Starting early costs money and adds a second origin with nothing to protect. | Deferred to Phase 6. Trigger: the Phase 3 exit evidence and sfx-api's decision. |
| Cloud Storage, Memorystore and Spanner each wait for a stated need. | Rubric: defer what depends on a future scenario. | No. | None until the need exists. | Deferred. The triggers are in Phases 7 and 8. |
| Add no SFX platform interaction. | Product contract; change admission rule 2. | Yes, as a constraint. | Keeps the delivery estate-only. | Applied. |
| Keep the sources in `tools/gcp-integration/`. | Precedent: the capability composition and estate engineering packages. | Useful. | One reviewable home for sources and generated inputs. | Applied when Phase 0 starts. |

## Owner inputs

Phase 0 unit 3 needs three facts that only the owner has:

1. The Google Cloud billing account, the organization if there is one, and the development project's
   identifier.
2. The amount for the budget alert.
3. The region, if it is not `us-east4`.

Phase 0 units 1 and 2 and the Phase 1 fixture design need none of them.

## How the work is delivered

- OV3 receives one request per unit, in phase order, with this document attached. Progress lives in
  the estate's retained receipts and a managed-conversation checkpoint. The [Status](#status) table and
  the dated records summarize it.
- The owner approves exact flight-plan revisions. The owner also approves each saved-plan digest and
  each release plan digest before it is applied, because that digest is the admission boundary for a
  cloud effect.
- A completed unit stays completed when a later one fails. Repair goes forward under the original unit.
- Each phase records three measures and sets no target: the time from starting the phase to its first
  credible end-to-end run; successful runs out of attempts, with the main failure reasons; and the
  effort to deliver the next comparable unit.
- Each phase closes with a dated record in this folder. Documentation goes straight to `main` with
  `[skip ci]`.

## Not in this plan

- Running the runtime kernel on GKE.
- Moving the estate database or the identity database to Spanner or any other Google Cloud database.
- A production environment. The governed environment is staging until one is declared.
- A second infrastructure tool.
- Diagnostic capabilities beyond the assessment, such as process captures or concurrency
  investigations. Each becomes a bounded capability when an assessment shows a failure that the
  existing evidence cannot locate.
- A service, registry or policy engine for the decision rubric. The ledger is a section of this document.

## Sources

| Fact | Source | Checked on 2026-11-11 |
| --- | --- | --- |
| The DNS-based control plane endpoint presents a public Google certificate and is reachable from other clouds with no bastion. Kubernetes ServiceAccount tokens are off by default there and are enabled with `--enable-k8s-tokens-via-dns`. The IAM permission is `container.clusters.connect`. `--no-enable-ip-access` disables the IP-based endpoints. | [Network isolation](https://docs.cloud.google.com/kubernetes-engine/docs/concepts/network-isolation), [customize network isolation](https://docs.cloud.google.com/kubernetes-engine/docs/how-to/latest/network-isolation) | Yes |
| Workload Identity Federation from Azure: a token from the Azure Instance Metadata Service, an exchange at the Security Token Service, then direct resource access or service account impersonation. | [Workload Identity Federation with other clouds](https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-other-clouds) | Yes |
| Workload Identity Federation for GKE: the principal identifiers; enabling it grants no permission; clusters in one project share an identity for the same namespace and ServiceAccount name. | [Workload Identity Federation for GKE](https://docs.cloud.google.com/kubernetes-engine/docs/concepts/workload-identity) | Yes |
| Managed OpenTelemetry for GKE gives an in-cluster OTLP endpoint (4317 gRPC, 4318 HTTP) and sends traces, metrics and logs to Cloud Trace, Cloud Monitoring and Cloud Logging. Workloads must already be instrumented. | [Managed OpenTelemetry for GKE](https://docs.cloud.google.com/kubernetes-engine/docs/concepts/managed-otel-gke) | Yes |
| Cloud Storage writes with `ifGenerationMatch=0` only when no live object has that name. A failed precondition is 412. | [Request preconditions](https://docs.cloud.google.com/storage/docs/request-preconditions) | Yes |
| `tofu show -json` returns sensitive values in plain text. | [OpenTofu show](https://opentofu.org/docs/cli/commands/show/) | Yes |
| The sample workload's image, its port 8080 and its response. | [Deploy an app to a GKE cluster](https://docs.cloud.google.com/kubernetes-engine/docs/deploy-app-cluster) | Yes |
| The google provider reads a service-account key from `GOOGLE_CREDENTIALS`. | [Provider reference](https://registry.terraform.io/providers/hashicorp/google/latest/docs/guides/provider_reference) | No. Confirm in Phase 0 unit 2. |
| Helm reads `HELM_KUBEAPISERVER` and `HELM_KUBETOKEN`. | [Helm](https://helm.sh/docs/helm/helm/) | No. Confirm in Phase 3 unit 1. |
| A manually created ServiceAccount token Secret does not expire. | [Configure service accounts](https://kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/) | No. Confirm in owner bootstrap step 2. |
| That version 2.0 of the sample workload is published. | The same registry path | No. Confirm when pinning digests in Phase 1 unit 1. |
| Prices. | Google's pricing pages | No. Each phase records current prices before it provisions. |
