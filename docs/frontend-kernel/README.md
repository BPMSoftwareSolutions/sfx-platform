# The frontend kernel: the record of its adoption

Dated record, from 2026-12-12. It is kept up to date as each step lands. The current guide is
[the frontend kernel skill](../implementation-skills/frontend-kernel/README.md), and the
[product contract](../sla/product-contract.md) governs through its row *Frontend kernel*.

The adopted design is retained as local evidence. All implementation and tests use sfx-platform's own
source and that evidence. No other checkout is required.

The frontend kernel, `node-page`, is part of the SFX platform. It is not the SDA kernel. It follows the SDA kernel's Node
law by design, and never runs on, asks anything of or changes the SDA kernel.

[The request](../request-frontend-kernel-backends-2026-12-12.md) says where each need lands. Only `read-by-rule` is
another owner's.

## Adoption status

| Step | Result through 2026-12-13 | Still required |
| --- | --- | --- |
| 1. Product contract and guides | The writing and replacement rules are recorded in the contract, agent notes, skill and [request](../request-frontend-kernel-backends-2026-12-12.md). | |
| 2. Kernel and sources | The bench runs 14 sources from the retained writing. Browser parity and both fixture paths pass at the selected revisions. | |
| 3. View and replay | The Files, file and Kernel screens use the shared agent dock. Both scenes replay through the page's own steps. | Check the published readings in both clients. |
| 4. Read by rule | The candidate mapping and dependency, 25 complete expected fixtures, activation check and conversation read path are prepared. Generation 57 matched 0 of 25. | Admit the parser and mapping through the catalogue, implement the rule reader and writer in declarations and prove every case before activation. Then regenerate, pin navigation at revision 3, rerun parity and verify both clients. |
| 5. Conversation | The [one-file conversion](sej-authoring.md#generate-sej-from-one-javascript-file) used staging `ask-model` with a locally qualified reader for the clock and an exported function. [Both receipt sequences](#model-rounds-on-2026-12-13) replayed successfully. | After step 4, walk the clock in the live dock and inspect the individual runs and correction in Run Analysis. |
| 6. Replacement | The shared console uses 10 clock sources and 4 navigation sources. Both originals are in [retirement](../../live-circuit/circuit/retirement/) for parity. [Caller checks](#the-first-console-import) pass in Chromium and Electron. | The live catalogue and conversation checks remain separate. |
| 7. Owner verification | Pending. | Local proof and the owner's word to push. |
| 8. Remaining 179 files | The [migration tool](../../tools/frontend-kernel/migrate.mjs) checks one file or the ordered inventory. | Start with page startup, including the exported-function boundary and the address and keep hosts. |

## What was run

The original files under `live-circuit/circuit/` matched the retained reading.

| File | SHA-256 |
| --- | --- |
| `navigation.js` | `a4906fcf06124cf93d609eb24b9192c682c46c8f15a83497b560e2436a877c2e` |
| `playback-clock.js` | `c3d0997c76ccd0cdd0e6f2a7965a7f53797e1f1f6dabb05c3cd3778b6f2a313b` |

Each scene selects parts of the writing. The retained edits replay through `applySejEdits`. Their executable
forms must match the corresponding writing by digest. The module data keeps the model's contribution,
examples, controls and cases. The writer supplies the state, ports, views and original call shape.

| File | Detections | Rule credits | Plain read credits | Model credits | Sources | Fixtures |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Navigation | 102 | 110 | 33 | 14 | 4 | 6 |
| Playback clock | 82 | 215 | 283 | 15 | 10 | 13 |

Credits count the forms in the edits across each scene. A form can occur in several edits. Neither writing
has a hole. Of 39 beats, 14 carry computed edits. The [coverage evidence](../coverage/frontend-kernel.evidence.json)
covers 18 screens and 76 clean captures across browser and desktop, including both themes.
All six panel checks include restoring a size after a reload. This evidence covers the retained replay.
In a separate browser walk, selecting the drawing effect in navigation highlighted 19 lines and selecting
fallback in the clock highlighted three. Both selections matched the reading in dark and light.

### Browser parity and fixtures

`tools/frontend-kernel/parity.mjs` compared markup, outputs, timers and faults at 124 steps in headless
Chromium. A difference calls for a writing rule revision. Every file is then written and compared again.

| File | Rules | Examples | Steps | Result |
| --- | ---: | ---: | ---: | --- |
| Navigation | 1 | 3 | 20 | Each example first differed at step 2. |
| Navigation | 2 | 3 | 20 | All matched after `entries` preserved declaration order. |
| Navigation | 3 | 3 | 20 | All matched on the repeat writing. |
| Playback clock | 2 | 2 | 32 | The speed example first differed at step 2 and the stepping example at step 7. |
| Playback clock | 3 | 2 | 32 | All matched after fraction arithmetic preserved browser time. |

The scene selections pin navigation at revision 2 (`8e4094c6…`) and the clock at revision 3
(`aa31e7e1…`). Navigation's repeat writing at revision 3 (`7fe6c3a4…`) has its own parity result.
`kernel/manifest.json` identifies the pilot bench candidates by digest, boundary, original and parity. Each live SEJ document carries its own pins.
A changed source or missing proof stops loading. A pin confers no replacement approval.

All 19 fixtures reached their declared outcomes through both `fixtureRun` and the shared engine's
`fixtureRunOf`. Together they reach every outcome. A turn now completes all the ports it raised
before returning. Queued callers await `raise`. The clock uses `raiseSync` through the same interpreter.

### Catalogue evidence

On 2026-12-12, the staging catalogue read returned generation 57
(`sha256:e0e3763fa0ee1dbadfe635b92c2c2cce2adc3e4a87d2cc68ce3a8ac0668b9040`).
The `read-code-into-circuit` declaration at
`sha256:332ada52ed0c7cb73fdc6dd1642bbe401ea3bebd1539c9550f5f6b71cfa4daae`
listed one fixture. Retained run `1775cdaf-0440-aceb-896b-5157d2f7c894` reached `READ` and returned
program constructs and calls. That result lacks the revisioned writing and form trace needed here.

On web release `599d4d7`, the [consumer](../../live-circuit/circuit/api-catalogue/data/consumers/frontend-kernel.json)
and the verifier both showed 0 of 25 required observations in activation run
`5c49695e-2adb-9b63-8e1f-13fb2177c85d`. The reader's one activation case expected a refusal
(`AGENT_CODE_INVALID`). It supplies no successful reading. No new generation was published or activated.

The Consumers file picker accepted 25 fixtures on web release `93a411c`. After changing the
parser member and refreshing the authority and observation digests, I staged all 25 again on
`e43407f`. Changes showed one local edit to the fixtures of `read-code-into-circuit` and no
page refusal. Publishing that edit alone would still run the old reader.
The list can be regenerated and staged again from the [guide](../implementation-skills/frontend-kernel/README.md#catalogue-preparation-and-admission).

### Step 4 preparation

The [read-by-rule design](read-by-rule.md) follows one file from the declared parser
through the revised reader. It shows how the catalogue proves all 25 cases and what
the person can verify before each change takes effect.

The [mapping read](design/node-syntax-mappings.v1.r2.json) is the `read-declaration` result for
`node-syntax-mappings.v1` from declaration run `6f9ae005-6f14-a461-5f96-82efd5cc30fc`.
The estate selected revision 2 with digest
`sha256:d1306432667dc1e57f4c92afddcdc8916b9742d4d91d211f35a16d6818b86b9d`.
The proposal keeps the existing TypeScript mappings and adds the frontend detection, plain,
writing and boundary rules, three writing revisions and the model's question contract. Its
canonical JSON hash identifies the proposal for comparison. Only the estate's readback
can identify the selected definition by its storage digest.

The [parser dependency proposal](design/acorn-v1.json) pins Acorn 8.19.2. The archive's SHA-512
matched the [registry record](https://registry.npmjs.org/acorn/8.19.2). The SHA-256 values of the
archive and its `package/dist/acorn.js` member are checked in memory. This UMD member lets the
declared Node program use a fixed script literal. Source text only goes to Acorn as data.
Neither client loads this program.

All 20 files match Git revision `c9659083b4293666e7102d267c125a095b7d37e0`. The current copies
of `console-blocks.js`, `console-data.js` and `console-documents.js` have changed. The
[preparation tool](../../tools/frontend-kernel/catalogue.mjs) checks each original byte length
and digest before composing its attachment. The 25 expected answers include the default
revision for each converted file and five explicit writing requests. No file contents or
expected answers are bundled into the consumer. It compares the complete canonical input
and output digests against the observed activation results. It lists the file and revision
for each comparison.

The retained edits credit 110 forms to rules, 33 to plain reads and 14 to the model for
navigation. The corresponding counts for playback are 215, 283 and 15. Count the forms
selected by each edit at its writing revision, including mends. Summing the final trace
would lose earlier edits and double-count repeated forms. The reading test checks these
counts on the retained replay and applies the same test to the observed traces when present.

#### Local qualification of the reader

The [Node program](../../tools/frontend-kernel/parser/declaration.mjs) composes the pinned Acorn
member, [detection](reading/detect.js), [writing](writing/lower.js) and the [answer](parser/answer.js).
It runs only the admitted program text. The source under review supplies no executable instruction.
The [catalogue revision](../../tools/frontend-kernel/reader.mjs) keeps ordinary requests on the
existing reader. For frontend requests its three estate reads measure the original file, check
the archive and member against the dependency, and read the mapping selected by this generation.
The last crossing calls `parse-frontend-syntax`. The complete result comes back to the caller.
The [storage proposal](authority/README.md) uses the existing passive persistence contract.

I exercised the generated entry directly with the unchanged Node declared-provider resolver at
`d7727c36dab2a2fb961868c225432981bf6f2bef`, outside the clients. The check supplied measured
input bytes and the proposed mapping in memory. It did not run the SQL, admit a provider,
exercise a language crossing or activate anything. The [local record](parser/local-qualification.json)
keeps only the digests and counts. The 25 complete answers matched the 25 expected answers,
also after canonicalizing the mapping. All 20 optional source returns matched the original
file digests. A changed artifact digest, an undeclared revision and a model reply with steps
were rejected. The retained-source browser run still holds at revisions 2 and 3 for navigation
and 3 for playback. The 19 fixtures still reach all outcomes.

The first comparison exposed a recursive call inside a nested listener. The writer now finds
recursion across those closures while it limits the search for local bindings to their scope.
The second exposed the dependence of names and credits on JSON property order. Templates now
visit operands in expression order, including the receiver before its callback binding. These
changes bring the candidate implementation into agreement with the three existing revisions.

#### Outstanding live work

The staging inspection for `frontend-parser-v1` returned `provider_state = ABSENT` again on 2026-12-13.
**Provider absence remains unverified.** The recorded `READ` establishes that the inspection
answered. We have no independent, complete selection for the same scope and snapshot in this
record. See the [visual comparison](read-by-rule.md#walk-the-recorded-inspection).
Generation 57 has no `parse-frontend-syntax` command. Its activation matches **0 of 25**
required observations. Neither fact establishes provider absence. The current
`author-capability` command stores a capability document. It does not register the dependency,
its port, the provider and its binding. A stored document alone cannot make a profile callable.
The catalogue finding `authors-through-estate-writers` excludes an indirect call to
`apply-declared-change` or an estate writer from a catalogue command.

The next live operation needs a catalogue path that admits the generated provider declaration
and selects its binding. The [profile generator](../../tools/frontend-kernel/parser/binding.mjs)
requires real selected dependency and provider digests before emitting that binding. Check the
stored declarations against the returned text, verify the Node operation and its child command,
then revise the reads and prove all 25 answers through the catalogue. No candidate document
or local qualification is accepted as an activation. Only the verified generation can feed
source regeneration, parity and the two live file checks.

### Model rounds on 2026-12-13

The CLI used the selected staging user and the published `ask-model` operation.
The JavaScript stayed local. The [read-only replay commands](sej-authoring.md#verify-model-runs)
list the runs in order. Each replay checked the question digest, the receipt and its preceding run IDs.

| Original | Rule revision | Result |
| --- | ---: | --- |
| `circuit/experience-fill.js` | 22 | The first response failed JSON parsing. The next question returned the `contract` check. Two matching valid replies produced one source. Its stand-in matched 15 recorded calls and the fixture passed through both runners. |
| `circuit/playback-clock.js` | 3 | Two matching replies supplied feature sentences for the 10 sources. The existing names, input types and crash predicates were already established. The executable digest matched the installed file and all 13 fixtures passed through both runners. |

Two earlier clock replies ended without closing the root object. Both failed. For a qualified
writing the question now places the two empty lists before the nested spec. No reply is repaired
or accepted on the strength of an HTTP success. In a separate Chromium replay, all eight controls
matched the retired clock on each of two retained captures with 1,875 and 613 receipts.

These runs exercised the model through the CLI. The file dock requires a conversation reading
from the selected mapping. Its live check, including a model attempt to write an executable form,
remains open. Only the local rejection test exercised that case.

### Migration invariant

The [SEJ authoring guide](sej-authoring.md) shows how to check one source or module against
the [repository schema](../../.sej.schema.json) before running parity checks.

A qualified migration adds **one SEJ document** and moves the original **unchanged** into
`retirement/` with the same relative path. The caller, tests, asset map, manifests and
documentation stay untouched. If the existing loader or writer cannot express the boundary,
qualify that shared change separately before retiring the file.

The shared browser and desktop asset map resolves the original JavaScript address to named
exports backed by the adjacent SEJ document. The generated import wiring exists only in memory.
The console keeps its original imports. The loader verifies the document, source and original
digests, the parity result, the kernel and the providers. It never executes a retired fallback.

The migration tests rehearse each move independently against a temporary Git tree containing
the original and the real caller. `node tools/frontend-kernel/migrate.mjs diff <file> <base>`
checks the entire change against the tree immediately before that migration.

### The first console import

The owner approved switching replay to SEJ while retaining the original for parity. Both clients
share [the caller](../../live-circuit/circuit/circuit-runtime.js). It uses the pinned revision 3
writing of `playback-clock.js` while the new catalogue reading still awaits admission. The
original remains available to the comparison bench. Replay never falls back to it.

[Boot](../../live-circuit/circuit/kernel/js/boot.js) checks the source and boundary digests,
parity, kernel and host code, and provider profiles before constructing a
[stand-in](../../live-circuit/circuit/kernel/js/stand-in.js). Each clock gets an independent
state document. Only offsets and frame indexes go into that document. This keeps the 4 MB
capture in the console, which applies the original records by index. The kernel discards the
intermediate steps of completed turns on this path.

The stand-in matched both examples at all 32 actions, including callbacks, timer cancellation,
errors and the getter. Separate checks exercise silent rate restoration, immediate reads after a
step, reset before applying receipts, invalid numeric inputs and isolation between clocks.
Non-finite JavaScript numbers become JSON null at the port so the source selects its declared
failure. The current boundary identifies one trailing method callback. A method with several
callbacks needs an ordered parameter mapping from the writer.

`node tools/frontend-kernel/replay.mjs` compares the actual console controls in Chromium
against the original clock outside the page. It checks the receipt prefix at each action,
the displayed position and rate, and that the page requests the single clock document with ten sources and no retired implementation.

| Retained run | Frames | Receipts | Actions matched |
| --- | ---: | ---: | ---: |
| Replay timing fidelity | 1,898 | 1,875 | 8 of 8 |
| UI landing acceptance | 626 | 613 | 8 of 8 |

The Electron console test also passed with the retained run through its run strip, including
continuous motion, pause, step, seek and return to live. These are local client checks. They
supply no evidence of catalogue activation or deployment.

### Navigation and file retirement

The owner's instruction is to move a working original into retirement. The active console
uses the four pinned sources at revision 2. Its full detail mounts in a region. The inspector
uses the same view's single top-level `nav` element through `embody`, with only the navigation
data and the selected id. This covers the old `relatedLinks` call without duplicating the link
logic. The original view is retained unchanged. Its relative import of `dom.js` resolves to
the one active helper, which other callers still use.

`node tools/frontend-kernel/navigation.mjs` compared all 20 detail actions, 157 standalone
calls and 418 clicked link targets with the original. A separate consumer page loaded only
the SEJ implementation and matched 3 complete details and 34 inspector panels, with no
request to the retirement folder. Browser parity also passed at revision 3. The catalogue
gate for promoting the new writing remains in place.

Use [the lifecycle guide](../implementation-skills/frontend-kernel/README.md#one-file-at-a-time)
for further files. The [clock](../../live-circuit/circuit/playback-clock.sej.json) and
[navigation](../../live-circuit/circuit/navigation.sej.json) documents contain the approved
caller bindings and proof. The earlier separate receipts and approval list are historical.
Rechecks write to ignored artifacts. Only the two pilots have qualified caller checks.
Their retained evidence covers the exports used by the console. It does not qualify other
modules or activate the catalogue reading.

## The bench

The parity bench is served by both clients at `/circuit/kernel/parity.html`. Opened at `?module=<id>&example=<n>`, it
loads that example from what the clients serve:

- a view is opened on both sides, for a person to press;
- a machine's steps are replayed and listed, each with what both sides keep, what they handed out and the timers they set.

Locally, `node tools/frontend-kernel/parity.mjs --serve` serves it at `http://127.0.0.1:4791` and prints each example's
address.

## What sfx-platform keeps beyond the design

These are changes the plan leaves open. Each follows the design where it can:

- `kernel/registry.json` lists the kernel's documents and contracts, as every folder's registry does, and
  `web-assets.mjs` serves them from it. The registry has its own contract.
- `kernel/data/vectors.json` and its contract hold the vectors the request lists. `kernel/kernel.test.mjs` evaluates
  each one against JavaScript's own answer.
- `sej/contracts/kernels.schema.json` accepts a host provider's profile beside the estate's. The shared engine's
  `fixtureRunOf` names a host profile (`node-page/<host>`) in a call's resolution.
- A parity result keeps the input each example ran on. That way the bench and the view open it from served files, and
  never from the kept evidence.
- The inventory contract's date is a pattern, because the platform's contract check knows no `format`. The module
  contract's `copy` names the console's own file.
- A source is kept without `$schema`. The registry holds it to `sej-source`.
- `tools/frontend-kernel/compose.mjs` is what the sources, parity and fixtures tools share, and so do the tests.
- The view's words keep two of the platform's own: the dock's note while no conversion round is served
  (`dock.unavailable`), and a count of sources (`parity.sources`) where the design typed one. Its look names the
  language a parity difference is painted in for each kind of original (`parting`), and how long Try it waits for its
  page (`live.frameLoad`, the design's `player.frameLoad`).
- The view's words keep three more for the dock's lines: the reading line (`dock.read`), and the replacement's
  reply and what was checked (`replace.reply`, `replace.checked`). In a replay nothing runs, so no line names a run, or
  an object a run would hold (a code or SEJ part, or the proposal). The conversation page draws a `reading` or `forms`
  line as it draws a `did` line.
- The view's scene contract carries the design's `action` and the platform's `sej-edit` inline, because the
  platform's contract check follows only a contract's own references.
- The view stands inside the surfaces that scope its looks (`.wb-surface`, `.fk-app`), with `#fk.app` within, as the
  design's app stands in its document: a scoped rule styles its root's descendants.
- Try it is the kernel's own page, `kernel/live.html` and `kernel/js/live.js`, read from what the client serves. The
  view keeps it in a frame over the file page's live pane and posts each control pressed.
- The one splitter (`sej/js/splitter.js`) stands a handle whole just inside a panel that clips what overflows it, where
  the design's panels would cut it in half. In a scrolling panel the handle moves with what the panel shows, on both
  axes, so a bottom edge's handle stays on the visible edge.
- The shared drawing marks each provider with the kernel that runs it and how (`data-kernel`, `data-through`), as
  the layout assigned them. The capture tool reads each capture's providers and kernels from that drawing.
- Try it says a failed read in its own page, and stops there. A read cut off when the view takes its frame away
  throws nothing.
- The capture tool reaches a scene's screen through `agent/frontend/replay.mjs` (the scenes test's data and
  beats) and draws it with `agent/frontend-capture.js`. Neither is served.
- The coverage gate takes the design's kernels rule (the coverage and evidence contracts and the verifier at the
  plan's pin), and the contracts check finds the frontend kernel's contracts in the kernel and in the view.

`docs/frontend-kernel/design/scenes.json.gz` is the kept evidence: 207,146 bytes (1,995,385 bytes of JSON). It holds:

- both scenes;
- each module's examples, composed as the design composes them;
- the reading of the 20 files: 52,184 nodes, 6,121 detections, 46,168 read plainly, three left to the model;
- the detection, plain, writing and boundary rules, and each retained writing revision;
- each edit's form trace;
- the needs, each with the beats that reach it.

It is never served.

## The kernels in every circuit

`sej/data/kernels.json` gains `node-page` and a profile for each of the thirteen hosts. It keeps the kernels it already
holds, Node, C# and Python. The design's set also has Java. sfx-platform's kernels document does not, and
`node-page` doesn't need it.
