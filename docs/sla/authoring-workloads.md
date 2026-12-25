# Deterministic authoring workload contracts

**Status:** governing preservation, ownership and completeness rules; numerical
performance budgets below are proposals, not measured or active guarantees.
Effective 2026-11-08. Parent: [authoring SLA](authoring-sla.md).
Machine-readable contract: [workload catalogue](authoring-workloads.v1.json).

The maintained [estate-engineering packet](../../tools/estate-engineering/README.md)
is an owner-executed estate change artifact. Its stages are bounded workloads
inside the estate database. They do not introduce architecture components.
The consumer does not connect to a database, execute these scripts at runtime,
own authoring meaning, or acquire a new data dependency.
Identity, runs and evidence remain owned by the identity database.

## Contracts for every workload

The [objective/route taxonomy](objective-routing-taxonomy.md) is the foundation of
these contracts. Every unit identifies the invariant it enforces, its permitted
variation, boundary and evidence. Deterministic construction consumes explicit
variation as data; an invariant is not a reason to ask inference for permission
to execute a required structural step. This applies to features and UX contracts
as well as capabilities, stored procedures and workflow compositions.

The maintained [entry/recovery amendment](../../tools/estate-engineering/entry-recovery/README.md)
maps six units, source-provenance and deterministic-transition requirements to
this foundation. Native failures and original requests remain in the measurement
history; local qualification cannot close them or create a new good denominator.

Every unit identifies its request, candidate, revision, input content digests,
dependencies and exact output. Its successful readback establishes only that
unit's contribution. A compiled document, selected declaration or successful model
turn does not prove operational acceptance or the user's fulfilled intent.

Each write unit commits independently. Its incomplete transaction may be discarded;
previously completed units and their compute must remain recoverable. No transaction
wraps the packet. A retry verifies matching committed work before repeating an
effect. A different revision requires a forward amendment with explicit lineage and
affected requalification, never deletion of prior work or an invented success.

The deterministic stages below make **zero inference calls**. Variable feature
design and bounded model reasoning occur in separately identified workloads;
their models, roles, context limits and token budgets must be bound before execution.
Do not hide inference inside a compile, install, replay or readback budget.

| Unit | Input and prerequisite | Durable output / permitted effect | Replay and next responsibility |
| --- | --- | --- | --- |
| 00 Inspect progress | Candidate identity and selected/retained reads | Read-only status, coverage and first unfinished unit | Fresh reads; never launch work or claim acceptance |
| 01 Retain feature | Exact feature bytes and candidate revision | Content-addressed feature contribution and checkpoint | Verify matching bytes; conflicting revision stays retained |
| 02 Retain source | Feature checkpoint, exact DSL and preservation set | Source contribution, feature link and dependency digests | Verify matching checkpoint; no compile or install |
| 03 Compile | Exact retained source and compiler contract | Native compiler result and document digest | Reuse matching result; dependency/compiler changes require requalification |
| 04a JSON identity | Compiled contribution and reviewed function source | Canonical JSON function, source/definition hashes and change receipt | Verify existing definition; never confuse UTF-8 source with UTF-16 metadata |
| 04b Controller | Compiled contribution and 04a | Typed controller and inherited explicit permissions | Install only the reviewed revision; does not select the workflow |
| 04c Indicators | Compiled contribution and reviewed procedure source | Diagnostic reader and exact installation evidence | No invented measurement coverage or SLO attainment |
| 05 Base profile | Compiled contribution and installed modules | Inference selections and control profile for the contribution | Verify role identity, model and revision; no activation |
| 06a Reconcile | Compiled contribution and exact selected members/dependencies | Complete native authority document, complete feature, preservation set and source lineage | Reuse retained composition; new dependencies require a new amendment |
| 06b Bind activation | Retained composition and matching base bindings | Forward role bindings and a distinct activation profile | Admit only the reviewed base-to-composition transition; preserve earlier definitions |
| 06 Activate | Exact complete document, feature, modules, bindings and preservation checks | Atomic native declaration/topology/feature selection, with installed conformance | Verify matching selection; never remove omitted members to silence drift |
| 07 Read back | Exact retained activation revision | Independent declaration, port, binding, feature and diagnostic reads | Read-only; failures create a repair obligation and cannot undo installation |

Unit 06 is subdivided because reconciliation and binding are useful completed
work even if activation fails. Lexical filename order is not execution order:
**05 → 06a → 06b → 06 → 07**. Unit 00 reports that order.

## Repair is part of the original workload

Start every repair from [canonical Gherkin in Project code](product-contract.md#canonical-gherkin-starts-every-repair).
Retain the scenario and its failing input with the original workload. For Transform,
keep [resumable checkpoints](product-contract.md#deterministic-transform-checkpoints)
and prove [independent continuation](authoring-sla.md#repair-and-resumption-evidence).
Historical packets below describe earlier work and grant no exception to these rules.

The [single-selection amendment](../../tools/estate-engineering/single-selection/README.md)
retains sources, activates the coupled controller/workflow change, then reads it
back. It preserves earlier completed installation and request evidence. Its source
and graph checks occur during authoring; it introduces no runtime checks. The
existing native compiler qualifies the four-scenario DSL contribution, while the
complete document preserves the two existing summary scenarios. Online latency
qualification follows owner installation and remains part of the original repair.

A workload that fails required operational qualification remains incomplete for
operational readiness even when its construction and installation succeeded.
Preserve those successful contributions. Record the failure and a forward repair
under the original delivery, with the affected workloads, exact revisions,
requirement/SLO identities, prior run and executable continuation. A repair packet
is an independently deliverable contribution, not a new fulfilled request or a new
good SLO denominator unit. Downloading a patch does not complete its maintenance.

The catalogue's `deliveryChains` entry includes the original packet and its forward
amendments. A source rebuild or new maintenance session must follow that declared
chain and reuse completed units; the historical base packet alone cannot be
represented as the currently maintained complete delivery.

The catalogue registers both the original packet and the session-state amendment:

| Repair workload | Required contribution |
| --- | --- |
| AUT-WORK-STATE-00 | Inspect repair progress without admitting work |
| AUT-WORK-STATE-01 | Retain repair sources, prior source and original/resume identity |
| AUT-WORK-STATE-02 | Create/read back the private transactional reference schema |
| AUT-WORK-STATE-02a | Install/read back the exact content-backed reader |
| AUT-WORK-STATE-02b | Install/read back the exact transactional writer |
| AUT-WORK-STATE-02c | Historical validator installation; the owner-directed removal below supersedes invoking it on each phase |
| AUT-WORK-STATE-03 | Advance controller storage and matching profile while preserving workflow and model authority |
| AUT-WORK-STATE-04 | Independently read back installation and retain the unfinished OV3 verification |

These inherit the governing preservation, replay, boundary and completeness
requirements. Their per-attempt time budgets are explicitly proposed in the
catalogue, as for the original units. Neither local test duration nor a single
native attempt establishes a workload-performance baseline or rolling attainment.

**Owner correction, 2026-11-09:** the added controller-wide state revalidation is
not required authoring work. Remove its two calls and key-list construction using
the [maintained removal](../../tools/estate-engineering/remove-state-revalidation/README.md).
Do not optimize the scan or replace it with another defensive runtime policy.
Preserve the established storage and outcome contracts and all completed work.

The original verification run `955d4235-38b1-74b7-f1d7-70dc21c76024`, event 186,
establishes the concrete failure: `prepare-variation` exceeded SQL's session-context
capacity. It is a recorded workload failure requiring repair, not proof that
capability creation is unavailable. The catalogue's `repairs` entry retains the
original conversation, local qualification, affected units and closure evidence.
Operational completeness remains **OPEN**. Do not invent a first-claim SLO rate
without the estate's claim inventory, revisions and assessment.

## State capacity and recovery requirements

The [completeness profile](authoring-completeness-profile.v1.json) now explicitly
includes these conditions for stateful workflows claiming operational readiness.
They apply prospectively to qualification; they do not rewrite prior receipts.

| Requirement | Required behavior and indicators | Governing objectives |
| --- | --- | --- |
| AUT-STATE-CAPACITY | Exact payload roundtrip at declared workload volumes; bounded session memory independent of payload growth. Record payload bytes, session bytes and capacity failures. The repaired profile's session identity is 16 bytes. | Completeness, durability |
| AUT-STATE-TRANSACTION | Reference and payload commit together; failed replacement/clear preserves prior committed state; caller transaction ownership is preserved. | Progress preservation, durability |
| AUT-STATE-INTEGRITY | Existing references resolve through the established storage contract. Do not invent fresh state or add per-phase revalidation, controller-wide scans or another runtime policy. | Completeness, loop control integrity |
| AUT-STATE-ISOLATION | Child cleanup preserves parent state; separate SQL sessions do not expose each other's frames. | Boundary integrity, progress preservation |
| AUT-STATE-VARIATION | Storage changes do not expand DeepSeek's context or authority. Retain role revisions, bounded model input, typed selection, deterministic validation and dispatch evidence. | Loop control integrity, completeness |
| AUT-STATE-RESUMPTION | Retain original request/conversation/run and completed effects; resume the same unfinished obligation through OV3 with native evidence. | Progress preservation, retry integrity, loop progress integrity, completeness |

Measure these under the existing objective units and revision/environment groups,
with failures and unknown coverage visible. They are workload requirements under
the existing SLOs, not six newly invented acceptance populations. Exact installation
readback, a large-payload fixture pass and actual model execution are distinct proof
scopes. All applicable scopes are required before claiming operational completion.

Every delivered SQL unit must be registered with its input/output contract,
execution position, preservation rule, inference accounting and measurement status.
The offline `tools/estate-engineering/check-maintenance.mjs` checks this linkage,
delivered-byte integrity, repair lineage and required evidence references. It
neither grants authority nor makes estate acceptance decisions. SQL already
delivered for execution stays byte-identical; repairs advance through linked
revisions rather than mutating the historical packet in place.

## Completeness and source composition

The intended document and the writer's resulting selected scenario set must agree.
An additive writer can retain members omitted by a compiled contribution. Therefore
document-only conformance is necessary but insufficient for activation. Check the
selected membership and installed feature pins as well.

For the current repair, the compiled DSL contributes four scenarios while the
selected capability also contains two summary scenarios. Reconciliation preserves
both scenarios, their operations, port bindings and bound contract schemas in a
six-scenario native authority document. Its canonical feature covers all six.
The original feature, DSL and compile receipt remain unchanged.

This is explicitly **native document composition**. It is not reported as a
six-scenario DSL compilation. The retained composition identifies the four-scenario
DSL contribution and the preserved declarations by digest. The current DSL compiler
requires invoke-scenario targets inside its document, while these existing summary
scenarios invoke external scenarios. Expanding or changing that compiler is a
separate improvement, not grounds to discard proven native document authoring.
The selected native document is the complete activation authority; this repair
does not overwrite the existing DSL-source ledger with a false full-source claim.
Consumers inspecting lineage must follow the composition checkpoint as well.

## Workload objectives and indicators

All units inherit AUT-DURABILITY, AUT-BOUNDARY-INTEGRITY,
AUT-PROGRESS-PRESERVATION and AUT-AUTHORING-COMPLETENESS from the
[objective declarations](authoring-objectives.v1.json). Their error budget is zero:
acknowledged work must remain recoverable, repeated identical attempts must not
duplicate completed effects, and an incomplete contribution cannot be accepted as
the full capability. These are governing requirements; universal attainment is
not established by this packet.

The following are **initial tuning proposals**, chosen to make performance
investigation concrete. They are not derived from the earlier successful fixture
tests or from a fabricated estate baseline.

| Unit | Proposed deadline per admitted attempt | Inference calls |
| --- | ---: | ---: |
| 00 | 5 s | 0 |
| 01 | 20 s | 0 |
| 02 | 20 s | 0 |
| 03 | 30 s | 0 |
| 04a | 20 s | 0 |
| 04b | 30 s | 0 |
| 04c | 20 s | 0 |
| 05 | 20 s | 0 |
| 06a | 30 s | 0 |
| 06b | 20 s | 0 |
| 06 | 45 s | 0 |
| 07 | 10 s | 0 |

Proposed target: at least 99% of eligible attempts complete their exact contribution
within the unit deadline, per unit/revision/environment over 30 days. Lock waiting
is included; report it separately as a diagnostic. The packet currently allows
15 seconds to acquire its writer lock. A retry is a new attempt, not a reset of
the original request's elapsed time or cumulative compute.

Retain request and attempt identity, candidate/revision, workload contract revision,
environment, input/dependency digests, admission/start/end/commit/readback times,
lock wait, status and reason, output digest, reused checkpoint, effect count,
inference calls/tokens, and native run/flight references. The workload contract
defines these observations; this packet does not install an identity telemetry
writer, scheduler or automated SLO publisher.

Measure deadline attainment with all eligible attempts whose deadline has elapsed,
including failures and unresolved overdue attempts. Report pending not-yet-due
attempts separately. Unknown terminal evidence is uncovered, not a success.
Publish timing distributions with success/failure coverage and censored counts;
never use success-only p95 as the delivery SLI. Zero observations means
**UNEVALUATED**. Report exact revision/environment cohorts, not mixed averages.

Also report replay reuse, duplicate effects, lost completed outputs, native
conformance failures, dependency drift, compile calls, attempts per completed unit,
and request-to-fulfilled latency. Do not infer full lifecycle latency from a
compile duration. Activate numerical objectives only after a qualified baseline,
complete measurement binding and retained governing decision.

## Structured-objective workload amendment

The [structured-objective packet](../../tools/estate-engineering/structured-objective/README.md)
adds nine independently executable units, `AUT-WORK-OBJECTIVE-00` through `08`.
It follows the completed storage repair in the maintained delivery chain. Candidate
and source retention, validator, handoff guard, entry procedure, indicator reader,
activation and readback remain separate contributions. Each SQL unit uses zero
inference; operational entry and turn inference are separately measured.

The catalogue binds semantic entry, narrowing and resumption to the existing loop
control/progress, completeness and preservation SLOs. Scope reduction must preserve
invariants and resolve removed decisions. Structural checks do not establish
semantic correctness or productive progress. Interpretation candidates and prior
accepted work survive failed review. Missing native proof remains actionable work;
the partial observation is not relabelled a terminal failure or regression blocker.
No new repair denominator or numerical attainment is invented.

## Evidence and maintenance obligations

The packet's [evidence index](../../tools/estate-engineering/modular/inputs/evidence/README.md)
distinguishes native observations, retained source readbacks, the owner's failed
activation and prior local fixture tests. In particular:

- Native compile run 626dff75-3384-402b-d8a2-5c0a8cd31764 returned COMPILED;
  document conformance run 2ab3fffd-6bcb-58c1-bfac-ebdb49d6f3b9 returned CONFORMANT.
  Neither proves installed membership conformance.
- Native selected-feature comparison b576b7c8-4fba-be38-40f2-cc548dfcf9f0
  found two selected scenarios outside the feature. The owner reported stage 06
  failing with two untagged feature pins and two scenarios absent from the feature.
- Writer source readback 5adcd7bb-20fe-0e30-f90c-5e3115f7250a establishes
  additive scenario declaration. Earlier fixture writer doubles did not model it.
  Their sixteen passing checks are historical fixture evidence only.

The aggregate-null warnings are distinct from the feature-drift exception.
Do not suppress ANSI warnings or weaken the native checker to make activation pass.

Maintain templates, inputs, generated SQL, manifest, workload contracts and regression
checks together. Generation is offline and deterministic; no personal temporary
path is a build dependency. A packet repair must preserve already-delivered
candidate identities and retained hashes unless it explicitly introduces a new
revision with lineage. Report native execution and operational qualification
separately from local static checks.

The [session-state repair packet](../../tools/estate-engineering/session-state-repair/README.md)
applies the same independent-unit rules to retention, reference-store creation,
reader/writer/validator installation, controller/profile advancement and readback.
It preserves the completed authoring/activation packet. All its delivery units use
zero inference calls. Its qualification record measures only isolated SQL behavior;
no numerical deadline or estate SLO attainment is inferred from those tests.

The current stage 03 cache is source-addressed. Automatic compiler/dependency
revision invalidation is not installed by this packet. If those dependencies
change, retain a forward candidate revision and requalify its affected compile and
activation contributions; do not reinterpret an old compile receipt as new evidence.

Promotion into OV3 means registering the same workload contracts and deterministic
capabilities, composing their resumable handoffs, binding inference only to variable
work, and retaining exact-revision observations under the existing authoring SLA.
Repository documents and SQL artifacts alone do not establish that registration,
runtime enforcement, measured performance or closure of controller debt.
