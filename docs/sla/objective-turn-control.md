# Typed objective-turn control

**Status:** governing owner requirement, 2026-11-08, under the
[authoring SLA](authoring-sla.md). This requirement is not a claim that the repaired
controller is installed. The estate owns its implementation; identity owns the
model/role bindings and retained run evidence. No consumer, API host or runtime
kernel implementation change is authorized by this contract.

The [objective and route taxonomy](objective-routing-taxonomy.md) governs which
invariants every request inherits and which variability each route admits. This
controller contract implements that foundation; it must not replace deterministic
workflow obligations with inference votes. Fixed steps require zero control-model
calls; genuine route choices remain typed, state-bound inference. Consuming a
declared capability outcome is a fixed step, not a new model decision.

The owner's first regression priority is the [proven two-turn EV2 lookup](agent-loop-verifications/2026-11-08-msft-ev2-regression.md):
38 retained successful MSFT lookups execute the existing capability in turn 1 and
answer in turn 2. For the same unambiguous existing-route class, entry normalization
and deterministic validation must fit that bounded flow; they must not introduce
CONTROL-only objective iterations or restart discovery after route resolution.
The repair is accepted through ordinary OV3 entry, with actual turn/model-call
counts and result evidence, not by directly invoking EV2 or hiding extra iterations.
Real ambiguity and failed attempts retain explicit dispositions and remain counted.
This is a scoped regression acceptance criterion, not a two-turn limit for every
engineering objective or a claim that the repair is already installed.

## Outcome contracts determine success

**Owner decision, 2026-11-09.** Outcome contracts determine success. System One
selects the capability, DeepSeek supplies bounded arguments, and the capability is
invoked. The invoked capability's declared outcome decides whether it succeeded. A
confidence score does not. The owner never authorized a confidence gate as an extra
step in the flow.

The invoked capability establishes a downstream capability boundary within the
existing architecture. It can be a simple capability, a
workflow or composition of capabilities, or an orchestration that needs its own
inference and model reasoning. The caller treats them all the same way: each declares
an expected outcome of success. Inference inside a capability is that capability's own
variability and stays behind its outcome contract.

- When the capability selected to fulfill the request returns its declared success
  outcome, the request has succeeded. Retain and deliver that outcome. No model is
  asked to accept it, and no further inference is required to establish success or
  return the structured result.
- The same rule applies recursively to composed workflows and model orchestrations.
  The caller consumes the child's declared outcome without reopening its internal
  reasoning. An intermediate child's success advances its delegated contribution;
  the enclosing workflow owns its remaining work and its own outcome contract.
- A declared failure outcome or a failed execution is retained as an observation for
  the next turn.
- No confidence threshold is a success criterion or a stop condition.
- A return that does not name its declared outcome contract cannot be judged. Close
  that contract gap in the capability; do not add a model review.

[Evidence](agent-loop-verifications/2026-11-09-outcome-contract-success/README.md):
all 453 capability documents declare an outcome contract and an expected outcome. 450
of them make success decidable; 3 do not. In the working network the declaration alone
judged 509 of 594 admitted calls successful. In the MSFT resumption the price capability
returned its declared success outcome, and a later confidence gate (0.18 < 0.8) stopped
delivery. This decision supersedes the post-execution review step and the `.80` gates
that other passages of these documents describe.

## Tool selection is a foundational invariant

**Owner correction, 2026-11-09:** do not add defensive programming, repeated state
validation or another runtime governance policy around the contracted capability
flow. The per-phase `objective_loop_state_assert_v1` calls introduced by the
session-state repair are to be removed, without replacement. Existing contracts,
state storage, completed effects and outcome ownership remain in force. This
supersedes any earlier passage interpreted as requiring those extra checks.
The [native latency evidence](agent-loop-verifications/2026-11-09-msft-latency/README.md)
identifies their cost and the [maintained amendment](../../tools/estate-engineering/remove-state-revalidation/README.md)
removes only that added work. This requirement does not claim the amendment is live.

Every route inherits the same selection boundary: original request and catalogue
evidence → typed System One judgment → deterministic admission → execution →
the invoked capability's declared outcome, which determines success. Domain names,
symbols and route-specific argument mappings cannot be embedded in this controller. EV2 is a regression
witness; it is not the scope of the repair. The admitted execution boundary is
part of delivery, not a later selection-only experiment.

The request and catalogue revision identify the selection context. System One may
choose only a supplied tool/revision or a declared continuation. Probabilities and
confidence are evidence, not authority. Caller scope, contracts, bindings and
effects remain deterministically enforced. Bounded argument inference receives
the selected tool and schema and cannot change either. This separation agrees
with TypeSafe's [judgment/decision distinction](https://typesafe.ai/blog/dont-call-it-a-decision-model)
and [typed Choice contract](https://docs.typesafe.ai/primitives/choice).

An entire atomic request can be retained verbatim as one typed obligation when
System One accepts whole-request coverage by one admitted tool. All original
conditions remain inside that obligation; none may be omitted to obtain a fast
route. Otherwise preserve or establish the existing structured multi-obligation
contract. Fixed binding and validation must not consume extra objective turns.
Downstream handoffs preserve meaning and narrow unresolved decisions from
obligation/action/arguments to arguments to none. Review may add evidence; it
cannot rewrite the promise to fit the result.

Catalogue pages/projections bound payload cost, not tool availability. Preserve
canonical references, ranking order, coverage and the route to omitted entries.
An empty or truncated projection cannot establish `NO_MATCH`. Retain a provider
budget rejection as its primary failure and use declared recovery/continuation;
never overwrite it with an unrelated missing-obligation diagnosis and repeat the
same payload. Character limits are not measured provider token limits.

The [outcome-contract amendment](../../tools/estate-engineering/outcome-contract/README.md)
supersedes the parent result-review step of the earlier tool-selection packet.
It consumes declared outcomes directly, preserves retained results and removes the
additional completion-model call. Its lineage is registered under
`AUT-TOOL-SELECTION` and `AUT-OUTCOME-CONTRACT`; installation, native execution
evidence and original delivery remain to be established. For eligible
single-tool requests, measure actual objective turns, selector/model calls,
selection validity, catalogue coverage, argument-role confinement, source/revision
preservation, duplicate effects, primary failure fidelity and faithful outcome
delivery. Count failed attempts and prior turns; local fixture results do not
establish window attainment or live semantic accuracy.

## Current state is technical debt

**`AUT-DEBT-OBJECTIVE-CONTROL-001` — OPEN.** The original observed controller
assigned next-action choice and a completion hint to a general generative model,
with System One used at entry. That implementation contradicted the required
control separation. The historical evidence below establishes that classification;
it does not establish a universal lack of capability in either model.

The [2026-11-08 verification](agent-loop-verifications/2026-11-08-control-verification.json)
records progress after the owner installed the modular repair: native run
955d4235-38b1-74b7-f1d7-70dc21c76024 invoked System One from the turn's select
operation, beyond entry routing. The returned model was jev-1.14.0. Independent
selected-role reads bound DeepSeek to argument/reply variability with
controlAuthority=false at workflow revision
sha256:b8f3b868067f9e83bee6cdf7642601c0abe30dbf1de85021da681cbe0744f8a9.
The run then failed at prepare-variation because SQL session context exceeded its
1 MB limit. DeepSeek variability execution and end-to-end admission/dispatch remain
unverified. This failed verification does not undo the completed installation or
close the debt.

The separately maintained [session-state repair](../../tools/estate-engineering/session-state-repair/README.md)
addresses that observed storage regression without rebuilding the selected workflow.
Its isolated [qualification record](../../tools/estate-engineering/session-state-repair/qualification.json)
is local SQL evidence. The owner subsequently reported installation/readback complete;
the [resumed observations](agent-loop-verifications/2026-11-08-resumed-control-observations.json)
show the formerly failing phase completing. At that snapshot, DeepSeek execution
and full operational qualification remained unproved. Preserve the original failure.

The subsequent [structured-objective native verification](agent-loop-verifications/2026-11-08-structured-objective-native-verification.md)
matches the delivered controller revision and preserves the original objective and
32 prior turns. System One selected entry transitions in turns 33–35; DeepSeek
actually executed bounded entry interpretation. Its candidate mistakenly attributed
a workflow attachment policy to the user's source, which the provenance validator
rejected. System One then selected retry at confidence 0.74, below the controller's
0.8 gate. A resumed attempt retained the same candidate and repeated that rejection.
No accepted semantic contract or downstream narrowing chain was reached. The exact
unfinished estate contribution is source-provenance separation and deterministic
recovery for a known validation defect; it is not missing owner authority or tooling.
The complete original verification and downstream operational proof remain open.

After the owner installed the entry-recovery amendment, the
[resumed native verification](agent-loop-verifications/2026-11-08-entry-recovery-verification.md)
proved correction at turn 36 and System One semantic admission at turn 37, with
the exact source and accepted meaning retained. Turn 38's business selector returned
`CONTEXT_EXCEEDED` / `max_tokens_exceeded`; the controller incorrectly masked that
primary reason as `OBJECTIVE_OBLIGATION_NOT_ADMITTED`. Two MSFT resumptions failed
at compose with SQL lock timeouts before reaching the price capability. Entry repair
is now observed; business routing, downstream narrowing and original fulfillment
remain unproved. Required estate work is inference-budget conformance, accurate
failure/recovery routing and evidenced lock/isolation diagnosis, preserving accepted
meaning. Do not reopen the successfully completed interpretation.

The subsequent [MSFT readback](agent-loop-verifications/2026-11-08-entry-recovery-native/msft-retained-read.json)
shows the same defect before any interpretation: the existing price capability was
ranked, but an `INTERPRET_OBJECTIVE` selection at .70 was rejected by the .80 entry
gate. No quote capability was invoked. The maintained
[entry-recovery amendment](../../tools/estate-engineering/entry-recovery/README.md)
therefore covers deterministic initial interpretation as well as proven validation
retry and source-provenance separation. It was subsequently installed and resumed
as recorded above; the MSFT request is still not fulfilled.

The estate database owns the controller, composition and recovery repair. Identity
owns any required model/role binding changes and retained evidence. Use existing
published contracts and forward-only handoffs; one implementation boundary is active
per canonical change. OV3 owns construction, qualification and resumption of the
original request. A frontier assistant repeatedly selecting tools, supplying integration
code or coordinating manual recovery is intervention to measure, not proof of OV3 agency.

Debt is retired only after the exact repaired revisions and model/role bindings are
read back, the qualification cases below pass, and the retained operational request
is fulfilled with audience delivery evidence. Keep the original failed observations
and link the repair; documentation, a model swap or successful compilation cannot close
the debt. The debt itself does not block unrelated proven work or roll back completed work.

## Evidence behind the correction

Run `6f891600-ebec-8848-b8b9-22a780323cce` ended `NO_PROGRESS` after 16 turns
without constructing the requested provider-binding repair. System One
`jev-1.14.0` selected `agent-loop`; its ranked capabilities included
`construct-port-provider-binding`. The recorded first `objective-agent-turn`
model receipt identifies `deepseek/deepseek-flash`. The turn history shows
capability names used as procedure names and repeated discovery after truncated
results. This is an observed failed request, not a universal model-quality finding.

Source read `82355b78-8644-55b0-5841-6111a1811481` independently returned
`analysis.objective_agent_step`, revision digest
`sha256:b790feac9949d5ed0309a70e1588622e5e3b514417b8dd9196de3f923c1bdc3f`.
Its model response schema constrains `decision` to `CALL` or `ANSWER`, but
`capability` and `inputJson` are strings and `final` is a model-supplied boolean.
Dispatch has availability, authority, JSON and repeated-call checks. A second
repeated-call rejection sets `NO_PROGRESS`. Those guards prevent some bad calls;
they do not implement state-bound progress and recovery.

## Natural-language entry and progressive constraint

**Governing owner direction:** natural language is the first point of variability.
Interpret it at the estate entry, retain a validated structured objective contract,
and drive all downstream inference through structured, revision-bound inputs and
outputs. As work moves downstream, permitted semantic freedom must narrow and
established invariants must accumulate. This is an implementation obligation;
the existing typed-choice interface alone does not establish that it is delivered.

```text
Natural-language objective                         greatest interpretation freedom
          |
          v
Estate entry inference (declared model/role)
          |
          v
Validate + retain structured objective contract
  request identity, intended outcome, constraints,
  source references, acceptance criteria, explicit unknowns
          |
          v
Typed obligations + current evidence               objective meaning is retained
          |
          v
System One: choose an eligible workflow/action     only declared choices remain
          |
          v
Deterministic resolution + admission               capability/revision/authority fixed
          |
          v
Bounded variation, only where required             only unresolved permitted values
  DeepSeek: schema-bound argument/content/reply candidate
          |
          v
Deterministic validation + admitted execution      no inferred dispatch authority
          |
          v
Retained evidence + criterion evaluation           fulfilled or typed remaining work
          |
          +----> resume the first unfinished obligation
```

The structured objective is a retained semantic contract, not merely JSON wrapping
the original text. Its eventual schema identity must resolve through the canonical
estate declarations; this diagram does not invent or claim an installed contract.
The original text and attachments stay available as source evidence. They do not
become an instruction to reinterpret the whole objective on every downstream turn.

Each handoff names the exact upstream contract/revision, established facts and
constraints, remaining decision or fields, allowed output schema and validation
obligations. A later model may resolve only that remaining variation. It may not
silently replace the accepted objective, reopen settled decisions, broaden authority,
choose an undeclared capability, or change acceptance criteria. Model-generated
document/code content can remain variable text inside a typed task and result;
its semantics still require the applicable qualification, beyond JSON validity.

Within an unchanged contract revision, later stages preserve all established
invariants and narrow the permitted decision scope. New evidence, a changed user
request or an invalidated assumption may require an explicit, evidenced forward
revision. Retain prior outputs, identify affected obligations, and requalify only
the affected contribution. Do not reset the entire request or conceal a scope
expansion in a model prompt. Confidence need not increase monotonically; increasing
invariant stability is evidenced by preserved contracts and resolved obligations.

This ownership remains in the estate. Identity binds model/role identity and retains
run evidence. Consumer and API carry the request and published results; the kernel
executes the admitted estate composition. None acquires objective interpretation.

The observed front-door route model is System One, `jev-1.14.0`, through
`ask-system-one`. It receives natural language with estate-built typed questions.
The installed structured-objective revision adds a separate DeepSeek entry proposal
and System One semantic review, but native verification has not yet accepted a
candidate or reached business selection. Bounded entry variation is observed;
downstream argument/reply execution remains unproved in this verification. The
entry-recovery amendment preserves that division and removes inference gates on
required initial interpretation and deterministic correction.

## Maintained structured-objective amendment

The [modular SQL amendment](../../tools/estate-engineering/structured-objective/README.md)
implements progressive constraint as a forward contribution to the existing
delivery. Its source, manifest, qualification and nine workload units are maintained
in engineering tools. `AUT-OBJECTIVE-ENTRY`, `AUT-OBJECTIVE-NARROWING` and
`AUT-OBJECTIVE-RESUME` are runtime completeness requirements. Completed work and
original observations remain retained.

Unit 01 declares schema `structured-objective.v1` under
`OBJECTIVE_CONTRACT_SCHEMA / sidefx:objective-control`. The existing graph and
artifact-retention path are reused. System One remains entry router and typed
reviewer/selector. Its declared interface does not generate text: estate role
`objective-entry-variation` uses the existing DeepSeek provider to propose meaning,
with no control authority. Deterministic schema/provenance checks and state-bound
System One review precede business selection. Failed review preserves the candidate
and correction obligation.

An accepted revision fixes meaning, owner and original request identity. Selection
fixes the obligation and exact action; variation resolves remaining arguments/reply.
Every handoff must preserve prior fixed values, resolve removed decision fields and
introduce no undeclared scope. Semantic faithfulness and useful progress remain
separate obligations: smaller JSON and higher confidence do not prove them. Changed
requirements require explicit forward amendment with prior work preserved.

The isolated SQL qualification exercises these guards and the actual three-turn
path through retention/dispatch, including fresh invocation recovery. Native model
receipts, population coverage, semantic assessment and fulfillment are still
required. This record does not claim installation or SLO attainment.

## Invariant division of responsibility

### Historical entry and turn flow before the structured-objective amendment

The first inference model in the observed OV3 route is System One (`jev-1.14.0`),
invoked through `ask-system-one`. The consumer/API transport does not translate the
objective into estate meaning. The kernel executes the estate-declared composition.
Estate SQL preserves the natural-language objective and prepares typed questions,
catalogue choices and context. No DeepSeek translation precedes this entry inference.

```text
Natural-language objective
  -> consumer -> declared API -> kernel executes estate composition
  -> estate SQL prepares intent questions, tool/memory candidates
  -> System One: entry route, tool ranking, memory selection
       |-- admitted flight route -> existing flight workflow
       `-- objective-agent-turn loop:
             estate SQL: objective + retained evidence + revision-bound actions
               -> System One: choose action reference and evidence reference
               -> deterministic checks: state/turn, response, confidence, membership
                    |-- rejected -> retained recovery/continuation -> next turn
                    `-- admitted -> DeepSeek: bounded arguments or reply only
                                      -> deterministic validation and authority
                                      -> admitted capability/evidence/next turn
```

In that earlier revision the natural-language objective remained natural language. The finite choice schema,
action identities, context binding and deterministic checks constrain the interface;
they do not prove the semantic choice is correct. Generative variation cannot select
the next capability, grant authority or independently declare fulfillment.

The delivered controller separately hard-codes a selection-confidence minimum of
0.8. In resumed run `7a864326-e5a4-ba35-896a-a8f98c777f8d`, System One's first two
turn selections returned 0.14 and 0.19 (events 177 and 393). The controller therefore
prepared deterministic transitions (events 186 and 402) instead of variability calls.
This is confidence rejection, not evidence that the selected references were ill-typed.
Calibration of 0.8 for this many-candidate action-selection task has not been
established. Type conformance, semantic usefulness, confidence policy and actual
progress require separate evidence; neither a threshold nor a model name proves them.

The [observed storage-phase recovery](agent-loop-verifications/2026-11-08-resumed-control-observations.json)
does not establish end-to-end verification.
The separately scoped probe `81266d0c-2824-77a4-7e66-e286b8332e37` failed at compose
with a lock timeout (event 120), before its turn-selection/variation path. It supplies
no proof of DeepSeek variability execution. Retain both observations without closing
the original verification or erasing the completed installation.

| Responsibility | Required owner and behavior |
| --- | --- |
| State and admissibility | Deterministic estate capabilities recover the original request, exact workflow revision, completed obligations, retained results and unresolved work; derive legal next actions. |
| Next-action inference | System One selects among typed action references supplied for that state. Selection carries its model/role binding, state revision and evidence references. It does not generate arbitrary executable tool names or serialized argument strings. |
| Missing variation | DeepSeek or another declared generative model receives one bounded authoring/interpretation task. Its retained output is an untrusted candidate under that task's output contract. It cannot choose lifecycle transitions, expand authority or declare fulfillment. |
| Admission and execution | Deterministic estate capabilities resolve the selected reference to exact capability/contracts and bound arguments, validate preconditions and authority, reconcile uncertain effects, and execute through the existing admitted route. |
| Observation and continuation | Retain the actual result and effect receipt before advancing. Update the obligation and evidence state; resume the first unfinished contribution. |
| Fulfillment | The invoked capability's declared outcome contract determines success. A model's `ANSWER`, `final` or confidence does not. Where delivery is part of the request, the delivering capability's outcome contract carries the delivery evidence. |

This applies to every objective turn, not only initial intent routing. A model-name
swap that preserves free-form tool control does not satisfy the contract.
A fixed deterministic transition does not need inference. When a choice requires
inference, System One receives a bounded, typed state and admissible action set.
Its output is still validated; the model's name or confidence does not confer type
correctness, authority or semantic truth.

The invariants are identity kinds, state/transition rules, ownership, authority,
retention, progress predicates and evidence-based closure. The variants are the
request's domain, data volume, eligible capability revisions, action candidates,
bounded authoring task and selected model binding. The estate declares that
variability through the invariant contracts. Provider names are replaceable data;
generative reasoning must not acquire control authority when a provider changes.

## Types, progress and recovery

Controller payload size must not consume SQL session context proportionally. Keep
large state in estate storage, with bounded session identity and explicit integrity
checks. A storage repair must preserve the original request, committed outputs,
selected workflow and model authority. Transactional references must not outlive
rolled-back payload writes. Ephemeral session-cache availability cannot substitute
for retained request, turn and effect evidence when resuming another execution.
Preserve the existing bounded variation inputs; moving storage does not authorize
sending the full cache or catalogue to a generative model.

- Action references are revision-bound members of the current admissible set.
  Capability, procedure, artifact, flight and authoring-unit identities have
  distinct kinds and resolvers. A capability name is not a procedure reference.
- Arguments come from validated request/state bindings or a separately validated
  variation result. JSON syntax alone does not establish semantic type correctness.
- Each action declares the obligation or unresolved fact it advances and the
  result/evidence predicate that demonstrates that advancement. Discovery is
  permitted when it resolves a named unknown; it is not itself fulfillment.
- Truncated evidence produces a typed continuation, projection or bounded
  System One reduction. It does not invite the same unchanged broad read.
- Repeating a completed action with unchanged input and relevant revisions is
  inadmissible. A transient retry requires a declared retry condition and effect
  reconciliation. Completed work and historical receipts remain retained.
- Invalid selection or no progress follows a declared
  recovery transition with a retained reason and next obligation. Exhausting an
  attempt budget preserves the open request and its continuation; it does not
  manufacture fulfillment or silently abandon the request.
- Missing routes become owned authoring obligations using the existing construction
  machinery. An actual missing owner decision or authority may require an explicit
  waiting disposition. Unverified work alone is not a blocker.

The existing durability, retry-integrity, fulfillment-integrity and authoring
completeness objectives apply, together with `AUT-LOOP-CONTROL-INTEGRITY` and
`AUT-LOOP-PROGRESS-INTEGRITY`. The [agent-loop SLI definitions](agent-loop-slis.md)
separate these correctness commitments from fulfillment, latency and compute
performance. No universal inference-correctness or unmeasured latency claim is made.

## Required qualification

Owner correction, 2026-11-09: catalogue preparation is deterministic; it must not
make a preliminary inference call that repeats the turn's capability selection.
Once System One selects the delegated capability and bounded arguments are ready,
the generic invocation consumes that envelope directly. A separate dispatch-intent
artifact invocation and its readback are not prerequisites. Retain actual outcomes
with their source request, preserve historical dispatch records, and resume from
completed work. This correction adds no runtime validation, confidence gate or
defensive retry. It applies equally to a simple capability, workflow or inference
composition. The maintained [single-selection SQL](../../tools/estate-engineering/single-selection/README.md)
implements that forward amendment; installation and fresh online latency evidence
remain distinct from compilation. This rule supersedes earlier packet descriptions
that require the removed preliminary calls.

OV3 must retain canonical feature/scenario and workflow/model-role bindings for
the repaired controller, then prove: typed rejection of capability-as-procedure
input; continuation after truncated evidence; no unchanged discovery cycle;
bounded generative variation; recovery from interruption without repeating
completed effects; and refusal to close on a model answer without delivery proof.
Resume the retained provider-binding repair and original report request as the
operational acceptance case. Preserve the 13 completed financial reconciliations.

System One assessment `2e151c77-cf11-57d8-a366-ff698ad503c1` selected
`typed_estate_system_one` using 658 input and 62 output tokens. That is a bounded
interpretation of the owner's requirement, not installation or acceptance evidence.
