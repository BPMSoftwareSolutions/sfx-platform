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

This is a dated record of the design as built and verified on 2026-12-03. The governing documents
in [`docs/sla/`](../sla/README.md) are unchanged by it.

## The export

Format `sfx-estate-playback-export.v1`, held to
[`contracts/estate-export.schema.json`](../../live-circuit/circuit/console/contracts/estate-export.schema.json)
in the console's registry.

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
- **Playback**: the estate drawing exactly as `estateDrawing` and `traceOf` produce it. It also
  carries:
  - the cards in the order the run reached them;
  - the executions and the calls between them;
  - the route and its marks, and each light's final state;
  - each chip's status;
  - the replay clock;
  - where the replay places the dot at the midpoint of every step the run ran, using the same
    `placeOf` and `stepOf` the console uses (now shared from `console-layout.js`).

  Playback is null where the estate cannot be drawn: a read is missing, an execution is unplaced,
  or there is no root read.

## The tie-out

19 rules, each with a stable ID, its words in `console.json` `runs['tie-out'].rules` and its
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
| `route-order` | evidence, playback | The route marks each step of each execution once, in the order the evidence started them |
| `lights-evidence` | evidence, capability, playback | At the run's end each operation is lit done, failed or neither, as its executions ran it |
| `statuses-evidence` | evidence, playback | Each chip's status is the phase its latest execution reached |
| `playback-clock` | evidence, playback | The replay clock spans the run clock; the estate's timed span runs from the first admission to the last return |
| `playback-placement` | evidence, playback | At each instant a step runs, the replay binds the dot to a step that is under way then |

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

- `live-circuit/circuit/estate-export.test.mjs` drives the design over retained evidence (27 tests):
  - Every rule checks something on the retained run, and each finding there is asserted exactly.
  - Fixing the placement clears its findings, and the changed layer is then found as not
    reproduced.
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
  leaves the dot at the start: 11 of 11 placements are missed.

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
