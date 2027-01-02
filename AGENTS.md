# sfx-platform agent notes

> **The experience is the first upstream contract** (`docs/scenario-driven-architecture.md`). Every artifact traces upstream to the experience it exists to fulfill and downstream to the contracts, responsibilities, circuits and physical effects that fulfill it, and evidence returns through those same identities. It stands above every other rule here. Code and documents written before 2026-12-22 are evidence of what exists, never precedent: where one differs, it's brought under the principle, and nothing new is modeled on it. Each scene has one canonical `.feature` file, and each step of the scene is one of its scenarios: Given its input, When its event, Then its outcome. The step's caption is written from it, naming the providers that drive its effects, and the screen shows every clause. The feature settles every question: what a step shows, presses and reaches is what its scenario says, and every write-up is clear and concise, each clause one plain sentence in the words the screen shows. A scene that holds several scenarios is a service, a micro frontend and the microservices behind it, declared by its experience contract, and every consumer downstream of it, agents and models included, holds a consumer contract. The agents inside the system decompose code by the same law. A model proposes the competing responsibilities behind a behavior, selects a default and justifies it with the cases that tell them apart. A rule independently confirms which holds, and only the governing process admits it. Implementation granularity never sets architectural granularity: a function redrawn as its own circuit establishes no meaning and is never drawn as one.

## Required development workflow for every agent

Start at the [shared documentation index](docs/README.md). Follow the
[documentation discoverability invariant](docs/sla/product-contract.md#documentation-discoverability)
in every harness. Link new and moved documents and their evidence in the same change.
Stage the files and run `node docs/check-discovery.mjs` before delivery.

**Every tool is a [deterministic SEJ project in Project code](docs/sla/product-contract.md#every-tool-is-an-sej-project-in-project-code).**
The owner, 2026-12-26: “The tools we should be writing are deterministic tools in SEJ as project code.”
- Write the tool's canonical Gherkin first. Generate its circuit by rule, prove it on fixtures, then declare it in the estate database.
- A script may only check. No step, hand-off, fixture value, saved project or declaration may depend on one, in this repository or anywhere else.
- If a tool is missing, build its project or name the gap. Never fill the gap with a script.
- An existing script that does a step is a gap to close. Never extend it, copy it or build on it.

**A [declared capability is SEJ in the estate](docs/sla/product-contract.md#a-declared-capability-is-sej-in-the-estate).**
The owner, 2027-01-01: “Everything that can be expressed in code can be expressed in SEJ. So, the behavior I need
architecturally is that when we declare a capability, it must be purely managed as SEJ within the estate, period.”
- There is no limitation of SEJ, and none may be claimed — not of its operations, not of effects. Where something
  cannot be done today, the gap is a declaration not yet written: name the dependency, port, provider or operation.
- A capability declared in the estate has no code file behind it. Every rule it applies lives in its canonical
  feature and the circuit generated from it.
- What an environment alone can drive — a browser, a clock, a socket, a file system — is a declared dependency with
  a declared port, realized from the declaration inside the runtime kernel's boundary. Its operations are that
  thing's primitives. Nothing that decides anything belongs among them.
- Take away every module a person wrote: the feature, circuit and declarations must still say what the capability
  does and still refuse what it refuses. Where they don't, name the rules in code and the declarations to hold them.
- The owner, 2027-01-01: “Every time you create a script, you need to think ‘Oh, this also needs to be a managed
  capability!’ Because none of our operational processes should depend on scripts.” Before writing a script, name
  the capability it is and press that instead, or record the gap as the declaration it needs. Reaching a screen and
  reading back what it offers is `walk-a-page`, already declared.
- A claim that SEJ cannot express something carries [its own evidence](docs/sla/authoring-sla.md#a-claimed-limitation-of-sej-carries-its-own-evidence):
  six things established, and twinned verification — the SEJ circuit and a native twin written from the same
  canonical Gherkin, run on the same fixtures and compared case by case. Neither becomes the authority by having
  run; a divergence is repaired in the Gherkin. The twins stay outside the estate.

**[Calling a capability needs no endpoint](docs/sla/product-contract.md#calling-a-capability-needs-no-endpoint).**
The owner, 2027-01-02: “I had already signed in and can run capabilities through the estate without specifying an endpoint.”
- Call a capability by name: `sfx-api capability observe <capability> --input <input> --json`. The estate resolves the rest.
- Never pass `--endpoint`, switch hosts or ask the person to sign in elsewhere to make something work. Repair the failure
  where it is, starting from its run and the first step that failed.
- The CLI and the desktop sign in differently. `sfx login` asks for no URL; the desktop's sign-in sheet asks for the
  workspace's URL. Never describe one as the other, or read one's session from the other.
- Ask for a CLI sign-in only when the installed `sfx-api whoami`, with no endpoint, says there is no session. The copy in
  `clients/api/` and the tools that import it can ask for one while the person is signed in. That is
  [their fault to repair](clients/api/README.md#the-copy-in-this-repository-picks-another-address). Never run `login` or `logout` with the copy.
- An address in a deployment guide, measurement or dated record says where something ran. It is never an instruction.

Every repair starts with [canonical Gherkin in Project code](docs/sla/product-contract.md#canonical-gherkin-starts-every-repair).
Open the owning scenario and preserve the failing case before editing the implementation.
Build reusable repair providers as SEJ projects there. Keep [every Transform checkpoint
independently resumable](docs/sla/product-contract.md#deterministic-transform-checkpoints).
Verify the [repair and resumption evidence](docs/sla/authoring-sla.md#repair-and-resumption-evidence)
before claiming success. No repair or resume may depend on a private script or scratch folder.

Follow [Contract-driven development in SideFX](docs/implementation-skills/contract-driven/README.md)
for capability, evaluation and product changes in any harness. Read the relevant
surface guide and the governing SLA. Start with the canonical spec, governing schema,
declarations and observable behavior. Choose independent evidence for each obligation.
Use fixtures for specific cases and regressions. For conversions, compare the original
code and the actual SEJ on the same inputs. Report mismatches and untested paths
separately. A successful conversion or structural replay cannot establish equivalence.

Use visible Computer Use controls in the signed-in app for investigation,
engineering probes, catalogue changes and live acceptance. Keep the person
informed at decisions and failures. Use published reads and the CLI to corroborate
the UI. Keep reusable checks in the repository and evidence in the product.
Do not make the workflow depend on scratch folders or a particular harness.

Publish and activate declarations separately. Read back the selected revisions.
For a client release, watch the matching deployment and check the served revision.
Verify the authorized live path. For circuit replay, save the parent and child fixtures,
reload and run them in Maintenance on a fresh trace. Check the original failure explicitly.
Report what passed, what failed and any unverified step. These instructions grant
no additional authority to run, publish, deploy or disclose data.

## Creating an estate capability

Use [Create an estate capability from scratch](docs/maintenance/create-estate-capability.md)
when no existing capability owns the caller's promise. Confirm the namespace and ID.
In **Project code → New project → New software**, choose the interface, press **Create**
and start with **New feature**. Define the contracts, outcomes, providers and cases
before compiling. Bind, run every case, check coverage and verify the saved revision.

For a shared release, check the identity is still unused and review how to withdraw
the first selection. Publish and activate separately within authority. Verify the
selected declaration in Maintenance and the first consumer on a fresh trace.
Report project, assembly and estate results separately.

For a first release with new providers, follow the
[MongoDB Document Store example](docs/maintenance/mongodb-document-store-2026-12-30.md).
It separates `author-provider` review and storage from the estate bindings,
document publication, activation and fresh Maintenance runs. The recorded
digests identify that release. Read the current selection before any revision.

## Maintaining an estate capability

Follow the [estate capability lifecycle](docs/maintenance/estate-capability-lifecycle.md).
Keep one chain of evidence from the caller's scenario to the selected repair and back.

1. In Maintenance and Explorer, identify the environment, namespace, selected revision,
   failing visit and first incorrect operation. Preserve a working control. For sensitive
   input, reproduce the shape with an isolated nonsecret marker and label it as such.
2. Reopen the owning project or use **Project code → New project → Estate capabilities**
   or **A run**. Match the canonical feature to the declaration. Restore missing or
   incorrect Gherkin and keep the failing case before editing the implementation.
3. Debug the case, repair the owning rule, compile, bind and check coverage. Reopen
   the saved revision. Verify success, rejection and consumer cases, including
   which providers must never run.
4. Compare the generated declaration with the reviewed base and recovery revision.
   Under the person's authority, publish and activate separately. Retain both receipts
   and independently read back the selected digest, operations and bindings.
5. Retest on fresh traces in Maintenance and through the original caller. Verify the
   terminal result, effects and non-disclosure. If a proven path regresses, stop,
   recover within authority and verify the restored selection before continuing.

The [store-credential repair record](docs/maintenance/store-credential-2026-12-30.md)
shows why a passing fixture and a committed activation still need caller evidence.

## Product boundaries

SideFX owns the hosted browser, desktop, installed CLI and installer publication here. The declared
API, kernel delivery and API release belong to BPMSoftwareSolutions/sfx-api.
The installed CLI and shared API client modules live under `clients/api/`.

The product has five architecture components, and no others:
- **Estate database:** owns the declarations.
- **Identity database:** owns identity, runs and evidence. It keeps a project's documents by digest,
  through the catalogue command `project-store`.
- **SFX platform:** the consumer. This repository holds the browser, desktop, CLI and installers.
- **API host:** sfx-api, on staging. Where it is deployed is never
  [a caller's choice](docs/sla/product-contract.md#calling-a-capability-needs-no-endpoint).
- **Runtime kernel:** the SDA (scenario-driven architecture) kernel, in the API host's image. Its conformant
  languages are Node, Python, C# and Java.

Declaration selects language, up to the profile schema boundary. A library is a dependency the
estate declares. The declaration admits it, and its language realizes it from the declaration, in
memory, within the runtime kernel's boundary. Never add a library through a kernel or image change,
or by installing or writing it in a run. This repository's only data
dependency is the API host. It holds no database client, connection string or data-access library.
No other repository, library or workspace is a component or owns anything. Never say "kernel host"
or "execution runtime". The
[product contract](docs/sla/product-contract.md#architecture-components-and-vocabulary) defines them.

The API host and SDA runtime kernel are stable surfaces. Every change from now on applies through the catalogue: declare it, then publish
and activate it from the API catalogue page (`/circuit/api-catalogue`). This covers a capability, an operation, a route, a
fixture, revised steps and a performance fix. The sole exception for the declarations the image keeps is the
publication of any number of capabilities as one change set, trimming intermediate data, and bounded parallel or planned
verification during activation and rollback in `publish-host-capabilities` described in the
[product contract](docs/sla/product-contract.md#api-catalogue-change-granularity). Keep its operator check,
verification of everything a change touches, separate activation and rollback. Deliver it to staging only on the owner's word. This exception is limited to that publisher
declaration and its generated integrity pins. Never change the API host implementation, its image or any other
capability the image keeps to meet a need. Never plan an image release for a need, and never
ask sfx-api for host work. A need today's declarations can't meet takes more declarations, in the catalogue or the
estate. Never change the SDA kernel, its image or its delivery to meet a product need. Verify a foundation
through the declarations that provide it and their results. Never require a separate manifest entry for it.

- The browser and desktop consume published API reads and event streams. Fail explicitly when an operation is unavailable.
- The frontend release builds the gateway image, deploys it to sidefx-web-staging, and rolls back a failed deployment.
- Demo capabilities are outside release acceptance. When investigating live observer behavior, use evidence from the operational capability under investigation.
- Desktop publishes independently after native qualification and signature verification. Both the frontend and desktop publication use the independently published installer catalogue.
- CI spend: a push to main starts only the frontend deploy. Checks run on pull requests, the
  desktop on Linux only; the Desktop release and the SLO probe run only when dispatched. No workflow
  runs on a schedule.
  Never let a push start a check or a native build; macOS jobs run only for dispatched releases.
- Windows client checks exercise the installed CLI. Platform does not promote SDA commits, host a kernel, or deploy an API.
- Declarations belong to the estate database; identity, runs and evidence belong to the identity
  database. sfx-dal is legacy technical debt, not a component; never add a dependency on it.

- Explorer's product direction is the [semantic agent IDE](docs/semantic-agent-ide-direction.md):
  estate-defined programs, shared semantic objects for humans and agents, hosted UI providers
  and a thin platform consumer. That document separates implemented reads from the remaining IDE work.
- Explorer is the [capability console](docs/implementation-skills/capability-maintenance/README.md)
  in both clients. Never restore the retired tree, side panes, splitters, view switches or
  execution player, or run a legacy mode or design preview beside the console. The console's
  estate look is the only estate observability surface: the separate Estate workspace
  (`/circuit/estate`) and its flight screens are retired and are not to be restored.
- The capability experience (`/circuit/experience`) is the second way to watch a run, beside the
  console in both clients. The trail's two views of Explorer (Live circuit and Experience) move
  between them. They are not a retired view switch. Both of its pages carry the repair agent's dock in the
  shell's dock, worked out in memory by `live-circuit/circuit/sej/` and never stored, and every panel on
  them resizes. The experience's contracts, data and artwork are its
  own source in `live-circuit/circuit/experience/`, shared by both clients. Read the
  [capability experience skill](docs/implementation-skills/capability-experience/README.md) before working on it.
- Maintenance is one page in both clients with three ways in:
  - In the estate (`/circuit/maintenance`);
  - Ontology review (`/circuit/ontology`), which replaced the eleven retired ontology screens;
  - MCP catalogue (`/circuit/mcp`).

  The API catalogue (`/circuit/api-catalogue`) is drawn by Maintenance's engine. Both read only
  published reads and draw what none carries as its absence. Only the person's word admits runs:
  - in Maintenance, Run it and Run checks;
  - in the API catalogue, Publish, Activate, Roll back, Author it, the Lifecycle's Run it,
    Readiness's Run, and Security's Seal, Rotate, Grant, Revoke and Run it.

  A secret's value is the person's: only its reference is held by anything a model or an agent reads.

  Their contracts, data and code are their own source, in `live-circuit/circuit/workbench/` and
  `live-circuit/circuit/api-catalogue/`. Read the
  [maintenance skill](docs/implementation-skills/maintenance/README.md) before working on either.
- The coding agent (`/circuit/agent`) is one conversation with SideFX's agent in both clients. The
  person's conversations are its place's list in the shell. Conversations live in the identity
  database, and the API catalogue's capabilities manage them. The page keeps nothing of a
  conversation but its own screen, per device. Build against the catalogue capabilities the design names,
  never against today's conversation capabilities. A capability the catalogue does not yet publish is drawn
  as not available yet. Conversations can be kept in projects; a repository attached becomes a circuit group; a codebase's functions
  become capabilities and its code is replaced only on the person's word, written into the repository where the code
  lives. The page never reads code itself. Every capability it reads begins from the feature spec the agent writes,
  and every circuit, spec, reveal, fixture run and finding is drawn by `live-circuit/circuit/sej/`. The repair
  agent's dock is the shell's panel `agent`, never the page's own; on a project, whose every window the engineer arranges, the
  agent is a window of the workspace and the shell's Agent shows and hides it. Its contracts, data and code are its own source in `live-circuit/circuit/agent/`. Read the
  [coding agent skill](docs/implementation-skills/coding-agent/README.md) before working on it.
- SideFX Foundry is a place of the shell (`estate-foundry/`). Its Java reading is `js/java.js` and its writer
  `js/writer.js`, pure. Keep the rules, the model’s share, the accounting, the boundary and the cases
  under contracts. SEJ may be written by hand to establish what works, then produced by the writer. The page’s state
  is `js/view.js`, replayed by `scenes.test.mjs`.
  Foundry is an IDE, so it holds the same experience contracts as Project code: Build, Arrange and the editor's
  scenarios, drawn by the same shared modules and data. Every IDE in the application does, and none keeps an IDE
  experience of its own ([the rule](docs/scenario-driven-architecture.md#how-it-is-held)).
  Read the [Foundry guide](docs/implementation-skills/foundry/README.md) first.
- Formal verification is two views of Explorer (`verification/`), and the shared engine's wherever a circuit is drawn: every
  circuit a page lets a person inspect carries Verify beside Fixtures, opened in place, in every place that draws one. Its
  obligations and dispositions are worked out by one pure verifier, run by the pages and by the catalogue's verifier alike, under
  the claim rules in `data/dispositions.json`; no verdict is typed. The page's state is `js/view.js`, replayed by
  `scenes.test.mjs`. Its gain in turning code into SEJ and repairing estate circuits is proved on retained real work, never a
  simulated saving. Read the [verification record](docs/verification/README.md#the-owners-decisions-december-19).
- The frontend kernel (`kernel/`) runs the console's converted files as SEJ: `node-page`, the Node kernel's law in the
  page over `sej/js/sej.js`, with host providers for what only a browser can do. It is part of the SFX platform, not
  the SDA kernel: it follows the SDA kernel's Node law by design, and never runs on, asks anything of or changes the
  SDA kernel. The estate's reading
  (`read-code-into-circuit`, `node-syntax-mappings`) detects mechanics and writes SEJ by rule. **SEJ is written by hand
  to find what works, and the rule is then written to produce it** (the owner, 2026-12-28: "we want SEJ written by hand
  so that we can see what actually works, and then you can automate the shit"). A hand-written form is a finding, not a
  delivery: it holds only once its fixtures pass on a real kernel run, and it is not left standing where a rule could
  write it — the revision that generalizes it follows in the same work. What a rule already writes, a model never
  rewrites, and parity differences still require a revision of the rules. Evidence is never written by hand: a fixture
  value, a recorded call, a parity result and a proof receipt come from a run, never from an author. A file
  leaves only when parity holds and fixtures reach every outcome. Each migration adds only the adjacent
  `<name>.sej.json` and moves the unchanged original to `retirement/<relative-path>.js`. Existing imports
  resolve through the shared loader. Never edit callers, routes, manifests, tests or proof files for a migration.
  If a pattern needs shared support, qualify that separately before migrating. Convert in use-case order,
  approved by pattern, bringing back only exceptions. Visual sampling
  never delays a conversion decided by parity and fixtures. A project is written in the IDE (Frontend kernel › Project) as a draft of edit
  lines, and runs only as a revision by digest; its preview runs that revision's SEJ on `node-page` in a frame, never the project's code.
  A conversion opens for inspection by revision. Draw its responsibilities on the circuit when retained.
  Keep source credit, behavior comparisons and decisions separate and qualify each by its evidence.
  Conversion transforms a file into well-designed circuits and modules: its inspection opens on what someone can do
  in it, drawn on the circuit; every line of it selects its SEJ; an accepted merge is written by the authority at the
  module's next boundary revision, never by hand; and every review and decision is kept by revision.
  Read the [frontend kernel skill](docs/implementation-skills/frontend-kernel/README.md) before working on it.
- An engineer presses six verbs on a project, and the coding agent does the work behind each: Build, Transform, Verify,
  Publish, Execute and Debug. Build makes software of any kind from a new SEJ project, Transform's agent included:
  scaffolded from its canonical feature, completed and bound in SEJ, tested on fixtures through its kernels, debugged and
  repaired, and assembled only when every fixture holds and every input reaches an outcome. No model writes any of it:
  `compile-gherkin`, `bind-provider-port`, the editor's completions, `verify-circuit-coverage` (the shared engine's
  `sej/js/coverage.js`) and `assemble-software` work by rule (`agent/js/build.js`), and what was built stays built until
  it is assembled again. Every window of the workspace is the engineer's to arrange (Arrange), laid out by the shared
  engine's `sej/js/windows.js` from `windows.json`; a page names no window's size, place or orientation. The engineer
  builds a backend capability and a frontend capability that calls it, and proves both on every kernel (Prove): each
  fixture runs on each kernel against a fresh database, the kernels are compared, and each projection is compiled and
  run natively. The proof answers one revision, and Edit starts on the circuit Prove proved. A built circuit's
  expressions are read and edited in a language the engineer uses (Edit, `agent/js/language.js`): a language is a profile
  (`frontend/data/resolution/languages/`) the shared engine's `sej/js/expression.js` writes and reads by rule, never code,
  and only a change whose every fixture holds and whose two evaluations agree on the current revision is applied.
  Transform comes back as canonical features and scenario circuits with every step accounted for; nothing is left for the
  engineer to claim, bind, admit or accept one by one, and only a choice no case can decide comes back, once. With no
  choice open and steps left unplaced it answers `UNTRANSFORMED`, naming each step. Use the Explorer sidebar to compare the imported repository with the executable SEJ
  project, edit a file, run it and step across calls. In Assembly every scenario uses the ontology's chip
  (`console-layout.js` `wideView` on `estateGrid`) and every level beneath it a drill-down on the chip's parts, never a
  card, a side list or a function's own mechanic circuit. Any part of a circuit opens the original lines it came from at
  the imported commit, and a range whose content can't be proven is marked unavailable, never linked. Scenarios are
  resolved by rule (`agent/js/resolution.js`), never grouped or capped by a model: `propose-project-scenarios` runs
  `resolve-scenario-obligation` through the kernel. For a behavior no declaration explains, a model proposes competing
  responsibilities, selects a default and justifies it with the cases that tell them apart. The resolver confirms it
  independently, the agent drafts it, and only Publish declares it through the catalogue. A disposition is what that run
  reached; none is typed. A bound range holds by its content, and an operation depends on what its binding declares,
  never on its position. Verify holds a case only when it reaches its outcome. Execute runs current input, a working
  copy or the full fixture set through the integrated circuit. Each valid edit reruns immediately. Watch the
  application or terminal beside the active calls and inspect each case’s results. Debug reproduces a failure and
  verifies a reviewed fix against the same fixture and its consumers. Every consumer of the experience contract, the
  agent and its models included, holds a consumer contract. Each scene's steps are the scenarios of its own `.feature`
  file, captioned from them with their providers named and every clause shown on the screen; the feature settles every
  question. The view state is `agent/js/resolution-view.js`, replayed by `agent/frontend/resolution.test.mjs`.
- An engineer also starts a project in the language they know, Java, C#, Node or Python
  ([guide](docs/frontend-kernel/own-language.md)). Nine scenes hold it (`start`, `discover`, `integrate`, `run`, `contribute`,
  `release`, `reuse`, `direct` and `record`), one canonical feature each. The workspace is `agent/js/native.js`,
  `native-walk.js` and `native-draw.js`, pure, and a project of the engineer's own is `native-project.js`. A language is a
  template, a binding and a row of `native.json`, never code. The `nat:` and `nat-` hooks are fixed, because people, keys and
  the page walker share them. Each scenario is linked above the branch that answers it. The finder and the typed
  call are two circuits the page runs, `find-capability.v1` and `generate-capability-binding.v1`; `native-search.js` answers the finder from
  published reads alone, and a source that can't be read is named. A press whose provider isn't served
  names its need, and the replay's example never reaches a project. A live run and a publication are each approved apart, for
  one exact revision, by the signed-in engineer and never by an agent. `native-project.test.mjs` holds what must never happen.
- Run analysis (`/circuit/run-analysis`) reads every kept run the way an engineer reads a database. Its SQL is the API
  catalogue's one workspace (`live-circuit/circuit/sql/`), and its run views are Maintenance's drawing and the
  console's evidence model. Its spec reveals, findings, strips, fixture runs, the repair agent's dock and splitters
  are the shared SEJ engine's (`live-circuit/circuit/sej/`); the page keeps only the dock's adapter. None of these is
  built twice. Read the [run analysis skill](docs/implementation-skills/run-analysis/README.md) before working on it.
- Both clients draw every page inside [one shell](docs/app-parity/README.md) (`live-circuit/circuit/shell.js`)
  from one navigation (`live-circuit/circuit/shell/data/navigation.json`). A page never draws a bar,
  left nav or section panel of its own. The desktop opens each page at its address in its own window
  and adds only what `shell/data/shells/desktop.json` names. After a shell change, record both apps
  with `tools/live-circuit/parity-record.mjs`: the build fails when a recorded cell does not hold.
- SEJ creates the circuit, and the canonical feature spec is where authoring begins. Every circuit,
  strip, reveal, fixture run, finding and repair is drawn by `live-circuit/circuit/sej/`, and nothing
  else draws them: a page imports the engine and keeps no copy of its own. Every fixture run resolves
  through a kernel: a real execution with only its data mocked. It proves a capability only by
  ending in its success. A refusal, a `NOT_FOUND`, a 4xx or an empty answer is never a pass, nor
  progress toward the goal ([fixtures prove a success](docs/sla/authoring-sla.md#authoring-invariants)).
  No panel is frozen. A classified value never reaches a model unredacted, and nothing a model or
  agent sees holds a secret's value. Read the
  [shared SEJ engine record](docs/maintenance/README.md#the-shared-sej-engine-2026-12-11) before working on it.
- Ship nothing synthetic: no example, fixture or simulation data in either client. Show API
  projections and user input only. Acceptance checks use API reads or retained API evidence.
- Web and desktop share a client-owned Explorer layout. Mount panes and controls before
  reading workspace data. An API response can populate a pane or report a read failure.
  It cannot select, create, move or remove a pane.
- Standalone workspace views consume published reads and subscriptions. Opening,
  refreshing or selecting a view must not admit capability runs, launch reader
  jobs or poll for those jobs. Request missing data from `sfx-api` or the estate
  owner and show its availability in the mounted pane.
- Only `docs/sla/` governs. Every other document is a current guide, a proposal, a dated record or
  a historical record, classified in the [documentation index](docs/README.md). Where one disagrees
  with `docs/sla/`, correct or mark it; never follow it. Website-era and composite-host documents
  are historical records, marked as such; do not treat them as current behavior.
- Durable implementation skills live in the [implementation skill index](docs/implementation-skills/README.md).
  For Explorer console work, including its estate look, read the capability maintenance skill and
  the live-app inspection workflow.
  Keep skill Markdown under `docs/`. The console's contracts, data and artwork are its own
  source in `live-circuit/circuit/console/`, shared by both clients. Ignored `artifacts/` are optional
  visual references, not the sole implementation authority. Repository skill source does not
  establish estate registration or a pinned skill revision.
- The [product contract](docs/sla/product-contract.md) governs boundaries and lifecycle; the
  [platform SLA](docs/sla/product-sla.md) and [SLO catalogue](docs/sla/slo-catalogue.json) govern platform measurements.
  Import retained evidence with `node tools/slo/slo.mjs record`; report attainment only within
  the generated report's qualified source/environment/revision groups and coverage. The estate
  owns accepted-change identities and classifications; the tracker consumes its readbacks.
  Every covered accepted product change requiring consumer, host or kernel implementation work,
  including ordinary/invariant/security repairs, consumes the change-independence allowance.
  Apply the [change admission contract](docs/sla/change-admission.md): boundary violations cannot
  be waived by budget, and only candidate-relevant evidence/authority decides admission. The
  offline `check-change` command validates estate assessments; it does not issue authority.
- The [capability authoring SLA](docs/sla/authoring-sla.md) governs authoring. Read its actual
  run/flight evidence before claiming a capability is unavailable. Not yet verified is actionable
  work, not a blocker; a blocker requires an evidenced regression of a required proven path.
  Preserve completed work and use forward-only boundary handoffs. Record critical product
  decisions durably in their governing documentation, not only in chat or dated research.
- Documentation-only delivery goes directly to `main` after applicable local validation, without
  a PR or manually dispatched CI. Keep proposed targets distinct from governing requirements.
