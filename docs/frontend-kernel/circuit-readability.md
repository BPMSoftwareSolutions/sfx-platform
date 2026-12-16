# F6 · A wide circuit collapses into an unreadable strip

**Open · Reproduced on staging December 16, 2026 · Prevents engineering review**

[Reopen the reported `circuit/circuit-runtime.js` inspection](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=inspect&file=circuit%2Fcircuit-runtime.js&pair=sha256:488e860386c69c646b16e6174bf0ad49467ad333b92a640601331b1e580229f9&positions=line).
The link selects the saved pair and line-only positions, without a selected step or line.
It opens [`createCircuitRuntime`](../../live-circuit/circuit/circuit-runtime.js#L43).

![The circuit is reduced to two thin rows of marks with unreadable labels on a dark grid.](circuit-readability-2026-12-16.png)

The owner supplied the crop above and a second image identifying the page. On first
open, the entire circuit is a horizontal strip. No operation name or branch condition
can be read. The second image's apparently empty upper area is part of the same board.

## Reproduction on the reported pair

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
The native desktop client, light theme and 100% browser zoom still need the same check.

## What the design already says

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

The design addresses the case where a file has a proposed decomposition. The prototype
in `sfx-website/designs/frontend-kernel` and the platform share a gap. In both,
`js/inspect.js` opens a direct link in code mode and `js/boardcam.js` fits the entire
drawing when no part is selected. The recorded Run Analysis scenes exercise a proposed
decomposition and selected steps. They missed this direct link to a line-only writing.

## What we checked

- **Related earlier report.** The [frontend record](README.md#wide-circuits) describes the
  playback clock's roughly 4,200-pixel-wide tick circuit. Keep it as a separate regression case.
- **Why the map is bypassed.** [Opening a review address](../../live-circuit/circuit/agent/js/inspect.js#L283)
  starts in code mode. The reported URL has no `at` selection. A file opened from
  the list can start in map mode when its decomposition is present. The
  [saved review](../../live-circuit/circuit/agent/js/review.js#L62) accepts a decomposition
  only for a matching writing with exact positions.
- **Why the diagram shrinks.** The [inspection board](../../live-circuit/circuit/agent/js/inspect.js#L857)
  draws the full function when no scenario cut is selected. Its
  [framing logic](../../live-circuit/circuit/agent/js/inspect.js#L908) requests the whole
  circuit when there are no selected parts. The [board camera](../../live-circuit/circuit/agent/js/boardcam.js#L21)
  uses the smaller of the width and height scale factors. The wider the drawing,
  the smaller every label becomes. Supplying a decomposition alone would still leave
  the unselected link path to check.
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

## How to reproduce and decide whether it is fixed

Use the pinned address above first. Record the revision, client build, theme, viewport,
board dimensions and camera state. If the pair is stale, report that separately and
preserve the original case. A smaller example cannot establish the fix.

1. On the reported pair, find *Call createRunContext* and follow it to
   [line 83](../../live-circuit/circuit/circuit-runtime.js#L83). Find operation 77, *Call createObservePanel*,
   near [line 335](../../live-circuit/circuit/circuit-runtime.js#L335). Check that the
   names, connections and next step are readable and the path back is clear.
   Repeat with Fit, expand, reload and the dock open. A direct link with a specific
   selection should frame that selection. A link without one needs a readable entry point.
2. Open a wide saved circuit at normal browser zoom with no part selected. Include
   the clock's tick and the longest relevant saved function in Run Analysis.
   Try first open, reload and Fit separately. Record which action produces the strip.
3. In **Run Analysis → Find runs → Resolve a typed time filter**, identify the input,
   condition, invalid-time path and outcome from the circuit. Select the operation
   and follow it to line 605, then return. If only line credits exist, show that limit.
   Keep the selected operation readable even without a proposed decomposition.
4. In **Export results**, open **Process an export page**. Trace a successful page and
   a failed page. Identify which visit could lead to a download and return to the same
   caller, branch and visit. Do not substitute design answers for missing live records.
5. Repeat with keyboard only, with the dock open, after resizing, and in narrow and
   expanded layouts. Check the browser and desktop in both themes. Preserve manual pan
   and zoom while the person is reviewing a step.

**Fail** if the only way to find the first readable operation is to hunt through a strip,
guess where to zoom, or inspect raw code. A full overview is acceptable when a person can
choose a named path directly and open its readable detail. If inferred boundaries are
missing, keep the original circuit navigable and plainly disclose the missing evidence.

**To close F6**, retain comparable before and after views and name the branch a reviewer
actually followed. Add a regression check that measures label and target size **after**
the SVG and layout transforms on the review surface. Include the failing wide example
as a negative control. Record the agreed text and target limits with the test.
No pixel threshold has been established by this screenshot.

[Back to the integration register](../integration-status.md) · [Scenario review checks](scenario-decomposition.feature)
