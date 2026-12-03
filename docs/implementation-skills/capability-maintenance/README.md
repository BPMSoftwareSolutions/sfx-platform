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
| `run-context.js`, `observe-panel.js`, `objective-run.js` | Run evidence and Observe, shown in their levels, and the objective composer in the run strip |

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
When history is unavailable, enter a known run ID in Runs to read its evidence.
Copied child links retain the execution identity. If its graph is missing, the
console holds the child evidence. Duration and API output describe the owning run.

The Estate drawing in a scenario covers its declaration. The separate live
Estate workspace owns the interval selection and shows observed topology.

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
The desktop check drives the console in sandboxed Electron: the five looks, the
retained run’s lights across those looks, replay controls, a component level
restored on reload and the Runs level. A separate synthetic stream exercises
repeated child calls, parent navigation and missing graphs. Neither check writes
to the workspace.

For visual inspection, run the loopback server:

```sh
node tools/live-circuit/maintenance-preview.mjs [port]
```

With that server running, check the mounted console and its published details route
using `node live-circuit/circuit/verify-explorer.mjs http://127.0.0.1:43821 request-capability-from-objective-v3`.

The server provides Explorer with a retained scenario and synthetic navigation, and
replays that scenario's retained observer capture on `/events`. Observe,
inspection and writes are unavailable there.
