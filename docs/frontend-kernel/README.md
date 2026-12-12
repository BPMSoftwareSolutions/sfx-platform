# The frontend kernel: the record of its adoption

Dated record, from 2026-12-12. It is kept up to date as each step lands. The current guide is
[the frontend kernel skill](../implementation-skills/frontend-kernel/README.md), and the
[product contract](../sla/product-contract.md) governs through its row *Frontend kernel*.

The frontend kernel is adopted from the sfx-website frontend kernel design as it stood on 2026-12-12. Each adoption
commit's message names the design commit it was read at, and no file does. The design was read once, as the
specification, and written into sfx-platform's own source. From then on those files belong to sfx-platform and are
changed in place. Nothing in sfx-platform reads, imports, links or pins sfx-website.

The frontend kernel, `node-page`, is part of the SFX platform. It is not the SDA kernel. It follows the SDA kernel's Node
law by design, and never runs on, asks anything of or changes the SDA kernel.

[The request](../request-frontend-kernel-backends-2026-12-12.md) says where each need lands. Only `read-by-rule` is
another owner's.

## The steps

| Step | What | State |
| --- | --- | --- |
| 1 | The governing documents: the product contract's row *Frontend kernel*, `AGENTS.md`, the skill and its index row, the request and this record | Done, 2026-12-12 |
| 2 | The kernel and the two files' sources: `kernel.js`, the hosts embody, clock and timer, the operators, `node-page` in `kernels.json`, the thirteen sources from the kept scenes, parity and fixtures on sfx-platform's own files. Tests 1, 2 and 5 | Done, 2026-12-12: tests 1, 2 and 5 pass (29 of 29); parity holds on the last revision of both files in headless Chrome |
| 3 | Frontend kernel, the view, from the kept evidence: Files, a file and Kernel, the words and look, the five panels, the dock's conversation lines, and the replay of both scenes. Tests 3, 4 and 8 | Done, 2026-12-12: the view draws Files, a file and Kernel, with Try it live, and the dock draws the conversation's lines (`reading` and `forms` in `agent/contracts/conversation.schema.json`) through the adapter (`agent/js/repairs.js`). Tests 3 (on the kept reading), 4 and 8 pass. The gate is complete: 39 of 39 beats, 76 of 76 captures clean in both apps and both themes, 6 of 6 panels, 11 of 11 contracts and the stylesheet. Read by rule waits on step 4 |
| 4 | `read-by-rule`, made from the Consumers view and activated with its fixtures passing; then the live verification of the reading | |
| 5 | The loop, live, with `ask-model` rounds held to `frontend-turn`; then the live verification of the conversion | |
| 6 | The replacement: `standIn`, the manifest, `boot.js`, both files removed, `circuit-runtime.js` through the stand-ins. Tests 6 and 9; then the live verification of the console | |
| 7 | The owner's local proof, then one push on the owner's word | |

## The two files, as sfx-platform holds them

The design read both files at these digests. sfx-platform's own files hold the same digests on 2026-12-12, so parity
runs on exactly the code the design converted:

| File | Digest |
| --- | --- |
| `live-circuit/circuit/navigation.js` | `sha256:a4906fcf06124cf93d609eb24b9192c682c46c8f15a83497b560e2436a877c2e` |
| `live-circuit/circuit/playback-clock.js` | `sha256:c3d0997c76ccd0cdd0e6f2a7965a7f53797e1f1f6dabb05c3cd3778b6f2a313b` |

## Mends parity asked for

Each mend is a revision of a file's SEJ, made where parity in the browser showed a difference. The design brought two:

- navigation's `entries` keeps the order the data declares;
- the clock's fraction operators keep floating time.

sfx-platform's files equal the design's, so parity has asked for no mend of its own.

## Parity and fixtures, 2026-12-12

`tools/frontend-kernel/parity.mjs` ran both files beside their SEJ in headless Chrome, served exactly as the clients serve
them (`web-assets.mjs`). Each revision the kept scene writes was run:

| File | Revision | Examples | Steps | Holds |
| --- | --- | --- | --- | --- |
| `navigation.js` | 1, the first reading (`ports`) | 3 | 20 | No: each example differs at step 2, as the design's did |
| `navigation.js` | 2, the mend | 3 | 20 | Yes, at every step |
| `playback-clock.js` | 1, the first reading (`seek-gap`) | 2 | 30 | No: the examples differ at steps 2 and 7, as the design's did |
| `playback-clock.js` | 2, the mend | 2 | 30 | Yes, at every step |

All 100 steps match the design's own run, step for step:

- the revisions' digests;
- the digests of what each side drew;
- what each side handed out;
- the timers each side set.

The sources sfx-platform wrote from the kept scenes are the design's, byte for byte. Their last revisions are
`sha256:894bcbb9…` (navigation's four) and `sha256:284ab4c1…` (the clock's nine).

The fixtures are the design's: six for navigation and fifteen for the clock. Every outcome of every source is reached,
and each fixture holds both through `node-page`'s `fixtureRun` and through the shared engine's `fixtureRunOf` on
`node-page`.

**How a raise answers.** `createKernel`'s `raise` answers once its own event has run. The ports that event raised are
still draining at that point, ahead of anything waiting outside. The design's kernel is taken whole, so this stands.
Anything that drives the kernel waits until it is idle before its next action:

- the parity bench waits for `P.settled()`;
- the tools' `drive()` waits for `kernel.idle()`.

The design's fixtures tool moves on at once. That is how its runs reach `playback-clock-tick`'s `IDLE`: a tick meets a
clock that a raised pause has just paused. The tool is taken as it is, so the fixture is kept. It holds through the
kernel both ways, and `IDLE` is a real outcome of the code (a tick on a paused clock does nothing). Driven idle to idle,
no kept example reaches it. A module case for it would let the tool drive idle to idle.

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

`docs/frontend-kernel/design/scenes.json.gz` is the kept evidence: 173,169 bytes (1,425,062 bytes of JSON). It holds:

- both scenes;
- each module's examples, composed as the design composes them;
- the reading of the 20 files: 52,184 nodes, 6,121 detections, 46,168 read plainly, three left to the model;
- the rules;
- each edit's form trace;
- the needs, each with the beats that reach it.

It is never served.

## The kernels in every circuit

`sej/data/kernels.json` gains `node-page` and a profile for each of the thirteen hosts. It keeps the kernels it already
holds, Node, C# and Python. The design's set also has Java. sfx-platform's kernels document does not, and
`node-page` doesn't need it.
