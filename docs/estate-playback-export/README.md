# Estate playback export, 2026-12-03

The Runs level's **Export estate playback** action saves one JSON file for an ended run:

- the sources the estate look draws that run from;
- the four layers the console derives from those sources;
- the tie-out, which holds the layers against each other rule by rule.

The tie-out validates how a playback aligns with live run evidence across four layers:
- the UI playback (the estate circuit, its topology, trace, lights and timing);
- the capability documents;
- the scenario circuit blueprints;
- the evidence run events.

It covers the root execution and every nested one. A finding names the rule, the layer and the
place where the layers part. `verify-estate-export.mjs` repeats all of this offline from the
file alone.

This is a dated record of the design as built and verified on 2026-12-03. It was amended on
2026-12-04, when the circuit contract was changed to time the route's marks on the run clock
([below](#the-circuit-contract-times-the-route-2026-12-04)). The governing documents in
[`docs/sla/`](../sla/README.md) are unchanged by it.

## The export

Format `sfx-estate-playback-export.v2`, held to
[`contracts/estate-export.schema.json`](../../live-circuit/circuit/console/contracts/estate-export.schema.json)
in the console's registry. A `v1` file fails `export-contract` and `export-reproduces`. To check a
run exported as `v1`, export it again: the sources are the same in both formats.

| Member | Holds |
| --- | --- |
| `exported` | When it was exported and by which module |
| `run` | The run's ID, root capability, namespace, state, record count and execution count |
| `sources` | `run`: the API host's run read, or null. `records`: the run's records as the console holds them, without the raw API envelope. `scenarios`: every scenario read the run's executions ran, each with its capability, scenario, namespace and snapshot, with slide images left out |
| `layers` | `evidence`, `scenarios`, `capabilities` and `playback`, each derived from `sources` alone |
| `tieOut` | Each rule with its layers and how many places it checked, every finding, and `tiedOut` |

The layers are derived by the console's own code, so the export checks what the console draws:

- **Evidence**: one entry per execution, root first, in admission order. Each holds:
  - its parent and depth;
  - its invocation: the invoking cell and cell execution, that operation's step in the parent and
    the span it ran;
  - when it was admitted and when it returned on the run clock;
  - its returned outcome;
  - the scenarios it ran;
  - each operation step it ran (from, to, failed);
  - its testimony: how much binds to its own cell, how much through a parent cell, and how much
    is unbound or unplanned.

  The layer also holds the run clock, replicated from `onRunClock`: its start, its length and
  whether it covers the whole run or only part of it.
- **Scenarios**: one blueprint per scenario read: its namespace, operation nodes in order, input
  and output contracts, and declared outcome variants.
- **Capabilities**: one capability document per capability, built from its scenario reads as the
  estate chips draw them (`scenarioConsole`), with its operation nodes.
- **Playback**: the estate drawing exactly as `estateDrawing` and `traceOf` produce it, with the
  run-clock timing the console gives it (`estateTiming` in `console-scene.js`). It also carries:
  - the cards in the order the run reached them;
  - the executions and the calls between them;
  - the route, under the circuit contract:
    - a mark for each step of each execution;
    - each mark's span on the run clock (`from`, `to`);
    - when the route returns (`returned`);
  - each light's final state;
  - each chip's status;
  - the replay clock.

  The export holds no placement of its own. The route's marks alone fix where a run clock puts
  the dot (`markAt` in `console-layout.js`), so the tie-out holds the marks against the evidence.
  It never re-runs the console's replay.

  Playback is null where the estate cannot be drawn: a read is missing, an execution is unplaced,
  or there is no root read.

## The tie-out

20 rules, each with a stable ID, its words in `console.json` `runs['tie-out'].rules` and its
layers. The tolerance is 1 ms, because admissions are stamped to the millisecond and a child's
admission can appear 1 ms before its invoking cell starts.

| Rule | Layers | Holds |
| --- | --- | --- |
| `export-contract` | export | The export is held to its contract; each problem is its own finding, at its JSON path |
| `export-reproduces` | export | Each layer, derived again from the sources alone, is the one the export carries |
| `evidence-run` | evidence | The run started and ended, is not ambiguous, is the run the run read names, has a graph for every execution, and every execution returned |
| `evidence-timing` | evidence | Each execution returns after its admission, within the run clock; each step falls within its execution; each child falls within the operation that invoked it |
| `scenario-reads` | evidence, scenario | Every scenario each execution ran has a read of its capability and namespace, at its own snapshot |
| `testimony-bound` | evidence, scenario | Every testimony is of a planned cell that the reads bind, directly or through its nearest parent cell |
| `invocation-bound` | evidence, scenario | Every invocation's cell ties to an operation of its parent's reads |
| `outcome-declared` | evidence, scenario | Every returned outcome is a variant declared by the last scenario that execution ran |
| `capability-contract` | capability | Every capability document holds to `capability.schema.json` |
| `capability-operations` | scenario, capability | A document's operations are its reads' operation nodes, in order and by name |
| `capability-boundary` | scenario, capability | The input contract is the first read's; the outcome contract and variants are the last read's |
| `playback-contract` | playback | The drawing holds to the circuit contract's drawing, and carries a route |
| `playback-cards` | evidence, capability, playback | One card per capability, in the order the run first reached it, each with its operations in order |
| `playback-executions` | evidence, capability, playback | The drawn executions are the evidence's, in admission order, with their operations and calls |
| `route-order` | evidence, playback | The route marks each step of each execution once, in the order the evidence started them, the root's marks keyed `root` |
| `route-timing` | evidence, playback | Each mark spans the run clock as its step ran in the evidence, within the tolerance; there are no other marks |
| `lights-evidence` | evidence, capability, playback | At the run's end each operation is lit done, failed or neither, as its executions ran it |
| `statuses-evidence` | evidence, playback | Each chip's status is the phase its latest execution reached |
| `playback-clock` | evidence, playback | The replay clock spans the run clock; the estate's timed span runs from the first admission to the last return; the route returns when the root returned |
| `playback-placement` | evidence, playback | At the midpoint of each step the run ran, the route's marks (`markAt`) bind the dot to a step under way then, with no step under way in a deeper execution |

Findings are said in the console's words with `{value}` placeholders. A `[segment]` is said only
where the finding holds every value it names.

## Using it

- **Console.** *Export estate playback* is on the Runs level's run head, beside *Download
  evidence*. Like every control, it says why it cannot act:
  - `no-run`: no run is held;
  - `ends-first`: the run is still going;
  - `no-estate`: the records hold no complete, unambiguous execution graph.

  Exporting reads every scenario the run's executions ran through the console's own GET reads,
  then saves `estate-playback-<run id 8>.json`. It saves the file whether or not the layers tie
  out, and says how many findings it found across how many rules. It admits no run and writes
  nothing to the workspace.
- **Desktop.** The desktop app saves a file the console makes (a blob of its own origin) through
  the native save dialog, and refuses every other download (`savesDownload` in
  `desktop/src/permissions.mjs`). The Explorer frames are sandboxed with `allow-downloads` added.
  `SFX_DESKTOP_DOWNLOADS` names a folder that takes the file without the dialog; the checks use
  it. Before this change the desktop cancelled every download and the frame forbade them, so
  *Download evidence* saved nothing in the desktop app.
- **Offline.**

  ```sh
  node live-circuit/circuit/verify-estate-export.mjs <export.json>
  ```

  It prints each rule's count and every finding. It exits 0 when the export reproduces and ties
  out, 1 when it reproduces with findings, and 2 when it does not reproduce, departs from its
  contract, or cannot be read. It reads no API.

An export carries the run's records as the API host published them. These include provider
response headers that the testimony holds. Check an export before committing it to a repository.

## Tests

- `live-circuit/circuit/estate-export.test.mjs` drives the design over retained evidence (31 tests):
  - The circuit contract refuses a mark without its run-clock span, and a route without its return.
    The engine's estate holds the contract.
  - Every step the run ran is a mark, timed as the evidence times it.
  - A run clock binds the dot by the marks alone, to the deepest step under way.
  - A run still going is timed by no run clock.
  - Every rule checks something on the retained run, and only `outcome-declared`, the estate
    owner's, finds anything.
  - An export verifies again, with the same tie-out it records.
  - A legacy run with no root execution ID exports within its contract.
  - Every finding is said in the console's words.
  - One mutation per rule changes a source or a layer and asserts that the rule finds it.
- `run-surfaces.test.mjs` holds when the action is blocked.
- `desktop/test/verify.mjs` holds the desktop's download policy.
- The desktop console check (`pnpm run verify:maintenance`) exports the retained capture's run in
  sandboxed Electron, checks that the saved file verifies again from its sources, and checks that
  the shell's frame allows downloads and nothing more. It writes nothing to the workspace.

## Retained evidence

`evidence/ebf2933f/` is run `ebf2933f-8545-4190-b881-f1e77325709c` of the objective *What's MSFT
market price today?* on staging, read through the `sfx login` session with published GET reads
only. It holds:

- `run.json`: the run read;
- `events.json`: the decoded run events;
- `reads.json`: an index of the scenario reads;
- `scenarios/`: the 10 raw scenario read bodies, one per capability and scenario its 12
  executions ran.

The tests build the console's records with `apiRecord`, and its reads with the client's own
workspace adapter, exactly as both clients receive them.

One third-party value is redacted: a Cloudflare `__cf_bm` bot-management cookie in a provider
response header that the testimony records. It occurs twice and is replaced by
`__cf_bm=[redacted]`. A scan found no credential values: only binding references and header names.

## Findings, 2026-12-03

### Run ebf2933f

The live export matches the retained one: 101 findings across 3 of the 19 rules. The other 16
rules hold everywhere they check:
- 437 testimonies bind;
- 87 steps keep their route order;
- 66 operations are lit as they ran;
- 133 timing checks hold.

Findings 1 and 2 were resolved on 2026-12-04
([below](#the-circuit-contract-times-the-route-2026-12-04)). Finding 3 is the estate owner's and
stands.

1. **The estate replay runs the dot ahead of the evidence** (`playback-placement`, 86 of 87
   instants).
   - **What happens.** In replay, the estate places the dot at the open capability's own step
     (`stepOf` over the root's traversal). Once the root's base scenario returns `LOOP`, 7.15 s
     into an 18.7 s run, the traversal is terminal and `placeOf` sends the dot to the route's end.
     It stays there while the root's `-turn` and `-finish` scenarios and all eleven nested
     executions run.
   - **What only holds.** Only the root's first step binds where the evidence says.
   - **Platform defect.** This is in `maintenance.js` `place` and `console-layout.js` `placeOf`.
   - **Proposed fix.** Bind the dot to the deepest execution step under way at the clock, using
     the trace's per-execution, per-step marks and the evidence's step spans. The placement test
     already shows that doing so clears the findings.
2. **Nested chips link without a look and level** (`playback-contract`, 7 nodes).
   - **What happens.** `estateDrawing` links each nested chip head as `?cap=<capability>`. The
     circuit contract requires `?cap=…&look=…&at=…`.
   - **Effect.** The console follows the link anyway: `linkFor` defaults the look and level.
     But the drawing departs from its own contract. No earlier check held an estate drawn with
     nested chips to it.
   - **Fix.** Either complete the link in `console-layout.js` or widen the contract's `href`
     pattern for chip heads. This is a platform decision.
3. **Outcomes the scenarios do not declare** (`outcome-declared`, 8 of 12 executions). Each
   execution below returned an outcome its own scenario does not declare.

   | Capability | Returned | Its scenario declares |
   | --- | --- | --- |
   | `http-exchange` (×3) | `completed` | `EXCHANGED`, `HTTP_ERROR` |
   | `ask-model` | `MODEL_RESPONSE_OBTAINED` | `RETURNED` |
   | `skip-provider-exchange` (×2) | `skipped` | `RETURNED` |
   | `apply-declared-change` (×2) | `COMMITTED` | `RETURNED` |

   - **Ownership.** Declarations belong to the estate database, and returned outcomes come from
     the runtime kernel, so the platform cannot resolve these.
   - **Next step.** They are a request to the estate owner.

### The legacy capture

This is the capture in [`../replay-timing-fidelity/`](../replay-timing-fidelity/), which predates
root execution IDs. Its root execution's key is null, which exposed a defect in the export: its
findings named the execution `null`, which the first contract refused. The contract now allows a
null execution, and a test covers the case.

Its tie-out also finds:
- **The root never returned.** The root execution records no return.
- **Unplanned testimony.** 636 testimonies are of cells the blueprint does not bind.
- **The replay dot never leaves the start.** The trace marks carry a null key, which the circuit
  contract refuses. The console then looks for the marks under key `root`, matches none, and
  leaves the dot at the start: 11 of 11 placements are missed. Resolved on 2026-12-04: the root's
  marks are keyed `root` whatever its execution ID, and all 11 placements and route timings hold.

## Live verification, 2026-12-03

In the desktop app on staging, signed in through the `sfx login` session, run ebf2933f was opened
on its Runs level in the estate look and exported through the console's action.

- **Saved file.** `estate-playback-ebf2933f.json` was saved: 4.61 MB, 998 records, 12
  executions and 10 scenario reads.
- **Verification.** It verified again from its sources: it reproduces, and the tie-out it records
  is the one found again. The tie-out was identical to the retained export's.
- **Workspace traffic.** No request other than GET was made.
- **Timing.** 16.1 s passed from the click to the console saying the export was done.
  - The scenario reads took most of it: the API host answered them two at a time, about 3 s
    apart, from 15.6 s to 26.3 s. The cause is not established.
  - The derivation and tie-out took about 3 s in the renderer, against 2.5 s in Node.
- **Unrelated errors.** `/workspace/home` answered 501 twice as the app opened. This was already
  the case and is unrelated.

## The circuit contract times the route, 2026-12-04

### What was wrong

Run `38f926d3` of the objective, exported as `v1`, showed neon traces that appeared with no flow.
Its tie-out placed the dot wrongly at 87 of 87 instants:
- 85 at the route's end;
- 2 at the start.

The route ended when the root's base scenario returned `LOOP`, about 7 s in. The run's nested
executions went on for 11 s more, and each new chip appeared already lit.

The cause was in the circuit contract:
- **No run-clock times.** The trace marks said where each step sits on the route, as `t` on the
  dot's own clock. They did not say when the step ran on the run clock.
- **The binding rule was prose.** How the run clock binds the dot was only described, never held.
- **The check agreed with itself.** Nothing the contract carried could hold the placement to the
  evidence. The export checked placement by re-running the console's replay code, which could only
  agree with itself.

### The amendment

In `contracts/circuit.schema.json` (`$defs.drawing`, trace `marks`):
- **Each mark** has `from` and `to`: milliseconds on the run clock. Both are required and are null
  where no run clock times the run (it is still going) or the step has not completed.
- **The route** has `returned`: when the execution it is drawn for returned, on the same clock.
  It is required and null in the same cases.
- **Keys.** A mark's key is `root` for the execution the view is drawn for, whatever its
  execution ID. A called execution's mark uses that execution's run key.
- **The binding rule** (`markAt` in `console-layout.js`):
  - once the run clock reaches `returned`, the dot is at the route's end;
  - otherwise it is at the mark under way that started last. A call's steps start after its
    caller's step, so this is the deepest. Ties go to the later mark on the route.
  - between steps, it is at the last mark that started;
  - before the first step, it is at the route's start.

### How each part now uses it

- **Engine.** `traceOf` takes the run-clock timing. `estateTiming` (and `timingOf` for a single
  capability) builds it from the console's evidence model in `run-evidence.mjs`, the same model the
  run strip uses.
- **Console.** `maintenance.js` places the dot by `markAt` at the replay clock's position.
- **Export.** The export's evidence layer derives step spans independently, from testimony bound
  to the scenario reads. On `ebf2933f` the two derivations agree to within 0.1 ms, so
  `route-timing` cross-checks them.
- **Chip links.** Nested chips now link as `?cap=<capability>&look=estate&at=circuit`, which
  opens them where the console opened them before.

### Order of work

Tests first, from the contract. Run against the old code, seven tests failed, each for the
intended reason. Then the contract, the engine, the console and the export were changed until
the tests passed. Two corrections were made along the way:
- **Each missing field is refused in its own test.** The contract checker names a failing form by
  its first problem. A drawing missing all three fields therefore showed only the missing
  `returned`.
- **The placement rule was weaker than the contract.** It accepted any step under way, where the
  contract asks for the deepest. A mutation that kept the dot on the calling operation while its
  call ran exposed this. The rule now finds a mark when a step in a deeper execution is under way.

### Results

| Run | Before | After |
| --- | --- | --- |
| `ebf2933f` (retained) | 101 findings across 3 rules | 8 findings, all `outcome-declared` |
| `38f926d3` (exported again from the `v1` file's sources) | placement missed at 87 of 87 instants; 7 chip links depart from the contract | `route-timing` and `playback-placement` hold at all 87; chip links hold; `outcome-declared` 8 |
| Legacy capture | placement missed at 11 of 11 | 11 of 11 hold |

### Live verification

In the desktop app on staging, signed in through the `sfx login` session.

**Run `f1f00913`.** The objective *What's MSFT market price today?* was admitted once through the
objective composer, with one `POST /workspace/runs`, and followed to its end.
- **Clocks.** Its run clock is 20.7 s, and the root returned at 18.8 s on it.
- **Delivery.** The console saw the run running 12.2 s after submission and completed at 101.2 s.
  The run's end arrived about 80 s after the root returned. That wait was delivery, not the
  console.

**Estate replay.** The dot went through the chips in the order the calls ran:

> root → ask-system-one → http-exchange → ask-system-one → root → ask-model → http-exchange →
> ask-model → root → resolve-equity-market-price-evidence-v2 → http-exchange → resolve →
> skip-provider-exchange → resolve → skip → apply-declared-change → root

- **It never sat at the route's end while a step ran.**
- **Sampling missed the shortest executions.** `read-dsl-authoring-fingerprint` (13 ms) and the
  second `apply-declared-change` (154 ms) ran between two 100 ms samples.
- **Catch-up.** The view reaches a newly bound mark within its 1 s catch-up (`views.json` estate
  `trace.catch`). Every nested execution ran for under 1.3 s, so the dot spends most of the replay
  travelling to its next chip. Samples of a chip bound for 1.3 s or more:
  - On `f1f00913`, the dot was in it in 7 of 9. The other 2 were the dot returning from the
    154 ms `apply-declared-change` call, within its catch-up.
  - On `38f926d3`, it was in it in 11 of 11.
- **The replay waits for every chip's scenario reads before its clock starts**
  (`prepareReplay`). On a freshly opened run that took 11.4 s, which was the API host's reads.
- **Frame timing** over 1,170 frames of the replay:
  - p50 16.7 ms, p95 33.4 ms, p99 66.8 ms, max 383 ms;
  - 20 frames over 50 ms.

**Export.** Exported through the Runs level: 4.52 MB.
- It verified again from its sources: it reproduces, with the same tie-out.
- 19 of 20 rules hold. `outcome-declared` finds 8.
- The replay and the export made no request other than GET.

### Open observations

These are not contract departures.
- **The estate reflows as it grows in a replay.**
  - With three chips, `http-exchange` sits in row 2. With four, it moves to row 1, and the rows
    shift by 14 to 38 units as later chips arrive.
  - In 60 of 102 dot samples on `f1f00913`, the dot was in a chip that had not yet reached its
    final place.
  - The circuit contract does not say whether a chip keeps its place. The export carries only the
    final drawing, so the tie-out cannot see it.
- **Replay frames reach a p95 of 33 ms.** The earlier 16.8 ms p95 was measured following a run
  in the wide look, so the two do not compare directly.
- **`estateTiming` costs 56 to 91 ms per call in Node.** The console computes it once per run and
  chip state, and not at all for a run still going.
