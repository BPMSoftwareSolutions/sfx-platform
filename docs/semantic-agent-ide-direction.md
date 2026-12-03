# Circuit Explorer as the IDE for an estate-defined agent framework

**Direction agreed:** 2026-10-10. **Implementation baseline checked:** 2026-10-10.

**Explorer is the capability console, 2026-12-03.** The owner directed a complete
transformation: Explorer's presentation in the browser and desktop is the
capability-maintenance console, with its circuit, trail, five looks, run strip and lens.
The capability tree, context pane, splitters, Paged/Linear and Combined/Separate switches
and the separate execution player are retired. No legacy mode, duplicate navigation or
design preview runs beside the console. Published API reads, run evidence and observer
streams drive it directly. A child invocation opens its own console, scoped to the child's
execution in the same run. This supersedes the layout described in the 2026-10-12 update
below. The [capability maintenance skill](implementation-skills/capability-maintenance/README.md)
describes the implementation.

**Pane ownership, 2026-10-31.** The web and desktop clients own Explorer's panes and
their mount points. Estate declarations supply content inside those panes. This decision
supersedes the proposed provider-controlled region mounting described below.

**Operational update, 2026-10-10:** The owner directed withdrawal of the unfinished hosted UI
path. The Azure `sfx-ui-providers` app is stopped, and its existing GitHub deployment workflow
is disabled so a routine push cannot redeploy it. The current frontend continues using its
packaged UI implementations; it must not require that app or `ui-page-landing` to open or sign
in. The platform's default landing-circuit selection and sign-in return reference are removed.
The estate circuit remains inspectable, but its hosted calls are unavailable while the app is
stopped. No estate disabling mechanism is introduced. Hosted UI consumption below remains a
future direction, not an operational prerequisite; reactivation requires an explicit decision.

SideFX is building an agent framework whose programs live in the estate. Circuit Explorer is
its IDE: the workspace where people and agents inspect, author, run, debug and revise those
programs. Semantic object projection supplies their shared object model.

This records the product direction requested by the owner. It is not an assertion that the IDE,
hosted semantic service or editing path already exists, and it does not admit new estate
declarations. Implementation still follows each repository's ownership and existing writers.

## The program and its IDE

A capability's declared contracts, scenarios, operations, instructions, ports and provider
bindings constitute its program. SDA executes that declaration. A model call is an operation
with a declared place, inputs, provider and outcome in that program.

The objective circuit already gives this direction a concrete shape:

```text
objective → discover candidates → inspect contract → construct request
          → invoke selected capability → summarize actual result
```

The IDE makes this program understandable and changeable. Its circuit diagram, source view,
provider inspector, problems view and run evidence are views of the same semantic objects.
They share selection identity, source revisions and execution context. The existing
Input → Event → Outcome scenario grammar remains the canonical presentation.

The landing workspace is `/circuit/explorer`. The current frontend operates independently of
`ui-page-landing`. That circuit's proposed composition role awaits operational acceptance;
a separate home page is not the IDE landing target.

## Ownership

| Layer | Responsibility |
| --- | --- |
| Estate database | Capability meaning, contracts, instruction construction, bindings, declarations and executable authority. Changes use migration pairs and established writers. |
| Identity database | Identity, runs and evidence. |
| Runtime kernel (SDA kernel) | Execute the declared program, including model, data and UI provider profiles, and report actual execution. Any new SDA behavior requires a separate request backed by a demonstrated gap. |
| API host | Project immutable semantic objects from declared readers to the SFX platform, preserving identity, references, revisions, provenance and explicit gaps. |
| SFX platform | Session and transport integration, provider loading and mounts, depending only on the API host. The target is a thin consumer of hosted UI implementations. |

Humans and agents read the same semantic objects, prepare changes and invoke the same declared
capabilities through their respective authorized identities. Today sfx-dal, a legacy data-access
library and technical debt, generates some semantic projections; it is not a component, and the SFX
platform never depends on it.

Orchestration stays in the declared circuits. The semantic layer projects meaning; it does not
invent another planning loop or grant execution authority. A UI action and an agent action
resolve to the same declared operation, with authorization checked for the actual actor.

This preserves the provider deployment boundary:
providers become consumable first (Stage A), then the platform consumes them (Stage B).
New IDE presentation belongs in those providers. The
per-provider UI contract
remains the design for declaring inspection and edit intents against semantic fields.

## What makes it an IDE

| User action | Required behavior and source |
| --- | --- |
| Go to definition | Follow an operation to its exact port, binding, provider and instruction source. Show the declared identity, source path and digest. |
| Find references | Follow declared relationships and show the coverage of the query. Estate-wide references need a supporting reader; a capability-local snapshot cannot claim global completeness. |
| Inspect a model call | Show that operation's ordered instruction segments, dynamic input origins, configured model and response policy. Two calls to the same provider can construct different instructions. |
| Diagnose a problem | Show missing, stale, ambiguous or mismatched objects with the source that explains the state. Preserve useful partial evidence without displaying it as complete. |
| Compare revisions | Compare semantic changes on explicit source revision vectors, including changed dependencies. An estate number alone is not an immutable revision. |
| Prepare and apply an edit | Construct a typed candidate against an immutable base, show its semantic diff, validate it and submit through the existing eligible writer with current authorization and digest guards. Read back the result and retain the receipt. |
| Run and debug | Correlate actual observations with run ID, captured execution authority and semantic addresses. Show which revision ran and where evidence is unavailable. |

An inspection snapshot may be scoped or incomplete. It must not become a wholesale replacement
document for a writer. There is no implied generic `SaveChanges` authority. Each editable intent
must name a supported writer and its actual validation, atomicity and concurrency guarantees.

Declared configuration and runtime facts have separate evidence. A configured model is not
proof of the model version returned by the vendor. Instruction construction is not a fully
expanded invocation prompt. A `Resolved` inspection is not permission to execute or mutate.

## Implemented foundation and its limits

**Explorer update, 2026-10-12:** Nested execution is part of the live scenario
renderer. Each incoming event updates the parent and its child circuits while
the owning run is in progress; replay consumes the same views afterward.
The first parent/child implementation shipped in release
[38301932251](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/38301932251).
A `ScenarioKernel.NodePlatform` declaration provides a waiting panel, and any
observed nested admission can display a child regardless of provider kind.
Release [38303828324](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/38303828324)
continues this renderer through descendant invocations,
with each level retaining its immediate parent and call site. A child circuit is selected only after a
`nested-capability-invocation.v1` observation names it. Repeated calls are selected
by `rootExecutionId`, with the parent identified by `parentRootExecutionId` and
the call site by `invokingCellId` / `invokingCellExecutionId`. Each canvas filters
testimony to its own execution root. A child's own scenario return can light its
outcome while the parent continues.

The panel reuses the existing scene reader and circuit renderer. It consumes the
owning run's retained graph captures and event stream, reads the child scene with
`GET /api/circuit/v1/scenario`, and never starts a second run to inspect a child.
Invocation selection, focus, component evidence and replay stay on the scenario
page. Replay applies admissions and observations at captured timestamps on the
parent clock; child outcomes and future invocations are not carried backward.
Unavailable graph or scene reads remain visible states. The scene is a current
database declaration, not a promise of historical declaration recovery; the
identity disclosure states this basis explicitly.

*Superseded 2026-12-03: the console opens each child invocation as its own scoped console;
the layouts below are retired.* The parent run controls offer **Combined / Separate**, independently of
**Linear / Paged**. Combined is the default: parent and child canvases form a
compact stack, with the child beginning at its authored capability boundary and
one shared legend below the stack. Separate exposes the **Invoked capability**
header, invocation selector, focus, zoom and identity disclosure. The invoked
child link opens that Separate view. Layout switches preserve the current run,
selected invocation, cached scenes and replay clock; descendants inherit the
layout. Loading, read failures and evidence gaps remain visible in both layouts.
An explicit `nestedLayout=separate` URL retains that choice on reload; links
without this parameter open Combined.

The [projection verification](../live-circuit/circuit/verify-nested-execution.mjs)
and [browser verification](../tools/live-circuit/verify-nested-execution-browser.mjs)
exercise distinct repeated invocations, child-before-parent completion, replay,
focus, retries, layout changes during live execution and paused replay, and
read-only inspection. Their composed fixtures verify platform
behavior, not SDA conformance or acceptance of a deployed release.

The [local Explorer launcher](../tools/live-circuit/README.md) serves the
checked-out UI with a hosted runtime. Run admits a fresh objective and follows
its live event stream, using the installed user session. This is distinct from
the separate retained-run qualification helper below.

The user's retained-run acceptance example is root run
`587e0eea-98cf-4d79-b9da-c67adaed3be1` (2026-10-12 18:59 UTC), with its own
`resolve-equity-market-price-evidence` nested invocation. Its separate standalone
comparison is `ff788ff9-0e33-4d3c-b314-785d50913830` (17:51 UTC); that earlier run
must never supply the root's nested evidence. The
[retained-run browser check](../tools/live-circuit/verify-nested-execution-retained.mjs)
opens the local candidate Explorer against staging read services in default
Linear mode. Root testimony is 1,199 cells / 1,189 edges; nested testimony is
245 cells / 244 edges. Edges join through their exact `sourceCellExecutionId` to
cell testimony's root identity. The child returns before the root finishes its
summary. This is automated candidate qualification against real retained
evidence. User acceptance requires observing both circuits on the deployed
scenario page; local checks and screenshots do not establish that acceptance.

The current C# semantic read slice, generated in sfx-dal (legacy technical debt), implements these
projections inside a rolled-back SNAPSHOT read session:

| Projection | Installed reader | Current coverage |
| --- | --- | --- |
| Capability | `analysis.read_capability_details` | Typed summary, scenarios, contracts, operations, ports, bindings and providers; 38 additional retained sections. |
| Provider | `analysis.read_provider_details` | Eleven result sets; typed identity, configuration and engagements, plus eight retained sets. Credential values are withheld. |
| Model invocation | `analysis.read_capability_model_invocations` | All nine sections typed; operation-specific instruction construction, model sources and response policy. |

`ModelInspection` composes these readings through declared relationships, without parsing SQL
or guessing from names at read time. Its current model declaration covers
`request-capability-from-objective-v3`; other capabilities report `NOT_DECLARED`.

The inspected declaration contains three calls and two providers:

| Operation | Provider | Instruction constructor |
| --- | --- | --- |
| Select | `google/gemini-select` | `analysis.prepare_objective_selection` |
| Construct request | `google/gemini-select` | `analysis.prepare_objective_capability_request` |
| Summarize | `google/gemini-summary` | `analysis.prepare_objective_summary` |

All three were configured for `gemini-3.8-flash` in the October 10 capture. This is a dated
declaration observation, not a fixed product requirement or proof of a vendor invocation.
Inactive legacy templates remain inspectable without being presented as active instructions.

The contracts remain reviewed drafts. Hosted semantic endpoints, browser integration of these
objects, guarded IDE editing, expanded runtime prompts, other language emitters and full graph
certification are not delivered by this read slice. The broader
semantic projection strategy
is the source for those plans; later implementation evidence takes precedence over its older
capability-only status statements.

Evidence is useful but bounded:

- Generation receipt: three contracts,
  reproducible generation and passing builds.
- Capability receipt: 18 checks pass.
- Model-inspection receipt:
  the latest captured run passes 7 of 9 checks. Saved-source replay agrees, but a second live
  read differs at the same reported revision, and one session records an unexplained database
  log record. The sessions were rolled back; this is not evidence of a committed estate change.
  The previous run passed 9 of 9. Do not describe the current verification as uniformly passing.

The user-supplied `.tmp/model-provider`, `.tmp/model-inspection-review` and
`.tmp/model-inspection-operations` directories in `sfx-dal` supplied exploratory and operational
evidence. They are local captures, not production dependencies. The earlier manual model trace
is superseded by the supported semantic inspection path. The review's synthetic bundle probes
remain robustness observations; `Resolved` alone is not an integrity guarantee for arbitrary
imported bundles. Prioritize those findings by their operational effect and the trust boundary
being introduced, rather than making every probe a prerequisite for ordinary inspection.

## Workspace reads and responsiveness

Open a consistent semantic workspace snapshot, then navigate its objects locally. A refresh
or supported change notification creates a new explicit snapshot. Preserve the previous one
for comparisons and historical runs; do not silently combine objects from different revisions.

Cache identity includes source revision vectors, projection contract/version and the actor's
visibility scope. Capability ID or estate number alone is insufficient. A future service should
expose fixed, bounded, authenticated semantic reads over the existing readers. Database
credentials stay server-side, and there is no arbitrary-SQL endpoint in this direction.

One October 10 operational task answered the model/provider/instruction question without manual
fallback: live capture took 49.8 seconds, and three saved-source follow-ups took 1.3–1.5 seconds
each. These are CLI wall times including startup (and build for the live capture), not browser
benchmarks or latency promises. They support read-once navigation. Measure live capture and
follow-up interaction separately; reduce source read scope through declarations where evidence
justifies it, since filtering a large response after retrieval does not reduce its database cost.

## Hosted UI provenance is a separate acceptance claim

The October 9 landing acceptance proves the installed
`ui-page-landing` circuit called six hosted Azure providers through the local Run API. It does
not prove that those hosted implementations produced the UI displayed by the browser. That
release still rendered through its existing pinned region packages, and Stage B consumption
was explicitly unfinished. A root `READ` also does not establish every child's success.

The hosted-consumer acceptance must trace the complete chain:

```text
declared provider selection → pinned manifest and verified digests
                           → actual loaded module/assets → entrypoint → mounted region
```

Retain the selected provider identity/version, manifest digest, actual served asset digests,
entrypoint, region and visible behavior in the receipt. The API host may proxy assets; the
URL or presence of an Azure request alone is insufficient evidence of ownership.

Prove this against the deployed provider API in the local Explorer:

1. Load and exercise the selected hosted regions, including drill-down, without bundled
   platform implementations of those Explorer regions.
2. In isolated acceptance, make the selection unavailable, request a missing version and
   corrupt a checked asset. Each must yield a named failure rather than silently substituting
   local or stale UI.
3. Select a different provider version with a known visible or behavioral difference and
   demonstrate that difference in the mounted region.

These checks establish actual consumption. Locally mocked API routes can test compatibility
but cannot provide that deployed-path proof. Keep existing implementation and fallback status
explicit until this acceptance passes.

## First IDE slice and execution order

Start with the already declared `request-capability-from-objective-v3`, not a new agent program.
Use its **Construct request** operation as the first inspectable selection.

1. **Read and inspect.** Connect the existing semantic reading to the hosted UI provider through
   a bounded service adapter. Select Construct request in the circuit and inspect its contract,
   instructions, dynamic input sources, configured model and response policy. Navigate to the
   exact source definition and digest. Missing information must remain a named gap.
2. **Connect an actual run.** Invoke the existing circuit locally, retain its run ID and request,
   and show the observations attached to that operation. Make declaration-only fields distinct
   from captured facts. Missing expanded prompts stay unavailable.
3. **Complete one supported edit.** Choose an intent supported by an existing writer, prepare a
   candidate, review the semantic diff, validate and apply with current guards, then read back
   the new revision and receipt. A stale base must produce an explicit conflict.
4. **Run again and compare.** Show the change in declaration and the subsequent execution
   evidence, keeping the earlier run attached to its original authority.

The first acceptance checkpoint is steps 1–2 in the live Explorer. Do not delay that feedback
for a generic editor, every SDK language or full graph certification. Steps 3–4 complete the
authoring loop once the concrete edit intent and writer mapping have been proven.

Provider UI work and service-adapter work can proceed in parallel against a captured, versioned
semantic contract. Integration follows the real reader and hosted provider; edit submission
follows a current guarded base; rerun follows successful apply and readback. Platform staging
release follows local acceptance. Model calls and the circuit's own operations retain their
declared ordering; this document does not change their execution semantics.

Keep acceptance focused on that observable task. Retain the semantic revision, selection,
provider-consumption evidence, invocation request, run ID and actual outcomes, plus the change
and readback receipts when editing is added. Add automated checks for demonstrated failure
modes and record their ordering and purpose. Existing release requirements still apply; this
direction does not add a new blanket release gate.
