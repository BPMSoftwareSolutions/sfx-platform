# GCP integration: provider verticals

**Status:** proposal, 2026-11-11, written with the fifth revision of the
[implementation plan](implementation-plan.md). These are candidate realizations. Nothing in this
document is declared, provisioned or qualified, and nothing here recommends deploying every service.
[`docs/sla/`](../sla/README.md) governs.

The plan says what the MVP has to make dependable. [Realization](realization.md) says how the MVP is
realized. This document goes deeper into the machinery: the Google Cloud providers the reporting
journey can grow into, in the eight verticals the owner's
[reporting journey](gcp-integration-reporting-journey.md) sets out. The executive financial review is
the continuous example throughout.

> We can become deeply sophisticated about Google Cloud execution and data engineering while keeping
> the user-facing capability recognizable, governed and independently evolvable.

## The question asked of every provider

> Which physical responsibility does this provider perform, how does it perform it, and what
> operating characteristics do we gain, or inherit, when SideFX uses it?

Each vertical below answers it the same way: the question that decides the vertical, what each
candidate is responsible for, what SideFX keeps, what the estate already declares, the first useful
experiment, and when the vertical is taken up.

| Vertical | The question | Candidates | In the MVP |
| --- | --- | --- | --- |
| [1. Execution](#1-execution) | What kind of work are we running? | GKE, Cloud Run, Batch | GKE, with one renderer |
| [2. API, networking and identity](#2-api-networking-and-identity) | Who can reach this operation, and what access does that connection confer? | Apigee, API Gateway, Private Service Connect, Workload Identity Federation | Workload Identity Federation |
| [3. Asynchronous delivery](#3-asynchronous-delivery) | Are we distributing an event, or scheduling an explicit operation? | Pub/Sub, Cloud Tasks | No. The retained run carries accepted work. |
| [4. Artifact storage and caching](#4-artifact-storage-and-caching) | Are we preserving a result, or accelerating access to it? | Cloud Storage, Memorystore | No |
| [5. Operational databases](#5-operational-databases) | What data-access and transaction behavior does the workload require? | Cloud SQL, AlloyDB, Spanner, Bigtable | No |
| [6. Data engineering and analytics](#6-data-engineering-and-analytics) | Are we moving changes, transforming records, or answering analytical questions? | Datastream, Dataflow, BigQuery, Managed Service for Apache Spark | No |
| [7. AI and retrieval](#7-ai-and-retrieval) | Which bounded cognitive or retrieval operation do we need? | Model inference, embeddings and vector search, Document AI | Nothing new. The review already uses a governed model lane. |
| [8. Operations and delivery](#8-operations-and-delivery) | How do we operate these realizations and improve them without losing attribution? | Cloud Observability, Cloud Monitoring, Artifact Registry, Cloud Build, Cloud Deploy | Observability, Monitoring and Artifact Registry |

## What stays fixed

The machinery does not redefine the application. Six rules hold in every vertical.

1. **Google Cloud stays beneath a declared provider boundary.** The product has five architecture
   components and no others. Google Cloud is a provider environment, and the estate declares each
   provider's connection, admission and required behavior.
2. **The user's request stays in SideFX.** Its identity, its outcome and its evidence are retained by
   the identity database and declared by the estate database. A provider supplies physical work.
3. **A provider's success signal is not the service's success.** A job that was submitted, a task
   that was created, a message that was acknowledged, a document that was processed and a query that
   completed are each one observation. Fulfillment is still verified against the promised outcome.
4. **Reach confers no authority.** A network path, a cloud identity, an event and a cache hit grant
   nothing. Authorization is decided where it is decided today.
5. **Reuse comes first.** Each vertical names what the estate already declares, because the
   [authoring SLA](../sla/authoring-sla.md) takes reuse before composition and composition before
   anything new.
6. **A vertical waits for its trigger.** It starts with its first experiment, and it is qualified by
   its own question. The [plan's progression](implementation-plan.md#the-progression) orders them:
   one worker, then many workers, then the data they share, then distributed processing over that
   data.

## 1. Execution

GKE, Cloud Run and Batch. **What kind of work are we running?**

"Run this container" sounds like one responsibility. Operationally it is four.

| Workload shape | In the reporting journey | Candidates | What the estate declares today |
| --- | --- | --- | --- |
| Request-driven service | Render a review when invoked | A GKE workload or a Cloud Run service | The page's render phase runs in the runtime kernel. The registry calls an outside service through `call-mcp-tool`. |
| Finite task | Normalize one identified dataset and finish | A GKE Job, a Cloud Run job or Batch | Every admitted run is already a finite, retained execution that is completed with its trace (`complete-api-run`) |
| Continuous consumer | Process arriving work from a subscription | A GKE worker or a Cloud Run worker pool | Workflow runs whose units are assigned to the workers of a work group (`assign-workflow-run`, `fly-workflow-run`) |
| Large parallel computation | Reprocess a historical dataset across partitions | Batch, or a data-processing service from [vertical 6](#6-data-engineering-and-analytics) | The batched report job: a manifest, planned batches, each batch a nested run, progress and resume (`generate-capability-dsl-lineage-workbook`, `read-report-job-progress`) |

The choice is not "GKE for serious work, serverless for small work". It depends on the operating
model and the controls the work needs.

### GKE: control over the workload's operating environment

For a rendering provider the depth is not in deploying its image. It is in the relationship among:

**The provider process → its resource allocation → the replica count → the cluster's available
capacity → the downstream dependencies.**

- **Two scaling decisions.** Workload scaling asks how many copies of the renderer should run.
  Infrastructure scaling asks whether there is machine capacity to schedule them. The Horizontal Pod
  Autoscaler changes the number of Pods on resource, custom or external metrics. It does not change
  the number of nodes. Cluster autoscaling does that, and Autopilot manages it.
- **More replicas help only conditionally.** They have to be schedulable, and the downstream
  dependencies have to carry the concurrency they add.
- **Three limits are inspected separately:** how many reports one process can safely render at once,
  how many renderer processes the environment can support, and how much concurrent work the source
  and artifact providers tolerate. They must not become the same number by accident.
- **Autopilot or Standard.** Autopilot manages the nodes, their scaling and their security
  configuration. Standard exposes those choices. A Standard cluster can also run selected workloads
  in Autopilot mode through a ComputeClass, so the choice is not all or nothing. The decision is made
  through the workload: does this provider need ordinary container execution on managed
  infrastructure, or node-level control that the managed configuration does not supply? A need is
  demonstrated before the extra operating burden is accepted.
- **Diagnosis guided by experience.** The renderer is a Java service, so the owner's JVM knowledge
  guides the investigation: provider attempts are correlated with process memory, garbage-collection
  behavior, CPU consumption and input characteristics. The improvement that results may be a
  resource-profile adjustment and not another service.

**First experiment.** Render the same qualified workload under different concurrency and resource
profiles, then compare correct completions, tail latency and resource consumption.

**In the MVP.** Yes. [Realization](realization.md#execution) has the design, and Demonstration 1 runs
the experiment.

### Cloud Run: less infrastructure to own, when the workload fits

Cloud Run runs containers without a cluster to operate. A service answers requests at a stable
endpoint. A job runs tasks to completion. A worker pool handles always-on background work, such as
consuming from a queue.

For a bounded, occasionally invoked provider, Cloud Run is compared with GKE. Kubernetes is not
assumed to be necessary.

- **The comparison** examines startup behavior, concurrency, networking, execution limits,
  observability and actual cost, under this workload.
- **The experiment.** The same image digest runs as a Cloud Run service, is connected as its own
  registry row, is qualified by the same scenarios and is measured with the same qualified workload.
- **Two rationales, kept apart.** The comparison's result is the product rationale for the runtime.
  Operating GKE is a legitimate learning objective, and it is stated as one. Neither is rewritten as
  the other.

**Taken up when** Demonstration 2 closes, because the qualified workload and its measures exist then.
It belongs to the first stage, one worker.

### Batch: treat bulk work as bulk work

Batch becomes interesting when the user's request grows from "Prepare this report." to "Recompute the
normalized history for this entire collection." It schedules, queues and executes a job's tasks on
resources it provisions, and the tasks can run in parallel.

- SideFX submits an admitted specification of the dataset and the processing, and retains the job's
  identity. The user's request remains in SideFX. The Batch job supplies the physical computation.
- **The qualification question** is whether the expected dataset partitions produced accepted
  outputs. A successful job submission does not answer it.
- The estate's batched report job already accounts for batches planned, retained and missing, and
  says how to resume. That accounting stays in SideFX. A Batch job would run the batches.

**Taken up when** a request covers a whole collection or a history. It belongs to the fourth stage.

## 2. API, networking and identity

Apigee, API Gateway, Private Service Connect and Workload Identity Federation. **Who can reach this
operation, and what access does that connection confer?**

These are three responsibilities: managing an API for its consumers, providing a network path, and
giving a workload an identity.

### Apigee and API Gateway

Both expose backend services through a managed API. They are evaluated against the API-management
requirement, not treated as interchangeable labels. API Gateway gives secure access to services
through a REST API defined by an OpenAPI specification, and the backend can change behind it. Apigee
is a broader API-management platform with proxies, policies and API products.

| Case | Requirement | Evaluation |
| --- | --- | --- |
| A. One application-facing boundary | Secure invocation of a small published API | Does the API host, or a simpler gateway, already meet it? Today the API host (sfx-api) publishes and protects the declared API. |
| B. Several enterprise consumers | Different applications or partners need distinct access arrangements, traffic policies and managed API products | Apigee has a more substantial responsibility here |

Rules, whichever is chosen:

- **The gateway never owns the review's workflow or its fulfillment criteria.** It exposes and
  protects the published API. The API host owns the declared API, so taking either product is its
  decision.
- **Endpoint stability is not behavior compatibility.** A gateway can keep the URL while routing to
  a different backend. The acceptance test establishes more: the new backend still accepts the
  supported request, preserves the status meanings and returns a compatible result. An unchanged
  endpoint is not, by itself, an unchanged contract.
- **Admission, observation and retrieval are evaluated separately,** with separate capacity
  allowances. A quota controls use over a period, and a spike arrest limits bursts. During a surge of
  submissions, new reports may be declined within the service contract while existing users can still
  learn whether their accepted requests completed.
- **A refusal keeps the API's defined meaning.** A timeout after a submission is not proof that no
  request exists. The consumer uses the established lookup or the idempotent retry.
- **Streaming through it is transport, not history.** After an interrupted stream the consumer
  recovers the authoritative state or resumes from a supported cursor, recognizes gaps, and never
  treats a repeated event as a command to execute.

**First experiment.** Submit a report, change a compatible backend release, interrupt the client's
observation connection and reconnect. The consumer still finds the original request, its actual
execution lineage and its result. Nothing is reinterpreted under a newer capability revision. The
consumer-side check uses the installed CLI and calls the capability by name. Where the API is published
is a deployment setting, [not part of the call](../sla/product-contract.md#calling-a-capability-needs-no-endpoint).

**Taken up when** there is a concrete managed-API requirement that the current boundary does not
meet, which is case B, and the API host decides to take it.

### Private connectivity

Private Service Connect lets a consumer reach a managed service privately from its own VPC network,
through an endpoint with an internal address, while the producer publishes the service from a
separate network. The traffic stays inside Google Cloud.

It opens two questions for the journey. Can the reporting provider reach a data dependency without
exposing that dependency publicly? Can a customer consume a published service through an approved
private connection?

A private network path is only connectivity. It does not replace identity, authorization or tenant
scoping.

**In the MVP.** No. The renderer has no data dependency to reach, and the runtime kernel calls it
from outside Google Cloud with a credential.

**Taken up when** a provider gains a data dependency on Google Cloud, in the third stage, or a
customer requires private consumption.

### Workload identity

Workload Identity Federation lets a workload use a federated identity where it would otherwise hold a
service account key. On GKE, a workload's Kubernetes identity is granted access to specific Google
Cloud resources. Enabling it grants nothing by itself.

Two things are kept apart: **the consumer's authority to request a report**, and **the renderer
workload's permission to read an input artifact or write an output artifact**.

- The renderer does not inherit the permissions of its caller.
- Possessing a cloud workload identity authorizes no SideFX action.

**First experiment.** The intended workload can read its admitted input and write its result, and
another workload cannot. Then rotate or change the realization without changing the user-facing
capability.

**In the MVP.** Yes, in the form that applies. The renderer receives its input in the request and
returns its result in the answer, so it reads and writes no artifact. Its
[access checks](realization.md#access) cover the identity it does have, and they run again after
every change of realization. The experiment's artifact form arrives with
[vertical 4](#4-artifact-storage-and-caching).

## 3. Asynchronous delivery

Pub/Sub and Cloud Tasks. **Are we distributing an event, or scheduling an explicit operation?**

**What the estate declares today.** The API host admits a run, the runtime kernel executes it
asynchronously, and the run is completed with its trace (`complete-api-run`). Accepted work is
therefore retained and attributable in SideFX before any Google Cloud queue exists. Executions are
also published into the estate's live observation channel (`publish-estate-live-observation`), which
is observation and not dispatch.

### Pub/Sub: distribute an event to independent consumers

Take the event "a new source-data revision is available". Several independently authorized consumers
might care: an analytical projection, an evidence index and a notification capability.

- Pub/Sub decouples the publisher from the subscribers. The publisher does not select the consumers.
- The event carries a source identity and a revision reference. Each receiving capability still
  resolves whether it is eligible to act.
- **An event is evidence that something happened. It is not permission to perform every conceivable
  reaction.**
- The benefit is independent consumption. The cost is that subscription progress, redelivery,
  ordering and failure handling each need explicit treatment.

### Cloud Tasks: dispatch this operation to this handler

Take the instruction "invoke the admitted rendering operation at this endpoint, subject to this
delivery-rate policy". Cloud Tasks names the destination and gives scheduling, delivery-rate
controls, configurable retries and deduplication of task creation.

- **Proposed use:** protect a constrained downstream provider from a burst of accepted work.
- The request stays retained in SideFX and is associated with its delivery task.
- **Completion of the operation is tracked separately from creation of the task.**

### The critical failure case

The provider finishes its effect, and the delivery acknowledgment is lost. The next delivery follows
the operation's declared duplicate and reconciliation behavior.

Pub/Sub's exactly-once delivery has a defined scope: pull subscriptions, within one cloud region,
based on Pub/Sub's own message identifiers. It does not cover duplicates created on the publishing
side, and it does not make an external side effect and a message acknowledgment one atomic
transaction.

**SideFX therefore keeps a logical operation identity, and the owner of the effect cooperates.**

### What to observe

| Measure | What it shows |
| --- | --- |
| Oldest pending work | The longest wait any accepted request is suffering |
| Delivery delay | How long accepted work waits before its operation begins |
| Retry amplification | How much load the retries themselves add |
| Completed useful operations | The throughput that counts |

Queue depth alone is insufficient. Ten difficult jobs and ten trivial jobs imply very different
waits.

**First experiment.** Introduce a controlled burst, constrain the provider's concurrency, and show
that accepted work remains attributable while observation and retrieval stay responsive.

**In the MVP.** The experiment, yes: it is Demonstration 2's [bounded burst](realization.md#load).
The services, no. The retained run carries accepted work, so the MVP adds no Google Cloud queue.

**Taken up when:**

- **Cloud Tasks:** a constrained provider that the declared recovery cannot protect from accepted
  work, or accepted work that has to be released at a controlled rate.
- **Pub/Sub:** one event with more than one independently authorized consumer.

Both belong to the second stage, many workers.

## 4. Artifact storage and caching

Cloud Storage and Memorystore. **Are we preserving a result, or accelerating access to it?**

Storage answers "will my result still be there when I return?" Caching answers "can I reach it faster
without changing what it means or who may see it?"

**What the estate declares today.** A content-addressed artifact store: `read-retained-artifact`
exposes a retained artifact to any authorized consumer, `read-artifacts` lists what a principal owns,
and `download-artifact` delivers the bytes. The review's Markdown and its page are retained by digest.
No catalogue entry names a cache.

### Cloud Storage: preserve the exact artifact

Cloud Storage is a natural candidate for source documents, rendered reports, dataset partitions and
other substantial artifacts. It is used where an access or retention requirement justifies it, and
not automatically for every small result. The review and its page are small results.

The boundary is more specific than "upload a file":

> Retain these exact bytes under the applicable access and retention conditions, and return a
> reference that can retrieve and verify them.

- **The reference separates the business artifact's identity from its physical location.** The
  result is bound to its exact bytes, the report's revision, the rendering profile and the
  originating run. The identity database stays the owner of evidence, and the object is a copy named
  by reference.
- **A conditional write is a control, not a proof.** A write with the precondition
  `ifGenerationMatch=0` succeeds only when no live object has that name. An existing object is not
  automatically the expected object, so identity is still verified.
- **Access stays behind the published boundary.** A signed link gives its access to anyone who holds
  it, so issuing one is an explicit decision about issuance, lifetime, disclosure and revocation.

**References and manifests for large data.** Where practical, authorized references and manifests
pass through the execution graph, and the bytes are not embedded again in each request. This is a
transport optimization. It is not an authority shortcut: the worker still verifies that the
referenced input is the admitted one.

**First experiment.** Retain a source artifact and a rendered result, recover their exact versions
after a restart, and verify that access changes are honored. The
[access experiment](#workload-identity) runs here in its full form: the intended workload reads its
admitted input and writes its result, and another workload cannot.

**Taken up when** continuity or size goes beyond what existing retention provides, or a provider
works on artifacts too large to travel in a request. It belongs to the third stage.

### Memorystore: accelerate a specific access pattern

Memorystore is a managed Valkey and Redis-family service. Memorystore for Valkey runs with cluster
mode enabled or disabled. The question is not "can we add Redis?" It is:

> Which repeated read is expensive enough that an additional cache improves the actual experience?

For the journey the candidates are a completed report's summary, or a derived read that is expensive
to reconstruct.

| Case | Rule |
| --- | --- |
| An immutable result | Cached by its content identity and its presentation identity |
| A mutable status | Cached only with an explicit freshness rule and its own timestamp |
| An authorization-dependent view | The current access checks still run, and the applicable redaction identity is part of the key |

- **A cache hit never stands in for authorization.** It can satisfy a data lookup. A user whose
  permission was revoked does not keep receiving the report because its bytes are cached.
- **A cache miss never silently regenerates a historical report.** It retrieves the retained result.
- **Proposed key inputs:** the tenant scope, the result digest, the presentation revision and the
  applicable redaction variant.
- **The cost** is memory, eviction behavior, freshness and fallback capacity.
- **The tests** are a hit, a miss, an eviction, an unavailable cache and an authorization change. The
  fallback is bounded, so a failed cache does not send every request to a constrained database. The
  cache being unavailable is tested before the integration is treated as qualified.
- **The measure** is improved authorized retrieval, not the hit rate.

**Taken up when** a measured read's latency matters to a named user. It belongs to the third stage.

## 5. Operational databases

Cloud SQL, AlloyDB, Spanner and Bigtable. **What data-access and transaction behavior does the
workload require?**

"We have lots of rows" is too weak a criterion. The workload is characterized first: its transaction
scope, key distribution, query shapes, read and write concurrency, geographic requirements and
recovery expectations.

**What does not move.** The estate database and the identity database stay where they are.
Understanding a managed engine is not a recommendation to move the estate. Each candidate below is a
bounded data capability for an application dataset or a qualified read model. None becomes the
authority store for the platform.

**What the estate declares today.** Data sources are declared rows, and the runtime kernel reaches
SQL Server through declared ports (`sql-database-reader`, `sfx-sqlserver-read-port.v1`,
`sfx-sqlserver-execute-port.v1`). A managed SQL Server instance would be one more declared data
source behind the same ports. No catalogue entry names PostgreSQL, Spanner or Bigtable. Each of
those would enter as an outside provider through the registry, or as a runtime kernel mechanic, which
is a kernel change and is counted as one.

| Provider | Physical responsibility | Fits when | Bounded exercise | What decides |
| --- | --- | --- | --- | --- |
| Cloud SQL | A managed MySQL, PostgreSQL or SQL Server instance: backups, high availability, maintenance and monitoring | A familiar relational engine is wanted without operating it | A separate application dataset or a qualified read model, on SQL Server | Engine-feature compatibility and operational behavior, checked before any migration is considered. Does a managed instance of a familiar engine satisfy this responsibility without changing its semantics? |
| AlloyDB | A PostgreSQL-compatible database that separates compute from storage, with read pools and a columnar engine for analytical queries | A PostgreSQL application dataset serves operational reads and substantial analytical queries | The actual query workload, compared on its own merits | It is not "Cloud SQL, but always better". The architecture earns its place through required behavior and measured economics. |
| Spanner | Distributed relational transactions with horizontal scaling. Serializable transactions give external consistency by default. | Concurrent changes must obey one transactional rule across regions, such as a globally shared resource-allocation dataset | Contention, transaction retries, geographic placement and key distribution. Total row count is not the test. | Key design matters: monotonically increasing leading keys concentrate writes into hotspots. It is not a drop-in destination for a SQL Server implementation: the dialects differ, and stored procedures and triggers move into the application. |
| Bigtable | Large amounts of single-keyed data with high read and write throughput and low latency | A substantial time series read by a well-defined key and interval, such as by instrument or facility | The row-key design, with measured read ranges and write distribution | It does not fit a relational workload organized around joins and multi-record transactions |

> Choose the database around the required access and consistency behavior, not around a product
> hierarchy from "small" to "enterprise".

**Taken up when** there is a named application dataset or read model whose access and consistency
needs are written down. It belongs to the third stage. Spanner stays a separately bounded provider
experiment unless a specific requirement justifies a larger change.

## 6. Data engineering and analytics

Datastream, Dataflow, BigQuery and Managed Service for Apache Spark. **Are we moving changes,
transforming records, or answering analytical questions?**

These are often bundled as "the data platform". Kept apart, they are four responsibilities:
**Datastream moves source changes. Dataflow transforms data. BigQuery answers analytical queries.
Spark supplies another distributed processing environment.** They can share a solution. None is
mandatory because another is present.

**What the estate declares today.** The review analyzes one company from fetched statements
(`normalize-financial-position`, `analyze-financial-position`, `score-financial-performance`). No
catalogue entry names a cohort, a time series or a comparison across companies.

| Provider | Responsibility | In the journey | The boundary | What qualifies it |
| --- | --- | --- | --- | --- |
| Datastream | Change data capture and replication. Its sources include SQL Server, and it replicates into BigQuery or writes change streams to Cloud Storage. | Maintain an analytical projection of a selected operational dataset without repeatedly scanning the source tables in full | The initial load, the ongoing change position, schema changes, deletes and replication lag. A replicated row is not necessarily a current row, so the consumer gets a meaningful statement of freshness. | **First experiment.** Update and delete source records, interrupt replication, resume, and verify the projection against the declared source scope. |
| Dataflow | Managed batch and stream processing with Apache Beam, from predefined templates or custom pipelines, across managed workers | Normalize an identified collection of source records into a versioned analytical dataset, retaining rejected records and transformation evidence | How work is partitioned, what happens to malformed records, how retries affect the output, and when the dataset is complete enough for its consumer. For streams, late-arriving data is part of the contract: "we have processed everything received so far" is not "the reporting period is complete". | Every input record is accounted for as transformed or rejected, a retried step leaves one output, and the dataset states its completeness |
| BigQuery | Analytical computation close to the analytical data | Compare financial periods across an identified company cohort and return a bounded analytical result for the review | The admitted query or query template, its parameters, the dataset scope, the freshness basis, the resource constraints and the result's identity | Useful, correct query performance under the intended workload. Query completion alone is not the measure. |
| Managed Service for Apache Spark | Spark batch workloads and interactive sessions with no cluster to provision: PySpark, Spark SQL, Java or Scala | Preserve a valuable Spark transformation or library an enterprise already has | The existing processing responsibility is qualified and invoked. It is not rewritten solely to standardize the tooling around it. | The existing transformation's output meets its contract when invoked through the declared boundary |

Rules across the vertical:

- **The authoring boundary is preserved.** Using a managed service does not make arbitrary pipeline
  code declarative authority. An admitted template or an existing provider is looked for first. A
  custom Beam pipeline is treated as a qualified provider implementation, or as a projected artifact,
  under the rules that apply to those. It is not embedded as an exception.
- **A model is never given unrestricted SQL** because the analytical service accepts SQL.
- **The aggregate goes where the data is.** Reading every underlying record into a service on GKE is
  compared with running the aggregate in the analytical engine.
- **The trade-off is stated:** analytical compute and data movement, plus the work of maintaining
  the analytical dataset.
- **The first source is an application dataset.** Replicating from the estate database or the
  identity database is a new access to an authority store. That is an explicit decision by its
  owner, recorded before anything changes
  ([kinds of change](implementation-plan.md#kinds-of-change)).

**Taken up when** the user's request grows from one company to a cohort or a history. It belongs to
the fourth stage.

## 7. AI and retrieval

Model inference, embeddings and vector search, and Document AI. **Which bounded cognitive or
retrieval operation do we need?**

Google now documents the Vertex AI family under Gemini Enterprise Agent Platform. That grouping does
not require adopting Google's agent runtime as the owner of SideFX execution.

**What the estate declares today.**

- **Model inference.** `ask-model` asks the selected model provider one governed request. The estate
  resolves the provider from declared rows, by the role's model selection, and `http-exchange` sends
  the request with that provider's vault credential. The outcome names dispositions such as
  rate-limited and unavailable. The review's commentary is already such a responsibility: a governed
  model lane writes it, a second governed pass reviews it, and every calculation and mechanical
  writing rule is validated deterministically.
- **Retrieval.** `retrieve-sidefx-semantic-candidates` returns a channel-attributed candidate set
  that claims no truth. `ground-sidefx-semantic-query-results` resolves candidates against admitted
  authority and attributable evidence, or abstains.

| Operation | The bounded responsibility | The rule | How it would enter |
| --- | --- | --- | --- |
| Model inference | "Produce a candidate executive narrative from these admitted facts, within this output contract." | The model supplies inference. The declared path decides what may execute and whether the returned result is admissible. Models are compared on the same evaluation cases: grounding quality, schema adherence, latency, cost and failure behavior. | A declared model-provider row and a selection for the role, behind `ask-model` |
| Embeddings and vector search | Indexing: authorized documents → bounded chunks → embedding generation → indexed vectors and metadata. Querying: user question → compatible query embedding → candidate retrieval → authorization and identity checks → source content → grounded use. | Similarity is candidate discovery. Exact identity, applicable authority and source evidence determine what a candidate may support. A vector index does not turn natural language into trustworthy knowledge. | One more admitted retrieval channel, ahead of the declared grounding |
| Document AI | Extract candidate fields from a source statement before normalization | Each field keeps its source location and the processor's identity, and passes the relevant checks. A successfully processed document is not proof that every extracted field is correct. | The extraction step that statements supplied as documents need |

A model platform that accepts a key is reached with the vault credential the exchange already
injects. One that requires a Google access token needs the Google identity for exchanges that the
[first plan](first-plan-2026-11-11.md) deferred. Which applies is confirmed when this is taken up.

**First experiment.** Evaluate one bounded document type, or one model responsibility, against
retained examples, including ambiguous and incomplete inputs.

**Taken up when** a finding points at the commentary, a pilot user supplies a statement as a
document, or a journey needs retrieval over a corpus. It is its own track beside the stages.

## 8. Operations and delivery

Cloud Observability, Cloud Monitoring, Artifact Registry, Cloud Build and Cloud Deploy. **How do we
operate these realizations and improve them without losing attribution?**

### Two views

| View | Answers | Built from |
| --- | --- | --- |
| Execution explanation | Where an operation spent its time and why it failed | Detailed diagnostic evidence |
| Service accounting | Whether the user's request reached its promised outcome | Retained request and outcome records, with clear populations and deadlines |

Managed OpenTelemetry for GKE collects an instrumented workload's traces, logs and metrics into
Google Cloud Observability, and Cloud Monitoring supports custom service-level indicators. SideFX
connects the two views and keeps them distinct.

**The exercise** is to follow one failed or delayed request from the condition the consumer saw to
the provider attempt responsible.

**In the MVP.** Yes: [observation](realization.md#observation) and the
[service-level evaluation](implementation-plan.md#from-records-to-a-decision).

### Packaging and changing providers

| Service | Responsibility | In the MVP |
| --- | --- | --- |
| Artifact Registry | Stores container images and other software artifacts | Yes. It holds the provider's image, addressed by digest. |
| Cloud Build | Executes build steps | No. GitHub Actions builds. |
| Cloud Deploy | Promotes releases through defined target environments | No. The workflow releases. |

- **Cloud Build and Cloud Deploy are not introduced to make the process "more GCP".** The delivery
  machinery already in use is kept. A Google service is added where it supplies a responsibility the
  workflow lacks, and that responsibility is named first.
- **GitHub Actions authenticates through Workload Identity Federation,** which extends the OIDC
  practice already in use here across clouds.
- **The experiment is the same whatever the runner:**

> The artifact tested is the artifact deployed; the applied configuration is attributable; and the
> resulting capability still meets its acceptance contract.

- **A declaration-only capability change stays distinguishable** from a provider-image release and
  from an infrastructure release.

**In the MVP.** Yes: [environment and delivery](realization.md#environment-and-delivery).

## Sources

| Fact | Source | Checked on 2026-11-11 |
| --- | --- | --- |
| Cloud Run offers services, jobs and worker pools. | [What is Cloud Run](https://docs.cloud.google.com/run/docs/overview/what-is-cloud-run) | Yes |
| Horizontal Pod autoscaling changes the number of Pods on resource, custom or external metrics, and does not change the number of nodes. | [Horizontal Pod autoscaling](https://docs.cloud.google.com/kubernetes-engine/docs/concepts/horizontalpodautoscaler) | Yes |
| Autopilot manages nodes, scaling and security configuration. Specific workloads can run in Autopilot mode in Standard clusters by selecting an Autopilot ComputeClass. | [Autopilot overview](https://docs.cloud.google.com/kubernetes-engine/docs/concepts/autopilot-overview) | Yes |
| Google recommends considering serverless first, and Autopilot where a workload is less suitable for it. | [Select a managed container runtime environment](https://docs.cloud.google.com/architecture/select-managed-container-runtime-environment) | Yes |
| Batch schedules, queues and executes batch workloads, provisions the resources, and can run a job's tasks in parallel. | [Get started with Batch](https://docs.cloud.google.com/batch/docs/get-started) | Yes |
| API Gateway provides secure access to services through a REST API defined as an OpenAPI specification, and the backend can change without affecting the public API. | [About API Gateway](https://docs.cloud.google.com/api-gateway/docs/about-api-gateway) | Yes |
| Private Service Connect: endpoints are internal addresses in a consumer VPC network, published services live in the producer's network, and traffic remains within Google Cloud. | [Private Service Connect](https://docs.cloud.google.com/vpc/docs/private-service-connect) | Yes |
| Pub/Sub uses implicit invocation and Cloud Tasks explicit invocation. Scheduled delivery, explicit rate limits, task deduplication and management of individual tasks are Cloud Tasks features. | [Choose Cloud Tasks or Pub/Sub](https://docs.cloud.google.com/tasks/docs/comp-pub-sub) | Yes |
| Exactly-once delivery applies to pull subscriptions, within a cloud region, by Pub/Sub's message identifier. Publish-side duplicates are outside it. | [Exactly-once delivery](https://docs.cloud.google.com/pubsub/docs/exactly-once-delivery) | Yes |
| Cloud Storage writes with `ifGenerationMatch=0` only when no live object has that name. A failed precondition is 412. | [Request preconditions](https://docs.cloud.google.com/storage/docs/request-preconditions) | Yes |
| Memorystore for Valkey supports cluster mode enabled and cluster mode disabled. | [Memorystore for Valkey overview](https://docs.cloud.google.com/memorystore/docs/valkey/product-overview) | Yes |
| Cloud SQL is a managed service for MySQL, PostgreSQL and SQL Server that handles backups, high availability, maintenance and monitoring. | [Cloud SQL for SQL Server](https://docs.cloud.google.com/sql/docs/sqlserver/introduction) | Yes |
| Spanner does not run user code in the database, so stored procedures and triggers move into the application, and its SQL syntax may differ from the source database's. | [Migrate your application to Spanner](https://docs.cloud.google.com/spanner/docs/application-migration) | Yes |
| Datastream is a change data capture and replication service. Its sources include SQL Server, and its destinations include BigQuery and Cloud Storage. | [Datastream overview](https://docs.cloud.google.com/datastream/docs/overview) | Yes |
| Managed Service for Apache Spark serverless runs PySpark, Spark SQL, Spark R and Java or Scala batch workloads. | [Serverless overview](https://docs.cloud.google.com/managed-spark/docs/serverless-overview) | Yes |
| Vertex AI products are renamed under Gemini Enterprise Agent Platform. | [Vertex AI name changes](https://docs.cloud.google.com/gemini-enterprise-agent-platform/vertex-ai-name-changes) | Yes |
| AlloyDB's read pools and columnar engine; Spanner's external consistency and key hotspots; Bigtable's fit; Dataflow and Apache Beam; BigQuery's federated sources; vector search and embeddings; Document AI processors; the roles of Artifact Registry, Cloud Build and Cloud Deploy; Apigee proxies, quota, spike arrest and server-sent events; signed URLs. | The links in the [reporting journey](gcp-integration-reporting-journey.md) and the [MVP strategy](gcp-integration-mvp.md) | No. Cited by the directions; confirm each when its vertical is taken up. |
| What the estate declares for each vertical. | The [catalogue baseline](catalogue-baseline-2026-11-11.json), from published reads on 2026-11-11 that admitted no run | Yes |
