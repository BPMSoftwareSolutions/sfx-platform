# GCP integration: implementation plan

**Status:** proposal, third revision, 2026-11-11. Nothing in it is declared, provisioned or qualified
yet. [`docs/sla/`](../sla/README.md) governs; where this document disagrees, correct this document.

**Revisions.** The owner redirected the plan twice on 2026-11-11, and this document applies both.

| Direction | What it changed |
| --- | --- |
| [The shift](gcp-integration-shift.md) | Organize the work around SideFX's real use cases. Infrastructure serves them. |
| [The preferred experience](gcp-integration-preferred-experience.md) | Make one user's experience the thing that is dependable, and prove the whole loop from need to governed improvement with a real user. |

The [first plan](first-plan-2026-11-11.md), organized by infrastructure phase, is kept as a record.
The second revision's registry route, provider design and delivery carry over here. Its proposed
subject, the C# source chain, moves to [After the MVP](#after-the-mvp).

**Kind of work:** estate database work, carried out by OV3 under the
[authoring SLA](../sla/authoring-sla.md), and one provider service on Google Cloud with its own
delivery. The MVP is designed to need no SFX platform, API host or runtime kernel implementation change.

**Basis:** the two directions above and their source documents ([README](README.md)); the live
capability catalogue on 2026-11-11, read through published reads that admit no run and kept in the
[catalogue baseline](catalogue-baseline-2026-11-11.json); and the documentation under [Sources](#sources).

## MVP objective

> Enable one real user journey through a stable consumer contract and a GCP-backed provider, under
> explicit service expectations. Retain enough execution and experience evidence to identify one
> meaningful improvement, deliver that improvement through the governed change lifecycle, and verify
> its effect without weakening the foundational invariants.

What has to be dependable is the user's experience. The deployment, the workflow, the model and the
screen are what we need freedom to improve. The plan follows one loop:

**User need → promised experience → permitted variability → supporting invariants → boundary
contracts → execution → evidence and feedback → governed improvement.**

The sections follow it. The service expectations sit beside the invariants, and each boundary
contract is shown where it is used.

## Status

| Demonstration | Shows | State |
| --- | --- | --- |
| 1. The user completes a real journey | A pilot user requests the review, follows it, opens the verified result, inspects its basis and gives feedback. One necessary provider operation runs on Google Cloud. | Not started |
| 2. The experience survives a controlled disturbance | Request identity, truthful status, effect integrity and an understandable next action hold through an interruption. | Not started |
| 3. We improve the experience from observed use | One real finding becomes a governed change that is verified and returned to the user. | Not started |
| [After the MVP](#after-the-mvp) | Provider evolution, more realizations, the managed API | Each starts on its trigger |

The three demonstrations are the MVP's exit criteria. Capability, contract and provider identifiers
that this plan introduces are proposed names. None is installed.

## 1. The user need and the promised experience

The journey is one request:

> "Prepare an executive review of this company's financial performance using these approved source
> statements."

The promise is more than a generated report:

> An authorized user can request a useful review, understand what is happening, leave and return
> without losing their work, access the result and its supporting evidence, and identify what would
> make the next review more useful.

### What the estate already has for it

| Part of the journey | Declared today | What it does |
| --- | --- | --- |
| The review | `generate-executive-financial-report` | Analyzes one company's financial position from fetched evidence and names the company. A governed model lane writes the commentary and a second governed pass reviews it. Every calculation and the mechanical writing rules are validated deterministically. The report is retained as an owned Markdown artifact. Outcome `executive-financial-report.v1`: `GENERATED`, `PARTIAL`, `NOT_RETAINED`. |
| The page | `render-markdown-html-page` | Renders a retained Markdown digest to a complete HTML page under the approved presentation profile, publishes it and verifies it independently. Its receipt binds the source, the renderer, the profile and the verified page. Outcome `markdown-page-publication.v1`: `COMPLETE`. |
| The rendering operation | `python-markdown-page-operation` | One port, `python-markdown-page-libraries-v1-port.v1`, with one provider. It runs one rendering or independent readback operation in pinned CPython, bounded to 80 seconds. Outcome `markdown-page-operation.v1`: `RENDERED`, `VERIFIED`, `FAILED`. |
| The request | OV3, `request-capability-from-objective-v3`; `verify-objective-fulfillment` | Retains the request, resolves a route, executes it and returns the actual result. Fulfillment is verified separately against the published artifact. |
| The conversation | `manage-conversation` | Principal-owned durable conversations, threads and evidence-linked checkpoints in the identity database. |
| The evidence | `read-run-evidence`, `assess-run-timing` | The retained run, and where its time went. |

Nothing declared today records a person's feedback on a result.

### The six moments

| Moment | What the user experiences | Carried by |
| --- | --- | --- |
| At submission | They understand the scope: which company, which period, which sources and what the review will contain. The request is retained and they receive its identity, or they are told why it cannot be accepted. | The route's declared promise and input contract, read through the published capability reads. Admission returns a run identifier or a named refusal. |
| While work is underway | They see meaningful state: gathering evidence, preparing the review, checking the result, or waiting for a named requirement. No percentage is invented. | Run events on the stream. Explorer follows the admitted run on its circuit, operation by operation, and the operations carry the names the estate declares. |
| When something goes wrong | They know whether the work failed, is still in progress, needs their input, or has an uncertain outcome that is being reconciled. A disconnected browser is not a failed operation. | Named outcome variants and refusals; the run's state read by identifier; stream gap signals; resuming reads the existing run. |
| At delivery | They open the actual result. Verified source facts, derived calculations, interpretation and missing information are distinguishable. | The report's own sections: inputs and sources with the evidence chain; computed tables; commentary with its model testimony; data caveats and missing inputs. The page opens in Content, and the CLI retrieves the same bytes. |
| On return | They retrieve the same request and its history. Opening the page runs nothing. | Run-scoped reads by identifier, and the conversation OV3 retains. |
| After use | They say what would make the next review more useful, and that feedback stays with the result they actually received. | New. A small declaration over an existing identity writer. |

### Two consumers

The downstream application needs versioned declarations, compatible inputs, stable status semantics,
structured results and reliable observation. The person using it needs clarity, continuity, a useful
result and confidence about what happened. A valid API response can still be a confusing experience,
so the MVP checks both.

- **The primary surface is the signed-in hosted browser.** Explorer's objective composer submits the
  request and follows the run. Content opens the page privately.
- **The second consumer is the installed CLI.** It runs the same operation, to check that acceptance,
  progress, completion and failure mean the same thing in both.

Content is live on staging from the content delivery work. It is not on `main`, and the
[content delivery boundary](../sla/content-delivery-boundary.v1.json) makes the API host accountable
for delivering it. The pilot uses it as it is deployed. Promoting it is separate work under that
boundary.

### What "approved source statements" means in the pilot

The approved source set is the statement sources the capability already declares: the fundamentals
modules of rapidapi/yahoo-finance15 first, and the Yahoo Finance statement pages as the fallback. The
report names the source of every input. Statements that a user supplies as documents are a later
input variation; that variation needs a statement extraction step that does not exist yet.

## 2. Permitted variability

We establish invariants so that these things can vary, not so that everything is frozen.

| What we want to improve or vary | What must remain dependable | The boundary that protects it |
| --- | --- | --- |
| Inputs and presentation: report detail, ordering, summary length, forms, available actions | The consumer understands the declaration. Required information is not silently omitted. An unsupported interaction is explicit. | Versioned presentation and data declarations, rendered with the [supported primitives](../sla/primitive-inventory.v1.json) |
| Capability composition: specialists, operation order, parallel work, required checks | The promised outcome and its required evidence | The route's scenario, input, outcome and fulfillment contracts |
| Models and providers: models, provider releases, execution locations | Authority, the accepted meaning of a result, provenance and quality criteria | Provider contracts and admission in the registry; model roles in the identity database |
| Delivery timing: one response, retained asynchronous work, progressive presentation | Accepted is never confused with fulfilled. Partial is never confused with complete. | The request lifecycle and the run observation contract |
| Capacity and recovery: concurrency, replicas, timeouts, retry policy | Work has an identifiable owner and outcome. A retry does not silently create another effect. | Admission, effect identity and the estate's recovery contracts |
| Data access: caching, read models, retained artifacts | Authorization, source identity, freshness and retention stay explicit | Read and artifact-access contracts |

A faster response that omits required evidence is not an improvement. It is a different and weaker
service.

**The consumer stays generic. The experience does not.** The consumer reads the authorized
declaration, renders supported primitives, collects input, submits the declared action, then observes
and presents the result. A new business feature is a declaration. Only a new interaction primitive is
a consumer change.

## 3. Foundational invariants

These are correctness and authority obligations. They have no error budget, and "no unauthorized
effect" never becomes a 99% target. The [product contract](../sla/product-contract.md#invariants-enforcement-and-evidence)
states them as requirements to enforce. The tests below are how the pilot finds out where
enforcement holds on the real consumer path.

| Invariant | Predicate | Product contract counterpart | MVP test | Shown in |
| --- | --- | --- | --- | --- |
| A. The meaning of success stays truthful | Accepted is not completed, and completed is not fulfilled. The review exists, has passed its declared checks and is accessible to the user before the outcome says so. Whether it was useful is a separate finding. | Fulfillment integrity | A run whose page is not verified returns its named outcome and never `DELIVERED`. | 1, 2 |
| B. Acknowledgment means the work is retained | Behind "your request was received" there is recoverable state. | Durable acknowledgement | Submit, close the client, reopen it, and retrieve the original request and its outcome. | 1, 2 |
| C. Retrying communication does not silently repeat an effect | Repeating a read, continuing retained work and starting a new effect are different acts, and the component that owns the effect enforces the difference. | Retry integrity | Interrupt a response after the operation has occurred, then reconnect or retry on the supported path, and inspect what actually happened. | 2 |
| D. Variability does not expand authority | Changing a model, a route, a presentation or a deployment location grants nothing. | Authority containment | Another signed-in user cannot read the run or the review. The provider refuses a call without its credential. Google Cloud refuses a delivery workflow from another repository. | 1 |
| E. Every result remains attributable to its actual basis | A result keeps its capability revision, provider release, source references, evaluation basis and execution identity. A later declaration change does not rewrite it. | Revision coherence | The delivered review names all five. After Demonstration 3's change, the first review still reads as it was delivered. | 1, 3 |
| F. Observation is not execution | Viewing a result, refreshing, reconnecting to a stream and replaying retained evidence start no work. | Read purity | Opening, refreshing, reconnecting and replaying admit zero runs. | 1, 2 |

## 4. Service expectations

**Everything in this section is a proposal for discussion with pilot users.** It is not governing, it
claims nothing about current performance, and it does not replace `docs/sla/`. Adopting it is the
owner's decision, recorded under `docs/sla/` when the pilot starts.

### The service profile

A bounded profile keeps the promise testable.

| Term | Proposed for the pilot |
| --- | --- |
| Service | Executive financial review |
| Report type | One: the executive financial report the estate declares |
| Approved source set | The two declared statement sources |
| Input limits | One company per request, identified by its ticker |
| Concurrency envelope | Set from Demonstration 1's baseline runs |
| Service window, retention period | Owner inputs |
| Responsible owner, support window, notification | Owner inputs |

### Objectives

The numbers are provisional. The measurement definitions are meant to be precise from the start.

| User concern | Measurement | Population | Clock | Source | Provisional objective |
| --- | --- | --- | --- | --- | --- |
| "Did you get my request?" | A durable acknowledgment | In-scope valid submissions | From the API host receiving the submission to an admission receipt whose run identifier reads back | The API host's admission and the identity database's run registration | 99% within 2 seconds |
| "Can I get the promised result promptly?" | A verified, accessible deliverable | Accepted in-scope requests | From admission to the outcome `DELIVERED` with its delivery verification | The identity database's run evidence: admission, completion and outcome | 95% within 120 seconds |
| "Is this status current?" | A committed lifecycle transition reflected in a connected supported consumer | Transitions of in-scope runs while a consumer is connected | From the event's recorded time to its receipt by the consumer | The retained trace, and receipt times from a measuring consumer | 99% within 5 seconds |
| "Can I return to my work?" | A correct retrieval of the retained request or result | Authorized retrievals | From the request to the correct response | The API host's read records, and a measuring consumer | 99% within 3 seconds |

Counting rules:

- Provider errors, timeouts and incomplete deliverables stay in the delivery denominator.
- A quick refusal can be correct behavior. It is not fulfillment.
- Human waiting time is classified separately only where the contract permits it. Total elapsed time
  stays visible.
- Missing telemetry is not success.
- At pilot volume the report shows the counts and the failures beside the percentages. A few
  successful requests do not support a broad reliability claim.

Before the pilot starts, each objective also records its reporting window, its owner and its breach
response.

### Two questions on the scorecard

- **Does the service reliably help users today?** The four objectives above.
- **Can we improve it without changing every downstream component?** `PLT-CHANGE-INDEPENDENCE`,
  which already governs: at least 99.9% of accepted product changes delivered through estate and
  identity data alone.

### The pilot agreement

Before a pilot user is invited, a short agreement names the supported service, the responsible
owner, the support window, how users are notified, the retention terms and the response to a missed
objective. A breach produces a recorded service finding, a clear message to the affected users, and a
decision about repair or further rollout. It makes someone accountable for the experience.

### Pace of change

Reliability evidence controls how fast the service changes. This applies to declaration changes as
much as to code, because a declaration change can alter execution with no binary changing.

- **While the service meets its objectives:** continue small, observable experiments within the
  permitted variation.
- **When a variant spends its error budget too fast:** stop expanding that variant, investigate the
  responsible obligation and put corrective work first. Unrelated capabilities keep moving unless a
  real dependency says otherwise.
- **When an authority or integrity invariant is violated:** treat it as an incident to contain and
  correct. It is not budget consumption.
- **Protect the measurement.** A revision must not look better because it drops difficult requests,
  loosens freshness, omits a check or changes what fulfilled means. Any of those is an explicit
  service-contract decision.

## 5. Execution

### Where Google Cloud sits

The product has five architecture components and no others
([product contract](../sla/product-contract.md#architecture-components-and-vocabulary)).

| Component | Its part |
| --- | --- |
| Estate database | Declares everything that carries meaning: the journey's route and contracts, the provider's connection, admission and scenarios, the service profile's limits, and every candidate revision. |
| Identity database | Owns identity, the runs and the evidence, including the conversation and the user's feedback. |
| Runtime kernel | Runs the declared capabilities and reaches the provider through the exchange it already has. It gains no mechanic. |
| API host | Admits the requests and projects the runs, events, results and the page. |
| SFX platform | Submits the requests and shows the published results with the primitives it has today. It holds no Google credential and no Google client library. |

SideFX defines the service's meaning. Google Cloud helps realize and observe it. The end-to-end
evidence determines whether the promise held. Google Cloud is a provider environment, not a sixth
component, and to the estate a provider on GKE is an outside service whose connection, admission and
required behavior the estate declares.

### The one provider operation on Google Cloud

The preferred experience allows normalization or report rendering. The plan takes rendering.

| Candidate | Why |
| --- | --- |
| Report rendering: `python-markdown-page-operation` | One bounded mechanic with package dependencies: Markdown in, a sanitized HTML page out, under a declared profile. It has one port and one provider, and one consuming capability to leave untouched. The journey needs it, because the user reads the review as a page. **Chosen.** |
| Normalization: `normalize-financial-position` | It is declared estate logic: supplier order, fallback and the reference's ratios. Moving it into a container would move meaning out of the estate. |

A provider on GKE carries its own runtime and packages in its image, so adding or upgrading one
changes no component's build.

### The route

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

| `status` | Kind | Meaning |
| --- | --- | --- |
| `DELIVERED` | Success | The review is generated, its page is rendered, and the delivery is verified. The outcome carries the Markdown and page digests and the basis: the route and capability revisions, the provider release, the presentation profile, the sources and the run. |
| `PARTIAL` | Failure | A page is delivered without the required commentary. It is labeled partial and never counted as fulfilled. |
| `NO_EVIDENCE` | Failure | No approved source gave the evidence the review needs. |
| `NOT_DELIVERED` | Failure | The review exists but its page was not rendered or not verified. The outcome names what exists and the next action. |
| A named refusal | Refusal | The company was not identified, or the request is outside the service profile. |

### What is reused and what is new

| Need | Declared today |
| --- | --- |
| Connect, call and qualify an outside provider | `inspect-provider-surface`, `connect-mcp-server`, `call-mcp-tool`, `verify-provider-scenario`. A new server is a connection row, not new code. A connection records each tool's input schema digest, and each verification is retained as history. |
| Admit and publish a provider | An approved flight plan that declares the admission; `publish-provider-pages`, `search-provider-registry` |
| Reach the provider with a stored credential | `http-exchange`, `store-credential`, `read-credential-non-disclosure` |
| Carry a governed change | `compile-capability-dsl` or `draft-capability-from-spec`; `plan-capability-flight`, `review-flight-plan`, `approve-flight-plan`, `fly-flight-plan`, `read-flight-closure`; `apply-declared-change`, `read-declared-capability-document` |

| New | What it is | Where it lives |
| --- | --- | --- |
| The route, `prepare-executive-financial-review` | A composition of existing capabilities with the outcome contract above, offered to OV3 with its inquiry examples | Estate, through the authoring chain |
| A revision of `python-markdown-page-operation` | A composition change. Its one step calls the admitted connection's tool through `call-mcp-tool`. Its outcome contract and `render-markdown-html-page` do not change. | Estate, through the authoring chain |
| The provider's registry rows | A listing, a surface, a connection, the declared scenarios and an admission | Estate declarations |
| `record-review-feedback` | Retains a person's feedback against the run and the result's digest, through an existing identity writer | Estate, through the authoring chain |
| The provider service and its delivery | An MCP server on GKE, OpenTofu configuration, a Helm chart and GitHub Actions workflows | The provider's repository |

### The provider service

- **Protocol.** MCP over Streamable HTTP, answering each request with one JSON response and keeping
  no session. It rejects a request that does not carry the bearer credential.
- **Contract.** One tool whose input and answer are the contracts of
  `python-markdown-page-operation`. The image carries the package closure the capability declares
  and reports that closure's digest. The same Markdown gives byte-identical HTML.
- **Release identity.** The provider is deployed by image digest and reports that digest in every
  answer, so the run's retained evidence names the release that performed the operation.
- **Correlation.** The provider records the SHA-256 of each request body in its trace and logs. The
  estate already retains a request digest for every call, so a run joins its trace without a new header.
- **Telemetry.** OpenTelemetry from the first release: traces, logs and metrics over OTLP to the
  in-cluster collector, and from there to Cloud Trace, Cloud Logging and Cloud Monitoring.

### Environment and delivery

- **One environment for the MVP,** `pilot`: one Google Cloud project, GKE Autopilot in `us-east4`,
  one Artifact Registry repository. A second environment arrives with the first provider revision.
- **Endpoint.** A GKE Gateway with a Google-managed certificate on a hostname the owner controls.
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
| Delivery workflow | Artifact Registry, GKE and the environment's resources | Workload Identity Federation with GitHub's OIDC token. No key exists. | Nowhere |
| Delivery workflow | The API host, for the acceptance step | The machine credential the installed CLI supports | A GitHub environment secret |
| SFX platform | The API host only | The `sfx login` session | The operating system's protected store |

Secrets enter the estate only through `store-credential`. The workflow holds no long-lived Google
credential, and federation admits only this organization and the provider's repository. OpenTofu
configuration declares nothing that bears a secret, because `tofu show -json` returns sensitive values
in plain text. One owner bootstrap precedes the environment: the project, billing and a budget alert;
the workload identity pool and the delivery identity's roles; the state bucket; and the bearer
credential, placed once in the vault and in Secret Manager.

### Observing the service

- **Explaining behavior.** A run joins the provider's trace and logs by the request digest.
  `assess-run-timing` shows where the time went inside SideFX.
- **Counting fulfillment.** The four objectives are counted from the retained request and outcome
  records. Traces explain failures and latency. They are not the accounting source.
- **Evaluating objectives in Cloud Monitoring.** A request-based SLI is a ratio of good to total
  events over delta or cumulative metrics. The provider's own availability and latency use its
  metrics from the first release. The journey's counts are exported as good and total counters when
  the pilot wants alerting on them.
- **Apigee, Cloud Storage and caching** enter only on a demonstrated need.

## 6. Evidence, feedback and the two loops

| Loop | Path | Responsibility |
| --- | --- | --- |
| Fulfillment | User request → admitted execution → verified delivery → user experience | Satisfy the current promise |
| Improvement | Observed experience → finding → proposed change → verification → admitted revision → observed experience again | Improve the next experience without changing the meaning or authority of work already underway |

Making a new capability available does not fulfill the original request. Where a route was missing,
the original request is resumed and its delivery verified.

### Three kinds of evidence

| Kind | What it answers | Source |
| --- | --- | --- |
| Execution | What ran, where the time went, which dependency failed, what was persisted, whether the acceptance criteria held | The run's retained evidence, `assess-run-timing`, and the provider's trace joined by request digest |
| Interaction | Where the user hesitated, refreshed repeatedly, abandoned the task or could not find the result | What the API host and the identity database already record about reads and stream connections. The MVP collects nothing new in the consumer. |
| Usefulness | Whether the result answered the question, what was missing, whether they would use it again | `record-review-feedback`, against the result the user actually received |

Each is tied to the request, the relevant revisions and the result's identity. Only what the
experiment needs is collected, within the retention the pilot agreement states. Runtime success does
not show usefulness, and positive feedback does not show correctness.

### The learning decides which layer changes

| What the evidence shows | Layer that changes | Route |
| --- | --- | --- |
| The user cannot tell what is happening, or the result is hard to use | The declared presentation or the operation names | A declaration change through the authoring chain |
| The review lacks something the user needs | The route's composition or the report's declared content | A declaration change through the authoring chain |
| One provider is the bottleneck or fails | The provider's release, resources or permitted parallelism | A provider release through the delivery workflow, or its operating envelope |
| The promise itself is wrong for the user | The service contract | An explicit owner decision, recorded before anything changes |

We do not start by assuming the cloud layer needs more machinery.

A useful finding becomes something durable: a revised requirement, a fixture, a declared
presentation, a provider contract, an operating envelope or a diagnostic rule. A model can interpret
evidence and propose a change. It does not promote that proposal into authority. Existing delegation
covers changes within its recorded scope, so this adds no approval step.

## 7. The three demonstrations

Each demonstration lists its units in order and the evidence that closes it. First evidence is a
verification task to do before building, not a condition that holds the demonstration back.

### Demonstration 1: the user completes a real journey

**First evidence.**

- Run the journey as it stands, with the declared in-kernel provider:
  `generate-executive-financial-report` for the pilot's first company, then
  `render-markdown-html-page` on its Markdown digest. Record the outcomes and durations. Keep the
  Markdown and HTML digests as the contract baseline. This is also the delivery objective's first
  data point.
- Open that page as the pilot user in Content, record the route that served it, and retrieve the same
  bytes with the CLI.
- `read-provider-registry`, and the most recent connection and verification as the precedent to copy.
- What the retained request digest of a call covers, so the provider computes the same value.
- What the API host and the identity database retain about reads and stream connections.
- Which existing identity writer retains feedback. `manage-conversation` is the candidate.
- Which credential a delivery workflow uses to call the API host.

**Units.**

1. The pilot agreement and the service profile, agreed with the pilot user.
2. The owner bootstrap, then the `pilot` environment through the delivery workflow.
3. The provider service: its source, the contract tests that compare its HTML with the baseline, its
   image by digest and its release. Its own endpoint is the connectivity check.
4. Enter the registry as any server does: a listing and a surface; `connect-mcp-server` returns
   `DECLARED`; one scenario is declared per baseline source; `verify-provider-scenario` returns
   `DECLARED` with the verdict `PASS`; an approved flight plan declares the admission.
5. The governed revision of `python-markdown-page-operation`. The declared in-kernel provider stays
   declared, and returning to it is another forward revision.
6. The route `prepare-executive-financial-review` and its outcome contract.
7. `record-review-feedback`.
8. The measuring report: the four objectives counted from retained records, with counts and failures.
9. The pilot user's journey in the hosted browser: submit, follow, open the review, inspect its
   basis, return later, give feedback. Then the same operation from the CLI.

**Exit evidence.**

- **Submission.** The request returns a run identifier. A request outside the profile is refused with
  its reason.
- **Underway.** The states the user sees are events in the retained trace. Nothing is shown that the
  trace does not contain.
- **Delivery.** The outcome is `DELIVERED`. The page opens for the user in Content, and its digest is
  the receipt's. The review separates source facts, calculations, interpretation and missing
  information. The basis names the route and capability revisions, the provider release, the
  presentation profile, the sources and the run (invariant E).
- **Return.** After closing and reopening the client, the same request and outcome are there
  (invariant B). Opening and refreshing admit zero runs (invariant F).
- **Authority.** Another signed-in user is refused the run and the page. The provider refuses a call
  without its credential. Google Cloud refuses a workflow from another repository (invariant D).
- **Truthful success.** No run reports `DELIVERED` without its delivery verification (invariant A).
- **Feedback.** The user's feedback is recorded and reads back with the run and the result's digest.
- **Two consumers.** The CLI's run of the same operation returns the same outcome contract with the
  same meanings.
- **Measurement.** Each of the four objectives has its first counts, with failures shown.

### Demonstration 2: the experience survives a controlled disturbance

A clear failure is acceptable evidence. A false success is not.

**Units.**

1. Choose the disturbances and state each expected outcome first:
   - the client's connection is interrupted during a run;
   - a response is interrupted after the admission has occurred;
   - the provider is delayed or unavailable while the page is rendered.
2. Run the journey into each one.
3. Explain each from what was retained: the run's named outcome and trace, where the time went, and
   the provider's trace, logs and Kubernetes events joined by the request digest.
4. Recover on the supported path, and record which of these acts occurred:

   | Act | What happens | New effect |
   | --- | --- | --- |
   | Repeating a read | A retained run or result is read again | None |
   | Continuing retained work | The page is rendered from the review that was already retained | None; the review is not generated again |
   | Starting a new effect | A new request is admitted and a new review is generated | One, and only on an explicit new submission |

5. Verify what the user sees afterwards.

**Exit evidence.**

- **Interrupted client.** The run continues. On reopening, the user sees the same request with its
  true state, then its outcome. No additional run was admitted (invariants B and F).
- **Interrupted response.** The retried submission returns the original run. One run and one retained
  review exist (invariant C).
- **Delayed provider.** The outcome is `NOT_DELIVERED`, with what exists and the next action. After
  recovery the page is rendered from the retained Markdown, whose digest is unchanged (invariants A
  and C).
- The delay or failure is attributed to one segment: before the provider was called, inside it, at
  its dependency, or on the way back.
- The interrupted and failed runs read the same after the recovery as before it.

### Demonstration 3: we improve the experience from observed use

This closes the learning loop. Without it the MVP has shown delivery. With it, it starts to show an
adaptable product.

**Units.**

1. Gather the execution, interaction and usefulness evidence from the pilot's use.
2. Take one real finding and decide from the evidence which layer should change.
3. Record the hypothesis and what must be preserved: source attribution, the required content,
   authorization and the meaning of completion. A preliminary presentation is never labeled as the
   final verified result.
4. Make the governed change: a declaration change through the authoring chain, or a provider release
   through the delivery workflow.
5. Verify it with the same acceptance cases as Demonstration 1.
6. Return to the user. Compare comprehension, completion, retrieval and feedback, not only latency.
7. Retain the improvement in its durable form.

**Exit evidence.**

- The finding, its evidence and the hypothesis are recorded before the change.
- The candidate's digest, the writer's result and the readback agree, and the closure is
  `PROMISE_CLOSED`.
- For a declaration change, the SFX platform, API host and runtime kernel build identities and the
  provider's image digest are unchanged.
- Demonstration 1's acceptance cases and the invariant tests pass again. The first review still reads
  as it was delivered (invariant E).
- The user's response to the revised experience is recorded against the new result, and the record
  says whether the experience improved. "It did not improve" is a valid result.
- The measurement was not made easier: the population and the meaning of fulfilled are the same.

## After the MVP

Each item starts on its trigger and reuses the path the MVP built.

| Item | What it adds | Trigger |
| --- | --- | --- |
| A provider evolves independently | A compatible provider revision, built once and promoted by digest from a second environment to `pilot`, while the route and its consumers stay as they are | Demonstration 3 closes, or its finding points at the provider |
| A realization in a second language | The same tool contract realized in another kernel language, connected as its own row and qualified by the same scenarios. The input schema digests and the answers' digests have to match. | The first provider revision is promoted |
| The next comparable provider | A second provider onboarded the same way, to measure whether the path got cheaper. The candidates are existing one-port capabilities: the C# parser behind `parse-csharp-source`, the Python parser behind `parse-python-source`, and the PDF page operation behind `render-owned-pdf-html-page`. | The first provider revision is promoted |
| Statements supplied as documents | The input variation the journey's wording allows: a review prepared from statements the user provides | A pilot user asks for it |
| The managed API | The declared API published through Apigee, with the consumer's meanings unchanged. The installed CLI already accepts `--endpoint`. | A provider release exists to keep stable behind it, and the API host (sfx-api) decides to take it |
| A Kubernetes-level diagnostic assessment | The [first plan's](first-plan-2026-11-11.md#the-first-capability) capability | A disturbance that the run's evidence and Google Cloud's observations cannot attribute to a release or a pod |
| Telemetry read by the estate | An agent cites the provider's trace without a person opening Google Cloud. It needs a Google identity for exchanges. | A diagnosis that has to run without a person |
| Cloud Storage, a cache or a read model | A large result held by reference; Memorystore or Spanner behind a provider | A measured retrieval, size, freshness or throughput need |
| Infrastructure and release as estate capabilities | The estate-run OpenTofu and Helm route of the first plan | An agent has to request an infrastructure or release change through a governed capability |

## Change independence

The MVP is estate declarations, identity data and the releases of an outside provider. No
component's build changes, which is what the product objective counts.

These would be implementation changes. Each is named here so that it is counted if it happens.

| Change | Component | In this plan |
| --- | --- | --- |
| A new interaction, if one of the six moments cannot be expressed with the supported primitives | SFX platform | Not planned. Qualify against the [primitive inventory](../sla/primitive-inventory.v1.json) first, under [change admission](../sla/change-admission.md). |
| Promoting Content to `main` and binding it to the content delivery boundary | SFX platform and API host | Separate work under that boundary. The pilot uses Content as deployed. |
| Publishing the declared API through Apigee | API host | After the MVP, and the API host's decision |

A unit that finds no declaration can realize what it needs records that with the four elements the
authoring SLA requires under [blocker classification](../sla/authoring-sla.md#blocker-classification),
before any implementation work is claimed in a component.

## This repository's part

- This folder: the plan, the baseline, a dated record for each demonstration, and the pilot
  agreement while it is a proposal.
- `tools/gcp-integration/`, created when Demonstration 1 starts and following
  [capability composition](../../tools/capability-composition/README.md): the estate-side sources.
  These are the contract baseline, the route and feedback declarations, the scenario declarations,
  the candidate revisions, the generated live inputs, the owner's runbook and the measuring report,
  which reads only published reads.
- The consumer's check: the journey in the hosted browser and from the installed CLI, with no
  platform change.
- The provider's source, its chart, its infrastructure configuration and its delivery workflows are
  not in this repository. This repository is the consumer.
- It never holds a database client, a connection string, a Google credential or a Google client
  library in a shipped surface. Nothing in the browser, the desktop or the CLI names one of these
  capabilities.

## Decision ledger

Recorded in the row format of the [decision rubric](19-sidefx-architecture-decision-rubric.md). "Agent
proposal" marks a choice this plan makes that no governing text or owner instruction decides.

| Decision | Authority and scope | Necessary now? | Benefit and burden | Disposition and revisit trigger |
| --- | --- | --- | --- | --- |
| Organize the plan around one user journey and the loop. The MVP is three demonstrations. | Owner direction, 2026-11-11 (the preferred experience). | Yes. | The plan optimizes for a dependable experience and for learning. Provider evolution moves after the MVP. | Applied. |
| The journey is the executive financial review. | Owner direction. | Yes. | A real request with a declared capability behind it. | Applied. |
| Compose one declared route for the journey from existing capabilities. | Agent proposal. Authoring SLA: compose before authoring. The taxonomy: fixed structure needs no model. | Yes. The promise needs one outcome contract. | One contract to measure and to vary behind. One more declaration. | Proposed. |
| The pilot's approved source set is the two declared statement sources. | Agent proposal, reading the journey's wording against what is declared. | Yes. The service profile needs it. | No new acquisition work. User-supplied statements wait. | Proposed. The owner confirms or names another set. |
| The operation on Google Cloud is report rendering. | The owner named normalization or rendering. Choosing rendering is an agent proposal. | Yes. | One bounded mechanic leaves the estate's meaning in place. The in-kernel provider already renders, so the provider on GKE is a second realization. | Proposed. |
| The primary surface is the signed-in hosted browser, and the second consumer is the installed CLI. | The owner: one primary surface and an existing second consumer. The browser is an agent proposal. | Yes. | Explorer and Content exist. Content is not on `main`. | Proposed. Revisit if the first evidence shows the page cannot be opened there. |
| Feedback is retained through an existing identity writer. | Agent proposal. Product contract: the identity database owns evidence. | Yes. Demonstration 3 needs it. | No new writer. One small declaration. | Proposed. Confirm the writer in the first evidence. |
| Interaction evidence comes from existing read records. Nothing new is collected in the consumer. | Agent proposal. The owner: collect only what the experiment needs. | Useful. | No consumer change. Hesitation inside a page is not visible. | Proposed. Revisit if Demonstration 3 cannot find a real finding. |
| The service objectives are proposals until adopted under `docs/sla/`. | Governing rule: keep proposed targets distinct from governing requirements. The owner calls them a starting proposal. | Yes. | The definitions are fixed early. The numbers move with pilot evidence. | Applied. |
| The invariants have no error budget. | Owner direction; product contract. | Yes. | A violation is an incident, not a percentage. | Applied. |
| Count fulfillment from retained records. Cloud Monitoring evaluates what is exported. | Owner direction, section 5. | Yes. | The accounting cannot lose requests that have no trace. An export step is needed for alerting. | Applied. |
| The provider speaks MCP over Streamable HTTP and enters through the provider registry. | Agent proposal. Authoring SLA: reuse before authoring. | Yes. | Connection, admission, calling, verification and publication with no new estate capability. | Proposed. Revisit if the registry cannot carry a page-sized answer. |
| GitHub Actions with OIDC federation delivers the infrastructure, the image and the release. | Owner direction (the shift). | Yes. | No stored Google key. Infrastructure and release are not estate capabilities. | Applied. |
| The provider's source and delivery live in a repository separate from this one. | Agent proposal. This repository is the consumer. | Yes, before the provider is built. | Explicit service ownership. One more repository. | Proposed. The owner names the repository. |
| One Google Cloud environment for the MVP. | Agent proposal. | Yes. | The least to provision. A provider change during the pilot has nowhere to be qualified first. | Proposed. The second environment arrives with the first provider revision. |
| The earlier subject, the C# source chain, is replaced by the owner's journey. | Owner direction. | Yes. | It stays as a next comparable provider. | Applied. |
| Add no SFX platform interaction. | Product contract; change admission rule 2. | Yes, as a constraint. | Keeps the delivery estate-only. | Applied. |

## Owner inputs

1. The pilot user, the first company, the service window, the retention period, the support window
   and how users are notified.
2. Confirm the approved source set, and confirm the provisional objectives or set others.
3. Name the repository that holds the provider's source and its delivery.
4. The Google Cloud billing account, the organization if there is one, the project identifier and
   the amount for the budget alert.
5. A hostname for the provider, under a domain the owner controls.
6. The region, if it is not `us-east4`.

Demonstration 1's first evidence needs only the first company.

## How the work is delivered

- **Estate units.** OV3 receives one request per unit, in order, with this document attached. The
  owner approves exact flight-plan revisions. Progress lives in the estate's retained receipts and a
  managed-conversation checkpoint.
- **Provider and infrastructure.** Pull requests in the provider's repository. A GitHub environment
  approval admits an apply.
- A completed unit stays completed when a later one fails. Repair goes forward under the original unit.
- Each demonstration closes with a dated record in this folder: run identifiers, plan revisions and
  digests, closures, image digests, verifications, the objectives' counts, and what stayed unverified.
- Documentation goes straight to `main` with `[skip ci]`.

## Not in this plan

- Running the runtime kernel on GKE. Kernel delivery belongs to sfx-api.
- Moving the estate database or the identity database to Google Cloud.
- A production environment or a commercial commitment. The governed environment is staging until one
  is declared.
- A sample workload, or any service whose only purpose is to exercise a Google Cloud product.
- Every possible interface. The MVP has one primary surface and one second consumer.

## Sources

| Fact | Source | Checked on 2026-11-11 |
| --- | --- | --- |
| A request-based SLI is a ratio of good to total requests, defined by a good filter and a total filter over delta or cumulative metrics; custom metric types are allowed. | [Creating custom SLIs](https://docs.cloud.google.com/stackdriver/docs/solutions/slo-monitoring/api/identifying-custom-sli) | Yes |
| The example error budget policy applies release decisions to "releases (including data changes)". | [Example error budget policy](https://sre.google/workbook/error-budget-policy/) | Yes |
| GitHub Actions federation: the issuer is `https://token.actions.githubusercontent.com`; an attribute condition restricting the organization is required; access is granted to a `principalSet` by repository attribute. | [Workload Identity Federation with deployment pipelines](https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines) | Yes |
| A container image digest identifies an image uniquely and immutably; a tag can move. | [About container images](https://docs.cloud.google.com/kubernetes-engine/docs/concepts/about-container-images) | Yes |
| The GKE Gateway controller realizes external Application Load Balancers; an HTTPRoute attaches a Service. | [Gateway API on GKE](https://docs.cloud.google.com/kubernetes-engine/docs/concepts/gateway-api) | Yes |
| Managed OpenTelemetry for GKE gives an in-cluster OTLP endpoint and sends traces, metrics and logs to Cloud Trace, Cloud Monitoring and Cloud Logging. Workloads must already be instrumented. | [Managed OpenTelemetry for GKE](https://docs.cloud.google.com/kubernetes-engine/docs/concepts/managed-otel-gke) | Yes |
| Streamable HTTP: one endpoint; a server may answer a request with a single JSON response; a session identifier is optional. | [MCP transports](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports) | Yes |
| `tofu show -json` returns sensitive values in plain text. | [OpenTofu show](https://opentofu.org/docs/cli/commands/show/) | Yes |
| Content is deployed to staging from the content delivery branch and is not on `main`. | [Platform SLA, not covered](../sla/product-sla.md#not-covered); [delivery record, 2026-11-08](../analysis/financial-capability-authoring-2026-11-08/delivery-progress.md) | Yes |
| Service objectives defined around critical user journeys. | [Implementing SLOs](https://sre.google/workbook/implementing-slos/) | No. Cited by the preferred experience. |
| How a Gateway obtains a Google-managed certificate; prices. | Google's documentation and pricing pages | No. Confirm before provisioning. |
