# GCP integration: implementation plan

**Status:** proposal, fifth revision, 2026-11-11. Nothing in it is declared, provisioned or qualified
yet. [`docs/sla/`](../sla/README.md) governs; where this document disagrees, correct this document.

**Directions.** The owner set the plan's direction four times on 2026-11-11. This revision applies
all four, and [Coverage of the directions](#coverage-of-the-directions) shows where.

| Direction | What it set |
| --- | --- |
| [The shift](gcp-integration-shift.md) | Organize the work around SideFX's real use cases. Infrastructure serves them. |
| [The preferred experience](gcp-integration-preferred-experience.md) | Make one user's experience the thing that is dependable, and prove the loop from need to governed improvement with a real user. |
| [The MVP strategy](gcp-integration-mvp.md) | One architectural argument. Each Google Cloud service supports a specific part of the user's promise, and the MVP tests both the delivery and the rationale. |
| [The reporting journey](gcp-integration-reporting-journey.md) | Go deep into the machinery without letting it redefine the application. One real rendering operation is examined at six depths. Eight provider verticals are candidates for what comes after, with the reporting journey as the continuous example. |

**Three documents.** This plan says what the MVP has to make dependable and what it will demonstrate.
[Realization](realization.md) says how: the provider, the route, Google Cloud, the delivery and the
rationale for each choice. The [provider verticals](provider-verticals.md) go deeper into the
machinery: the Google Cloud candidates the journey can grow into, each with its responsibility, its
boundary and its first experiment. The second and third are the part that is free to change.

**Kind of work:** estate database work, carried out by OV3 under the
[authoring SLA](../sla/authoring-sla.md), and one provider service on Google Cloud with its own
delivery. The MVP is designed to need no SFX platform, API host or runtime kernel implementation change.

**Basis:** the four directions and their source documents ([README](README.md)); the live capability
catalogue on 2026-11-11, read through published reads that admit no run and kept in the
[catalogue baseline](catalogue-baseline-2026-11-11.json); and the documentation under [Sources](#sources).

## MVP objective

> Enable one real user journey through a stable consumer contract and a GCP-backed provider, under
> explicit service expectations. Retain enough execution and experience evidence to identify one
> meaningful improvement, deliver that improvement through the governed change lifecycle, and verify
> its effect without weakening the foundational invariants.

What the user asks of the service:

> "Do the work correctly, keep me informed, preserve the result, and let the experience improve
> without making me relearn the system or lose confidence in it."

## The argument

> We stabilize the obligations that users and downstream consumers must be able to trust, so that
> experience, execution, and capacity can evolve independently. We accept additional infrastructure
> only when it enables that freedom or removes a demonstrated constraint. Runtime evidence then tells
> us whether the trade-off was worthwhile.

The strategic objective is to reduce the scope of change needed to improve the experience: the user
gets a useful result, use reveals friction, we change the part responsible, and the user gets a
better result. The benefit sought is fewer components, teams and releases that have to move together
before an improvement reaches the user. The price is explicit contracts, version compatibility,
attributable execution and tests that show whether the independence really holds. That price is the
investment that makes the variability dependable.

The plan follows one loop:

**User need → promised experience → permitted variability → supporting invariants → boundary
contracts → execution → evidence and feedback → governed improvement.**

**The machinery does not redefine the application.** The plan goes deep into Google Cloud execution
and data engineering, and each provider is asked one question: which physical responsibility it
performs, how it performs it, and what operating characteristics SideFX gains or inherits by using
it. Through all of it the user-facing capability stays recognizable, governed and independently
evolvable.

## Status

| Demonstration | Shows | Depths examined | State |
| --- | --- | --- | --- |
| 1. The user completes a real journey | A pilot user requests the review, follows it, opens the verified result, inspects its basis and gives feedback. One necessary provider operation runs on Google Cloud. | Execution, access | Not started |
| 2. The experience survives a controlled disturbance | Request identity, truthful status, effect integrity and an understandable next action hold through an interruption. | Continuity, observation, load | Not started |
| 3. We improve the experience from observed use | One real finding becomes a governed change that is verified and returned to the user. | Evolution | Not started |
| [After the MVP](#after-the-mvp) | One worker, then many workers, then the data they share, then distributed processing over that data | | Each stage and each candidate starts on its trigger |

The depths are those of [the walkthrough](#the-walkthrough-six-depths-on-one-rendering-operation).
Capability, contract and provider identifiers that this plan introduces are proposed names. None is
installed.

### The MVP is complete when

A real user can request the report, receive an understandable outcome, return to it, reveal a
genuine friction, and use an improved revision. It is complete when it demonstrates improvement, not
when something is deployed. Underneath that experience, five questions have retained answers:

| Question | What answers it | From |
| --- | --- | --- |
| Which provider ran? | The provider release and trace reference in the run's retained answer | Demonstration 1 |
| Which contract governed it? | The route, capability and presentation profile revisions in the review's basis; the connection's tool schema digest; the scenario verifications | Demonstration 1 |
| Did the service objective hold? | The service-level evaluation's counts for each objective, with failures shown | Demonstration 1 onward |
| What happened during a disturbance? | The disturbed runs' retained evidence, the provider's telemetry and the recorded recovery | Demonstration 2 |
| What changed in response to learning? | The finding, its explanation, the admitted revision and the observations that followed | Demonstration 3 |

The machinery under that experience is understood when each of the walkthrough's six depths has its
retained answer.

## 1. The user need and the promised experience

The journey is one request:

> "Prepare an executive review of this company's financial performance using these approved source
> statements."

The promise is more than a generated report:

> An authorized user can request a useful review, understand what is happening, leave and return
> without losing their work, access the result and its supporting evidence, and identify what would
> make the next review more useful.

### The path end to end

| Step | Who does it |
| --- | --- |
| The user requests a review | SFX platform: Explorer's objective composer, or the installed CLI |
| The published API receives the request | API host: admission, with a run identifier or a named refusal |
| SideFX retains it, resolves authority and executes the declared circuit | Identity database: the retained run. Estate database: the declared route. Runtime kernel: execution. |
| One required operation runs through a provider on GKE | The rendering provider, reached through the registry's connection |
| SideFX verifies the result and retains its evidence | Estate database: the delivery verification. Identity database: the evidence. |
| The authorized consumer presents the result | SFX platform: Content, or the installed CLI |
| Runtime evidence and user feedback inform the next governed change | The improvement loop in [section 5](#5-evidence-feedback-and-the-two-loops) |

### What the estate already has for it

| Part of the journey | Declared today | What it does |
| --- | --- | --- |
| The review | `generate-executive-financial-report` | Analyzes one company's financial position from fetched evidence and names the company. A governed model lane writes the commentary and a second governed pass reviews it. Every calculation and the mechanical writing rules are validated deterministically. The report is retained as an owned Markdown artifact. Outcome `executive-financial-report.v1`: `GENERATED`, `PARTIAL`, `NOT_RETAINED`. |
| The page | `render-markdown-html-page` | Renders a retained Markdown digest to a complete HTML page under the approved presentation profile, publishes it and verifies it independently. The profile approved today names a pinned Python parser and sanitizer. Its receipt binds the source, the renderer, the profile and the verified page. Outcome `markdown-page-publication.v1`: `COMPLETE`. |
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
| On return | They retrieve the same request and its history. Opening the page runs nothing, and the bytes are the ones that were delivered. Yesterday's review is never regenerated with today's sources and shown as the original. | Run-scoped reads by identifier, the conversation OV3 retains, and the page's digest. |
| After use | They say what would make the next review more useful, and that feedback stays with the result they actually received. | New. A small declaration over an existing identity writer. |

### Two consumers and three interactions

The downstream application needs versioned declarations, compatible inputs, stable status semantics,
structured results and reliable observation. The person using it needs clarity, continuity, a useful
result and confidence about what happened. A valid API response can still be a confusing experience,
so the MVP checks both.

- **The primary surface is the signed-in hosted browser.** Explorer's objective composer submits the
  request and follows the run. Content opens the page privately.
- **The second consumer is the installed CLI.** It runs the same operation, to check that acceptance,
  progress, completion and failure mean the same thing in both.

Each consumer uses three separate interactions, so the work never depends on one uninterrupted
connection:

| Interaction | What it does | Published today |
| --- | --- | --- |
| Admission | Submits one logical request and learns whether it was durably accepted, with its retained identity | Run admission with an idempotency key |
| Observation | Reads or subscribes to the request's evolving state | The run's state, its retained events, and its event stream with cursors and gap signals |
| Retrieval | Obtains the completed result under current authorization | The run's output; the page through Content; the artifact's bytes through the CLI |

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

### The independence the MVP sets out to show

| Property | Shown by |
| --- | --- |
| Clearer progress messages need no provider rebuild | Demonstration 3, when the finding is about presentation: the provider's image digest is unchanged |
| A renderer improvement needs no new frontend | Every provider release: the platform's build identities are unchanged. The first planned revision is after the MVP. |
| More execution capacity changes no authorization | Demonstration 2's bounded burst: the authority tests of invariant D pass again afterwards |
| Reorganizing the report changes no source facts | Demonstration 3, when the finding is about content: the sources and computed values in the basis are identical |

## 3. Foundational invariants

These are correctness and authority obligations. They have no error budget, and "no unauthorized
effect" never becomes a 99% target. The [product contract](../sla/product-contract.md#invariants-enforcement-and-evidence)
states them as requirements to enforce. The tests below are how the pilot finds out where
enforcement holds on the real consumer path.

| Invariant | Predicate | Product contract counterpart | MVP test | Shown in |
| --- | --- | --- | --- | --- |
| A. The meaning of success stays truthful | Accepted, started, responded, outcome established and evidence retained are separate facts, and none implies the next. The review exists, has passed its declared checks and is accessible to the user before the outcome says so. Whether it was useful is a separate finding. | Fulfillment integrity | A run whose page is not verified returns its named outcome and never `DELIVERED`. | 1, 2 |
| B. Acknowledgment means the work is retained | Behind "your request was received" there is recoverable state. | Durable acknowledgement | Submit, close the client, reopen it, and retrieve the original request and its outcome. | 1, 2 |
| C. Retrying communication does not silently repeat an effect | Repeating a read, continuing retained work and starting a new effect are different acts, and the component that owns the effect enforces the difference. | Retry integrity | Interrupt a response after the operation has occurred, then reconnect or retry on the supported path, and inspect what actually happened. | 2 |
| D. Variability does not expand authority | Changing a model, a route, a presentation or a deployment location grants nothing. | Authority containment | Another signed-in user cannot read the run or the review. The provider refuses a call without its credential. The renderer's workload identity is refused everything but its own credential. Google Cloud refuses a delivery workflow from another repository. | 1, 2, 3 |
| E. Every result remains attributable to its actual basis | A result keeps its capability revision, provider release, source references, evaluation basis and execution identity. A later declaration change does not rewrite it. | Revision coherence | The delivered review names all five. After Demonstration 3's change, the first review still reads as it was delivered. | 1, 3 |
| F. Observation is not execution | Viewing a result, refreshing, reconnecting to a stream and replaying retained evidence start no work. | Read purity | Opening, refreshing, reconnecting and replaying admit zero runs. | 1, 2 |
| G. Consumer semantics stay stable | A workflow or presentation change that the supported primitives can express reaches the user with no consumer change. An incompatible change is explicit. | Consumer compatibility | Demonstration 3's declaration change reaches both consumers with their build identities unchanged. | 3 |

### What each invariant buys

An invariant earns its place by the change it makes safe.

| Invariant | Variability it enables | What the user gets | Cost or limit we accept |
| --- | --- | --- | --- |
| B. Request identity and durable acknowledgment | Reconnection, asynchronous execution, worker replacement | "My work survives closing the browser." | Durable state, recovery behavior and explicit reconciliation |
| A. Truthful completion meaning | Different providers, execution paths and presentation sequences | "Completed still means the promised result is available." | Acceptance is separate from execution success, and delivery is verified |
| D. Explicit authority at protected boundaries | Different workloads, locations, models and consumers | "A deployment change does not expose my data or expand what the system may do." | Identity configuration, authorization checks and scoped credentials |
| E. Revision and evidence attribution | Controlled experiments and independently released implementations | "We can explain which version produced this result." | Retention, compatibility and lineage management |
| G. Stable consumer semantics | Workflow and presentation changes that existing primitives can express | "The experience improves without breaking the way I use it." | A bounded interaction vocabulary, and explicit handling of incompatible changes |
| C. Declared duplicate and recovery behavior | Retrying interrupted communication and recovering execution | "A timeout does not silently create another business effect." | Enforcement where the effect is owned. Some uncertainty cannot be resolved automatically. |
| F. Observation is not execution | Exploring, refreshing, replaying and reconnecting freely | Looking at work never changes it. | Reads and effects stay on separate declared paths |

Four qualifications keep these honest:

- A contract identifies and constrains an obligation. It does not make network failures, resource
  exhaustion or implementation defects disappear.
- A request identifier is not proof of duplicate protection. The component that owns the effect has
  to honor it.
- The same interface is not proof that two providers are equivalent. Result meaning and failure
  behavior are tested.
- Stable is not frozen. When use shows that the promise is wrong, its meaning is changed explicitly,
  the change is versioned, and earlier results keep the interpretation they were delivered under.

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
| Concurrency | Three limits, declared separately: the reviews admitted at once, the renders one process takes at once, and the number of renderer processes. Set from Demonstration 1 and exercised in Demonstration 2. |
| Service window, retention period | Owner inputs |
| Responsible owner, support window, notification | Owner inputs |

### Objectives

Four measurements, kept separate. They do not collapse into one success counter, and SideFX supplies
the definition of a good event for each. The numbers are provisional. The definitions are meant to be
precise from the start.

| Service question | Population | A good event | Source | Provisional objective |
| --- | --- | --- | --- | --- |
| Could the user submit work? | Eligible submissions: in scope and valid | A durable acknowledgment within 2 seconds of the API host receiving the submission. The run identifier reads back. | The API host's admission and the identity database's run registration | 99% |
| Did accepted work reach its promised outcome on time? | Accepted in-scope requests whose deadline, 120 seconds after admission, has elapsed | `DELIVERED`, with its delivery verification, by the deadline | The identity database's run evidence: admission, completion and outcome | 95% |
| Did the consumer communicate accurately? | Committed lifecycle transitions of in-scope runs while a supported consumer is connected | The transition is reflected in the consumer within 5 seconds of its recorded time | The retained trace, and receipt times from a measuring consumer | 99% |
| Could the user retrieve it? | Authorized retrievals of a retained request or result | The correct result within 3 seconds | The API host's read records, and a measuring consumer | 99% |

The fulfillment measure is never reported without the submission measure. Accepted work can look
excellent while overloaded admission refuses most users.

### How fulfillment is counted

Counting successful reports over completed reports hides the requests that stuck and never
completed. The measure is therefore taken over deadlines:

**Timely fulfillment = eligible requests fulfilled by their deadlines ÷ eligible requests whose
deadlines have elapsed.**

Both counts use the same reporting window: the requests whose deadlines fell inside it. As an
illustration, take 100 requests whose deadlines have elapsed. 94 were verified and available on time,
3 were delivered late, 2 failed and 1 is still unresolved. Timely fulfillment is 94 of 100. It is not
94 of 99, and it is not 97 of 99.

- A late delivery counts toward a separate eventual-delivery measure. It never becomes on time.
- A request whose deadline has not elapsed is pending and outside the measure.
- An empty cohort is no observations. It is not a perfect score.
- Provider errors, timeouts and incomplete deliverables stay in the denominator.
- A quick refusal can be correct behavior. It is not fulfillment.
- Human waiting time is classified separately only where the contract permits it. Total elapsed time
  stays visible.
- Missing telemetry is not success.
- At pilot volume the report shows the counts and the failures beside the percentages.

This is the counting the [authoring workloads](../sla/authoring-workloads.md#workload-objectives-and-indicators)
already require for deadlines.

### From records to a decision

```text
Retained request and outcome records             identity database
        ↓
A declared, versioned service-level evaluation   estate database: a read-only capability
        ↓
One classification per logical request,          kept by run identifier, for reconciliation
for each objective
        ↓
A checkpointed export of aggregate counts        good and total counters
        ↓
Evaluation and alerting                          Cloud Monitoring
```

- **The records stay the basis** for investigation and correction. The metrics are their projection.
- **The export is replay-safe and reconcilable.** Restarting it counts nothing twice, and its totals
  are checked against the evaluation's. Reading or replaying an old run for inspection never creates
  a request.
- **Metric dimensions are bounded:** service class, operation, environment and experiment cohort. Run
  identifiers, trace identifiers and digests stay in the evidence, not in metric labels.
- **An alert leads to an operating decision.** "The report-delivery objective is degrading for this
  workload class. Identify the affected runs, notify the responsible owner, and evaluate the permitted
  response."
- **An alert is evidence of a condition.** It is not permission for a model to change infrastructure.
  A pre-authorized remediation runs within its scope. Anything else follows the change route below.
- **At pilot volume a burn rate is unstable,** so the report with counts stays primary and every bad
  outcome is read individually.

### Two questions on the scorecard

- **Does the service reliably help users today?** The four objectives above.
- **Can we improve it without changing every downstream component?** `PLT-CHANGE-INDEPENDENCE`,
  which already governs: at least 99.9% of accepted product changes delivered through estate and
  identity data alone.

### The pilot agreement

Before a pilot user is invited, a short agreement names the supported service, the service
population, each target and its window, the responsible owner, the support window, how users are
notified, the retention terms and the response to a missed objective. A breach produces a recorded
service finding, a clear message to the affected users, and a decision about repair or further
rollout. It makes someone accountable for the experience.

### Pace of change

Reliability evidence controls how fast the service changes. This applies to declaration changes as
much as to code, because a declaration change can alter routing, permissions or effects with no
binary changing. No new binary means less coupling. It is not an exemption from verification.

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

### Kinds of change

Governance establishes what may vary within an approved scope, then lets that variation happen
without reopening unrelated decisions. A local change stays local. These are review distinctions, not
a new approval service, and existing delegation covers a change within its recorded scope.

| Change | What its review establishes | Route |
| --- | --- | --- |
| A presentation or composition change that existing primitives can express | Compatibility, the required content, the meaning of fulfillment and the consumer's behavior | The authoring chain |
| A provider release | The exact artifact identity, contract conformance, operating limits and recovery behavior | The delivery workflow and the registry's verification |
| A resource adjustment inside the approved operating envelope | Continued compliance with capacity, cost and service constraints | Operational control |
| A change to authority, data access, completion meaning or the consumer contract | An explicit decision by the owner concerned, with its compatibility or migration consequences | Recorded before anything changes |

Operational control adjusts a variable that is already admitted, such as a replica count, within its
declared limits. Product learning changes the presentation, the workflow, the service expectations or
the acceptance criteria, and those enter authority only through review and admission. A dashboard
moving is not an admission.

## 5. Evidence, feedback and the two loops

| Loop | Path | Responsibility |
| --- | --- | --- |
| Fulfillment | User request → admitted execution → verified delivery → user experience | Satisfy the current promise |
| Improvement | Observed experience → finding → proposed change → verification → admitted revision → observed experience again | Improve the next experience without changing the meaning or authority of work already underway |

Making a new capability available does not fulfill the original request. Where a route was missing,
the original request is resumed and its delivery verified.

### Four kinds of evidence

| Kind | What it establishes | Source |
| --- | --- | --- |
| Retained execution evidence | What the system recorded, produced and verified. This is the ledger. | The run's retained evidence and the review's basis |
| Operational telemetry | How the machinery behaved. It can be sampled, so it is never the ledger. | The provider's traces, logs and metrics, and `assess-run-timing` inside SideFX |
| Interaction evidence | Where the user hesitated, refreshed repeatedly, abandoned the task or could not find the result | What the API host and the identity database already record about reads and stream connections. The MVP collects nothing new in the consumer. |
| Experience feedback | Whether the user could do what they came to do, what was missing, whether they would use it again | `record-review-feedback`, against the result the user actually received |

Each is tied to the request, the relevant revisions and the result's identity. Only what the
experiment needs is collected, within the retention the pilot agreement states. Runtime success does
not show usefulness, and positive feedback does not show correctness.

A missing diagnostic span does not block a delivery. If the outcome contract requires an observation,
its absence matters to acceptance. If it is optional detail, the gap is recorded and the delivery
stands. That leaves diagnostic cost and detail free to be tuned without changing the truth of the
user's result.

### The learning decides which layer changes

| What we learn from use | What we inspect | Smallest justified change |
| --- | --- | --- |
| "I cannot tell whether the report is still running." | Retained lifecycle events, event delivery and the consumer's presentation | Improve the declared progress messages, or repair observation delivery |
| "It gets slow when several people use it." | End-to-end fulfillment, provider-attempt timing, queueing and resource pressure | Find which cause it is, then adjust the responsible concurrency or execution profile. The fix may be a resource-profile adjustment and not another service. |
| "It works, but the report is difficult to use on my phone." | The actual result presentation and the user's feedback | Revise the supported presentation declaration, keeping the required content |
| "I return tomorrow and cannot find the same report." | Result identity, the retained artifact reference and retrieval behavior | Repair continuity and access. Add external artifact storage only if it is needed. |
| "Reopening an existing report is too slow." | Read-path timings and workload | Optimize the read, then test a cache if the evidence supports it |
| The promise itself is wrong for the user | The feedback against the service profile | An explicit service-contract decision by the owner |

Change the layer responsible for the friction. A presentation problem does not become a GKE scaling
task. A provider bottleneck does not become a frontend rewrite. A missing retention guarantee is not
hidden behind a cache.

For each change, retain the original finding, the proposed explanation, the admitted revision and the
observations that followed. Compare equivalent workload classes and keep the definition of success.

A useful finding becomes something durable: a revised requirement, a fixture, a declared
presentation, a provider contract, an operating envelope or a diagnostic rule. A model can interpret
evidence and propose a change. It does not promote that proposal into authority.

## 6. The three demonstrations

Each demonstration lists its units in order and the evidence that closes it. First evidence is a
verification task to do before building, not a condition that holds the demonstration back. The
realization of each unit is in [Realization](realization.md).

### The walkthrough: six depths on one rendering operation

The demonstrations show the experience. The walkthrough examines the machinery under it: one real
report-rendering operation, deepened deliberately. Each depth is examined inside a demonstration, and
[Realization](realization.md#the-walkthrough-six-depths-on-one-renderer) says how.

| Depth | What we examine | What we learn | Examined in |
| --- | --- | --- | --- |
| Execution | One renderer on GKE, through the existing SideFX route | Process behavior, resources, concurrency and actual result delivery | Demonstration 1 |
| Access | Its workload identity and permitted dependencies | Whether access remains narrow as the realization changes | Demonstration 1, and again after every change of realization |
| Continuity | Retained input and output, and a controlled interruption | Whether the user's request survives a worker or connection failure | Demonstration 2 |
| Observation | Correlated execution and workload evidence | Whether we can locate a real delay or defect | Demonstration 2 |
| Load | A bounded burst with explicit admission and concurrency | Whether useful throughput improves without harming other interactions | Demonstration 2 |
| Evolution | A qualified provider or presentation revision | Whether the experience improves without unnecessary consumer changes | Demonstration 3 |

The renderer is a Java service, so that the owner's JVM experience guides the investigation of its
process. That is the base. Large-scale ingestion, analytical projections and additional model
providers come after it, in [the progression](#the-progression).

### Demonstration 1: the user completes a real journey

**First evidence.**

- Run the journey as it stands, with the declared in-kernel provider:
  `generate-executive-financial-report` for the pilot's first company, then
  `render-markdown-html-page` on its Markdown digest. Record the outcomes, the durations and where
  the time went. Keep the Markdown digest and the page as the reference the new renderer's page is
  compared with. This is also the fulfillment objective's first data point.
- Open that page as the pilot user in Content, record the route that served it, and retrieve the same
  bytes with the CLI.
- What the page capability's own verification establishes, whether it depends on the Python renderer,
  and what repeating it on the same digest does, so that the acceptance checks and the recovery
  behavior add only what is missing.
- Where the page capability names the target of its render phase, which is what a second renderer
  changes.
- `read-provider-registry`, and the most recent connection and verification as the precedent to copy.
  Whether the registry's binding carries a session between its requests, and whether a server built
  on the MCP SDK for Java answers it.
- What the retained request digest of a call covers, and whether the exchange can carry a trace
  context header.
- What the API host and the identity database retain about reads, stream connections and refused
  submissions.
- How a concurrency limit for one capability is enforced at admission today.
- Which existing identity writer retains feedback. `manage-conversation` is the candidate.
- Which credential a delivery workflow uses to call the API host.

**Units.**

1. The pilot agreement and the service profile, agreed with the pilot user.
2. The owner bootstrap, then the `pilot` environment through the delivery workflow.
3. The provider service: a Java renderer, its acceptance tests against the reference reviews, its
   image by digest and its release. Its own endpoint is the connectivity check.
4. Enter the registry as any server does: a listing and a surface; `connect-mcp-server` returns
   `DECLARED`; the scenarios are declared; `verify-provider-scenario` returns `DECLARED` with the
   verdict `PASS`; an approved flight plan declares the admission.
5. The qualified workload and the first experiment: render it through the registry under different
   concurrency and resource profiles, and declare the first operating envelope and the three limits
   from the result.
6. The page capability's second renderer: the governed revision and the approved presentation
   profile. The in-kernel renderer stays declared and selectable.
7. The route `prepare-executive-financial-review` and its outcome contract.
8. `record-review-feedback`.
9. The service-level evaluation, its checkpointed export, the Cloud Monitoring objectives and the
   alert that reaches the responsible owner.
10. The access checks.
11. The pilot user's journey in the hosted browser: submit, follow, open the review, inspect its
    basis, return later, give feedback. Then the same operation from the CLI.

**Exit evidence.**

- **Submission.** The request returns a run identifier. A request outside the profile is refused with
  its reason.
- **Underway.** The states the user sees are events in the retained trace. Nothing is shown that the
  trace does not contain.
- **Delivery.** The outcome is `DELIVERED`. The page opens for the user in Content, and its digest is
  the receipt's. The required content and source references survived rendering, checked
  independently of the provider. The review separates source facts, calculations, interpretation and
  missing information. The basis names the route and capability revisions, the provider release, the
  presentation profile, the sources and the run (invariant E).
- **Execution.** For each profile tried, on the same qualified workload: the correct completions,
  the tail latency and the resource consumption. The operating envelope and the three limits are
  declared from them.
- **Return.** After closing and reopening the client, the same request and outcome are there
  (invariant B). The bytes opened later have the delivered digest. Opening and refreshing admit zero
  runs (invariant F).
- **Authority and access.** Another signed-in user is refused the run and the page. The provider
  refuses a call without its credential. The renderer's workload identity is refused everything but
  its own credential. Google Cloud refuses a workflow from another repository. A rotated credential
  changes no declaration and no consumer (invariant D).
- **Truthful success.** No run reports `DELIVERED` without its delivery verification (invariant A).
- **Feedback.** The user's feedback is recorded and reads back with the run and the result's digest.
- **Two consumers.** The CLI's run of the same operation returns the same outcome contract with the
  same meanings.
- **Measurement.** Each objective has its first counts, with failures shown. The exported totals
  reconcile with the evaluation, and restarting the export counted nothing twice.

### Demonstration 2: the experience survives a controlled disturbance

A clear failure is acceptable evidence. A false success is not. The test goes through the consumer's
path: submit, interrupt, return, inspect and retrieve. A passing pod probe is one observation
underneath that experience.

**Units.**

1. Choose the disturbances and state each expected outcome first:

   | Disturbance | Expected outcome |
   | --- | --- |
   | The client's connection is interrupted during a run | The run continues. The user returns to the same request and its true state. |
   | A response to the client is interrupted after the admission has occurred | The retried submission returns the original run. |
   | The provider renders the page, its response is lost, and its workload restarts | The declared recovery decides. The render is repeated safely and gives the same bytes, or the outcome stays uncertain and is reconciled. The user sees no unexplained new report, no false failure and no second notification. |
   | The provider is delayed or unavailable while the page is rendered | `NOT_DELIVERED`, with what exists and the next action. The page is then rendered from the retained review. |
   | The renderer slows down, from each of four causes in turn: an oversized input, too much concurrency in one process, resource pressure, and a regression | Each cause is told from the others by the evidence. The user sees true status throughout, and a late delivery is counted late. |
   | A bounded burst: more submissions arrive together than the route admits, and renders arrive faster than one process takes | Accepted work stays attributable and reaches a named outcome. Past each limit, submissions are declined by name and renders are refused by name. Useful completed work rises up to the limits. Observation and retrieval of existing work stay responsive, and failures stay understandable. |

2. Run the journey into each one.
3. Explain each from what was retained: the run's named outcome and trace, where the time went, and
   the provider's trace, logs, runtime metrics and Kubernetes events.
4. Recover on the supported path, and record which of these acts occurred:

   | Act | What happens | New effect |
   | --- | --- | --- |
   | Repeating a read | A retained run or result is read again | None |
   | Continuing retained work | The page is rendered from the review that was already retained | None. The review is not generated again. |
   | Starting a new effect | A new request is admitted and a new review is generated | One, and only on an explicit new submission |

5. Verify what the user sees afterwards.

**Exit evidence.**

- **Interrupted client.** No additional run was admitted (invariants B and F).
- **Interrupted response.** One run and one retained review exist (invariant C).
- **Lost provider response.** One page is retained at the expected digest, and the record says whether
  the render was repeated or reconciled (invariant C).
- **Delayed provider.** No run reported `DELIVERED` without its page. After recovery the page is
  rendered from the retained Markdown, whose digest is unchanged (invariants A and C).
- **Observation.** Each of the four causes was identified from the evidence, or the record says which
  could not be told apart and what evidence was missing. One delayed request is followed from what
  the user saw to the provider attempt responsible.
- **Load.** At each level of demand: the completed, declined and late requests; the oldest pending
  work; the delivery delay; the provider attempts for each logical render; and the observation and
  retrieval measurements taken during it. The record says whether useful throughput improved when
  the per-process concurrency or the resource profile changed. The authority tests pass again
  afterwards (invariant D).
- Each delay or failure is attributed to one situation: before the renderer began, inside the
  renderer, or after the page was ready while the user still saw it as working.
- The interrupted and failed runs read the same after the recovery as before it.
- A disturbance that degrades delivery appears in the service-level evaluation and reaches the
  responsible owner.

### Demonstration 3: we improve the experience from observed use

This closes the learning loop. Without it the MVP has shown delivery. With it, it starts to show an
adaptable product, and it tests the rationale as well as the delivery.

**Units.**

1. Gather the four kinds of evidence from the pilot's use.
2. Take one real finding and decide from the evidence which layer should change.
3. Record the finding, the proposed explanation and what must be preserved: source attribution, the
   required content, authorization and the meaning of completion. A preliminary presentation is never
   labeled as the final verified result.
4. Make the governed change by its route in [Kinds of change](#kinds-of-change).
5. Verify it with the same acceptance cases as Demonstration 1.
6. Return to the user. Compare equivalent workload classes, and compare comprehension, completion,
   retrieval and feedback, not only latency.
7. Retain the improvement in its durable form.

**Exit evidence.**

- The finding, its evidence and its explanation are recorded before the change.
- The candidate's digest, the writer's result and the readback agree, and the closure is
  `PROMISE_CLOSED`.
- For a declaration change, the SFX platform, API host and runtime kernel build identities and the
  provider's image digest are unchanged (invariant G).
- **Evolution.** The change is a qualified provider revision or a presentation revision. A provider
  revision is a new image digest that the same scenarios accept, with both consumers unchanged. A
  presentation revision leaves the provider's image digest unchanged. The access checks pass again
  afterwards. If the finding's change is neither, the first provider revision in
  [the progression](#the-progression) closes this depth.
- Demonstration 1's acceptance cases and the invariant tests pass again. Reviews delivered before the
  change, and any request in flight when it landed, keep the revision they were admitted with
  (invariant E).
- The change is evaluated on four counts: user usefulness, service performance, resource cost and
  change effort. Change effort names the components, teams and releases that had to move.
- The user's response to the revised experience is recorded against the new result, and the record
  says whether the experience improved. "It did not improve" is a valid result.
- The measurement was not made easier: the population and the meaning of fulfilled are the same.
- The record says what was reused or learned for the next comparable change.

## After the MVP

### The progression

The walkthrough is the base. What follows is taken in the order that understanding allows: **first
one worker, then many workers, then the data they share, then distributed processing over that
data.**

| Stage | What we come to understand | Candidates | Starts when |
| --- | --- | --- | --- |
| One worker | One renderer: its process, its access, its recovery, its evidence, its limits and its evolution | The walkthrough, which is the MVP. Then a provider revision promoted by digest across two environments, and the same image on Cloud Run for comparison. | Now. The comparison starts when Demonstration 2 closes. |
| Many workers | Workload scaling and infrastructure scaling as two separate decisions. Dispatch at a controlled rate. Events with independent consumers. | Replica autoscaling and capacity; Cloud Tasks; Pub/Sub; a continuous consumer | The burst shows rendering is the constraint, or a second workload shape appears |
| The data they share | Preserving an artifact, accelerating a read, and the access and consistency behavior a dataset needs | Cloud Storage with references and manifests; Memorystore; Cloud SQL, AlloyDB, Spanner or Bigtable for an application dataset; private connectivity | A result too large or too long-lived for existing retention, a measured read that matters to a named user, or a named application dataset |
| Distributed processing over that data | Moving changes, transforming records and answering analytical questions as separate responsibilities | Batch; Datastream; Dataflow; BigQuery; Managed Service for Apache Spark | The request grows from one company to a cohort or a history |

Two tracks run beside the stages, each on its own trigger. One is a managed API for several
enterprise consumers, which is the API host's decision. The other is a bounded cognitive or retrieval
operation: a second model for the commentary, extraction from a supplied statement, or retrieval over
a corpus.

Every candidate is in the [provider verticals](provider-verticals.md), with its responsibility, its
boundary, what the estate already declares for it and its first experiment. They are candidate
realizations. The plan does not recommend deploying every service.

### Candidates and their triggers

Each item starts on its trigger and reuses the path the MVP built. The renderer's own next steps are
designed in [Realization](realization.md#after-the-mvp), and the rest in the provider verticals.

| Item | Trigger |
| --- | --- |
| A provider evolves independently: a compatible revision, promoted by digest across two environments | Demonstration 3 closes, or its finding points at the provider |
| The same image on Cloud Run, compared with GKE | Demonstration 2 closes |
| The next comparable provider, to measure whether the path got cheaper | The first provider revision is promoted |
| Statements supplied as documents | A pilot user asks for it |
| Replica autoscaling and capacity | The burst shows rendering is the constraint |
| Cloud Tasks, for dispatch at a controlled rate | A constrained provider that the declared recovery cannot protect from accepted work |
| Pub/Sub, for an event | One event has more than one independently authorized consumer |
| The managed API, through Apigee or API Gateway | A concrete managed-API requirement that the current boundary does not meet, and the API host (sfx-api) decides to take it |
| Cloud Storage, for a delivered result or a large input | Continuity or size that existing retention cannot provide |
| A cache for an authorized read | A measured read whose latency matters to a named user |
| An operational database for an application dataset | A named dataset whose access and consistency needs are written down |
| Bulk and analytical processing | A request for a cohort or a history |
| A second model, extraction or retrieval | A finding about the commentary, a supplied statement, or a journey that needs a corpus |
| A Kubernetes-level diagnostic assessment, and a declared diagnostic capture | A disturbance that retained evidence and Google Cloud's observations cannot attribute |
| Telemetry read by the estate | A diagnosis that has to run without a person |
| Infrastructure and release as estate capabilities | An agent has to request such a change through a governed capability |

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
- Each change to these documents is committed when it is made and goes straight to `main` with
  `[skip ci]`.

The program also keeps the shift's measures. It sets no target for them.

| Question | Evidence to retain | From |
| --- | --- | --- |
| How quickly did a real capability become usable through GCP? | The interval from starting Demonstration 1 to its first credible outcome | Demonstration 1 |
| Did the approved change actually persist? | The candidate identity, the writer's result and the readback | Demonstrations 1 and 3 |
| Did a declaration change avoid unnecessary releases? | The capability revisions before and after, with unchanged artifact identities | Demonstration 3 |
| Could we explain and recover from an interruption? | The failure's observations, the recovery and the following outcome | Demonstration 2 |
| Did promotion preserve build identity, and did the contract survive provider evolution? | The tested and deployed image digests; the scenario verifications before and after | After the MVP |
| Did the work become reusable? | The effort for the next comparable provider | After the MVP |

## Not in this plan

- Running the runtime kernel on GKE. Kernel delivery belongs to sfx-api.
- Moving the estate database or the identity database to Google Cloud, or onto a managed engine
  there. Understanding Cloud SQL or Spanner is not a recommendation to move the estate.
- Deploying every service in the provider verticals. They are candidates, and each waits for its
  trigger.
- Google's agent runtime as the owner of SideFX execution.
- A production environment or a commercial commitment. The governed environment is staging until one
  is declared.
- A sample workload, or any service whose only purpose is to exercise a Google Cloud product.
- Every possible interface. The MVP has one primary surface and one second consumer.
- Direct access to a bucket, or a signed link to a result. The MVP keeps the published access
  boundary: the user reaches the review only through what the API projects.

## Coverage of the directions

| Direction and element | Where it is covered |
| --- | --- |
| **Reporting journey.** The machinery does not redefine the application; the question asked of every provider; candidates, not a recommendation to deploy every service | [The argument](#the-argument); [Provider verticals](provider-verticals.md#the-question-asked-of-every-provider); [Not in this plan](#not-in-this-plan) |
| The first walkthrough: one real rendering operation at six depths | [The walkthrough](#the-walkthrough-six-depths-on-one-rendering-operation); [Realization](realization.md#the-walkthrough-six-depths-on-one-renderer) |
| The progression: one worker, many workers, the data they share, distributed processing; the base before ingestion, projections and more model providers | [The progression](#the-progression) |
| 1. Execution: workload shapes; GKE's chain from process to dependencies; two scaling decisions; three limits kept separate; Autopilot and Standard; the Java renderer and the diagnosis; the first experiment; Cloud Run compared; product and learning rationale; Batch | [Realization: execution](realization.md#execution) and [observation](realization.md#observation); Demonstrations 1 and 2; [Provider verticals 1](provider-verticals.md#1-execution) |
| 2. API, networking and identity: Apigee and API Gateway; endpoint stability and behavior compatibility; private connectivity; the consumer's authority and the workload's permission; the access experiment | [Realization: access](realization.md#access); Demonstration 1; [Provider verticals 2](provider-verticals.md#2-api-networking-and-identity) |
| 3. Asynchronous delivery: an event or an explicit operation; the lost acknowledgment; logical operation identity; what to observe; the burst experiment | Demonstration 2; [Realization: load](realization.md#load) and [recovery](realization.md#declared-recovery-behavior); [Provider verticals 3](provider-verticals.md#3-asynchronous-delivery) |
| 4. Artifact storage and caching: exact bytes and a verifiable reference; references and manifests; the three cache cases; the unavailable cache | [Provider verticals 4](provider-verticals.md#4-artifact-storage-and-caching); [Realization: where data and work sit](realization.md#where-data-and-work-sit) |
| 5. Operational databases: the workload's access and consistency behavior decides; no move of the estate | [Provider verticals 5](provider-verticals.md#5-operational-databases); [Not in this plan](#not-in-this-plan) |
| 6. Data engineering and analytics: moving changes, transforming records, answering questions; freshness; the authoring boundary; no unrestricted SQL | [Provider verticals 6](provider-verticals.md#6-data-engineering-and-analytics) |
| 7. AI and retrieval: a bounded model responsibility; similarity as candidate discovery; extraction with source locations | [Provider verticals 7](provider-verticals.md#7-ai-and-retrieval) |
| 8. Operations and delivery: execution explanation and service accounting; one failed request followed to its attempt; keep the delivery machinery; a declaration-only change stays distinguishable | [Realization: observation](realization.md#observation) and [environment and delivery](realization.md#environment-and-delivery); Demonstration 2; [Kinds of change](#kinds-of-change); [Provider verticals 8](provider-verticals.md#8-operations-and-delivery) |
| **MVP strategy.** The user's promise; the path end to end | [MVP objective](#mvp-objective); [section 1](#the-path-end-to-end) |
| The single argument; reducing the scope of change; the independence properties | [The argument](#the-argument); [section 2](#the-independence-the-mvp-sets-out-to-show) |
| Each invariant purchases a freedom; the qualifications; stable is not frozen | [Section 3](#what-each-invariant-buys) |
| GKE: the bounded rendering provider, its boundary, what may vary, the hypotheses | [Realization: the provider operation](realization.md#the-provider-operation) |
| The revealing failure experiment; declared recovery | [Demonstration 2](#demonstration-2-the-experience-survives-a-controlled-disturbance); [Realization: the route](realization.md#the-route) |
| Observability: why the user waited; the correlation chain; attempt identity; where signals originate; what telemetry may carry | [Realization: observing and evaluating](realization.md#observing-and-evaluating) |
| Evidence kinds kept distinct; sampling; a missing span | [Section 5](#four-kinds-of-evidence) |
| Monitoring: four measurements; asynchronous accounting; metrics from retained records; bounded dimensions; submission availability; the operating decision | [Section 4](#objectives) |
| Apigee: consumer independence; admission, observation and retrieval; traffic protection; the acceptance experiment | [Section 1](#two-consumers-and-three-interactions) for the three interactions; [Provider verticals 2](provider-verticals.md#2-api-networking-and-identity). After the MVP, by the direction's own decision test. |
| Storage and caching: the particular result; the delivery sequence; the access boundary; cache rules and tests | [Realization: the route](realization.md#the-route) for the sequence; [Provider verticals 4](provider-verticals.md#4-artifact-storage-and-caching); [Not in this plan](#not-in-this-plan) |
| The runtime-learning cycle; operational control and product learning | [Section 5](#the-learning-decides-which-layer-changes); [Kinds of change](#kinds-of-change) |
| Why each Google Cloud direction, what it costs, its decision test; the Cloud Run alternative | [Realization: what each service is for](realization.md#what-each-google-cloud-service-is-for) |
| Data-intensive boundaries: placement, batching, scaling, interactive work, evidence | [Realization: where data and work sit](realization.md#where-data-and-work-sit); Demonstration 2's bounded burst |
| Governance by kind of change; declaration changes are operational changes | [Kinds of change](#kinds-of-change); [Pace of change](#pace-of-change) |
| The inspectable rationale for each consequential choice | [Realization: decision ledger](realization.md#decision-ledger) |
| The MVP tests delivery and the rationale; the four counts; completion | [The MVP is complete when](#the-mvp-is-complete-when); [Demonstration 3](#demonstration-3-we-improve-the-experience-from-observed-use) |
| **Preferred experience.** The loop; the journey; the six moments; two consumers | [The argument](#the-argument); [section 1](#1-the-user-need-and-the-promised-experience) |
| The variability table; the generic consumer | [Section 2](#2-permitted-variability) |
| Invariants A to F and their MVP tests | [Section 3](#3-foundational-invariants) |
| The service profile; the objectives; the pilot agreement; pace of change | [Section 4](#4-service-expectations) |
| The two loops; the evidence; the learning cycle; retained improvement | [Section 5](#5-evidence-feedback-and-the-two-loops) |
| The three demonstrations | [Section 6](#6-the-three-demonstrations) |
| **The shift.** Use cases 1, 3, 4 and 6: a real objective, a governed change, recovery, repeatable delivery | Demonstrations 1 to 3; [Realization: environment and delivery](realization.md#environment-and-delivery) |
| Use cases 2, 5 and 7: qualifying realizations, provider evolution, a reusable pattern | The registry's scenarios in Demonstration 1; [After the MVP](#after-the-mvp) |
| The two kinds of change; the measures | [Kinds of change](#kinds-of-change); [How the work is delivered](#how-the-work-is-delivered) |

## Sources

Technical sources are in [Realization](realization.md#sources).

| Fact | Source | Checked on 2026-11-11 |
| --- | --- | --- |
| A request-based SLI is a ratio of good to total requests, defined by a good filter and a total filter over delta or cumulative metrics. Custom metric types are allowed, and high-cardinality metrics are warned against. | [Creating custom SLIs](https://docs.cloud.google.com/stackdriver/docs/solutions/slo-monitoring/api/identifying-custom-sli) | Yes |
| A burn rate says how fast an error budget is consumed. A fast-burn and a slow-burn alert are recommended, and a short lookback is oversensitive at low traffic. | [Alerting on your burn rate](https://docs.cloud.google.com/stackdriver/docs/solutions/slo-monitoring/alerting-on-budget-burn-rate) | Yes |
| The example error budget policy applies release decisions to "releases (including data changes)". | [Example error budget policy](https://sre.google/workbook/error-budget-policy/) | Yes |
| Content is deployed to staging from the content delivery branch and is not on `main`. | [Platform SLA, not covered](../sla/product-sla.md#not-covered); [delivery record, 2026-11-08](../analysis/financial-capability-authoring-2026-11-08/delivery-progress.md) | Yes |
| Service objectives defined around critical user journeys. | [Implementing SLOs](https://sre.google/workbook/implementing-slos/) | No. Cited by the preferred experience. |
