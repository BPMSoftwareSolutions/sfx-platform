# From a code file to a set of scenario circuits

**Design proposal for sfx-website · 16 December 2026**

The [wide circuit report](circuit-readability.md) records a failure of this design
goal. The [review scenarios](scenario-decomposition.feature) include opening a wide
circuit and keeping a selected branch readable after resizing. The later decision 20
requires a [coherent interpretation](circuit-readability.md#what-qualifies-a-circuit)
before drawing. If one is missing, the function is marked **Interpretation pending**.

Open **Coding agent → Frontend kernel → Console files → run-analysis/app.js**.
Before showing an operation, answer **What can someone do here?** Start with
the file's responsibilities, the use cases they serve and any unaccounted work.
Open one scenario at a time. Keep a short path back to its caller and the wider
use case. A reviewer can also enter through a line of code or a finding.

The design goal is a transformation that improves the program's structure while
preserving its observable behavior. A file is the unit of source evidence. A
scenario is the unit a person reviews. One function can serve several scenarios.
One use case can span files, events and calls to shared scenarios.

## First screen to design

Use this as an example of the information on screen. These are **proposed**
groupings grounded in the [original file](../../live-circuit/circuit/run-analysis/js/app.js).
They do not claim estate registration, complete coverage or an existing split.

| Responsibility | What a person can do | Code to inspect |
| --- | --- | --- |
| Manage the workspace | Open or close a document and preserve the other tabs | `initial`, `openTab`, `closeTab`, `layoutOf` |
| Find runs | Search, choose suggestions or apply a time range | `explorerStep`, `suggestStep`, `pickStep`, `timeOf` |
| Follow a run | Receive later events, recover a lost connection and resume from the cursor | `followRead`, `arrived`, `followStep` |
| Export results | Collect successive pages and request a JSONL download | `explorerStep`, `readsOf`, `answered`, `exportAnswered`, the page's `carry` |
| Investigate evidence | Open the supporting query or inspect a claim | `asSql`, `claimRead`, the imported claim and SQL handlers |

Below these choices show **Shared operations**, **External dependencies** and
**Unassigned logic**. Show the number of distinct scenarios, unresolved links,
untested outcomes and differences for each responsibility, with the underlying
items one click away. Unknown totals stay unknown. A shared operation can appear
in several paths but counts once in the file inventory. A difference in a shared
operation is visible from every affected use case with the scope of its evidence.

Select **Export results**. Replace the overview with the use case's sequence of
named scenarios. Show the trigger, result, handoff and any open finding on each.
Keep unrelated operations out of the sequence. A loop returns to the same
scenario. A reviewer can choose a visit to inspect its data. Selecting a scenario
opens its own **Input → Event → Outcome** circuit with its immediate callers and
callees. Opening a child preserves the parent's selected call site, branch, visit
and scroll position. Offer the full connected view on demand through the shared
circuit renderer. A reviewer should never need to zoom out until the labels vanish
to discover the purpose of the file.

## How the ontology organizes the work

Use the existing [Ontology review vocabulary](../../live-circuit/circuit/workbench/data/review-checks.json).
Show these as connected facts about the same work. Use cases may involve multiple
capabilities, and a capability may contribute to many use cases.

| Ontology level | Question in review | Example |
| --- | --- | --- |
| Identity | Which domain, feature, capability and revision own this work? | Identify the declaration that owns an export. Show **Proposed** or **Unassigned** until the identity is resolved. |
| Affordance | What can the caller ask for and what does the capability promise? | Prepare the selected results for download. Cite the declared promise separately from the behavior inferred from code. |
| Scenario | What input and event lead to which outcome under which conditions? | A matching page arrives. Retain a continuation, prepare the final download or report a failure. |
| Execution | Which guards, operations, transitions and calls realize it? | Check the answer key before appending rows. The continuation determines the next action. |
| Physical | Which binding or provider performs an external effect? | The page handles the download request. A queued request alone cannot prove a file was saved. |

Every connection states its relationship in ordinary language. For example,
**Export results uses Prepare the next page request**, **Process an export page
reads the pending export**, and **Request the download is handled by the page**.
Distinguish a call, a return, a later event, a data dependency and a shared
reference. Point each relationship at its original ranges, SEJ identities and
evidence. A proposed classification cannot create a call or a provider.

## Worked path through a paged export

The use case overview should let a reviewer predict the next event without opening
a single low-level operation. The proposed scenarios below expose real boundaries
in one file. Each has an independently reviewable result. The actual calls and
event ordering must still come from the declaration.

```text
Export results
  Start an export
    → Prepare the next page request ←─────────────────────┐
        ↓ When an answer arrives                         │
      Process an export page                             │
        ├─ Unrelated answer → Leave this export waiting   │
        ├─ Request failed   → Report failure and stop     │
        ├─ More pages       → Keep rows and continuation ─┘
        └─ Last page        → Prepare the JSONL download
                                ↓ Download requested
                              Page handles the effect
```

| Scenario | Input and triggering event | Observable outcome and next action |
| --- | --- | --- |
| [Start an export](../../live-circuit/circuit/run-analysis/js/app.js#L525) | The active Explorer tab receives the export command. | Create the pending export for that tab with an empty collection and no continuation. |
| [Prepare the next page request](../../live-circuit/circuit/run-analysis/js/app.js#L66) | The workspace determines its outstanding reads while the export is pending. | Return the page request with the current query, zone and continuation. [The page](../../live-circuit/circuit/run-analysis/js/page.js#L253) checks outstanding and answered requests. The circuit does not wait on a synchronous child. |
| [Process an export page](../../live-circuit/circuit/run-analysis/js/app.js#L620) | An answer arrives. [The shared handler](../../live-circuit/circuit/run-analysis/js/app.js#L290) checks pending exports across tabs. | An unrelated key leaves that export untouched. A matching failure ends it with a failure notice. A matching success appends rows. With more pages, retain the continuation for the next read cycle. Otherwise pass the collected rows to formatting. |
| [Prepare the JSONL download](../../live-circuit/circuit/run-analysis/js/app.js#L628) | The last page is present with all accumulated rows and the column definition. | Select visible columns, encode missing values as `null`, prepare lines in order, request the download and clear the pending export. Follow the effect to [the page's handler](../../live-circuit/circuit/run-analysis/js/page.js#L361). |

For the proposed split inside `exportAnswered`, the last-page handoff carries the
ordered rows, column definitions, grain and matched count. The formatter needs
no access to unrelated tabs. Keep the tab update, notice and effect ordering
with their owner. Let the reviewer see this proposed contract beside the
original block and its consumers.

**Walk two pages.** Open the first response and see the retained rows and
continuation. There is no download yet. Select the second visit to the same
scenario. Follow the final rows into formatting and the download request back to
the caller. Switching visits must never change the scenario definition or borrow
values from a previous visit.

**Inspect an exception.** Insert an unrelated answer between the pages in design
data. Show which other consumers handle it and why this export remains unchanged.
Then demonstrate a matching failure. Preserve the earlier successful page as
history. A failure ends this export without a download. Never count it as success.

**Inspect shared work.** Selecting [the answer dispatcher](../../live-circuit/circuit/run-analysis/js/app.js#L290)
shows its other responsibilities, including event following, package assembly and
SQL. Keep their order and effects. The export path can highlight its portion of
the dispatcher without making it the owner of the entire function. Selecting
[the shared tab update](../../live-circuit/circuit/run-analysis/js/app.js#L233)
lists its callers and returns to the chosen occurrence.

## How to decide what becomes a circuit

1. **Account for the original first.** The declared parser and mapping identify
   entry points, initialization, expressions, guards, closures, shared state,
   return paths, exceptions, callbacks, imports and provider effects. Preserve the
   links from every construct to the generated SEJ. Keep unresolved dynamic calls
   visible. Missing SEJ must never remove a source obligation from review.
2. **Identify promises and events.** Start with the approved feature spec and
   declared vocabulary. Link each public action or event to its inputs, effects and
   results. Follow the producers of those results across function and file boundaries.
   Inference can propose a name, purpose or candidate relationship where intent is
   ambiguous. Keep alternative interpretations and the supporting references.
3. **Split by responsibility.** Propose a scenario when a distinct event, decision
   or independently reusable operation has explicit inputs, a meaningful result
   and a caller that can consume it. Keep related conditions as alternative paths
   when they serve the same promise. Keep small calculations with their consumer.
   A line count, page break, syntactic branch or function boundary alone is
   insufficient. A startup script may have several responsibilities and no exports.
4. **Expose the boundary.** For every proposed split show the owning capability,
   trigger, typed inputs, captured values, state read and written, outcomes,
   errors, effects, caller and continuation. Show what must cross the boundary.
   If extraction would reorder effects or break shared identity, retain the
   existing execution and report the constraint. A visual group remains useful.
5. **Reuse by contract.** Reference the same scenario when responsibility,
   inputs, results, state ownership, failure semantics and authority agree.
   Similar names or repeated syntax only suggest a review. Preserve distinct call
   sites, visits and bindings. Keep cycles explicit and stop recursive expansion
   at an existing reference.
6. **Check both directions.** Every original executable construct must have a
   disposition. Every generated operation must have an origin or an explanation
   from the writer. Selecting a shared line must list all contributing scenarios.
   Selecting any scenario part must highlight its source or show exactly why
   it cannot. Clear a prior highlight when the next selection has no evidence.

### Distinguish the design from a structural change

| Reviewer sees | What it means |
| --- | --- |
| **Current** | The saved declaration's actual circuits and their recorded relationships. |
| **Proposed** | A grouping or extraction to review. Explain the boundary and show the before and after structures. It has no executable authority. |
| **Written** | The authority wrote an accepted merge at the module's next boundary revision: the code once as a circuit of its own and a call at each site under its guard, every other step keeping its name. It is a new pair beside the checked one. Show each site's call above the circuit it runs and the SEJ before and after. A decision alone writes nothing, and a merge whose sites aren't the same code is refused. |
| **Compared** | The revised declaration ran against the original. Show differences, scope and coverage gaps independently. A comparison by itself grants no replacement approval. |

A reviewer can challenge a responsibility, propose a split or merge and inspect
affected callers. Retain the decision and its basis by revision. Never change
executable structure as a side effect of a label edit, navigation or inference.
Use the [source derivation rules](../sla/authoring-sla.md#source-into-declarations).
Only the declared writer can realize an executable change under a qualified mapping
revision. A child scenario can use the existing [SEJ `runs` contract](../../.sej.schema.json#L807)
where supported. Preserve an event boundary as an event. Keep provider calls,
separate capabilities and outcome transitions distinct. Do not introduce a new
capability, a live call or a duplicate copy of a helper just to shorten a drawing.

## Show whether structure improved

Put **Current** and **Proposed** side by side. Each finding links to code on both
sides, its proposed remedy, the callers it affects and any new risk. For example,
[request construction](../../live-circuit/circuit/run-analysis/js/app.js#L66) and
[answer matching](../../live-circuit/circuit/run-analysis/js/app.js#L621) both
construct an export request. Propose a shared request builder. Check the query,
page size, continuation, zone and resulting key at both sites. If they diverge,
show the discrepancy before attempting reuse.

Show actual before and after measures with their definitions. Include the largest
scenario by operation and decision count, duplicated logic, cross-scenario state
writes, dependency cycles, unresolved source ranges and uncovered outcomes.
Report added calls and data passed between scenarios. Flag a split that hands the
entire workspace to every child or scatters one decision across many tiny circuits.
A smaller diagram alone earns no improvement claim.

Compare the original, current SEJ and proposed composition using the same ordered
inputs and provider data. Check child contracts and the complete caller-visible
result, including state, early exits, exception timing, effects and their order.
Surface a pre-existing difference separately from one introduced by the split.
For example, regrouping the time reader must preserve visibility of the original
`NaN` versus candidate `null` finding. Any intended behavior change needs its own
decision. Follow the [verification contract](../sla/product-contract.md#contract-driven-verification).

## Design handoff

Use the [inspection brief](visible-conversion-verification.md#scene-checklist-for-sfx-website)
and [decomposition scenarios](scenario-decomposition.feature) together. The design
review succeeds when someone can explain the file's responsibilities, follow two
pages through one use case, find a shared dependency, evaluate a proposed extraction
and trace any selected step back to its source without reading a wall of operations.
