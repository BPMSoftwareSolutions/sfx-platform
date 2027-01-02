# The coding agent

This is an implementation guide. The [product contract](../../sla/product-contract.md) governs, through its rows
*The coding agent* and *One shell*.

Every tool this work needs is a [deterministic SEJ project in Project code](../../sla/product-contract.md#every-tool-is-an-sej-project-in-project-code).
A script may only check.

For new software, [create an estate capability from scratch](../../maintenance/create-estate-capability.md).
The [MongoDB example](../../maintenance/mongodb-document-store-2026-12-30.md)
shows how three saved projects separate the caller's feature, provider authoring and release preparation.
Start every repair with the [owning scenario in Project code](../../sla/product-contract.md#canonical-gherkin-starts-every-repair).
For an estate capability, follow the [maintenance lifecycle](../../maintenance/estate-capability-lifecycle.md)
to import, debug and qualify the change, then verify it in Maintenance and through the caller.
For Transform, follow the [checkpoint contract](../../sla/product-contract.md#deterministic-transform-checkpoints)
and [test resumption](../../sla/authoring-sla.md#repair-and-resumption-evidence).
The [Transform Agent guide](../../transform-agent/README.md) separates the observed
mp3-editor failure from the proposed SEJ projects and acceptance cases.

Don't make a project for each try. Open Project code at `/circuit/agent?frontend=project&by=agent`, keep one test project
for each kind of check, and try a change with **Try in a draft**.
[Keep the list of projects short](../../coding-agent/projects/README.md#keep-the-list-of-projects-short) says how, and where
your changes are kept. [Go back to an earlier version](../../coding-agent/projects/README.md#go-back-to-an-earlier-version) says when a version of a
project is kept and how to open one.

Every line of its page, `js/page.js`, is bound to a canonical scenario and to JSON contracts. When you change it:

1. Write the scenario first, and name every provider it calls.
2. Give a new contract id its schema in `frontend/contracts/interface/`, and list it in [`registry.json`](../../../live-circuit/circuit/agent/registry.json).
3. Give a new provider its consumer contract in the feature's `.contract.json`.
4. Bind the lines in the [page binding](../../../live-circuit/circuit/agent/frontend/data/interface/page.binding.json), and put its header above them in `page.js`. The coverage check prints the header. Give a branch that serves another scenario a range of its own, so [the link can be read in the code](../../frontend-kernel/agent-page-traceability-2026-12-28.md#how-to-read-the-links-in-the-code).
5. Hold what a press asks, what a provider answers and what the press came to with [`contract-holding.js`](../../../live-circuit/circuit/agent/js/contract-holding.js). Check a provider's schema against an answer kept from the live estate first, so it never refuses a real one.
6. Ask for a read with `readFrom` in `page.js`, or with `fetched` where a failure is thrown, and name the contract its answer is held to. What came back is decided once, in [its feature](../../../live-circuit/circuit/agent/frontend/data/interface/read-answer.v1.feature). Don't read a status or a failure code at the call.
7. The browser runs the page from its SEJ: [`page.sej.json`](../../../live-circuit/circuit/agent/js/page.sej.json) and one document for each feature in [`page/`](../../../live-circuit/circuit/agent/js/page/). The code they were written from, [`page.js`](../../../live-circuit/circuit/retirement/agent/js/page.js), is retired. A change to it reaches nobody until the rule reader writes them again. Never edit a circuit by hand. A path the page asks, a file it opens later or a key it keeps must be named in `page.sej.json`, or the kernel refuses it. **Gap:** no tool in the repository writes these documents yet. [What it doesn't do yet](../../frontend-kernel/agent-page-traceability-2026-12-28.md#what-it-doesnt-do-yet) says more.

The [contract check](../../../live-circuit/circuit/agent/frontend/interface-contracts.test.mjs), the
[coverage check](../../../live-circuit/circuit/agent/frontend/page-coverage.test.mjs) and the
[SEJ check](../../../live-circuit/circuit/agent/page-sej.test.mjs) name whatever is missing. The
[traceability record](../../frontend-kernel/agent-page-traceability-2026-12-28.md#how-the-contracts-bind-the-page) says what
they hold, and what the page enforces while it runs.

The coding agent is a place of the one shell, *Coding agent*, at `/circuit/agent` (a new conversation),
`/circuit/agent?conversation=<id>` and `/circuit/agent?project=<id>` (a project's page). It is the same in the
browser and the desktop app. One conversation with SideFX's agent fills the page, and the shell lists the person's
projects and conversations beside the rail.

Its look and logic are sfx-website's coding agent design. The design is a reference only: platform work
never changes sfx-website. Everything the page draws is sfx-platform's own source.

## The rule it is built on

The design's README section "Where conversations live, and what manages them" is the owner's decision:

- **Conversations live in the identity database.**
- **The API catalogue's capabilities manage them.** A query answers synchronously by its route, whole or as a
  stream. The rest are commands, and most are submitted as runs through `POST /sfx/v1/runs`: `data/commands.json`
  says which.
- **The app keeps nothing of a conversation.** Each device keeps only its own screen state.
- **A line references its run's evidence and never copies it.**

Build against the catalogue capabilities in the page's registry. When one is missing, show its absence and use the
[catalogue requirements](../../request-coding-agent-backends-2026-12-08.md) to declare its steps, route and
fixtures in the API catalogue. Keep declarations in the estate database and conversations, runs and evidence
in the identity database. Publish, activate and verify through the catalogue. The API host and SDA kernel stay
stable. Do not substitute the legacy conversation capabilities or request a host or kernel release.

## Build a page without a platform change

[Project code independence](../../sla/product-contract.md#project-code-independence) applies to every project. The shared page runs a saved SEJ entry. The project supplies its own vocabulary and its consumer contract. No application-specific branch, provider list, registry item, template, language extension or example belongs in the client.

In **Project code**, choose **New software** and **User interface**, name the project and press **Create**. On the new project's first screen choose **Build from files** and select the three source files together. The two folders under [project-pages](../../../tools/live-circuit/test-data/project-pages/) contain independent test inputs. Neither folder ships with the client.

1. Write one canonical `.feature`. Give each field a scalar schema. Declare fixed values with `const`. Name the estate capability in a single provider step and pass the inputs by name. Declare a decision for each outcome, classify it and write the sentence that explains it.
2. Write the binding JSON with `id`, `request`, `answer` and `page`. The first three describe the consumer port. Use a closed request object. Name each projected result field in the answer schema and fix the returned `contractId` with `const`. In the [page contract](../../../live-circuit/circuit/agent/frontend/contracts/project-page.schema.json), pin `definitionDigest` to the published operations digest and `inputContract` to the resolved input contract. Read these from the capability's published operations, never from a fixture. Give each variable input one label. Name any input and answer pairs that must match. For each success outcome, name the result fields to show as text, numbers, currency or a Unix timestamp in seconds. The feature supplies failure text.
3. Supply a JSON array of fixtures with `label`, `given`, `answers` keyed by step and `expect.outcome`. Exercise every declared outcome. Keep evidence of an observed response separate from controlled test cases.

Build uses the normal compiler, binder, coverage check, fixture runner and assembler. It verifies the published port and saves its files through the project's edit history. A failed import leaves the project untouched. No generated SEJ, manifest or script is accepted from the file picker.

Reopen the project, press **Run**, review the provider and request, then submit the form. Opening the preview leaves the provider idle. The platform checks the declaration again before the single admission, follows its run, and shows the outcome returned by the circuit. **Provider run** opens the retained evidence. A revised provider needs a reviewed binding and a new assembly.

This form covers a single direct estate call with scalar inputs and a structured scalar result. The existing view provider still draws declarative pages. A new mechanic must meet [change admission](../../sla/change-admission.md) before extending the shared vocabulary. To check independence, run `node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/run-page.test.mjs`. The test builds independent projects, changes the provider and vocabulary, checks shipped assets, and exercises refusals.

## Check a project revision

For an API project with a bound assembler, set `SFX_CHECK_BUILD_PORTS` to its staging project ID.
Run the [saved project check](../../../live-circuit/circuit/agent/frontend/build-ports.staging.test.mjs)
with `node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/build-ports.staging.test.mjs`.
It reads the revision through the signed-in client, replays its saved cases in memory and checks
the assembly request against the provider revisions, contract names and outcome bounds.
Platform ports retain their namespace and null contract names. Only a required field of the
last unconditional local result can take its bounds from the circuit's answer schema.
Verify assembly and live calls separately in Project code.

Check [Run in every SEJ project](../../sla/product-contract.md#run-in-every-sej-project)
against the [canonical Run scenarios](../../../live-circuit/circuit/agent/frontend/data/interface/run-page.v1.feature).
For an API, open the feature, SEJ JSON and Circuit view in turn. **Run** belongs
beside **Window**. Choose **Load input** to copy a case's request or enter JSON
directly. Check the provider names before **Send request**. Compare the lit
operations, provider run IDs and response with the expected outcome. Try invalid
JSON and a changed input. Check that no stale answer survives and that moving a
window does not start another call.

For a request that takes a project, select **Saved project** and press **Load saved project**.
Check the displayed digest and inspect the JSON. The picker reads the saved Build project once.
The input contract selects exact feature text, typed rows, source files, qualification evidence
or the revision. Qualification requires matching files and a held result for every saved example
at that revision. Rerun fixtures in the source project if that evidence is missing. Loading clears
any previous action, document and qualification. Supply those separately and review them before
**Send request**. Loading never sends a request to a provider or changes the source project.

Right-click an operation, its expression or its line number in SEJ JSON. Choose **Set breakpoint** or click the gutter dot. **F9** does the same at the caret. Choose **Debug file** to pause on the selected fixture, then **Run to cursor** on a later operation. An earlier breakpoint still takes precedence. **Shift+F10** opens the menu from the keyboard and **Escape** dismisses it.

Use **Go to definition** on a path to see the value it reads. **Go to references** lists the uses in that file. Choose a line, then move between uses. **Go to circuit component** highlights the owner of the line in the same editor tab. These actions preserve a paused run. The [editor feature](../../../live-circuit/circuit/agent/frontend/data/interface/view-project-file.v1.feature) defines each interaction.

In a saved Build, run the fixtures from Circuit view. Scenario run shows each result and the total. Open the fixtures file in Explorer and choose **Edit fixture** to revise an input, provider answer or expectation. A feature change leaves stale expectations visible. Debug the mismatch, keep the corrected case and check the entire set before assembling again.

For a transformed project, press **Verify** to load the fixture inputs and provider answers for this revision. Select a circuit in Explorer, choose a fixture, toggle a breakpoint in the gutter and press **Debug file**. Follow the same pause in Circuit or SEJ JSON. Check stepping, continue and Debug every fixture. The editor runs the current file against the recorded data. This does not call the repair agent or count as a new verification.

## Generate expressions from canonical rule rows

The [generator project](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=ccf77eba-cfb2-d57a-30e3-eada820c3fb3&view=assembly)
owns generation from typed feature rows. Its first revision uses the shared editor bootstrap
described by `feature-rule` and `feature-case` in the
[editor feature](../../../live-circuit/circuit/agent/frontend/data/interface/view-project-file.v1.feature).
In Build put these directives on separate lines of the feature. They are ordinary comments for
a Gherkin reader outside Project code. The editor reserves the prefix `#@` and refuses unknown rows.

| Row | Meaning |
| --- | --- |
| `#@const step.field = JSON` | Set a request field to that value, keeping its type. |
| `#@map step.field = expression` | Read an input or earlier step, or compose the field. |
| `#@rule step.name = expression` | Name an intermediate value within that local step. |
| `#@rule step = expression` | Return the step's value. Put its named rows first. |
| `#@answer JSON` | Provide an object schema whose contractId property fixes the feature's result contract. |
| `#@case JSON` | Supply a named example's label, given, optional answers, outcome and check. The check object maps result paths to expected values. |

Use dotted references, JSON scalars, lists, records and the pure operations in the
[shared reader](../../../live-circuit/circuit/sej/js/feature-rules.js). For example,
`map(items,item,item.name)` returns the name of each item. A quoted expression produced
by `pathOf`, `literalOf`, `objectOf` or `equalTo` is data. Use `formatOf(template,values)`
to keep a template with its named values, `fromOf(name,path)` to read a named value,
`letOf(bindings,value)` to give a calculation its own scope and `whenOf(test,yes,no)`
to preserve its condition. All four also produce data. A row cannot execute text or start a
provider. Resolve the first named error before saving, then reopen the project and run its
fixtures. A scaffold and an estate admission are separate evidence.

## Check estate compilation

Open the saved feature in a Build project and press **Compile feature**.
Opening a project and typing in the editor use a local draft. Neither starts an estate run.
The [editor scenarios](../../../live-circuit/circuit/agent/frontend/data/interface/view-project-file.v1.feature)
are `estate-compiler` and `compiler-stopped`. The
[Compile Gherkin project](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=2c464eac-0eb7-a354-bcfd-9457ab3672f8&view=assembly)
owns the provider's canonical feature. A project in the IDE alone establishes no active declaration.

The editor resolves `compile-gherkin` from the estate. It sends the saved text including the final
newline and its UTF-8 SHA-256 digest under `feature` in `compile-gherkin-request.v1`. Check the
selected definition, the live run and its declared outcome. Only a confirmed `COMPILED` return
in `compiled-feature.v1` can supply the specification and unbound scaffold. During migration
the editor also requires parity with its draft grammar and replays existing edits and bindings.
The editor keeps the file's field order when the returned JSON has equivalent object keys.
A changed guard, reordered operation or changed working revision stops adoption before a write.
Compare the saved operations, guards and fixtures after reopening. The successful compile
should still say **Ready** in the scenario's evidence on that same revision.

Open a scenario's **Evidence** and inspect **Runs** or `evidence/attempts.json`. Compilation
attempts cover the whole feature. A stop at declaration resolution has no run ID. A compiler
success gives no fixture credit. Check with the
[reader](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=449f5740-77a1-ee64-f387-caee732777c6&view=assembly)
and [extractor](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=8e12232b-b403-1118-3ad9-a0020aef8a25&view=assembly).
The editor tests in `frontend/scenario-evidence.test.mjs` exercise the consumer. Qualify the
provider separately on its own scenarios before publication and activation.

## Bind a Project code verb

Use a Project code edit to keep `scenarios/providers.json`. The file belongs to project metadata and does not change the imported source digest. A file in a repository alone grants no binding. Set `contractId` to `project-providers.v1`, `project` to the current project ID and `sourceRevision` to the SHA-256 digest of the canonical project code, including the `sha256:` prefix. Under `verbs`, supply the roles the project uses.

Each role names a `provider`, its `definitionDigest` (the 64 hex digits in the published operations read), its `inputContract` and its terminal `resultContract`. Review the selected revision before replacing a pin. A press rechecks the project and resolved estate declaration. The outer estate result may carry the experience answer in `output`. The inner answer must satisfy the verb's own contract.

| Role | Request source | Experience answer |
| --- | --- | --- |
| build | Assemble uses the project's current feature digests and interface | software-build-result.v1 |
| transform | The standing import supplies repository and commit. An optional `documents` object names `reading` and `evidence`, each by `kind` and `digest` in project-store. | repository-transformation-result.v1 |
| verify | `request` holds scenario-verification-request.v1 | scenario-verification.v1 |
| publish | `request` holds scenario-publication-request.v1 and must reference the successful verification | published-scenarios.v1 |
| execute | `request` holds scenario-run-request.v1 | scenario-execution-result.v1 |
| debug | `request` holds scenario-debug-request.v1 for a failing case | scenario-debug-result.v1 |

Opening the project only restores saved evidence. On Transform, watch the operation and circuit in Assembly. The live circuit link opens the same run in Explorer. A refused or stale result leaves the saved Assembly available. A successful turn keeps all three scenario files in one edit. Reopening them must recover the same retained answer without another admission.

## Where the source is

- **The page:** `live-circuit/circuit/agent.html`, its look `agent.css`, and `live-circuit/circuit/agent/`. That folder
  holds the registry, contracts, data and `js/`.
- **The look:** the design's stylesheets, copied value for value under `@scope (.ca-surface)`, with a light token set
  of the platform's own. The theme is the shell's (`data-theme` on the surface). Glyphs are the console's sprite,
  which the shell mounts.
- **The words, keys and timings** are the page's data (`data/surface.json`, `keys.json`, `look.json`). Words never
  live in code.
- **The capabilities** the page invokes are `data/commands.json`: each one's ID, how the page invokes it, and what
  follows when it is not published. Its `kind` is one of the product contract's
  [supported operations](../../sla/product-contract.md#capability-invocation-and-execution-characteristics):
  `read`, a synchronous query on its route; `write`, a synchronous command on its `POST` route; or `run`, an
  asynchronous invocation submitted through `POST /sfx/v1/runs`. It also holds the namespace runs are admitted in,
  and the codes that mean "not published". The file keeps its name.
- **The contracts:**
  - `inspection.schema.json` is the proposed run evidence for an object with an `inspection` key.
    `js/inspection.js` renders its facts, relations and value bindings. `js/links.js` constructs only
    Maintenance and Run Analysis destinations and validates their return step. An inspection is read
    once from the line's run. The declaration disclosure separately reads the exact digest under
    `declaration.schema.json`. See the [producer request](../../request-coding-agent-backends-2026-12-08.md#inspection-and-claim-reads).
  - `conversation.schema.json`, `list.schema.json` and `stream.schema.json` are the documents the reads answer, as
    the page reads the design's view data. Align them to the catalogue's own contracts once they are published.
  - `view.schema.json` is what the screen draws, derived from the design's view contract.
  - `program.schema.json` (`agent-program.v2`, which holds every `agent-program.v1` output), `repository.schema.json`
    (`agent-repository.v1`), `code-run.schema.json` (`agent-code-run.v1`) and `proposal.schema.json`
    (`agent-proposal.v1`) are the outputs a line's runs answer. They are a program, a repository's reading, what code
    returned on its examples, and a change proposed to the repository the code came from.
  - `transform.schema.json` holds `data/transform.json`, the vocabulary. It covers:
    - each construct kind and the parts it becomes;
    - each way in, each effect and each verdict;
    - each rounding mode;
    - the ratchet and extract rules;
    - each SEJ operator the design declares;
    - `builds`: the object kinds whose landing builds or updates a circuit, so it carries its SEJ edits.
  - `look.json` `panels` is held by `look.schema.json` through a copy of `sej/contracts/panels.schema.json` in its
    `$defs` (a contract here refers only inside itself). It declares the conversation's panel.
  - `surface.json` holds the words of the engine's levels the page names: `program.reveal`, `program.sej`
    (`preview`, `input`), `repo.group.sej`, `spec` (the outline's and the findings' glyphs), `split` (the handles),
    `repair.mend` (the message an approval sends) and `fixture` (`synthetic`, `kernel`, `resolves`, `through`). The
    strip, fixture and reveal words are Maintenance's `surface.panels`, and the dock's are its `agent.repair`.
  - `inspection.schema.json` admits a fact that is a spec, a source's fixtures or a strip of two sources. Each is
    drawn by the engine, as a line's level is.
- **The modules:**
  - `js/data.js` loads every document and holds each to its contract.
  - `js/app.js` is pure:
    - the state (`initial`, `read`, `listed`, `failed`, `linked`, `lost`);
    - one stream event (`apply`);
    - one of the person's actions (`step`), which names the runs to submit in `send`;
    - what is drawn (`viewOf`, `listOf`, `view`);
    - the keys (`keyCmd`) and Export (`transcriptOf`).
  - `js/parts.js` holds the small drawing parts every line shares (a relation, a list, a guide). `js/repo.js`
    draws a repository's lines, `js/group.js` its circuit group, and `js/reuse.js` reuse's lines.
  - `render` in `js/app.js` draws the screen and collects, as it draws, every output a line opened or shown needs
    and the page has not asked for (`wanted`).
  - `js/page.js` is the controller. It mounts the shell and the surface before any read. It reads, follows the
    stream and admits on the person's word through Maintenance's `started` and `hostAdmissionOf`. It draws with
    Maintenance's `morph` and keeps the screen per device.
  - The page opens the conversation an answer opened by the screen's state, never by its address: the drawing has
    already put the open conversation there. An arrangement's answer names the conversation it moved, and opens
    nothing. A project's page opens at its top each time it is shown; a conversation follows its latest.
  - The shell's live channel on this page is the conversation's stream, in the chip's words (`channelOf`).
- **Code in colour:** every block of code or JSON the page shows is drawn with the app's editor lexer and palette.
  - `js/source-syntax.js` is the app's editor lexer, adopted value for value.
  - `data/languages.json` holds the language profiles under the app's profile contract
    (`contracts/languages.schema.json`): Java, Gherkin, YAML, XML and SQL from the app; JSON, JavaScript, Python, C#
    and sej-decisions as the design drafted them; TypeScript as the Foundry design drafted it. `adopted` names the
    design revision they were taken at. Every other profile is the platform's own, so that every code file a
    repository holds is drawn in colour: a language without a profile is added there, as data, never in code. The profile
    every JSON value is drawn in says `values`, and the one a specification is written in says `specification`. Code
    finds them by that, never by name.
  - `js/syntax.js` draws with them:
    - `sourceOf` draws a file numbered, its read lines marked;
    - `codeOf` and `inlineOf` draw a value;
    - `proseOf` draws a reply's fenced blocks in the language whose `fences` name them.

    A block names its language in `data-language` and never in words.
  - The palette (`wb-ls-syn-*`), numbers, indentation guides and hanging wraps are `agent.css`, copied from the app's
    `workbench-learning.css`.
- **A code file sent** (Code into a circuit): a message that starts a turn with a file whose extension a capability
  `reads` (`data/commands.json`) is submitted as a run of that capability, `read-code-into-circuit`, after
  `keep-agent-attachment`. `page.js` `admit` adds the file's bytes. Its run is the turn, and its output is the turn's
  occurrence with the program in it (`programOf`). A steer or a queued message with a file stays a message.
  The page never reads code's structure itself: the file's language derives it in the estate, and a model answers
  only what the source leaves open (authoring SLA,
  [Source into declarations](../../sla/authoring-sla.md#source-into-declarations)). Since API catalogue generation 34
  the reading is derived from the parse for JavaScript, TypeScript and Python; C# and Java remain open.
- **A code file's program** (Code into a circuit): a line whose object is a program kind (`code`, `construct`,
  `call`, `sej`, `blueprint`, `built`, `parity`, `live`) names the run whose output is the program in
  `object.program`.
  - The page reads that output once, through `/workspace/runs/{id}/output`, when such a line is opened or shown. It
    holds the output to `contracts/program.schema.json` (`agent-program.v2`). A v2 program read from a repository
    names its reading in `repo` and holds no `code`. Its `observed` names the code run whose output is what the code
    returned.
  - `js/program.js` draws each kind from the program:
    - the file with what was read marked;
    - each construct and the part it becomes;
    - each call and its capability;
    - the SEJ beside its lines;
    - the blueprint;
    - the circuit, laid out and drawn by Maintenance's engine (`workbench/js/layout.js`, `draw.js` and `lights.js`),
      each emblem the console's art for its ID;
    - the code and the circuit on every example;
    - the live run, lit as the turn says each step lands.
  - The engine loads only when a program is first read.
  - A program's circuit is never faded: `lit: false`, and `agent.css` keeps a selection's other parts at full
    strength.
- **A repository** (a zip read into circuits): a line whose object is a repository kind (`repo`, `entries`,
  `coverage`, `group`, `rule`, `checks`) names, in `object.repo`, the run whose output is the reading
  (`contracts/repository.schema.json`). The page reads it once, when such a line is opened or shown, and reads the
  group's programs from the runs the reading names. `js/repo.js` draws each kind. `js/group.js` draws the group:
  every circuit a revision pins as one of Maintenance's estate chips, each call between them an arrow, lit as a live
  run reaches each, nothing faded.
- **Reuse** (a codebase's functions made capabilities): a line whose object is a reuse kind (`graph`, `members`,
  `replace`, `tests`, `proposal`) names the reading, and the proposal in `object.proposal`
  (`contracts/proposal.schema.json`). `js/reuse.js` draws the module graph, each member's verdict and effects, each
  function as it was and as it is, the tests run again and the change written. Code is replaced only on the person's
  word, written into the repository where the code lives, against the commit it was read at, with no branch or pull
  request. A file's text is drawn as written (`textOf`), never as a quoted string.
- **The SEJ, the spec, the fixtures and the findings** are the one SEJ engine's (`live-circuit/circuit/sej/`). The page
  keeps no copy of any of it, and only says where each level opens and what it is handed. The engine comes in with the
  first program read (`js/page.js` `loadEngine`); `js/program.js` `engineOf` hands it the engine's data (`J`) and
  Maintenance's words. Until then a level says it is reading.
  - **SEJ by revision:** a program's source at each revision is `revisions[].source`. A `sej` line with a base
    revision draws the engine's strip (`stripOfSources`, `stripHtmlOf`) of the source at the base against the line's
    (`program.js` `stripHtml`). A repository's group draws each circuit's SEJ, run on its example (`repo.js`).
  - **The spec:** every program has its canonical feature spec at revision 1, and each revision keeps it in step. The
    code, the built circuit and a group's opened chip draw the spec level: its outline (`structureOfGherkin`), the
    feature file in colour (`gherkinOf`, the profile that says `specification`) and its findings (`specHtml`). The page
    authors and edits no spec.
  - **The reveal:** every part of a drawn circuit is a button, `{ open: "<line>/part:<part>" }`. It opens the engine's
    `linkedRevealHtmlOf` of the part's piece of the spec (`specOfPart`) beside the SEJ it holds, each expression run
    on the program's example (`program.js` `revealOf`). A part the drawing holds nothing for says so, and the result's
    expression says it is not available yet until Maintenance's `declaration.js` has `returnOf`.
  - **The fixtures:** every fixture of a source runs through the engine (`fixtureRunOf`) with every provider mocked,
    in a world of every program the page has read, by source id. It holds only at its declared outcome with nothing
    caught. Each run is resolved through the kernel `kernelOf` selects: the source's program's profile, else its
    profiled providers' kernel, else the first kernel `sej/data/kernels.json` keeps. Each run is drawn with
    `fixtureHtmlOf`, its kernel and each call's resolution, under `fixture.synthetic`. `js/operators.js` is the
    design's operators, registered with the evaluator on import.
  - **The findings:** `featureFindingsOf` over the source's own fixture runs, each drawn with its rule's level from
    `sej/data/sej.json` `feature.rules`. While a program an approval line would declare has a block-level finding,
    the approval is drawn with it and not offered (`blockingOf`).
  - **Security:** a secret the code reads stays a credential reference. Nothing on the page holds a secret's value,
    every fixtures level says its values are synthetic, and a classified field reaching a model is the engine's
    `classified-to-model` finding.
- **The repair agent's dock** is the shell's panel `agent` (`mountShell({ dock })`), opened by *Agent* in the shell's
  bar. The page draws no dock or button of its own. `js/repairs.js` gives the engine's dock (`sej/js/dock.js`) only
  three things:
  - the world: the estate's programs the dock is handed (`W.estate`) and every program the page has read over
    them, each at its last revision, each approved repair applied by `applySejEdits`. The live page is handed no
    estate, so its world is what it has read; the replay hands it the design's estate (the kept evidence's
    programs), so a pattern approved across the estate has the capabilities the design's has;
  - the open capability: the one inspected from the dock, else the one the opened line names, else the one the
    conversation is about;
  - the person's actions (`repairStep`): open, start, approve, approveRule, auto, pilot, pause, inspect, visit and
    estate.

  Under the dock, each repair opened and not approved draws the engine's strip of the capability before against
  `proveRepair`'s world. A repair approved on a program not yet declared is sent once as the person's own message
  to its conversation, `surface.json` `repair.mend` with the edits as JSON, so the turn writes it at the next
  revision. Nothing is drawn for it until the stream or the read holds it. No program the page reads is a declared
  capability, so the dock admits no `author-capability`.
- **The panels:** the shell declares the rail, the list and the dock (`shell/data/panels.json`). The page declares
  the conversation (`look.json` `panels`, sized by `--thread-w`) and runs `sej/js/splitter.js` `resizable` over it
  after every redraw, with the key `ca-panels` and the words `surface.json` `split`. The page's keys do nothing
  while a handle has focus.
- **Projects:** the list read answers the person's projects, and each conversation names the one it is kept in.
  `arrange-agent-conversation` makes a project (its name, and the next of `look.json`'s colours) and moves a
  conversation into one or out. The project the run made opens its page. A project's page draws its name, the source
  it read, its circuit group and its conversations. A message sent from it starts a conversation kept in it. These
  projects are not the shell's Projects place, and share no data with it.
- **The shell's list:** the place's `list` in `shell/data/navigation.json`, drawn by the `pp-list` block. The page
  hands the shell its items, its groups (the projects) and what it said of its read with
  `shell.list({ items, groups, current, said })`. Each item carries its menu, and the groups carry the naming form.
  The shell sends what a menu, an add or the form asks back to the page whole, as a `pp-list-do` event on the
  document. The page takes it as one action. The navigation holds only the groups' glyph and address key
  (`list.groups`); every word is the page's. A page never draws a list or side panel of its own.
- **The reads, in both apps:** `clients/api/workspace.mjs` passes `/workspace/conversations`,
  `/workspace/conversations/{id}` and `/workspace/conversations/events` to the API host's routes:
  `/sfx/v1/conversations`, `/sfx/v1/conversations/{id}` and `/sfx/v1/conversation-events`, a route of its own
  because sfx-api's catalogue refuses one a conversation's address would also match.

## Project code: repository transformation

Project code (`/circuit/agent?frontend=project&project=<id>`) is the coding agent's IDE for a project. An engineer
presses six verbs (Build, Transform, Verify, Publish, Execute and Debug), and the agent does the work behind each, in a
workspace whose every window the engineer arranges (Arrange), reading and writing a built circuit's expressions in a
language the engineer uses (Edit). Every IDE in the application holds the same experience
contracts, SideFX Foundry's included, drawn by the same shared modules and data. What it
shows and why is [Project code transforms a repository](../../frontend-kernel/project-scenarios.md); the needs and
what meets each are the [request](../../request-scenario-resolution-backends-2026-12-21.md).

- **The experience contract comes first.** `agent/frontend/data/resolution/experience-contract.json` declares the
  service `repository-transformation`, one canonical feature per scene (`frontend/data/resolution/features/`), and a
  consumer contract for every consumer, the agent and its models included. Change a feature's Gherkin first.
- **Every contract a consumer names has its schema,** one file per id under `agent/frontend/contracts/flow/`, listed
  in `agent/registry.json`. A versioned one requires its own `contractId`. Each scene starts from its own request and
  ends on its own outcome:

  | Scene | Request | Outcome | Decided by |
  | --- | --- | --- | --- |
  | Build | `software-build-request.v1` | `software-build-result.v1` | `assemble-software` |
  | Arrange | `workspace-layout-request.v1` | `workspace-layout-result.v1` | `workspace-layout-js` |
  | Edit | `circuit-language-edit-request.v1` | `circuit-language-edit-result.v1` | `apply-circuit-edit` |
  | Prove | `end-to-end-proof-request.v1` | `end-to-end-proof-result.v1` | `compare-kernel-runs` |
  | Transform | `repository-transformation-request.v1` | `repository-transformation-result.v1` | `transformation-agent` |
  | Verify | `scenario-verification-request.v1` | `scenario-verification.v1` | `verify-scenario` |
  | Publish | `scenario-publication-request.v1` | `published-scenarios.v1` | `publish-project-scenarios` |
  | Execute | `scenario-run-request.v1` | `scenario-execution-result.v1` | `invocation-join` |
  | Debug | `scenario-debug-request.v1` | `scenario-debug-result.v1` | `verify-scenario` |

  Hold each request to its contract before it is sent, and each value where it is produced and where it is
  consumed. The agent's turn ends on its scene's outcome as its producer wrote it: never set another `contractId`,
  never end on a status the scene doesn't declare. Execute is no agent turn: the circuit view sends its request
  straight to `run-scenario-circuit`.
- **Build, Arrange and Edit work by rule, in the page.** `agent/js/build.js` is Build: the Gherkin compiler, the binder's
  stage, the editor's completions, the coverage verifier (the shared engine's `sej/js/coverage.js`, trying each
  outcome's condition at its boundary values) and assembly, its presses `build:<command>` and the need each waits on
  in a project (`buildNeedOf`). Build is BUILT only when every fixture holds and every input reaches an outcome, and
  what was built stays built (the kept manifest) until it is assembled again; a change since is `changed`, never
  lost. `agent/js/language.js` is Edit: a built circuit's expressions written in a language profile
  (`frontend/data/resolution/languages/`, contract `sej/contracts/language-profile.schema.json`) and read back by the
  shared engine's `sej/js/expression.js`, by rule, never code. A draft is applied only when every fixture holds and its
  two evaluations agree on the current revision; its presses are `lang:<command>` and each waits on its need in a
  project (`langNeedOf`). Its words, stages and tiles are served (`frontend/data/resolution/build-words.json`); its example,
  the transformation agent, is kept evidence only. Every window is laid out by the shared engine's
  `sej/js/windows.js` from `frontend/data/resolution/windows.json` (contract `sej/contracts/windows.schema.json`):
  the page hands it the windows it draws and names no window's size, place or orientation. What an engineer's
  move comes to is decided by Arrange's own circuit, `agent/js/arrange-workspace.sej.json`, written from its
  feature: change the rules or the cases there, never in the page. `sej/js/arranging.js` only reports the pointer
  and the keys, and `arranged` in `agent/js/resolution-view.js` answers the circuit's two providers. A circuit
  written from a feature gets no test file of its own: `circuits.test.mjs` finds each one, compiles it from its
  feature, runs its cases and holds them to the feature's contracts. Add a case to the feature. On a project the agent
  (or, in Build, the Inspector) is a window of the workspace: the shell's dock adapter answers `'page'`, so the
  shell's Agent shows and hides that window and its panel stays empty. The arrangement is kept on the device
  (`sfx.project.layout`) and stands again on the next visit; a layout named and kept by digest waits on
  `keep-layout`.
- **Each scenario shows its evidence.** `agent/js/scenario-evidence.js` works out what a scenario of a Build project has behind
  it: its Gherkin, compiled SEJ, bindings, fixtures and runs, and one status with its reason. Explorer lists the scenarios
  under the feature file. Selecting one or pressing **Evidence** beside its title in the editor
  (`build:scenario:<id>`) reveals Scenario run without executing anything. Pressing **Run** on an
  unfinished circuit records a preflight even before the input editor opens. Inspect **Runs** for the stage,
  revision and scope. A historical bind failure cannot explain a missing binding on a new revision.
  Wait for **Saved** after readback or retry the failed save. Reopen to verify persistence.
  What was tried is kept in the project as `evidence/attempts.json`
  (`frontend/contracts/project-attempts.schema.json`), outside the revision it is about. A run's outcome is read by the
  shared engine's `outcomeReceipt` (`sej/js/estate-fixtures.js`), here and in Explorer. The Gherkin compiler leaves a step
  the project works out itself with no provider and an open rule (`build:write:<step>`), and writes a request's method and
  url from the address its row gives. A row that begins `Only when checked.status is "MATCHED"` has its request sent only on
  that answer (`sej/js/feature.js` `conditionOf`). The governing text is
  [scenario evidence in Project code](../../sla/product-contract.md#scenario-evidence-in-project-code). The proof is
  `frontend/scenario-evidence.test.mjs`.
- **Prove a provider stop.** Name the case in the scenario's Examples and use **Write fixture**.
  Keep `label`, `given` and the preceding calls' `answers`. For an unavailable response, omit the target
  answer and set `fault` to `{"step":"revision","kind":"no-response"}`. Set `expect` to
  `{"stop":{"step":"revision","code":"RUN_NOT_CONFIRMED"}}`. For a conflicting contract, supply
  the target answer, use `kind` of `receipt` and include the conflicting `outcomeContractId` and
  `outcomeVariant` under `fault.receipt`. Expect `OUTCOME_CONTRACT_MISMATCH` at that call.
  Use the actual step name in both places. **Run fixtures** verifies the request through the
  kernel and the return through the same check as a live request. Reopen the scenario and check
  **Refusal only** and the exact reason. The cases live in `fixtures/provider-stops.v1.json` on
  the project revision. They stay separate from ordinary fixtures that must reach an outcome.
- **Classified values are redacted, never refused.** A value a declaration classifies reaches a model only through
  its `x-redact`: its digest, or masked where it stands. Nothing a model or the agent sees holds a secret's value.
- **Ranges are found by content** (`{circuit, content, steps}`), never by a step's or a function's name or position,
  and evidence is read only at its own revision's digest.
- **Tests are data.** A consumer's behavior is proven by fixtures kept as JSON, one file per consumer under
  `tools/frontend-kernel/page/fixtures/consumers/`, held to `tools/frontend-kernel/page/contracts/consumer-fixtures.schema.json`
  and run by `tools/frontend-kernel/page/consumer-fixtures.test.mjs`. Each fixture names the clause of its consumer
  contract it proves (a JSON pointer such as `/never/3`), a change to a shared starting state
  (`tools/frontend-kernel/page/consumer-bases.mjs`) and what it must reach. A clause no fixture proves yet is a todo,
  never a pass. Add a case as a fixture, not as test code.
- **Checking it:** `agent/frontend/resolution-contracts.test.mjs` holds the contracts and the features,
  `agent/frontend/resolution-flow.test.mjs` the flow contracts, `agent/frontend/resolution.test.mjs` replays the eight
  scenes from the kept evidence, `agent/frontend/language.test.mjs` holds Edit's languages (every expression read back
  to the SEJ it came from, every refusal reached in each language), `sej/coverage.test.mjs` the coverage verifier, drags and keys included, holding every beat's arrangement to its contract with no
  window under its least size, and `node --import ./tools/frontend-kernel/register.mjs tools/coverage/coverage.mjs
  scenario-resolution --verify` holds the map. A replay proves the views, never the address: walk a real project's
  address too (`tools/frontend-kernel/page/project-address.mjs`).

### Build and Arrange adopted (December 23, 2026)

A dated record. Project code took the design's Build (`build-software.v1`) and Arrange (`arrange-workspace.v1`) with
the experience contract, contracts, data and coverage map at the design's commit `f77c2190`, which also closes the
design's share of the [contract-traceability audit](../../frontend-kernel/contract-traceability-2026-12-22.md).

- **Held locally:** the seven scenes replay beat by beat (109 beats), every arrangement holds its contract, the
  contracts, flow, guard, agent, shared engine and deploy checks pass.
- **The agent's forms write the adopted outcomes (order of work step 3):** every scene's outcome carries
  `handled`, read from the producer's own record. Verify writes each case's `input`, `answers` and `effects`,
  and its request names the working project by its `working-project.v1` digest, stale when a buffer changed
  since. Transform keeps every document it made by digest (`projects/{project}/{kind}/{digest}.json`) and names
  them, with `project`, `agent` (the software manifest Build assembled, handed in with the turn),
  `coverage.unread` and `exception.observations`. Publish keeps the scenarios document apart, names the working
  project as its `manifest`, and returns a receipt for every write with the digest read back. Debug proposes a
  repair with its reason and applies it only when a later request carries the engineer's approval of that
  repair's digest; its issue is the request less that approval. The runner keeps each visit's `calls`, with
  whose answer each is, and refuses a controlled answer in a project run. Component source names its revision,
  its SEJ and, for each range, the operation it serves, its lines and content, or why it is unavailable.
  `resolution-debug.test.mjs` and `propose.test.mjs` pass.
- **The reader reads every file:** `readPageProject` (`agent/js/page-project.js`) links the page from its entry as
  before, then asks the code reader for every other script and typed script, and inventories every other file as
  data. It answers project-facts.v1's inventory: each file by path, digest and the language its profile names
  (`data/languages.json`), each hole listed for the model by path, line and construct, and `unread` with each file
  left unread and why. A file with a hole, or one the reader refuses, is left unread. A module read whole beside
  the page is kept as `unlinked`, outside the frame. Transform holds the reader's inventory as its facts, and an
  inventory of other bytes is a stale reading. The reader's own fixtures (`read-code-into-circuit.json`, the
  `code` subject) prove both of its never clauses.
- **An excerpt is a step left unplaced:** every fixture in `consumer-fixtures.test.mjs` passes, except the ones
  marked TODO. `transform-without-competitor` answers `UNTRANSFORMED`. Two of the design's four files are excerpts:
  - `agent/js/drawings.js` is lines from 59 of its origin. It calls `drawingPath`, `checkedRows` and `readDrawing`,
    which it never declares.
  - `agent/js/page.js` is lines from 1425 of its origin. It starts inside a function and never closes it, so the
    reader refuses it as `INVALID_SYNTAX`.

  No rule can read either one whole, so the turn names each as a step left unplaced.
  `transform-every-step-placed` holds `TRANSFORMED` on whole files. (The app's own `drawings.js` was removed on
  December 29 with the earlier project editor. The design's excerpt stays in its project.)
- **Owed by Publish and Debug:** Publish still refuses by throwing its code rather than answering UNPUBLISHED with a
  reason, and Debug doesn't yet check the approver against the run's admission.
- **Owed by the import:** the code reader's contract says it is the import, and never caps files, characters or
  languages. `githubSnapshot` (`agent/js/github-project.js`) still takes only scripts and typed scripts outside
  tests, configs, type declarations and dot folders. It refuses more than 98 of them, more than about 1 MB, or a
  line longer than 100,000 characters. Every file of the commit is to be imported, and each one not code inventoried as data.
- **Owed by Foundry:** Foundry's IDE holds the same contracts (the rule in
  [scenario-driven architecture](../../scenario-driven-architecture.md)). Its page still lays its panes out itself;
  it takes `sej/js/windows.js` with a windows document of its own windows, Build through `agent/js/build.js`, and
  the editor's scenarios, replayed by its `scenes.test.mjs` as Project code's are.
- **Not yet walked:** the live address in both apps, and the shell's parity recordings after its dock change.

### Prove and Edit's revision adopted (December 23, 2026)

The design at sfx-website `c1530750` (the owner's pin of 2026-12-23) adds the ninth scene, Prove: a backend and a
frontend capability built as Build builds any software and proved end to end on every kernel
(`prove-capability-end-to-end.v1`). Edit now starts on the circuit Prove proved. Each claim names its level.

- **Adopted (rule, test):** `agent/js/prove.js`, wired through `resolution-view.js`; the contracts
  `resolution-prove`, `resolution-build-project` and the flow contracts `end-to-end-proof-request.v1`,
  `end-to-end-proof-result.v1`, `kernel-comparison.v1` and `program-admission.v1`; the four language profiles
  (Node, Java, C#, Python) under the shared engine's `language-profile` contract; the design's expression engine
  (`sej/js/expression.js`); `language.js` reading a project's data and its providers' recorded answers; and the
  editor's provider and database folders (802be68e). The proof, its plan and the two projects are kept evidence
  in `resolution.json.gz`, never served.
- **Held by test:** every scene replays (`resolution.test.mjs`); Prove reads every count off the recorded proof,
  before the repair and after it, and a proof of fewer fixtures counts fewer; the proof is refused once an input it
  names has changed or it records a failure; PROVEN holds exactly when the outcome contract says, over the record
  and the contract's example; the language test holds all four profiles: every expression reads back to its SEJ
  and every refusal code is reached in each.
- **Departures from the design, each a defect for the owner to settle there:**
  - `kept()` wraps an integer by two's complement through `BigInt`; the design's copy adds half the span in floating
    point, so at 64 bits `1 + 2` is 0 (`sej/expression.test.mjs`).
  - `contextAt` takes an object's field as a value of its own, as the projection writes it; the design's copy takes
    the field map for an operator, so `projectAt` writes `order.id` where the file holds `order?.id ?? null`.
  - The Prove contract's `"format": "date"` is a pattern: the contract checker supports only `date-time`. The
    contract has no root shape, so the served words are held to `#/$defs/view` by the bundle.
  - `resolution-screens` keeps the platform's copy: the design's names `run-output.draft.json` by a relative `$ref`.
  - `scenario-verification.v1`'s rules row requires a fixture and its holds, with conditionals; the design's
    requires a twin, a disposition and a reversal while its own reason names fixtures with no twin.
  - The surface's workspace paths add `project` (`build-project.json`) and `edits` (`edits`). The design keeps stage
    edits flat, as `<project>/<stage>.json`, and the document beside the folder.
  - The proof's engine inputs (`../circuit-maintenance/js/`) are the design's engine at its revision, so the
    proof is evidence of the design's engine, not the platform's.
  - Prove writes the backend's and frontend's stages as typed edits, each under the part it writes, because Build's
    circuit here is what was written (`build.js` `writtenOf`), not the data's stages. The bundle gives the binder the
    ports each kept project's binder declares, as it does Build's own.
- **Red, and whose:**
  - Prove's beat 5 (read-implementation): `build:part:kernel:java` isn't drawn. `console-layout.js` stands each
    provider under one kernel (`kernelsHeld`). Owed by the console layout.
  - A live Build project's document departs from `resolution-build-project`
    (`resolution-contracts.test.mjs`): a replay's project is `null`; features and stage edits are workspace paths
    (`features/…`, `edits/…`) where the contract wants `data/projects/<project>/…`; Build's own project has no
    implementation (`minItems` 1); and the document carries the bundle's `text` and `digest` on implementations,
    `path`, `language`, `text` and `digest` on the database, and the repair as an object. The contract stays as
    adopted. Owed by `build.js` `buildProject`, or the owner's word on the contract.
  - `build-live.test.mjs` 4: reopening the replay's project from its kept files (`reopenBuild`) can't rebuild
    the whole steps and conditions Prove's project writes; it passed before only because both sides were the bare
    scaffold. Owed by `build.js`.
- **Owed:** live Prove through our own kernels (C#, Node, Python and Java), the catalogue commands it names
  (`admit-sej-program`, `compare-kernel-runs`), and the walk of the live address in both apps.

### The fixture and adapter generators adopted (December 23, 2026)

The design at `1e3cfd13` builds two generators into the scenes. The fixture generator keeps a fixture for every path,
for the engineer to name. The adapter generator writes a database port in every kernel's language from the engineer's
recipe. Project code's circuit pane is now a toolbar and the circuit, in Build, Prove, Edit and Arrange. Each claim
names its level.

- **Adopted (rule, test):**
  - The flow contracts `adapter-generation.v1`, `adapter-recipe.v1` and `fixture-generation.v1`, and the revised
    `resolution-build`, `resolution-build-project`, `resolution-prove` and `resolution-build-words`.
  - The shared engine's `adapter-profile` and `adapter-recipe` contracts. Its `sej/js/paths.js` (the fixture
    generator) and `sej/js/adapter.js` (the adapter generator).
  - Build's stage `fixtures` is generated: Generate fixtures, then each fixture named. The toolbar replaced the
    tiles. The circuit carries a fixtures lane (`console-layout.js` `wideView`), pressed to run every fixture or
    drive one.
  - Prove gains Adapters and Fixtures. Its repair is a revision of the parting kernel's adapter rules.
  - The kept shop project keeps no provider file: the bundle writes each port from the recipe.
- **Held by test:**
  - All eleven scene replays, Prove's handled counts included.
  - `build-live`, `build-page` and `live-build`, including Generate on recorded answers and reopening generated
    ports.
  - The guards and the coverage tests.
  - scenario-resolution's ledger: 144/144 beats and 24/24 contracts. Styles carry 1397/1397 declarations, and the
    circuit CSS carries 4385/4385.
- **Departures from the design:**
  - `expression.js` exports the design's `typeIn` as `typeOfSchema`, since every page's `typeIn` types into a field.
  - Prove names the fixtures file by the values language's extension, and its revision helper `proofRevision`.
  - Reopening restores generated ports and a rules repair from the kept files (`adaptedIn`, `repairedIn`).
  - `needOfPress` maps a part pressed on the circuit to its press before the gate (`pressedAs`).
- **Not served (page):** the page records no project's own run. On a live project, Generate fixtures is offered
  once every condition is written, and it waits on `generate-fixtures`. That need isn't declared. Its row has no
  request contract of its own (REQUEST_UNCOMPOSED), which is the owner's to decide with the other UNCOMPOSED rows.
  Until then a live project can't reach BUILT. Tests hand the greeter's recorded answers in as test data.
- **Owed:**
  - `generate-fixtures` and `generate-adapters` declared in the catalogue.
  - The catalogue's consumer record lacks `admit-program`, `compare-kernels`, `generate-fixtures` and
    `generate-adapters`, Prove's beats and their makes.
  - 80 captures in both apps.
  - The live walk.
  - Slow suites: the scene replay takes 106 s, console and workbench 3 min 24 s.

### Folded tool windows and the Scenario run adopted (December 23, 2026)

The design at `bedbda3d` writes its interface decisions as scenarios first
([the rule](../../scenario-driven-architecture.md#how-it-is-held)). Arrange gains a fold chapter with four
scenarios: the Inspector slides out for a record, folds again when the work moves on, the Explorer slides out to
reveal a path, and a window pinned open stays. Every mode opens with the Explorer and the Inspector (the agent,
outside Build) folded to their edges. Each pane's tiles become a status line under the view, and a Scenario run
window stands under the work. Each claim names its level.

- **Adopted (rule, test):**
  - `arrange-workspace.v1.feature`, now 17 scenarios. The served experience contract, `needs.json` (the four beats
    join `arrange-windows`), `windows.json`, and `surface.json`'s `noStep`.
  - The shared engine's `windows.js` `slidOf`: a slid-out window stands back in the room it folded from, so it never
    covers the work. Its `visual.js` `visualGherkin` draws the step's scenario as Gherkin with a data table under
    each clause.
  - The view's `peeked`: a folded window slides out when a press opens a record, reveals a path or the agent
    speaks. Its `scenarioRun` fills the Scenario run window. The status line (`statusLine`) and the panes'
    toolbars (`pane`, `revCmds`, `runCmds`, `verbCmd`) replace the tiles. A chip's cases stand in its circuit's
    Given (`chipFixtures`), pressed as runs (`fixtureTarget`, the `cases` press).
  - The design's stylesheet hunks, mirrored into `agent/frontend.css`.
  - The coverage map at `sha256:e561fb75…`: 148 beats, 34 screens and 154 captures.
- **Held by test:**
  - All eleven scene replays, including the four fold beats. A fixture pressed on a chip runs its case, and the
    Explorer slid out on Rules keeps the tracked file. Both checks are ported from the design's own.
  - The agent suites, the shared engine, the shell, deploy, Foundry and verification.
  - The gate's pieces: 24/24 contracts held, and 1463/1463 declarations carried.
- **Departures from the design:**
  - Circuits are still drawn by the ontology chip (`projectChip`, `wideChipSvg`), cached per fixtures list as the
    design caches them.
  - In a project, a chip's fixtures light only once Verify has answered: inspecting a chip runs nothing and never
    counts a missing verification as a counterexample.
  - Rules without a served resolver draws its need as a pane with the status line.
  - `pressedAs` takes the bundle, so `needOfPress` maps chip and resolver fixtures as `press` does.
- **Captured (page):** both apps, visibly. Every screen drew with no error, warning or admission: web 83/86, desktop
  68/68. The capture module reads the step's evidence from the Scenario run window (`.sr-scen .step-show`), where
  the design now draws it. The gate holds 148/148 beats and 34/34 screens, and writes its evidence record against
  the new map.
- **Still red, and why:**
  - The build-project contract test now also plays Arrange, because its fold beats press Build's parts. It finds
    the same eight owner choices on Arrange as on Build: flat paths, and `implementations` minItems 1.
  - Panels `assembly` and `rules`: their handles no longer size them. The design's `pane()` wraps them in
    `sr-win sr-ide`, and its own rule `.sr-win.sr-ide > .lens { flex: 1 1 auto }` outranks
    `.lens.sr-asml { flex: 0 0 var(--sr-asm) }`. So they fill their windows, which the workspace's splits size,
    while the design's map still declares them as handle-sized panels. That is the design's to settle. Panel
    `evidence` is drawn on no capture, as before this round.
  - 82 kernel findings, first seen now that the captures reach Prove's and Language's screens:
    - 76: the generated `orders-db` port is drawn under each of its four kernels with a wire to each, where
      decision 11 says one wire.
    - 6: `place-order` stands under `node-page` while its run's kernel is `node`.

    Both come from the `1e3cfd13` round; nothing here changes kernel drawing.

### One New project, and a list that folds (December 24, 2026)

The owner found two interface problems, and each fix was written first as a Gherkin feature for UX to evaluate
([the rule](../../scenario-driven-architecture.md#how-it-is-held)). The owner chose the recommended design for each.

- **One New project.** With no project chosen, Project code stacked three ways to start: a GitHub import,
  **New project** (an empty project, which opens in Transform) and **New SEJ project** (which opens in Build). Their
  words differed, nothing said how they differed, and one Create was lit with no name while the other stayed grey
  without saying why.
  [`start-project.v1.feature`](../../../live-circuit/circuit/agent/frontend/data/interface/start-project.v1.feature)
  replaces them with one New project: its name, what it starts from (New software, A GitHub repository, or Empty),
  where each opens, and one Create. Create stays unlit and says what it waits for. New software is offered only
  where Build draws a project of the engineer's own (`sejOffered`). A repository's project is named after it unless
  the engineer names it. Empty is for code brought from a conversation: Project code's Explorer writes no new file.
  - **Built (rule, test):** `ide.js` `newProjectHtml`, `startWaits` and `startRequest`. What Create asks is the
    feature's own input (`project-start-request.v1`), each field held to its schema. `page.js` dispatches Create by
    the start. The agent registry's `interface` lists the feature, served as text. `start-project.test.mjs` holds
    the six scenarios.
  - **Walked (desktop and web, from this checkout, reads only):** with no project chosen, the three starts showed
    and Create stood unlit, saying "Waits for what it starts from." New software waited for a name, then for how its
    user reaches it, then lit. A GitHub repository waited for the address, then lit. Empty lit at once. Create was
    never pressed, because it makes a real project. `start-refused` is held by the test alone.
- **The Coding agent's list folds.**
  [`fold-place-list.v1.feature`](../../../live-circuit/circuit/shell/data/features/fold-place-list.v1.feature)
  (five scenarios): the list stands open while nothing is chosen, and folds to a tab on the rail's edge while a
  project or conversation is open. Pressing the tab slides it out beside the page, covering nothing. Choosing
  another item, or pressing in the page, folds it again. Pinned, it stays open, and the pin is kept on this device
  (`sfx.list`). Only the coding agent's list folds.
  - **Built (rule, test):** `shell.js` `openOf`, `foldOf` and `folding`, and the list block's tab and pin. The
    navigation's `list.fold` holds the words. The shell registry's `features` lists the feature, served as text. The
    shell suite holds the five scenarios. The parity check's new `fold` cell makes 252 cells per app.
  - **Project code hands the shell its list.** Before this, a project's Project code left the list with nothing
    current, so the list could not fold beside it. `page.js` `drawProject` now lights the project whose code is open,
    as Frontend kernel's screens do.
  - **Walked (desktop and web, from this checkout, reads only):** the list stood open with nothing chosen (216 px)
    and folded to its tab (34 px) on a conversation. The tab slid it out, and choosing another conversation or
    pressing in the page folded it again. Pinned, it stayed open on another project and after a reload. Unpinned, it
    folded. On a project's Project code, the list folded. Both apps' parity recordings hold, 252 of 252 cells each.

### Estate capabilities become one project (December 26, 2026)

New project › Estate capabilities converts the capabilities chosen, and those they call, into one project. The estate capability
[`convert-estate-capabilities`](../../../tools/estate-changes/convert-estate-capabilities/README.md) does the converting; the
page asks it for up to 25 at a time, checks every text and saves the files.

- **Scenarios.** `select-shown`, `start-estate`, `name-estate-gaps`, `nothing-converted` and `reopen-estate` in
  `start-project.v1.feature`; `run-converted` and `converted-moved-on` in `run-page.v1.feature`.
- **Source.** `estate-project.js` converts (`convertEstate`), opens (`convertedWorkspace`) and runs (`runConverted`).
  `github-project.js` saves a large project in parts. `sej/js/published.js` `wholeGraph` reads a stored declaration on its own.
- **Older projects.** One made before this keeps only its membership, and still reads the estate when it opens.
- **Check it.** `converted-project.test.mjs` runs on rows staging answered. In the app, create a project, reopen it from the
  list and press Run on the kernel on a capability that only reads.

### Develop a UI from a retained run

Follow [Start a project](../../../live-circuit/circuit/agent/frontend/data/interface/start-project.v1.feature) and
[Build and run the software from a source run](../../../live-circuit/circuit/agent/frontend/data/interface/run-project.v1.feature).
The [request contract](../../../live-circuit/circuit/agent/frontend/contracts/run-project.schema.json) and
[estate project contract](../../../live-circuit/circuit/agent/frontend/contracts/estate-project.schema.json) bind the actions and saved reference.

1. In **Project code → New project**, name the project, select **A run**, and paste a Live circuit link, an Experience link or a run ID. Select **Create a user interface**. Build opens **Run experience** with the same components as [Explorer Experience](../capability-experience/README.md).
2. In **Estate capabilities**, open **project.json**. **Source run** links back to Explorer. Each visit opens the saved SEJ and selects that visit's fixture. Follow **Canonical feature** to its Gherkin. The project retains the run ID and reads its evidence again on reopen.
3. Press **Run fixtures** there for the complete recorded invocations. Inspect the first named gap or failure at its cursor. A child invoked several times has several fixtures. A continuation runs inside its invocation.
4. In **Build**, compile the page's own Gherkin, bind the provider and check the page cases. **Assemble** also replays the source run and needs a reviewed assembler binding. **Run live** opens a request for the working circuit. Review the input and provider before **Send request**. To call a converted entry directly, use **Run live** on that circuit in Estate capabilities.
5. For a built page without a custom form, **Run** opens the request from the manifest's pinned circuit. **Send request** follows each admitted provider on its own stream. Select any child call or scenario visit to see its circuit at that event. **Follow live** resumes following without sending a second request. Changing the input clears the previous response and trace.
6. Assembly checks the exact manifest digest, circuit, feature and fixture counts. If the operations read omits a status schema, coverage can use only the matching saved provider revision and contracts. An unbounded status blocks assembly. The [signed-in staging check](../../../live-circuit/circuit/agent/frontend/run-project.staging.test.mjs) compares visits with retained stream evidence and checks the assembly envelope without admitting runs.

The [project behavior contract](../../../live-circuit/circuit/agent/frontend/data/project-behavior.json) binds
`start-run-ui`, `run-experience` and `request-experience` to the [generator](../../../live-circuit/circuit/agent/js/project-experience.js)
and the [shared Experience controller](../../../live-circuit/circuit/agent/js/run-experience.js).
Open **Estate capabilities → experience/run.json** to inspect the source run, circuit revisions, authored component contracts and rules for deriving the remaining components.
The project keeps no report values in that file. Reopening reads the recorded evidence without admitting a run.
Projects created before this file was introduced resolve their bindings in memory. A saved binding that disagrees with the source or registered contracts stops the view.
The [creation check](../../../live-circuit/circuit/agent/frontend/converted-project.test.mjs) checks the saved files and a mismatched run.

The [signed-in acceptance check](../../../live-circuit/circuit/agent/frontend/run-project.staging.test.mjs) reads
the [MSFT project](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=06172575-7edd-fef3-21b5-110e9c9675ba&view=assembly)
and its [source run](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=request-capability-from-objective-v3&run=47acf817-a698-445a-af1c-21ec42108ed4&look=estate&at=observe&n=1).
Set `SFX_CHECK_RUN_PROJECT=1` for that test. The source run reached 17 distinct scenarios in 40 visits across 38 invocations.
The page's three authored cases are separate from those visits. The check admits no runs. It compares the
[assembler's saved Gherkin](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=100adcb6-9c76-2505-7f97-3fbac9106134&view=assembly)
with the selected estate feature, the project's binding with the resolved declaration, and the
[build receipt](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=assemble-software&run=6af39f8f-3de6-47d7-9558-9e1ead364e83&look=estate&at=observe&n=1)
with the saved manifest and every file it names. It compares the 29 child calls and 30 scenario visits of the
[assembled page's live request](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=generate-executive-financial-report&run=cb1e08c0-c572-8565-b927-9aaaeeaf2ba2&look=estate&at=observe&n=1)
with the viewer's rows. Report generation, retention and delivery have separate evidence from financial validation.
The fixture report has five errors and four warnings. The earlier live report has four errors and three warnings.
The [live request checked in the SEJ inspector](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=generate-executive-financial-report&run=24fcd62e-25c5-e236-bb24-388c87542f8f&look=estate&at=observe&n=1) has five errors and four warnings. The inspector shows 181 operations and 533 expressions across 30 invocations.
Each trace contains 29 child calls, 30 scenario visits and 30 returns.

#### MSFT validation regressions

The [reviewable regression contract](../../../live-circuit/circuit/agent/frontend/fixtures/report-findings.json) binds the saved page's
`validation-findings` scenario to the canonical circuits, source visits and affected operations.
The [signed-in check](../../../live-circuit/circuit/agent/frontend/run-project.staging.test.mjs) verifies the original failures separately from any later repair.
In Project code, open **Inspect SEJ** on the MSFT fixture or open the 24fcd62e request in **Previous runs**. The numbers below are operation cursors.

| Circuit | Fixture / live | Evidence to check |
| --- | --- | --- |
| Read Yahoo financial statements | 997 / 850 | The statement rows include calculated capital expenditure, indirect operating cash flow, diluted weighted average shares and net income available to common stockholders. Ordinary Shares Number is absent. |
| Normalize financial position | 1484, 1486 / 1337, 1339 | The provider returned trailing interest expense. The trailing EBITDA entry only has metadata. The normalizer requires a dated pair. It also looks for the older statement labels and falls back to the financial-data free cash flow and reported EPS. |
| Score financial performance | 1495 / 1348 | Current outstanding shares are available. The DCF has no balance-sheet shares. The P/B validator reads only the latter even though the two reported P/B values agree. |
| Analyze financial position | 1504 / 1357 | Annual coverage and trailing coverage are distinct. The trailing ratio has no supported pair. Preserve the period, currency and source for both sides. |
| Generate executive financial report | 1833, 1835, 1837 / 1686, 1688, 1690 | Render, calculation validation and commentary validation. Six of 26 calculation checks failed before three of 15 commentary checks failed. |

In the original fixture, the two statement cash-flow rows imply 59,957 million in free cash flow. The normalizer selected a different provider's 2,994.125056 million.
The trailing income identity gives 136,061.10212 million. The statement's normalized income is 134,375 million.
Mapping the new labels alone cannot reconcile that difference. Keep both values and the basis of any adjustment.

Both reports have untitled insights and unmatched figures. The liquidity maximum appears in the rendered scorecard.
The fixture also uses “out of” for component scores, which the validator treats as an overall score quote.
The live commentary names trailing P/E without its value. Retain both cases even if model wording changes.

To check a later saved live request set `SFX_CHECK_RUN_PROJECT=1` and `SFX_REPORT_CANDIDATE_RUN` to its ID for the signed-in check.
The check requires a recorded project request, a successful MSFT report, matching document digests, retention and delivery, and all 41 checks passing without warnings.
Set `SFX_REPORT_FIXTURE_RUN` to check a fresh OV3 capture with the same saved project. The signed-in check replays the whole run and then exercises the built page with its linked report invocation. Both checks preserve the original regression cases.

The approved staging-only procedure repair was checked against [OV3 capture 86cdd527](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=request-capability-from-objective-v3&run=86cdd527-9bf2-568f-0495-0e5a66ce3af0&look=estate&at=observe&n=1). Its 38 invocations cover 40 visits. The linked report has 30 invocations. All 26 calculations and 15 commentary checks passed. The two validation procedures and the rules digest remain pinned in the regression contract. The original fixture still records its original provider answers.

| Staging procedure in analysis | Change checked | Readback SHA-256 |
| --- | --- | --- |
| `finance_position_statement_inputs` | Recognize the statement labels and keep dates and units with each source. | `bf47a9ac764b6c7e95964314ea68fc35b0ece2da8eca5e2f504aeef18b9ee310` |
| `finance_position_normalize_step` | Keep reported and reconciled earnings separately. Reconcile free cash flow, dated shares and same-period coverage. | `bc94c46a3044d7444bb1014e454ba7781dfc4f98587ecae91dfca81e4a1f7f6b` |
| `finance_fpa_score_step` | Provide component maxima and the discount to market from intrinsic value and price. | `3d3818c37428ed178f0881fc0738cd118dd0999fddecbdbe15b1cab8bb58ca89` |
| `finance_executive_report_review` | Require commentary to bind figures to measures and periods. Distinguish component points from the overall score. | `64a6f4ecdcf449fff974886814227de3386c7b62bdf3af6568995e8693d1dfbf` |
| `finance_executive_report_render` | Supply titles, use scorecard evidence and apply the quoted multiple's precision to its named mentions while preserving annual ratios. | `d7752e348996f02481d899e04deaad893bcfd6eb0aca74c67c24a1000fc7425d` |
Fixture replay uses recorded provider answers. An unchanged replay reproduces the original findings. A repair needs separate evidence from the changed providers and the calling report.

### Generate an executive report in Project code

Open [MSFT Executive Report UI](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=06172575-7edd-fef3-21b5-110e9c9675ba&view=assembly).
The project's canonical feature owns the ticker, action, ten scenarios and three outcomes.
The [page consumer contract](../../../live-circuit/circuit/agent/frontend/contracts/executive-report-page.schema.json)
checks these against the [report interface](../../../live-circuit/circuit/agent/js/report-page.js) and the bound provider.

1. After editing, run the page fixtures. If the assembler belongs to an earlier revision, choose **Bind assembler**, review the current source revision and declaration, then **Bind** and **Assemble**. Review cannot renew unrelated roles.
2. Press **Run**. Enter **MSFT** in **Ticker** with **Fixtures** selected and press **Generate report**. The page runs its own SEJ and the matching report invocation with its linked children. **Fixture replay** shows the original save and delivery results. It makes no new delivery. An absent or ambiguous fixture stops here.
   To check the repaired staging report, expand **Active fixtures**, enter `86cdd527-9bf2-568f-0495-0e5a66ce3af0` in **Fixture run ID** and press **Load fixtures**. The [report-fixtures scenario](../../../live-circuit/circuit/agent/frontend/data/interface/run-project.v1.feature) requires a successful replay of every invocation before the preview switches. Press **Generate report** again. **Project fixtures** restores the original source. This choice lasts for the preview only. **Debug source fixture** always identifies the project's original fixture by run and cursor.
3. Choose **Live** and enter a ticker. **Generate report** checks the request and binding before calling the report provider. **Run live** opens the working page directly in this mode.
4. Follow the child calls and returns, select a visit, or use **Hold** and **Step into**. The report trace starts at the report provider. **Run fixtures** in Estate capabilities still covers the complete source run, including the planner.
5. Inspect **Validation findings**, jump to a section or download the Markdown. A generated report can have failed checks. A ticker or mode change clears the report and trace.

The run experience is the application. Choose **A run**, paste the Experience link, select **Create a user interface** and press **Create**. The [report feature](../../../live-circuit/circuit/agent/frontend/data/interface/executive-report-ui.feature) compiles into the new project's page. The provider must match the revision in the run. Its own feature, SEJ, binding and fixtures open in Build. The [behavior contract](../../../live-circuit/circuit/agent/frontend/data/project-behavior.json) names each scenario, provider, implementation and check.

Open **Experience source**. Select a file and press **Open source**. The component JSON is editable. **Save component** checks its schema and circuit identity, updates its digest and reads the saved revision back. **Open circuit** follows that component to its SEJ. The renderer, styles and entry are source snapshots for review. The signed-in page runs the shared engine with project-owned declarations. It never evaluates arbitrary JavaScript edits.

Use **Bind assembler** to review and bind `assemble-software`. Press **Run fixtures**, then **Assemble**. Assembly checks the page cases, coverage and the linked source replay. **Open application** launches the [application entry](../../../live-circuit/circuit/agent/js/application.js) outside the IDE. It needs the SideFX client modules and authenticated access to the saved project and run evidence. It opens in Fixtures without admitting live work.

The assembled report opens with the ticker controls on the experience. **Generate report** supplies the selected request's evidence. **Expand experience** gives the stage the full width. **Show beside trace** puts the debugger alongside it.
Compare the [retained objective](https://sidefx-web-staging.azurewebsites.net/circuit/experience?run=86cdd527-9bf2-568f-0495-0e5a66ce3af0&agent=open)
with its fixture preview. The staging check with `SFX_REPORT_FIXTURE_RUN` compares the two authored components' stage and values against Explorer's independent output read.
A live ticker request begins at the report provider and shows only the stages that actually ran for it.
In the [generated project](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=2d629f2d-585c-b06f-a10d-89c4c88a3622&view=assembly), **Download source** exports a tar archive. Serve the extracted directory on an isolated development origin with an authenticated SideFX gateway for `/workspace/`. Open `index.html`. Edit the renderer and styles under `circuit/` and reload. The checked application inputs live under `project/`. The entry reads them locally, with no project lookup. The [hosted application](https://sidefx-web-staging.azurewebsites.net/circuit/agent/application.html?project=2d629f2d-585c-b06f-a10d-89c4c88a3622) uses the saved project instead. Both use authenticated evidence reads.

Set `SFX_EXPERIENCE_PROJECT` to the generated project's ID to check its sources, independent launch, fixture gates and request ownership with the [signed-in check](../../../live-circuit/circuit/agent/frontend/run-project.staging.test.mjs). The [staging assembly](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=8ad18ea2-b32e-d139-2df8-46f73ce240a5&capability=assemble-software&look=estate) and [fresh MSFT request](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=9a923c70-a695-b43e-ee4a-7f5e045b8a07&capability=generate-executive-financial-report&look=estate) identify the checked build and live evidence.

### Inspect a report request and review its behavior

1. Select a chip in the multi-circuit trace to watch the individual circuit. Project code opens the invocation shown on that chip by execution ID. While the run is live the drawing follows each child call and the next observation in its caller. **Hold**, selecting a step on the drawing, and **Inspect SEJ** let you study one invocation while the stream continues. **Follow live** catches up within the individual circuit view. **Back to trace** restores the overview. **Previous runs** reads the recorded trace without generating or delivering a new report.
   When several calls arrive together each transition gets its own frame. Consecutive steps in one invocation can share a frame and remain separately inspectable by cursor. While details load, the viewer can draw the project's pinned SEJ when its captured graph, namespace and scenario match. Zoom, pan and Fit use the Project code camera.
   The [watch-invocation scenario](../../../live-circuit/circuit/agent/frontend/data/interface/run-project.v1.feature) binds to the [consumer contract](../../../live-circuit/circuit/agent/frontend/data/project-behavior.json), [inspector checks](../../../live-circuit/circuit/agent/frontend/request-debug.test.mjs) and [shared circuit drawing checks](../../../live-circuit/circuit/workbench/run-circuits.test.mjs).
2. Choose an invocation by its number and cursor. **Caller** goes to the invoking operation. Select its child to go down again. **Back** and **Forward** restore the visit and step. Holding a live trace leaves the estate running.
3. Filter **Observation type**, search by operation or cursor, and step through the results. **First failure** locates the earliest failed observation. Inspect the selected expression, available input and output shapes and execution identities. **Digest only** means the body is unavailable here.
4. After the run ends, open **Project SEJ** or **Canonical feature**. **Debug source fixture** uses the saved source run identified on screen. Matching requires the same captured graphs and invocation path, including the ordinal among calls from the same operation. If a match is ambiguous or absent the debugger cannot select a fixture. Use **Back to trace** to return.
5. In **Debug source fixture**, choose **Step into** on a call to enter its recorded child, **Step over** to stay with the caller, and **Step out** to return. **Continue** honors breakpoints in the children. For example, in the analysis circuit, step over `prepare` and into `score`. The scoring circuit opens on its own fixture. Step out returns to `analyze`. All these steps use the linked kernel results without another admission.

For review, find the scenario ID in the [JSON behavior bindings](../../../live-circuit/circuit/agent/frontend/data/project-behavior.json).
The [schema](../../../live-circuit/circuit/agent/frontend/contracts/project-behavior.schema.json) uses the shared [SEJ consumer contract](../../../live-circuit/circuit/sej/contracts/consumer-contract.schema.json).
The interface selects the source handler, ticker normalization, summary fields and inspector controls. Each control names a scenario, handler and required conditions.
The [clause and export checks](../../../live-circuit/circuit/agent/frontend/start-project.test.mjs) compare the local Gherkin and served functions.
The [debugger checks](../../../live-circuit/circuit/agent/frontend/request-debug.test.mjs) change bindings and exercise unavailable data and failure navigation.
The [signed-in check](../../../live-circuit/circuit/agent/frontend/run-project.staging.test.mjs) compares the saved page feature, receipt and live evidence, opens the matching editor and exercises a breakpoint. Run it with `SFX_CHECK_RUN_PROJECT=1`. It makes no live admission.

### The engineer's own language (January 1, 2027)

[Work in your own language](../../frontend-kernel/own-language.md) says what works, what each step waits for and where it is
written. When you change it:

- Change the scenario first, in its feature under `frontend/data/resolution/features/`, then the branch linked to it. The last
  test of `native-project.test.mjs` fails on a scenario with no branch, and on a link to a scenario that isn't there.
- Put words, keys and rules in `frontend/data/resolution/native.json`, and a language in its template and binding. A module
  that names one of them as a literal fails `resolution-guard.test.mjs`.
- Keep `nat:` and `nat-` hook names as they are. The walkthrough and the page walker press them by name.
- When a provider is served, its need stops being named by itself. If the provider is a module of the page's own, remove it
  from the need's `unbuilt` in `needs.json` in the same change.
- After changing a module the page imports, press the page's circuits again
  ([how](#replace-the-pages-circuits-one-feature-at-a-time)) with no changes.

### Qualify the shared Project code editor

Every project follows [view-project-file.v1](../../../live-circuit/circuit/agent/frontend/data/interface/view-project-file.v1.feature).
Keep the editor, Explorer and source links independent of project identity. Compare every saved operation
with the result of recompiling, including local operations, full expressions and the order of calls.
Check the executable circuit and the file that Build would save. A display of the original alone cannot
establish that the compiler kept the operations.

Exercise [the file invariants](../../sla/product-contract.md#project-code-independence)
with [the Build page checks](../../../live-circuit/circuit/agent/frontend/build-page.test.mjs).
The retained Propose Project Scenarios edit `88547bcd-fe71-3b5e-4215-60ac8a9bc7fe`
saved both cases in `fixtures/transform-derive-project-events.json` on one line
of 201,872 characters. The former 100,000-character client limit rejected the
whole response. Open the project from the list, expand Fixtures and compare
the saved line and both cases with the original write. The UTF-8 SHA-256 of
the line before the editor's final newline is
`616e9ee546944945523f89497ef4841e44384b33089573c5694ad056f74ddd07`.
Check an invalid edit
separately for isolation, a useful message and absence of payload text.
Reopening alone provides no evidence that either fixture passed.

With the [CLI signed in](../../sla/product-contract.md#calling-a-capability-needs-no-endpoint), run
`node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/page/project-ux.mjs`.
It reads the visible project list and edit history, checks the saved Build files in memory and follows
source links without admitting runs or writes. Also open each project in the signed-in client.
Check the imported files and retained transformations there. An empty project explains its state.
Whether a run starts and what it came to is decided by Run page's own circuit, `agent/js/run-page.sej.json`, written
from its feature: change the rules or the cases there, never in the page. `pageRun` in `agent/js/page-provider.js` asks
it, and `agent/js/page-runs.js` answers its providers in the page. Keep a case from a run in the signed-in client with
[Keep a run as a case](#replace-the-pages-circuits-one-feature-at-a-time).
For [run-page.v1](../../../live-circuit/circuit/agent/frontend/data/interface/run-page.v1.feature),
start a page and keep Live preview open. While a provider call is pending and after it returns, check
Circuit and Circuit view against Scenario run. Float, resize, dock and select each tab. Check that the
same receipt and result remain, and that the next input clears them. The file and drawing checks alone
do not establish execution or behavioral equivalence.

Live preview admits a call of kind `capability` and a call of kind `host`, and nothing else. A host is admitted by two
declarations, never by a name in code: `sej/data/kernels.json` gives the provider a profile designating `node-page` and
names the host that realizes it, and `kernel/data/kernel.json` says of that host why it answers `apart` from the page it
was called from. `apartHostOf` in `agent/js/page-provider.js` reads both; the kernel then holds the request and the
answer to the host's own contracts, no estate read is made for the step, and the engineer is not told to bind it. An
estate port is still refused and says to publish the circuit. The walk host is the one host that says `apart`: do not
add another without a reason the declaration can carry, because a host that touches this page can break the IDE out
from under the engineer and look like a fault in their own circuit.

What a project is made from, when it opens and why there is none is decided by Start a project's own circuit,
`agent/js/start-project.sej.json`, the same way. `agent/js/project-start.js` answers its providers in the page.

What a press on a project's file comes to, and why it stops, is decided by View a project file's own circuit,
`agent/js/view-project-file.sej.json`, the same way. `agent/js/project-file-presses.js` answers its providers in the page.

What Transform starts from is decided by [Prepare a conversion candidate](../../../live-circuit/circuit/agent/frontend/data/interface/prepare-conversion-candidate.v1.feature)'s
own circuit, `agent/js/prepare-conversion-candidate.sej.json`, the same way. Transform asks it when the project keeps no
candidate yet. It reads each imported file by rule through the estate, writes a feature for each action it finds, and
names every range no rule covers. `agent/js/conversion-candidate.js` answers its providers in the page. It saves the
candidate's index and the provider binding in one edit, so a project never holds one without the other. The next press
uses what was saved. To change what counts as an action, or the words of a written feature, change the rules in that
feature, never the page.

Where each step of that candidate belongs is decided by [Place every step of the code](../../../live-circuit/circuit/agent/frontend/data/interface/place-code-steps.v1.feature)'s
own circuit, `agent/js/place-code-steps.sej.json`, the same way. It opens the converted page in the page's own frame, on
the markup the import brought. It presses each plain control twice. Where the code chooses between values, it makes a
case for each value, from each state of the page it can reach. It answers `MORE_TO_TRY` while a new state is left, and
`agent/js/step-decisions.js` hands back what it returned. It then offers explanations of each action, and the published
`transform-resolve-action-set` says which one stands. `agent/js/step-decisions.js` answers its providers in the page and
saves the decision beside the candidate, as `decision.json`. Only a decision that placed every step is sent with a run.
Any other is shown with what is open, and Transform still answers `SCENARIO_EVIDENCE_REQUIRED`. To change how a press is
explained, change the rules in that feature. To let the frame run more of an imported page, change
`kernel/js/page-policy.js`. To let a new step count as a change or a read, add it to
`agent/frontend/data/resolution/reading.json`. The values the browser itself can answer, such as `visibilityState`, are
in the same file, under `answers`.

Which markup an import brings is decided in [Start a project](../../../live-circuit/circuit/agent/frontend/data/interface/start-project.v1.feature),
under *Bring the markup a script is named for*. A project imported before that rule keeps what it has. Import it again to
bring its markup.

## Replace the page's circuits, one feature at a time

Most of the page's circuits follow the code function by function. Six tools help one designed circuit take over a
feature. Each is SEJ compiled from its own feature, and a project in Project code. Press each from the repository root.
The request is a file, or the JSON itself:

`node --import ./tools/frontend-kernel/register.mjs tools/page-circuits/press.mjs <tool> <request> [ran.json]`

1. **See what serves the feature.** [`map-feature-code`](../../../tools/page-circuits/features/map-feature-code.v1.feature)
   takes the feature's name. It lists the functions only this feature uses, the ones it shares and with what, the
   providers and shared values its lines use, and the scenarios no case proves.
2. **Write the feature's rules, then register it.**
   [`register-feature`](../../../tools/page-circuits/features/register-feature.v1.feature) takes
   `{"features":["<feature>"],"record":null}`. It writes the circuit, the request's and the result's schemas, the
   experience contract, the page's registry, the files the page serves and the list of features. Register again after each
   change. The schema of what a provider answers comes from the recorded cases, so it is written once the feature has some.
   - Tag the feature's module with `@capability:<feature>`, and register before another module imports it.
   - What the tables can't say goes in comment lines under the feature's description. A line that is missing is asked for by name:

     ```gherkin
       # Stands in: The list of projects in Project code.
       # Boundary: It presses what is in Project code and changes nothing in the estate.
       # ide-js: Build what changed. Never go on after I press Stop.
       # read-agent-project: Saved project, answers saved-builds.v1. Never write to a project.
     ```
   - With a `record`, it also writes the dated record and its links in the two indexes, from what each project kept. Words
     you add to the record stay when it is written again.
   - `press.mjs --write <feature>` writes only the circuit.
3. **Put it in place.** [`replace-page-circuits`](../../../tools/page-circuits/features/replace-page-circuits.v1.feature)
   takes the ranges of `page.js` that go and what stands there instead. It writes the source with its links, the line
   map, the page's SEJ and the circuit together. If anything doesn't fit, it writes nothing and names the line. With no
   changes, it writes the page again from its source. Do that after changing a module the page imports.
   Put what the browser does for the circuit in a module of its own, listed in `web-assets.mjs`: each function written in
   `page.js` becomes a circuit. Write one import on each line. The reader follows only the first.
4. **Keep what really happened.** Press [Live cases](../../coding-agent/projects/README.md#prove-a-features-cases-in-the-app) in the
   feature's project. It presses each case in the app and records its run. For a run it can't reach, or one that names a project
   that isn't a test, use the same circuit from a checkout.
   [`keep-run-as-case`](../../../live-circuit/circuit/agent/frontend/data/interface/keep-run-as-case.v1.feature)
   takes a recorded run, the scenario it proves and a label. It plays the run again and adds the case only if it ends
   the same way. It refuses a run that holds a credential. To record in the client, set `globalThis.sejRan` before the
   press: `kernel/js/open-sej.js` hands it each circuit's input, answers and outcome. `globalThis.sejAsks` hears each
   run start. Nothing is recorded otherwise.
5. **Check only what changed.** [`check-what-changed`](../../../tools/page-circuits/features/check-what-changed.v1.feature)
   takes `{"since":"HEAD"}`. It plays the cases of each feature the change reaches, and runs the checks that read a file the
   change touched. A changed contract reaches every feature that takes it, returns it or has a provider that does.
   - Each check notes what it reads while it runs, in the ignored `artifacts/checks.json`. The first press in a checkout runs every check,
     which takes about ten minutes. After that, a check runs only when something it read has changed.
   - A failure the last commit has too is listed as `known`. Only a new one makes the change fail.
   - It lists the cases that are left to press in the app.
   - Changing `page.js` reaches most of the slow checks. Changing a feature, a contract or a module reaches few.
6. **Build its project.** In Project code, press
   [Build features from files](../../coding-agent/projects/README.md#build-every-project-you-changed) and choose the feature.

The circuits decide. The modules beside them in `tools/page-circuits/` only read, write and run what the checkout holds, and are JavaScript.
Their [contracts](../../../tools/page-circuits/contracts) stand beside them, and `circuits.test.mjs` checks them with every
other circuit written from a feature. They work on the coding agent's page alone. Which lines a circuit takes over is
still the engineer's decision.

## How to change it

- **No SEJ code of the page's own.** Import every strip, reveal, spec, fixture run, kernel resolution, finding,
  repair, dock view and splitter from `sej/`. When the engine lacks something, ask for it there; never write a copy.
  `agent/spec.test.mjs` fails on any `agent/js` module that defines a function the engine's SEJ modules export.
- **Name nothing particular in code.** No module in `agent/js` holds any of these as a string literal: a language, an
  extension, a file path, a capability ID, a rule, a construct kind, an effect, a verdict, a way in, or a word of two
  or more words. Read them from the data and from what a line names.
  - `agent/guard.test.mjs` reads every such value from the kept evidence and the vocabulary, and fails on any module
    that holds one.
  - These are not values of the evidence: a member of the page's own contracts, a glyph passed to `icon()`, and a
    JSON import's `type`.
- **Words or keys:** change the data, and its contract if the shape changes. `agent/agent.test.mjs` holds every
  document at load.
- **A new capability or route:** add it to `data/commands.json`. For a synchronous query or command, add its route to
  `workspace.mjs` too, and test the route in `agent.test.mjs`.
- **What a query answers:** when the catalogue publishes a capability's contract, replace the page's contract with it.
  Then adjust `apply`, `read` or `listed`, keeping every projection held to `view.schema.json`.
- **A language:** adopt the app's profile value for value, or the design's draft, at a revision. Give it an
  extension and a fence no other profile has. `syntax.test.mjs` compiles every grammar and holds every role to a
  palette colour in both themes. A code file the composer takes is in `surface.json` `composer.accept`.
- **What a program says:** change `contracts/program.schema.json` with the catalogue capability's contract once it is
  published, then `js/program.js`. `program.test.mjs` opens every program line three levels down, and
  `repository.test.mjs` and `reuse.test.mjs` every repository and reuse line.
- **The look:** re-copy from the design value for value, and inspect both themes and 390 px wide.
- **A shell change** (the list, the place): record both apps with `tools/live-circuit/parity-record.mjs`. The agent
  page is one of the six pages the parity check observes.
- **Serving:** the page's files are listed in `web-assets.mjs` from its registry, prepared by
  `deploy/frontend/prepare.mjs` and checked by `deploy/frontend/build.sh`. The desktop serves the same list. Add a
  new module to the agent's entry (`agentModules`) in the same change as its first import:
  `deploy/frontend/prepare.test.mjs` fails on a module imported but not packaged.

## Checking it

- `node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/*.test.mjs live-circuit/circuit/shell.test.mjs live-circuit/circuit/shell-parity.test.mjs`.
  Every suite here needs the frontend kernel's loader, `agent/frontend/*.test.mjs` and the consumer fixtures included.
  Migrated modules such as `agent/js/links.js` and `sej/js/draw.js` are now `.sej.json`, so without the loader the
  run stops with `ERR_MODULE_NOT_FOUND`. What each suite costs, and why, is in the
  [Build round validation](../../coding-agent/build-round-validation-2026-12-23.md#what-testing-costs).
- The scenes: `docs/coding-agent/design/scenes.json.gz` holds the design's scenes at `5bc7d284`, mapped to the
  page's contracts:
  - every program, repository reading, code run and proposal, each by the run whose output it is;
  - inspections by run and claims by ID. They are kept as they are: nothing in sfx-platform reads an sfx-website
    checkout to rebuild them. A new design revision brings its evidence already mapped, with its actions and expected
    facts unchanged.
  - each scene's opening reads, its beats as the person's actions and the stream's events, the facts the design pins
    after each beat, and its end played with every detail closed;
  - `code`: the four code scenes (Node, Python, C#, Java), each by its program's run and its conversation;
  - each scene's SEJ world (`sejWorld`) and each beat's SEJ edits (`sej`), each program's sources at every revision,
    and each program's feature file (`features`).

  `agent/replay.mjs` (for the tests only, never served) plays a scene through the page's own `step` and `apply`, the
  shell's *Agent* included. Every act goes through a control or a link the screen before it draws, and fails where
  none is drawn:
  - an example, through `example:<id>` in the composer's menu or the empty conversation's hint;
  - a file attached, through `attach:<id>` in the composer's menu;
  - a conversation, through its link on the page or its row in the shell's list (`thread:<id>`);
  - a project's page, through the conversation's crumb or the project's link in the list;
  - a new conversation, through the list's *New conversation*;
  - the way back, through the step the shell draws on the place the person went to (`links.js` `conversationSteps`).

  The design's files, examples and estate stand in for the person's in the replay only (`WX.files`, `WX.examples`,
  `WX.estate`, made from the kept acts and programs). The live page is handed none of them, so its composer's menu
  offers only a file from this computer, and its empty conversation offers no example.

  `scenes.test.mjs` replays every scene with its details open and closed, holds the facts the design pins after each
  beat, and holds each beat's SEJ edits to the engine's `applySejEdits` and the source contract. `spec.test.mjs` holds every spec, reveal, fixture run, kernel resolution, finding and strip a scene opens
  to the engine's. `repairs.test.mjs` holds every repair, proof, strip and pattern the dock draws to the engine's. A
  scene whose beats open a relation the page cannot draw yet stays red until it is aligned; never pin today's screen
  as the expected one.

  How the evidence was moved to `5bc7d284` is in the
  [coding agent's record](../../coding-agent/README.md#adopted-at-5bc7d284-2026-12-11). Never edit it by hand.

  Run `node docs/coding-agent/design/screens.mjs web [chromium executable]` for both themes at 1360 and
  390 pixels, and `node docs/coding-agent/design/screens.mjs desktop [electron executable]` for the checkout's
  desktop. These walks use intercepted reads, reject writes and exercise the links out and back.

  The tests read it. An inspection browser may answer `/workspace/conversations`, `/workspace/conversations/{id}`, `/workspace/run-claims/{id}` and
  `/workspace/runs/{id}/output` from it by route interception. The page ships none of it. To walk a first message or
  a move there, answer `send-agent-message` and `arrange-agent-conversation` as the design's simulation does, from
  the scene's beat. Use the message ID the page sent, so its turn holds the message drawn at once. Refuse every other
  admission.
- Open `/circuit/agent` in both apps signed in. A message sent on the person's word, such as *What's MSFT market
  price today?*, is drawn at once as their turn:
  - *Sending…*, then *Working* with the run that opens in Explorer;
  - *Reading the conversation…* once the run answered;
  - then the turn once, as the read holds it.

  Under a turn, *The run's circuit* opens the run on its circuits in place, read then and filled in as each circuit
  is read (`workbench/js/run-circuits.js`). While the turn works, it is drawn from the run's live events, each
  capability as the run reaches it, one not returned yet drawn *Working*. *Full size* scrolls it in place, and a chip opens that circuit in
  Maintenance. Each chip also links to Explorer at the run and the execution shown. Nested calls carry the recorded
  child identity, namespace and scenario when available. Opening either destination admits no run. Before changing how its circuits are read, read
  [run-circuit performance](../../run-circuit-performance/README.md): it measures where the time goes and orders the
  fixes.

  The chip reads *Live* while `follow-agent-conversations` answers: a declared read of the identity database that
  answers server-sent events, names its reconnection time and closes, followed again from the last ID. Its statement
  and form are `docs/coding-agent/follow-agent-conversations/`; change it there and declare it again from the API
  catalogue page, never in the API host. Generation 27 on staging serves it. The form compresses only the
  fixed statement and binds the request separately. See the integration's publication evidence
  for the remaining timeout on larger catalogues. Reload a page opened before activation.
  A capability the catalogue does not publish says it is not available
  yet (the chip: *Live updates not available yet*), and a message not sent comes back to the composer.
- Admit nothing while inspecting. A message is sent only on the person's word.
- To see the look with a conversation before its capabilities exist, answer the three reads inside an inspection
  browser only (route interception), from a conversation built to the contract. Never ship one.
