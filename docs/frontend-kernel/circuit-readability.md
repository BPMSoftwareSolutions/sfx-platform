# F6 · A wide circuit collapses into an unreadable strip

**Reported first-open defect fixed on staging · December 16, 2026 · Web release `76139f4b`**

[Reopen the reported `circuit/circuit-runtime.js` inspection](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=inspect&file=circuit%2Fcircuit-runtime.js&pair=sha256:488e860386c69c646b16e6174bf0ad49467ad333b92a640601331b1e580229f9&positions=line).
The link selects the saved pair and line-only positions, without a selected step or line.
It opens [`createCircuitRuntime`](../../live-circuit/circuit/circuit-runtime.js#L43).

## Live verification

In signed-in Chrome the same URL on [release 76139f4b](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/49900308364)
opened at **Call createRunContext** beside line 83. Before any interaction with the
board, the navigator named step 22 of 75 and operations 43–44. The reviewer could read
the request, the call and **Keep context**. This held at the existing 80% browser zoom
and at 100% in a 1,920 × 1,080 dark window. Pressing operation 43 selected line 83.
Pressing **Call createObservePanel** moved to step 39, operations 77–78 and line 335.
The address still identifies the saved conversion from run
`a1972828-9b99-4cc1-cacb-9bf93b6f46d6`. No new conversion or comparison was needed.

The browser showed **No saved scenarios**, **Line only**, **Coverage incomplete**
and **No comparison retained for this writing**. These are limits of the saved data
tracked in [F4](../integration-status.md#frontend-kernel). The signed-in screenshots
stay local because the rail contains private conversation titles. The command below
can regenerate the client screenshots with the retained conversion.

## What changed on December 16

The [inspector](../../live-circuit/circuit/agent/js/inspect.js) now opens an unselected
link on the responsibility map when the writing has a matching decomposition. A source
selection or a case still opens its own detail. An older line-only writing gives a
reviewer the actual steps in declared order. It previews the first named call, or the
first step if there are no calls. This preview leaves the saved pair, URL, history and
selection unchanged. The input and outcome labels describe the declaration. They make
no claim that a visit reached an outcome.

The [camera](../../live-circuit/circuit/agent/js/boardcam.js) frames the step and its
request together where they fit. **Fit entire circuit** deliberately shows the
overview. **Focus step** returns to detail. Choose another call or use the step picker,
Previous step or Next step to change the selection. The source follows the credited
line. In a narrow workspace the circuit and code share the available space through the
existing Circuit and Code controls.

### Reproducible checks

Run the [browser and Electron check](../../tools/frontend-kernel/verify-inspection.mjs)
from the platform root with the staging session selected.

```powershell
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/verify-inspection.mjs
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/verify-inspection.mjs --analysis
```

It reads the retained conversion once, then opens the pinned path and query in the
locally packaged browser and Electron clients. The test supplies the saved answer to
the workspace read and refuses writes. It saves screenshots in
`artifacts/frontend-kernel/f6/`. The client checks exercised both themes. The dark
theme checks also covered manual zoom, resize, full fit, refocus, a keyboard selection,
reload, adjacent steps sharing a line, the source round trip, expansion and the open dock.
The negative control deliberately fits all 148 operations. The measured label on that
view was under 2 CSS pixels. The focused labels were about 13.6 CSS pixels. The regression
check uses 12 CSS pixels for a name and 44 by 44 for a target after transforms. These are
test limits for this case, pending design review.

The second command follows the retained Run Analysis reading from
`1275ca8e-7faf-1756-317b-889e66596a54`. In both clients and both themes the
link opened `global-25` on line 605. From `test-2`, Next step selected the
empty-input guard `when-3`, then the early return `completion-4`. Back twice
restored the guard and test. The condition, guard and return were readable
together even though the trace credits the same line to 30 entries across two
circuits. This verifies navigation. No run or comparison was admitted.

The [inspection tests](../../live-circuit/circuit/agent/frontend/inspection.test.mjs)
also check that the retained Run Analysis decomposition opens on the map and a link to
line 605 keeps its source selection. The reported pair has line credits only. Its
75 SEJ steps produce 148 rendered operations including separate requests and calls.
The declared outcome is `RETURNED`. A reviewer cannot infer branch coverage, comparison
results or scenario boundaries from those counts.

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
in `sfx-website/designs/frontend-kernel` and the earlier platform shared a gap. In both,
`js/inspect.js` opened a direct link in code mode and `js/boardcam.js` fitted the entire
drawing when no part is selected. The recorded Run Analysis scenes exercise a proposed
decomposition and selected steps. They missed this direct link to a line-only writing.

## Original diagnosis on eb11c81b

- **Related earlier report.** The [frontend record](README.md#wide-circuits) describes the
  playback clock's roughly 4,200-pixel-wide tick circuit. Keep it as a separate regression case.
- **Why the map was bypassed.** [Opening a review address](../../live-circuit/circuit/agent/js/inspect.js#L285)
  forced code mode even when a matching map existed. [Saved reviews](../../live-circuit/circuit/agent/js/review.js#L66)
  require exact positions for a retained decomposition. This particular writing has
  line numbers only, so fixing the map alone would not have helped.
- **Why the diagram shrank.** The [board](../../live-circuit/circuit/agent/js/inspect.js#L937)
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

## Regression checks and broader review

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

Retain comparable before and after views and name the branch a reviewer followed.
Keep the negative control and the measurements after layout. The clock and export
visit walkthroughs above remain separate checks. The screenshot cannot establish
an accessibility standard or prove the behavior of a run.

[Back to the integration register](../integration-status.md) · [Scenario review checks](scenario-decomposition.feature)
