# GCP integration: how the MVP is realized

**Status:** proposal, 2026-11-11, written with the fourth revision of the
[implementation plan](implementation-plan.md). Nothing in it is declared, provisioned or qualified
yet. [`docs/sla/`](../sla/README.md) governs.

The plan says what the MVP has to make dependable. This document says how the MVP is realized today.
Everything here may change, provided the plan's invariants and service expectations still hold.

> SideFX defines the service's meaning. Google Cloud helps realize and observe it. The end-to-end
> evidence determines whether the promise held.

## Where Google Cloud sits

The product has five architecture components and no others
([product contract](../sla/product-contract.md#architecture-components-and-vocabulary)).

| Component | Its part |
| --- | --- |
| Estate database | Declares everything that carries meaning: the journey's route and contracts, the provider's connection, admission and scenarios, the service-level evaluation, and every candidate revision. |
| Identity database | Owns identity, the runs and the evidence, including the conversation and the user's feedback. |
| Runtime kernel | Runs the declared capabilities and reaches the provider through the exchange it already has. It gains no mechanic. |
| API host | Admits the requests and projects the runs, events, results and the page. |
| SFX platform | Submits the requests and shows the published results with the primitives it has today. It holds no Google credential and no Google client library. |

Google Cloud is a provider environment. It is not a sixth component, and it owns no meaning. To the
estate, a provider on GKE is an outside service whose connection, admission and required behavior the
estate declares.

## What each Google Cloud service is for

GKE gives execution variability. Observability makes its consequences visible. Monitoring evaluates
the service promise. Apigee protects consumer independence. Storage and caching support continuity
and access. SideFX keeps those mechanisms connected to the intended outcome.

| Service | The freedom or constraint it addresses | Expected benefit | Burden accepted | Decision test | In the MVP |
| --- | --- | --- | --- | --- | --- |
| GKE | A bounded provider whose resources, deployment, recovery and operation can be exercised independently of the consumer and of the capability's meaning | Isolate and tune a necessary operation, qualify new releases, and investigate it under realistic demand | Kubernetes configuration, deployment management, capacity decisions and operational responsibility | Does the provider use the control or isolation we pay for, or is GKE a deliberate learning investment? | Yes |
| OpenTelemetry and Cloud Observability | Evidence of which responsibility constrains the experience, before anything is changed | Tell a slow provider from a slow dependency, a delayed publication or a misleading consumer state | Instrumentation, telemetry volume, retention cost and privacy controls | Can we explain a real delay or failure well enough to change the right layer? | Yes |
| Cloud Monitoring | One stable definition of success to compare changes against | Judge releases and operating changes against user-facing obligations, not response codes or healthy pods | Denominator discipline, deadline handling, export reconciliation and ownership of breach responses | Can a stuck, failed, late or inaccessible result still be counted honestly? | Yes |
| Apigee | Consumers depend on the published contract, not on the backend's topology | Manage consumer access and traffic while the backend changes behind the interface | Another request boundary, another configuration surface, another dependency to operate and diagnose | Is there a concrete managed-API requirement that the current boundary does not meet? | No |
| Cloud Storage | The user retrieves the particular result that was delivered, within its retention and access terms | Durable retrieval of artifacts | Retention and deletion obligations, another access path, reconciliation | Does continuity need storage that the estate does not already give? | No |
| Memorystore | An already correct, authorized read becomes faster without changing its meaning | Lower latency or less repeated work for selected reads | Freshness, eviction and failure handling | Does a measured read matter to a named user? | No |

**GKE is partly a learning investment, and the plan says so.** Google recommends considering a
serverless runtime first, and a stateless renderer would fit one. The MVP uses GKE because operating
GKE is an objective of this program in its own right, alongside the controls the MVP exercises:
resources, replicas, probes and release. Both are defensible. They are different justifications.

## What the estate already declares

The live catalogue held 836 entries on 2026-11-11. None targets Google Cloud, Kubernetes or Helm, and
none has to: the estate reaches the provider through its endpoint. A catalogue entry shows that a
capability is declared at a digest. It is not evidence that the capability passes today.

| Need | Declared today | What it gives |
| --- | --- | --- |
| The review and its page | `generate-executive-financial-report`, `render-markdown-html-page`, `python-markdown-page-operation` | Described in the [plan](implementation-plan.md#what-the-estate-already-has-for-it) |
| Connect an outside provider | `inspect-provider-surface`, `connect-mcp-server` | Probes an MCP server over Streamable HTTP and declares one connection: the endpoint, the exchange, the credential reference, the server's name and version, and every tool with its input schema and that schema's digest. A new server is a connection row, not new code. |
| Call it | `call-mcp-tool` | One capability calls any connected server's tool. The outcome `mcp-tool-result.v1` is `ANSWERED` or one of seven named failures, with the request, response and structured-content digests. |
| Qualify it against its contract | `verify-provider-scenario` | Runs one declared scenario, evaluates each condition, and declares a verification with its verdict, checks and evidence. Each run is a new definition, so the definitions are its history. |
| Admit and publish it | An approved flight plan that declares the admission; `publish-provider-pages`, `search-provider-registry` | Admission is a recorded owner decision. |
| Reach it with a stored credential | `http-exchange`, `store-credential`, `read-credential-non-disclosure` | The credential is named by reference and opened inside the exchange. Its value never enters the run input or result. |
| Carry a governed change | `compile-capability-dsl` or `draft-capability-from-spec`; `plan-capability-flight`, `review-flight-plan`, `approve-flight-plan`, `fly-flight-plan`, `read-flight-closure`; `apply-declared-change`, `read-declared-capability-document` | The proven chain: candidate, review, approval, declared write, readback, closure, then a first call. |
| Read runs for evaluation | The identity database's declared run readers | The retained request and outcome records. |

## What is new

| New | What it is | Where it lives |
| --- | --- | --- |
| The route, `prepare-executive-financial-review` | A composition of existing capabilities with one outcome contract, offered to OV3 with its inquiry examples | Estate, through the authoring chain |
| A revision of `python-markdown-page-operation` | A composition change. Its one step calls the admitted connection's tool through `call-mcp-tool`. Its outcome contract and `render-markdown-html-page` do not change. | Estate, through the authoring chain |
| The provider's registry rows | A listing, a surface, a connection, the declared scenarios and an admission | Estate declarations |
| `record-review-feedback` | Retains a person's feedback against the run and the result's digest, through an existing identity writer | Estate, through the authoring chain |
| `evaluate-review-service-levels` | A read-only capability that classifies each logical request once for each objective, from retained records | Estate, through the authoring chain |
| The provider service, its delivery, the metric export and the Cloud Monitoring objectives | An MCP server on GKE; OpenTofu configuration; a Helm chart; GitHub Actions workflows | The provider's repository |

## The provider operation

The preferred experience allows normalization or report rendering. The MVP takes rendering.

| Candidate | Why |
| --- | --- |
| Report rendering: `python-markdown-page-operation` | One bounded mechanic with package dependencies. It gives a visible result and leaves the analysis contract intact. It has one port, one provider and one consuming capability to leave untouched. **Chosen.** |
| Normalization: `normalize-financial-position` | It is declared estate logic: supplier order, fallback and the reference's ratios. A transformation is not moved out of the estate to create a network hop. As a provider it would need its own invariants: units, currency, reporting periods, source attribution, and the difference between a missing value and zero. |

The provider's responsibility is narrow: **render the admitted report according to the selected
presentation contract.** It does not decide which company to analyze, whether the caller is entitled
to the analysis, which conclusions to draw, or whether the user's request is fulfilled.

### The boundary

| Element | What it carries |
| --- | --- |
| Input | The retained report itself, bounded by the declared maximum size; its content digest; the presentation profile's revision; and the operation's context |
| Execution limits | One input format and one output format under the approved profile; a maximum input size; the container's resource limits; a deadline no longer than the capability's 80 seconds |
| Result | The rendered page, its content digest, any rendering findings, the provider release that produced it, and its trace reference |
| Acceptance | The required content and source references survived rendering. The page satisfies the presentation profile. The delivery path can serve it to the user. |

The provider receives the report and not a reference to it, so it holds no access to retained
content. A content digest establishes which bytes were produced. It does not show that the report is
accurate or that its presentation is usable. Those are separate acceptance questions.

### What may vary

The renderer's image, its resources, its replica count, the supported presentation profile and its
implementation may all change, under the same contract. What may not change is stated once:

> The provider may change, but it must not silently change the meaning of the report or the
> conditions under which we call it delivered.

| Hypothesis | First move |
| --- | --- |
| "Large reports need a different resource allocation." | Change the execution profile inside the operating envelope, and compare the same workload class. |
| "Users need a concise mobile view." | Change the presentation declaration first, if the existing renderer and consumer can express it. Do not rebuild the provider. |
| "A new renderer is faster." | Qualify it against the same required content and presentation conditions before admitting it. |

## The route

The journey gets one declared route, composed from what exists. A fixed promise needs fixed
structure, so no model chooses these steps.

```text
prepare-executive-financial-review
  gather and prepare  -> generate-executive-financial-report   the review in Markdown, retained by digest
  render the page     -> render-markdown-html-page             the page, published and verified
                            -> python-markdown-page-operation  rendering and readback, on the provider on GKE
  check the delivery  -> the page reads back with the expected digest under the user's own access
  return              -> the review's identities and its basis
```

### The delivery sequence

Each step has its own observable result. `render-markdown-html-page` already runs its work as
separate retained phases: source, render, publication, read-back and verification.

| Step | Observable result |
| --- | --- |
| Render | The provider's answer: the page's digest, its findings and the release |
| Retain the page | The retained page at that digest |
| Verify retrieval and identity | The page reads back with that digest |
| Persist the result reference and the outcome | The route's outcome, with the review's identities and basis |
| Publish fulfillment | `DELIVERED`, and the fulfillment verification for a request that came through OV3 |

If the page is retained but the outcome is not persisted, there is an unlinked artifact. It is
reconciled, and it is not evidence that the user's request was fulfilled.

### The outcome

| `status` | Kind | Meaning |
| --- | --- | --- |
| `DELIVERED` | Success | The review is generated, its page is rendered, and the delivery is verified. The outcome carries the Markdown and page digests and the basis: the route and capability revisions, the provider release, the presentation profile, the sources and the run. |
| `PARTIAL` | Failure | A page is delivered without the required commentary. It is labeled partial and never counted as fulfilled. |
| `NO_EVIDENCE` | Failure | No approved source gave the evidence the review needs. |
| `NOT_DELIVERED` | Failure | The review exists but its page was not rendered or not verified. The outcome names what exists and the next action. |
| A named refusal | Refusal | The company was not identified, or the request is outside the service profile. |

### Declared recovery behavior

Proposed. Demonstration 1's first evidence establishes what each operation does on a repeat today.

| Operation | After an interruption | Why |
| --- | --- | --- |
| Admission | The retried submission returns the original run. | The admission key identifies the request |
| The provider's render | Repeated. The same report and profile give the same bytes. | It has no effect beyond its answer |
| Retaining the page | Repeated. The same bytes are one page, not two. | The digest is the identity |
| Generating the review | Not repeated. Recovery continues from the retained Markdown. | A second generation is a new effect and a different text |
| Anything whose identity cannot be established | Left uncertain and reconciled before any repeat | A retry must not create a second effect |

The user never sees an unexplained new report, a false failure or a second notification. The physical
worker is replaceable. The user's request is continuous.

## The provider service

- **Protocol.** MCP over Streamable HTTP, answering each request with one JSON response and keeping
  no session. It rejects a request that does not carry the bearer credential.
- **Contract.** One tool whose input and answer are the contracts of
  `python-markdown-page-operation`. The image carries the package closure the capability declares
  and reports that closure's digest. The same Markdown gives byte-identical HTML.
- **Failure behavior.** A bad input returns the same named finding the declared provider returns. The
  same interface does not make two providers equivalent, so the scenarios test a failure as well as
  the baseline.
- **Release identity.** The provider is deployed by image digest and reports that digest in every
  answer, so the run's retained evidence names the release that performed the operation.
- **Trace reference.** Every answer carries the provider's trace and span identifiers, so the
  retained attempt names its own cloud trace.
- **Telemetry.** OpenTelemetry from the first release, over OTLP to the in-cluster collector, and
  from there to Cloud Trace, Cloud Logging and Cloud Monitoring.
- **Health.** Kubernetes probes keep an unready workload out of traffic and restart an unhealthy one.
  They say nothing about the outcome of a request.
- **Operating envelope.** Declared limits for replicas, CPU, memory, deadline, input size and
  concurrency. An adjustment inside the envelope is operational control. A change to the envelope is
  reviewed as a provider release. The replica count is fixed for the MVP; autoscaling is an
  experiment for after it, on evidence.

## Where data and work sit

Database-native capability does not mean every dataset passes through the orchestration path, every
record becomes a remote call, or every intermediate value becomes a telemetry event. Four
responsibilities are kept apart. They are not four new components.

| Responsibility | What it preserves | Where it sits |
| --- | --- | --- |
| Capability authority | What may execute, under which contracts and revisions | Estate database |
| Request and execution state | What work was admitted, its progress, attempts and outcome | Identity database |
| Domain data and artifacts | The inputs, the transformations and the delivered outputs, which can be large | Near their source: the estate's own statements and retained artifacts |
| Operational telemetry | Selected observations that explain resource use, latency and failure | Google Cloud |

- **Heavy work stays near its data.** The selection and analysis run where the source data is. The
  provider receives one bounded report. Raw datasets do not cross clouds.
- **Semantic portability is not cheap data movement.** Each call's request and response sizes are
  recorded, so placement is judged on what actually moved.
- **A narrow responsibility does not mean tiny data.** A later provider that works on a dataset
  states its identity, scope, limits, checkpoint behavior and result evidence, and processes it in
  bounded batches. It does not become one remote call per record.
- **Scaling is judged with what surrounds it.** More replicas help only when rendering is the
  constraint, so worker scaling is evaluated with admission limits, downstream capacity and bounded
  retries. Demonstration 2's demand disturbance asks whether useful completed work rises while
  protected operations stay responsive.
- **Interactive work is protected from intensive work,** with the smallest mechanism first: the
  route's concurrency and the provider's resources. The accepted trade is less peak throughput for
  dependable observation and retrieval.
- **Evidence is scaled deliberately.** Exact artifacts are kept where correctness needs them,
  references replace duplicated payloads, metric dimensions are bounded, and access and retention
  are explicit. The aim is enough attributable evidence to establish the outcome, investigate a
  failure and support the next decision.

## Environment and delivery

- **One environment for the MVP,** `pilot`: one Google Cloud project, GKE Autopilot in `us-east4`,
  one Artifact Registry repository. A second environment arrives with the first provider revision.
- **Endpoint.** A GKE Gateway with a Google-managed certificate on a hostname the owner controls.
- **Cost.** Current prices are recorded before anything is provisioned, and a budget alert is part of
  the owner bootstrap.
- **Delivery** extends the release discipline already in use here: GitHub Actions, OIDC, immutable
  artifacts, acceptance and restoration.

| Step | What it does | What it shows |
| --- | --- | --- |
| Plan and apply infrastructure | `tofu plan` to a saved plan; after approval, exactly that plan is applied | The admitted change is the one applied |
| Build and test | Builds the image, runs the contract tests against the baseline, pushes by digest | The tested artifact has one identity |
| Release | Deploys that digest with Helm | Environment-specific configuration is explicit |
| Accept | Runs `verify-provider-scenario` for every declared scenario, and checks that the answering release is the deployed digest | The contract holds |
| Restore | On a failed acceptance, restores the previous release and records it | Recovery is observable |

| Caller | Target | Credential | Where it is held |
| --- | --- | --- | --- |
| Runtime kernel, through `call-mcp-tool` and `http-exchange` | The provider's endpoint | One bearer credential, named by reference | The vault, through `store-credential`. The provider checks it against a copy in Secret Manager. |
| Delivery workflow | Artifact Registry, GKE, Cloud Monitoring and the environment's resources | Workload Identity Federation with GitHub's OIDC token. No key exists. | Nowhere |
| Delivery workflow | The API host, for the acceptance step and the metric export | The machine credential the installed CLI supports | A GitHub environment secret |
| SFX platform | The API host only | The `sfx login` session | The operating system's protected store |

Rules:

1. Secrets enter the estate only through `store-credential`.
2. The workflow holds no long-lived Google credential. Federation admits only this organization and
   the provider's repository.
3. OpenTofu configuration declares nothing that bears a secret, because `tofu show -json` returns
   sensitive values in plain text.
4. Telemetry carries identifiers, bounded classifications, timings and references to protected
   evidence. It never carries credentials, source data or the report's contents.
5. Non-disclosure is proven by a sentinel sweep, following `read-credential-non-disclosure`.

One owner bootstrap precedes the environment: the project, billing and a budget alert; the workload
identity pool and the delivery identity's roles; the state bucket; and the bearer credential, placed
once in the vault and in Secret Manager.

## Observing and evaluating

### Semantic and physical execution

| Link | Retained as |
| --- | --- |
| User request → SideFX run | The run identifier returned at admission |
| Run → declared operation | The operation's execution in the run's trace |
| Operation → provider attempt | The exchange of that call, with its request digest and the time it was observed. A retry is a new attempt of the same operation. |
| Attempt → provider release and workload | The image digest and workload identity in the answer |
| Attempt → trace and span | The trace and span identifiers in the answer. When no answer was retained, the request digest and the time locate them. |
| Attempt → result or failure evidence | The answer, or the call's named failure |

A run identifier and a trace identifier are not interchangeable. A long request can span several
traces, and a retry has its own. Telemetry is joined by an identifier, never by time alone. If the
exchange can carry a trace context header, the estate starts the trace and the provider continues it.

### Why the user waited

| Observation | What it suggests investigating |
| --- | --- |
| Most of the time passed before the renderer began | Admission, scheduling, dependency waits or execution capacity |
| Most of the time passed inside the renderer | Input size, rendering mechanics, resource pressure or a provider regression |
| The page was ready, but the user still saw it as working | Result publication, event delivery, consumer state or presentation |

These are hypotheses to investigate, not conclusions from one metric. They lead to different changes:
more renderer CPU does not fix a consumer that never updates its displayed status.

The inspection has three steps: select a delayed operation in the run, inspect its provider attempt,
then inspect the corresponding cloud execution. Explorer gives the first two. An operator takes the
third in Google Cloud, with the trace reference from the second. The user-facing status and the
operator's diagnostics describe the same execution at different levels of detail.

### Where each signal originates

Managed collection does not invent instrumentation. A generic HTTP span shows only that a call took
some seconds.

| What we need to know | Where it comes from |
| --- | --- |
| Which declared obligation the call served | The run's trace: the operation that made the call |
| Whether the required sections survived | The provider's rendering findings and the acceptance check |
| Whether the result was made available | The route's delivery verification |
| Whether the user could understand it | The user's feedback |
| How long the provider took, and on what | The provider's own spans and metrics |

Managed OpenTelemetry for GKE collects from an instrumented workload. Where filtering or control at
the collector is needed, the Google-built collector replaces it.

### Evaluating the objectives

The [plan](implementation-plan.md#from-records-to-a-decision) fixes the path from retained records
to a decision. Its realization:

- **The evaluation** is `evaluate-review-service-levels`. It reads retained records, applies one
  declared revision of the objectives, and returns each logical request's classification by run
  identifier with the aggregate counts: eligible, good, late, failed, unresolved and pending.
- **The export** is a scheduled workflow. It reads the evaluation for a closed window, writes
  cumulative good and total counters, and keeps a checkpoint of the last window it exported, so a
  restart exports nothing twice. On each run it compares its totals with the evaluation's.
- **Cloud Monitoring** evaluates each objective as a ratio of good to total events, with a fast-burn
  and a slow-burn alert that reach the responsible owner.
- **The provider's own availability and latency** are a separate objective from its request metrics.
  They explain the journey's objectives. They do not replace them.

## After the MVP

### A provider evolves independently

A compatible provider revision, built once, released to a second environment, accepted there, then
promoted by the same digest to `pilot`. Compatible means the baseline holds. The route, its consumers
and every platform build stay as they are. A workflow from another repository is refused, and a
release made to fail its acceptance is restored. This is where the hypotheses about resources and a
faster renderer are tested.

### More realizations and providers

- **A second language.** The same tool contract realized in another kernel language, connected as
  its own row and qualified by the same scenarios. The input schema digests and the answers' digests
  have to match. TypeScript, Python and C# all have official MCP SDKs.
- **The next comparable provider,** to measure whether the path got cheaper. The candidates are
  existing one-port capabilities: the C# parser behind `parse-csharp-source`, the Python parser
  behind `parse-python-source`, and the PDF page operation behind `render-owned-pdf-html-page`.
- **Statements supplied as documents.** The input variation the journey's wording allows. It needs a
  statement extraction step.

### The managed API

Apigee's responsibility would be to expose and protect the published API without taking ownership of
SideFX's capability meaning. The API host owns the declared API, so taking this is its decision. It
does not need to be present on day one because it belongs in the eventual integration.

- **Admission, observation and retrieval** are evaluated separately, with separate capacity
  allowances. A quota controls use over a period, and a spike arrest limits bursts. During a surge of
  submissions, new reports may be declined within the service contract while existing users can still
  learn whether their accepted requests completed.
- **A refusal keeps the API's defined meaning.** A timeout after a submission is not proof that no
  request exists. The consumer uses the established lookup or the idempotent retry.
- **Streaming through it is transport, not history.** After an interrupted stream the consumer
  recovers the authoritative state or resumes from a supported cursor, recognizes gaps, and never
  treats a repeated event as a command to execute.
- **The acceptance experiment.** Submit a report, change a compatible backend release, interrupt the
  client's observation connection and reconnect. The consumer still finds the original request, its
  actual execution lineage and its result. Nothing is reinterpreted under a newer capability
  revision.
- **The consumer-side check needs no client change.** The installed CLI already accepts `--endpoint`.

### Storage and caching

These solve two different problems. Storage answers "will my result still be there when I return?"
Caching answers "can I reach it faster without changing what it means or who may see it?"

**Cloud Storage** retains the particular result the user received, bound to its exact bytes, the
report's revision, the rendering profile and the originating run. The identity database stays the
owner of evidence, and the object is a copy named by reference.

- A write uses the precondition `ifGenerationMatch=0`. A precondition failure is not proof that the
  existing object holds the expected bytes, so identity is still verified.
- Access stays behind the published boundary. A signed link gives its access to anyone who holds it,
  so issuing one is an explicit decision about issuance, lifetime, disclosure and revocation.

**Memorystore** accelerates an authorized read. It does not create another truth.

- A cache hit can satisfy a data lookup. It cannot replace the authorization decision. A user whose
  permission was revoked does not keep receiving the report because its bytes are cached.
- A cache miss retrieves the retained result. It never reruns the analysis and presents the new
  output as the old report.
- An immutable completed result and a mutable status view are separate cases. The second needs its
  own timestamp and freshness rule.
- The proposed key inputs are the tenant scope, the result digest, the presentation revision and the
  applicable redaction variant.
- The tests are a hit, a miss, an eviction, an unavailable cache and an authorization change. The
  fallback is bounded, so a failed cache does not send every request to a constrained database.
- The measure is improved authorized retrieval, not the hit rate.

### Deferred designs from the first plan

The [first plan](first-plan-2026-11-11.md) holds three designs that wait for their triggers: a
Kubernetes-level diagnostic assessment of the workload, a Google identity for exchanges so that the
estate can read telemetry itself, and infrastructure and release as estate capabilities.

## Change independence

The MVP is estate declarations, identity data and the releases of an outside provider. No
component's build changes, which is what the product objective counts.

These would be implementation changes. Each is named here so that it is counted if it happens.

| Change | Component | In this plan |
| --- | --- | --- |
| A new interaction, if one of the six moments cannot be expressed with the supported primitives, or a link from a run out to Google Cloud | SFX platform | Not planned. Qualify against the [primitive inventory](../sla/primitive-inventory.v1.json) first, under [change admission](../sla/change-admission.md). |
| Promoting Content to `main` and binding it to the content delivery boundary | SFX platform and API host | Separate work under that boundary. The pilot uses Content as deployed. |
| Publishing the declared API through Apigee | API host | After the MVP, and the API host's decision |

A unit that finds no declaration can realize what it needs records that with the four elements the
authoring SLA requires under [blocker classification](../sla/authoring-sla.md#blocker-classification),
before any implementation work is claimed in a component.

## This repository's part

- This folder: the plan, this document, the baseline, a dated record for each demonstration, and the
  pilot agreement while it is a proposal.
- `tools/gcp-integration/`, created when Demonstration 1 starts and following
  [capability composition](../../tools/capability-composition/README.md): the estate-side sources.
  These are the contract baseline, the route, feedback and evaluation declarations, the scenario
  declarations, the candidate revisions, the generated live inputs and the owner's runbook.
- The consumer's check: the journey in the hosted browser and from the installed CLI, with no
  platform change.
- The provider's source, its chart, its infrastructure configuration and its workflows are not in
  this repository. This repository is the consumer.
- It never holds a database client, a connection string, a Google credential or a Google client
  library in a shipped surface. Nothing in the browser, the desktop or the CLI names one of these
  capabilities.

## Decision ledger

The ledger follows the [decision rubric](19-sidefx-architecture-decision-rubric.md). A consequential
choice carries its full rationale. A routine one has a row. "Agent proposal" marks a choice that no
governing text or owner instruction decides.

### Consequential choices

Each answers the same questions: what user obligation motivates it, what must stay invariant, what
may vary, what the simplest alternative is, what benefit is expected, what burden is accepted, and
what observation would make us reconsider.

**Realize report rendering as a provider on GKE.** Agent proposal within the owner's direction.

- *Purpose:* deliver a verified review while exercising rendering capacity, release and recovery
  independently.
- *Invariant:* the requested report's identity, its required content, its source references,
  authorization and the meaning of fulfillment.
- *Permitted variation:* a qualified renderer release, a supported presentation profile, and
  resources inside the operating envelope.
- *Alternative considered:* keep rendering in the runtime kernel, where it already works; or a
  simpler managed runtime, which Google recommends considering first.
- *Expected benefit:* independent execution tuning and qualification, and the GKE operating
  experience this program intends.
- *Accepted burden:* a network boundary, deployment and identity configuration, operational
  monitoring and data-transfer cost.
- *Evidence sought:* end-to-end delivery in Demonstration 1; controlled interruption and recovery in
  Demonstration 2; measured resource behavior in both; a compatible release change with the first
  provider revision.
- *Reconsider when:* the boundary adds latency or cost without useful isolation, control, reuse or
  learning.

**Connect the provider through the registry, as an MCP server.** Agent proposal.

- *Purpose:* reach, admit and qualify the provider with what the estate already declares.
- *Invariant:* the tool's contract, the admission, and the verdicts of the declared scenarios.
- *Permitted variation:* the provider's implementation, language and location, and further
  realizations as further connection rows.
- *Alternative considered:* a plain HTTP interface composed over `http-exchange`, with its own
  planning and reading statements.
- *Expected benefit:* no new estate capability for connection, calling, verification or publication.
- *Accepted burden:* the provider implements the protocol, and a page travels inside a protocol
  message.
- *Evidence sought:* the connection is `DECLARED`, the scenarios verify `PASS`, and the journey's page
  is delivered through it.
- *Reconsider when:* the registry cannot carry an answer the size of a page, or the protocol adds
  latency the journey cannot afford.

**Give the journey one declared route.** Agent proposal.

- *Purpose:* give the promise one outcome contract to verify, to measure and to vary behind.
- *Invariant:* the outcome's meaning. `DELIVERED` is reported only after a verified delivery.
- *Permitted variation:* the composition behind it: order, parallel work, checks and providers.
- *Alternative considered:* let OV3 choose the capabilities turn by turn for each request.
- *Expected benefit:* fixed structure that needs no model, and one population for the objectives.
- *Accepted burden:* one more declaration. A change to the journey is a revision of it.
- *Evidence sought:* Demonstration 1's exit evidence, and Demonstration 3's change landing as a
  revision with both consumers unchanged.
- *Reconsider when:* journeys multiply and a shared composition would serve them better.

**Count fulfillment from retained records, and evaluate it in Cloud Monitoring.** Owner direction.

- *Purpose:* know whether the service kept its promise, including for requests that never completed.
- *Invariant:* the definition of a good event, the cohort, and one classification per logical
  request.
- *Permitted variation:* the provisional thresholds, the alerting policy and the dashboards.
- *Alternative considered:* count from traces or HTTP responses; or keep a report with no Cloud
  Monitoring.
- *Expected benefit:* stuck, failed, late and inaccessible results are counted honestly, and releases
  are judged against a stable measure.
- *Accepted burden:* denominator discipline, deadline handling, export reconciliation and ownership
  of the breach response.
- *Evidence sought:* the evaluation reconciles with the records and with the exported totals, and a
  disturbance in Demonstration 2 appears in it.
- *Reconsider when:* keeping the export correct costs more than its alerting is worth at the pilot's
  volume. The report with counts then stands alone.

**Deliver with GitHub Actions and OIDC federation.** Owner direction.

- *Purpose:* repeatable infrastructure and provider releases, under the release discipline already
  in use.
- *Invariant:* the plan applied is the plan reviewed, the image deployed is the image tested, and
  only the provider's repository can act.
- *Permitted variation:* the workflow's steps, the environments and the promotion policy.
- *Alternative considered:* infrastructure and release as estate capabilities. The estate declares an
  OpenTofu plan and apply pair for Azure.
- *Expected benefit:* no stored Google key, and a practiced discipline.
- *Accepted burden:* delivery evidence lives in workflow records, and an infrastructure change is
  not a governed capability.
- *Evidence sought:* the digest checks, the refused outside workflow and a restored failed release.
- *Reconsider when:* an agent has to request an infrastructure or release change through a governed
  capability.

**Open the review in Content on staging.** Agent proposal.

- *Purpose:* the user reads the actual result in the primary surface.
- *Invariant:* the user reaches the page only through what the API projects, under their own
  authorization, and reading runs nothing.
- *Permitted variation:* the surface that presents it.
- *Alternative considered:* deliver a workspace file through the CLI or the desktop, which is proven
  for Markdown; or wait until Content is on `main`.
- *Expected benefit:* a working experience that exists, and no platform change.
- *Accepted burden:* it is not on `main`, its boundary work is unfinished and owned elsewhere, and
  the pilot depends on it as deployed.
- *Evidence sought:* Demonstration 1's first evidence: the page opens for the pilot user, and the
  route that served it is recorded.
- *Reconsider when:* the page cannot be opened there for the pilot user. The CLI's retrieval is then
  the delivery, and the browser shows the run.

### Other decisions

| Decision | Authority and scope | Necessary now? | Benefit and burden | Disposition and revisit trigger |
| --- | --- | --- | --- | --- |
| The plan is organized around one user journey, the loop and three demonstrations. | Owner direction (the preferred experience, the MVP strategy). | Yes. | Optimizes for a dependable experience and for learning. Provider evolution moves after the MVP. | Applied. |
| The journey is the executive financial review. | Owner direction. | Yes. | A real request with a declared capability behind it. | Applied. |
| The pilot's approved source set is the two declared statement sources. | Agent proposal, reading the journey's wording against what is declared. | Yes. The service profile needs it. | No new acquisition work. User-supplied statements wait. | Proposed. The owner confirms or names another set. |
| The primary surface is the signed-in hosted browser, and the second consumer is the installed CLI. | The owner: one primary surface and an existing second consumer. The browser is an agent proposal. | Yes. | Explorer and Content exist. | Proposed. |
| Feedback is retained through an existing identity writer. | Agent proposal. Product contract: the identity database owns evidence. | Yes. Demonstration 3 needs it. | No new writer. One small declaration. | Proposed. Confirm the writer in the first evidence. |
| Interaction evidence comes from existing read records. Nothing new is collected in the consumer. | Agent proposal. The owner: collect only what the experiment needs. | Useful. | No consumer change. Hesitation inside a page is not visible. | Proposed. Revisit if Demonstration 3 cannot find a real finding. |
| The service objectives are proposals until adopted under `docs/sla/`. | Governing rule: keep proposed targets distinct from governing requirements. | Yes. | Definitions are fixed early. Numbers move with pilot evidence. | Applied. |
| The invariants have no error budget. | Owner direction; product contract. | Yes. | A violation is an incident, not a percentage. | Applied. |
| The provider's source and delivery live in a repository separate from this one. | Agent proposal. This repository is the consumer. | Yes, before the provider is built. | Explicit service ownership. One more repository. | Proposed. The owner names the repository. |
| One Google Cloud environment for the MVP. | Agent proposal. | Yes. | The least to provision. A provider change during the pilot has nowhere to be qualified first. | Proposed. The second environment arrives with the first provider revision. |
| OpenTofu is the infrastructure tool. | The shift names Terraform or OpenTofu. The estate's own dependency is OpenTofu. | Yes. | One tool across the estate and the delivery. | Applied. |
| No sample workload. | The shift: a sample is a connectivity test, not the subject. | Yes. | The first thing deployed is the real provider. | Applied. |
| Add no SFX platform interaction. | Product contract; change admission rule 2. | Yes, as a constraint. | Keeps the delivery estate-only. | Applied. |

## Sources

| Fact | Source | Checked on 2026-11-11 |
| --- | --- | --- |
| Google recommends considering a serverless runtime first. GKE Autopilot fits an explicit Kubernetes dependency or a need for more granular control, and Kubernetes adds complexity. | [Select a managed container runtime environment](https://docs.cloud.google.com/architecture/select-managed-container-runtime-environment) | Yes |
| GitHub Actions federation: the issuer is `https://token.actions.githubusercontent.com`; an attribute condition restricting the organization is required; access is granted to a `principalSet` by repository attribute. | [Workload Identity Federation with deployment pipelines](https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines) | Yes |
| A container image digest identifies an image uniquely and immutably; a tag can move. | [About container images](https://docs.cloud.google.com/kubernetes-engine/docs/concepts/about-container-images) | Yes |
| The GKE Gateway controller realizes external Application Load Balancers; an HTTPRoute attaches a Service. | [Gateway API on GKE](https://docs.cloud.google.com/kubernetes-engine/docs/concepts/gateway-api) | Yes |
| Managed OpenTelemetry for GKE gives an in-cluster OTLP endpoint and sends traces, metrics and logs to Cloud Trace, Cloud Monitoring and Cloud Logging. Workloads must already be instrumented, and the Google-built collector is the alternative where collector-level control is needed. | [Managed OpenTelemetry for GKE](https://docs.cloud.google.com/kubernetes-engine/docs/concepts/managed-otel-gke) | Yes |
| Streamable HTTP: one endpoint; a server may answer a request with a single JSON response; a session identifier is optional. TypeScript, Python and C# have official Tier 1 SDKs. | [MCP transports](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports), [MCP SDKs](https://modelcontextprotocol.io/docs/sdk) | Yes |
| `tofu show -json` returns sensitive values in plain text. | [OpenTofu show](https://opentofu.org/docs/cli/commands/show/) | Yes |
| Cloud Storage writes with `ifGenerationMatch=0` only when no live object has that name. A failed precondition is 412. | [Request preconditions](https://docs.cloud.google.com/storage/docs/request-preconditions) | Yes |
| Horizontal scaling on resource, custom or external metrics; probes and workload health; trace context propagation and sampling; Apigee proxies, quota, spike arrest and server-sent events; signed URLs; Memorystore practices; colocating processing with data; cascading failures. | The links in the [MVP strategy](gcp-integration-mvp.md) | No. Cited by the direction; confirm each when its unit starts. |
| How a Gateway obtains a Google-managed certificate; prices. | Google's documentation and pricing pages | No. Confirm before provisioning. |
