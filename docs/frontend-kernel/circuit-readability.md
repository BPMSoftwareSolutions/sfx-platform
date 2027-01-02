# F6 · Engineering review of a saved circuit

**December 16, 2026 · Decision 20**

[Open the exact staging link](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=inspect&file=circuit%2Fcircuit-runtime.js&pair=sha256:488e860386c69c646b16e6174bf0ad49467ad333b92a640601331b1e580229f9&positions=line).
It identifies the line-only conversion from run `a1972828-9b99-4cc1-cacb-9bf93b6f46d6`.
It does not select a step, start a conversation or authorize a conversion.

## What the engineer should see

The retained pair has 99 circuits and no interpretation. The name
[`createCircuitRuntime`](../../live-circuit/circuit/circuit-runtime.js#L43)
comes from the retained port. **Interpretation pending** explains why no diagram
is available. The source stays visible. Its line credits point to
[`createRunContext`](../../live-circuit/circuit/circuit-runtime.js#L83) and
[`createObservePanel`](../../live-circuit/circuit/circuit-runtime.js#L335).
Source navigation cannot supply a purpose, a scenario, a column or a verdict.
The original conversion has incomplete coverage and no retained comparison.

## Live verification

On [web release 5fc060b9](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/49907373160)
the signed-in Chrome footer and the staging gateway identified the same revision.
The pinned link in a separate window showed **Interpretation pending** under
`createCircuitRuntime`. In a 1,920 × 1,080 dark window at 100% and at the original
80% browser zoom, a fresh load showed line 83 and no board. Selecting
`createObservePanel` at 100% highlighted line 335 and reported three line credits.
The selection showed **Unobserved**. Compare had no retained comparison.
In the initial 931-pixel window the Circuit and Code controls shared the available
width. The screenshots and comparison gallery remain local. No interpretation was
run against this older pair and no saved record changed.

## What qualifies a circuit

The [product contract](../sla/product-contract.md) governs. The frontend integration
plan's decision 20 and test 13 cover this exact failure. The
[coherence data](../../live-circuit/circuit/agent/frontend/data/coherence.json) and
[contract](../../live-circuit/circuit/agent/frontend/contracts/coherence.schema.json)
set the bounds shared by both clients.

* Use the interpretation's title, purpose and step names. Require at least one
  step and check the final request and operation labels with the shared renderer.
  No raw identifier, rule sentence, unknown purpose or empty canvas can stand in.
* A whole drawing has at most 40 steps and eight decisions. Over either limit,
  the named purposes must partition the steps in order. A purpose reads only its
  dependencies. A selection inside one opens that purpose. Its header reaches
  its siblings and **All purposes**. Fit is an explicit overview.
* Resolve the same syntax range and form across edits. A new step needs a name
  for that revision. Keep old reviews in history. Recheck the evidence and
  circuit digests on read.
* Only [explicit conversion](../../live-circuit/circuit/retirement/agent/js/page.js) can
  request [interpretation](../../live-circuit/circuit/agent/js/infer-meaning.js)
  through the coding agent's model loop. The harness supplies the source credits,
  step keys and dependencies. It screens the question and validates the response
  separately from the executable writing. The current policy permits one correction.
  Incomplete results leave the writing available for source review. No model request
  starts on open, reload, source selection or zoom.

## Reproducible checks

Run from the platform root with the [CLI signed in](../sla/product-contract.md#calling-a-capability-needs-no-endpoint).

```powershell
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/verify-inspection.mjs
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/verify-inspection.mjs --analysis
node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/coherence.test.mjs
```

The [client check](../../tools/frontend-kernel/verify-inspection.mjs) reads each saved
conversion once and supplies the result to the local browser and Electron clients.
It refuses writes. It checks the named pending state, line credits, keyboard use,
narrow layout, dock, reload and both themes. The second address preserves
`global-25` on line 605 of the separate Run Analysis writing. Screenshots go to
`artifacts/frontend-kernel/f6/`. Keep signed-in captures local because the
conversation rail contains private titles.

The [coherence tests](../../live-circuit/circuit/agent/frontend/coherence.test.mjs)
check 115 code-view states in 13 inspection scenes. They include 87 whole circuits,
22 purpose details and six compositions. Independently check a rejected name, stale
basis, empty purpose, label fit, missing steps, complete partition and return.
The two comparison boards use the retained design evidence. The merge guard has
one endpoint. The split has three rows. The child time case keeps the parent's
skipped-hour difference in view. The model-loop test exercises a refused answer
and corrected answer with recorded labels and a controlled transport. It cannot
verify a real inference run or the semantic quality of the model's judgment.

## Earlier first-open correction

[Web release 76139f4b](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/49900308364)
opened this pair at operations 43–44, then allowed a jump to operations 77–78.
The 75 steps expand to 148 operations. Fitting them produced text under two CSS
pixels. Focused labels measured about 13.6 CSS pixels. The interim release proved
the camera and credits worked. Its mechanically derived names fail decision 20.
Do not use those screenshots as evidence of an interpreted circuit.

## Before the fix on eb11c81b

![The circuit is reduced to two thin rows of marks with unreadable labels on a dark grid.](circuit-readability-2026-12-16.png)

The owner supplied the crop above and a second image identifying the page. On first
open, the entire circuit is a horizontal strip. No operation name or branch condition
can be read. The second image's apparently empty upper area is part of the same board.

### Reproduction on the reported pair

The agent reopened the exact link in a separate signed-in Chrome tab on web release
`eb11c81`, dark theme, Desktop layout, at the existing 80% browser zoom. The full
window was 1,920 pixels wide. No conversion, comparison or reader job started.

- **First open.** The app reported 148 operations across 22 labeled pages for
  `circuit-circuit-runtime-create-circuit-runtime`. In a board about 1,050 pixels
  wide and 465 pixels high the entire drawing occupied a strip about 25 pixels high.
  These are estimates from the rendered screen. The source on the left remained readable.
- **What the reviewer could tell.** The header said *Converted*, *Coverage incomplete*
  and *Line only*. The board said *Purpose unknown*. Compare said *No comparison retained
  for this writing*. These describe separate limitations. The drawing itself failed
  even the basic task of locating a named operation.
- **When zoomed into the start.** Only the first few operations were visible.
  Labels such as `keep`, `list` and `create` gave little guidance about where to go.
  The accessibility tree named operation 43 as *Call createRunContext*. The reviewer
  could not read that name in the initial diagram.
- **Window resize.** With Chrome approximately 930 pixels wide and the rail and source
  still visible, the board became a sliver. The *Inferred from code* text wrapped
  almost character by character. Check the remaining panel width as well as window width.

This reproduces the reported web failure. Desktop layout here means the web control.
For the subsequent desktop and theme checks, see [Reproducible checks](#reproducible-checks).

## What the earlier design covered

> A reviewer should never need to zoom out until the labels vanish to discover the purpose of the file.

The [scenario design](scenario-decomposition.md#first-screen-to-design) starts with
what a person can do. A reviewer chooses a responsibility, follows a use case, then opens
one scenario with its inputs, event, conditions and outcomes. The full connected diagram
is available on demand. The [inspection brief](visible-conversion-verification.md)
also calls for a readable circuit before the reviewer opens the code.

Frontend integration decisions 18–19 keep the circuit as the review surface and
allow an operation name to wrap. A small diagram can help someone navigate an overview.
Opening it must lead to readable detail. Wrapping a label inside a box does not help
when the entire box is reduced to a few pixels.

The earlier design addressed the case where a file had a proposed decomposition. The prototype
in `sfx-website/designs/frontend-kernel` and the earlier platform shared a gap. In both,
`js/inspect.js` opened a direct link in code mode and `js/boardcam.js` fitted the entire
drawing when no part is selected. The recorded Run Analysis scenes exercise a proposed
decomposition and selected steps. They missed this direct link to a line-only writing.

## Original diagnosis on eb11c81b

- **Related earlier report.** The [frontend record](README.md#wide-circuits) describes the
  playback clock's roughly 4,200-pixel-wide tick circuit. Keep it as a separate regression case.
- **Why the map was bypassed.** [Opening a review address](../../live-circuit/circuit/agent/js/inspect.js#L291)
  forced code mode even when a matching map existed. [Saved reviews](../../live-circuit/circuit/agent/js/review.js#L75)
  require exact positions for a retained decomposition. This particular writing has
  line numbers only, so fixing the map alone would not have helped.
- **Why the diagram shrank.** The [board](../../live-circuit/circuit/agent/js/inspect.js#L1073)
  drew the full function and requested a whole-circuit fit with no selection. The
  [camera](../../live-circuit/circuit/agent/js/boardcam.js#L26) used the smaller
  scale factor. Each label shrank as the drawing grew wider.
- **Saved design replay, inspected by the agent on December 16.** The dark web captures
  at 1600 × 1000 for `inspect-overview/glance` and `inspect-overview/shared` show named
  responsibilities and several shared diagrams reduced to lines. In
  `inspect-difference/line`, the selected line 605 and a group of operations are visible.
  In `inspect-export-flow/scenario`, the failed visit shows its result over a shorter
  sequence. These are local examples from the [frontend map](../coverage/frontend-kernel.json),
  collected under `d8175a41d6a5`. They do not prove the live view behaves the same way.
- **Coverage gap.** The [capture tool](../../tools/coverage/capture.mjs) and
  [gate](../../tools/coverage/coverage.mjs) check that a screen was captured and that
  its declared interactions and evidence hold. [Label fit](../../live-circuit/circuit/workbench/js/draw.js#L31)
  concerns the space inside an operation. Neither check establishes the text size
  on screen after scaling or a reviewer's ability to trace a branch.

## Remaining live checks

1. Prove a new conversion in the same conversation with authorized model runs.
   Reopen the retained answer and verify the original, trace and every source digest,
   including the large cases and any rejected or corrected name. Preserve the old
   pinned pair as a negative control. A pending view does not prove successful inference.
2. Check the playback clock's tick circuit and the widest Run Analysis circuit when
   their own interpretations are available. Follow the condition and outcome, resize
   the board and dock, use the keyboard and return from Fit to the same step.
3. Walk a successful and failed page of **Export results** with actual visits. Check
   the return to the caller and the behavior of the download. Keep the unverified
   source, comparison and scenario evidence under [F4](../integration-status.md#frontend-kernel).

[Back to the register](../integration-status.md) · [Scenario checks](scenario-decomposition.feature)
