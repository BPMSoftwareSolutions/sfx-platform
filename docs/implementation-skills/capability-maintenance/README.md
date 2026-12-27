# Capability maintenance in Explorer

Implementation guide. The [product contract](../../sla/product-contract.md) governs.

For [retained replay](../../sla/product-contract.md#explorer-replay-follows-the-admitted-execution)
start with [Replay a recorded run](../../../live-circuit/circuit/replay-estate-run.feature)
in [Project code](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=38421149-a920-d711-d74f-0a2a346d3329&view=assembly).
The regression is [run 4d0c7618](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=4d0c7618-1fac-1dec-928d-1d5790bfa7a1&capability=compile-gherkin&namespace=sidefx%3Acapabilities&at=observe&look=estate).
Its 3,000 events include the admission, two captured provider graphs and no
root graph. The original Explorer called it failed and drew just the SQL reader.
Check the recorded calls against these event cursors and seek back before each one.

| Execution | Called by | Invocation | Return | Outcome |
| --- | --- | ---: | ---: | --- |
| compile-gherkin | Admission | 1 | 2999 | COMPILED |
| sql-database-reader | lines | 31 | 54 | READ |
| generate-expressions-from-gherkin | generated | 2027 | 2396 | GENERATED |

Event 3000 records completion with exit code zero. Check the strip, Runs
and In the estate together. The playback export must keep the two actual
captures separate from the three executions. The missing capture stays
visible in the evidence checks. Use Replay without admitting another run.

Every tool this work needs is a [deterministic SEJ project in Project code](../../sla/product-contract.md#every-tool-is-an-sej-project-in-project-code).
A script may only check.

Explorer is the capability console, in the browser and the desktop alike. No
legacy Explorer presentation runs beside it: no capability tree, side panes,
splitters, Paged/Linear switch, execution player or separate design preview.
The capability experience is not one: the Experience view in the shell's trail reaches it (see the
[capability experience skill](../capability-experience/README.md)).
Published scenario, details, run and observer reads drive the console directly.

The console is sfx-platform's own source, and the web and desktop apps share it.
Both apps draw it inside the [one shell](../../app-parity/README.md), from one navigation. [`live-circuit/circuit/console/`](../../../live-circuit/circuit/console/)
holds its contracts, data and artwork. `registry.json` lists every data document
(views, words, blocks, pages and glyphs), every contract and every emblem. Each
document names the contract it holds to in `$schema`. The web gateway and the
desktop serve exactly the registered files. Change the console by changing these
files, never by generating or patching them from another repository.

Start with the circuit. Keep its drawing mounted while a selection opens one
level beneath it. Every circuit is drawn at full opacity, and active and selected
components are highlighted (`console-design.css`, `console-theme.css`). Keep links,
keyboard focus, the drill trail and sibling arrows usable in both clients.

Keep each fixture toolbar bound to its own scenario and revision, including on estate
chips. The shared SEJ engine owns [fixture creation and verification](../../maintenance/README.md#inspecting-a-scenario-circuit-2026-12-13).
Only **Ask agent to create fixtures** sends a message. Hold the selected run while the
agent works. A draft needs an independent expected response, and verification requires
the executable declaration and a successful kernel result.

| Module | Owns |
|---|---|
| `console-data.js` | The console's data, loaded from its registry and held to its contracts at load; a departure stops the console and is said in full |
| `contract-check.js` | Holding a document to its contract, in the browser and in Node, with no dependency |
| `console-documents.js` | The adapter: the capability, runs (with each run's report), change set, catalogue, run strip and run list documents built from the API host's reads and the client's state, and held to their contracts |
| `console-sources.js` | Opens verified SEJ documents, active catalogue documents and recorded circuits in the same console as estate scenarios. A file link uses `?doc=<registered path without .js>` and optionally `&capability=<source id>`. A run link uses `?run=<run id>`. Preserve its exact identity, including the child execution when selected. |
| `console-layout.js` | The layout engine: the five views, each component's level, the run's route and its lights |
| `console-camera.js` | The person's camera over the circuit (zoom, pan and Fit) for a view that declares one, full screen in every look, and the canvas's room in the window or on the screen |
| `explorer-shell.js` | The mounted landmarks: console bar, run strip, circuit (the stage that holds the canvas and its controls), lens, panel dock and status line |
| `console-scene.js` | Each look drawn from the capability document, the published scene node each drawn part stands for, and the run's estate |
| `maintenance.js` | The console controller: the trail, the run clock that drives the dot along the route, lens bodies, child invocations and the catalogue page |
| `console-dock.js` | The console's adapter for the repair agent's dock: its world (the circuits the console has read), the Agent in its toolbar, and the dock drawn in the shell's dock body |
| `console-observe.mjs` | What a browser check reads of the circuit shown: the dot's place, the route and each light's class at that moment |
| `circuit-runtime.js` | Headless observation: live receipts, replay clock, child scoping and declaration detail |
| `nested-execution.js` | Run projections: each execution in a run, the scenarios it ran, its invoking operation and the replay prefix |
| `run-surfaces.js` | The run strip, the Runs level and the estate home drawn from their pages, the run list read, the actions their blocks carry, and *Download evidence* |
| `run-context.js`, `observe-panel.js` | The run's snapshot, a component's evidence panel, and Observe in the Given level |
| `objective-run.js` | The objective composer's state (its text, dictation and status), and the objective run panel, which stays in code until its block is designed |
| `estate-runs.mjs` | Run rows from the live channel and the caller's retained runs, merged newest first, and the capability a retained run names |
| `estate-export.js` | The estate playback export: the run's sources, the evidence, scenario, capability and playback layers derived from them by the console's own code, and the 20-rule tie-out that holds them against each other; `verify-estate-export.mjs` repeats it offline |

The console's documents carry every fact the reads carry and nothing else. A
fact no read carries is null, and the document's `unread` map names it by its
pointer with a reason: `unpublished`, `details-unavailable`, `contract-unread`
or `unanswered` (the read has not answered yet, or failed). `console.json`
`unread` says each reason in words, and the engine draws the fact as that
reason. An operation whose binding the scenario read does not publish keeps its
place in the circuit, with its port and provider drawn unread.

The run's route and lights are the engine's: each view's trace in `views.json`,
walked by `traceOf` on the drawing shown and lit by `lightsOf`, which the
circuit block draws as the dot, the route behind it and each part's light. The
run is the runs document's, built from the open run's evidence (completed,
failed or running). The run clock drives the drawing's clock. Under the circuit
contract, the trace marks each step of each execution: where it stands on the route,
lit as current, and when it ran on the run clock (`from`, `to`), with when the
route returns. The run clock names the mark the dot is bound for:
- in a replay, the deepest step under way, by the marks alone (`markAt`);
- for a running run, where its route ends;
- for an ended run, the whole route.

The marks are timed from the console's evidence model (`timingOf`,
`estateTiming`). A run still going is timed by no run clock, so its marks carry
null spans. The dot travels there along the
route at the view's speed (in a replay, at least the replay's rate), lighting
each part as it passes and leaving the route behind it lit, then waits. A mark
further than the view's `catch` seconds at that speed is reached within `catch`,
so a live run whose records arrive late catches up without jumping. A running
run's route grows as its records arrive. Each time it is drawn again, the dot keeps
its distance along the route and travels on to the new end (`routeLength`). Never
carry the dot's clock across the redraw: a route its view's speed covers within a
second is drawn over a second, so one clock second is a different distance in
each drawing (the estate's speed covers every route that way), and the dot would
jump to the new end. A seek, or a
mark behind the dot, places it at once. A run, look or capability newly drawn
starts the dot where its route starts. An ended run opened without a replay
stands whole. Never freeze the drawing at a mark in place of this travel: step 3
did, and the trace stopped moving through the circuit. The circuit draws the open
scenario. A scenario that returned while its run goes on (a looping capability's
root after `LOOP`) is drawn returned, and the strip and the Runs level keep the
run's own state. In the estate look, until the run's circuits are available at
the clock's position, the declaration stands alone. Only mapped scene identities
are evidence: a navigation link on a legend or result caption is not.

The route and the dot join the parts and never cross them. The circuit block
cuts every part's box (each node's hit shape) from both through its route mask,
so the route meets each operation, port, provider, slot and binding at its edge
and no part's words are drawn over. A wire drawn over parts it does not join (an
estate chip's pin, rising over its blueprint's plates) carries `cut` and passes
beneath them the same way. Every animation keeps the drawing's one clock: a
nested `svg` (an estate chip's blueprint) has a clock of its own, so a chip's
appearance animates on a group around it, and the run clock pauses and places
every nested clock with the drawing's. A chip's status word changes in place
when its execution moves on; only a new execution redraws the estate. The
desktop check holds both: `observeCircuit` reports any animation off the
drawing's clock and whether the route, the dot and every part are cut.

The run strip always offers both ways to start a run. **Run this capability**
opens the Given level, or a separate input step when the circuit is unavailable,
with the first editable field focused. The objective composer beside it admits
the universal capability and follows that run in its Runs level. Keep both
visible on every capability, never inside a level the user must find first.
The run strip, the Runs level and the estate home are the console's pages
(`pages/run-strip.json`, `runs.json`, `estate.json`) over the player, runs and
run list documents, with their keyed words in `console.json` `runs`
([run surfaces design](../../run-surfaces-design-2026-12-03/README.md)). The strip
is mounted before any read. The pages stand in persistent hosts the lens shows at
their levels. Each surface redraws only when its document changes, patching the
mounted nodes so focus and typing survive. A surface that cannot be drawn says so
in place. Every control that cannot act is disabled and says why (`runs.why`).

The run strip replays the latest run in place. Pause, step, seek, speed (the flow
policy's `replayRates`, by name) and return to live keep the clock across looks
and levels. A run is running until the run's own end arrives, even after its
scenario returns: a looping capability such as `request-capability-from-objective-v3`
returns `LOOP` early and goes on. A running run shows its clock so far, and
Replay, Step and seek wait for its end. The Runs level shows the run's facts,
what it was asked and answered, the providers it called, the executions in the
run, where its time went and the testimony counts. *Download evidence* carries the
raw testimony lists. *Export estate playback* saves an ended run's estate playback with every
source it is drawn from, tied out rule by rule, findings and all
([estate playback export](../../estate-playback-export/README.md)); a finding is a
place where the playback, the capability documents, the scenario blueprints and the
run evidence part. A fact not yet known is left out rather than drawn empty. An
execution tile opens its own console scoped to the child's execution in the same
run (`child=<rootExecutionId>`), and its lens links back to the invoking capability.
Copied child links retain the execution identity. If its graph is missing, the
console holds the child evidence and says so. A child's execution ends when its
scenario returns. Duration and API output describe the owning run.

The estate look is the only estate observability surface. With a run in view it
draws that run as the design's estate: one chip per capability the run executed,
including children and grandchildren, with an arrow from each invoking operation
to the execution it called. Each chip is drawn from the scenarios its execution
ran, read on demand with GET. An execution whose scenario cannot be read, or
whose invoking operation is absent from the published scenarios, is named in the
circuit level's notes rather than drawn. Replay draws executions as the run
admitted them; a finished replay draws the whole run. Without a run, the look
shows the capability's declaration. The former Estate workspace (`/circuit/estate`)
and its flight screens are retired.

The canvas stands whole in the window. Every circuit is held to the room left
below the canvas's top and above the status line, which stays at the window's
foot (`--cm-room`, measured by `console-camera.js`, never under 320px). The
estate's canvas is that tall. The scenario circuit blueprint is drawn at its one
scale (`views.json` wide `scale`) at most, and smaller where the window is narrower,
so it never scrolls across. Fitted, the estate takes in everything drawn for each
chip shown so far (its chip, its pins and the calls into it) with the view's
margin, and the whole drawing once every chip is shown (`traceOf`).

The wide and estate looks declare a camera (`views.json` `camera`: least and most
zoom, a control's step, the wheel's rate and an arrow key's pan). The camera block
(`blocks/camera.json`) draws zoom out, the zoom, zoom in and **Fit** beneath the
canvas. Ctrl (or ⌘) with the wheel, or a pinch, zooms about the pointer. The wheel
alone scrolls the page, so a page that the canvas fills still scrolls. A drag pans,
from a part's link too, and opens nothing. On the focused canvas or its controls,
`+` and `-` zoom, the arrows pan and `0` fits. Once moved, the camera holds across
every redraw of the same circuit, a replay's included, and sets the estate's own
fit aside. **Fit** gives the fit back and brings the whole canvas into view. A look,
capability, child or run newly drawn opens fitted. A control that cannot act is
disabled and says why.

Every look, the estate home's included, offers **Full screen** last in the camera
block, and alone where the look holds no camera. It puts the stage (`#cm-stage`:
the canvas and its controls) on the whole screen, and every circuit is held to the
screen's room. It waits for no drawing, so the estate home can stand on a screen
before its first run arrives. The control, `F` on the canvas or its controls, or
Esc returns the canvas to the console. The desktop hands Esc to the page, so the
console handles it there. A part opened from the canvas on the screen returns it
to the console first, so its level opens in view beneath the circuit. A link that
opens another circuit keeps the screen. A window that does not allow full screen,
or refuses it, disables the control, which says why. The desktop's console frames
carry `allow="fullscreen"`, and the desktop permits a user-initiated fullscreen
from its own origin only (`desktop/src/permissions.mjs`).

Explorer opens with no capability selected and none preselected. That console is
the estate home. It follows every run the live channel carries, of any capability
and any client, and draws one of them in the estate look:
- The run the user chose, while they hold it.
- Otherwise the newest running run, kept until that run ends. A run that starts
  meanwhile is listed under **Also running now** (the run list's `running`) and
  is never switched to.
- With nothing running, the run that ended last.

The home follows only runs it holds whole. A run whose records the channel cannot
tell apart from another's (`ambiguous`, from overlapping starts with no run ID) is
listed and never followed. The home reads its run through the root chip's first
scenario read, as that capability's console holds the run. The drawing names
that run (`run`), so under the circuit contract it carries the run's trace and
lights. The dot travels the route as records arrive, and once the run ends,
`estateTiming` times its marks. Each drawing shown is checked against the
circuit contract's `drawing` at runtime. If it departs, the circuit level's
notes say how, and a route the engine refuses is said in place
(`circuit-route-unavailable`).

The run strip and the status line say how far behind the live channel delivers.
The lag runs from the newest record's `receivedAt` to its arrival here (player
`observer.lag`). Past `runs.lag.late` seconds the channel is shown behind. A
replay the page asked for is not counted. A run that appears late while the
channel shows behind is late because of the channel, not the console. Measure the
channel before you change the console.

Its lens lists **Runs across the estate**: the runs the live
channel has carried since the page opened, merged with the caller's runs the
identity database retains, newest first (`GET /workspace/retained-runs`, which
the API host answers from `GET /sfx/v1/retained-runs`, 50 at a time; **Show
earlier runs** reads the next page). A failed list read is said in the note,
never shown as an empty list. Each row opens its run on the capability the run
executed: an ended run replays, a live run is followed, and a retained run that
never completed opens as it was kept. A run the page holds replays from the
records it received. Any other
run is read by its ID through the API host. Entering a run ID alone opens it on
the capability its retained record names (`GET /workspace/retained-runs/{id}`).
A capability's Runs level lists the same runs, filtered to that capability,
and reads only that capability's retained runs, unless **All capabilities** is
chosen.

Panels whose controllers address elements by id stay connected in a hidden
dock. The lens moves them in at their level and returns them before it
rebuilds, keeping focus and selection.

The catalogue is the console's catalogue page (`data/pages/catalogue.json`)
drawn over the catalogue document the adapter builds from `GET /workspace/circuits`:
how many capabilities the read lists, every capability by group, and the health
counts and work queues said unread, since no read carries them. Its filter is a
page input: every word, in any order, against each item's returned text, and the
groups narrow to the matches. Comparison columns, caller lists and the reference
run itinerary also require published facts. Local proposals expire when the page
closes and confer no write authority. Opening a view never admits a run.

## The repair agent's dock

The console carries the repair agent's dock, as the capability maintenance design
rolls it out on every view (sfx-website `designs/capability-maintenance`, "The
repair agent, on every view"). The dock is the shell's panel `agent`, beside the
circuit. Live circuit hands it the console's own dock, and Experience hands it the
experience's (`live-watch.js` `dock(body)`).

- **Agent in the toolbar.** The console's toolbar (`data/pages/capability.json`)
  holds **Agent** beside the catalogue and the change set. It shows how many
  findings stand, and opens and closes the shell's dock as Agent in the shell's bar
  does. Before `console-dock.js` loads, the toolbar has no Agent.
- **Where it opens.** On a capability's page it opens on that capability's
  findings, each with its proved repair. On the catalogue page and the estate home
  it opens on *Repair across the estate*.
- **Its world.** It is the circuits the console has read: the open capability's
  document, and, with a run open, every capability the run executed. Each comes
  from its published scenario reads, as the estate look makes its chips
  (`maintenance.js` `circuits`). Opening the dock asks for the run's scenario reads
  the console doesn't hold yet. These are reads only, and the dock is drawn again
  as each one lands. With kept run `321bffd5`, that is the 15 circuits it executed.
- **Nothing of the dock is the console's own.** `experience-dock.js` (`worldOf`,
  `dockFor`) makes the world and lays the dock out state by state. The shared
  engine (`sej/js/`) finds, repairs and proves. The experience's blocks
  (`repair-dock`, then `dock-estate`) draw it in one scrolling column, inside an
  `.xp-surface` that wears the console's theme (`maintenance.css`, `cm-agent`).
- **No published read serves a feature spec yet.** So every circuit stays out of
  the world. The dock's head says so in the shared surface's words. Nothing is
  said to need no repair, and Agent counts nothing it did not check. Its tooltip
  says why.
- **Walking it admits nothing.** A link that moves the dock (open, written,
  estate, closed) moves it in place. An approval is the experience's own address
  for it: the capability's alignment page, or the run's page. Only the person's
  press there admits `author-capability`.

`console-dock.test.mjs` holds the dock to the kept evidence of both runs. It
checks four things:

- every circuit is said to be unread, and nothing is said to be clean;
- each state is the experience's own view data;
- over specs drafted from the kept circuits (test data), each repair is
  `repairOf`'s, each proof `proveRepair`'s, each rule's counts `repairPlanOf`'s
  and each card `patternOf`'s, and Agent counts them;
- each link moves the dock in place, or leads an approval to the experience.

The coverage captures `capability-maintenance/capability-dock` and
`capability-maintenance/catalogue-estate` (`tools/coverage/capture.mjs` surfaces
`console-capability` and `console-catalogue`) open run `321bffd5` the way its
kept evidence opens it, then press Agent in the console's toolbar.

## Check

From the platform root:

```sh
node --test live-circuit/circuit/console-contracts.test.mjs live-circuit/circuit/maintenance.test.mjs live-circuit/circuit/estate-runs.test.mjs live-circuit/circuit/run-surfaces.test.mjs
node --test live-circuit/circuit/console-camera.test.mjs live-circuit/circuit/estate-export.test.mjs live-circuit/circuit/console-dock.test.mjs
node live-circuit/circuit/verify-run-evidence.mjs
(cd desktop && pnpm run verify:maintenance)
```

The contract suite is shared by both apps. It requires the registry to list
every file in the console folder and the gateway to serve each. It holds every
contract to what the checker reads and every document to the contract it names,
and it confirms that the checker refuses a document missing a required member.
The console tests draw every retained scenario read in every view and run state
(completed, failed at a declared variant, stopped, running), hold what the engine
draws to the circuit contract, and require each step's mark to stand on a part
lit as current. Expected values come from the data, the contracts or the reads.
Keep capture scripts and example data out of the packages.

The desktop check drives the console in sandboxed Electron over retained API
evidence only: the retained scenario read and its observer capture. Every read
it did not retain answers unavailable, so it also checks that the console says
so. It covers the five looks, with the retained run's route, dot and lights read
from the page by `console-observe.mjs`, the step under way highlighted in replay,
the dot travelling the route as a replay plays (at four or more places while it
moves, with the parts it passed lit), replay controls, a component level restored on reload, the Runs level and the
catalogue page. It holds every look whole in the window above the status line, and
the scenario circuit blueprint whole in a narrow window with nothing to scroll across.
It drives the estate camera: zoom by button, by Ctrl and the wheel about the pointer,
by drag and keys, Fit, and the camera held across a replay's redraw. From the
shell's own frame it puts the canvas on the screen in every look and in the estate
home, by the control, `F` and Esc. There it holds the canvas filling the screen,
each circuit whole on it, and its controls. It checks that a part opened there
returns the canvas to the console with the part's level in view. It
also opens the estate home with no capability, lists the capture's runs of every
capability with a page of retained runs in the API host's list shape, reads the
next page, replays a run on its own capability, and opens a run by its ID alone.
It exports the retained run's estate playback, saved by the desktop as the console's
own file, and verifies the file again from its sources.
Neither check writes to the workspace. No check invents workspace data.

`run-surfaces.test.mjs` holds the run strip, run list, runs and export documents
to their contracts over the retained capture, in every state the strip passes
through. It requires words for every value a contract enumerates.

`console-camera.test.mjs` requires the camera of the wide and estate views and the
blueprint's scale, and holds the camera's zoom about a point, its bounds, the
wheel, the pan and the camera block's slots in the console's words. It requires
full screen in every look, last or alone, and leaving it in the same place. A
window that does not allow it, or refuses it, must say why.

`estate-export.test.mjs` holds the estate playback export over a retained live run
and its scenario reads ([evidence](../../estate-playback-export/evidence/ebf2933f/)):
- that the circuit contract times every mark and binds the dot by the marks;
- where each rule holds, and each finding the run gives;
- one changed source or layer per rule, which the rule must find.

Write such tests from the contract first, and keep them red until the contract,
the engine and the console align. Never assert a platform defect as expected. When console work changes what the estate draws,
export a live run and run `node live-circuit/circuit/verify-estate-export.mjs <file>`.
A new finding is a place where the playback departs from the evidence.

Retained evidence does not prove a live run. Before calling console or run-surface
work done, run the reference objective *Generate a financial performance report for AVGO* in the
desktop app on staging, signed in through the `sfx login` session. Follow it to
its end, replay it, and open the child it chose. Check the strip's states, the
Runs level, the route, dot and lights (`console-observe.mjs`), and the frame
timing. Record what was measured. The
[run surfaces design](../../run-surfaces-design-2026-12-03/README.md#live-verification-2026-12-03)
records the first such verification. Each such run writes to the estate through the
capabilities the objective invokes. Run it only when the work calls for it.

Inspect the console visually on staging, signed in through a visible browser,
or in the desktop app. `node live-circuit/circuit/verify-explorer.mjs <origin> <capabilityId>`
checks the console's sources and the details projection on any origin whose
workspace reads answer it. It only reads.
