# The frontend kernel

Check the [integration register](../../integration-status.md) for outstanding items,
the inventory by use case and the evidence needed to close each one.

This is an implementation guide. The [product contract](../../sla/product-contract.md) governs, through its row
*Frontend kernel*. The dated record of the adoption, with every mend and its status, is
[docs/frontend-kernel/README.md](../../frontend-kernel/README.md).
For a Node.js-to-SEJ request, start with [one file and the coding agent's turn contract](../../frontend-kernel/sej-authoring.md#generate-sej-from-one-javascript-file).
Use the rule reader for every executable form. The [SEJ authoring guide](../../frontend-kernel/sej-authoring.md) also covers source drafts,
operator operands and validating a single module against the [JSON Schema](../../../.sej.schema.json).

Every tool this work needs is a [deterministic SEJ project in Project code](../../sla/product-contract.md#every-tool-is-an-sej-project-in-project-code).
A script may only check.

The console's own files become SEJ, and a kernel runs that SEJ in the page. That kernel is the frontend kernel,
`node-page`, and it is part of the SFX platform. Its design follows the Node law:

- one evaluator, `sej/js/sej.js`, which answers the vectors of `sej/data/sej-vectors.json`;
- providers resolved by profile, entry and digest, each held to its contracts;
- fixtures resolved through a kernel.

To that it adds what the browser needs: a loop of one event at a time, host providers and the page's state. Each file
is held to its original by parity in a real browser, then replaced, and its importers reach its sources through
stand-ins. Only host providers reach the browser.

**The frontend kernel is not the SDA kernel.** It runs in the page, in both apps, and runs only the console's own
converted files. It never runs on the SDA kernel, asks anything of it or changes it. The SDA kernel's design informs
it, and that is all.

Its look and data are the frontend kernel design's, adopted as text and from then on sfx-platform's own source. The
design is a reference only. Nothing in sfx-platform reads, imports, links or pins sfx-website.

## The rules it is built on

1. **One evaluator.** `node-page` evaluates with `sej/js/sej.js`. The kernel adds the loop, the hosts and the state,
   nothing else. Never build a second evaluator.
2. **Mechanics are detected by rule, never by a model.** A file's mechanics are branch, iteration, exception handling,
   throw, object construction, serialization, normalization, validation, fallback, retry and state mutation. Its effects
   are only a host provider's. They are found in its syntax tree by the rules of the estate's Node mapping authority,
   `node-syntax-mappings`, and answered by `read-code-into-circuit`. Each rule writes its SEJ form, a node no rule
   matches is read plainly by its kind, and every form is traced to the rule, the plain read or the model.
   Nothing in sfx-platform parses a file to detect its mechanics: the design's own reader is never run here.
3. **The model's share is small and held.** The model names outcomes, types inputs, writes spec sentences, declares
   crash-only failures and reads only holes listed by the writer. A reply that writes an operator, a provider call, a step's `when` or a view field is
   turned back by the harness (`agent/js/frontend-loop.js`). It reads the lines each source was written from, with their
   comment, and nothing else of the file: no example, no value a run carried, and nothing at all when a line could hold a
   credential. Given names alone it guessed, and a wrong sentence passes every check, so read what it writes beside the code.
4. **Nothing converted touches the page on its own.** A source draws only through `embody`, reads the time only through
   `clock` and sets a timer only through `timer`. The sixteen hosts are embody, measure, clock, timer, chance, keep,
   address, exchange, stream, clipboard, download, print, file, capture, walk-one-step and browser. Each is resolved by its profile
   (`node-page/<host>`), entry and code digest, with its request and answer held to its contracts. A host belongs to the
   page that owns it unless it says `apart` — why it answers without touching the page it was called from. Only a host
   that says it may be called by a project's own circuit in Project code's Live preview, and only `walk` says it: the
   window it opens is its own and it closes it. Admitting a host anywhere is these two declarations and never a name
   written into code: the profile designating `node-page` and naming the host, and the host saying `apart`.
5. **A file leaves only when the browser says so.** Parity holds on every example at every step, and every outcome of
   every source is reached by a fixture through the kernel, run both by `fixtureRun` and by the shared engine's
   `fixtureRunOf` on `node-page`. The adjacent SEJ document pins its own sources and
   `kernel/js/boot.js` runs only sources whose digest matches. A helper a removed file imported stays until the last
   file importing it has left (`dom.js` stays).
6. **No words in code.** The view's words are `agent/frontend/data/surface.json`, a module's ports, calls and throws the
   writer's boundary, and the kernel's hosts and contracts `kernel/data/kernel.json`. No module names a file, capability or
   source.
7. **Every circuit stands its kernels.** `sej/data/kernels.json` gains `node-page` and a profile for each of the
   sixteen hosts. So `kernelOfProvider` stands `node-page` above every host provider in every circuit the view draws,
   and every fixture run's resolution names it.
8. **No frozen panels.** The file's page declares five panels (`agent/frontend/data/look.json`): `circuit`, `reveal`,
   `panes`, `code` and `parity`, each drawn with its handle by the one splitter. The dock is the shell's panel `agent`.

9. **A document loads by seven checks, worked out in one place.** `kernel/js/loads.js` works out the seal, the boundary,
   each source, parity, the original, the approval and the schema from what the document holds. `boot.js` and the
   document's screen both use it, so the screen can't say a check holds that the boot would refuse. The schema check is
   `kernel/js/contract.js`, which `validate-sej.mjs` and the asset resolver use too. The resolver (`web-assets.mjs`)
   gives a seal only to a document that holds `.sej.schema.json`, and `bootDocument` runs nothing without its seal. No
   page pays for that check, and each packager writes down what it held (`sej-held.json`, by digest) so a packaged app
   doesn't repeat it at every start.
10. **A source's fixtures run on its own circuit.** Its board (`agent/js/board.js`) runs its fixtures there through the
    kernel and numbers each tie on the two parts it ends on. The ties are rules as data
    (`agent/frontend/data/ties.json`), read by `agent/js/ties.js`. A tie that reads a record the source doesn't keep
    yet waits: nothing against nothing is never a hold.
11. **A fixture is asked for with the circuit, not its name.** A converted circuit stands only in the page, so
    `sej/js/fixture-author.js`, shared by every board, gives the model its steps and lines. The page answers what follows from a step and
    puts every answer in its host's form. The model is told which steps lack an answer, never what the circuit answered.

## Writing and converting in order

For the Coding agent's [Convert to SEJ press](../../frontend-kernel/README.md#convert-a-file-from-the-list),
qualify the published reader and proposed revision separately. Keep untyped rule results available during review.
Validate drafts and linked sources with the `source` profile of `.sej.schema.json` before and after inference.
Use `ask-system-one` for bounded choices about missing input types only. Check its request identity, the allowed
choices and the second writing against the first. Keep the executable forms, links, holes and exported boundary
unchanged. Local functions can be inspected separately and never count as completed exports. Run
`node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/writing/convert-module.test.mjs`
for the conversion checks. A local rule proposal still needs publication and activation through the API catalogue.

**Console files in the Coding agent.** Use **Convert remaining to SEJ** on the list or in the dock.
One press covers every folder in use-case order, with up to three files in flight. Leave the page open.
**Stop after current files** drains work already admitted. Opening or reloading reads the caller's saved
documents. A later press skips installed documents and complete conversions whose source still matches.
Each file uses the single-file reader and type review. A failed read must leave the saved object alone.
An unavailable saved-document service pauses new work. The list counts unread results as
**unchecked**. Once reads recover, press **Convert remaining to SEJ** again. The queue checks
the saved answers before admitting more conversions.

**Convert new and changed** restricts that queue to checked files that have no saved
reading or whose source has changed. Wait for the unchecked count to clear for a full
inventory. A canonical first reading rejected by SEJ validation is saved as **Failed**
with its source digest, reader revision, diagnostic and rule run link. The diagnostic
holds no source text or rejected SEJ. A previously usable conversion stays intact.
Transport errors and missing authority do not establish a learning example.

**Converted** means a complete, saved writing for this source. **Converted · installed** also has an
installed document. **Partial** requires at least one complete circuit alongside a gap or unresolved
binding. A saved diagnostic with no complete circuit is **Failed**. Check both the row and the
file after reload. A startup script can have an initializer and callbacks without a single export.
Check its script boundary, measured imports and real circuit count. Never treat a successful save
as proof of parity. Qualify each pattern and reach every outcome before retiring a source.
For the download picker compare opening, changing the platform, closing and returning focus
in both the original and the generated module. The comparison uses the declared public read
with credentials omitted. A successful comparison covers those interactions only.

### Compare a conversion with its original

Start from the [contract for verification](../../sla/product-contract.md#contract-driven-verification).
The [visible review design](../../frontend-kernel/visible-conversion-verification.md)
and its [interaction scenarios](../../frontend-kernel/inspect-conversion.feature)
govern the inspection scenarios. Open Inspect the conversion from Files. Use the saved trace for line credit and the pinned reader's ranges for precise selections. Report missing ranges, unobserved visits and differences separately. A reviewed name changes only the interpretation.

1. Identify the measured original, saved SEJ, imports, profile, rule revision and
   provider bindings. Check digests before comparing. Keep new proposals separate
   from the saved writing. Work from the version the reviewer can identify.
2. Account for executable source operations independently of what the reader emitted.
   Trace from source to SEJ and back. List omissions, unexplained steps, ambiguities
   and generated machinery. A lost branch has no generated step to count.
3. Run the original and SEJ independently in the browser with equivalent initial
   state, ordered input, time, locale and isolated provider data. Include real
   interactions, branch boundaries, invalid input, failure and recovery paths.
   Compare actual return values, changes to inputs and state, throws, requested
   effects in order and rendered results before serialization loses distinctions.
4. Make every difference inspectable. Identify the case, visit, original selection,
   target field, rule, observed difference and impact. Show the first observable
   disagreement separately from a suspected cause. A missing original, failed
   comparison or unexercised branch leaves coverage incomplete.
5. After a repair repeat the failing case and surrounding behavior against the same
   original. Recheck each affected file independently. Keep the earlier result.
   A match applies only to the checked scope. Follow the existing outcome, browser
   and owner approval requirements before retirement.

Use the [comparison scenarios](../../frontend-kernel/verify-conversion.feature) to
review the process. A learned structural example can prioritize another reading.
It supplies no independent observation of the original's behavior.

### Training the Coding agent from a recovered conversion

1. Open **Console files → Repair patterns**. The same list is in the agent dock. Each group
   counts a saved file once per unresolved dependency and reason. Standalone gaps group by
   syntax. A file can appear in several groups. A gap in a call often follows a problem
   with the import. Check the dependency and both rule readings before changing a rule.
2. Reproduce the defect with the earlier reader. Keep its run ID. Use the same file bytes
   for the proposed revision, qualify the rule on the original and sibling files, publish
   the declaration and verify activation. Never relax the browser binding restrictions to
   get a higher conversion count.
3. **Retry group** admits only files that still match after rereading the saved results.
   A transition from failed or partial to complete triggers structural fixture checks.
   A successful example requires a passing fixture for every circuit and is kept with the
   caller's conversion. To teach from an earlier retained run after an intervening save,
   open the converted file, choose **Learn from a previous run**, enter the earlier rule
   run ID and press **Check fixtures and learn**. The file identity and digest must match.
4. Reload the file. Follow both run links and check the saved revision and fixture counts.
   Groups with a checked example and remaining files come first. Each retry still uses the
   active reader and proves its own result.
5. **Retry learned patterns** selects failed and partial files with a matching example
   from a newer reader revision. It counts each file once across groups, rechecks the
   saved result before starting, and keeps the selection fixed for that batch. A new
   lesson can inform the next batch. A deliberate **Convert again** on a taught file
   must pass the structural checks again to renew its lesson. Use **Retry group** for
   an explicit retry on the same revision or **Convert remaining to SEJ** for changed
   files and new files.

   This is learning from examples in the platform.
   It changes neither model weights nor published rules. Structural checks alone do not
   authorize installation. Browser parity and every outcome remain separate requirements.

The earlier run is read by the existing run output read. The example carries run references,
reader revisions, the source digest, pattern names and proof counts in the existing caller-scoped
conversion. No code excerpts or provider answers are copied into the example. Test the round trip
with the storage fixture below, including the version 32 and current readings of the startup script.

### Learning one page operation before a file is complete

Start with the [page initialization feature](../../frontend-kernel/page-initialization.feature).
Run `node --import ./tools/frontend-kernel/register.mjs --test --test-concurrency=1 tools/frontend-kernel/writing/page-initialization.test.mjs tools/frontend-kernel/writing/module-forms.test.mjs`.
Use the same source with the previous and candidate readers. Include a changed dependency,
an altered fixture and an unsafe near match. Compare browser DOM, events and removal using the
real page provider. A refusal only checks the boundary.

1. Open **Coding agent → Frontend kernel → Console files**. Let the saved readings finish
   restoring. Choose a failed page with an unresolved initialization assignment. Record its
   original rule run. Convert this one page using the qualified reader.
2. Check **Page initialization verified** and the two run links. The declaration must first
   reproduce the blocked write with the rule disabled. It must then write a working mount
   circuit with the rule enabled. The page kernel checks the provider, receiver, arguments,
   ordered calls and returned root. Only a saved success can teach another page.
3. Use **Apply page initialization lesson** once. The agent selects older incomplete readings
   with the same operation. Each must still match when read again. Each gets its own
   declaration run, measured shell binding and fixture. A matching diagnostic on its own
   never earns credit. A failed attempt on unchanged inputs stays out of the automatic retry.
4. Wait for the queue and saves to finish. Reload and expand **Saved lesson and provider checks**.
   Compare the originating file, independent repairs, provider counts and both run links per file.
   Reload checks the file and shell bytes, verifies the stored evidence and runs the circuit again
   with fixture replies. It admits no new reader jobs. A deliberate retry preserves the original
   lesson's identity and the previous attempt.
5. Report the number verified out of the selected pages. Keep the next finding and the remaining
   file gaps visible. A working initialization circuit counts as a partial conversion while
   other operations remain unproved. Installation still requires whole-file parity and coverage.

Run the list, storage and writing fixtures together with
`node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/remaining.test.mjs tools/frontend-kernel/keeping/remaining.test.mjs tools/frontend-kernel/writing/remaining.test.mjs`.
In API catalogue → Consumers → Coding agent, check the saved conversion requirement against the
active receipt. Both direct commands must match their own input and answer digests.

A converted circuit's fixture is worked out from its structure first (`sej/js/from-structure.js fromWritten`), and the
agent is asked only where that reaches no success. To change it, run
`node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/writing/fixture-author.test.mjs`:
every circuit of `circuit-runtime.js` must still reach a verified success from structure alone. Never add a value the
circuit doesn't state, such as a sample date. A value of a shape the code checks but never states is the agent's to
propose.

A finished conversion is kept for the person by the route `keep-sej-conversion` and read back by `read-sej-conversion`
when the file opens ([kept conversions](../../frontend-kernel/README.md#convert-a-file-from-the-list)). Both run in C#,
as every route does, and the host gives them the caller's principal, which the page never sends. Change their steps in
`tools/frontend-kernel/keeping/commands.mjs` and their providers in `objects.mjs`, and run
`node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/keeping/keeping.test.mjs`. A provider
change is a new chain in the estate before the catalogue revision that names it. Run the new program through the
kernel's C# runner against a stub first. Every address it reaches stays a literal of the program, and the token
stays out of what it answers.

For a page controller, also run
`node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/writing/controller.test.mjs`.
The check compares isolated pages on the retained captures, rejects incomplete bindings and replays observed
provider answers through both fixture runners. Keep the qualification adapter separate from the installed loader.
An import supplied by the page remains a dependency even when the controller has no syntax gaps.

The estate's writing rules select the first match for each expression. The boundary determines the app and
original call shape. Each form records its source part and credit when written. Write a form by hand when you do not
yet know what the kernel will accept: prove it on a real fixture run, then write the rule that produces it and let the
rule write it (the owner's decision, 2026-12-28 — see AGENTS.md). Leave no hand-written form standing where a rule
could write it, and never hand-write evidence. A parity
difference requires a new revision of the rules and another writing and parity run of every converted file.
Navigation asked for ordered entries in revision 2 and playback for fraction arithmetic in revision 3.

Use the order in `kernel/data/uses.json`. The other eight groups do not wait for more scenes. Record calls in
both clients, build the hosts needed by the group, and admit replacements on the person's approval of the
pattern, optionally continued automatically. Require parity, no holes and complete fixture coverage. Return
unknown shapes to boundary rules, holes to the model and then to writing rules after proof, differences to
rule revisions and missing hosts to their contracts. The first new boundary maps each exported function to
a port, its parameters to inputs and its return to a value port. Mutable module bindings share one state.

### One file at a time

**A migration has exactly two changes.** Add `<name>.sej.json` beside the former module and
move the original, byte for byte, to `live-circuit/circuit/retirement/<relative-path>.js`.
Existing imports, tests, registries, deployment files, shared manifests and documentation stay
unchanged. A missing pattern stops the migration. Qualify shared support in a separate change.

The shared asset map preserves the JavaScript import address in the browser and desktop.
It supplies the named exports in memory from one verified SEJ document. The document contains
the writing, source pins, caller bindings, approvals and evidence for that file. A missing
or stale document must never select the retired code. The pilot bench retains its independent
revision history. Never copy that directory layout for a migration.

The console's replay clock uses revision 3. Each replay has an independent kernel through
`standIn`. The declared input mapping keeps receipt objects with the caller and sends offsets
and indexes to the clock. See [the caller checks](../../frontend-kernel/README.md#the-first-console-import).

The declaration view uses the four pinned navigation sources. The inspector mounts the unique
top-level `nav` element of the same generated view through `embody`. Mounting a part preserves its
event bindings. A full detail and an inspector have separate state. The original still reaches
`dom.js` at a second relative URL backed by the active helper.

Use `node tools/frontend-kernel/migrate.mjs` from the repository root. Each command takes the
original inventory id, which stays the same after retirement.

| Command arguments | Effect |
| --- | --- |
| `status` or `status --json` | Summarize the ten use cases, or list every file with its current evidence and next action. |
| `next` | Prioritize broken retirements, then the next outstanding file in use-case order. |
| `status circuit/navigation.js` | Identify the next missing check for one file. |
| `prove circuit/navigation.js circuit/playback-clock.js` | Run both client checks. Fresh receipts go under ignored `artifacts/frontend-kernel/proofs/`. |
| `retire circuit/navigation.js` | Move a qualified and approved file and check its new location. An already retired file stays in place. |
| `diff circuit/navigation.js <base>` | Compare the whole checkout with the tree immediately before one migration. Include staged and untracked paths. The base defaults to HEAD. |
| `check` | Fail on broken pins, changed evidence, invalid retirements or missing originals. Pending new readings remain visible. |

1. Keep the original under its inventory path while recording use. A changed byte digest requires
   a fresh reading. Read through the active estate rules. Do not extend the retained two examples
   by hand. The live reading and new module boundaries still need catalogue admission.
2. Check hosts, the writer's boundary, imported names and holes. Record examples from actual use.
   Compare browser parity and reach every outcome on both fixture paths. A difference goes back
   to the writing rules. Keep the original in service until this succeeds.
3. Use the approved pattern's checks for both clients. The candidate belongs under ignored
   `artifacts/frontend-kernel/candidates/<relative-path>.sej.json`. The person's approval and
   the evidence must identify the same original, writing and boundary. A proof cannot grant approval.
4. Retire exactly one file. The tool refuses to overwrite either destination and restores the
   original on a failed check. It checks the entire change against the starting Git tree before
   and after running both clients. Use `diff` to repeat that check against the same tree.
   The automated rehearsal starts each pilot from its original and rejects a changed caller,
   an extra file or an altered original.

### Plain module exports

Run Node clients and tests that import browser helpers with the shared resolver. For example,
`node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/sej/sej.test.mjs`.
Node's default filesystem resolver cannot open a retired relative JavaScript path. The preload
uses the registered, verified document at that path and never substitutes its archived original.
The frontend migration commands register their client imports themselves.

The module writer is a local catalogue proposal. It uses the declared parser and its pinned
archive. None of these commands publishes or activates a declaration, stages files in the
working index or commits changes.

1. Use `node tools/frontend-kernel/writing/modules.mjs --inventory` to survey the active files,
   or give it one inventory ID and `--json` to inspect a writing. The reader follows static
   imports and links complete pure dependencies with SEJ `runs`. It keeps the sources those
   calls reach. A gap, a cyclic import or a dependency of the kernel's own startup prevents
   preparation. An export count alone never qualifies a migration. The summary counts affected
   files by syntax and unresolved dependency. Its nearest files have no outstanding import
   or startup restriction. Use `--inventory --json` for every exception, its first line by
   syntax and the reason for each unresolved import.
2. Record real calls while running selected tests with the preload. Set `SFX_FRONTEND_RECORD`
   to a private JSON config with `tests` (repository-relative entrypoints), `output` (a file
   prefix in an existing private directory) and `targets` (client-relative paths mapped to
   exported function names mapped to options). See [the recorder](../../../tools/frontend-kernel/record.mjs).
   Only use inputs safe to retain. Each worker writes a bounded JSONL journal. Failures retain
   a message digest. Clear the variable before proof. Select calls from the journals without
   editing their arguments or answers. Keep any export without a real successful example active.
3. Run `node tools/frontend-kernel/writing/prepare.mjs <inventory-id> <journal> ...`. Add
   `--turn <reply.json>` to check the agent's answer, generate the spec and keep the accepted
   turn inside the candidate. For a requested live conversion use
   [`--model ask` or `--model verify`](../../frontend-kernel/sej-authoring.md#prepare-an-exported-function-module)
   with the same calls. An ask admits at most one new run. Verify consumes only retained runs.
   For a retired module [replay the receipts](../../frontend-kernel/sej-authoring.md#verify-model-runs)
   without preparing or installing anything. Supply
   `--approved` only for a pattern the person has already approved. The original, writing and
   export boundary are bound to that choice. Each value module reuses a single stateless kernel.
   Its proof binds the caller names, imported exports, observed calls and implementation of the
   resolver. Unrelated edits inside a caller do not invalidate a pure function's proof.
4. `node tools/frontend-kernel/advance.mjs` takes the approved candidates in use-case order.
   It proves each in both clients and rechecks the installed document, including direct Node
   caller tests. Its private Git index captures the checkout before each move. Extra edits during
   a move fail that check and restore the original. If the proof is still current, the command
   retries once from a fresh snapshot. It reports unresolved exceptions, continues with the
   remaining candidates and exits with a failure if any attempt remains unsuccessful. Each
   installed document holds its own evidence. Give the command inventory IDs to restrict it
   to those files.

Use `node tools/frontend-kernel/writing/history.mjs` to reproduce the historical writings
and `node --test tools/frontend-kernel/writing/qualify.mjs` for the proposed rules. The
historical, file-specific rules are used only to reproduce the earlier revisions.

## Tools

The repository's own Node tools under `tools/` migrate to SEJ the same way, one file at a time, on a second profile of
the same kernel engine: `node-tool` (`tools/kernel/kernel.json`). It runs a tool in its own Node process. Its host
providers are files, process, environment, output, exchange, clock, timer and chance, each held to its contracts in
`tools/kernel/hosts.mjs`. The `node-path`, `node-url`, `node-hash`, `node-object`, `node-text`, `node-format`,
`node-method` and `node-assert` operators in `tools/kernel/operators.mjs` are pure work that Node computes itself, so a
writing and its original agree on every platform.

Start a retired tool with the shared resolver. It finds the adjacent `<name>.sej.json` where the module was and starts
its writing at the original's address, with the process's arguments:

```powershell
node --import ./tools/frontend-kernel/register.mjs tools/<path>.mjs [args...]
```

A tool's writing comes from the tools revisions in `docs/frontend-kernel/writing/tools.json`, read by
`docs/frontend-kernel/writing/tools.js` composed into the module writer. Each revision adds rules to the ones before
it, and its `modules` field pins the module revision it builds on. A tools rule applies only while a tool's start is
written, so module writings do not change.

1. `node --import ./tools/frontend-kernel/register.mjs tools/kernel/writing.mjs <tools/path.mjs>` lists the holes. A
   hole is closed by a general rule in a new tools revision, never by a case for one file.
2. `node --import ./tools/frontend-kernel/register.mjs tools/kernel/migrate.mjs candidate <tools/path.mjs> <examples.json>`
   reads the file with no holes, then runs each example on the original and on the writing. Every example compares
   the exit code, the output, the errors, each file left in the example's sandbox, and each file the run writes
   beside the tool in its own folder. That folder is put back after every run. No document keeps a sandbox path in
   any spelling: each becomes `{sandbox}`. It writes fixtures from the kernel's own runs, reaching every outcome on
   both kernel paths. A refusal is the files host's own answer where the path does not exist, or lies under a file
   when an absent folder would be made. A failure that depends on what a file holds is reached by a case. A case sets
   one read's answer, or several (`reads`) that must agree for a later check to be reached. The candidate goes
   under ignored `artifacts/node-tool/candidates/`.
3. `node --import ./tools/frontend-kernel/register.mjs tools/kernel/migrate.mjs retire <tools/path.mjs>` makes the two
   changes: the adjacent `.sej.json`, and the unchanged original moved to `tools/retirement/<path>`. It then starts
   the tool by its own address and compares every example with what the original did. A difference puts the
   original back.

A library of tools (a module with exports) is read with each export as its own port. Its example names the export
it calls and its arguments: `{ label, call, args }`, an argument a JSON value or `{"$text": path}` / `{"$json": path}`
for a repository file. `{"$text": path, "replace": [[find, with]]}` is that file's text with every `find` replaced: a
real input missing one anchor reaches an outcome that no kept file reaches. Parity compares what each side returned or
threw. The resolver gives a retired library's
exports to every importer. A process that starts a tool or imports a library without the resolver, such as a test's
`execFileSync` of a build, sees it once the resolver is registered for it: `NODE_OPTIONS=--import=./tools/frontend-kernel/register.mjs`.

From tools revision 124, a library that uses its module address or a table of literal patterns can have
an `original.initialize` port. The resolver supplies the original module URL. The kernel reads the constants
once and passes their JSON values to each export. The initializer has its own outcomes and fixtures. Set
the case's `port` to distinguish a read during initialization from a read during an export call.
An ordered pattern lookup uses the first matching row. Only literal, stateless patterns qualify. A table
export restores its declared pattern columns as Node regular expressions. The loader supports these libraries
for JavaScript importers. From revision 127, an SEJ importer resolves the imported address against its own,
runs the initializer once and passes the result to each linked export. A nested fixture records the initializer's
host answers. The kernel runs the linked scenario on replay. An import of the regular expressions themselves
still needs the Node loader because these objects cannot cross a JSON port.
Run `node --import ./tools/frontend-kernel/register.mjs --test tools/kernel/qualify.mjs` to qualify the rules.

A file that imports a retired library beside it is written against that library's document (tools revision 117).
Each call of an export runs that export's port as a step of the importing document, and the writer joins the
library's sources into it. `original.linked` names each library entered, with its document and digest. A runs step
runs wherever the run reaches it. So it is written only where no branch decides it, and a library that calls a host
only where nothing failed before it. The library's error is the importer's failure. That outcome is named in
`original.linkedFailures`, and it is reached where the library's own fixtures, in the same document, end at a failure
of that source. Parity starts both sides with the resolver, so the original imports the retired library as every
importer does.

A file is left in place while a test reads its text, as `modular/packet.test.mjs` reads `prepare-tests.mjs`. It is
also left while something starts it without the resolver that cannot be given one, such as a CI workflow. Where JavaScript and SEJ differ, a
tools rule keeps JavaScript's behaviour:

- A path that is not given reaches Node as `undefined`.
- A refusal keeps its error class.
- A list item past the end joins into text as `undefined`.
- `process.exit` ends the run at its own outcome, and then the process exits with that code.

## The loop

An event at a port starts its scenario on the state. Each step's expression is evaluated. A step that names a host
provider is resolved by that provider's profile, its request and answer held to the host's contracts. The outcome the
SEJ selects commits its answer to the state where the port's `commit` says, and a failure outcome commits nothing. The
ports the run raised run next, before any event waiting outside. Every view is drawn again and patched in place by
`embody`. One event runs at a time.

## Where it is drawn

Start at `/circuit/agent` in each client. Select **Frontend kernel** in the conversation
header. Follow both comparison shortcuts and open a document through the picker.
Check the rendered controls and the address. A working direct URL alone misses a broken
entry point. Both clients draw these screens with `agent/js/frontend.js`.

| Screen | Address | What it shows |
|---|---|---|
| Files | `/circuit/agent?frontend=files&folder=<folder>` | The listing by folder: each file's size, the mechanics and effects found by rule, its state, and the ten use cases. A file with a document is named by it and opens it |
| A document | `/circuit/agent?frontend=doc&doc=<path without .sej.json>` | A converted file as it loads: the source open verified on its circuit, its seven checks, its module and callers, its circuit with who wrote each part, the original with those lines lit, and its proof |
| A file | `/circuit/agent?frontend=file&file=<path>` | Its mechanics by rule, its circuit with `node-page` over every host, its code, SEJ and strip, its board, its ports, parity and the live panes |
| Kernel | `/circuit/agent?frontend=kernel` | The loop, the hosts and their contracts, every rule, what code becomes, the operators and the manifest |

The conversion is a coding agent conversation in the one dock. The plan has four steps:

1. read by rule;
2. write the SEJ;
3. run parity;
4. replace the file.

Each edit is marked by who wrote its forms. The conversation gains the line kinds `reading` and `forms`. Only the
person's approval replaces a file.

## Files

```
live-circuit/circuit/kernel/
  registry.json                                  every document and contract, each by its role; web-assets.mjs serves them
  js/kernel.js  js/hosts.js  js/operators.js  js/boot.js  js/stand-in.js  js/loads.js  js/contract.js
  contracts/  data/kernel.json  data/inventory.json  data/uses.json  data/vectors.json
  modules/<module>.json  written/<module>.json  sources/<id>.json  manifest.json  parity/<module>.json  fixtures/<module>.json
  parity.html  js/parity.js                      the bench; ?module=<id>&example=<n> opens an example from served files
live-circuit/circuit/agent/js/frontend.js  agent/js/board.js  agent/js/ties.js  agent/js/frontend-loop.js  agent/frontend.css  agent/frontend/
/circuit/kernel/documents.json  /circuit/.sej.schema.json   made by web-assets.mjs: the documents standing in the build, and their schema
live-circuit/circuit/sej/data/kernels.json       node-page and the host profiles
tools/frontend-kernel/sources.mjs  parity.mjs  fixtures.mjs  compose.mjs (what they and the tests share)
api-catalogue/data/consumers/frontend-kernel.json
docs/frontend-kernel/design/scenes.json.gz       the design's kept evidence: scenes, examples, reading, rules, form trace,
                                                 inspections with their kept writings by pair (the boundary pair
                                                 `modules` included) and needs; at sfx-website d5f1aa61, 1,712,542 bytes
                                                 (14,500,247 of JSON); never served
```

## Tests

| Test | What it holds |
|---|---|
| `kernel/contracts.test.mjs` | Registration, contracts, serving, per-source manifest digests and rejection of changed sources, boundaries and parity; every document standing in the build loading with its seven checks holding, and a change to any one of them failing that check |
| `kernel/kernel.test.mjs` | The loop as written above; `sej.js` answers every kernel vector with the two operators registered |
| `agent/frontend/reading.test.mjs` | Every rule's forms are operators `sej.js` evaluates; every mechanic found is written into the SEJ; every form traced |
| `agent/frontend/scenes.test.mjs` | All three scenes replayed, every beat, through the page's own step and the dock's; the two documents `load` opens checked and proven |
| `kernel/parity.test.mjs`, `kernel/fixtures.test.mjs` | Parity fresh by both digests and holding; every fixture holding both ways, every outcome reached |
| `kernel/stand-in.test.mjs` | Verify clock calls, direct field writes, getters, exception and callback order, and rejection of changed sources and providers |
| `node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/client-parity.mjs` | Follow the Coding agent entry in the local web image and Electron. Compare the document list, kernel hosts, both live controls, numbered checks, expected failure and reader cases using retained catalogue evidence. Append a screenshot directory for visual review. Inspect the deployed browser separately. |
| `node tools/frontend-kernel/navigation.mjs` | Compare the original view and inspector links with the stand-in and the console, including returned targets |
| `node tools/frontend-kernel/replay.mjs` | Compare the console's replay controls in Chromium against the original clock on two retained captures |
| `npm --prefix desktop run verify:maintenance` | Exercise the desktop console and its replay strip on retained evidence |
| `agent/frontend/loop.test.mjs` | The harness on the kept rounds and on cases that each break one check |
| `agent/frontend/decomposition.test.mjs` | A boundary pair writes only an accepted merge, at its sites; the kept boundary writing runs the extracted code once from a call under each site's guard, every other step keeping its name and every circuit holding `.sej.schema.json`; each site the same code as the circuit written once; the request builders counted from both writings, two then one, and a decision alone writing nothing |
| `kernel/guard.test.mjs` | No module holds a word, a path, a source or capability id, or a glyph the sprite lacks |

### Catalogue preparation and admission

For the retained replay leave `SFX_FRONTEND_READING` unset. Use
`node tools/frontend-kernel/catalogue.mjs prepare` with the installed
[CLI's session](../../sla/product-contract.md#calling-a-capability-needs-no-endpoint) to
compare the current Node authority with its retained predecessor. This requires Git commit
`c9659083b4293666e7102d267c125a095b7d37e0` in this checkout's history. It writes the proposed
dependency, proposed authority and `reader-fixtures.json` under ignored `artifacts/frontend-kernel/`.
It also reads the active catalogue and the provider inspection, checks the pinned archive and
member, and prepares the provider and declaration steps. These are local candidates. The command
makes no writes to staging.

- `catalogue-basis.json` records the generation, catalogue digest, provider inspection's claim
  and program digests. Keep both `ABSENT` and `DECLARED` unverified until the
  [independent comparison](../../frontend-kernel/read-by-rule.md#walk-the-recorded-inspection)
  holds. Compare the exact key against a complete selection for the same scope and snapshot.
  Check a known selected provider through the same lookup. If either source is unavailable,
  record the missing evidence. Repeating the inspection cannot establish absence.
- `provider-plan.json` begins with the dependency and port. After the dependency is admitted,
  `node tools/frontend-kernel/catalogue.mjs profile <selected-dependency-digest>` reads it and
  composes the provider profile. Once the matching provider is selected, the same command
  reads its declaration and composes the binding. Never substitute a computed hash for an
  estate readback. The generator cannot register a provider by itself.
- `store-steps.json` and `parser-steps.json` are the candidate steps of `store-frontend-reading`
  and `parse-frontend-syntax`. Confirm storage readback with `verifyStorageReadback` and verify
  the provider and child command before revising the reader. `reader-invokes.json` names the
  existing parser commands and the new child. The catalogue resolves its invocations from the
  published commands. The new child must already be available when that revision is staged.
- `selection-steps.json` and `reader-steps.json` are revisions of `read-declaration` and
  `read-code-into-circuit`. The revised reader preserves ordinary requests. Regenerate against
  the current generation whenever a selection changes. Review any changed published SQL
  before extending the read.

In API catalogue → Consumers → Frontend kernel, open the reading need. **Stage fixtures from JSON**
compares every pair with the required input and output digests, in order. A mismatched pair, changed
generation or conflicting answer leaves the draft unchanged. Repeated imports skip existing pairs.
The draft changes only the command's fixtures. Its steps, the dependency and the authority must also
be declared and proven before activation. The [adoption record](../../frontend-kernel/README.md#step-4-preparation)
tracks the outstanding declarations.

**Preflight the parser's success fixtures.** Run this from the checkout with the program and rules
you want to check, with the installed CLI signed in. It reads the active catalogue, provider
inspection and selected declarations. It admits no run.

```powershell
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/catalogue.mjs preflight-parser
```

With no arguments it checks the active `parse-frontend-syntax` cases. To check a replacement,
append the file containing the complete ordered JSON array of cases from **Revise its steps**.
The check rejects a shorter list. For a rules change, append the proposed steps JSON file after
the cases file. The [preflight](../../../tools/frontend-kernel/parser/preflight.mjs) compares
the current provider and dependency with the local profile and checks that the declared guard
admits both the serving and proposed programs. It runs the prepare and answer expressions around
the local, digest-checked reader. Every answer must match in full and end in `WRITTEN` with
sources and no holes.

Compare the basis digest with the page before publishing. The report also gives the provider,
dependency, program and case digests, revision and fixture sizes. The local replay checks the
declarations. Verify the candidate's actual results on the activation receipt.

**Releasing a new rules revision of the reader.** Take these steps in this order. They are recorded in the
[adoption record](../../frontend-kernel/README.md):

Prepare the revision with
`node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/catalogue.mjs prepare-revision`.
This reads the selected staging declarations, checks the old answers with the old rules and replays
all retained inputs plus the download startup script, linked SQL text module, live watcher and
workbench drawing module, shared splitter and objective entry module with the proposed rules. It writes the dependency, entry
and catalogue revision under `artifacts/frontend-kernel/revision-<n>/`. It publishes nothing.
Use those first two files in step 1. For steps 2 and 3 load `parse-frontend-syntax.json` using
**Load steps and fixtures from a revision file**. A moved basis requires a new preparation.
Compare both changes before publishing and verify the active cases again after activation.

1. Revise `frontend-parser-v1` first, with sfx-api's `tools/source_reading/chain.mjs` through the installed CLI. Give
   it the provider's newest definition digest. Build its entry with `linkedReader({ admit: [<served program digest>] })`,
   so that its guard admits both the program the active generation serves and the new one.
2. In the API catalogue page, open Revise its steps on `parse-frontend-syntax`. Starting from the steps it serves,
   replace only the declared rules (mapping, revision, canonical) and the step's `program`, using `linkedReader()`.
3. Put the command's fixtures in the editor's `cases`: each served input, with the answer the new revision gives it
   here. Before publishing, check that the old revision here gives each fixture's served expected answer.
4. Publish, then Activate. A candidate takes the active generation's number plus one, so a second try has the same
   number as the first.

For revision 35, compare the revision 34 digest and rerun the browser checks in
`tools/frontend-kernel/writing/module-forms.test.mjs` and the import and rejection cases in
`tools/frontend-kernel/writing/remaining.test.mjs`. The page adapter accepts a getter only from
a port bound by that instance. It reads `arguments` and `callee` only as own data fields of plain
records. Namespace imports need measured exports for every static member. An escaped namespace,
unresolved import, access to a function's private fields or a blocked browser operation must
remain unqualified.

For revision 36, reproduce the revision 35 digest and run both checks above. Use a fresh
browser context for preference tests. The declaration lists the keys for the theme, dock,
rail and panel sizes. The adapter checks the selected key before each read or write.
No storage object crosses a port. A measured imported factory can return a plain record
whose own locally declared method happens to be named `write`. The adapter must verify
both that record and the original method on each call. Keep document writes and HTML
setters blocked. Qualify the browser's standard and prefixed speech constructors by identity
without starting recognition. Run the retained splitter and objective entry fixtures through
the reader and verify each case on activation.

For revision 37, reproduce the revision 36 digest first. The [mount rule](../../frontend-kernel/writing/page-mount.js)
requires an imported shell factory, a fresh div, a constant class and a bounded literal of
empty divs mounted on the measured shell page. The declaration emits element creation,
attribute and append operations through the existing provider. Dynamic markup, handlers,
frame writes and writes on existing elements remain excluded. The catalogue fixture covers
a complete mount. The four page tests exercise independent mounts with subsequent blockers.

For revision 39, run the [repair scenarios](../../frontend-kernel/repair-transitions.feature)
against the two readers with
`node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/writing/repair-transitions.test.mjs tools/frontend-kernel/writing/module-forms.test.mjs`.
Keep the revision 38 profile for reopening the earlier finding. Generate the active profile
with `node tools/frontend-kernel/build-sej-schema.mjs`. Keep resource names, browser permissions
and module bindings in the catalogue mapping. A new rule must have an independent fixture,
a near-match that still fails, and an observed result in the browser for effects it adds.

Compare the same file bytes on both sides. The agent uses the previous finding to group
retries. It derives example inputs from the written comparisons and provider requests,
then runs each circuit and verifies its successful outcome. A lesson records the earlier
finding, both run identities, the profile digests, circuit and fixture counts and the
evidence digest. After reload, verify these against the saved document and replay from the
restored sources. Check the rejected callback path in the browser separately. A refusal
does not count toward the number of successful fixtures.

When several people are publishing, coordinate a single activation window. Compare the full
active digest after the preceding activation with the revision file's basis. Prepare again if it
moved. Confirm the activated digest and each ordered fixture before starting the next batch.
In Console files, use **Retry learned patterns** for older readings with proved examples, then
**Convert remaining to SEJ** for the remainder. Wait for the queue to finish before reloading.
Compare the restored states and lessons once no unread files remain. Report any incomplete
file and the gap that still prevents a complete reading. **Converted** records a complete
rule writing. It leaves the separate browser parity and installation decisions open.

For the `read-code-into-circuit` consumer's foundation fixtures, after publication and activation on the catalogue page, run
`node tools/frontend-kernel/catalogue.mjs verify <activation-run-id> <selected-authority-digest>`.
It reads the active catalogue, receipt and declaration. All three must agree. Each result comes
from the activation's observed answer joined by generation, ordinal and command to the original
input. The default writing must match the explicit latest revision. The importer checks the
reading, executable forms, boundary, trace and holes before writing and keeps the accepted spec
for each source. An unsuccessful verification exits without producing a new evidence file.
Set `SFX_FRONTEND_READING` to the successful verification's file for the tools and tests.

A file page opened with `conversation=<id>` reads the selected conversation. The proposed
`reading` line identifies the mapping through its `authority` object and the run through `run`.
The page reads that declaration once by digest. The published output must supply `source` with
the original digest and match the fixture answer in all other fields. Fixtures request
`includeSource: false` because the input already holds the bytes. Opening the page admits no run.
A missing, stale or unverifiable result supplies no detections. The client never draws from the
local fixture file or the catalogue's activation receipt.

On a file with a verified writing, **Generate SEJ** asks for a proposed spec. Compare the
source credits in the dock and open each round in Run Analysis. The clock and navigation
already have qualified names, types and crash checks. The dock keeps their executable forms
fixed and displays the proposed sentences in memory only. **Stop after this round** prevents
the next admission. Changing files or conversations also ends the sequence. The dock cannot
approve a replacement or move a file.

### Regeneration

Run these tools in order whenever a scene, rule revision or file changes.

1. `node tools/frontend-kernel/sources.mjs`;
2. `node tools/frontend-kernel/parity.mjs`, which needs Chrome;
3. `node tools/frontend-kernel/fixtures.mjs`.

Run `node --test live-circuit/circuit/agent/frontend/reading.test.mjs` to check the reading. The live
comparison skips when the retained results are absent. Keep the environment set for the whole active run.

`node tools/frontend-kernel/parity.mjs --serve` serves the bench locally for a person to open. Whatever drives the kernel
waits until it is idle before its next action: `raise` answers once its own event has run, while the ports it raised
are still draining.

The shared manifest pins the two pilot histories for the bench. Both originals are under
`retirement/`. The plan's coverage map
is `docs/coverage/frontend-kernel.json`, and its gate is
`node --import ./tools/frontend-kernel/register.mjs tools/coverage/coverage.mjs frontend-kernel`.

## What it needs from other owners

[The request, 2026-12-12](../../request-frontend-kernel-backends-2026-12-12.md) names each need and where it lands.

- **Asked of another owner:** `read-by-rule`, and `boundary-writing` beside it. Both are revisions of the estate's
  `node-syntax-mappings` and of `read-code-into-circuit`, made from the API catalogue's Consumers view.
  `boundary-writing` keeps the module's boundary as data with revisions beside the writing rules: the request names the
  boundary revision, and the answer gives the writing, its trace and the circuits it moved. Until it is served, the
  inspection draws **Write it** as not available yet and keeps the person's decision. The boundary writing in the kept
  evidence is test evidence only; nothing in sfx-platform runs the design's writer or moves a boundary by hand.
- **sfx-platform's own:** everything else. That covers `node-page`, the hosts, `entries`, `json-text` and the fraction
  operators. Each is held by the vectors the request lists, which `kernel/kernel.test.mjs` evaluates.
