# Product boundary and lifecycle contract

**Status:** governing specification, version 1.8, effective 2026-12-25.
**Ownership:** each component owns and enforces its obligations below. The estate owns the
feature and request lifecycles. This document does not claim estate registration or completed
enforcement in operation merely because the specification is present in Git.

The [OV3 objective and route taxonomy](objective-routing-taxonomy.md) defines the
stable invariants that streamline variability across features, requests, UX,
capabilities, stored procedures, workflows and model roles. Every route inherits
the universal predicates, adds its own fixed obligations, and names the variation
it can resolve. Engineering definitions must link these contracts to enforcement
and actual evidence; missing verification is unfinished work, not permission to
invent a blocker or rebuild completed contributions.

The product objective is that at least **99.9% of independently accepted product changes** are
delivered entirely through estate/identity data, without requiring SFX platform, API host or runtime kernel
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

## Documentation discoverability

**Foundational invariant.** Every engineer, agent and harness with repository access
can find the same documentation from a clean checkout. The [repository README](../../README.md)
and [agent instructions](../../AGENTS.md) lead to one [documentation index](../README.md).
Each harness starts there or delegates to those instructions. Reading the documentation
requires no private skill, conversation, local directory, generated preview or running service.

Keep durable guidance in `docs/`. Link every document from the index, directly or through
a maintained subject guide, using repository-relative links. This includes implementation
skills, handoffs, Gherkin, reports and documentation kept beside its source. Identify the
governing contract, distinguish proposals from observed results and date retained evidence.
Only the governing specifications in `docs/sla/` set product obligations.

Record the evidence behind a decision with the document. Include reproducible checks,
revision identities and the limits of the result. Keep protected data in its owning
system. Link to the authorized read by stable identity and explain what it verifies.
Keep credentials and classified values out of the repository.

Add, move or retire a document and update its discovery path in the same change.
Before delivery, check that a reader can follow the links from the shared index to
every document and verify the referenced evidence at that revision. An unreachable
document or a missing evidence reference leaves the change incomplete.

## Project code independence

These foundational invariants apply to every project, engineer, agent and harness.
[Every tool is an SEJ project in Project code](#every-tool-is-an-sej-project-in-project-code).
[Every repair starts with canonical Gherkin in Project code](#canonical-gherkin-starts-every-repair).
[Every Transform checkpoint supports deterministic resumption](#deterministic-transform-checkpoints).
[Transform writes the features from the code](#transform-writes-the-features-from-the-code).

The [Project code file scenarios](../../live-circuit/circuit/agent/frontend/data/interface/view-project-file.v1.feature)
govern every project, including projects with several capabilities.

- **A confirmed save reopens.** Apply the same edit contract on write and read. Confirm the project, conversation and saved files by readback before clearing pending edits. Keep every accepted line intact, including compact JSON, Unicode and whitespace. Explorer exposes companion files independently of the active build. Opening a project neither writes files nor runs fixtures.
- **One unreadable file stays isolated.** Validate the project identity and response structure before using any changes. If one edit fails, withhold the entire affected file, including older copies. Leave the other files and project list accessible. A partial read grants no authority to overwrite evidence or certify a revision.
- **A failure tells the engineer how to recover.** Show the path, failed constraint and corrective action in Project code. Identify an unnamed edit by position. Keep rejected payloads out of diagnostics. If the project identity or response structure fails validation, retain the project list and identify the project that could not open.

Each imported estate capability with scenarios carries the estate's canonical Gherkin into Project code. Keep the source bytes, digest and scenario revisions alongside the selected declaration. Explorer links the feature and its circuits in both directions. A missing, invalid or mismatched feature is an explicit compile failure. A saved spec, an executable declaration and a passing fixture cannot replace the feature. Debugging an existing declaration remains available and grants no build credit. A platform port without a scenario is inspected at its caller.

Several estate capabilities convert into one project. The estate capability `convert-estate-capabilities` answers each one's canonical Gherkin, SEJ and fixtures, and those of every capability they call by name. The project keeps the texts with their digests and opens from them without reading the estate. Whatever is missing is named by capability, and nothing is written in its place. Run on the kernel first confirms that the estate's SEJ still has the project's digests, for the capability and all it calls. If any differs, the page names it and starts no run.

[Starting from a run](../../live-circuit/circuit/agent/frontend/data/interface/start-project.v1.feature) uses the retained run ID or the single run ID in an Explorer link. Identity issues a new project ID. A UI and the converted circuits share that project. The [source run scenarios](../../live-circuit/circuit/agent/frontend/data/interface/run-project.v1.feature) govern both clients.

- The run experience is the generated application's UI. Create keeps the application entry, source, authored components, behavior bindings and circuit identities together. For an executive report run it compiles the [page feature](../../live-circuit/circuit/agent/frontend/data/interface/executive-report-ui.feature), binds the report revision and generates its page fixtures. No second project supplies the page. An engineer can inspect the implementation, change the project's component declarations, follow their source circuits and verify the change independently of Explorer.
- Open application starts the checked assembly outside the IDE. It requires the shared client engine and authenticated reads of the project's own saved revision and retained evidence. It opens in Fixtures. Missing source or a mismatched binding blocks execution. An explicit Live request uses the published provider.
- Download source makes an [independent source tree](../../live-circuit/circuit/agent/js/application-source.js) from a saved assembly. Its entry reads the checked project files locally. The engineer can edit and serve the renderer, styles and client library on an isolated development origin. Fixture evidence and live providers still require authenticated access through the gateway. Exclude credentials, request history and recorded answers. The [archive checks](../../live-circuit/circuit/agent/frontend/application-source.test.mjs) cover dependencies, path boundaries, checksums and source drift.
- Account for every scenario visit by execution, namespace, capability, scenario and cursor. Retain the run reference alongside the saved declarations. Generate fixtures from the retained evidence on open. Keep provider answers out of project files and live requests.
- Run fixtures executes the saved SEJ through the shared fixture engine. Each invocation follows its recorded transitions and executes its child circuits on the requests it computes. Repeated calls have independent fixtures. Count complete invocations that reach their expected success. A matching intermediate visit adds no success. Missing circuits, unreadable evidence, refusals and mismatches block a passing suite and assembly.
- Assemble requires both source replay and the page's fixture and coverage checks. A working UI circuit can accept fresh input before assembly. Run live opens the request editor. Only Send request or the page's declared action in Live admits work after validation. Opening the project or replaying fixtures admits no live work.
- For the [executive report page](../../live-circuit/circuit/agent/frontend/contracts/executive-report-page.schema.json), Run selects Fixtures. Generate report evaluates the page against the unique matching recorded report and its linked child circuits. Live validates the ticker and current binding before admission. Both modes show every child call, scenario and return separately. The report identifies its source, validation findings, save and delivery results. A generated document alone cannot establish that its figures passed validation.

- The [Project code behavior contract](../../live-circuit/circuit/agent/frontend/data/project-behavior.json) binds the [run experience](../../live-circuit/circuit/agent/frontend/data/interface/run-project.v1.feature) and the saved page's canonical scenarios to their providers, implementations and checks. The client resolves report sources and inspector actions from these bindings. An unbound action cannot admit work. Review checks the clauses, provider identities, consumer obligations and implementation exports.
- Inspect SEJ follows an invocation by execution identity. Every recorded operation and expression keeps its cursor and available evidence. A reference alone supplies no value. Opening a previous run reads evidence only. Debug source fixture runs the matching source invocation locally. It must identify the source run and keep it distinct from the observed request.

- Local fixture debugging uses each evaluated child of the calling operation in execution order. Step into follows its saved fixture. Step out resumes the caller. Continue honors breakpoints across these calls.

Transform binds a reviewed estate revision to the current source revision. The live debugger follows observed calls by execution identity, including repeated calls to one provider. Stepping holds the observation cursor while the estate continues. A stopped command retains its trace for inspection.

Run history in Project code reads retained evidence for the selected estate capability. It checks the namespace, run, admission and complete event sequence before showing the recorded calls. The first failed operation remains inspectable even when the outer command completed. A retained failure is diagnostic evidence. Opening or stepping through it admits no new run. A comparison using current project data is identified separately from a replay of the original input.

Repair opens the selected operation on the current estate revision. A draft is local until explicitly saved to the project, keyed by its original declaration and scenario. Comparing one expression on the proposal is diagnostic evidence only. It grants no fixture, build, publication or activation credit. A repair must preserve every unrelated operation. A stale canonical feature or an unproved outcome blocks publication.

The [Project code repair scenarios](../../live-circuit/circuit/agent/frontend/data/interface/view-project-file.v1.feature) distinguish three observations. Save confirms the project readback. Rerun repair exercises the saved scenario through the local debugger on the verified failed input and compares the actual outcome with the expected success. Confirming a shared repair requires a fresh estate run of the activated revision on that input, with both run identities visible. The original caller has its own result. A local pass cannot establish either estate result. No rerun, publication or activation follows from saving.

A new SEJ project is data. Its canonical feature defines its inputs, event, provider calls and outcome decisions. Its consumer bindings define request and answer schemas. The project's own files hold forms, labels, defaults, presentation choices and correlations. A new application using these mechanics must require zero changes to client, API host or runtime kernel code, shipped data, routes or registries. This includes adding a provider with a different identity, input contract, result vocabulary or presentation. An implementation change to extend a mechanic counts under [change admission](change-admission.md).

- Build compiles the feature and binds declared ports by rule. Assemble requires passing fixtures and coverage. Each binding and its page declaration is a manifest member by digest. Reopening validates saved bytes and starts no run.
- In Assembly, Run opens a transformed page on the frontend kernel. The project's saved `scenarios/page.json` carries the reader's module links and the digest of the complete page. Reconstruct it from the current transformation's SEJ and the served browser provider. Reject changed links, sources or provider digests. The sandbox reports only completed circuit names, outcomes and reached step names. Join them to scenario operations by content. Stop retires the frame and its channel. These observations grant no verification, publication or estate execution.
- Active circuit and Integrated circuits share the same running page. The overview uses the revision's Assembly with every scenario and declared call. Only observations from this preview light its operations. A declared connection alone supplies no evidence of a call. Inspecting a circuit or switching views preserves the page and its observations.
- Live inspection holds the selected part and a bounded snapshot of that circuit’s recent hits while the page keeps running. A hit identifies the operation, callback, returned outcome and reached step names within its binding. Previous hit and Next hit move through those observations without re-execution. Latest hit refreshes the snapshot. Stop discards it. Source links require the same proof as Assembly.
- Project source shows a callback or reached step only at the lines the transformation recorded for the current file digest. When only a callback has a range, identify it as the whole callback. These local lines grant no repository link. Original source uses the separate proof of the imported commit.
- Every Project code workspace follows [the shared project editor contract](../../live-circuit/circuit/agent/frontend/data/interface/view-project-file.v1.feature). Project identity, language, entry point and origin never select a different editor experience. The first circuit and the file view offer the same navigation. Nullable and compound types retain their declarations. Missing artwork cannot prevent a project from opening. Before a circuit exists, show the available source or explain that the project is empty. Opening a project admits no run.
- Recompilation never silently drops an operation. Build reconciles the feature with the full saved SEJ by operation name, including local steps absent from the provider rows. Preserve expressions, conditions and order across reopen, editing and saving. A conflict identifies the affected operation and leaves the last valid circuit intact. The working circuit supplies the editor, checks, assembly and execution.
- A fixture keeps its identity and expectation across feature edits. A changed outcome cannot remove a fixture or count it as passing. Debug shows the expected and reached outcomes. An engineer can revise the fixture in the project and check it again with the other cases. A mismatch prevents assembly.
- Run fixture, Debug file and Debug every fixture in a transformed file execute its working SEJ with the input and provider answers returned by Verify for that scenario, case and assembly revision. Breakpoints and stepping are local to that session. Missing data calls for Verify. A file run never grants verification or invokes the project-wide repair agent.
- Every view of the running project circuit shows the same observed calls, current step and outcome. Evidence belongs only to that circuit and revision. Moving, floating, docking, resizing or selecting a tab preserves the application and its observations without readmission. Each window group keeps its selected tab when focus moves to another group, including while entering and submitting input. New input clears the previous result and its lights.
- Project code resolves editor shortcuts from the current SEJ at the pointer or keyboard focus. Go to definition, Go to references and Go to circuit component share the declaration identities used by Explorer. Breakpoints belong to a file and an executable operation. The gutter, F9 and the context menu act on the same breakpoint. Inspecting a reference, switching views or dismissing the menu cannot change the paused frame or start a run.
- Explorer exposes every project SEJ file and its declared inputs, event, provider uses and outcomes. Inline declarations open in the owning file. Local provider files open by their project paths. Rules and estate declarations open for inspection with the same controls. Resolve each binding by its declared port. Browsing adds nothing to a project or its manifest.
- In a project circuit file, SEJ JSON and Circuit show the same working revision in one tab. Scrolling keeps the text, highlighting and line numbers aligned. Changing views preserves edits, selection and scroll position and admits no run. Selecting any circuit component opens its declaration in SEJ JSON. A derived component identifies the source it comes from. Every use of a shared component is reachable without moving a paused run. An invalid edit keeps the editor on the text with the error visible.
- The platform implements a closed presentation vocabulary. The project supplies data only. A page cannot choose a URL, a credential, an admission operation, an executable template or a browser action. Unsupported declarations fail visibly.
- A submitted form identifies the actual estate capability and payload in the platform's own controls. One explicit submission authorizes one matching request from the saved circuit. Check the published capability identity, revision and input contract before admission. The API host remains the admission authority. A changed selection, stale page or duplicate request grants nothing.
- The platform projects only the declared answer fields. The SEJ circuit selects its outcome. The page presents only the matching result and the run identity. Edits clear prior answers. A late response cannot populate a different page.
- Qualify the same unchanged consumer with independent project declarations and adverse cases. Keep project-specific cases in tests and the projects themselves. A regression that introduces application-specific dispatch, fields or copy in a shared client requires extraction.

### Run in every SEJ project

**Foundational UX invariant.** Every SEJ project exposes **Run** beside **Window**
in the project toolbar, across interfaces, origins, files and window layouts.
The [canonical Run feature](../../live-circuit/circuit/agent/frontend/data/interface/run-page.v1.feature)
governs that experience. Opening the project starts no execution. A missing
entry, stale revision, invalid request or unresolved binding must leave Run
discoverable and explain what the engineer can correct.

A page opens its application. A command, API or agent accepts the input its
entry declares. A project with multiple capabilities lets the engineer select
the entry. A working circuit can be exercised without claiming assembly,
verification or publication. Running a saved application still checks its
manifest. The engineer may load a saved case's input and edit it before submitting.
Only explicit submission admits the requested provider calls. Fixture answers
cannot supply a live result.

Keep the request, circuit and response available together. Show only the
operations reached, each observed provider run and the circuit's actual outcome.
Editing or resubmitting clears the previous response. Changing views or moving a
window preserves the current input and execution without repeating it.

### Project code verb providers

Build, Transform, Verify, Publish, Execute and Debug are consumer roles. A project binds a role to a provider in `scenarios/providers.json`, outside the source revision. The estate owns the executable declaration. Each press checks the project, revision, capability, operations digest, resolved input contract and terminal result contract. A missing or stale binding grants no provider call. A project cannot choose a route or an admission operation. Local editing, compilation and fixture checks remain available independently of a remote provider.

An explicit press admits one estate run and follows its own events. Opening or reloading a project admits none. The engineer can run Transform again from Assembly. Keep the last verified result until its replacement passes the project checks and its edit is acknowledged. Saving project documents is a separate operation. The API catalogue supplies transport and storage independently of the project's choice of provider.

**Transform is observable in Project code.** On every admission, including a repeat
from Assembly, open [Integrated circuit](../../live-circuit/circuit/agent/frontend/data/interface/view-project-file.v1.feature)
in the foreground. Show the run ID and follow its actual provider calls, lighting
the current invocation as evidence arrives. Preserve the circuit's space while
the call list scrolls. Holding or stepping changes only the observer's position.
Follow live returns to the latest evidence. Keep the circuit and result available
after success or failure. Identify missing evidence explicitly. Showing a circuit
must never start another run or discard the engineer's edits or saved layout.

For Verify, Project code draws Fixtures hold and the scenario evidence from the same `scenario-verification.v1` answer. Match the revision, scenarios and working manifest to the displayed assembly. A pinned import uses the repository name in its working manifest so that a display label cannot change its digest. Each declared scenario and case pair must have exactly one result for its bound kernel and expected outcome. Count a case only when it holds and its observed outcome matches. Rendering a result runs no fixtures. Only a complete VERIFIED answer supplies the verification digest for Publish.

## Every tool is an SEJ project in Project code

Owner's decision, 2026-12-26: “The tools we should be writing are deterministic tools in SEJ as project code.”

A tool is anything that does a step of SideFX's work: reading code, writing a feature, compiling, binding,
making fixtures, repairing, accounting for steps, assembling or declaring. The rule holds for every
engineer, agent and harness, and for a tool needed only once.

1. **Write the Gherkin first.** Create the project in Project code. Its canonical feature says what the tool does.
2. **Generate the rest by rule.** The compiler makes the circuit from the feature, and each declared port is bound
   to its provider. Nobody writes the SEJ by hand, and no model writes it.
3. **Keep it deterministic.** The same input gives the same answer. Where a step needs a model's judgment, the
   circuit calls a declared provider, keeps its answer and checks it by rule.
4. **Prove it, then declare it.** Its fixtures hold and reach every outcome. Then it is declared in the estate
   database. A live run shows that it works.

**A script may only check.** It may compare, measure or test work that is already done. No step,
hand-off, fixture value, saved project or declaration may depend on one, wherever the script is kept: in this
repository, a scratch folder or one agent's machine.

**A missing tool is the next thing to build.** Build its project, or name the gap and the step it stops.
Never fill the gap with a script.

**An existing script is no precedent.** A script that does a step today is a gap to close. It keeps its documented
use until a project replaces it. Don't extend it, copy it or build anything new on it.

This repository's own tests, release builds and documentation checks are not steps of SideFX's work. They stay scripts.

## A declared capability is SEJ in the estate

Owner's decision, 2027-01-01: “Everything that can be expressed in code can be expressed in SEJ. So, the
behavior I need architecturally is that when we declare a capability, it must be purely managed as SEJ
within the estate, period.”

**There is no limitation of SEJ, and none may be claimed.** Not of its built-in operations, which are one kind
of step (the owner's correction of 2026-12-09, on a capability said to want maths SEJ lacked), and not of
effects. A circuit expresses the step; a declared provider drives the effect. Where something cannot be done
today, the gap is a declaration that has not been written — a dependency, a port, a provider, an operation —
and it is named as that. “SEJ can't express it” is never the reason, wherever the thing in question sits.

**So a capability declared in the estate has no code file behind it.** Every rule it applies — what it accepts,
what it refuses, which of its parts answers, in what order, what counts as done — is in its canonical feature
and the circuit generated from it, selected by revision in the estate. A module that a person wrote and that
the capability's answer depends on is the capability partly living outside the estate, whatever the module is
called and whichever repository holds it.

**What an environment alone can drive is declared, not written.** A browser, a clock, a socket, a file system:
each is a dependency the estate declares, with a port whose operations the declaration names, realized from
that declaration by the language within the runtime kernel's boundary. The operations are the primitives of
the thing itself. Nothing that decides anything belongs among them.

**Ask it at the moment a script is written.** The owner, 2027-01-01: “Every time you create a script, you need
to think ‘Oh, this also needs to be a managed capability!’ Because none of our operational processes should
depend on scripts.” A script is a capability that has not been declared yet. Before writing one, name the
capability it is — then either press that capability, or record the gap as the declaration it needs. A driver
written to reach a screen is the clearest case: opening an address, waiting for the control that says the
screen is up and reading back what it offers is `walk-a-page`, already declared.

**The test, applied to any declared capability:** take away every module a person wrote, keep its feature, its
circuit and its declarations, and ask whether it still says what it does and still refuses what it refuses.
Where the answer is no, name the rules that live in code and the declarations that would hold them. That
naming is the work; a passing fixture over the code does not settle it, because the code is the thing in
question.

**A claim that SEJ cannot express something carries its own evidence.** The
[capability authoring SLA](authoring-sla.md#a-claimed-limitation-of-sej-carries-its-own-evidence)
sets out the six things such a claim establishes, and the twinned verification that qualifies one: two
independent implementations of the same canonical Gherkin, run on the same fixtures, compared case by case.
Without the six the claim is a gap that has not been written, and it is named as the declaration it needs.

**Walk A Page is the first case and is not yet conformant** (`docs/maintenance/walk-a-page-2027-01-01.md`). Its
`walked` step resolves to a host provider whose body, `live-circuit/circuit/kernel/js/walking.js`, holds rules
and not only primitives: what counts as offered, which names a control answers to and in what order they are
tried, and whether a step did what it was asked. Those belong in
`walk-a-page.feature` as scenarios with named outcomes. The browser itself belongs in a declared dependency
and port whose operations are a control found, pressed, typed into, read and photographed, and a wait.

This does not reach the frontend kernel's host providers as such: a converted page of this repository is the
platform's own consumer code, not a declared estate capability. It reaches them wherever a declared
capability's answer depends on one.

## Transform writes the features from the code

Owner's decision, 2026-12-26. Transform's job is to understand legacy code and turn it into an SEJ project.
A legacy project has no features, so Transform never expects, looks for or requires one before it starts.

1. **Read the code.** The imported source is the only thing an engineer has to supply.
2. **Write the Gherkin.** Transform works out what a person can do in the code and writes the canonical features itself.
   It names anything it can't work out, with the reason. It never fills the gap with a stand-in.
3. **Compile and scaffold.** The Gherkin compiler turns each feature into its circuit by rule.
4. **Bind and prove.** Deterministic tools bind the providers, check the cases and account for every step.

A missing feature is work for Transform to do, never a reason to stop. A feature the project already has is evidence
to compare with the code. The [mp3-editor record](../transform-agent/mp3-editor/where-transform-stops/README.md)
shows where the current implementation falls short of this.

## Canonical Gherkin starts every repair

Open the owning project in **Project code** and select its canonical `.feature`
and scenario before changing an operation, binding, fixture, provider or rule.
This includes repairs to Transform itself and to the capabilities that repair it.
For a port without its own scenario, start at the calling scenario.
Reading a failure and stepping through recorded evidence remain available during
diagnosis, even when the feature is missing.

1. **Establish the promise.** Match the feature bytes, digest and scenario revision
   to the selected declaration. Import or restore missing Gherkin first. Keep a
   correct scenario unchanged. If the feature omits or misstates the intended behavior,
   establish the approved Given, When and Then in Project code first. Preserve the
   previous revision and explain the change. Never weaken the promise to fit a failure.
2. **Reproduce the failure.** Link the actual input, expected observable outcome
   and failed operation to that scenario. Keep the failing case as a regression
   fixture. Record which facts came from a retained run and which came from an
   independently reproduced case. Only verified original input can prove a replay.
3. **Repair through the project.** Compile the canonical feature by rule, bind
   declared ports and preserve unrelated operations and fixtures. Build reusable
   repair capabilities as `.sej.json` projects in Project code. A repository script,
   scratch file, chat answer or draft scenario cannot stand in for the project or
   supply a required step outside the IDE.
4. **Prove the repair.** Save and read back the revision. Rerun the failing case,
   the affected consumers and their regression cases. For an estate repair, qualify,
   publish and activate separately under the applicable authority. Check the selected
   revision, then prove both the capability and the original caller on fresh runs.

## Project code provider bindings

The canonical [Project code scenarios](../../live-circuit/circuit/agent/frontend/data/interface/view-project-file.v1.feature)
govern binding, recovery and resume in every project. **Bind providers** resolves
each capability and each estate port the feature calls against its estate declaration.
Persist the provider identity, definition digest and resolved input and terminal result
contracts with the project. The estate declares no input or result contract for a port, so
its binding says so and never supplies one. Bind every provider the estate declares. One it
does not declare stays unbound and is named with that reason. A port runs only inside a
published capability, so a request to one stops before admission. Keep the binding visible in Explorer. A stage flag,
a local cache or a successful lookup cannot establish that the binding was saved.
Confirm the complete edit by independent project readback. A failed or ambiguous
bind must identify the affected provider and preserve the previous selection.
On reopen use the saved contracts. Before admission check the selected revision
and contracts again. Never silently switch providers or call a different revision.

## Deterministic Transform checkpoints

An authorized engineer or agent must be able to reopen **any saved checkpoint**
in a fresh Project code session on another machine, recover the same verified work
and identify the same next operation. No prior conversation, local files, cache,
repository branch tip or repeated model decision may be required.

Retain completed operations and their receipts as the work advances. Save at every
stage boundary and when work stops for a failure, interruption or unresolved choice.
Keep the last acknowledged checkpoint usable if the next save fails.

| Required material | What must survive |
| --- | --- |
| Exact inputs | Project, repository, commit, entry, original and prepared source bytes, assets, generated modules and the ordered changes between revisions. Identical bytes can share one stored object. |
| Executable revision | Canonical features, schemas, fixtures, generated SEJ, module graph, imports, exports, bindings, target profile and the exact compiler, mapping, provider and dependency revisions. |
| Intermediate state | Each stage's inputs, outputs and working state, including partial results, ordered events and any time, randomness or external values that affected the work. |
| Decisions and evidence | Recorded provider requests and answers, model proposals, independent decisions, human choices, run IDs, parent and child call IDs, observations, verified results and effect receipts. |
| Accounting and continuation | Original source ranges and operation identities, replacements and their evidence, each rejected or unassigned item and reason, completed and pending work, dependency order and the first unfinished operation or terminal result. |

Retain the material itself or immutable references that resolve to the exact
bytes for the checkpoint's lifetime. A digest checks content. It cannot recover
missing content. Keep project documents through `project-store` and run evidence
in the identity database. Respect the estate's declaration ownership and check
current access on every read. Keep protected inputs with their authorized owner
and secrets by reference only.

Link each save to its predecessor and expected project revision. Advance the
checkpoint only after a conditional save and independent readback verify the
revision and its referenced material. Preserve the last verified assembly separately.
Opening the project starts no run.

**Recover checkpoint** checks a retained run against the project's exact admission
and the ordered operation receipts. Recovery admits no Transform work. A recovery
plan identifies possible reuse. It proves neither a save nor an execution.
**Resume Transform** is the engineer's instruction to continue. Show the source
run, which results were reused, the next operation and every new provider run.
Record the pending call before admission. After interruption reconcile it with
the original receipt. A terminal refusal is evidence of a call, never a successful
Assembly. An unresolved decision remains visible until the project supplies it.

Restore each invocation at its declared boundary. Keep the whole admission
envelope for a rule that reads it and the exact child request for the receiving
provider. If a proposal already returned a partial answer, verify the original
project, source, provider revisions, ordered receipts and accounting before
using that answer. Report outstanding evidence separately from unfinished calls.
Shared provider declarations must take project-specific decisions and ownership
tables from verified project documents. Embedding a repository, revision or its
decisions in a shared rule cannot establish this invariant.

On an explicit Transform, validate the checkpoint and current dependencies.
Reuse every valid result. Resume the first unfinished operation. If a revision
changed, repeat only the invalidated work and its affected dependants.
Reconcile uncertain effects before any retry.
If a required record is absent, stale, inaccessible or corrupt, name the exact
item and affected work. Preserve valid progress and recover the missing material
before continuing the affected operation. Never silently restart, substitute a
newer input, repeat a committed effect or count unresolved work as complete.

The [authoring acceptance checks](authoring-sla.md#repair-and-resumption-evidence)
define the evidence required to claim either invariant holds.

## Scenario evidence in Project code

Every canonical scenario has a discoverable evidence trail, from its Gherkin
through the compiled SEJ, bindings, fixtures and execution results. Selecting a
scenario in Explorer or choosing **Evidence** beside its title in the feature
editor opens the same Scenario run window, even if hidden. Selection executes
nothing. The window shows what passed, what failed, what remains untested and
the exact evidence behind each. The canonical
[Project code scenarios](../../live-circuit/circuit/agent/frontend/data/interface/view-project-file.v1.feature)
govern it through `scenario-evidence`, `write-scenario-fixture`, `retain-attempt`,
`run-preflight`, `keep-project-evidence`, `verify-provider-stop` and `provider-receipt`.

- A scenario passes only when every fixture it names holds on the current
  revision and at least one ends in a success. A refusal never counts as a pass.
- A missing provider response or a receipt for another result contract stops
  the call before any later step consumes it. A negative fixture must reach
  that call through the kernel and observe the expected step and reason. Its
  evidence proves only the refusal. It supplies no project outcome, coverage
  of a successful path or authority to publish.
- Pressing Run can stop at preflight before a request exists. Keep the unfinished
  steps and unbound providers with the project. Never invent a request or run ID.
  For a submitted request keep a digest of the input and never its values.
- Runs identifies each attempt by scope, stage, reason and project revision.
  Bindings reports only the current revision. An earlier failure remains visible
  in Runs. Only a request for the selected scenario on this revision can change
  its verdict. Project-wide requests remain visible as context.
- While saving, show progress and request a browser warning on unload. Show Saved
  only after reading the changes back from the same project. A failed save
  preserves the edits and offers retry.
- Project code and Explorer read a run's outcome by one rule. The receipt names a
  declared outcome, or its digest matches the retained response that names one.
  A declared failure is named as a failure. Anything else is a failed check, shown
  beside the response.
- Evidence never changes the revision it describes.

## Explorer replay follows the admitted execution

The [Explorer replay scenarios](../../live-circuit/circuit/replay-estate-run.feature)
govern opening and replaying a retained run in both clients. The strip and run
details retain the recorded run status. Keep the root's declared outcome,
each provider's result and any gaps in replay evidence distinct. A missing
mapping cannot turn a completed run into a failure or a failed run into a success.

Use the admitted identity and the run's own execution IDs across every event
page. A provider's graph belongs only to its execution. When the root graph
was omitted, use its own addressed receipts and recorded times against the
scenario bindings. Never claim an absent graph or infer activity from a
declaration. Match each call to its caller and each return to its execution.
Pause and seek show only the evidence reached on the original clock.
Opening, replaying and exporting the record admit no run.

## Architecture components and vocabulary

The product has five architecture components. There are no others.

| Component | Owns | Built and deployed as |
| --- | --- | --- |
| Estate database | Declarations | A cloud database |
| Identity database | Identity, runs and evidence, and a project's documents, kept and read by digest through `project-store` (owner's decision, 2026-12-23; [the invariant](#project-documents-in-identity)). MongoDB is its store for a project's versions, for the contract uses read from them, and for what its owner says of it (owner's decisions, 2026-12-30) | A cloud SQL database, with a MongoDB database for project documents |
| SFX platform, the consumer | The front end: hosted browser, desktop, installed CLI and installer publication | sfx-platform; the browser front end runs on sidefx-web-staging |
| API host | The declared SideFX API handles authentication, admission, transport, results and event streams | sfx-api on Google Kubernetes Engine in staging |
| Runtime kernel, the SDA (scenario-driven architecture) kernel | Execution of admitted mechanics and declared provider profiles in its conformant languages: Node, Python, C# and Java | The GKE API image |

**Flow.** The SFX platform selects an API operation and supplies its input. The API host checks
authority and admits the invocation. The runtime kernel executes the declared capability within
that authority. The API host returns the synchronous result or stream, or a run ID for asynchronous
execution. The platform uses published queries to observe the run and retrieve its result.

**Vocabulary.** A **capability** declares what can be done. A **catalogue entry** identifies a
capability and its revision. An **operation** specifies how a caller can invoke it. An **invocation**
is one use of the capability. Several operations can invoke the same capability. For example,
Publish and Activate both invoke `publish-host-capabilities` with different inputs.

Query and command describe the intent of an operation. A run is a durable asynchronous execution.
The [execution characteristics](#capability-invocation-and-execution-characteristics) apply to every
API operation, including those the coding agent uses.

**The SFX platform depends only on the API host.** It reads and changes estate and identity data only
through what the API projects. Neither it nor anything it deploys holds a database client, connection
string, database credential or data-access library. When it needs something the API does not project,
it asks the API host or the estate owner. It does not reach around the API.

**sfx-dal is legacy technical debt, not a component.** It is a data-access library over the identity
database. Nothing takes a new dependency on it, and it is to be retired.

**Declaration determines language, up to the profile schema boundary** (SDA ADR-0019, "The profile
schema is the architecture boundary"):
- A provider profile names its language. The runtime kernel's generic resolver turns that declaration
  into a provider instance and invocation.
- The runtime kernel runs Node, Python, C# and Java provider profiles, the four languages the deployed image
  delivers (owner's decision, 2026-12-23). A capability that needs one of them declares a provider profile in it.
- A profile in one language that starts another language as an operating-system process is a
  declaration choice. Its failures belong to that declaration; they are not evidence about the
  runtime kernel's languages.

**A dependency is admitted by its declaration and realized by its language** (owner's rule,
2026-12-10; the runtime kernel is a stable surface):
- A library a provider profile needs is a dependency declared in the estate database for its
  language, with its artifacts and their digests (for Python, its wheels). That declaration admits
  it. No list in the runtime kernel's source or image does.
- The language realizes it, as the declarations say. The dependency's declaration names the
  declared realization that loads it (for Python wheels, `cpython-wheel-memory-v1`). A capability that
  needs the library reads the admitted artifacts from the estate database through declared steps.
  It checks each artifact against its declared digest, then loads it in memory inside the runtime
  kernel's process-isolation boundary. Nothing is written to a filesystem and no child process
  starts.
- A dependency is never realized through a runtime kernel change or an image change. An invocation never
  installs a dependency or writes one.
- Adding, upgrading or removing a dependency is an estate variation. It requires no API host or
  runtime kernel implementation change (boundary independence). The next invocation that needs it
  realizes the declaration then admitted.
- A provider whose dependency is not realized fails with a disposition that names the dependency.

**The API host and the SDA runtime kernel are stable surfaces. Every change from now on applies through the catalogue**
(owner's rule, 2026-12-10):
- The API host serves the API capability catalogue. Declare changes to capabilities, operations,
  routes, fixtures and execution steps, including performance fixes. Publish each change and then
  activate its generation from the API catalogue page (`/circuit/api-catalogue`).
- The API host implementation, image, evolution verifier, catalogue query capabilities and other retained
  capabilities stay fixed. The sole exception for a retained declaration is the
  [publication and verification changes](#api-catalogue-change-granularity) to `publish-host-capabilities`
  and its generated integrity pins. All catalogue changes still pass through the same publisher.
- A need that today's declarations can't meet is met by more declarations, in the catalogue or in
  the estate. It is never an API host change or an image release, and never a request to sfx-api
  for host work.
- The same rule applies to the SDA runtime kernel. Use its existing admitted mechanics and declared
  profiles. No product need requires changing its source, image or delivery. Declare dependencies
  in the estate and let the kernel load them at startup.
- A foundation names behavior that declarations provide. Establish it from the relevant declarations,
  fixtures and observed results. Absence of a separate foundation entry in a manifest establishes
  nothing about that behavior. The identity database keeps identity, runs, evidence and a project's documents.
- Report a measured defect in either stable surface separately with its evidence. It is never a
  prerequisite of a declaration.

Vocabulary:
- Use the five component names. *Runtime* means the runtime kernel. *Host* means the API host.
- No other repository, library, workspace or document collection is a component or owns anything.
- A provider profile is a declaration in the estate database, not a component.
- Estate text saying a provider runs "on the host" means the runtime kernel. Correct that text when
  the declaration is next revised.
- Do not use *kernel host*, *execution runtime* or *host runtime*.

### Calling a capability needs no endpoint

The owner, 2027-01-02: “I had already signed in and can run capabilities through the estate without specifying an
endpoint.” Needing a different endpoint is “not the architecture.”

The two clients sign in differently. The owner, 2027-01-02: “The desktop actually prompts for a URL, whereas the CLI
doesn't. Don't conflate the two.”

| | The CLI | The desktop |
| --- | --- | --- |
| Signing in | `sfx login` asks for a username and a password. It asks for no URL. | The sign-in sheet asks for the workspace's URL, a username and a password. |
| Session | Its own. `sfx-api whoami` says whether there is one. | Its own, except on Windows, where it uses the CLI's session store. |
| Calling a capability | By name, with no endpoint. | By name, with no endpoint. |

- **Sign in, then name the capability.** From the CLI: `sfx-api capability observe <capability> --input <input> --json`.
  The estate resolves the declaration, its providers and its credentials.
- **Where the API host runs is a deployment setting.** Deployment guides, measurements and dated evidence may record an
  address, as where something ran. It is never an input to a capability or a choice made to get one to work.
- **A failure is repaired where it is.** Never answer one by passing `--endpoint`, setting `SFX_API_ENDPOINT`, changing
  the desktop's URL, calling another host or asking the person to sign in somewhere else. Name the capability, the run
  and the first step that failed, compare it with a run that worked, and repair that cause.
- **Ask for a CLI sign-in only when there is no CLI session.** `sfx-api whoami`, with no endpoint, answers that. A
  `LOGIN_REQUIRED` that came from naming another endpoint says nothing about the session the person has.
- **Use the installed `sfx-api`, never the copy in this repository.** The copy, `clients/api/sfx-api.mjs`, treats the
  address `sfx login` saves as retired. It answers `LOGIN_REQUIRED` or `WORKSPACE_RETIRED` while the person is signed in.
  The tools here that import it do the same. [That is a fault in the copy](../../clients/api/README.md#the-copy-in-this-repository-picks-another-address),
  never a reason to ask for a sign-in. Never run `login` or `logout` with it: both break the installed CLI's session.
- **A missing credential is stored, never routed around.** When a credential reference doesn't resolve, the person who
  holds the value stores it with `store-credential`.
- **Before calling the command line or the sign-in broken, run a capability known to work:**
  `sfx-api capability observe resolve-equity-market-price-evidence --input MSFT --json`.

The [record of 2 January](../maintenance/mongodb-invocation-2027-01-02.md#what-stops-the-staging-run) shows what breaking
this rule cost: three requests for a sign-in nobody needed, while the real causes were a missing credential reference and
a refused capability.

<a id="reads-and-runs"></a>

### Capability invocation and execution characteristics

**Capability invocation is the invariant.** The SFX platform requests a capability through the API host.
The API host admits the request. The runtime kernel resolves the capability's declaration and executes
its declared graph for the supplied input. One **delivery** is one kernel executing one capability's
graph for one envelope. A step in that graph can invoke another capability.

**Execution characteristics vary by declaration.** The route and capability declarations determine
which combinations the API host supports. The caller selects an available operation and supplies its input.

| Characteristic | Meaning |
| --- | --- |
| Operation intent | A **query** requests information without changing domain state. A **command** requests an authorized action. |
| Execution mode | **Synchronous** execution takes place within the HTTP request. **Asynchronous** execution proceeds on a worker after the API host responds to the admission request. |
| Execution history | **Transient** history leaves no run record, even when the operation changes domain state. **Durable** history records an independently tracked execution, called a **run**, with its own run ID. |
| Result access | The caller receives the result in the HTTP response, consumes a stream, or uses a run ID to retrieve the result after completion. |

#### Supported API operations

| Operation | Request | Execution and response | State and evidence |
| --- | --- | --- | --- |
| Synchronous query (published read) | `GET` on a route declared by the image's bootstrap or the active API catalogue | The request kernel returns the result in the response, either all at once or as a stream. The current bound is 195 seconds. | Leaves declarations, domain data and runs unchanged. Access logging is permitted. |
| Synchronous command (request-path write) | `POST` on a declared route for an action such as opening a session or publishing content | The action completes within the request. The response carries the result. | Applies the declared changes without creating a run. |
| Asynchronous invocation (run) | `POST /sfx/v1/runs` with a declared capability and its input | On admission, the API host returns a run ID. A worker then executes the capability in the language selected by its resolved closure. The current worker bound is 3,600 seconds. | Admission registers the run in the identity database, which retains its admission, start, events, trace, outcome and output. The kernel applies only effects that the steps declare and the execution authority permits. |

Submitting a run is a command. The invoked capability may perform a query. For example, a report
can leave domain data unchanged while the identity database records the run. The run ID confirms
admission. The stored outcome establishes how execution ended.

#### Routing, observation and composition

- **Routing.** A published read requires a declared route. Estate capabilities have no routes.
  A read reaches an estate capability or estate data only through a nested invocation inside a catalogue
  or bootstrap capability. The run submission uses the shared `POST /sfx/v1/runs` endpoint.
  The asynchronous operation has no route of its own. Its target can be any estate, catalogue or
  bootstrap capability, even one with a separate route, unless restricted to the request path.
- **Catalogue generation.** A published read uses the generation resolved for its delivery. A run retains
  the generation resolved at admission through completion.
- **Observation.** Opening, refreshing or selecting a view issues only synchronous queries. A published read never
  admits a run. The SFX platform uses queries to follow a run's live event stream, inspect its state
  and retrieve its outcome and output once completion is stored.
- **Nested invocation.** A step may invoke another capability in the same language or across languages.
  It belongs to the parent execution and has no separate route, run ID or trace. When the parent is
  part of a run, that run's trace records the nested invocation.
- **Fixture execution.** The publisher executes a fixture under the candidate catalogue generation
  as a delivery within the publisher's own run.

#### Measurement

Identify the operation and execution mode for each measurement. Measure a published read from the
request to the last byte of the response, including streamed responses. Measure a run from admission
to stored completion. The admission response ends the submission request. The worker
completes the run separately. Report client time before the request and after the response separately.

The corresponding sfx-api sources are `features/serve-api-request.feature`,
`features/admit-api-run-live.feature`, `features/host-facade.feature` and `sfx-api.config.json`.

## Boundary contracts

### Strategic control rule

Deterministic estate capabilities own workflow state, legal transitions, authority,
argument binding, progress recording and fulfillment checks. System One makes bounded
inference selections among the typed actions admitted by that state. DeepSeek and other
generative models resolve explicitly scoped variability; their outputs are candidates,
not control authority. A fixed transition needs no model call. Every inferred next-action
decision uses the declared System One role and is validated before dispatch.

The [objective-turn control contract](objective-turn-control.md) applies this rule to
the agent loop. Its current free-form generative controller is **open technical debt**,
not an alternative conforming architecture. The estate owns its repair and identity
supplies model/role bindings and evidence through existing contracts. This does not move
lifecycle meaning into the consumer, API host or runtime kernel. Compatible changes to
workflow, action sets, model bindings and recovery remain estate/identity data changes.

### Exchanges

All exchanges carry a contract identity/version, request/correlation identity, relevant revisions
and provenance. Mutations also carry an effect identity, expected revision and authority basis.
Receivers validate against trusted local authority; a displayed action or model assertion is not
authorization. Domain data can be transported and displayed without transferring interpretation
or lifecycle ownership to the transporter.

| Boundary and owner | Admissible payload | Authority and effects | Receiving obligation and evidence |
| --- | --- | --- | --- |
| Estate database → SFX platform through the API host; the estate database owns declarations, the SFX platform owns UX | Versioned presentation/data declarations, artifact identities, available actions, eligibility reasons, observations and recovery dispositions | Authorized queries permit display. A displayed action grants no authority to submit a command | Consumer validates supported primitives, preserves revisions/identity and renders in already mounted client-owned panes. Evidence: declared/supported versions, rendered result or named incompatibility. |
| SFX platform → API host; the API host owns admission | Intent, typed input, attachment references, selected action reference, expected revision, effect/retry identity, review decision | Authenticated actor and independently verified scope authorize only the requested effects | The host authenticates and authorizes the actor, preserves input and correlation identity, and returns the declared response, stream, run ID or named refusal. Client identity fields cannot establish authority. Retain the actor and authority decision, effect receipts for mutations and durable receipts for admission or retention of work. |
| API host → estate database; the estate database's declarations own routing and lifecycle | Published operation reference for an estate invocation, opaque typed input, verified actor/authority context, execution constraints | Only admitted operations and effects within scope | Resolve the declared contract without host branches interpreting domain fields or selecting business workflows. Evidence: operation/revision binding and retained request lineage. |
| Estate database → runtime kernel; the runtime kernel owns execution | Declared execution structure, resolved bindings, inputs/references and effect constraints | Applicable execution authority permits specified effects only | The runtime kernel executes declared mechanics and provider profiles, enforces declared effect constraints and returns receipts. It invents no domain policy or fulfillment. Evidence: resolved revisions, execution testimony, effect identities and receipts. |
| Identity database → API host and runtime kernel; the identity database owns identity | Verified actor/model identities, model roles, grants/relationships, scope, expiry, revocation and conversation ownership | Identity authority establishes these facts; models cannot grant themselves permissions | The API host and runtime kernel enforce scope and validity. Credentials remain in their credential boundary. Evidence: identity revision, authority decision and revocation/expiry readback. |
| Runtime kernel → identity database → SFX platform; the identity database owns runs and evidence | Outcomes, artifacts, effect receipts, checkpoints, failure dispositions and lineage | Testimony establishes observed facts only within its coverage | Retain provenance; distinguish observed, inferred, missing and unverified facts. Evidence: independent readback under original request/run/artifact identities. Exit zero is not fulfillment. |

Missing or incompatible contracts return a named disposition and retained obligation; they do
not trigger bespoke consumer routing. No direct consumer database access or new API host or kernel
implementation is authorized by this specification.

### API catalogue change granularity

For a single addition or revision the publication unit is one capability. The activation and
rollback unit remains a complete, immutable generation. The publisher's declaration may accept
`host-catalog-change.v1` alongside the full replacement form. This exception covers the
publication request, composition, receipt and associated integrity pins. For activation and
rollback it also permits the publisher declaration to discard intermediate data after its last
use, schedule bounded parallel verification and regenerate the corresponding integrity pins.
Keep the operator and ancestry checks, conditional pointer write and full ordered receipts
including failures. This grants no additional write authority or permission to change delivery.

On December 15, 2026 the owner authorized one staging delivery of this reviewed publisher
declaration and its integrity pins. The installed publisher cannot replace itself. The
exception covers neither implementation changes nor any other declaration or kernel.
The catalogue still controls the switch to parallel verification. Publish the pinned helper
as a catalogue capability and activate its generation separately. Publication alone changes no behavior.
Rolling back to a generation without that pin selects individual checks.

Resolve every language under the candidate before starting any fixture. A reviewed catalogue
declaration pinned by digest may check two adjacent selections, or two adjacent independent
fixtures, within one delivery. Both checks must settle before the next delivery. Each fixture
needs evidence of independence at its exact revision. Preserve the original sequence across
every unknown dependency, provider effect, language crossing and unbounded result. Use the
individual path when the candidate lacks the pinned declaration. Join by declared slot in
manifest order. A missing, failed, truncated or mismatched answer prevents activation.

The reviewed `read-host-fixture-dependencies` declaration names each capability revision
by its document digest and lists cases in one-based fixture order within the capability.
Each case declares its prerequisite cases (`after`), shared reads and writes. An empty
triple permits pairing only for a proven local transformation under the limits above.
An omitted case, an unknown revision or a missing dependency declaration uses individual
fixture delivery. A declared prerequisite must exist at its reviewed revision earlier in
the candidate. Missing or reversed prerequisites prevent the pointer write. The publisher
uses the reviewed rules only when the candidate contains the exact dependency declaration.

Both clients use the incremental form when a successful publisher receipt for the verified basis
advertises it. The publisher checks the operator and exact parent, inherits omitted entries in
order, and stores only a supplied document and the complete next manifest. Its receipt binds the
change digest, parent, candidate and actual writes. The client verifies the whole reviewed
candidate independently. An incomplete or mismatched receipt preserves the draft.

The full form still enumerates the entire candidate for older publishers, batches and explicit
removals. Never use a subset with that form or resubmit a refused edit automatically. The
publisher still verifies every candidate capability and fixture on separate activation or rollback.
The pointer may move only from the version checked. See the
[protocol and local verification](../run-circuit-performance/incremental-publication.md).

On December 17, 2026 the owner decided that publication takes any number of capabilities:

> We need to be able to publish one capability at a time. We also need the ability to publish two at a
> time, three at a time, and so forth. The publishing process should not force the entire catalogue to
> be published.

So the exception also covers one request carrying any number of additions, revisions, fixture and route
edits and retirements as one generation, and what that needs of the publisher: the items that the
`exception` list in [publishing.json](../../live-circuit/circuit/api-catalogue/data/publishing.json) names. Those are a key
that makes a retry safe, an index by digest, an activation plan that verifies everything the change
touches and names the evidence it reuses, a rollback that checks kept evidence, and receipts with their
cost. The [capability catalogue contract](capability-catalogue.md) says what each must hold. Until the
active publisher takes a step, the pages hold it as not available. The operator check, separate
activation and rollback, and the conditional pointer write stay. Changing the publisher where the image
keeps it is proven locally first. Each delivery to staging needs the owner's word.

The [capability catalogue design contract](capability-catalogue.md) states the catalogue's intended design and its service
level objectives, bound end to end in [capability-catalogue.v1.json](capability-catalogue.v1.json). The protocol above is
today's. Where it departs from that contract, the departure is a recorded defect, not part of the design. That contract
grants no authority this section does not.

## Invariants, enforcement and evidence

| Invariant | Predicate | Enforcing owner | Required evidence |
| --- | --- | --- | --- |
| Authority containment | Every admitted effect lies within actor authority, scope and applicable revision/policy | Host admission and estate/provider effect boundary | Actor, authority decision, selected operation and effect receipt |
| Consumer compatibility | Required interaction/presentation primitives are supported by published consumer contract versions | Estate declaration selection and consumer validation | Required/supported versions; rendering or named refusal |
| Read purity | Opening, refreshing or selecting a view issues synchronous queries only, admits zero runs and causes zero domain mutations | Consumer dispatch and API read handlers | Read/subscription trace; access logging is permitted |
| Revision coherence | Execution uses the approved basis or a variation expressly allowed by its pinned resolution policy | Estate resolution/admission | Authorized basis, resolved revisions, lineage |
| Durable acknowledgement | An acknowledgement of retained work refers to durable input or work recoverable by identity | Owning estate/identity persistence writer | Independent readback of original request, attachment references and state |
| Retry integrity | Reusing an effect identity cannot silently produce a new effect; uncertain effects reconcile before retry | Estate workflow and effect-owning writer | Existing receipt, idempotency result or reconciliation evidence |
| Transition legality | Each lifecycle transition satisfies declared preconditions, authority and evidence | Estate transition capability | Prior/resulting state and revision, transition identity, authority receipt |
| Fulfillment integrity | Every required criterion has accepted evidence and deliverables are accessible to the intended audience | Estate fulfillment workflow | Criterion-level results and audience-appropriate delivery readback |
| Boundary independence | Compatible estate variation requires no consumer/host/kernel implementation change | Contract qualification and estate acceptance | Estate revisions exercised against application build identities |
| Declared dependency realization | An invocation that requires an admitted dependency can load it in the declared language without changing the runtime kernel or image or writing the dependency | The language's declared realization, from the estate's dependency declarations | A run identifies each artifact read, its verified digest and the provider step in that same run that loaded the dependency in memory. |
| API-only consumer dependency | The SFX platform reaches estate and identity data only through API projections, with no database client, credential or data-access library | SFX platform build and API host admission | SFX platform dependency manifests and deployed configuration free of database access; API receipts for every read and change |
| <a id="project-documents-in-identity"></a>Project documents in identity | A project's documents are a Build project's `build-project` document, its features, SEJ, fixtures and kept layouts, and Transform's documents. The identity database keeps each one by the SHA-256 digest of its UTF-8 bytes, for the signed-in caller, under its project and kind. It writes a document only where none is kept under the same four, reads it back and answers the digest of what it read. The declared catalogue command `project-store` keeps and reads them, and the platform reaches them only through it. The API host's cloud storage bucket holds only the catalogue's objects ([capability catalogue](capability-catalogue.md#terms)), and no project document is kept in cloud storage (owner's decision, 2026-12-23). MongoDB is the identity database's store for project documents (owner's decision, 2026-12-30). Beside a project's own saves, which stay as they are, it keeps each version whole: every file once as its exact bytes, the file list, the version, and one head for each project with what its owner says of it. The estate capabilities `keep-project-version`, `open-project-version` and `arrange-my-projects` keep and read them for the signed-in caller, and the platform reaches them only through those. A file is checked against its digest when it is kept and when it is opened. A head moves only from the version its writer saw. Opening a version gives no authority to run what it holds | `project-store` and the identity database's procedures it runs; the three capabilities and the declared providers they bind | Each answer names the digest the identity database read back from the bytes it holds, under the caller, project and kind asked for |
| Tools are SEJ projects | Every tool that does a step of SideFX's work is a [deterministic SEJ project in Project code](#every-tool-is-an-sej-project-in-project-code), made by rule from its canonical feature. No step, hand-off, fixture value, saved project or declaration depends on a script | Review before the tool is declared in the estate. No automatic check enforces this yet | The project and its revision, its feature, its fixture results, its declaration and the live run that proves it |
| Projection fidelity | The SFX platform shows only API projections and what the user enters. It ships no synthetic, example or fixture data and simulates no execution. Every listed capability can be inspected and invoked through its declared operations, subject to admission. If an input query fails, the user can still enter the input and request invocation | SFX platform build | Shipped client sources free of example, fixture and simulation data; acceptance checks driven by API reads or retained API evidence |
| Circuit identity in Explorer | An SEJ file, an API catalogue capability and an estate declaration are all circuits. Estate membership is never a condition for opening one. The shared console preserves the selected source and, for a run, its admission and nested invocation identities. When the run alone supplies the circuit, it shows the steps and outcomes the run recorded and identifies their source. Missing declarations, conflicting identities and access refusals remain explicit. Opening a circuit admits no run. | SFX platform build | Both clients open the same circuit from the same selection. The retained publisher opens on its own steps even when the only captured graph belongs to a child. A selected run cannot be replaced by the latest run or active document (`console-sources.test.mjs`). |
| One observability surface | A run and its nested invocations are observed in Explorer's capability console, whose estate look draws every capability the run executed. With no capability selected, and none preselected, the console is the estate home: it follows every run the API host's live channel carries, of any capability, and lists runs across the estate from that channel and from the runs the identity database retains, read through the API host. Any listed run, and any run named by its ID, opens on the capability it executed and can be replayed. No second estate, topology or flight workspace runs beside it | SFX platform build | Hosted and desktop routes serve no run view but the console and the capability experience (`/circuit/experience`); `/circuit/estate` is not served; the console opens with no capability, follows and lists runs of every capability, and replays a run opened from the list or by its ID on that run's own capability |
| The capability experience | A run is also shown as the person who asked for it lives it. Every capability it executed stands as the UI component its UI/UX contract describes: an authored contract where one is registered, otherwise one derived from the capability's declaration, each aligned with the capability's contract and scenario circuit. Its steps light on the run's clock, the capability a step hands the work to opens as its own card, and its values appear as their inputs and outcomes arrive on the shared event stream. Timing-only events show progress. The final output supplies fields first published there. One data-driven engine draws it for any capability, at `/circuit/experience` in both clients. Live circuit and Live experience share the mounted objective composer, observer, declaration reads and playback clock. Explicit objective submission in either view requests one OV3 run and follows the returned run ID. Switching views preserves the execution, draft, live cursor, playhead, pause state and speed. A direct Live experience link to a completed run holds the recorded result until the user requests replay. The experience exports its playback against the scenario circuits and the run's evidence. Both pages carry the repair agent's dock, worked out by `live-circuit/circuit/sej/` in memory and never stored, and no panel on them is frozen. Opening, switching, refreshing, exporting and walking the dock submit no runs. Only the two repair approvals in the dock submit a run of `author-capability` | SFX platform build | `/circuit/experience?run=<id>` draws any retained or running run, and `?cap=<id>` any capability's alignment, in both clients. The trail's two views of Explorer, Live circuit and Experience, move between the console and the experience on the same run or capability. Both views support replay, pause, step, seek, speed and return to live. Switching during a run or replay starts no additional run or event stream. An ended run's experience playback export reproduces from its sources and its tie-out holds (`verify-experience-export.mjs`). On both pages the shell bar's Agent button opens the dock on the page's capability, its walk reaches a pattern approved across the estate, and only the two approvals submit a run of `author-capability`. Every panel resizes, hides, comes back and keeps its size |
| Maintenance | The estate's circuits are maintained on one page with three ways in, in both clients. In the estate (`/circuit/maintenance`) draws the circuits a run reached: the run named by `run=<id>`, else the newest run of a capability the estate lists. Ontology review (`/circuit/ontology`) draws the review of the estate's declarations. MCP catalogue (`/circuit/mcp`) draws the estate's MCP tooling. Each is drawn only from the API host's published reads: circuits through `/circuits` and each circuit's scenario and details, the run through its events and graphs, the review from the reviews kept for the person, the MCP catalogue and its registry from the newest outputs of `read-mcp-catalog` and `read-provider-registry`, the model roles from `analysis-read-capability-model-invocation-declaration`'s kept outputs, and the experience preview's figures from the kept run it names. The address holds where the person stands (`open`, `sel`, `check`, `view`). The change set is kept in the tab until the estate commits it. What no published read carries is drawn as not read yet, and an operation the API host does not publish (a trial with staged changes) says it is not available. Opening, switching and choosing issue only synchronous queries and write nothing. Only the person's Run it (a capability as declared, `call-mcp-tool` among them), Run checks and Submit request runs through `POST /sfx/v1/runs`. Submit sends the change set to the estate's governed change, `submit-ontology-change-set`; whether the person may submit, and what is applied, are the estate's to decide, and its answer is drawn in the change set | SFX platform build | Opening any entry point issues only synchronous queries and submits no runs. Every scene of the circuit maintenance design (troubleshoot, compose, ontology, mcp) replays against the page's own step and ends where the design says (`workbench/scenes.test.mjs`). The run, its circuits, the review, the MCP catalogue and its registry, the model roles, the preview's figures and the governed change's answers are projected from retained API evidence (`workbench/run-of.test.mjs`, `run-graphs.test.mjs`, `workbench/review-of.test.mjs`, `workbench/mcp-of.test.mjs`, `workbench/models-of.test.mjs`, `workbench/evidence-of.test.mjs`, `workbench/submission.test.mjs`) |
| The API catalogue | The catalogue the API host serves is maintained at `/circuit/api-catalogue` in both clients, drawn by Maintenance's engine. The receipts of `publish-host-capabilities` supply generation history, newest first. The operator query `GET /sfx/v1/host-catalog/index` lists capabilities and routes at the selected revision. The list cannot authorize publication. The operator query `GET /sfx/v1/host-catalog/active` supplies the complete manifest and documents for verified editing. The remaining whole read on opening a circuit departs from CAT-PAGES. Its host is read from the hosted-execution profile the host publishes and the newest completed `publish-host-capabilities` and `verify-capability-evolution` runs, and its own circuits from what those runs carry, behind the drawn page. Missing reads are shown explicitly. Try it remains unavailable. The tab stages authored declarations, fixtures and routes. Publish requires a complete digest-verified read matching the draft basis. It uses the [publication contract](#api-catalogue-change-granularity) for that basis, preserving untouched documents, fixtures and operations. Only a matching publication receipt clears the submitted draft and selects the candidate. Activation is separate. Opening and selecting issue only synchronous queries. Only the person's Publish, Activate and Roll back actions submit a run of `publish-host-capabilities` through `POST /sfx/v1/runs`. Read again refreshes the list and publisher receipts through synchronous queries and submits no run. A run with no receipt withholds no action: the conditional pointer write keeps a move safe. The publisher checks authority. Below the catalogue, its Engineering row draws six areas: the estate's and the identity database's SQL objects, the infrastructure's configuration, the credential references, the declarations and sfx-api's releases. Each area uses the queries listed in `data/commands.json`. If a query returns a status other than 200, the page identifies the unavailable capability, status and reason. Only the person's Preflight or Plan and Apply actions submit runs of the capabilities named by those steps. Its SQL view, one click from the top bar, works the estate's and the identity database's objects the way SSMS does: Object Explorer is drawn from their inventory reads, and an object's source is read when it is opened. Only F5 submits `execute-estate-sql` with the open or selected SQL. Only the stop button, Alt+Break or closing the running query's tab submits `cancel-estate-sql` with that run's ID. Parse submits no run until `execute-estate-sql` supports parsing without execution. Only Record submits `record-estate-sql-object`. The SQL view keeps only its window layout, on the device. A credential's value is sent only to a capability that a published query identifies as available, and is kept nowhere. Declarations opens Maintenance in the same shell. Below Google Cloud, its Estimate prices today's configuration beside one the person builds, line by line from the bill the page keeps, scaled down beside scaled up; choosing submits no run, and once the active catalogue serves `estimate-gcp-cost` its Google prices are read through `read-gcp-sku-prices`. Its Consumers view draws each product that runs on the catalogue, its use cases and its needs, each need's status read from the active catalogue, the databases' inventories and the estate's catalogue. The **New capability** button creates a catalogue capability, and every route shows its operation. Foundations use catalogue or estate declarations without changing the publisher. The person opens a store in SQL and presses F5 to execute the selection. **Author it** submits a run of `author-capability`. An estate capability invoked by a catalogue capability is authored from its canonical feature spec, which scaffolds its first SEJ: its expressions are typed or pasted and resolved into the circuit, its fixtures run virtually with every provider mocked, each resolved to the kernel that would run it, and it is bound as the provider of the catalogue capability's call step through its port into that step's slot. On the live catalogue it is written, resolved and checked, and staging it is drawn as not available yet. Each catalogue and estate capability carries its feature spec, clicking any part of a circuit reveals that part's piece of the spec beside its SEJ, and every lens and the change set raise where a spec and its SEJ disagree. Its Lifecycle view follows one request through the thirteen stages of a capability's life, its readiness lit only by receipts, its standings read. Its Readiness view asks whether every scene of a consumer's design runs on a change set before it is published: the scenes as acceptance, what they depend on and the composition are worked out in the page from the active catalogue and submit no run, and running the scenes and publishing the set are drawn as not available yet until the catalogue serves them. Its Security tab is the vault: a person adds, grants, rotates and revokes the platform's secrets and reads who used each. A value is typed once into a masked field, goes only in the request that stores it, and is never shown or kept again; everything a model or an agent can read holds only a secret's reference. Only the person's Seal it, Rotate it, Grant it, Revoke it and Run it actions submit runs of the corresponding vault capabilities. Opening a secret submits no run. A field's class (personal or health information) is declared in its schema, and a model step never reads a classified value unredacted. The repair agent's dock is the shell's dock on every view, with Repair across the estate on Consumers and the catalogue's capabilities. Every circuit, strip, reveal, fixture run, finding and repair is drawn by the one SEJ engine (`live-circuit/circuit/sej/`), every step that changes a circuit shows what it did to the SEJ, and every fixture run is resolved through a kernel. | SFX platform build | Opening the page makes published reads only: the catalogue index, retained-run list, each run's output and events, hosted-execution profile and engineering reads. `api-catalogue/publication.test.mjs` checks declaration authoring, preservation and receipt validation. Every scene of the API catalogue maintenance design (including Publishing, the four reader reviews and the Lifecycle scenes) replays against the page's own step and ends where the design says (`api-catalogue/scenes.test.mjs`, `api-catalogue/lifecycle.test.mjs`). No secret's value is held anywhere a model or an agent reads, and no classified input reaches a model unredacted (`api-catalogue/security.test.mjs`). Every source proves itself by a fixture that ends at a success, and every fixture ends as it expects with nothing caught, so a refusal is never a pass (`api-catalogue/authoring.test.mjs`). Every beat reaches the spec of what it touches (`api-catalogue/spec.test.mjs`). The consumer document holds its contract, and every capability the coding agent invokes appears in the consumer document (`api-catalogue/consumer.test.mjs`). Every circuit is `circuitDocOfSej` of its SEJ source, and every step that writes SEJ carries its edits (`api-catalogue/sej.test.mjs`); the engine answers every vector as the kernels' evaluator does (`sej/sej.test.mjs`). The Engineering view's operation table, its contracts, the requests its changes, F5 and Cancel send and each area's and database's absence are held to the estate's capability IDs and the host's answers on every route (`api-catalogue/engineering.test.mjs`). The catalogue projected from retained receipts names every publication and the pointer the newest activation, rollback or read put (`api-catalogue/catalogue-of.test.mjs`); its host and its own circuits are projected from retained runs (`api-catalogue/host-of.test.mjs`, `api-catalogue/run-circuits.test.mjs`) |
| The coding agent | One conversation with SideFX's agent at `/circuit/agent` (a new one) and `/circuit/agent?conversation=<id>`, in both clients; a conversation can be kept in a project, whose page (`/circuit/agent?project=<id>`) holds its source and its circuit group; the person's conversations are the place's list in the shell. Conversations live in the identity database, kept with the person, and API catalogue capabilities manage them. The client keeps nothing of a conversation: each device keeps only its own screen (which lines are open, the anchor, the draft). A line references its run's evidence and never copies it. Opening, switching and reloading issue only three synchronous queries through their declared routes. `list-agent-conversations` and `read-agent-conversation` return responses. `follow-agent-conversations` streams events. None creates a run. A code file or a repository attached is sent through `read-code-into-circuit` or `read-repository-into-circuits`, and every reading, circuit group, code run and proposal a line names is read once, from its run's output, when the line is opened or shown. Capabilities are declared and code is replaced only on the person's word, and the change is written into the repository the code came from. Every capability the agent reads from code begins from the canonical feature spec it writes, and every circuit, strip, reveal, fixture run, finding and repair on the page is drawn by `live-circuit/circuit/sej/`. A click on any part of a circuit shows its piece of the spec beside its SEJ, a capability's fixtures are evaluated on the page with every provider mocked, each resolved to the kernel that would run it (only a kernel execution proves a fixture), and where the spec and the SEJ disagree it is said. The repair agent's dock is on the page, in the shell's panel `agent`, over the capability open in the conversation, with its repairs approved by pattern and across the estate, and every panel resizes. A repair approved on a program not yet declared is sent as the person's own message to its conversation, so the turn writes it at the next revision. A secret the code reads stays a reference, and no fixture holds a real person's data. Only an explicit user action submits a run of `send-agent-message`, `keep-agent-attachment`, `stop-agent-turn`, `resume-agent-turn` or `withdraw-agent-message` through `POST /sfx/v1/runs` with the complete request. A capability the catalogue does not publish is drawn as not available yet, with what follows, and a message not sent stays in the composer | SFX platform build; the capabilities, their contracts and conversation storage are the API host's and the identity database's | Opening the page issues only the three queries. Every answer is held to the page's contract for it, and every projection to the view contract (`agent/agent.test.mjs`); the adapter passes only a conversation's ID and the stream's cursor (`agent/agent.test.mjs`). The design's scenes, replayed against the page's step, hold the facts the design pins at every beat, and each beat's SEJ edits (`agent/scenes.test.mjs`); every spec, reveal, fixture run, finding and strip the scenes open is the shared engine's, and every fixture run is resolved to a kernel, each call with its resolution (`agent/spec.test.mjs`); every repair, proof and pattern the dock draws is the shared engine's (`agent/repairs.test.mjs`) |
| SideFX Foundry | An organization connected through a token kept in the vault, named only by its reference; its repositories in lanes by language; a repository read at the commit the person names, or at the head the source answers; every file of a repository placed in one area; a file pressed in the explorer opened in the editor as itself, its text read by a published read at the commit its listing was read at, and a file whose text is not read said to be so, never shown with another file's lines; each way in a circuit bound to the capability it reaches; a method written as SEJ by rule from its syntax tree, every form credited to its rule, a plain read or the model; the original, the circuit and the SEJ as one selection; the method's responsibilities written as modules at a boundary with revisions, merges and splits decided on their ties; every case from the repository's tests and its branches run on the original in isolation and on the circuit through its kernel; a difference mended in the rules; the replacement authorized by the person once every case holds, the method's head kept and the composition pinned by digest. Foundry is an IDE, so it holds the same experience contracts as Project code (Build, Arrange and the editor's scenarios), drawn by the same shared modules and data, and keeps no IDE experience of its own. | SFX platform build and published catalogue declarations | Inspect the selected commit and case revisions after reload. Switching files changes the editor, its tab, the explorer's selection and the sidebar together; a file's text is taken only when its digest holds. Compare the original and each writing on identical cases, including external effects. An unanswered call stays unverified. Only a successful current build may launch. Viewing and replaying retained observations submit no runs. A source grant never authorizes a task or replacement. |
| Formal verification | Two views of Explorer for any capability: Verify, its circuit with every obligation it carries tied on the parts it concerns, derived by rule from its SEJ or declared as a property, each discharged by a method run through the kernels (decide, every fixture, every point, a prover, every kernel, every interleaving, the trace, each invocation, the business's records) and standing at what that method may claim, never one score; each result kept by digest and stale when what it covers changes; a counterexample made a fixture, run downstream and kept; every repair an SEJ edit, before beside after; and Ledger, every capability by altitude. Every scene ends on what it saves. Verification is the shared engine's: every circuit a page lets a person inspect carries it in place, beside its fixtures, and opening it admits no run. Its gain in turning code into SEJ and in repairing the estate's circuits is proved by measurement on retained real work, before and with verification, never by a simulated saving. |
| Repository transformation | An engineer presses six verbs in Project code, and the coding agent does the work behind each. Build makes software of any kind (a CLI, a UI, an API or an agent, Transform's own agent included) from a new SEJ project: the circuit scaffolded from its canonical feature by the Gherkin compiler and kept in step with every change to it, completed and bound in SEJ the engineer sees before and after, every input the contracts admit covered by an outcome by rule, every fixture run through its kernels, a caught one debugged and repaired, and the software assembled only when every fixture holds and every input reaches an outcome; what was built stays built until it is assembled again, and no model writes any of it. Reopening a project whose files still match its assembled manifest makes Run available immediately. Only pressing Run starts the entry. For a page, Live preview runs the saved SEJ on the frontend kernel in a sandboxed frame, without replaying fixtures or their answers. A page draws through its bound view provider or waits for the user to submit its input. A page consumes the project's own binding under [Project code independence](#project-code-independence). Circuit view follows that same run from input through each provider call and return. Only the outcome reached by the kernel lights the result. Every window of the workspace is the engineer's to arrange as Visual Studio Professional arranges its windows: resized, flipped, docked, tabbed, floated, folded, hidden and maximized, each mode's arrangement kept by digest under a name and applied again, and no window under its least size. Edit writes a built circuit in a language the engineer uses, by a language profile and never a model, reads one edited expression back into SEJ or refuses it at its range, replays it on every fixture with the answers its providers recorded, compares the language's value with the kernel's, and applies it only when every fixture holds and both agree on the current revision. Transform converts the project and comes back as canonical features and monotonic scenario circuits, every step accounted for and only a choice no case can decide brought back once; with no choice open and steps left unplaced it answers UNTRANSFORMED, naming each step. Verify runs every case of every scenario through its kernel to the outcome it declares, failures included, and the deciding rule on its fixtures in either order of declarations. Publish, on the engineer's one approval, declares the features through the API capability catalogue, retains each identity, and keeps the features and their circuits by digest in the identity database through `project-store`; a revision that only moves code keeps only its binding. Execute accepts project input, editable computational fixtures or a complete integrated set. Watch application or terminal effects alongside the active calls, then inspect the expected and observed result of any case. Debug follows a failure through its source and verifies a reviewed fix on a working revision. Explorer tracks selections beside the editor and circuit views. Assembly shows the same circuits at OA2 with every scenario and declared member the ontology's canonical chip, every call a typed connection, and a run an overlay that lights paths with counts and outcomes on a stable topology. Granularity is a drill-down on the chip's own parts (OA3 to OA6, then OA8, an operation's provider and kernel), never into a function's own mechanic circuit; the six facets light the parts they govern. Any part of a verified circuit opens the original lines it came from at the imported commit, with a review link, and a range whose content can't be proven is marked unavailable. Evidence is kept by the revision's digest and never relabelled. Every scene ends on what it saves. Every scene of the service (`repository-transformation`) has one canonical feature, each beat is one of its scenarios, its caption written from it with its providers named, and each clause shown on the screen. Every consumer of the service, the agent and its models included, holds a consumer contract. Every IDE in the application holds the same experience contracts as Project code (Build, Arrange, Edit and the editor's scenarios), drawn by the same shared modules and data. | SFX platform build; the resolver, declaring, binding and retaining are the catalogue's, as are keeping a project's documents, compiling Gherkin, binding ports, covering a circuit's inputs, assembling software, keeping layouts, and projecting, reading, verifying and applying a circuit's expressions in a language | The eight scenes, replayed against Project code (agent/frontend/resolution.test.mjs); every case and the resolver's fixtures each reaching their outcome, twins alike; each scene is done against staging by the owner (Live verification) |
| The engineer's own language | An engineer who works in Java, C#, Node or Python starts a project in that language in Project code, and calls what the estate already does from their own code. Nine scenes hold it, one canonical feature each ([the guide](../frontend-kernel/own-language.md)). What they type is never lost, and only what they save is kept in the project. A capability is named by its identity, version and revision by digest. Every line written into their code comes from a rule of that language, is shown before it is written, and is undone whole. None is written while a dependency is missing or the project lacks the authority, which only its owner grants. A rule of theirs is read by the language's profile, never a model, and what can't be read is named where it stands. It is published only on a comparison that holds for that exact revision. A live run and a publication are each approved apart by the signed-in engineer for one exact revision, and an agent, a walkthrough or a recording can approve neither. A walkthrough presses only what the engineer approved, and a recording holds no classified value. Until the provider behind a step is served, the page names it and shows nothing in its place. |
| Frontend kernel | The console's own files run as SEJ on the frontend kernel, node-page: the Node kernel's law hosted in the page, with sixteen host providers for what only a browser can do, each resolved by its profile and held to its contracts. The frontend kernel is part of the SFX platform and is not the runtime kernel: it follows the SDA kernel's Node law by design, and never runs on, asks anything of or changes the SDA kernel. A file's mechanics are detected by rule in its syntax tree by the estate's Node mapping authority, and its writing rules write the SEJ at a named revision. Each form is credited as written to its rule, the plain read or the model. No SEJ is written by hand. The model only names outcomes, types inputs, writes spec sentences, declares crash-only failures and reads nodes no rule writes. To write a spec's sentences and type its inputs it reads the lines each source was written from, with their comment (the owner's decision, 2026-12-13), and never an example, a value a run carried or a line that could hold a credential. Its words change nothing the rules wrote. A parity difference requires a revision of the rules. A file leaves only when parity in a real browser holds on every example and its fixtures reach every outcome through the kernel. Each migration adds one adjacent `<name>.sej.json` containing the verified writing, source digests, caller boundary and proof, and moves the original byte for byte under `retirement/` at its relative path. No other tracked change belongs to that migration. The shared loader preserves existing imports in both clients. Every document holds the repository's SEJ schema (`.sej.schema.json`): the asset resolver seals no document the schema refuses, and the boot runs only what was sealed. Every document opens in the Frontend kernel view as an inspectable circuit, checked there by the code the boot checks it with, each source verified on its own circuit and every part showing who wrote it beside the lines of the original it read. Inspection reads the retained source, writing and trace by revision. Show the limits of line-only credit. Keep inferred responsibilities and reviewed labels separate from executable forms. A comparison refers to a specific case and visit of the same revision pair. Opening a review admits no run. A converted file is read as its modules, only coherent circuits are drawn, and an accepted merge is written by the authority at the module's next boundary revision, never by hand: a decision alone changes nothing. Qualify changes to shared support separately. Every file is converted in use-case order, approved by pattern. A project is written in the IDE (Frontend kernel › Project) as a draft and runs only as a revision: every edit, the person's or the agent's, is a line of its conversation; its source, circuit and preview are linked; the preview is pinned to the revision run and runs only that revision's SEJ on node-page in a frame of its own, never the project's code; a press is traced to the line that drew it; and a live run is admitted for one revision. Project code opens on the imported repository with Transform as its one command, and after Transform on the project's scenarios ([contract-driven verification](#contract-driven-verification); the *Repository transformation* row): the circuit assembly, every scenario the canonical chip drilled down by its parts, never a function's own circuit. Opening, refreshing or selecting starts nothing. The scenarios are kept as a project edit beside the draft, never in its digest, and each binding is resolved against the revision before it is drawn. The engineer asks the coding agent to Transform the project, and it runs `propose-project-scenarios` within that turn: each public action is observed on its cases and answered by the resolver (`resolve-scenario-obligation`) run by rule through the kernel on the action's facts and the obligations declared in scope, at an explicit disposition, never a score. The agent supplies the bindings in scope. For a behavior no declaration explains, the model selects and justifies a default among competing responsibilities and the agent drafts it only after independent confirmation by the resolver; only Publish declares it, through the catalogue's authoring. Every step is accounted for. A model also words labels once identity, boundaries and bindings are fixed; it caps nothing, and with wording off the meaning's digest is the same. Each bound range holds by its content, and each operation's dependency is what its binding declares. Only a choice no case can decide comes back to the engineer, once, and a published or chosen identity is retained. Each outcome variant is proven by a fixture that runs the revision's SEJ on node-page in a frame the person can see, and the shared verifier decides each result from what the fixture observed | SFX platform build; the reading is the estate's (read-code-into-circuit, node-syntax-mappings); the kernel runs in the page | The eighteen conversion, document, IDE and inspection scenes, replay against the page (agent/frontend/scenes.test.mjs); a boundary writing holds only an accepted merge, its sites the same code and every other step keeping its name (agent/frontend/decomposition.test.mjs); every document standing in the build loads with its seven checks holding (kernel/contracts.test.mjs); parity and fixtures hold for every converted file; each scene is done against staging by the owner (Live verification) |
| Run analysis | Every run the platform kept, read the way an engineer reads a database, at `/circuit/run-analysis` in both clients: every grain listed from the whole identity database with exact counts, a run on its circuit with its evidence down to a source row, a claim held to its rows, SQL with sessions, transactions, plans and an agent whose drafts a harness checks, runs started, forked and recovered, analysis and comparison, and investigations and evidence packages kept and reproduced. It queries data only through declared routes, submits runs only on the person's instruction, asks no model what happened, and draws its runs and evidence with the same drawing and evidence model as Explorer and Maintenance, and its SQL with the API catalogue's one workspace. Every circuit it draws reveals a clicked part's feature spec beside its SEJ and raises the spec's findings, a fork's binding is shown as an SEJ edit and run on a synthetic fixture with every provider mocked and every call resolved through a kernel before it is admitted, the repair agent's dock is on every view, all with the shared SEJ engine (`live-circuit/circuit/sej/`), and no panel is frozen | SFX platform build; its queries, commands, stores and kernel records are the API host's, the identity database's and the kernel's | The design's seven scenes replay against the page's step (`run-analysis/scenes.test.mjs`), and each is done against the real database by the owner (Live verification) |
| One shell | Both clients draw every page inside one shell, from one contracted navigation document (`live-circuit/circuit/shell/data/navigation.json`) with one set of block types: the bar, the rail of places (`run-analysis` among them), the sections or a place's list, the trail (Back, Forward, where the page stands, a place's views, Reload and Copy link), the status bar, the palette and the sign-in sheet. Agent in the bar (Ctrl J) opens the repair agent's dock: the shell's panel `agent` beside the page, on every place, kept open as the person moves between places. Every page draws circuits, strips, reveals, fixture runs, findings and repairs with the one SEJ engine (`live-circuit/circuit/sej/`), and its dock through its own adapter of the engine's dock; a page that hands the dock nothing has it say so. No panel is frozen: the rail, the list beside it, the dock and every panel a page declares can be resized by its edge, hidden and brought back, and keep their size, and a redraw never removes, reuses or moves a panel's handle. A page draws no bar or section panel of its own. Each page has one address, served at it in both clients. Every place draws the same body in both clients, from one source; no client sends a person to the other to use a place, a place that needs no session opens signed out in both, and each carries files and tabs as its shell document says (the owner's decision, 2026-12-18). The desktop opens each page in its own window and adds only what its shell document names: its application menu, `sfx://` links, a window title that follows the page and a theme kept across launches. Over a page that needs a session the sign-in sheet stands until one is verified, and the page beneath takes no input | SFX platform build | Every shell fact is marked (`data-pp-*`) and recorded for each app under the observed contract (`tools/live-circuit/parity-record.mjs`, `docs/app-parity/observed/`). The frontend image build and the desktop's offline verify fail when a cell does not hold (`shell-parity.test.mjs`: six pages, 210 cells an app, the dock's row among them). No shell document names a place it does not draw, and the place page draws Projects, Providers, Build and Services from one module in both clients (`shell.test.mjs`, `desktop/test/frame.test.mjs`) |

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

## Contract-driven verification

The canonical specification defines the required behavior. Schemas and declarations
define admissible forms, operations and boundaries. Verification needs independent
evidence for each claimed behavior. Fixtures are one way to supply controlled data
and retain regressions. Their order of creation confers no authority.

For a JavaScript to SEJ conversion, compare the exact original and candidate with the
same dependency revisions, initial conditions and ordered inputs. Check the observable
results, errors, state changes and ordered effects. Account for observable distinctions
that JSON loses. Record the scope, differences and missing coverage separately. A
structural success can guide another reading. It cannot certify a behavioral repair.
Recheck affected comparisons when the source, declaration, binding, provider or
contract changes. Differences or missing required evidence prevent replacement.
Browser parity, outcome coverage and the owner's approval still govern migration.

A scenario is one obligation: one Input, one Event and one Outcome with its variants.
The Event owns the operations that discharge it. The execution's granularity never sets
the scenario's granularity. A refactor that keeps the promise keeps the scenario. Only
its bindings to steps are checked again. A kernel outcome such as `RETURNED` shows that
a circuit completed. It never shows which variant the obligation reached. Each variant
is shown by what can be observed, under the verifier's claim rules. A refusal or a
declared failure is evidence, never a pass. Inferred scenarios stay proposed until the
person accepts them. Project code applies this rule as written in
[project scenarios](../frontend-kernel/project-scenarios.md).

## Canonical request and feature lifecycle

This lifecycle governs retained requests for work. A synchronous query to view that work creates
no new request in this lifecycle. A workflow route selects how the estate fulfills a request and
is distinct from the HTTP route used to invoke a capability.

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
