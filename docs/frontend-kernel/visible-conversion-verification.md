# Inspect a JavaScript to SEJ conversion

**Design brief for sfx-website · Proposal · 16 December 2026**

Design the interaction inside **Coding agent → Frontend kernel → Console files → a file**.
For a file with several responsibilities, start with the
[responsibilities, use cases and scenario circuits](scenario-decomposition.md).
Show the selected scenario in detail. Entering through a source line or finding
opens the relevant scenario in its use case, with a path back to the file overview.
A reviewer should be able to point at any part of the circuit or original and answer four questions
without asking the agent or leaving the page.

1. **What does this mean?** Name the task, explain the decision and show what changes
   for the caller. Make the circuit readable before the reviewer opens the code.
2. **Where did this go?** Show the exact SEJ that represents this expression, including
   the branch that controls it. Account for every selected part, including gaps.
3. **What did it do?** Put the original observation beside the SEJ observation for the
   same input and invocation. Let the reviewer follow the first difference to its effect.
4. **What remains unproved?** Show which source was omitted, which SEJ has no origin,
   which paths have no comparison and which evidence belongs to an older revision.

The primary design deliverable is a set of **clickable scenes**. Start with
[the worked inspection](#the-first-scene-to-design). Leave the visual treatment to the
designer. A file badge, a score or a static picture of two editors cannot demonstrate
the interaction. Every scene should use the [meaning of the circuit](#read-the-circuit-as-a-code-review)
as its primary language.

## The first scene to design

Open [run-analysis/app.js in the file view](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=file&file=run-analysis%2Fapp.js).
Choose **Find runs → Apply a time range → Resolve a typed time filter**.
Use **Converted** and **Behavior differs** together. Keep the source visible when a
finding opens. In the proposed design the person can enter through either the source
or **First difference** and arrive at the same selection.

| Person does | Screen reveals |
| --- | --- |
| Open the circuit with the code folded | Read **Resolve a typed time filter**. The summary explains how an empty bound, a valid local time and an invalid local time differ. The decision **Does this local time exist?** leads to **Use the selected instant** or **Mark the time as invalid**. The latter carries a visible difference. |
| Go to [line 605](../../live-circuit/circuit/run-analysis/js/app.js#L605) and click `NaN` | Select just those three characters. Keep `timeOf › read` and the enclosing conditional visible. Reveal circuit `run-analysis-app-read`, step `global-25`, and the selected field `expression.fields.name` in the saved SEJ. |
| Open **Why this step?** | Show rule `controller-binding`, revision 39, form `port:global`, the `when` condition, and provider `embody`. The operation asks for `NaN`. Its consumer is the fallback arm of `value-26`. |
| Click `fromWall(s, z)` on the **same line** | Move to `import-12` and its arguments. Keep the earlier selection in Back history. Selecting the whole conditional lists its multiple steps in evaluation order. |
| Click the fallback reference in `value-26` | Return to the producing step and the corresponding source operand. Keep producer and consumer distinguishable. Show both calls to `read` from the next line as possible visits. |
| Choose **Skipped hour → From → Apply** | Show New York, `2026-03-08 02:30:00`, an empty To field, and the two executions. A skipped wall time has no corresponding instant. The original preserves `NaN` for the invalid From bound. The SEJ path yields `null`, the value for a missing bound. |
| Expand **What changed?** | Show the different typed values at `tabs[0].q.time.from`, the [time filter chip](../../live-circuit/circuit/run-analysis/js/views/explorer.js#L263) present in the original and absent in the SEJ result, and the matching outbound reads as separate observations. Show the [provider adapter](../../live-circuit/circuit/kernel/js/controller.js#L30) converting a non-finite number to `null`. Distinguish a source inspection of this conversion from a recorded provider event. |
| Switch to **After the transition** | Use `03:30:00` in the same zone. Highlight the taken branch. Label the fallback **Skipped in this case**. Keep the file's earlier difference visible. |
| Copy the link, reload, then go Back | Reopen the same file, pair of revisions, expression, step, case and visit. Back retraces selections within the file. No reader job, comparison or conversion starts. |

**Evidence available today.** In the checked saved conversion, seven retained scenarios
matched over 119 checkpoints and 627 ordered observations in a local browser comparison.
The skipped hour and malformed bounds exposed the difference outside those scenes.
The independent direct call `selectCmd('pageSize', 'bad')` at
[line 640](../../live-circuit/circuit/run-analysis/js/app.js#L640) also differed. Label it
**Direct call**. It does not establish that the menu offers that input. These are
observations from one comparison, never defaults or a complete file verdict.

**Important limitation for the scene.** Today's [trace schema](../../.sej.schema.json#L3806)
can credit a step to a line. The saved nested `read` alone has 28 trace entries for
line 605. Its enclosing `timeOf` has two more. The reviewed source positions below
are hand-checked design references. The saved trace does **not** contain those exact
ranges. Design both the proposed precise interaction and a **Line only** version of
this scene. In the latter, highlight the line and list possible steps by circuit.
Never promote a line match to an exact selection by guessing from the names.

### Reference for the scene author

Use these repository code fragments and the following identifiers for the design. The
source path on disk is `run-analysis/js/app.js`. The Console files label omits `js/`.
The saved reader run was `1275ca8e-7faf-1756-317b-889e66596a54`, revision 39.
The original SHA-256 starts with `0fe0488665bb`. The digest of the reviewed writing
starts with `06cf101c57f3`. Short forms are display labels. Comparisons require full identities.

| Source selection, one-based inclusive columns | SEJ circuit and step | What to show |
| --- | --- | --- |
| 605, 181–194 · `fromWall(s, z)` | `run-analysis-app-read › import-12` | Imported `fromWall` receives `s` and captured `z`. |
| 605, 257–259 · `NaN` | `run-analysis-app-read › global-25` | The requested global and the provider that carries its value. |
| 605, enclosing conditional | `run-analysis-app-read › value-26` | `test-15` selects `read-23.value.item` or `global-25.value.item` inside the completion guard. |
| 640, 47–59 · `Number(value)` | `run-analysis-app-select-cmd › static-9` | A distinct `Number` operation can reach the same value boundary. |

The saved SEJ for the selected step is below. The precise target for the name under
the writing is `/sources/run-analysis-app-read/steps/24/expression/fields/name`.
Resolve the step by its name **within the pinned circuit** and confirm its pointer.
Offsets in a new writing can change.

```json
{
  "name": "global-25",
  "expression": {
    "op": "object",
    "fields": { "action": "global", "name": "NaN" }
  },
  "provider": "embody",
  "when": {
    "op": "if",
    "when": { "op": "path", "path": "when-24" },
    "then": {
      "op": "structural-equals",
      "left": { "op": "path", "path": "completion-11" },
      "right": null
    },
    "else": false
  }
}
```

## Read the circuit as a code review

Use meaningful labels by default. Keep generated identifiers such as `list-1`,
`list-2` and `test-15` out of primary titles, step labels and branch captions. A reviewer
should be able to describe a scenario, follow its decisions and predict its effects
with the source and JSON folded. Use the same words in the circuit picker, nodes,
connectors, trace, findings, keyboard navigation and SEJ reveal. The agent dock can
explain further. Reading the circuit must never require a conversation.

| Level | What the reviewer reads | Example from the typed time filter |
| --- | --- | --- |
| Scenario | A task title and one sentence naming the trigger, inputs and result for the caller. | **Resolve a typed time filter** · When a person applies a range, interpret each bound in the selected zone and distinguish an invalid time from an empty field. |
| Input or binding | What the value represents and where it came from. | **Time entered in From** and **Selected time zone**. Show **Time entered in To** on the other visit. |
| Step | A verb and a specific object. Include the transformation when it matters. | **Find matching instants in this zone** (`import-12`). |
| Decision and outgoing paths | A concrete question and the condition on each path. | **Does this local time exist?** · **One or more matches** / **No matches**. Keep the earlier **Field is empty** exit separate. |
| Provider or child | What the caller asks for, what it receives and how it uses the answer. | **Request the invalid time marker** (`global-25`). The provider is `embody`. The fallback reads its answer in `value-26`. |
| Result or effect | What is returned, changed, requested or refused, including consequential failures. | **Mark the time as invalid** describes the source. **Treated as empty** describes the observed candidate result for the skipped hour. Show the missing filter chip. |

At overview size, group related operations under a purpose such as **Interpret the
From field**. Expand the group in place to see every guard, binding and operation.
Keep any discrepancy or missing evidence visible on the collapsed group. Selecting
a source expression expands its group and lights the precise step. Selecting the
step's human label lights the contributing source ranges and reveals the SEJ field.
Selecting a group shows the combined ranges and lets the reviewer choose a member.

### Two lists with different jobs

Build a second scene from [the export handler](../../live-circuit/circuit/run-analysis/js/app.js#L620).
Use **Prepare a paged export** as the title. The reviewer should see why the file is
only requested after the last page. The following labels illustrate the meaning to
infer from the original. The numbered list IDs above are illustrative.

| Source | Primary label on the circuit | Explanation on selection |
| --- | --- | --- |
| 622 | **Does this answer belong to the export?** | Ignore an unrelated answer so it cannot change the pending export. |
| 623 | **Did the page request succeed?** | If the matching request failed, clear the pending export and show the failure. |
| 626 | **Append this page to the export rows** | Keep previously collected rows and append the rows from the current answer in order. |
| 627 | **Are there more pages?** | **More pages** keeps the rows and continuation for the next read. **Last page** continues to formatting. |
| 628 | **Choose visible columns** | Keep the IDs of columns marked for display for the selected grain. |
| 629 | **Format each row as a JSON line** | Use only the chosen columns. Write missing values as `null`. |
| 631 | **Request the JSONL download** | Join the lines, request a download and clear the pending export. This step alone cannot prove that a file reached disk. |

Let the person select **Append this page to the export rows** and then **Choose
visible columns**. The highlighted code, input, consumer and SEJ target must change.
Replacing `list-1` and `list-2` with “Create list” twice still fails the review.
Show **Technical IDs** on demand. Searching by either name or ID opens the same
selection. Keep the saved JSON, step names, references, traces and deep links intact.

### Infer and review meaning

1. **Start with declared intent.** Reuse the approved feature spec, title, purpose,
   input descriptions, provider responsibilities and outcomes where available. Keep
   proposed spec sentences identifiable. Show the declared purpose and the observed
   behavior side by side when they disagree.
2. **Infer from the operation in context.** Include inference in the authorized
   conversion flow. Offer **Suggest meaning** for existing conversions. Give the
   model the permitted source excerpt,
   enclosing condition, linked SEJ operations and the roles of their inputs and
   consumers. Follow the [conversion turn's disclosure limits](sej-authoring.md#generate-sej-from-one-javascript-file).
   Exclude credentials, classified content, runtime payloads and unrelated code.
   Never infer a business motive from an operator name or a comment alone.
3. **Require support for each phrase.** Propose a short label and a specific
   explanation of what happens, when, and what depends on it. **Why this name?**
   highlights the supporting source, rule, SEJ fields and relevant spec sentence.
   A reviewer can inspect the actual comparison separately. If the role is unclear,
   use the most specific supported description and mark **Purpose unknown**.
   An unavailable inference must leave the deterministic circuit inspectable.
4. **Keep interpretation separate from execution.** The proposed declaration for
   meaning binds text to existing identities. Inference cannot author executable
   steps, change guards, rename machine identifiers, create a source mapping, or
   turn an untested path into a match. A wrong explanation is a review finding even
   when the code and SEJ agree. A persuasive explanation cannot clear a difference.
5. **Make corrections durable.** Mark generated wording **Inferred**. Let an
   authorized reviewer accept, edit or reject it with the relevant code in view.
   Show the change before saving. Reload the reviewed wording and its provenance
   across views. Preserve the previous wording in history. A later suggestion cannot
   silently replace a correction. If supporting code, SEJ, bindings or spec changes,
   mark affected wording **Needs review** and show what changed. When saving is
   unavailable, label edits **Unsaved**. Opening or reloading never starts inference.

The [current conversion loop](../../live-circuit/circuit/agent/js/frontend-loop.js#L87)
already projects scenario and provider descriptions. The per-operation explanations,
review controls and durable annotations above are proposed design requirements.

## One selection across the file

Build on the [existing file view](../../live-circuit/circuit/agent/js/frontend.js#L1051).
It already lights credited lines when a circuit part is selected. Reuse the shell,
code editor styling, shared SEJ circuit, reveal, findings, splitters and agent dock.
Keep the original, the circuit and the actual saved SEJ addressable independently.
A spec sentence or agent explanation can accompany the selected field. The reviewer
must be able to read the field itself.

- **Select from either side.** Click a token or place the caret and press Enter.
  Choose the smallest meaningful expression that contains it. Offer its enclosing
  expression, branch, function and file in a breadcrumb. A gutter press selects a
  line. Dragging or using Shift with the arrow keys selects a range. A selection
  spanning multiple constructs shows every covered part and every unresolved part.
- **Keep the correspondence legible.** Give each relationship a shared number and
  text label in the code, circuit and SEJ. Keep the selected operand prominent,
  with surrounding control flow in context. Auto-reveal offscreen counterparts once.
  Let either side scroll independently. Offer **Return to selection**.
- **Support many-to-many relationships.** List all destinations in evaluation order,
  including guards, argument bindings, intermediate results, effects and outcomes.
  Let the person step through them. In reverse, list all contributing ranges. For
  a helper or dependency, show the call boundary and let the reviewer follow it
  into the pinned file, with a way back to the exact call site.
- **Explain every click.** Comments and whitespace may be **No executable behavior**.
  Punctuation that changes semantics selects its owning expression. For a folded
  operation, show the rule, original operands and resulting SEJ. For an implicit
  SEJ guard, show its origin or **Origin unknown**. Missing evidence cannot justify
  classifying executable code as irrelevant.
- **Keep context across views.** Open the exact saved SEJ as formatted JSON or a
  circuit. For a loop, callback or repeated call, provide previous and next visit
  with the caller, iteration and case. Preserve the selection while changing cases.
  A skipped visit never inherits the last value from a different visit.
- **Make it usable without a mouse.** Provide focusable destinations, next and
  previous difference or gap, keyboard return, visible focus and announced selection
  and status changes. Use text and shapes as well as color. On a narrow screen show
  the selected excerpt above the counterpart with a switch back. Preserve focus and
  both scroll positions across resizing, folding, theme changes and the agent dock.

## What a reviewer can conclude

Keep three questions separate in the file row, file header and selection detail.
Use the existing conversion state. Label the scope of every subsequent judgment.

| Question | Suggested labels | Meaning |
| --- | --- | --- |
| Is there a saved conversion? | Converted · Partial · Failed · Unchecked | The existing writing and its availability. Installation is a separate fact. |
| Where is the selected logic? | Exact · Line only · Partly mapped · Unmapped · No executable behavior | Precision and completeness of the source relationship. An exact link may still lead to wrong behavior. |
| Did this behavior agree? | Matched in this case · Differs · Unobserved · Skipped in this case · Unavailable · Stale | Evidence for this selection, case and occurrence. Show which side is missing and why. |

At file level, lead with **Behavior differs** when there is a current counterexample.
Keep **Coverage incomplete** alongside it if both apply. If all observed results
match but required evidence is missing, show **Coverage incomplete**. If everything in
the declared scope was checked, say **Matched in the checked scope** and name it.
An older comparison remains visible as history. It cannot qualify the current pair.
A reviewer acknowledging a finding changes neither its evidence nor its verdict.

### Find what the conversion left out

Provide an expandable index for the whole file. Each count filters to named items
and selects the corresponding code or SEJ. Keep denominators visible when filtering.

- **Start from the original.** Inventory independently identified executable constructs,
  including initialization, callbacks, branch arms, exceptional exits and effects.
  A missing branch contributes zero SEJ steps. It must still appear here. Count unique
  source obligations, show which are only partly mapped and list exclusions with reasons.
- **Start from the writing.** Account for every circuit, step, guard, binding and
  outcome. Separate explained generated machinery from unknown origins. Distinguish
  a step that ran from one that was skipped. Show both arms of a condition separately.
- **Start from behavior.** Group by comparison case and observed invocation. Separate
  differences, unavailable comparisons and unvisited paths. Keep structural fixture
  outcomes in their own list. If the expected inventory is unavailable, display
  **Total unknown** and allow review of the evidence that is present.

**First difference** takes the person to the earliest *observed* disagreement in the
selected case. Show the last matching observation, both typed results, the source
and SEJ selections and the downstream effect. If the first observable difference is
in the rendered output, do not invent an earlier cause. A reviewer can follow a
suspected cause separately. If one side stops or takes another branch, show the
unpaired events. Never align the rest of two traces by row number alone.

## Evidence the design needs

These are proposed data requirements for scene authors and future declarations.
They do not describe a new live endpoint. A missing field needs a visible state.

| Evidence | Required for an honest display |
| --- | --- |
| Revision pair | Original file and full digest, imported dependencies, saved SEJ digest, reader run and rule revision, schema profile, provider bindings, comparison scope and their identities. Show changes on reload. |
| Source inventory | A stable identity per source construct within that revision, its kind, parent, role and range. Define zero-based UTF-16 offsets with exclusive end over the exact decoded input, preserving line endings. Derive one-based display positions. Include repeat occurrences and nested scopes. |
| Relationship | One or more source identities, circuit and step identities, exact SEJ field pointers, role, writer and rule provenance, precision and explanation of a gap or generated operation. Keep one-to-many and many-to-one links. An empty target list needs a reason. |
| Meaning | Target identity and scope, short label, explanation, supporting references and revision digests, declared or inferred origin, inference run when applicable, reviewer decision and wording revision. Bind a visit-specific description to its call site. Keep the shared operation's identity stable. |
| Scenario boundary | Owning declaration or proposed identity, responsibility, callers, use cases, trigger, inputs, outcomes, state access, effects and relationships. Show each actual call site and event separately. Preserve the original and proposed revisions. |
| Case and visit | Input origin, initial state, clock, zone, provider data identity, ordered commands, call path, visit and branch. Pair by shared case and observable operation. Preserve each side's native order and identity. |
| Observation | State before and after, result or exception, requested reads and effects in order, permitted provider evidence and rendered changes. Keep missing, `undefined`, `null`, `NaN`, zero and empty string distinct before JSON encoding. Identify unavailable or redacted values. |
| Review link | File, pair, source selection, target, case and visit by reference. Recheck access and identity on opening. Exclude source text, payloads and credentials from the address. |

Opening a file, selecting code, filtering and refreshing are read-only. **Compare**
is a separate deliberate action. Show scope, original and candidate identities and
the isolated data to be used before it starts. Show progress, interrupted and failed
reads, partial observations and completed results. Preserve the last completed pair.
Do not invoke a live provider or save changes through navigation. A prototype may
simulate transitions with clearly identified design data. Never ship scene data in a client.

If a comparison is stored, a second authorized viewer must be able to reopen the same
evidence. If it is local only, show that limitation and disable sharing the result.
When evidence has expired or access is denied, preserve the selection and explain
what cannot be checked. Do not expose restricted values through tooltips, links,
agent messages or copied text.

## Scene checklist for sfx-website

Deliver a linked flow with repeatable actions, captions for the evidence used and
the expected focus after each action. The [interaction scenarios](inspect-conversion.feature)
and [scenario decomposition cases](scenario-decomposition.feature) are acceptance
criteria for the design. Visual design and implementation remain separate work.

| Scene | What the person must be able to demonstrate |
| --- | --- |
| 1. A converted file with a difference | Enter from Console files. See the saved state, a behavioral difference and remaining gaps together. Follow the skipped-hour walkthrough above in both directions. |
| 2. A matching case and a skipped branch | Change only the input. Inspect the selected arm and switch between From and To. Explain why one matching observation leaves the other failure open. |
| 3. Several meanings on one line | Move from `fromWall` to `NaN`, then to the full expression. Show exact, overlapping and line-only relationships. Compare with the [playback clock](read-by-rule.md#follow-a-line-of-the-playback-clock), where a zero frame time must survive `??`. |
| 4. A gap that counting SEJ would miss | In a clearly labeled design case omit an original branch. Start from the source index, reveal the gap and reverse from an unexplained SEJ step. Show a comment and a legitimate generated guard for comparison. |
| 5. Repeated work across files | Follow an imported helper or callback, switch occurrences, inspect a missing effect on one side and return to the original caller and scroll position. |
| 6. Review after a repair | Keep the old disagreement open beside a newer pair. Explain a changed dependency, a stale result, an interrupted comparison and an unavailable original. Reload a valid link and a stale one. |
| 7. A complete keyboard review | Repeat the first scene in a narrow layout and in the desktop shell, opening and closing the agent dock. Preserve selection and make the difference understandable without color. |
| 8. Understand two lists without reading code | Use [the export scene](#two-lists-with-different-jobs). Predict when a download is requested, distinguish the two collections, and click their labels to check the source and SEJ. Toggle technical IDs without losing the selection. |
| 9. Correct a plausible but wrong explanation | Start with “Download completed” on the request step. Inspect its evidence, correct it to “Request the JSONL download”, save and reload. Change the supporting revision and show **Needs review**. The comparison verdict stays independent. |
| 10. Understand a file at a glance | Start with [the responsibility overview](scenario-decomposition.md#first-screen-to-design). Find the use cases, the declared and proposed ownership, shared work and gaps. Go from the time-filter difference back to its affected use case. |
| 11. Follow an export across events | Show [two pages through four proposed scenarios](scenario-decomposition.md#worked-path-through-a-paged-export). Follow the continuation, the unrelated answer and the failure exit. Open the final download request in the page handler and return to the correct visit. |
| 12. Review a proposed split or merge | Inspect both sites that construct an export request. Consider sharing one builder. Then review a split that would reorder effects. Show the evidence, decision and affected callers after reopening. |
| 13. Evaluate structural improvement | Compare current and proposed circuits against the original. Show changes in duplication, coupling, decision count and coverage. Keep the parent's behavioral differences visible when a child passes. |

**Design review test.** Start with the code hidden. Ask a reviewer to explain the
scenario, predict the next step for both branches and name the caller-visible effect.
Then ask them to find the exact SEJ for one operand, explain a different result,
locate one untested branch, return from a generated step to its origin and reopen
the same evidence. Record where
they hesitate or have to guess. An honest **Line only** or **Unavailable** is the
correct answer when the necessary evidence is missing.

The [product contract](../sla/product-contract.md#contract-driven-verification) governs
the comparison. See the [frontend kernel guide](../implementation-skills/frontend-kernel/README.md#compare-a-conversion-with-its-original)
for the engineering process. No design scene authorizes a migration or establishes
that the proposed controls have shipped.
