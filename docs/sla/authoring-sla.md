# Capability authoring service level agreement

**Status:** governing authoring contract, version 1.11, effective 2027-01-02.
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

OV3 evaluation runs must retain the provider answers required for replay
automatically for the parent and its children. The declaration owns capture
regardless of the client or request wording. Keep the invocation identities
and verify the original request, provider answer and returned result against
their own evidence. Size and call count must never decide which public answers
survive. Split large values into ordered, integrity-checked pieces before
transport. Keep repeated calls distinct. Protect credentials and classified
fields before compression. If storage fails, report the failure explicitly.
If a required answer cannot be retained or verified, report the
affected operation as incomplete. A digest alone cannot supply that answer.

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
| Repair begins in Project code | Select or restore the [canonical Gherkin](product-contract.md#canonical-gherkin-starts-every-repair) before any repair edit. Bind the regression to the scenario that defines success. | [Repair evidence](#repair-and-resumption-evidence) must connect the feature revision, failing case, saved change and original caller. |
| Tools are SEJ projects | Every tool that does a step is a [deterministic SEJ project in Project code](product-contract.md#every-tool-is-an-sej-project-in-project-code), made by rule from its canonical feature. A script may only check. | The project's revision, feature and fixture results, its declaration in the estate and a live run. If any of these came from a script, name it as a gap and give no completion credit for that step. |
| Deterministic Transform resumption | Each [checkpoint](product-contract.md#deterministic-transform-checkpoints) preserves all inputs, intermediate results, decisions and the exact remaining work. | [Resumption evidence](#repair-and-resumption-evidence) must demonstrate an independent reopen and continuation without repeated effects or lost operations. |
| Fixed promise | Scope and acceptance criteria are retained before execution; failure cannot silently narrow them | E01 retains two build obligations; E04 retains all three original obligations although only one closed. |
| Bounded responsibility | Every scenario expresses Input → Event → Outcome, admissible conditions and its contribution to the promise | E02 supplies actual scenario/contracts; E08 separates feature, scenario, provider and topology design. |
| Contracted execution | Operations have typed inputs/outcomes, resolved bindings, authority, revisions and declared effects | E03 supplies the admitted payload/writer; E01 records execution and independent readbacks. |
| Boundary ownership | Each owner performs its own work; domain lifecycle meaning stays in the estate | E01 attributes installation/declaration to estate capabilities; E05 uses the identity conversation writer. Broad build-independence comparison is separate verification work, not a stop. |
| One active implementation boundary | One implementation owner is active per canonical change; completed contribution is retained before handoff | E01 proves ordered recorded stages. Cross-owner active-boundary state still needs its specific receipt; stage ordering alone is not that proof. Continue owned work while obtaining that evidence. |
| Forward-only progress | Later failure preserves completed work, receipts and retained compute outputs | E04 preserves O1; E08 preserves the passed feature stage; E05 preserves completed knowledge and unfinished work. |
| Safe resumption | Resume the first unfinished obligation and reconcile uncertain effects before retrying writes | E05 supplies a durable checkpoint; E09 supplies assignment/start precedent. Read actual effects/stages for the retry; a capability name is not complete resumption proof. |
| Deterministic construction | Fixed admitted inputs determine structural derivation/validation; model proposals are retained inputs | E03 and E01 connect admitted construction to a real build. Compiler/promoter contracts are retained. Repeat-output equivalence is a targeted verification task, not a blocker. |
| Derived source structure | Source code becomes declarations through its language's declared mechanics; a model answers only what the source leaves open | [Source into declarations](#source-into-declarations): SRC-01 to SRC-07, their evidence and the open debt. |
| Evidence-based completion | Declared, available and original request fulfilled require distinct evidence | E01 closes a build promise; E04 remains deviated with delivery work unfinished. Compiler/model return alone is not fulfillment. |
| Twinned verification | A capability whose behavior is in question is answered by two independent implementations of the same canonical Gherkin — its SEJ circuit and a native twin written from the feature alone — run on the same fixtures and the same recorded provider evidence, and compared case by case. Both are accountable to the experience contract; neither becomes the authority by virtue of having run. A divergence is diagnosed back to the canonical Gherkin, and the repair is written there and in the circuit generated from it. The twin is evidence: no declaration, fixture value, step or saved project may depend on one | The owner, 2027-01-02: five Node twins of `walk-a-page`, `resolve-language-service`, `keep-project-version`, `open-project-version` and `find-contract-uses`, run against those circuits on the frontend kernel — 50 scenarios, 66 cases, 66 matched. The comparison first stood at 62 of 66, and all four differences were the twins' own: two source-line calculations, one version calculation for duplicate paths, one reading of rejected relationship evidence. The canonical scenarios settled each one. Three false positives in `walk-a-page` were found the same way, where a press that was offered but unfinished, a wrong control and a read in place of a press each answered `WALKED`; all three were corrected in SEJ alone, with no new kernel operation, and every one of the 23 results that held still held. They answer `NOT_OFFERED` on `answer.stopped` today, six cases reaching it, among them a press at `offered: true, done: false` ([the feature](../../tools/page-circuits/features/walk-a-page.feature)). |
| Fixtures prove a success | A fixture of a catalogue or estate capability is a real execution on the runtime kernel with only its data mocked: each read of data is answered by a declared read of the answer that data gives, and every other step runs as declared. It proves the capability only when it ends in the capability's success. A refusal, a `NOT_FOUND`, a 4xx or an empty answer, even one the fixture declares and passes, proves only the refusal. It is never counted as the capability's verification or as progress toward its goal | API catalogue generation 55 (2026-12-11): `read-estate-sql-object-fixture`, the fixture twin of `read-estate-sql-object`, has its `sql-database-reader` call answered by a declared read. At activation it ended in the object found on the kernel (run `f761c6aa-f8ba-65ce-026b-8ffb40ccbdee`, fixture 70 of 70). Of generation 55's 61 capabilities, 15 expect an answer that is not a refusal, 41 expect only a refusal or an empty answer, and 5 have no fixture. Each of those 46 is next work, not a blocker ([Maintenance record](../maintenance/README.md#fixtures-that-end-in-a-success-2026-12-11)). |

These are governing requirements grounded in observed mechanisms, not a claim of universal
measured conformance. Remaining verification stays actionable and cannot become a blocker merely
because it is listed here. Preserve exact historical expectations and revisions when reusing proof.

### A claimed limitation of SEJ carries its own evidence

No limitation of SEJ may be claimed on an implementation's word, and least of all on a model's
([the rule](product-contract.md#a-declared-capability-is-sej-in-the-estate)). Where an agent reports
that something cannot be expressed, the report is not the evidence; it is a request for these six,
each of which someone else can read and rerun:

1. The exact obligation it cannot fulfill, by the scenario and clause of the canonical feature that
   states it.
2. The native implementation that does fulfill it, by revision, so the behavior is shown to be
   reachable at all.
3. The SEJ declaration attempted, by revision, so what was tried is inspectable and not described.
4. The first observable divergence between the two on the same input: the case, both answers, and
   where they part.
5. The declaration it needs, named as one thing: a dependency, a port, a provider, an operation or
   an environment effect. "It cannot be done" names nothing and closes nothing.
6. The run the conclusion rests on, by id, on the kernel the capability is declared for.

Without all six the claim is a gap not yet written, and the work is to write it. With all six it is
a declaration someone can make, and the evidence behind it stays readable after the agent that
produced it is gone — which is the point. Each resolved friction leaves a worked example of how a
native intent is said in SEJ, retrievable with its circuit and its execution evidence by the next
agent that meets the same wall.

The twins stay outside the estate. A twin is read to diagnose and to qualify, and a capability's
behavior is what its feature, circuit and declarations say once every module a person wrote is taken
away ([the rule](product-contract.md#a-declared-capability-is-sej-in-the-estate)).

### Repair and resumption evidence

Keep these checks with the owning project's canonical scenarios and fixtures.
Record the revision, expected behavior, observed result and run or readback identity
for each check. The requirements apply even when a different agent or harness
continues the work.

| Check | Evidence required |
| --- | --- |
| Retain a binding | Bind an estate capability in Build. Read the binding file in a fresh session and run the same request. Change the declared revision and prove no call is admitted. Reject ambiguous ports and failed writes without replacing the previous selection. |
| Recover a prior run | Match the exact project, request, provider and ordered receipts. Show independent readback and no provider admission during recovery. A proposed continuation, a confirmed save and a new run each require separate evidence. |
| Start a repair | Show the selected feature and scenario revision before the first repair edit. A missing or mismatched feature permits diagnosis and restoration only. A correct feature keeps its digest. A changed promise carries the approved feature revision. |
| Prove the same case | Show the failure before the edit and the expected success after reopening the saved revision on the same verified input. Compare affected consumers and fixture expectations. Keep local results, activation readback and fresh caller evidence distinct. |
| Resume independently | Interrupt after a completed stage and again partway through a stage. Reopen each checkpoint in a clean session with only authorized project and evidence reads. Before pressing Transform, confirm zero new runs and the same next operation. |
| Compare with uninterrupted work | With identical pinned inputs and decisions, compare the ordered operation identities, SEJ and feature digests, decisions, remaining items, outcomes and effects. Count each original operation once, including shared uses and traceable replacements. New run IDs and timestamps remain distinct. |
| Reject incomplete recovery | Remove access to a prepared source, alter a dependency digest and omit a provider receipt in separate cases. Each case identifies the affected work, preserves the previous checkpoint and grants no completion credit for the missing evidence. |
| Resume after a repair | Change one dependency. Show that only its affected work runs again. Reuse independent verified results and decisions. A lost acknowledgment or competing save requires readback before retry. No confirmed effect occurs twice. |

The [mp3-editor run comparison](../transform-agent/mp3-editor/evidence.md)
illustrates the gap. Both runs preserved the same candidate and reported 6,894
unassigned operations. Equal summaries alone cannot establish that another session
can recover every prepared module and continue from the next operation.

## Boundary ownership and forward handoffs

Feature, scenario, capability/profile, resolution/execution and evidence are **altitudes**.
The five architecture components are the estate database, identity database, SFX platform, API host
and runtime kernel. The [product contract](product-contract.md#architecture-components-and-vocabulary)
defines them, their flow and their vocabulary. The **ownership boundaries** below are those five
components. Several altitudes can be completed within one implementation boundary.

| Boundary | Its work | Meaning it does not acquire |
| --- | --- | --- |
| Estate database | Declarations: canonical meaning, authoring workflow, composition, model routing, recovery, qualification and fulfillment rules; dependency and provider declarations, port bindings and the capabilities over them | SFX platform, API host or runtime kernel implementation |
| Identity database | Identity, runs and evidence: principal and model identities, roles, grants, ownership and durable conversations, written through its admitted writers; and a project's documents, kept by digest through `project-store` (owner's decision, 2026-12-23) | Declarations |
| API host | Authentication, generic admission/transport and published delivery/read/stream contracts | Capability-specific authoring, routing or acceptance policy |
| Runtime kernel (SDA kernel) | Execute admitted mechanics and declared provider profiles in Node, Python, C# or Java; enforce declared effect constraints; return testimony and receipts | Domain meaning, feature acceptance or workflow invention |
| SFX platform | Collect intent/review decisions and present published progress/results, depending only on the API host | Authoring orchestration, estate acceptance calculations or database access |

Calling an existing published API/provider does not open implementation work in that boundary.

**Adding a provider is estate work.** Declaring a `DEPENDENCY` in `sidefx:dependencies` and its
provider profile, binding it to a port and authoring capabilities over it are estate database changes.
`tree-sitter-csharp` (`parse-csharp-source`) and `cpython-hashlib-bounded-v1` (`python-hashlib`) were
introduced this way; sfx-api source references neither. The profile's declared language (Node,
Python, C# or Java; the owner's decision, 2026-12-23) selects how the kernel runs it. Estate text
saying a provider runs "on the host" means the kernel; the API host does not execute providers.
Presume estate work. Claim implementation work in another component only with evidence that no
conformant provider declaration can realize the dependency, recorded with the same four elements as a
blocker.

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

## Source into declarations

Source code becomes declarations through its language's mechanics, not through a model. Each conformant
language's syntax and standard mechanics are already known, so a construct's structure is derived. The same
source, read with the same parser and mapping revisions, gives the same declarations. A model answers only what
the source cannot settle. This holds for every route that reads code:
- OV3's source-to-capability pipelines: the [Python specification](../python-source-capability-authoring.md)
  and the C# precedent it copies;
- the coding agent reading an attached file into a circuit;
- the coding agent reading a repository into a circuit group, and a codebase's functions into reusable capabilities.

The coding agent's reading profiles are these authorities. A construct read by a rule is a derived element, one left
to the model is an inferred element, and a rule learned is a forward revision of the authority, with the example that
proved it.

Each language's mapping authority declares the derivation:
- **An import** becomes a `DEPENDENCY` in `sidefx:dependencies`, with its runtime's package and export.
- **A call on an imported binding** becomes a program instruction: `import_module` for the module, `new X` for a
  construction and `binding.member.method` for a call. Each argument is a path into the input or scope, or a
  literal.
- **Parameters** become the input contract, by the Python specification's type mapping or its equivalent in
  another language. **The return** becomes the result.
- **Guards, branches and raises** become ordered rules, each with a refusal code.
- **A call an admitted capability already provides** becomes reuse of that capability: `hashlib.sha256`
  becomes `python-hashlib`.
- **Doctests, asserts and tests with literal values** become examples.

| ID | Invariant | Evidence and next action |
| --- | --- | --- |
| SRC-01 Parsed in its own language | Source is data. A declared parser provider in the source's own language parses it: CPython `ast` for Python, a Node parser for JavaScript and TypeScript, a C# parser for C#. No stage executes the source, and no model reads its structure. | `parse-csharp-source` parsed C# on 2026-10-28 (change `c6598e4c-b0be-46f8-8795-97c2609f85e3`). Since 2026-12-10 the coding agent parses JavaScript and TypeScript with `parse-node-syntax` (`typescript-compiler-v1`, TypeScript 5.9.3 in the Node kernel) and Python with `parse-python-syntax` (`cpython-ast-v1`, CPython `ast` in the Python kernel). `typescript-compiler-v1` was revised that day to parse no JSDoc (provider run `9f48affa-a5da-e6a7-03c6-f2019e57b4c2`): a `/** */` comment had given the tree a node linked to its host, which no JSON can write. A file that opens with a shebang, a block comment and a JSDoc comment then parsed with no errors (run `a1147c9e-c134-50a4-2a5d-b82b03fdd77c`). `cpython-ast-bounded-v1` still answers `PROVIDER_BINDING_DIVERGENCE` on its first call, which is open work. |
| SRC-02 Derived structure | Every structural element follows from the parse and the language's mapping authority. The same source digest, parser and mapping revisions give equivalent declarations (AUT-DETERMINISTIC-REPLAY). | Three C# source functions became installed capabilities through observe (`4c776451-8fa7-4108-b16b-8e92ac3721a2`) and reuse (`27f0d2d9-3391-48d7-b692-37f9143cd495`), the first being `csharp-missing-positive-integer` (`6b6646a7-5691-474d-a716-9d2f91c7a4a4`). On 2026-12-09, a `statistics` import, its four calls and `len` were derived by hand into `cpython-statistics-v1`'s program. A derived guard is honoured as a rule on staging since revision 15 (SDA `41205b51`): `describe-numbers`' check refuses `[3]`, `[1,"2"]` and `[]` with `TWO_OR_MORE_NUMBERS_REQUIRED` (runs `f1bf336f-a543-26df-71ba-28aa47a708a4`, `65f76fb7-daf2-1a25-737e-8c6c9d554bcc` and `d5bdaf56-1875-6b23-3134-7a8db47ce9b4`), and `[2,4,4,4,5,5,7,9]` still answers (run `df636a9a-9f32-2c19-4652-223450b6072b`). Since API catalogue generation 34 (2026-12-10), the coding agent's `read-code-into-circuit` derives its reading from the parse: `observe-source` in the estate database reads the tree by the language's mapping authority. `circuit-runtime.js` gave 76 constructs and 33 calls (run `1775cdaf-0440-aceb-896b-5157d2f7c894`), and `earnings_quality.py` 14 constructs and 2 calls (run `8351644c-f8cc-ac3f-5641-e88af2ce8476`). sfx-api `tools/tests/test_agent_code.py` evaluates every step on staging's retained answers. |
| SRC-03 Mappings are estate data, per language | Each conformant language has one mapping authority, with a revision. A construct or library it does not map is a forward revision of that authority, which later readings then derive. It is never prompt text. | `semantic-value-mechanics.v1` and the C# reuse mappings exist. `node-syntax-mappings.v1` and `python-syntax-mappings.v1` were declared in `sidefx:authorities` on 2026-12-10 (runs `6f9ae005-6f14-a461-5f96-82efd5cc30fc` and `2d067bfd-c3f7-7220-b867-18ab1ecac0f2`). `observe-source` holds no literal of any language: node form, positions, comment marks, receiver names, identifier characters, import level marks, module prefixes and separators, default-value types and constant words are each the authority's. The sfx-api test holds the statement to that. C# and Java have no mapping authority yet, so their files are refused `AGENT_CODE_MAPPINGS_NOT_DECLARED`. C#'s, Java's and Spring Boot's authorities are declared for the coding agent (see the coding agent's integration record). |
| SRC-04 An unmapped import is declared, then resolved | An import that no admitted `DEPENDENCY` covers is not dropped, guessed or refused. Its `DEPENDENCY` and provider are derived from its call sites, declared through the provider wiring above, and resolved by running them. A third-party package resolves only from a digest-pinned package that the profile's runtime admits. Nothing is installed at run time. | `cpython-statistics-v1`, declared on 2026-12-09 through runs `70086847-5a85-215f-5155-242bc2081a3d` (dependency), `58a6eec9-ec28-e868-182b-629de96af9f9` (port), `4a555748-f57c-40a1-6fb1-2e98388d2274` (provider), `5781a68b-1acf-dcdd-3d48-9e824990ac21` (label) and `5d6b9748-56a9-7de3-f087-07e260ce57c1` (binding). Capability `describe-numbers` over it, published in API catalogue generation 30, answered on staging what the code answers (run `18f6bf0a-766e-c0fa-ecff-47db3704822f`). `python-markdown-page-libraries-v1` takes its packages from a digest-pinned bundle. The coding agent's reading binds each call that no admitted `DEPENDENCY` covers to the id its authority names it by, as `DECLARE`, and never drops it: `circuit-runtime.js`'s 33 calls name 16 such dependencies. On 2026-12-10 the reading derives the declared program itself: `read-code-into-circuit` (API catalogue generation 52) read `describe_numbers.py`, whose `import numpy` no admitted `DEPENDENCY` covered, and answered `cpython-code-describe-numbers-v1` as derived from its syntax by `python-syntax-mappings.v1` 1.1.0: 18 instructions, numpy named as needed with the declaration that keeps its wheel (run `7fef2433-4c87-6add-e8d3-8aed00b5d968`, retained in `docs/coding-agent/read-code-into-circuit/describe-numbers.json.gz`, drawn on the agent page in both clients). numpy 2.2.6 resolves from its digest-pinned wheel, kept in the estate in 8 parts and realized in memory by its language (`cpython-wheel-memory-v1`), with nothing written or installed. `describe-numbers-numpy` (generation 54) reads the parts on C# and crosses to `describe-numbers-numpy-in-memory` in Python. Activation run `138173a9-d60d-1c4f-d0d7-d6ffbcc1a0f8` passed all 69 fixtures, and run `c15abbd9-21a8-95f6-b335-ebbd79909b67` answered on staging what the code answers. Declaring the derived program from the reading, through the agent's declaration capabilities, is not yet verified. |
| SRC-05 Inference only where the source is silent | A model answers typed questions only: meaning and names in the person's words, which public function is the operation, whether an unresolved kind matters (`eval`, dynamic attributes, a missing annotation), which examples are acceptance examples, and a choice among equally eligible capabilities. Answers are retained and validated before use. They never add, remove or reshape derived structure. | The Python specification's stage 4 questions. `ask-system-one` answered six bounded batches of typed questions on 2026-11-07. Since 2026-12-10, `name-source-reading` asks the model only `source-reading-questions.v1` (1.1.0, run `939a56df-623e-a450-16ba-b46c06cba74c`): words for the ids the reading gives, and examples whose arguments are JSON values. The answer replaces derived words and nothing else. A model that answers none leaves the derived reading whole and is named as unanswered (run `c53b147c-c567-cb9c-eca5-9a424f1624c2`). |
| SRC-06 Provenance on every element | Each element of a reading says how it was made. A derived element names its source span and its parser and mapping revisions. An inferred element names its question, model role and run. A model call that produced a derivable element is a defect. | The coding agent's reading carries it since API catalogue generation 34. Each construct and call names its node, type and span, the parser revision and the mapping authority's id and version, and whether its words are derived or inferred. The program names the authority's digest and the questions, model role, provider and request its words came from. On 2026-12-10, `circuit-runtime.js` was sent from the coding agent page on sidefx-web-staging (run `7b508616-8342-6f33-bbfd-e87afba4293a`) and in the desktop app (run `469030b0-f4ef-3018-0181-51fda1d1b363`). Each turn told 39 lines, coloured the file as JavaScript and drew the circuit (1 field, 66 steps, 2 outcomes). |
| SRC-07 One declaration form across languages | The declared form is language-neutral. The same behaviour written in Node, Python, C# or Java derives the same shape; only the runtime's package, export and calls differ. The provider profile's declared language selects the kernel worker that resolves it. | The declared provider program grammar and its generic resolver (SDA ADR-0019). `describe-numbers` was routed to the Python worker by its profile's language (run `704d04aa-b9d5-0477-4669-03e947d9779e`). One derivation, `observe-source`, reads JavaScript, TypeScript and Python into the same reading form: the parse step crosses to the file's own kernel, and everything after it is shared. |

Each component's part:

| Component | Its part in reading source |
| --- | --- |
| Estate database | Parser dependencies and providers per language; the mapping authorities; the parse, observe, resolve and compose capabilities; the typed questions and model roles; and the `DEPENDENCY`, provider and port declarations a reading produces |
| Identity database | Each reading's runs, provenance and model usage |
| Runtime kernel | Runs parser providers and resolves declared provider programs in their declared languages. It adds no meaning. |
| API host | Admits a reading and transports its result. A catalogue capability that reads code composes the estate's capabilities, derivation first. The mappings and questions it relies on are estate declarations, not text inside the capability. |
| SFX platform | Sends the source and draws the published reading, telling derived elements from inferred ones. It never parses code or composes declarations. |

**Technical debt `AUT-DEBT-CODE-READING-001`, repaired for JavaScript, TypeScript and Python on 2026-12-10.**
Until API catalogue generation 33, the coding agent's `read-code-into-circuit` sent the whole file to `ask-model` and
took the model's reading: constructs, bindings, SEJ steps and blueprint. Since generation 34 (38@4612cda8 active), it
composes parse, observe and name: the file's own parser, `observe-source` by the language's mapping authority, and
`name-source-reading` for SRC-05's questions. The record is sfx-api `features/coding-agent-code.feature` (35e8bff).
Two parts remain open: C# and Java, which need a parsing capability and a mapping authority, and declaring the
dependencies a reading names (SRC-04).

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
| AUT-DERIVED-SOURCE-STRUCTURE | Every structural element a reading of source emits is derived from its parse and mapping revisions; inferred elements answer only SRC-05's questions and say so (SRC-06) | 100% of source readings; zero model-produced derivable elements; no spendable error budget |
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
