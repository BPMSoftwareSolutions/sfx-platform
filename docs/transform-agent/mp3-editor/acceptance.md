# Acceptance cases and Gherkin

## What a passing repair looks like

The engineer opens the prior failure, follows the exact call to its operation and source, saves a scoped edit and reruns on verified evidence. After separate qualification, publication and activation, the original caller reaches its expected result on a fresh trace. Project code displays the selected revision and both outcomes. The last good assembly remains available while any step is pending.

## End-to-end acceptance

| Test | Require | Failure control |
| --- | --- | --- |
| Build | Feature versions match selected circuits. Every existing operation survives a no-change round trip. Verify Agent retains five steps. | Remove one operation or change a provider contract. Report the exact delta and withhold the build. |
| Debug | Gherkin, declarations and circuit parts open the same definition. Set a breakpoint from the line or context menu. Step into, over and out of repeated child calls. | Inputs from a different call cannot be silently substituted. Recorded navigation never admits a run. |
| Edit UI, inputs and outcomes | Change a label, a validation condition and a failure outcome in a working copy. The related view, case and selected SEJ stay synchronized. | Invalid input produces a declared refusal. The prior working result survives. |
| Fixtures | Retain child and parent cases. Persist input, mocked data, assertions, target and terminal variant. Reload and check genuine outcomes. | Omit a reply or the terminal outcome. A generic completion, refusal or missing expectation cannot pass a success case. |
| Arrange and execute | Place live preview beside the integrated circuit. Resize, scroll, switch between SEJ and circuit, and save the layout. An actual gesture highlights its observed calls. | Reopening restores the layout and initiates no run. Run opens the current application without replaying every fixture. |
| Save and resume | Save a draft and confirm readback. Reload with the same principal. Reuse matching receipts, rerun the first incomplete stage and invalidate only changed dependencies. | Corrupt a checkpoint, change the producer and interrupt a write. Refuse stale evidence and reconcile uncertain effects before retrying. |
| Publish and confirm | Show a qualified candidate and receipt, activate separately and read back the selected pins. Rerun the child and the original caller. | A stale pin or failed live result leaves the last verified assembly intact. Restore the approved prior revision if needed. |
| Verify | Check that exactly one result exists per required scenario, case and kernel on the working manifest. Derive Fixtures hold from the same answer. | Stale, duplicate, missing or wrong-outcome cases withhold verification. Never copy another project's pass count. |

## mp3-editor behavior matrix

The 19 titles come from the pinned feature. **All 19 remain open for full live acceptance.** Ranges describe overlapping, structurally bound sets. A shared helper may be counted in many rows. The [matrix](scenario-matrix.csv) includes actual Gherkin clauses, proposed roots and in-scope site counts. Compare original and candidate using the same authorized inputs, sequence, media, permissions and target conditions. Record matched, mismatched, blocked and untested observations separately.

| ID | Canonical scenario | Ranges | Independent observation still required |
| --- | --- | --- | --- |
| 1 | Open the editor | 170 | Open with no file. Check the Segments tab and empty arrangement, then reopen and check startup side effects. |
| 2 | Load a recording | 197 | Choose a real supported file. Compare displayed name, duration, waveform and Ready state. Cancel and retry. |
| 3 | Reject an unreadable file | 197 | Give the same control undecodable content. Require Load Failed and no newly loaded recording. |
| 4 | Listen to the source | 34 | Play the source with a controlled clock. Compare playing status, audible source and moving playhead. |
| 5 | Pause at the playhead | 23 | Pause after a known interval. Confirm transport status, stopped audio and stable playhead. |
| 6 | Inspect the full waveform | 159 | Zoom then fit. Compare the full time range, canvas and ruler at matching viewport dimensions. |
| 7 | Select a clip | 140 | Drag both directions, release outside the bounds and cancel. Compare start, end and length across views. |
| 8 | Anchor the measure grid | 95 | Set from Selection. Confirm the anchor and status agree with the selected range. |
| 9 | Create a measure segment | 158 | Complete a draft and create the segment. Compare the new grid, visible boundaries and segment list. |
| 10 | Keep a selection | 72 | Add a 0.15-second selection and a longer selection. Each adds one clip at the end. |
| 11 | Reject a short clip | 72 | Use a selection below 0.15 seconds. Require Clip Too Short and identical arrangement data. |
| 12 | Change performance order | 102 | With two distinct clips, move the second up. Compare list order, preview schedule and saved order. |
| 13 | Edit a clip | 181 | Enter a name, notes and literal markup. Verify visible text, isolation of other clips and persisted metadata. |
| 14 | Preview the arrangement | 27 | Preview two distinct ranges. Check times, order, cancellation and cleanup on restart. |
| 15 | Copy the cut plan | 8 | Grant and deny clipboard access. Compare source times and total duration. No success indication after denial. |
| 16 | Save the edit | 20 | Save once. Compare the generated JSON and filename, recording any excluded timestamp. Check for a single requested download. |
| 17 | Restore the edit | 177 | Load the saved edit with and without matching audio. Verify selection, measures and clip order. Try an invalid project version. |
| 18 | Export the arrangement | 23 | Render mono and stereo cases. Compare scheduled ranges, channels, duration, encoded bytes under fixed conditions, and one requested artifact. |
| 19 | Report an unavailable encoder | 23 | Make the encoder unavailable. Require Arrangement Export Failed, no output file, no orphaned playback and a usable editor. |

Run a representative long recording as a separate workload. Record decode, draw and export timing, memory and cancellation against an agreed budget. Check visual waveform differences with a fixed viewport and documented tolerance. Keep original and SEJ artifact hashes. For variable encoder output, compare decoded audio and timing under a predeclared rule. Fixed-encoder byte checks should remain reproducible. Never require device access by silently granting permissions.

## Four source dispositions still required

| Source | Steps | What must be resolved |
| --- | --- | --- |
| js-elements-anchor-overlay | 3 | Exported DOM reference without a reader |
| js-elements-custom-measure-length-btn | 3 | Exported DOM reference without a reader |
| js-helpers-escape-html | 1 | Original markup escaped text. Prepared rendering uses text nodes. |
| js-metadata-clear-metadata-target | 8 | Exported reset operation without a calling action |

Keep the original identities in the ledger. When a prepared rewrite replaces behavior, record the replacement, the governing decision and independent parity proof. If the current accountant cannot represent the approved disposition, it remains unresolved. Removing an uncalled export to improve the count is a failing case.

## Regression beyond mp3-editor

- [tiny-svg-editor](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=f6180f81-a232-3d96-fcf1-87a678e95529&view=assembly) must still support the retained Add one container choice for the correct revision. Exercise add, drag, drop and save. Compare the expected 24-case baseline only when that exact fixture revision is selected.
- **Stock Price** must light the actual quote call and selected outcome when its UI submits a symbol. Prove unavailable and missing-quote branches independently. No MP3-specific bindings belong in this project.
- **A new unseen project** must import a pure library and shared value, repeat one provider twice and exercise a failed child. Reopen and resume entirely from retained evidence. Record the number of unchanged and repeated operations. A project-specific change to the shared platform fails the reuse test.

## Draft Gherkin for the engineering experience

These are proposed acceptance clauses for authoring in Project code. They are not compiled projects. Complete the canonical Background, request and result schemas, provider table, operation order, outcome decisions and negative fixtures under the owning project. No generated circuit or passing verdict is implied.

    Scenario: I resume the first unfinished operation
      Given I have a verified checkpoint and a later provider failed
      When I press Transform on the same revision
      Then I see which results were reused and which call is running
      And the last verified assembly remains available

    Scenario: I prove the repair on the original caller
      Given I saved my repair and reran the verified failed input successfully
      And the qualified revision is active in the estate
      When I rerun the original provider and press Transform
      Then I see the selected revision and fresh run IDs beside the original failure
      And Project code accepts the assembly only when every required result holds

### 1. index-transform-refusals

    Scenario: Find every refused operation
      Given a candidate, a target profile and all source traces are pinned
      And the first module cannot load
      When I inspect unsupported operations
      Then I can open each refused site and see the rule that stopped it

### 2. capture-repair-fixture

    Scenario: Replay the call I selected
      Given a retained failure has a complete request and a reviewed success expectation
      When I save the failed call as a regression case
      Then I can reopen the exact parent and child inputs with the expected result

### 3. validate-repair-revision

    Scenario: Check what I am about to build
      Given I have a proposed edit, its canonical feature and fixtures
      When I choose Build
      Then I see a precise difference for every incompatible feature, operation, fixture or binding

### 4. resolve-project-module-exports

    Scenario: Open a project with shared library values
      Given my entry imports a value and a function from libraries with no page controller
      When I inspect the import in its caller
      Then I see the exact export, its lifetime and every checked consumer

### 5. lower-page-operations

    Scenario: Repair a class of unsupported operations
      Given a verified rule covers a refused operation and its prerequisites hold
      When I review a proposed repair
      Then I see the affected callers, replacement expressions and remaining blockers

### 6. resolve-project-effect

    Scenario: Bind a browser effect to an available provider
      Given an operation needs a file, drawing, timer, audio, clipboard or encoding effect
      When I inspect the available bindings
      Then I see the compatible target and required permissions or the exact missing contract

### 7. compare-scenario-behavior

    Scenario: Compare what the user experiences
      Given the original and proposed revision can receive the same approved input and ordered events
      When I run a comparison
      Then I see each matched observation, difference and untested branch

### 8. record-transform-checkpoint

    Scenario: Keep completed work after a provider fails
      Given Transform completed a stage with a verified result before its next call failed
      When I reopen the project
      Then I see the last confirmed stage and the next operation without a new run

### 9. prepare-transform-evidence

    Scenario: Supply a reviewed proposal to accounting
      Given I have feature scenarios, current bindings, candidate ranges and observed cases
      When I continue Transform
      Then I see which action and which proof are still missing for each unassigned step
