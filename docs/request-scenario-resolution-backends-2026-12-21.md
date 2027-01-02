# Repository transformation needs, 2026-12-21

Dated request, revised twice on 2026-12-22; the second revision adds `flow-contracts` and each scene's own request and
outcome contract (decision 23 of the plan). Revised on 2026-12-23 for the design's thirty-one needs (decision 11 of the plan):
`store`, and Build's, Arrange's and Edit's (`compile`, `bind-port`, `cover`, `assemble`, `arrange-windows`, `keep-layout`,
`project-expression`, `read-expression`, `verify-projection` and `apply-edit`). Revised again on 2026-12-23 for the owner's
decision that a project's documents are kept and read by digest in the identity database: `store` is met by the declared
catalogue command `project-store`, and nothing of a project is kept in cloud storage. Revised again on 2026-12-23 for the
design's thirty-five needs: Prove's `admit-program` and `compare-kernels`, and the fixture and adapter generators
(`generate-fixtures`, `generate-adapters`) of the design's 1e3cfd13. Revised on 2027-01-01 for the thirteen of
[working in your own language](frontend-kernel/own-language.md). The [product contract](sla/product-contract.md) governs (*Repository transformation*),
under the [governing principle](scenario-driven-architecture.md). Every need below is met by a capability declared, published
and activated from the API catalogue page, or by sfx-platform's own agent, models, commands, reader, page kernel, modules or
contract. Nothing here asks for a change to the API host, the SDA runtime kernel or their images. The
[Project code guide](frontend-kernel/project-scenarios.md) says what Project code does with each, and the
[frontend kernel record](frontend-kernel/README.md#repository-transformation-adopted-december-22) tracks what is served and
what has been verified.

An engineer presses six verbs in Project code (`/circuit/agent?frontend=project&project=<id>`): Build, Transform, Verify,
Publish, Execute and Debug, arranges every window of the workspace, and edits a built circuit in a language. The coding agent
does the work behind each. An engineer who starts in Java, C#, Node or Python works through nine more scenes (`start`, `discover`,
`integrate`, `run`, `contribute`, `release`, `reuse`, `direct` and `record`). The nine scenes (`build`, `arrange`, `language`, `prove`, `transform`, `verify`, `publish`,
`execute` and `debug`) are the acceptance, one canonical feature each, and every consumer of the service `repository-transformation`
holds a consumer contract. The scenes replay against the page from the kept evidence until each need below is served.

The API catalogue's consumer `live-circuit/circuit/api-catalogue/data/consumers/scenario-resolution.json`, written with the
views, links each need to its use cases and beats. A requirement stays open until independently evidenced. It cannot publish
or activate a declaration.

## The names

*Met by* is the id a need is declared, published, bound and asked for under, everywhere. The coverage gate holds this table
to it. A name is no authority to run, publish, activate or change anything.

| Need | Met by | Served by | What it is |
|---|---|---|---|
| `agent` | `transformation-agent` | sfx-platform | The engineer's agent: Transform, Verify and Publish run in the agent loop under the engineer's authorization, each turn ending on its scene's outcome as its producer wrote it, classified values redacted and never refused, only a choice no case can decide brought back |
| `models` | `inference-model` and `wording-model` | sfx-platform | The inference model chooses one default and justifies it with case evidence. The wording model labels settled scenarios. Neither can authorize a draft or publish it |
| `resolve-by-rule` | `propose-project-scenarios` | sfx-platform | The coding agent's command, run within Transform: derive, observe, bind, resolve, infer, account, word and answer, the rule deciding every disposition and nothing capping the scenarios |
| `resolver` | `resolve-scenario-obligation` | API capability catalogue | The resolver as a versioned capability, written as SEJ, published by digest, run by the kernel and proven by its fixtures |
| `declare` | `declare-feature-obligation` | API capability catalogue | An obligation declared in its six facets, its feature spec linked by identity, stored by the estate as given; a feature the agent drafted is declared this way when the engineer publishes |
| `bind` | `bind-feature-obligation` | API capability catalogue | A declared obligation bound to a project from a revision on: its request, and each operation's ranges by the digest of their content, the capability it invokes or its adapter, and its guard |
| `retain` | `retain-scenario-identity` | API capability catalogue | The engineer's one choice kept by project, action and revision, read by the resolver as accepted, its answer naming the scenarios document with the identity in it; a published identity is its declaration |
| `facts` | `read-code-into-circuit` | sfx-platform | Every file of the commit read, with no cap on files, characters or languages, and each public action's facts beside the SEJ in `project-facts.v1`: its trigger, what it reaches, its effects and reads, whether its inventory is complete, and each circuit's original lines |
| `observe` | `bound-kernel` | sfx-platform | Select the kernel by the project binding. Record the setup, the probe before, the event and the probe after apart in `project-observations.v1`, read only at their revision's own digest. The drawing example uses `node-page` |
| `binding-content` | `scenarios-js` | sfx-platform | `live-circuit/circuit/agent/js/scenarios.js`: each range found by its content, never by a name or a position, a moved range followed, every step traced to a responsibility before Transform completes, and each selected component's original lines answered at the imported commit (`component-source.v1`) |
| `flow-contracts` | `flow-contract-schemas` | sfx-platform | Every contract a consumer names, as a JSON Schema in `frontend/contracts/flow`, one per id, each held where its value is produced and consumed; each scene's request exactly its feature's input and its outcome exactly its feature's outcomes |
| `digests` | `project-scenarios-schema` | sfx-platform | `project-scenarios.schema.json` with the semantic and binding digests, the declared members, coverage and each unassigned range's kind |
| `verify` | `verify-scenario` | sfx-platform | `sej/js/verify-scenario.js`: each case on a scenario's circuit run through its kernel, reaching the outcome it declares, failures included; one that misses it fails |
| `publish` | `publish-project-scenarios` | sfx-platform | The coding agent's command for Publish, on `scenario-publication-request.v1`: on the engineer's one approval, given by the signed-in engineer, each drafted feature declared, and the features, circuits and fixture sets kept through `project-store` only where absent, read back and receipted, or `UNPUBLISHED` with its reason; a revision whose meaning is unchanged stores only its binding |
| `execute` | `run-scenario-circuit` | sfx-platform | Execute project input or isolated fixtures through the integrated circuit's bound kernels. Stream provider visits with the corresponding UI or terminal events. Keep every case and its comparison, including failures |
| `store` | `project-store` | API capability catalogue | The identity database: every document of the experience kept by digest for the signed-in caller under its project and kind, addressed `projects/{project}/{kind}/{digest}.json`, written only where absent, read back by digest, each held to its kind's contract where written and read. Its steps run the identity database's procedures (`docs/coding-agent/project-store/identity.sql`) through `sql-database-reader`. Published by digest, proven by fixtures |
| `project-files` | `sej-editor` | sfx-platform | Resolve project paths, source spans, completions, working digests and kernel frames through the same scenario and invocation identities |
| `assembly` | `console-layout-js` | sfx-platform | `live-circuit/circuit/console-layout.js`: the assembly of a project's chips on the estate grid, its declared calls as typed connections and its band of what is left to decide, arranged apart from any run |
| `canonical-chip` | `ide-js` | sfx-platform | `live-circuit/circuit/agent/js/ide.js`: every scenario drawn as the ontology's chip, drilled down by its parts (OA3 to OA6, then OA8) and never into a mechanic circuit, the facets lighting what they govern, any part pressed showing its responsibility, SEJ and original lines beside the case's result, the next verb on it |
| `declared-calls` | `scenarios-sej-js` | sfx-platform | The scenario's SEJ written from each operation's declared ranges, call, adapter and guard, never from its position |
| `compile` | `compile-gherkin` | API capability catalogue | The Gherkin compiler, by rule: a canonical feature validated as it is typed and refused at the first line it can't read (a table row not closed or short of its table's cells, a scenario naming a provider no row declares); its circuit written in SEJ (the input as the given, a step for each provider row in order with the fields it takes, an outcome for each it declares, every open expression marked); and on every change that SEJ updated in place, every expression already written kept, so the feature and its SEJ never drift. While the feature is refused the SEJ stays as it last compiled. Published by digest, proven by fixtures |
| `bind-port` | `bind-provider-port` | API capability catalogue | A provider bound by its port: the request and answer contracts of the capability that carries it out, named by reference, under the kernel its profile names, else the run's kernel through the generic capability invocation |
| `cover` | `verify-circuit-coverage` | API capability catalogue | The coverage verifier, by rule: every outcome's condition tried at each boundary value its inputs' contracts admit (each constant and enumerated value, both values of a boolean, either side of each compared number within its bounds), each input no outcome reaches named with what each condition answered there, and each input no contract bounds, in `circuit-coverage.v1` naming the circuit by its digest. Published by digest, proven by fixtures |
| `assemble` | `assemble-software` | API capability catalogue | The built software's entry its interface declares (a command, a page, an endpoint or an agent's turn), taking the feature's input contract and answering its outcome contract, and `software-manifest.v1` naming every feature, circuit, binding and fixture by digest with the kernel over each provider, each kept through `project-store`; `software-build-result.v1` is BUILT only when every fixture reaches its outcome and every input an outcome on those digests, and a change after it leaves the last build as it was and the project unbuilt |
| `trace-overlay` | `invocation-join` | sfx-platform | A fixture's or an executed run joined to the assembly by run, revision, parent visit and operation, each mismatch reported apart, drawn as an overlay, and an executed run's application or terminal output shown beside its circuit, tied to the same run |
| `arrange-windows` | `workspace-layout-js` | sfx-platform | Every window of Project code arranged as Visual Studio Professional arranges its windows, by the shared engine's `sej/js/windows.js` from `windows.json`: splits resized and flipped, windows docked by the guides, tabbed, floated, folded to an edge, hidden, maximized and brought back, sources opened in new document groups, each mode keeping its own arrangement, nothing ever under its least size |
| `keep-layout` | `keep-workspace-layout` | API capability catalogue | A named window layout kept by the digest of its arrangement, `workspace-layout.v1`, written only where absent, read back and applied by its name or its key; never a file, a buffer or a digest of the project |
| `project-expression` | `project-sej-expression` | API capability catalogue | An SEJ circuit written in a language by its profile's forms, with a map from each written range to the SEJ pointer it stands for, so a selected expression highlights its range and a range pressed names its pointer, in `expression-projection.v1`, the source kept by digest; a language is a profile under the language-profile contract, read by its digest, never code of its own. Published by digest, proven by fixtures |
| `read-expression` | `read-expression-into-sej` | API capability catalogue | One expression written in a profile's language read back into SEJ by the same forms that wrote it, parsed and typed against the circuit's steps and their answer contracts: one SEJ edit, unchanged where it reads back to the SEJ it came from, or refused at the range it can't read with why (a call outside the profile, a step the feature doesn't declare, an answer no earlier step gives, a member its contract lacks, a type, a chained comparison), in `expression-change.v1`. Published by digest, proven by fixtures |
| `verify-projection` | `verify-expression-projection` | API capability catalogue | A changed expression worked out by the language's own rules (its integer width and its division) beside the kernel's SEJ on every fixture's input, the first pointer, deepest first, where the two answer differently named with both values, in `expression-verification.v1` with each fixture's outcome from the scenario runner's replay. Published by digest, proven by fixtures |
| `apply-edit` | `apply-circuit-edit` | API capability catalogue | An accepted expression change applied to the working revision only when its verification holds on the revision it started from, every fixture reaching its outcome and both evaluations agreeing; else refused naming the failing fixture and pointer, or both revision digests when the revision moved on; a discarded draft leaves the circuit as it was. Its answer is `circuit-language-edit-result.v1`, naming every document by digest. Published by digest, proven by fixtures |
| `admit-program` | `admit-sej-program` | sfx-platform | Each circuit admitted as one SEJ program by each runtime kernel's own program contract, as the kernel loads it: every condition and expression a transformation named by where it comes from, the program, the contract and the profile named by digest, and an operator the profile leaves out refused at its pointer with its code before anything runs. Proven by fixtures on every kernel |
| `compare-kernels` | `compare-kernel-runs` | sfx-platform | Every fixture's run compared across every kernel named, and each language's compiled projection beside its kernel: outcome, answer, each step's values and the database rows, the first pointer where one parts named with its value beside the others'. The proof of the revision is PROVEN only when every kernel, every projection and every end-to-end case agrees, counting what it handled. Proven by fixtures |
| `generate-fixtures` | `generate-fixtures` | API capability catalogue | The fixture generator, by rule: each value a decision reads tried at its boundaries (the coverage verifier's, either side of every value a seed row holds, each key the seed rows hold and the least key its pattern admits that none holds), each input run for real against a fresh database or on the answers its providers recorded, and for each path the run nearest its boundaries kept with every answer recorded, in `fixture-generation.v1` naming the circuit by its digest; a caught run is counted, never kept. Build offers no typed fixture of its own: on a project whose providers have recorded no answers, Generate fixtures waits on this need. Published by digest, proven by fixtures |
| `generate-adapters` | `generate-adapters` | API capability catalogue | The adapter generator, by rule: a port written in every kernel's language from the engineer's recipe (`adapter-recipe.v1`), the port's contracts, the database's schema and each language's adapter rules by revision, every line credited to its rule, in `adapter-generation.v1`; a finding names its pointer and writes nothing, and a difference the kernels find is mended by a rule revision that writes every port it touches again. Published by digest, proven by fixtures |
| `native-workspace` | `native-project-js` | sfx-platform | The code workspace in Project code: editors for Java, C#, Node and Python source beside the circuit in focus, with a finder, a binding preview, cases, a walkthrough and a recording as tool windows, each action on a stable hook. It holds every unsaved edit across projects and marks each projection read-only |
| `native-projects` | `open-native-project` | API capability catalogue | Open a repository’s project by id and language, and write a new one from a template for Java, C#, Node and Python, each template a document under its contract and proven by building what it writes. Answers native-project-result.v1. Published by digest, proven by fixtures |
| `language-services` | `resolve-language-service` | sfx-platform | A language service for Java, C#, Node and Python, each run where the project’s files are and read through one contract (native-source-context.v1): namespace, imports, dependencies and the definition behind a symbol, over files with unsaved edits |
| `capability-finder` | `find-capability` | sfx-platform | Search for a capability by plain words over four sources in one answer: this project’s own circuits, the projects the engineer may read, the published catalogue and the estate’s declarations. Each match carries its identity, its revision by digest, its contract and what it calls (found-capabilities.v1). A source that can’t be read is named, never dropped. The page runs the circuit over published reads, and it starts no run |
| `typed-bindings` | `generate-capability-binding` | sfx-platform | Write a capability’s typed call into a Java, C#, Node or Python project by rule, each language’s rules a document by revision. It answers every line with its rule, every finding, and nothing on a second run (generated-binding.v1). The page runs the circuit. The client it writes stands in the project, holds no credential and sends the run through the existing admission |
| `native-builds` | `build-native-project` | sfx-platform | Build a Java, C#, Node or Python project in isolation on its own toolchain by version and answer native-build.v1 by the digest of its files, each error at its file and line |
| `live-run-approval` | `admit-capability-run` | sfx-platform | A live run asked for from native code goes through the run admission that exists today (POST /runs), with the engineer’s approval naming its exact revision, input and authority. No new operation is needed: the client library sends the same admission |
| `rule-reader` | `read-native-rule` | API capability catalogue | Read a method’s branches into SEJ by the language’s profile, the one that reads an edited projection back. It answers each condition at its line and pointer, each range it can’t read and every statement that stays (rule-reading.v1). Published by digest, proven by fixtures |
| `native-comparison` | `compare-native-results` | API capability catalogue | Run the engineer’s compiled method and its circuit side by side on every case and at every boundary of every condition, and answer native-comparison.v1 naming both by digest and the first condition they part at. Published by digest, proven by fixtures |
| `walkthrough-agent` | `guide-walkthrough` | sfx-platform | An agent loop that makes or teaches a walkthrough’s steps from its data, inside the approved list, waiting on each observation before the next step (walkthrough-step.v1). Every person’s command reaches it between two steps, and its steps are kept so it resumes where it stopped |
| `page-walker` | `walk-page` | sfx-platform | The page walker sfx-platform #100 (Walk A Page) builds, driven by this design’s hooks: press, type a key at a time, read a control back before the press that saves, and answer walkthrough-observation.v1. A pause puts a half-made step back |
| `walkthrough-recording` | `record-walkthrough` | sfx-platform | Record a walkthrough in the browser with the screen capture the browser offers: a refusal and a stopped capture each recovered, every classified field of the page covered before the first frame, and a chapter for each step tied to its run (recording.v1) |
| `walkthrough-video` | `export-walkthrough-video` | sfx-platform | Write a recording as a video ready for YouTube: 1920 by 1080, its captions and its chapters in files of their own, narration spoken only from captions that hold the narration’s rules, each file by digest (walkthrough-video.v1). Publishing it is the engineer’s own act and no part of this |

The act `choose-obligation`, which settles an `AMBIGUOUS` action on its candidate's chip, is kept through
`retain-scenario-identity`. It is not a capability of its own, and it is the one decision the engineer makes.

### What each replaces

Each of these goes when its need is served, and nothing keeps the old way beside it.

| Need | Replaces |
|---|---|
| `agent` | The steps Project code lists as unassigned for the engineer, and the scenarios the engineer accepts one by one |
| `resolve-by-rule` | The `ask` step's grouping in `docs/coding-agent/propose-project-scenarios/form.mjs`, the model's grouping request in `live-circuit/circuit/agent/js/page.js`, `question.json`'s cap of four proposed scenarios, each tied to an event port, and the press that proposes scenarios |
| `observe` | The after-probes `live-circuit/circuit/kernel/js/project-page.js` reads before the completions are copied |
| `binding-content` | Ranges resolved by name in `live-circuit/circuit/agent/js/scenarios.js` |
| `flow-contracts` | The contract ids the consumers hand each other with no schema in `live-circuit/circuit/agent/frontend/contracts` |
| `digests` | `project-scenarios.schema.json` as it stood at `4e23e6be` |
| `assembly` | The estate view's membership taken only from reached executions, with one root when none is kept, in `live-circuit/circuit/console-layout.js`; and All circuits as a list beside the board |
| `canonical-chip` | The scenario card `live-circuit/circuit/agent/js/ide.js` draws as HTML of its own |
| `declared-calls` | The sequential dependency in `live-circuit/circuit/agent/js/scenarios.js`, each operation fed the one before it |

The sixteen the catalogue serves are new. Read the whole catalogue first, and bind an existing capability where one already
does the same work, by its own id, declaring nothing twice. The other nineteen are sfx-platform's own: its agent and the models
it binds, the commands it publishes, its reader, its page kernel, its modules and its contracts.

The catalogue's forms are published whole from the API catalogue page, each on the owner's word: the resolver from its own
SEJ source in this repository, taken by its digest; discovery (`propose-project-scenarios`) as the whole form its consumer
contract names; the publisher (`publish-project-scenarios`) beyond a local form; the reader (`read-code-into-circuit`) over
the whole repository; and `bind-feature-obligation`, `declare-feature-obligation` and `retain-scenario-identity` declared,
published and activated there. `transformation-agent` is bound in the catalogue generation that serves Project code.

## The scenes that wait on each need

From the design's needs, beat by beat.

| Need | Beats | Scenes |
|---|---:|---|
| `agent` | 4 | `transform`, `debug` |
| `models` | 2 | `transform` |
| `resolve-by-rule` | 1 | `transform` |
| `resolver` | 6 | `verify`, `transform` |
| `declare` | 2 | `publish` |
| `bind` | 2 | `transform`, `publish` |
| `retain` | 1 | `transform` |
| `facts` | 1 | `transform` |
| `observe` | 3 | `transform`, `verify` |
| `binding-content` | 8 | `publish`, `verify`, `debug`, `transform` |
| `digests` | 2 | `publish` |
| `flow-contracts` | 5 | `transform`, `verify`, `publish`, `execute`, `debug` |
| `verify` | 7 | `verify`, `debug`, `publish` |
| `publish` | 5 | `publish` |
| `execute` | 30 | `execute`, `debug`, `build`, `language`, `prove` |
| `store` | 4 | `transform`, `verify`, `publish` |
| `project-files` | 57 | `transform`, `verify`, `publish`, `execute`, `debug`, `build`, `language`, `prove` |
| `assembly` | 3 | `transform` |
| `canonical-chip` | 23 | `transform`, `execute`, `verify`, `debug`, `build`, `prove` |
| `declared-calls` | 1 | `transform` |
| `compile` | 8 | `build`, `prove` |
| `bind-port` | 4 | `build`, `prove` |
| `cover` | 2 | `build` |
| `assemble` | 1 | `build` |
| `trace-overlay` | 26 | `execute`, `debug`, `build`, `prove` |
| `arrange-windows` | 17 | `arrange` |
| `keep-layout` | 2 | `arrange` |
| `project-expression` | 3 | `language`, `prove` |
| `read-expression` | 4 | `language` |
| `verify-projection` | 1 | `language` |
| `apply-edit` | 4 | `language` |
| `admit-program` | 2 | `prove` |
| `compare-kernels` | 3 | `prove` |
| `generate-fixtures` | 2 | `build`, `prove` |
| `generate-adapters` | 2 | `prove` |
| `native-workspace` | 82 | `start`, `discover`, `integrate`, `run`, `contribute`, `release`, `reuse`, `direct`, `record` |
| `native-projects` | 2 | `start` |
| `language-services` | 4 | `start`, `integrate` |
| `capability-finder` | 7 | `discover`, `contribute`, `reuse` |
| `typed-bindings` | 7 | `integrate`, `reuse` |
| `native-builds` | 3 | `run`, `reuse` |
| `live-run-approval` | 2 | `run` |
| `rule-reader` | 2 | `contribute` |
| `native-comparison` | 3 | `release` |
| `walkthrough-agent` | 3 | `direct` |
| `page-walker` | 3 | `direct` |
| `walkthrough-recording` | 5 | `record` |
| `walkthrough-video` | 1 | `record` |

The live verification is the owner's. Its first step starts as soon as `agent`, `resolver` and `facts` are served, and each
later step starts when its need is served.

## Where each name stands in this repository, December 22

The [read-only catalogue check](../tools/frontend-kernel/page/transformation-catalogue.mjs) found the same
generation and digest in the index and the verified active declarations on staging. Generation 102 selected
`sha256:e025ae74b20431cb115ec4c0f5f3b093f252449afc45d01791540e4665b9dcc3`.
Run `node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/page/transformation-catalogue.mjs`
to check the current selection.

| Met by | Local evidence and selected commands |
|---|---|
| `transformation-agent`, `inference-model`, `wording-model` | The [local turn](coding-agent/transformation-agent/form.mjs) binds the two roles. Its [consumer fixtures](../tools/frontend-kernel/page/fixtures/consumers/) run Transform, Verify, Publish and Debug with controlled services; Execute is no agent turn. The agent is absent from generation 102. No fresh model responses were recorded. |
| `flow-contract-schemas` | The 29 flow contracts are adopted at `live-circuit/circuit/agent/frontend/contracts/flow/` and listed in `agent/registry.json`. The flow test (`agent/frontend/resolution-flow.test.mjs`) holds each schema, each request and outcome to its feature, and the scenarios document, the resolution record, the assembly, the inferences and the run outputs the design computes. The consumer fixtures hold what the local forms produce, with every provider injected. No page code builds the Verify, Publish, Debug or Execute request. Three producers don't hold their own values, seven contracts have no producer in code, and no real run has produced a value of any of the 29 ([contract traceability](frontend-kernel/contract-traceability-2026-12-22.md)). |
| `propose-project-scenarios` | The [local form](coding-agent/propose-project-scenarios/form.mjs) has eight steps. The selected command and fixture twin both have derive, ask and answer. The page rejects that version. |
| `read-code-into-circuit` | Selected at `sha256:332ada52ed0c7cb73fdc6dd1642bbe401ea3bebd1539c9550f5f6b71cfa4daae` with one fixture. The agent has yet to consume a live reading for this path. |
| `bound-kernel`, `verify-scenario` | [Local checks](../tools/frontend-kernel/page/propose.test.mjs) exercise scenario cases, rule fixtures and caller handoffs. Verification of a current imported project is outstanding. |
| `scenarios-js`, `scenarios-sej-js`, `project-scenarios-schema` | The client checks content digests, the resolution record, declared calls and complete coverage before keeping the three documents. |
| `console-layout-js`, `ide-js` | Both clients draw Project code with the shared assembly and chip. The address walk checks source, navigation and missing commands. The retained-answer test opens each chip and its file. |
| `publish-project-scenarios`, `run-scenario-circuit`, `sej-editor`, `invocation-join` | Publication has an isolated [store test](../tools/frontend-kernel/page/propose.test.mjs) and no selected command. Local checks exercise the editor, execution and visits. No live publication or execution was tested. |
| `resolve-scenario-obligation`, `declare-feature-obligation`, `bind-feature-obligation`, `retain-scenario-identity` | Absent from generation 102. The resolver fixtures run locally. |

The names added on 2026-12-23 (`project-store`, `compile-gherkin`, `bind-provider-port`, `verify-circuit-coverage`,
`assemble-software`, `workspace-layout-js`, `keep-workspace-layout`, `project-sej-expression`, `read-expression-into-sej`,
`verify-expression-projection` and `apply-circuit-edit`) were not part of this reading.

Of the thirteen added on 2027-01-01, `native-project-js` is served: the page itself is that module. `record-walkthrough` is a
module the page doesn't hold yet, and [the needs](../live-circuit/circuit/agent/frontend/data/resolution/needs.json) say so
(`unbuilt`). `resolve-language-service` is written and proven, on 2027-01-02: one circuit
([`resolve-language-service.sej.json`](../live-circuit/circuit/agent/js/resolve-language-service.sej.json)) generated by rule from its
canonical feature ([`resolve-language-service.v1.feature`](../live-circuit/circuit/agent/frontend/data/interface/resolve-language-service.v1.feature)),
nine fixtures reaching every outcome on the frontend kernel, and the page reading every file through it
([`native.js`](../live-circuit/circuit/agent/js/native.js) `sourceContext`). A language is a row of words in
[`native.json`](../live-circuit/circuit/agent/frontend/data/resolution/native.json), never code, so one circuit reads Java, C#, Node and
Python. Twelve [consumer fixtures](../tools/frontend-kernel/page/fixtures/consumers/resolve-language-service.json) read the design's own
projects through the page, and the fulfillment gate records the crossing both ways: `native-project-request.v1` into the service and
`native-source-context.v1` back, each handoff's own level COMPUTATIONAL and all five of the consumer's clauses with it
([the matrix](fulfillment/project-code.md)). It is **declared in the staging estate** on 2027-01-02, in two governed changes, and
[the record](maintenance/resolve-language-service-2027-01-02.md) holds their digests, why an outcome's meaning is not its position in a
contract's enum, and the `ADMISSION_INVALID` its first run answers. Because the experience contract kinds it a backend capability, the
`language-services` need reports unserved until a caller can reach it, even though the page reads through it today. The other ten aren't
declared or built, and no catalogue reading was made for them. `admit-capability-run` and
`walk-page` need no new operation: the first sends the `POST /runs` that exists today, and the second is the page walker of
[issue 100](https://github.com/BPMSoftwareSolutions/sfx-platform/issues/100).

The [work plan of 2026-12-23](frontend-kernel/transform-commands-2026-12-23.md) covers what Transform still needs. It
declares `transformation-agent` and the three commands it needs that the catalogue lacks, revises
`propose-project-scenarios` to eight steps, and makes the page accept an outcome that holds
`repository-transformation-result.v1`.

Each catalogue capability needs a reviewed declaration and complete fixture answers. A fixture holds only when it ends in
the outcome it declares, and a twin only when it answers what its twin answers. Each also needs a successful activation
and a separate authorized live check. Opening a view, pressing a chip, a part, a call, an action, a tie or a cell admits no
run. Only the engineer's verbs (Transform, Verify, Publish, Execute, Debug) and the one choice do, through the existing
admission.
