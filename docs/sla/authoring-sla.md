# Capability authoring service level agreement

**Status:** governing authoring contract, version 1.8, effective 2026-11-08.
**Ownership:** the estate database owns the declarations; the identity database owns identity, runs and
evidence. Each of the five architecture components is accountable for its own boundary.
This agreement sits under the [product contract](product-contract.md).

The [objective and route taxonomy](objective-routing-taxonomy.md) supplies the
foundational invariants and permitted variability for every feature, request, UX,
capability, procedure, workflow and model workload. Invariants streamline variation;
they are stable contracts, not mandatory engineering ceremonies for ordinary requests.
Each authoring unit must identify inherited and route-specific invariants, typed
variation, enforcement, legal transitions and actual evidence. Existing operational
definitions are reconciled forward without erasing their proven work.

The [deterministic authoring workload contract](authoring-workloads.md) and
[workload catalogue](authoring-workloads.v1.json) apply these rules to the maintained
00–06 estate-engineering stages and independent readback. They define each unit's
inputs, outputs, ownership, replay and measurement obligations. Numerical workload
budgets remain explicitly proposed until qualified measurement and activation.

OV3 owns an authorized authoring request through delivery. It retains the request, inputs,
completed work and evidence; advances through explicit boundaries; and resumes unfinished work
without requiring the user to reconstruct the request. Ending an execution or model turn does
not end that obligation.

**Authoring progresses forward. Completed work is not rolled back because later work fails.**
**Not yet verified is a verification task, not a blocker.** A blocker requires an evidenced
regression of a required, previously proven path under comparable contract conditions.

## Evidence is part of the contract

Every invariant below names a historical anchor. The [evidence register](authoring-evidence.v1.json)
preserves run/flight identities, observed results, connected altitude chains and claim limits.
The [research](../analysis/ov3-authoring-history-2026-11-07.md) and
[creation contract readbacks](../analysis/ov3-authoring-history-2026-11-07/creation-contracts.json)
are supporting evidence, subordinate to this agreement.

A historical success establishes what its actual expectation checked. It does not automatically
establish every input, another revision or every feature criterion. An absent join, incomplete
history read or missing test is not evidence of inability. Use the known working path and verify
only the relevant unresolved conditions. A context window that omitted the evidence cannot
invalidate that evidence or justify restarting discovery from zero.

| Ref | Real historical observation | Supported claim and limit |
| --- | --- | --- |
| E01 | [Build closure][build]: promise `cap-publication-lifecycle-build-c0ded915`; `COMPLETE`, `CLEARED`, four passed steps, two closed build obligations | Draft, promise, plan, installed procedure, declaration and readbacks are linked. Build closure is distinct from feature fulfillment. |
| E02 | [Installed capability][installed]: `publication-lifecycle`, document `sha256:db0a3fdc6dec7fc3cb1d1245d7e6da65dc597d4d1788889b0a1ed4cdb284ac95` | Its scenario connects `publication-request.v1` → event authority `publication-lifecycle.v1` → `publication-request-result.v1`, with operations and bindings. |
| E03 | [Change admission][admission]: `capability-from-dsl` is `ADMITTED`, payload `capability-from-dsl-change.v1` | Existing typed DSL declaration admission; E01 separately proves an executed declaration/readback. Registration alone is not execution. |
| E04 | [Financial-report flight][financial]: `f7231edd-445d-4549-a978-cf9249a7f6fc`; original `VERIFIED`, finalizer draft `ready: false`, renderer `NOT_RUN` | O1 stays closed after O2 fails; original inputs and remaining obligations are identifiable. Final HTML delivery is not established. |
| E05 | [Checkpoint][checkpoint]: conversation/thread `c49db847-14d0-4170-b681-c989c678d704`, thread revision 9, covered sequence 2 | Completed knowledge, original-flight evidence and next action survive revisions. Read the current revision before updating. |
| E06 | [System One assessment][system-one]: `jev-1.14.0`, 21,655 input tokens, 248 output tokens | Bounded evidence interpretation selects reuse and identifies the drafter mismatch. Interpretation grants no execution/acceptance authority. |
| E07 | [Step history][altitudes]: 147 passed semantic declarations, 221 passed engineering changes, 152 passed installed-source reads, 131 passed declaration reads | Actual engineering precedents; selected step counts are not unique features or SLA attainment. |
| E08 | [Design flight][design]: `4e5bdf0e-cad7-4351-8468-8fa7375cec9b`; feature Gherkin `SECTION_READY`, scenario design `NO_SECTION`, later sections `NOT_RUN` | Four altitude-specific responsibilities reference one specification and target. Feature design passed; this flight did not complete every altitude. |
| E09 | [Assignment/start report][resumption]: `6ab28617-4551-47b8-b19a-baee0ab84bc1`; workers `ASSIGNED`, delivery `ONE`, three units `RECORDED` | Assignment/start precedent. Missing recording/execution joins mean a passed start of `prove-workflow-resumption` is not proof of finished resumption or exactly-once effects. |
| E10 | [Selected feature context][feature]: `publication-lifecycle`, capability 111846, feature 11684, feature version 183856, definition 266883, selected estate 34; one scenario and one selected-estate reference | Concrete canonical feature/version/scenario linkage for the same capability in E01–E02. The read also returns composite feature-reference constraints. This establishes structural identity, not all semantic acceptance criteria. |

E10 → E02 → E01 connects one capability's canonical feature/scenario, typed contracts and bindings,
recorded installation/readback and build closure. E08 is a separate partial design flight.
E04–E05 connect the original failure to retained continuation knowledge. Do not combine these
different examples into a fictitious single successful end-to-end authoring run.
The current feature/document readbacks connect by capability identity; they do not establish
that every current revision or document digest was the one installed by the historical build.

## Authoring invariants

| Invariant | Required predicate | Evidence and next evidence-producing action |
| --- | --- | --- |
| Canonical identity | Request, feature, scenario, capability, workflow, flight and evidence remain linked by identity/revision | E10 proves selected feature/version/scenario references; E02 supplies the same capability's contracts; E01 links its draft/promise/plan/build. E08 separately proves specification-bound design stages. Reuse these mechanisms and recover each candidate's exact references. |
| Fixed promise | Scope and acceptance criteria are retained before execution; failure cannot silently narrow them | E01 retains two build obligations; E04 retains all three original obligations although only one closed. |
| Bounded responsibility | Every scenario expresses Input → Event → Outcome, admissible conditions and its contribution to the promise | E02 supplies actual scenario/contracts; E08 separates feature, scenario, provider and topology design. |
| Contracted execution | Operations have typed inputs/outcomes, resolved bindings, authority, revisions and declared effects | E03 supplies the admitted payload/writer; E01 records execution and independent readbacks. |
| Boundary ownership | Each owner performs its own work; domain lifecycle meaning stays in the estate | E01 attributes installation/declaration to estate capabilities; E05 uses the identity conversation writer. Broad build-independence comparison is separate verification work, not a stop. |
| One active implementation boundary | One implementation owner is active per canonical change; completed contribution is retained before handoff | E01 proves ordered recorded stages. Cross-owner active-boundary state still needs its specific receipt; stage ordering alone is not that proof. Continue owned work while obtaining that evidence. |
| Forward-only progress | Later failure preserves completed work, receipts and retained compute outputs | E04 preserves O1; E08 preserves the passed feature stage; E05 preserves completed knowledge and unfinished work. |
| Safe resumption | Resume the first unfinished obligation and reconcile uncertain effects before retrying writes | E05 supplies a durable checkpoint; E09 supplies assignment/start precedent. Read actual effects/stages for the retry; a capability name is not complete resumption proof. |
| Deterministic construction | Fixed admitted inputs determine structural derivation/validation; model proposals are retained inputs | E03 and E01 connect admitted construction to a real build. Compiler/promoter contracts are retained. Repeat-output equivalence is a targeted verification task, not a blocker. |
| Evidence-based completion | Declared, available and original request fulfilled require distinct evidence | E01 closes a build promise; E04 remains deviated with delivery work unfinished. Compiler/model return alone is not fulfillment. |

These are governing requirements grounded in observed mechanisms, not a claim of universal
measured conformance. Remaining verification stays actionable and cannot become a blocker merely
because it is listed here. Preserve exact historical expectations and revisions when reusing proof.

## Boundary ownership and forward handoffs

Feature, scenario, capability/profile, resolution/execution and evidence are **altitudes**.
The five architecture components are the estate database, identity database, SFX platform, API host
and runtime kernel. The [product contract](product-contract.md#architecture-components-and-vocabulary)
defines them, their flow and their vocabulary. The **ownership boundaries** below are those five
components. Several altitudes can be completed within one implementation boundary.

| Boundary | Its work | Meaning it does not acquire |
| --- | --- | --- |
| Estate database | Declarations: canonical meaning, authoring workflow, composition, model routing, recovery, qualification and fulfillment rules; dependency and provider declarations, port bindings and the capabilities over them | SFX platform, API host or runtime kernel implementation |
| Identity database | Identity, runs and evidence: principal and model identities, roles, grants, ownership and durable conversations, written through its admitted writers | Declarations |
| API host | Authentication, generic admission/transport and published delivery/read/stream contracts | Capability-specific authoring, routing or acceptance policy |
| Runtime kernel (SDA kernel) | Execute admitted mechanics and declared provider profiles in Node, Python or C#; enforce declared effect constraints; return testimony and receipts | Domain meaning, feature acceptance or workflow invention |
| SFX platform | Collect intent/review decisions and present published progress/results, depending only on the API host | Authoring orchestration, estate acceptance calculations or database access |

Calling an existing published API/provider does not open implementation work in that boundary.

**Adding a provider is estate work.** Declaring a `DEPENDENCY` in `sidefx:dependencies` and its
provider profile, binding it to a port and authoring capabilities over it are estate database changes.
`tree-sitter-csharp` (`parse-csharp-source`) and `cpython-hashlib-bounded-v1` (`python-hashlib`) were
introduced this way; sfx-api source references neither. The profile's declared language (Node,
Python or C#) selects how the kernel runs it. Estate text saying a provider runs "on the host" means
the kernel; the API host does not execute providers. Presume estate work. Claim implementation work in
another component only with evidence that no conformant provider declaration can realize the
dependency, recorded with the same four elements as a blocker.

For a genuine cross-component implementation change, close and retain the current contribution
before activating the next owner. Do not split one product change into artificial acceptance
units to conceal required boundary changes.

A handoff retains the original request/change identity, owner, completed scope, exact input/output
revisions, verification/effect receipts, retained artifacts/model outputs, remaining obligations,
next owner/operation and authority basis. Update through the owning writer's revision semantics.

If A completes and B fails, A remains completed for its recorded revision. Resume B from its own
partial work. Changed inputs may require affected results to be requalified in a new revision;
retain the old results and lineage. Do not erase history, reset all altitudes or demand retained
inputs again. An uncommitted action cannot be labelled completed; it does not undo prior progress.

## Invariant workflow and controlled variability

| Fixed stage | Retained result | Variation admitted as data |
| --- | --- | --- |
| Recover request/current state | Intent, attachment refs, authority, checkpoint, unfinished obligations | Subject, data volume, actor, prior progress |
| Resolve reuse/missing work | Evidence-linked route and exact unresolved obligation | Reuse, procedure promotion, composition or new implementation |
| Establish feature/initial flight | Feature/Gherkin and DSL twin as database rows/JSON, promise, flight identity/stages | Vocabulary, acceptance criteria, scenario count |
| Scaffold scenarios/contracts | Input → Event → Outcome, effects, dependencies and mappings | Types, profiles/providers, composition topology |
| Resolve missing variation | Validated retained model output or admitted reused structure | Model identity/role, bounded context and inferred values |
| Build/execute under authority | Fixed revisions, compilation/admission, step/effect receipts, readbacks | Exact source, parameters, eligible provider binding |
| Qualify/handoff | Criterion results, available route, completed-boundary receipt | Proof inputs, expected outcomes, audience |
| Resume/fulfill original intent | Original request linked to delivered result and fulfillment evidence | Requested artifact or business outcome |

Recovery applies at every stage. Persist bounded model outputs and computation before treating
them as completed; reuse valid completed computation. Interrupted attempts retain known cost and
resume from the last durable point. Unknown usage is not zero usage.

System One reduces dense registry/run/flight evidence and makes typed choices. Larger inference
receives the bounded variation and relevant references. Model identity, role, context and usage
belong to declared estate/identity records; an API key is not conversation identity. Model text
cannot expand authority, alter acceptance criteria or silently close an obligation.

The [typed objective-turn control contract](objective-turn-control.md) applies to
every turn: deterministic estate state and admission, System One selection among
typed admissible actions, and generative models only for bounded variability.
Free-form model tool selection and a repeated-call stop are not a substitute for
contracted progress, recovery and evidence-based fulfillment. Its recorded failure
and source revision distinguish the required correction from installed behavior.
The observed generative action loop is classified as open technical debt
`AUT-DEBT-OBJECTIVE-CONTROL-001` in that contract. Model names may vary through
identity bindings; the separation of deterministic control, typed System One selection
and bounded generative variability is invariant. Fixed transitions require no inference.

Natural-language interpretation begins at the estate front door and must produce a
retained structured objective contract. Downstream inference preserves that meaning,
operates on typed obligations/state, and progressively narrows unresolved decisions.
Each successful altitude adds stable invariants; later models cannot silently reopen
them. Evidence-driven changes use explicit forward revisions while preserving prior
work. The [entry and progressive-constraint rule](objective-turn-control.md#natural-language-entry-and-progressive-constraint)
defines the required handoffs and distinguishes this obligation from the currently
observed typed routing around a raw objective.

Select the construction route in this order:

| Established condition | Existing route | Retained result |
| --- | --- | --- |
| A capability fulfills the responsibility | Reuse its admitted revision | Matching contracts, authority and applicable execution evidence |
| An installed procedure supplies the operation | `promote-stored-procedure-capability` within authorized effect scope | Derived declaration and actual invocation/readback evidence |
| Existing capabilities fulfill it together | Capability plus `CAPABILITY_WORKFLOW` declaration through `model-declare-semantic-object`; instance through `start-workflow-run` | Declaration revisions, ordered stages, bindings, expectations and run identity |
| Implementation or binding is genuinely missing | OV3 authors only the missing variation; compile fixed DSL through `compile-capability-dsl` and declare through the admitted `apply-declared-change` route | Fixed source/contracts, admission, execution and independent readbacks |

The [retained construction procedure](../analysis/ov3-authoring-history-2026-11-07.md#repeatable-capability-creation-procedure)
supplies the inspected promotion and DSL-declaration input shapes. Revalidate only relevant
changed contracts; preserve proven precedents. Promotion is a composite mutation, not discovery.
Do not repeatedly use the analytical read-only drafter for stateful workflow creation.

Where the declared flight requires human review, HTML represents its immutable review manifest;
it is not executable authority. Optional research HTML publication is not a dependency of
capability creation. Presentation/review obligations do not erase completed authoring or prove
that authoring machinery is unavailable.

## Blocker classification

Reserve **blocker** for an evidenced regression of a required, previously proven path under
comparable input, authority, binding and revision conditions. Its record must contain:

1. The passing run/flight, expectation and applicable contract basis.
2. The current observed failure, expected/actual result and affected obligation.
3. The relevant input/authority/revision/dependency comparison, distinguishing regression from
   changed requirements or an inapplicable precedent.
4. Why this failure prevents the specific required operation through an existing admissible
   route, plus its owner and next repair/reconciliation action.

Without this evidence, uncertainty, missing verification, incomplete discovery/history and new
variation are work to perform, not blockers. A failed attempt is not automatically a regression;
it still creates repair work. Continue useful authorized work. Uncertainty does not authorize
an unadmitted effect or an unsupported success claim.

A regression narrows the affected operation, not the whole request. OV3 owns its repair through
the retained workflow. A model's claim that a tool is missing must be checked against registry,
contracts and precedents. Empty activity projections cannot negate E07's passing declarations,
installations and readbacks. An operation that once worked may need repair; the evidence does
not disappear because an agent omitted it from context.

## Objectives and measurement

The [authoring SLI definitions](authoring-slis.md) distinguish original-unit qualification,
drafting, build execution, intervals between stages, rework and coverage. The visible
[baseline register](authoring-sli-baselines/README.md) records actual historical measurements
and their sources. Reuse these observations for continuous improvement; neither missing joins
nor proposed performance targets prevent measurement of the evidence already retained.

[Objective declarations](authoring-objectives.v1.json) mirror these tables. Correctness requirements
are governing. Numerical performance proposals are expressly proposed, not measured attainment
or already approved commitments. Missing measurement is an integration task, not a blocker to
proven authoring operations.

| ID | Governing correctness requirement | Target and unit |
| --- | --- | --- |
| AUT-DURABILITY | Acknowledged requests and completed outputs recoverable with input/artifact refs | 100%; request and stage acknowledgements reported separately |
| AUT-BOUNDARY-INTEGRITY | Owned, authorized, revision-bound effects; one active implementation boundary | 100%; effects and handoff transitions reported separately |
| AUT-PROGRESS-PRESERVATION | Later failure/revision retains completed records/evidence and explicit affected requalification | 100% of recovery/revision transitions |
| AUT-RETRY-INTEGRITY | Reconcile effects before retry; no duplicate completed effects under one identity | Zero duplicate-effect violations |
| AUT-FULFILLMENT-INTEGRITY | Fulfilled claims have criterion evidence and audience-appropriate delivery readback | 100% of fulfilled claims; zero unsupported claims |
| AUT-BLOCKER-INTEGRITY | Blocker claims contain the regression evidence required above | 100% of blocker claims; unknown is not blocked |
| AUT-DETERMINISTIC-REPLAY | Qualified structural replays with fixed source/contracts/profiles/state produce equivalent declared outputs | 100% of qualified replays; inference is not deterministic construction |
| AUT-AUTHORING-COMPLETENESS | Every published or declared-ready authoring delivery has all applicable profile obligations verified at its exact revisions | 100% of first publication/readiness claims; rolling 30 days; no spendable error budget |
| AUT-LOOP-CONTROL-INTEGRITY | Every loop attempt obeys typed action/state/authority control; inferred action selection uses System One and generative outputs remain bounded candidates | 100% of loop attempts; rolling 30 days; no spendable error budget |
| AUT-LOOP-PROGRESS-INTEGRITY | Every issued turn disposition has verified progress or a legal, retained recovery/wait/continuation; no-progress cannot silently abandon or fulfill the request | 100% of turn dispositions; rolling 30 days; no spendable error budget |

Correctness violations have no spendable error budget. Unknown coverage is not conformance.
The [agent-loop indicators](agent-loop-slis.md) define these two objectives, population
coverage, failure counting, performance diagnostics and the observed debt baseline.
Progress integrity measures correct handling of progress and failure; it is not a claim
that every turn successfully advances delivery or that every request finishes on time.
The existing **PLT-CHANGE-INDEPENDENCE** objective remains ≥99.9% of independently accepted product
changes delivered through estate/identity data only, cumulatively, under its existing register.

### Authoring Completeness

**AUT-AUTHORING-COMPLETENESS is a governing SLO, not a performance proposal.** Its SLI is
authoring deliveries whose first publication/readiness claim had every applicable obligation
verified, divided by all first publication/readiness claims in the rolling 30-day window.
The unit is the canonical authoring delivery identity and immutable revision. Capabilities,
workflow stages, files, model calls and retries are child diagnostics, not extra denominator units.
MCP exposure, promotion and explicit ready/complete reports all count as claims; omitting a
readiness receipt cannot hide a published delivery. Link every published artifact back to its
delivery; unresolved identities make coverage incomplete, never improve the rate.

The [completeness profile](authoring-completeness-profile.v1.json) specifies the fixed checks
and conditional obligations. It covers canonical feature and Gherkin/DSL authority; bounded
scenarios and contracts; admitted executable bindings; workflow composition and applicable
model identities/roles; catalogue discoverability; revision-consistent readback; and the
execution evidence required for the claimed readiness level. These reuse the E01–E03/E10
mechanisms above. Original-request fulfillment remains a separate obligation.

For MCP-published capabilities, three distinct, relevant inquiry examples must be retained in
the canonical document and the catalogue, and must agree. Template text for another
responsibility does not qualify. Technical-debt classification must be explicitly derived from
current lineage. `NULL` is not a completed classification; a false classification can correctly
have no reason. Required skill references, review surfaces and failure-resolution records are
checked when the admitted profile requires them. Optional fields can remain empty with an
evidenced applicability disposition. Filling every nullable column with invented data is not
completeness. Profiles and applicability are fixed before the outcome, not weakened afterward.

Each check records PASS, FAIL, UNVERIFIED or NOT_APPLICABLE with its exact definition/profile
revision, source readback or run receipt, authority and observation time. NOT_APPLICABLE needs
the profile rule and supporting evidence. Only PASS and justified NOT_APPLICABLE satisfy a
delivery. Known missing data fails; missing proof is UNVERIFIED. Both are incomplete for a
readiness claim and contribute no good unit. Unknown population/coverage prevents an
attainment claim; an empty population is unevaluated, not 100%.

Retain the first claim's result. A forward repair can make the current delivery complete but
does not erase its original incomplete-publication observation. Repeated reads, retries and
metadata-only repairs cannot manufacture new good denominator units. Preserve earlier source
revisions, completed stages and evidence. An incomplete check supplies the next bounded work
item; it does not prohibit creation, discard progress, require global rollback or establish an
independence blocker. The regression-only blocker rule still applies.

Operational completeness includes the applicable state-capacity, transaction,
integrity, isolation, model-variation and resumption requirements in the
[workload contract](authoring-workloads.md#state-capacity-and-recovery-requirements).
A discovered failure must update the maintained engineering packet, workload
catalogue, qualification cases and original delivery obligation together. A loose
repair download or passing local fixture cannot discharge that obligation. The
session-state amendment and its native failure are registered under the original
typed-loop delivery; its operational qualification remains open pending the owner
execution and resumed OV3 proof. Completed installation remains preserved.

The [catalogue omission evidence](authoring-completeness-evidence.v1.json) records the concrete
failure behind this objective: eight authoring workflow capabilities were MCP-visible with
24 missing inquiry values, inherited unrelated document inquiries and eight unset debt flags,
although their workflow/model-binding/source-hash checks passed. That is one affected package
with eight failing child artifacts, not eight accepted product changes. It is a diagnostic
baseline; a qualified 30-day claim population has not been established. The earlier installation
verification was insufficient to establish authoring completeness.

The estate owns applicability, classification, evidence and completeness decisions. Identity
supplies its model/role/binding readbacks. A generic consumer may display/export those results;
it must not acquire this policy. The SQL supplement provides the objective/profile declarations
and metadata readbacks. Registration of a profile does not prove an automatic assessor or
publication enforcement is installed. Keep that integration and actual route/execution proof
as visible work, while continuing the proven authoring paths.

| ID | Performance proposal from the product discussion | Proposed target |
| --- | --- | --- |
| AUT-COMPLETION | Admitted authoring units qualified within declared delivery budget | ≥99% |
| AUT-RECOVERY | Eligible interrupted units resumed within declared recovery deadline, preserving valid progress | ≥99.9% |
| AUT-AGENCY | Units qualified without a person supplying repair code or reconstructing execution; ordinary review/input is not manual engineering | ≥99% |
| AUT-EFFICIENCY | Units qualified within declared compute budget, counting failures and retries | ≥99% |

Activation requires a retained governing decision, effective revision, class-specific budgets
and measurement bindings. Promotion, composition and new implementation need estate-defined
profiles fixing delivery/recovery time, model/token/cost and retry budgets before execution.
Report latency, attempts, usage and failed-attempt spend even while targets remain proposed.

An authoring unit enters the population when scope/promise are admitted, not when it succeeds.
It is not a file, step, model call or retry. Classification is fixed before outcome. For timed
completion and efficiency, include every unit whose declared deadline is due in the window;
failed and overdue open units are bad outcomes. Recovery uses its own opportunity population.
Proposed operational window: rolling 30 days, separated by source, environment, profile and revision.

Only explicit, evidenced owner-dependent pauses adjust deadlines under the declared profile.
Estate/provider failures or invented blockers are not owner pauses. Cancellations remain visible
under the predeclared counting rule; difficult requests cannot silently disappear. Incomplete
coverage prevents attainment claims. Platform availability exclusions do not cancel delivery.

The estate exports canonical units, outcomes, authority and evidence. Generic reporting may
calculate ratios; consumer/host do not acquire authoring policy. The current platform tracker
does not consume these declarations. Its validation does not prove authoring measurement or
enforcement in operation is installed. Record the exact integration/verification work and continue.

## Preservation of product knowledge

Record critical authoring decisions here or in the governing companion data as part of the work;
link them from the product front page and agent instructions. Chat is not the sole record.
Append dated evidence, preserve historical receipts, and update claims with exact changed
conditions and next evidence-producing actions. Missing proof is never a loss of agency.

[build]: https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=read-flight-closure&run=c354fb8d-27f1-580f-5257-01a8061006f4
[installed]: https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=read-declared-capability-document&run=87e0047f-0a81-787d-4b57-d13e041c06a4
[admission]: https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=read-harness-authoring-state&run=4dac5584-aa25-a4c7-e309-c28fa6d72e85
[financial]: https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=generate-flight-execution-report-md&run=58bde050-cbe4-87f6-1408-396436a08cda
[checkpoint]: https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=manage-conversation&run=3bf15549-5163-8dad-b252-29e26e709b6b
[system-one]: https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=ask-system-one&run=6faaecb8-4ffe-5a15-52ed-86fcbb175ddf
[altitudes]: https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=read-step-lineage&run=20f4070f-4f5d-a878-80bd-e500277c10b8
[design]: https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=generate-flight-execution-report-md&run=164812a1-1a60-29ca-cb0b-351125a155a2
[resumption]: https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=generate-flight-execution-report-md&run=10533224-7f65-1f71-c063-c75446573dcf
[feature]: https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=read-capability-feature-context&run=98a6543c-b5d1-f6f9-9072-87763ea20f11
