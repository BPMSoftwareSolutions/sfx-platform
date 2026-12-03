# Capability maintenance in Explorer

Implementation guide. The [product contract](../../sla/product-contract.md) governs.

Explorer is the capability console, in the browser and the desktop alike. No
legacy Explorer presentation runs beside it: no capability tree, side panes,
splitters, Paged/Linear switch, execution player or separate design preview.
Published scenario, details, run and observer reads drive the console directly.

The reference is the capability-maintenance design at website revision
`c055123e37198968cfceaf7c1b526812e5088efb`. Start with the circuit. Keep its
drawing mounted while a selection opens one level beneath it. Use the original
workspace blocks, view geometry, glyphs, emblems and style sheet. Keep links,
keyboard focus, the drill trail and sibling arrows usable in both clients.

The [draft contracts](contracts/) describe the reference inputs. Explorer
adapts the published reads in these modules:

| Module | Owns |
|---|---|
| `explorer-shell.js` | The mounted landmarks: console bar, run strip, circuit, lens, panel dock and status line |
| `console-scene.js` | The scene adapter: looks, levels and the evidence identity of each drawn part |
| `maintenance.js` | The console controller: levels, lights, lens bodies, child invocations, catalogue and change set |
| `circuit-runtime.js` | Headless observation: live receipts, replay clock, child scoping and declaration detail |
| `nested-execution.js` | Run projections: each execution in a run, the scenarios it ran, its invoking operation and the replay prefix |
| `run-context.js`, `observe-panel.js`, `objective-run.js` | Run evidence and Observe, shown in their levels, and the objective composer in the run strip |
| `estate-runs.mjs` | Run rows from the live channel and the caller's retained runs, merged newest first, and the capability a retained run names |

Only mapped scene identities receive lights. A navigation link on a legend or
result caption does not establish an evidence identity. `lightOf` in
`maintenance-model.mjs` maps the traversal (current, busy, phases, visited) to
the design's light classes. Each light also carries the traversal facts as data
attributes for acceptance evidence.

The run strip always offers both ways to start a run. **Run this capability**
opens the Given level, or a separate input step when the circuit is unavailable,
with the first editable field focused. The objective composer beside it admits
the universal capability and follows that run in its Runs level. The design
reference has no run entry, so the platform owns these controls. Keep them
visible on every capability, never inside a level the user must find first.

The run strip replays the latest run in place. Pause, step, speed and return to
live keep the clock across looks and levels. The Runs level shows the run lines,
report, timing, child invocations, history and testimony. A child invocation
opens its own console scoped to the child's execution in the same run
(`child=<rootExecutionId>`), and its lens links back to the invoking capability.
Copied child links retain the execution identity. If its graph is missing, the
console holds the child evidence. Duration and API output describe the owning run.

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

Explorer opens with no capability selected and none preselected. That console is
the estate home. It follows every run the live channel carries, of any capability
and any client, and draws the newest one, or the run the user chose, in the
estate look. Its lens lists **Runs across the estate**: the runs the live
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

The catalogue lists the returned capabilities. Its filter matches every word,
in any order, against each item's returned text. Full health queues, comparison
columns, caller lists and the reference run itinerary require corresponding
published facts. Keep missing facts explicit. Local proposals expire when
the page closes and confer no write authority. Opening a view never admits a run.

## Reproduce and compare

From the platform root, set WEB to a checkout of the reference revision.
Only the import and comparison tools need that source. Both packages use the
checked-in output. Keep capture scripts and example data out of the packages.

```sh
node tools/live-circuit/import-maintenance.mjs "$WEB"
node tools/live-circuit/console-parity.mjs "$WEB/designs/capability-maintenance"
node --test live-circuit/circuit/maintenance.test.mjs
node live-circuit/circuit/verify-run-evidence.mjs
(cd desktop && pnpm run verify:maintenance)
```

The comparison checks the projected drawings and component objects against
both original reports, including timing and popups. It does not compare pixels.
The desktop check drives the console in sandboxed Electron over retained API
evidence only: the retained scenario read and its observer capture. Every read
it did not retain answers unavailable, so it also checks that the console says
so. It covers the five looks, the retained run’s lights across those looks,
replay controls, a component level restored on reload and the Runs level. It
also opens the estate home with no capability, lists the capture's runs of every
capability with a page of retained runs in the API host's list shape, reads the
next page, replays a run on its own capability, and opens a run by its ID alone.
Neither check writes to the workspace. No check invents workspace data.

Inspect the console visually on staging, signed in through a visible browser,
or in the desktop app. `node live-circuit/circuit/verify-explorer.mjs <origin> <capabilityId>`
checks the console's sources and the details projection on any origin whose
workspace reads answer it. It only reads.
