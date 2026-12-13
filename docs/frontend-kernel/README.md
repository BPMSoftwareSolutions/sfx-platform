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

| Step | Local result on 2026-12-12 | Still required |
| --- | --- | --- |
| 1. Product contract and guides | The writing and replacement rules are recorded in the contract, agent notes, skill and [request](../request-frontend-kernel-backends-2026-12-12.md). | |
| 2. Kernel and sources | The bench runs 14 sources from the retained writing. Browser parity and both fixture paths pass at the selected revisions. | |
| 3. View and replay | The Files, file and Kernel screens use the shared agent dock. Both scenes replay through the page's own steps. | Check the published readings in both clients. |
| 4. Read by rule | The API catalogue's Frontend kernel consumer specifies 20 readings and five writings through the coding agent's command. | Publish and activate the declarations on the person's word after the fixtures pass. Verify actual results and pin navigation at revision 3. |
| 5. Conversation | The local turn contract and harness check both retained replies, rejections and repeated replies. | Connect the admitted conversation and verify real `ask-model` rounds in Run Analysis. |
| 6. Replacement | The bench verifies source and boundary digests. Both originals and their imports remain in use. | Cover the caller requirements below, prove the stand-ins, obtain approval, replace the originals and record both clients. |
| 7. Owner verification | Pending. | Local proof and the owner's word to push. |
| 8. Remaining 179 files | The inventory groups them by use case. | Start with exported functions in use case 3. No further scenes are required. |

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
`kernel/manifest.json` identifies each candidate by its full digest, boundary, original and parity.
A changed source or missing proof stops loading. A pin confers no replacement approval.

All 19 fixtures reached their declared outcomes through both `fixtureRun` and the shared engine's
`fixtureRunOf`. Together they reach every outcome. The driver waits for `idle()` between actions,
since `raise` can return before the events that action raised finish draining.

### Catalogue evidence

On 2026-12-12, the staging catalogue read returned generation 57
(`sha256:e0e3763fa0ee1dbadfe635b92c2c2cce2adc3e4a87d2cc68ce3a8ac0668b9040`).
The `read-code-into-circuit` declaration at
`sha256:332ada52ed0c7cb73fdc6dd1642bbe401ea3bebd1539c9550f5f6b71cfa4daae`
listed one fixture. Retained run `1775cdaf-0440-aceb-896b-5157d2f7c894` reached `READ` and returned
program constructs and calls. That result lacks the revisioned writing and form trace needed here.

The [consumer](../../live-circuit/circuit/api-catalogue/data/consumers/frontend-kernel.json) names the
`node-syntax-mappings` authority and the expected canonical digests. Check all 25 cases through
`/circuit/api-catalogue?consumer=frontend-kernel`. The live comparison in `agent/frontend/reading.test.mjs`
takes the retained authority and results via `SFX_FRONTEND_READING`. Without them it explicitly skips.
No catalogue publication, activation, live model turn or replacement is evidenced by the local checks.

### Caller requirements before replacement

- `circuit-runtime.js` imports both `renderDetail` and `relatedLinks`. The written boundary exposes
  only the first. Record the standalone call that returns a node for the inspector and extend the
  boundary rule to represent it.
- The replay code assigns `clock.rate` directly when loading and restoring a run. Calling `speed()`
  instead would pause and notify listeners. Record both assignments, immediate reads after a step and
  the ordering of the reset callback on seek. Preserve synchronous errors and the getter in the adapter.
  The current `raise` returns a promise.

Prove these cases alongside the existing examples before changing the imports. Keep `dom.js` through
its last importer. On the subsequent sweep, record each use case's calls in both clients, approve its
pattern once and return exceptions to the applicable rules, host contracts or model checks. Continuing
automatically requires the person's choice.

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
