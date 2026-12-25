# OV3 objective and route taxonomy

**Status: governing product design requirement, 2026-11-08.** Subordinate to the
[product contract](product-contract.md); applied by the [authoring SLA](authoring-sla.md),
[objective-turn contract](objective-turn-control.md) and [agent-loop indicators](agent-loop-slis.md).
This is a required design and qualification taxonomy, not a claim that every row
is implemented or registered in the estate. The evidence column distinguishes them.

## Foundation: invariants streamline variability

Invariants are the stable structure through which variation is admitted. They apply
to features, requests, human review and UX, capability contracts, procedures,
workflow composition, model workloads and delivery. They are not extra ceremonies
that every request must execute. A simple price lookup and a capability repair
preserve the same request/authority/evidence invariants while following different
workflows. A price lookup does not need to author a feature or fly an engineering plan.

An invariant is a predicate that holds for every member of its declared scope.
Its values can differ: request identity must remain stable, but each request has a
different identity. Determinism means the same admitted inputs, revisions and
relevant state yield the same structural decision; it does not mean market prices,
network responses or user preferences are constant.

A variant is an explicitly permitted dimension of change within that structure.
Some variants are supplied facts or deterministic configuration; others need
inference. Variation is not synonymous with nondeterminism. An inference result is
a retained candidate, then a validated input. It never supplies execution authority.

The estate owns this taxonomy's realization as declarations and compositions.
Identity owns identities, runs and evidence. The consumer presents published
contracts; sfx-api transports/admit requests under its contract; the SDA kernel
executes admitted mechanics. No component acquires another component's meaning.
These rules support the change-independence SLO; they do not establish its attainment.

## Universal request invariants

Every objective request inherits these predicates, including fast paths, resumed
requests and routes with no model calls. Enforcement occurs before the corresponding
effect or claim; it need not introduce another inference turn.

| ID | Predicate | Enforcement and evidence |
| --- | --- | --- |
| OI-01 Identity and continuity | Original request, principal, conversation, attachments and exact source remain attributable across attempts. | Admission/identity contracts and estate recovery; source hashes, original input and continuation refs. Native verification retained 32 prior turns [E1]. |
| OI-02 Source provenance | User meaning derives from identified user sources. Workflow policy, examples, retrieved text and prior model candidates cannot masquerade as user quotations or new authority. | Separate prompt/schema compartments; exact quotation validation plus semantic review. Native rejection proves the guard but also exposes contaminated prompting [E1]. |
| OI-03 Fixed promise | Retain intended outcome, constraints, acceptance and explicit unknowns before business execution; later stages cannot silently weaken them. | Versioned semantic contract, review and amendment rules. Local structured-objective fixtures demonstrate guards; native acceptance remains unproved [E1, E4]. |
| OI-04 Owned route | Every active contribution has a declared route/capability, exact revision and one implementation owner. Missing route is unfinished owned work, not absent agency. | Route contract, resolution and capability/profile bindings. Existing price capability was ranked; its execution was never reached [E2]. |
| OI-05 Deterministic structure | Required structural steps execute from their preconditions without asking a model for permission. Only genuine unresolved choices invoke inference. | State-bound fixed transitions, exact replay and explicit model-call accounting. The MSFT entry confidence gate violated this requirement [E2]. |
| OI-06 Bounded inference | Model identity/role, input sources, admissible choices/output schema and validation are explicit; models cannot expand authority or confer fulfillment. | Declared role, request/response and admission receipts. Native System One choices and bounded DeepSeek entry call observed [E1]; full business path unproved. |
| OI-07 Progressive constraint | Within an unchanged decision-chain revision, preserve fixed values and reduce unresolved decision scope; new evidence requiring expansion creates an explicit forward revision. | Handoff predicate and semantic assessment. Structural fixtures prove 3 → 1 → 0 fields; native chain not yet reached [E1, E4]. |
| OI-08 Authorized effects | Resolve typed references and validate authority/preconditions before effects; reconcile uncertain effects before replay. One active implementation boundary per canonical change. | Admission, exact bindings, effect/retention receipts and boundary handoff. Existing authoring evidence establishes bounded mechanisms, not universal coverage [E3]. |
| OI-09 Durable progress and recovery | Retain completed work, candidate failures and remaining obligations; resume the first unfinished contribution. A known validation failure follows its declared retry rule. | Retained intent/turns, retry identity and effect readback. Original candidate survived two resumptions; the confidence-gated retry failed to advance [E1]. |
| OI-10 Evidence-based fulfillment | A completed run, valid model response or generated artifact cannot alone close a request. Required criteria and audience delivery must be evidenced. | Criterion assessment and delivery readback; missing evidence stays unproved. HTML-delivery history demonstrates why a Markdown receipt cannot close hosted delivery [E3]. |
| OI-11 Truthful UX | Display the same request identity, retained result, progress/wait/failure reason and next obligation across request, review, library and topology surfaces. A refresh reads published state; it does not create a replacement execution. | Published read/stream receipts, reference continuity and online user-visible readback. Governing consumer rule; broad end-to-end coverage is not established by this document. |

## Universal variation taxonomy

These are allowed dimensions, not free-form escape hatches. Every route contract
declares which apply and who can resolve them.

| ID | Variation | Resolution and invariant boundary |
| --- | --- | --- |
| OV-01 Intent | Requested outcome, domain, language, constraints, audience and delivery form | Entry interpretation or exact reuse of an already accepted contract; semantic review. Preserve OI-01–03. |
| OV-02 Evidence/data | Ticker, dates, report contents, attachment size/count, data freshness, history volume and evidence availability | Supplied typed inputs, declared providers, bounded reads and System One reduction. Do not invent missing data or strip original references. |
| OV-03 Resolution | Eligible capability/revision, provider binding, workflow composition and current catalogue | Deterministic compatibility/authority filtering, then System One only when alternatives require inference. Capability names and procedure identities are distinct types. |
| OV-04 Unresolved semantics | Ambiguous intent, competing evidence, mappings, argument values, content or code design | One named model role and bounded output schema per task. Keep unknowns explicit; no broad re-interpretation downstream. |
| OV-05 Operational state | Completed units, failures, transient errors, uncertain effects, budgets and resource availability | Declared deterministic recovery and effect reconciliation; evidence-bound inference only for genuinely unresolved diagnosis. No repeated unchanged broad read. |
| OV-06 Authority/review | Current principal/grants, admitted effects, exact approval revision and required owner decision | Owning component's authority checks and retained decisions. Model confidence and document production never grant or revoke authority. |
| OV-07 Presentation/delivery | Requested HTML/profile, private/public audience, artifact revision and declared destination | Estate presentation/publication workflow plus generic consumer display. UX preserves identity, availability and delivery truth; arbitrary page code has no approval authority. |

## Route families and their internal taxonomy

The IDs below classify responsibilities. They are **not invented installed
capability IDs**, new architecture components or mutually exclusive whole-request
buckets. A request can compose several families, with each handoff retaining its
identity, prior work and unresolved obligations. A concrete route is itself a
capability/workflow with selected bindings. Price/report/provider changes are data
within a route; a missing executable composition is an authoring obligation.

All families inherit OI-01–11. A route may add stronger invariants; it may not weaken
inherited ones. Explicitly mark irrelevant variants as not applicable with a reason.

| Family | Entry/exit obligation | Route-specific invariants | Allowed variants | Resolution and evidence |
| --- | --- | --- | --- | --- |
| OR-01 Interpret/review | Uninterpreted source → accepted semantic objective, or explicit unresolved clarification | Source compartments; exact provenance; interpretation proposal cannot self-admit; initial proposal and known correction dispatch are fixed steps. Semantic admission still requires qualified review. | OV-01, 02, 04, 05; language, candidate content, unresolved user facts, finite correction attempts | DeepSeek only proposes meaning; deterministic validation diagnoses fields; System One reviews meaning. Retain candidate/review/failure/accepted revision. [E1, E2] show the incomplete implementation. |
| OR-02 Retrieve/answer | Accepted information obligation → sourced answer satisfying freshness and audience requirements | Use eligible read capabilities; preserve source/as-of/currency or units; a closed market or stale observation must not be described as today's live quote; no unrelated authoring effects | OV-02–05; symbol, region, date/time, provider and evidence availability | Resolve/choose existing read, bind arguments, read, evaluate and answer. Price capability registration/ranking is proven [E2]; successful current quote retrieval is not. |
| OR-03 Execute/compose | Accepted business obligation → admitted capability results and remaining/fulfilled criteria | Exact capability/contract revisions, typed dependency handoffs, authority and effects; preserve completed branch contributions; no undeclared task expansion | OV-02–06; capability composition, parameters, conditional branches, provider revision, concurrency allowed by contract | Deterministic steps where fixed; System One for declared alternatives; bounded argument variation only where needed. Retain dispatch/effect/assessment receipts. Existing publication composition evidence [E3] is scoped precedent. |
| OR-04 Author/extend | Proven missing route or authorized new feature → available, qualified route; then resume original obligation | Canonical feature/Gherkin and DSL twin as estate rows/JSON; scenario Input → Event → Outcome; profiles/bindings, flight and qualification; independent completed altitudes; no packet-wide rollback | OV-01–07 within original authority; scenario count, dependency/provider, design, bounded source/model variation | Reuse proven scaffold/declaration/promotion mechanisms; infer only unresolved design. Retain feature → scenario → binding → execution → evidence lineage. [E3] anchors actual authoring precedents. |
| OR-05 Repair/recover | Evidenced defect or interrupted work → repaired/reused contribution and resumed original request | Identify exact failed predicate/revision; preserve prior work; no duplicate uncertain effect; known validation failures retry deterministically within budget; exact revision readback; no false blocker | OV-02–06; failure class, retry/reconciliation state, affected unit/revision, bounded diagnosis or source correction | Deterministic retry/reuse when evidence suffices; bounded inference for unknown diagnosis/design; forward revision for a change. [E1] proves failed recovery; [E3, E4] prove retention and local repair mechanisms. |
| OR-06 Render/deliver/publish | Retained content + requested audience → resolvable artifact and online delivery evidence | Exact content/artifact identity, media/profile contract, private/public authority, deliverability and readback; generation alone cannot close delivery | OV-02–07; source content, format/profile, declared styling, audience, destination and revisions | Existing renderer/publication workflows; model only for bounded content/design variation. Retain source/output digests, delivery handle, audience authorization and online readback. [E3] records the unresolved historical HTML obligation. |

Under OR-05, every repair begins with the [owning scenario's canonical Gherkin
in Project code](product-contract.md#canonical-gherkin-starts-every-repair).
Under OI-09, every Transform checkpoint carries [everything required for deterministic
resumption](product-contract.md#deterministic-transform-checkpoints). Changing the
agent, harness or machine preserves both obligations. Apply the [authoring checks](authoring-sla.md#repair-and-resumption-evidence)
to the original request.

Recovery and waiting are states/obligations, not universal authoring detours. A
missing quote, an ungrounded candidate and an expired API session are different
conditions with different owners and legal transitions. Classify from evidence.
Do not turn a price lookup into engineering work merely because a confidence score
is low. Do not relabel missing measurements as missing tooling.

## Deterministic route selection and legal handoffs

1. Recover the original request, evidence and completed contributions. If an
   accepted semantic revision exists, reuse it. Otherwise dispatch bounded entry
   interpretation as a required step; validate and review the candidate.
2. Derive eligible routes from accepted obligations, input/output compatibility,
   exact selected revisions, authority and current evidence. Retain excluded-route
   reasons. Catalogue ranking is a cost aid, not evidence that other tools do not exist.
3. A uniquely determined admitted transition follows deterministically. Where
   genuine alternatives remain, System One selects among those typed references.
   Its result is validated against the same state/revision. Confidence is not a
   gate: no threshold stops the request or decides success.
4. Fix the selected obligation/route; resolve only its remaining typed variation.
   Validate and admit effects, execute and retain evidence before advancing.
5. Success is the invoked capability's declared success outcome; it advances the
   satisfied contribution. A known recoverable failure takes
   the declared recovery edge. Unknown failure retains its diagnostic obligation.
   A real missing owner decision/authority yields a specific wait. An exhausted
   budget yields retained continuation, never fulfillment or a demand to recreate data.
6. Missing executable routes use OR-04 within granted authority, then return to
   the same request. Changed meaning/authority requires an explicit forward revision.
   Fulfillment requires the original acceptance and delivery evidence.

The owner never authorized the .80 semantic-review, business-selection and result-review
gates. They are defects to remove, not thresholds to calibrate: outcome contracts
determine success ([owner decision](objective-turn-control.md#outcome-contracts-determine-success),
2026-11-09).

## Mandatory traceability for every engineering unit

Every capability, procedure, deterministic workflow, model workload and feature/UX
contract must identify the following in its canonical estate definition or its
linked governing contract. Existing definitions may be reconciled incrementally;
do not rebuild proven operational capabilities or invent installed registration.

| Field | Required answer |
| --- | --- |
| Identity/scope | Canonical feature, request/obligation, scenario, capability/procedure and exact revisions; route family and selected route identity |
| Inheritance | Applicable OI predicates and stronger route invariants; explicit mapping to source and evidence |
| Variability | Allowed OV dimensions, typed fields/domains, source provenance, resolution owner/model role; which values are already fixed |
| Boundary | One implementation owner; cross-boundary contract, authority, admissible effects and obligations |
| Transition | Preconditions; deterministic action or genuine inference decision; postconditions, success/retry/wait/failure/continuation edges |
| Durability | Retained inputs/outputs/digests, idempotency/effect reconciliation, completed contribution, next unfinished unit and revision policy |
| Qualification | Predicate checks, exact native evidence refs, semantic/UX/delivery assessment; observed, unproved and refuted claims distinguished |
| Measurement | Applicable SLO/SLI IDs, denominator and revision/environment scope, timing/compute fields, uncovered and censored outcomes |

A stored procedure should enforce its assigned invariant and consume declared
variation; it must not silently become the lifecycle owner of another component.
A deterministic workflow composes those obligations. An inference role resolves a
named remaining variation. A UX surface shows their published meaning and evidence
through stable consumer controls. A new feature composes these contracts and adds
use-case predicates without replacing the foundation.

## Qualification, indicators and current limits

Apply existing `AUT-LOOP-CONTROL-INTEGRITY`, `AUT-LOOP-PROGRESS-INTEGRITY`,
`AUT-PROGRESS-PRESERVATION`, `AUT-RETRY-INTEGRITY`, `AUT-DETERMINISTIC-REPLAY`
and `AUT-AUTHORING-COMPLETENESS`. Do not create a new good denominator for each repair.

Required diagnostic indicators are: request invariant coverage; selected-route
contract coverage; fixed-step model-call count (required zero); source-quote rejection
and corrected retry disposition; preserved/reopened invariant count per handoff;
unresolved decision fields before/after; resumed original-request count; duplicated
effects; original-request fulfillment, latency and cumulative compute. Count failures,
unknown coverage and waits, and separate logical decision scope from semantic quality.
No numerical latency target or measured attainment is established here.

The universal and route taxonomy is governing. Complete estate registration,
backfilled unit mappings, model calibration and population-level measurement remain
implementation/verification obligations. They do not block using proven routes.
The maintained entry repair must map its exact units to this contract and prove the
observed provenance/retry/MSFT regressions locally, then through resumed OV3 execution.
Local fixtures cannot replace native acceptance or online delivery.

## Evidence register

- **E1:** [Native structured-objective verification](agent-loop-verifications/2026-11-08-structured-objective-native-verification.md), runs `81b33fa0-dabd-ce0b-99cc-4e30a8e03d5b` and `ba4dac78-e442-6a1b-c79c-89c558efe77f`. Proven preservation and bounded entry inference; provenance contamination and retry stall; no accepted meaning/business narrowing.
- **E2:** [Exact MSFT conversation/turn readback](agent-loop-verifications/2026-11-08-entry-recovery-native/msft-retained-read.json), conversation `e80a7608-df81-4020-bbc9-9cd85711a06c`, reader run `61d610a2-aedc-14fb-5075-7640a4c44111`. Existing price capability ranked; entry selection .70 rejected by .80 gate before interpretation or quote retrieval. Prior remembered price routing is historical context, not independent proof of a current successful quote.
- **E3:** [Authoring evidence register](authoring-evidence.v1.json) and [authoring SLA evidence table](authoring-sla.md#evidence-is-part-of-the-contract), especially E01–E05 and E10. Actual bounded authoring/retention/feature precedents; distinct unfinished delivery obligations.
- **E4:** [Structured-objective local qualification](../../tools/estate-engineering/structured-objective/qualification.json). Actual SQL guards and fixture model/retention doubles; explicitly not staging model or delivery acceptance.

[E1]: agent-loop-verifications/2026-11-08-structured-objective-native-verification.md
[E2]: agent-loop-verifications/2026-11-08-entry-recovery-native/msft-retained-read.json
[E3]: authoring-evidence.v1.json
[E4]: ../../tools/estate-engineering/structured-objective/qualification.json
