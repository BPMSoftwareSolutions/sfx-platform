# Live scenario circuit

> **Historical sections are marked.** They describe the composite host retired on 2026-11-01.
> The [product contract](../../docs/sla/product-contract.md) and [platform SLA](../../docs/sla/product-sla.md) govern current behavior.

## Explorer: the capability console

Browser and desktop share one Explorer, the
[capability console](../../docs/implementation-skills/capability-maintenance/README.md).
There is no other Explorer presentation: no capability tree, side panes,
splitters, Paged/Linear switch or separate execution player.

- **Toolbar and trail:** five looks of the selected scenario's published scene
  (wide blueprint, rows, capability node, SideFX language and estate), drawn
  with the design's original blocks, artwork and layout. The trail and browser
  history keep the open level (`look`, `at`, `n`, `trail`). With a run in view,
  the estate look draws every capability that run executed, including nested
  children and grandchildren. It is the only estate observability surface; the
  former Estate workspace is retired.
- **Run strip:** the console's `run-strip` page (`console/data/pages/run-strip.json`), drawn by
  `run-surfaces.js` from the player document. Its first line starts a run. **Run it** opens the
  open capability's input contract with its first field focused, and the objective composer
  beside it runs the universal capability. Its second line holds the scenario, the mode, the run
  held (a chip that opens its Runs level), **Replay**, **Pause**, **Step**, the run's track with a
  mark for each operation, the speed (the flow policy's replay rates), **Live**, the live channel's
  state and the light/dark theme. A control that cannot act says why. Changing looks or levels
  keeps the clock.
- **Circuit:** observer receipts light the mapped components as current, busy,
  done, failed, input, context, defect or visited. Each light carries
  `data-node-id`, `data-kind`, `data-phase`, `data-current` and `data-busy`,
  which the browser acceptance evidence samples.
- **Lens:** a selected part opens one level beneath the circuit, which stays
  mounted. The Runs level (the root observation) is the console's `runs` page: the run's
  facts, what it was asked and answered, its provider calls, the executions in the run, where its
  time went, the testimony counts (the lists are in **Download evidence**) and this capability's
  runs. **Export estate playback** saves an ended run's estate playback with its sources and its
  tie-out (`estate-export.js`, [estate playback export](../../docs/estate-playback-export/README.md)).
  The Given level holds
  Observe. Component levels hold the binding, declared record, captured
  evidence and the declaration detail with its provider view.
- **Child invocations:** a child capability the run invoked opens as its own
  console, scoped to that child's execution in the same run
  (`capability=<child>&run=<id>&child=<rootExecutionId>`). Its lens links back
  to the invoking capability.

**Declaration sections** in the trail reach declared sections without a
component mapping. **Inspect declaration** opens the full reader when available.

**Change set** reviews local proposals for the selected revision and scenario.
Reloading or closing Explorer discards them. Field proposals describe values in
a read projection. Structural proposals record intent. Neither has estate write
authority. The workspace needs a published authoring operation with stable
targets, validation, authorization and readback before it can submit changes.
Catalogue-wide health queues and caller history also need owner reads. Explorer
does not infer them from a single scenario or replay example runs on opening.

Review the console on staging or in the desktop app; no local server invents
workspace data for it. Run `node --test live-circuit/circuit/maintenance.test.mjs`
for the projection checks.

## Run playback

The console replays the owning run from stored admission through stored completion.
Each missing or inconsistent boundary falls back to the corresponding observer
timestamp and the console labels the interval partial. The run-state read supplies
the bounds. Older responses can also supply admission through the admission event
or retained evidence. Browser receipt time never extends the replay.

Startup and finalization stay on the clock. The timing bar marks intervals without
timed evidence. Circuit motion follows the declared scenario window within that run.

The default source is **Live database**. Search the installed kernel catalog,
select any capability and namespace, and open its declared scenarios without
creating an export. The reader supplies the circuit SVG, deck palette and Arial
typography, complete event pages, component navigation and observation bindings.
See live circuit data and navigation
for the portable contract, caching, selection validation and evidence limits.

Select a circuit component to open its level beneath the circuit. Operations,
bindings, providers, fields, events and outcomes show their captured evidence and
declaration detail; a declared provider view mounts in that level. Details load
on demand; Back/Forward and URL reload preserve the level. Changing level or
look does not reset a running replay.

> **Historical.** The next two paragraphs describe the composite host. Don't start a local host or look for another
> one to run a capability: [the call needs no endpoint](../../docs/sla/product-contract.md#calling-a-capability-needs-no-endpoint).

For the hosted demo, start with the [sidefx/staging deployment guide](../../docs/live-circuit-staging-deployment.md).
It identifies the canonical platform runbook, deployed services, vault and API
boundaries, database versus image releases, live/replay acceptance and rollback.

Start locally from the sfx-platform checkout with `SDA_ESTATE_DIR` naming the estate
(the directory whose `sfx.config.json` selects the installed kernel and whose
`evidence/` holds retained decks), then `node live-circuit/dispatch-pair/observe-server.mjs`. In the
image the estate directory is `/opt/sfx/estate`, two levels above this file. The observer listens on
8787 by default. The installed kernel delivery comes from `sfx.config.json` and
reader/transport limits from `live-circuit/circuit/circuit-host.json`. No package install,
build, source checkout or generator import participates.

## Capability details reading

`GET /api/circuit/v1/capability-details?capabilityId=…&namespaceId=…` returns the
complete capability details reading as one document (`capability-details.v1`):
every result set of the estate's `analysis.read_capability_details`, in emission
order, ending with `capability_navigation`. That set holds the Explorer's
declared tree, tabs, counts, badges and per-scenario attribution. The host invokes
the declared capability `read-capability-details` through the installed kernel
(the `details` reader in `circuit-host.json`), with the same queue, timeout,
response-size limit and cache as the scenario reader.

The host passes the document through unchanged. It never selects, counts or
interprets the sets. A capability that is unknown or not selected returns 404
(`CAPABILITY_NOT_FOUND`, `CAPABILITY_NOT_SELECTED`), a namespace mismatch returns
409, and a reading that fails in the estate returns 422 with its kernel code
(for example `CELL_EXECUTION_FAILED`). None of these responses carry sets, so a
failure is never shown as an empty workspace.
`verify-capability-details.mjs` checks a running host against real capabilities.

## Capability Explorer

`/circuit/explorer?capability=…&namespace=…[&scenario=…&look=…&at=…&n=…&trail=…&detail=…&pointer=…&run=…&child=…]`
is the Live Circuit Platform's one workspace (`explorer.html`, `explorer.js`,
`explorer-shell.js`, `maintenance.js`, the `console-*.js` modules and the
headless `circuit-runtime.js`). `/circuit` and `/circuit/` redirect here,
keeping their query. Explorer drops the retired `node`, `row`, `page`,
`detailPage`, `view`, `nestedLayout` and `display` parameters when it loads.

- **Catalogue:** with no capability selected, the lens lists the returned
  capabilities, 40 to a page, with an explicit retry for a failed read. The
  filter matches every word, in any order, against the text each returned
  item carries (its identity, namespace and any title or description), so
  *financial report* finds `generate-executive-financial-report`.
- **Objective composer:** always in the run strip, the universal
  `request-capability-from-objective-v3` composer. Type or dictate an objective (the
  prompt shell's mic icon and voice status), press **Run**, and Explorer opens
  that capability's Runs level and follows the run until the run itself ends (its scenario
  returns `LOOP` early and the run goes on). The requested-capabilities
  strip, still drawn in code until its block is designed, shows honest attribution, and the summary player speaks the summary's
  spoken text: tool-result JSON and machine payloads are never read aloud, while
  the on-screen text stays verbatim. Text always works when dictation or audio
  is unavailable.
- **Observe:** at the Given level, which **Run this capability** opens. When the
  circuit is unavailable, the same button opens the input in its own step. The input contract becomes one control per
  declared field: constants are fixed, enums are lists, strings are text, string
  arrays are one item per line, and anything else is a JSON value. The fields
  write the input JSON shown below them. That JSON is what is submitted, and
  editing it updates the fields. Observe requires a signed-in session where the
  host policy says so.
- **Declared sections:** each section shows the rows of its declared result set.
  A scenario-scoped section shows only the selected scenario's rows, using its
  declared scenario key. Rows with a non-ROW `row_state` are shown as markers.
  A component's declared authority opens in its level.

The details and the scene are read in parallel, so the circuit appears first. A
failed reading is shown as a failure, never as empty sections.
`verify-explorer.mjs` checks a running host, including that the client names no
result set and carries no legacy pane layout.

## Explorer panes and declared content

Web and desktop use the same Explorer client. It mounts the header, the console
bar, run strip, circuit, lens and footer before reading workspace data. Run,
evidence, Observe and declaration panels stay connected in a hidden dock and
move into the lens at their level, so their controllers keep their state. The
client owns their placement and controls. Catalog, circuit, execution and
identity reads populate those controls. A failed read shows its error inside
the console. Opening Explorer does not invoke a capability.

Declared pages and embedded views render their content into a client-owned
root. Layout and region fields in older declarations do not select DOM mounts.
The host still serves the region route for older client releases.

## Provider database inspection

On the declared API, provider-by-ID inspection is available. Circuit-bound
inspection still requires the [selection read](../../docs/declared-workspace-reads.md).
The following describes the historical composite host.

Open a declared provider through a circuit label or **Explore component**.
Below its declaration, **Provider database inspection** displays the named
result sets and row counts returned by the hosted procedure-extract API. Expand
each set to inspect its rows. The component identity comes from the selected
database scene; the browser does not choose a SQL procedure or synthesize fields.

The observer's `PROCEDURE_EXTRACT_ENDPOINT` selects the HTTP service. On Azure it
is the colocated loopback service at `http://127.0.0.1:8791`; a local observer can
point to a local service or the hosted `/procedure-extract` URL. Direct hosted
calls use the existing server-side `SDA_API_TOKEN`. No token is sent to the
browser. `circuit-host.json` declares the provider reader and identity result set.

The same-origin `GET /api/circuit/v1/provider-inspection` requires a capability,
namespace, scenario, provider detail ID and expected circuit snapshot digest.
The host revalidates that selection, invokes the generated-DAL reader, and checks
the returned provider ID and definition digest. Stale selections return 409;
non-provider details return 422. Reads share the existing queue, timeout and
response-size limits. Navigation cancels display of a superseded response.

The provider drill-down is declared-only: the estate publishes the
**provider involvement profile** as a `ui-view.v1` document at
`/circuit/views/provider-profile` (migration `declare-provider-profile-view`),
and the Explorer reads it through the page reader and projects it with the same
runtime and adapters as a declared page. `circuit-host.json` declares
`analysis.read_provider_details` with its identity set; the canonical reader is
*selected* for the platform catalog providers named in `canonicalProviders` (a
platform capability can be engaged by more than a thousand ports and exceed the
read timeout), never used as a fallback. A provider whose details read fails, or
a view that is absent or unreadable, renders a named visible state; the retired
bespoke `provider-profile.js` renderer and the `readerFallback` degradation are
gone.

These are current database reads, not execution receipts. They do not affect
live flow or replay. The inspector remains read-only: instruction and engagement
editors stage the exact change document for `model.install_provider_details_change`
(with its `expectedDigest` guards) and copy or download it — nothing is applied in
the browser, and no writer is added to `retrieval-policy.json`.

Azure acceptance on 2026-10-02 verified Gemini Select and Gemini Summary with
eight returned result sets each, exact definition digests, stale-selection 409
and non-provider-selection 422. The hosted browser expanded the canonical row
without JavaScript errors. Evidence is retained at
the estate's `evidence/retrieval-api-deployment-20261002/azure-acceptance.json` and in the
deployment repository's `deploy/sda-kernel/retrieval-acceptance-2026-10-02.json`.

## Home and sign-in pages

> **Historical.** This section describes the composite host retired on 2026-11-01. The hosted
> browser now signs in through the frontend gateway against the declared API; see
> [Frontend image and API cutover](../../docs/frontend-release.md).

`/circuit/home` is the platform home page (design H2). `/circuit/login` uses the
same visual language. Both share `site.css` and `site.js`. Until revamp phase P2
removes Next.js, the gateway still sends `/` to the old website, so the home page
is reached at `/circuit/home`.

Every value on these pages is read when the page loads:

- `GET /api/circuit/v1/home`: the hero circuit, featured capabilities and
  sign-in circuit from `circuit-host.json` (`home`, `identity.circuit`), plus the
  environment label (`SFX_ENVIRONMENT_LABEL`, or `STAGING` when
  `SIDEFX_INDEXING=disabled`).
- The capability catalog, for the counts and each card's scenario count. A
  featured capability missing from the estate shows as such.
- The gateway's `/healthz`, for release and kernel language. A host without it
  reports nothing rather than a guess.
- The database scene for the hero, shown unchanged after its `svgDigest` check.
- The session and the observed runs of the signed-in identity. The greeting uses
  the identifier entered at sign-in.

Featured titles and summaries are editorial host data until the list is declared
as database authority (revamp P3). The artwork in `assets/` is decorative and
never execution evidence. `optical-architecture` and `optical-flow` are WebP
encodings (1672 px and 900 px) of the generated H2 images, whose PNG sources
hash `9acc7812…` and `ec27ecc8…` respectively.

## Sign in

> **Historical.** This section describes the composite host retired on 2026-11-01. The hosted
> browser now signs in through the frontend gateway against the declared API; see
> [Frontend image and API cutover](../../docs/frontend-release.md).

`/circuit/login` signs a browser in by running the declared `authenticate-ide-user`
capability through the identity host (`SFX_IDENTITY_ENDPOINT`). The session is an
HttpOnly `__Host-sfx-session` cookie that page script cannot read. Observe requires
a signed-in identity by default (`identity.observeRequiresSession` in
`circuit-host.json`), and each admitted run is attributed to its principal. The
header shows who is signed in. The cookie and CSRF contract, the routes and their
limits are in sfx-platform `docs/live-circuit-browser-session.md`;
`verify-identity-session.mjs` checks them.

## Observe from the page

Select a capability, fill **Capability input · JSON**, and click **Observe**.
The editor reads the root scenario's input contract through its returned database
navigation link. **Use contract template** restores declared constants/defaults
and required property slots; fill those slots before submitting. **Declared input
schema** shows the complete returned contract. JSON syntax is checked in the
browser; the SDA API and kernel remain the admission and contract authorities.
Payload drafts stay in this tab's memory, separately for each capability/namespace.

Observe opens the live root scenario, enables page following and animation, then
submits one `capability observe` request to the SDA API. The selected run's own
SSE cursor, graph and unchanged testimony drive the existing traversal model.
Other executions cannot replace the submitted run. **API result** displays its
returned output; the process state is separate from the domain outcome.
**Replay latest run** reuses that capture, including its original timestamps and
the available run boundaries. **Follow external runs** restores the
CLI observer feed. Changing capability stops this tab's observation, not the
execution already admitted on the server.

Interrupted streams expose **Resume observation**, which reads the same run from
its last consumed cursor without resubmitting. Missing/truncated events hold the
circuit evidence; no invented receipt fills a gap. A failed admission connection
shows its idempotency key because the server may already have accepted it.
Capability, provider and contract identities are never embedded in this transport.

The browser submits same-origin JSON to `POST /workspace/runs`. The frontend
gateway forwards the signed-in session and idempotency key to the hosted
`POST /sfx/v1/runs` operation. Desktop uses its verified user session. The
observer subscribes at `GET /events` and can select the current run for a graph.
See [the current frontend release and acceptance](../../docs/frontend-release.md).

Historical composite-host checks are described below.
Optional scene/capture arguments check every real receipt prefix for the omitted
variant-list regression. A capability without declared variants still returns its
API output; the circuit reports the missing exact outcome match instead of
crashing or synthesizing a successful variant.

Acceptance on 2026-10-01: hosted API run
`d5ee7d3f-68f5-4c06-9b4b-2fb45493ca25` was admitted from the browser and
displayed all three providers while live, then the exact admitted outcome.
Captured replay measured 1× and 0.1×. A second capability (`say-hello-world`)
loaded its own empty-payload contract and returned its greeting without browser
errors. Disconnect/resume, duplicate-click suppression and draft restoration also
passed. The live conformance tool checked 1,892 prefixes of an actual API capture
and all three provider returns. These checks do not prove that every catalog
capability executes or resolve the graph's existing missing-definition-digest
finding; the viewer continues to disclose that limitation.

For the complete **live** operation flow, observe with `--trace`, for example:

```
sfx capability observe request-capability-from-objective --trace --input "What is Broadcom current market price?"
```

Keep the run strip in **Live receipts**.
The CLI's default story stream selects scenario altitude; it does not include
the mechanical admissions needed to show each operation and provider call.
Missing mechanical testimony cannot be reconstructed as live work.

Historical exported decks remain optional. Put complete deck directories under
`evidence/circuit-decks/` under `SDA_ESTATE_DIR`, or set `CIRCUIT_DECK_ROOT`. Each directory retains
`receipt.json`, `snapshot.json`, `storyboard.json`, `circuit-blueprint.json`
and `volume-*/slide-*.svg`. Select an **Export** source to inspect its original
slides, links and review readings. Missing exports do not hide live capabilities.

`read-deck-observation-map` is installed by the SQL migration pair. It checks
the selected capability and scenario versions against base rows and binds
operation identities/ordinals to exact semantic addresses. The browser joins
those addresses to the captured graph, then joins testimony by cell identity.
The database also supplies `deck-live-flow-policy.v1`, installed by the
`declare-deck-live-flow` migration pair. It declares admission/completion/failure
states, containment activity, allowed edge kinds, provider identity matching,
scenario wire roles, telemetry slots and captured-time replay rates. The browser interprets
this policy over the captured graph and original slide geometry.

## One traversal model

`traversal.js` decides every visible state once, from database geometry and
receipts; the console's lights (`maintenance.js`) only draw it. For any instant (a replay position,
or the latest live receipt) it returns:

- **current** — the one component geometrically under the dot (bright white
  outline). A provider or called scenario is current only when the dot is inside
  it; on a wire nothing is current.
- **busy** — callers that own outstanding work (dashed blue): the scenario until
  its own return, the step throughout its captured interval, and a call box
  while its provider or child scenario holds the dot. Current wins over busy.
- **visited** — components the traversal has passed through (dim outline).
- **terminal** — the scenario's own return: an exact declared variant, or the
  defect endpoint (below). Nothing terminal is shown before the return.

Evidence phases are unchanged and separate from these states. An admitted edge
lights its destination cyan before completion; own completion turns a component
green; failure turns it red; a traversed component without its own completion
stays violet. Run end clears unresolved active states to observed, never
completed. Green means execution completed, not domain success.

**One payload.** The Given panel shows one payload component, the input
contract, enclosing its field cards. The route starts inside the payload,
outside every field, so the payload is current at scenario entry.

**Calls.** A provider call and an invoke-scenario call are drawn the same way:
the step, its call box, and the callee device (a declared provider, or a called
scenario with drill-down to its own circuit). The dot goes out through the call
box and returns through it to the step. Live admission opens the selected call
when the captured operation authority matches its declared binding. The dot
waits at that selected callee, with the step and call box busy, until the own
operation return arrives. This indicates an outstanding admitted call, not a
measured physical provider/network phase. The return must name the selected
executor to establish provider-return history. Replay uses that same executor
check before showing a recorded provider trip. A child call additionally needs
the exact declared scenario identity under its owning operation. Missing or
mismatched identities are findings, never substituted callees.

Replay retains the start/end of the exact provider-child receipt used for that
executor check. The dot holds at the provider throughout this recorded span;
only the remaining entry/return portion is schematic. Normal and Slow use the
same timestamps scaled by the selected rate. A captured provider span is never
replaced by box size, wire length or an arbitrary fraction of the operation
duration. When no separate provider span exists, only the owning operation is
timed and the path remains explicitly schematic.

Live call admission displays the selected callee immediately. A decorative
transition must not hide calls that return faster than its animation duration.
Other live transitions remain schematic; no minimum dwell or delayed outcome
extends execution for presentation. A call whose admission and return arrive
within one browser frame can still be too brief to see; its receipts and visited
history remain available. Replay alone expands the captured time at Slow speed.

Moving dots follow the returned scene or exported wire coordinates. Execution wires require an
admitted edge with matching graph identity, destination address, direction,
kind and mapped endpoints. Completing both endpoints cannot light a wire.
Scenario input/output wires indicate contained activity and own scenario return;
live call-entry wires indicate admitted work with matching captured authority,
and provider-return wires require the exact owning-operation provider receipt. These bases
remain distinct from canonical execution-edge evidence. Unobserved branches
stay unlit. The slide telemetry slots update with the attached live/replay state.

Historical scenario summaries arrange provider call sites left-to-right by declared
operation order. Each exported call connector joins the owning event to its
operation glyph and lights from that operation's activity. It does not invent
a direct execution edge between the displayed calls when other operations lie
between them. Shared provider identities remain a single provider glyph.

The `declare-deck-boundary-flow` migration adds selected input/output contracts,
payload field paths and scenario variants from base rows. The Given/Input panel
and its payload boxes light amber when the scenario input participates. Dashed
field outlines mean contextual input activity only: field presence was not
published. If a matching input shape is available, only present fields light
with solid outlines (including null, false, zero and empty values).

The Then/Outcome panel uses the scenario's own return receipt. Before the return
the dot travels only the route every outcome shares; the branch is chosen by the
return, at the return. An exact declared variant match lights that card; failure
variants are red. A child operation's variant never substitutes for the scenario
return. Anything else reaches the dashed **defect endpoint** ("Unmatched or
missing outcome"): an undeclared variant (`Unmatched: terminated`), a
mismatched outcome contract, or a run that ended without its own return. The
defect endpoint is testimony about the return, never a domain outcome.
Input shapes are absent from these captures. Field presence remains an exposed
evidence gap; the viewer never pretends that payload values were captured.

Live boundary highlights use explicit bounds supplied by the database. Historical
exports retain their caption/containment locator; ambiguous captions remain unlocated. The inspector exposes the
receipt and evidence basis for payload fields and variants.

The deck retains its exact inspection readings, source references and internal
navigation. All cell/edge testimony is available below the slide, including
observations outside direct deck addresses and unmatched observations. The
original SVG bytes remain unchanged beneath the animation layer. Persistent DOM
elements keep animation and component selection stable during streaming updates.

## Verification limits

Selected declaration identity checks are a bounded check. The streamed graph
does not carry the selected definition digests needed to establish that a run
used the exported deck's exact generation. The reader reports
`NOT_FORMALLY_OBSERVABLE` for execution-generation equality. Refresh rechecks
declaration identities; it does not regenerate the deck or its inspection
readings. Snapshot proof labels do not become runtime proof.

The observer scopes runs by run-start/run-end order. Overlapping starts hold
the overlay because the sink cannot safely attribute interleaved observations.
Opening a page is live-only. **Replay latest run** plays the selected capability's
latest complete captured run; if none has been seen, it asks the observer for the
latest retained run *of this capability's graph* (`/events?run=current&graphId=`),
so the circuit reader's own interleaved invocations cannot displace it. Replay is
held, with the missing evidence named, when a capture has no own-operation
receipts or no own scenario return. **Pause replay**, **Step**, and the pace selector let the
viewer inspect fast transitions. The installed `declare-captured-circuit-clock`
policy selects **Normal 1×**, **Slow 0.1×**, and **Fast 2×**. All use the same
run clock. Within it the circuit follows the first mapped operation through the
execution's final return (`execution-outcome-returned.v1`), including loop passes
and nested executions. Each receipt keeps its captured offset from the run start.
Other invocation records remain separately inspectable. Actual
own-operation `startedAt`/`completedAt` intervals establish replay activity before
the completion receipt. These intervals reference the original receipt and are
explicitly labeled **recorded execution**; they are not invented testimony.

The monotonic playback clock schedules absolute offsets, preserves the remaining
gap through pause/resume and speed changes, and catches up after delayed callbacks.
It never stretches the timeline to make every transition visible. Browser timers
and display frames can be late; the evidence panel reports measured playback wall
time beside captured run duration and the expected scaled duration. Missing
or reversed timestamps, multiple graph captures, and mismatched run process IDs
hold replay.
Concurrent recorded operation spans are labeled concurrent instead of asserting
an unsupported single-operation order.

Only the dot moves; there are no per-receipt pulse animations. Completed history
stays static and dim. Live delivery
continues in the background; **Return to live** shows incoming receipts immediately.
Live admissions and activity arrive before own completion. Unmatched nested
receipts cannot erase the outstanding caller. A descendant never completes or
reopens a returned caller. Parallel captured cells remain separate; overlapping
admissions without distinguishable invocation identities are reported and held.
The live dot interpolates between received locations over a maximum 120 ms
presentation transition. New receipts retarget that transition; there is no
per-operation queue, captured-duration playback, or progress estimate while
waiting. The scenario's own return stops motion immediately at its exact
outcome. Operations faster than a display frame remain in observed history;
live execution is not slowed to make them look longer. Live evidence is limited
by receipt delivery; the viewer never claims entry before evidence. Post-run launcher
bookkeeping cannot extend a closed invocation. A truncated capture without
run-start is held until a new run starts.
Reduced-motion preference suppresses glow while retaining the position marker,
traversal states and evidence states.

## Checks

`node live-circuit/circuit/verify-estate-export.mjs <export.json>` verifies an estate playback
export from its sources alone. It holds the file to its contract, derives every layer again,
and repeats the tie-out. It exits 0 when the export ties out, 1 with findings, and 2 when the
export does not reproduce or departs from its contract.

`node live-circuit/circuit/verify-live-flow.mjs <scene.json> <capture.sse> [<browser-samples.json>]`
checks every actual receipt prefix without a replay timeline: both provider
admissions before completion, persistent calls across unrelated nested receipts,
own returns, exact outcome, and no motion after return. Optional browser samples
must stay in live mode and place each provider dot between its admission and
return receipt. Adversarial copies check wrong authorities/addresses, refused
edges, mismatched graphs, ambiguous or parallel calls, late descendants, exact
child identity and parallel-return motion isolation. No test testimony is posted.

`node live-circuit/circuit/verify-deck.mjs <deck-directory-id> <capture.sse>` compares
served SVG bytes to the exported slide and checks real testimony joins plus
wrong-address, wrong-capability, wrong-generation, missing-map and overlapping
run refusals. `node live-circuit/dispatch-pair/verify-run-scoped-sse.mjs` verifies the
observer's existing stream/replay contract on an isolated port.
`node live-circuit/circuit/verify-flow.mjs <deck-directory-id> <capture.sse>` additionally
checks admission before completion, failure, containment, refused/mismatched
edges, no traversal inferred from completed endpoints, original wire geometry,
and complete receipt preservation through replay.
`node live-circuit/circuit/verify-boundaries.mjs <deck-directory-id> <capture.sse>` checks
real input participation and exact or unknown outcomes, plus synthetic exact success and
failure variants, absent/falsey/ref-only payload fields, wrong contracts, child
variant isolation, original shape geometry and replay parity.
`node live-circuit/circuit/verify-timing.mjs <deck-directory-id-or-saved-deck.json> <capture.sse>`
checks every cell/edge timestamp, retained record order, recorded operation
intervals and declared sequential edges; exact outcome timing; Normal/Slow/Fast
clock scaling; pause/resume, stepping, rate changes and stalled-clock catchup;
and refusal of incomplete, ambiguous, mismatched or invalid timestamp captures.
The deterministic scheduler consumes the actual capture. Negative tests damage
copies only; nothing generated is posted to the live observer.
`node live-circuit/circuit/verify-traversal.mjs <scene.json> <capture.sse> [<child-scene.json>]`
is the acceptance for the traversal model: start-point containment and payload
at entry; current exactly under the dot and busy as the call stack at every
sample; no endpoint before the own return; captured intervals with no added
delay; 1×/0.1×, pause, step and speed; routing to every declared variant and the
defect endpoint for unknown, mismatched and missing returns; held traversal for
unmatched executors and missing edges; and called-scenario entry/return
geometry. Positive claims use the real capture; altered copies are labelled and
test routing or defect behaviour only. A capture with no own-operation receipts
is checked in live mode (no step claimed; the dot at the received terminal).

`preserve-objective-scenario-outcome.sql` made the objective lane's fixture-read
terminal return its own admission result (`ADMITTED`, `REFUSED`,
`PROVIDER_UNAVAILABLE`). The real invoke binding activated since returns the
child's `terminated` again (fresh capture, 2026-09-30), so the circuit now shows
that run at the defect endpoint. That is an estate declaration defect, not a
viewer rule; see docs/research/circuit-traversal/.

## Integrated execution flow

The database scenario scene now embeds every execution operation and returns
continuous path geometry. See the product and evidence contract
for ownership, provider identity, timing, navigation, outcomes and live telemetry
limits. Normal and 0.1× replay use captured operation intervals; route position
within an interval is explicitly schematic, not measured packet transit.
