# Product boundary and lifecycle contract

**Status:** governing specification, version 1.4, effective 2026-11-08.
**Ownership:** each component owns and enforces its obligations below. The estate owns the
feature and request lifecycles. This document does not claim estate registration or completed
enforcement in operation merely because the specification is present in Git.

The product objective is that at least **99.9% of independently accepted product changes** are
delivered entirely through estate/identity data, without requiring consumer application, API host or kernel
implementation changes. A necessary new interaction primitive or boundary-contract extension
still consumes the exception allowance. Counts of files, rows, commits or flight steps are not
the unit. Acceptance criteria, scope and identity are fixed before classification.
The [change admission contract](change-admission.md) defines ordered dispositions, primitive
qualification, assigned delivery ownership, consistent repair counting and candidate-scoped
authority/evidence rules. A numerical SLO exception never waives a component boundary.

[The platform component SLA](product-sla.md) defines platform surface objectives and the current
measurement of change independence. Its availability exclusions do not cancel the original
request's delivery obligation. An upstream failure can be outside platform availability while
remaining an unresolved product failure. Availability, latency, durability and fulfillment of
the entire product require their own evidence; 99.9% change independence does not measure them.

The [capability authoring SLA](authoring-sla.md) governs the core authoring service: its invariants
are linked to historical execution evidence, boundaries retain their own work, and completed
progress survives subsequent failure. One implementation boundary is active per canonical change,
with retained handoffs before changing owners. Missing verification is actionable work, not a
blocker; an authoring blocker requires evidence of regression in a required previously proven path.
Its correctness requirements and proposed numerical targets are distinguished explicitly.

## Architecture components and vocabulary

The product has four architecture components. The estate is two connected databases: the estate
database and the identity database, which gives the estate its identities. Use these names in
documentation, plans, requests, reports and estate declarations.

| Component | What it is | Where it runs | Source |
| --- | --- | --- | --- |
| Consumer application | The SideFX front end: hosted browser, desktop, installed CLI and installer publication. It collects intent and review decisions and presents published results. | User devices; the browser front end is served from sidefx-web-staging | sfx-platform |
| API host | The host of the declared SideFX API: authentication, admission, transport, and published read, delivery and stream contracts | Remote, on Azure staging | sfx-api |
| Kernel | The SDA (scenario-driven architecture) kernel: the runtime. It executes admitted mechanics and realizes declared provider profiles. Its conformant languages are Node, Python and C#. | An Azure image | scenario-driven-architecture; delivered by sfx-api |
| Estate: estate database | The declarations: capabilities, contracts, features and scenarios, dependencies, provider profiles, ports and bindings, flights and evidence | Remote, in the cloud | Meaning owned by sfx-embody; changed only through admitted writers |
| Estate: identity database | The estate's identities: principals, roles and grants, model identities and durable conversations | Remote, in the cloud | Schema and writers held today in sfx-dal, legacy technical debt to be retired |

**Flow.** Everything except the consumer application runs in the cloud. The consumer application
calls the API host. The API host admits the request, and the kernel executes it against the
estate. Results return to the consumer application only as API projections: published reads, run
results and event streams.

**The consumer application depends only on the API host.** It reads and changes estate and identity
data only through what the API projects. Neither it nor any service it deploys holds a database
client, connection string, database credential or data-access library, sfx-dal included. When the
consumer application needs something the API does not project, it requests it from the API host or
the estate owner. It does not reach around the API.

**sfx-dal is legacy technical debt.** It is the data-access layer that holds the identity database's
schema and generated writers today. Nothing takes a new dependency on it, and it is to be retired.
Until then, identity schema changes still land there.

**Declaration determines language, up to the profile schema boundary** (SDA ADR-0019, "The profile
schema is the architecture boundary"):
- A provider profile names its language. The kernel's generic resolver turns that declaration into
  a provider instance and invocation.
- The kernel runs Node, Python and C# provider profiles. A capability that needs Python or Node
  declares a Python or Node provider profile.
- A profile in one language that starts another language as an operating-system process is a
  declaration choice. Its failures belong to that declaration; they are not evidence about the
  kernel's languages.

Vocabulary:
- Say *consumer application*, *API host*, *kernel* or *SDA kernel*, and *estate*. The estate's two
  databases are the *estate database* and the *identity database*.
- *Runtime* means the kernel.
- *Host* means the API host. Estate text saying a provider runs "on the host" means the kernel;
  correct that text when the declaration is next revised.
- A *provider* is a declaration in the estate database that the kernel realizes. It is not a fifth
  component.
- Do not use *kernel host*, *execution runtime* or *host runtime*. Each one merges separate
  components.

## Boundary contracts

All exchanges carry a contract identity/version, request/correlation identity, relevant revisions
and provenance. Mutations also carry an effect identity, expected revision and authority basis.
Receivers validate against trusted local authority; a displayed action or model assertion is not
authorization. Domain data can be transported and displayed without transferring interpretation
or lifecycle ownership to the transporter.

| Boundary and owner | Admissible payload | Authority and effects | Receiving obligation and evidence |
| --- | --- | --- | --- |
| Estate → consumer via published API; estate owns meaning, platform owns UX | Versioned presentation/data declarations, artifact identities, available actions, eligibility reasons, observations and recovery dispositions | Authorized reads permit display; declarations do not authorize runs | Consumer validates supported primitives, preserves revisions/identity and renders in already mounted client-owned panes. Evidence: declared/supported versions, rendered result or named incompatibility. |
| Consumer application → API host; sfx-api owns admission | Intent, typed input, attachment references, selected action reference, expected revision, effect/retry identity, review decision | Authenticated actor and independently verified scope authorize only the requested effects | Host authenticates and authorizes, preserves input/correlation, returns durable receipt or named refusal. Client identity fields cannot establish authority. Evidence: actor, authority decision, admission/retention receipt. |
| API host → estate database; sfx-embody owns routing and lifecycle | Published operation reference, opaque typed input, verified actor/authority context, execution constraints | Only admitted operations and effects within scope | Resolve the declared contract without host branches interpreting domain fields or selecting business workflows. Evidence: operation/revision binding and retained request lineage. |
| Estate database → kernel and the provider declarations it realizes; kernel owns mechanics, provider owns its effect | Declared execution structure, resolved bindings, inputs/references and effect constraints | Applicable execution/provider authority permits specified effects only | Kernel executes declared mechanics; providers enforce effect constraints and return receipts. Neither invents domain policy or fulfillment. Evidence: resolved revisions, execution testimony, effect identities and receipts. |
| Identity database → authorization consumers; the identity database holds canonical identity (written today through sfx-dal, legacy debt) | Verified actor/model identities, model roles, grants/relationships, scope, expiry, revocation and conversation ownership | Identity authority establishes these facts; models cannot grant themselves permissions | Host/estate/providers enforce scope and validity. Credentials remain in their credential boundary. Evidence: identity revision, authority decision and revocation/expiry readback. |
| Execution → estate evidence → consumers; estate owns retention and fulfillment | Outcomes, artifacts, effect receipts, checkpoints, failure dispositions and lineage | Testimony establishes observed facts only within its coverage | Retain provenance; distinguish observed, inferred, missing and unverified facts. Evidence: independent readback under original request/run/artifact identities. Exit zero is not fulfillment. |

Missing or incompatible contracts return a named disposition and retained obligation; they do
not trigger bespoke consumer routing. No direct consumer database access or new API host or kernel
implementation is authorized by this specification.

## Invariants, enforcement and evidence

| Invariant | Predicate | Enforcing owner | Required evidence |
| --- | --- | --- | --- |
| Authority containment | Every admitted effect lies within actor authority, scope and applicable revision/policy | Host admission and estate/provider effect boundary | Actor, authority decision, selected operation and effect receipt |
| Consumer compatibility | Required interaction/presentation primitives are supported by published consumer contract versions | Estate declaration selection and consumer validation | Required/supported versions; rendering or named refusal |
| Read purity | Opening, refreshing or selecting admits zero runs and causes zero domain mutations | Consumer dispatch and API read handlers | Read/subscription trace; access logging is permitted |
| Revision coherence | Execution uses the approved basis or a variation expressly allowed by its pinned resolution policy | Estate resolution/admission | Authorized basis, resolved revisions, lineage |
| Durable acknowledgement | An acknowledgement refers to durable input/work recoverable by identity | Owning estate/identity persistence writer | Independent readback of original request, attachment references and state |
| Retry integrity | Reusing an effect identity cannot silently produce a new effect; uncertain effects reconcile before retry | Estate workflow and effect-owning writer | Existing receipt, idempotency result or reconciliation evidence |
| Transition legality | Each lifecycle transition satisfies declared preconditions, authority and evidence | Estate transition capability | Prior/resulting state and revision, transition identity, authority receipt |
| Fulfillment integrity | Every required criterion has accepted evidence and deliverables are accessible to the intended audience | Estate fulfillment workflow | Criterion-level results and audience-appropriate delivery readback |
| Boundary independence | Compatible estate variation requires no consumer/host/kernel implementation change | Contract qualification and estate acceptance | Estate revisions exercised against application build identities |
| API-only consumer dependency | The consumer application reaches estate and identity data only through API projections, with no database client, credential or data-access library | Consumer application build and API host admission | Consumer dependency manifests and deployed configuration free of database access; API receipts for every read and change |

Digests establish byte identity, not permission, correctness or fulfillment. The platform tracker
can validate an evidence projection's shape and consistency; it cannot attest that an external
receipt is true. Evidence verification and classification remain with their canonical owners.

## Variability and sensible coupling

Workflow composition, routing, inference/model identity and role selection, context budgeting,
domain schemas, eligibility, lifecycle, recovery and presentation composition are estate/identity
variants. Inference may be nondeterministic; its selection and authorized effects remain subject
to deterministic contracts. Large data is retained by reference and reduced by estate model
orchestration; consumers and hosts do not acquire model-routing policy.

Consumers share protocol versions, typed envelopes, identities, revisions, artifact/digest
semantics, generic interaction primitives, session semantics and delivery/stream receipts.
These are intentional coupling. They do not share domain capability-name switches, workflow
state machines, acceptance calculations or model-provider policy.

Compatible fields and declarations using supported primitives require data changes only.
A new native/browser interaction, new security primitive, or intentional incompatible protocol
revision may require consumer code. Record it as an exception with its boundary deficiency;
do not redefine it as an estate-only success. Host and kernel changes follow the same rule.
Ordinary, invariant and security repairs requiring these implementation changes count the same
way when their accepted product change is in scope. The [source primitive inventory](primitive-inventory.v1.json)
provides concrete qualification references; operational support requires the pinned target-build
inventory readback and receipts. The [content delivery boundary](content-delivery-boundary.v1.json)
assigns sfx-api accountable host ownership while retaining estate/identity/provider/consumer roles.

## Canonical request and feature lifecycle

The estate retains the request, attachments and conversation identity before acknowledging it.
It first resolves an existing eligible route. A temporary dependency failure or incomplete
discovery is not proof of a missing workflow.

| Transition | Preconditions and authority | Evidence / durable result |
| --- | --- | --- |
| Retained request → route resolved | Route satisfies intent and published contracts under current authority | Original request/input identities, selected workflow revision, resolution basis |
| Retained request → routing gap | Discovery establishes the missing obligation | Retained gap and discovery evidence linked to original request |
| Gap → feature declared | Engineering authority permits authoring | Canonical feature identity, acceptance criteria and missing routing obligation |
| Feature declared → reviewable | Feature/Gherkin, DSL twin, workflow composition and flight are linked by revisions | Database rows/JSON with canonical identities; professional HTML design/flight review bound to an immutable manifest |
| Reviewable → authorized | Applicable authority permits the manifest's effects/revisions; existing delegation may suffice | Authorization receipt bound to review manifest and scope |
| Authorized → executing | Authority is still valid and step dependencies are satisfied | Flight revision, actor, resolved dependencies and effect identities |
| Executing → verifying | Effects have sufficient receipts for declared verification | Actual receipts, revisions and remaining obligations |
| Verifying → available | Required criteria pass and route is discoverable/selectable | Verification testimony, independent readback and route-resolution evidence |
| Available → original request resumed | Retained request, data and authority remain compatible | Continuation linked to the original request and new workflow revision |
| Resolved/resumed request → executing → delivery verification | Selected workflow and authorized effects satisfy the request | Execution/effect receipts followed by criterion and delivery readback |
| Delivery verification → fulfilled | All original obligations are satisfied for the intended audience | Fulfillment receipt with acceptance and accessible deliverable identities |

The HTML is the human representation of the immutable review manifest, not executable authority.
An approval click submits a decision; the receiving authority binds it to the manifest revision.
Neither editing HTML nor a client-enabled button can expand approved effects. These transitions
do not require a new service, filesystem authoring or redundant human approvals.

Failures retain the original request and return the affected obligation, evidence, owner and next
admissible action: **retryable** (estate retry policy), **effect uncertain** (reconcile identity),
**dependency missing** (linked engineering obligation), **authority required** (precise missing
scope), **revision conflict** (reread/reconcile), or **cancelled** (authorized cancellation retained).
No retry or dependency failure counts as fulfillment. Changed features/plans create new revisions;
completed effects preserve original lineage, and authorization is reused only within recorded scope.

## Measurement boundary and implementation status

The estate supplies canonical accepted-change identities, classifications, revisions, builds,
delivery and acceptance receipts through a published read/export. Identity supplies verified
ownership/authority. Platform tooling consumes the [measurement contract](measurement-contract.md),
deduplicates and reports evidence; it does not create capabilities, accept features, decide
fulfillment or implement this lifecycle. Missing register coverage is visible and cannot report
99.9% attainment.

The platform tracker enforces measurement identity, revision binding, source/environment
separation and coverage checks. Live enforcement of each product boundary remains evidenced by
its owning component's receipts; this documentation update does not claim an estate migration,
deployed provider or new kernel behavior. The authoring SLA declares correctness requirements
and separately records numerical performance proposals. Other numerical end-to-end targets remain
undeclared until their units, owners and coverage are established; no proposal implies attainment.
