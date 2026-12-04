# Run surfaces design: the run strip, the Runs level and the estate home

**Dated record, 2026-12-03: designed, approved by the owner, built and verified with live runs.** Both
clients draw these surfaces from the pages below (`run-surfaces.js`); the code panels they replaced
are removed. It is step 4 of the live-circuit implementation review: each surface was designed first,
as blocks and words under sfx-platform's contracts, and then built from that data. The
[live verification](#live-verification-2026-12-03) records two runs of the reference objective, and
[the trace fix](#the-trace-stopped-travelling-and-the-fix) a third. The [capability maintenance skill](../implementation-skills/capability-maintenance/README.md)
describes the console these surfaces belong to.

## What the design is

Each surface is a page of the console's own data, drawn by the block grammar the console already
uses, over a document held to its contract. No word, glyph, tone or state rule sits in code.

| Surface | Page | Blocks | Document and its contract | Built by |
|---|---|---|---|---|
| Run strip and objective composer | `pages/run-strip.json` | `run-strip`, `objective` | `contracts/player.schema.json` | `playerDocument`, from the client's own state; reads nothing |
| A capability's Runs level | `pages/runs.json` | `run-head`, `vitals`, `card`, `timeline`, `run-list` | `contracts/runs.schema.json` (the run's `report`), with the player and run list documents | `runReport` and `runsDocument`, from the run's evidence model and the API host's run and output reads |
| Estate home | `pages/estate.json` | `run-list`, `card` | `contracts/run-list.schema.json` | `runListDocument`, from the live channel and `GET /workspace/retained-runs` |

All files are under `live-circuit/circuit/console/`, and the adapters are in `console-documents.js`.
Every state a document gives (a mode, a run state, a reason a control cannot act, a dictation state,
what happened to an objective, why retained runs could not be listed, a report note, a span kind, a
step's state, an action) is a key into the new `runs` section of `data/console.json`. Each key there
holds its words, glyph, tone and what it says in full, as the console's `outcomes` and `unread`
already do. The page looks the key up, so a new state is a contract value and a `runs` entry, with
no code change. A fact no read carries is null in the document and named in its `unread`, and the
page says the reason in the console's own words (for example, *Not read yet*).

The contract suite holds every new block, page and document to its contract. The block and page
contracts now refuse a repeated record named `key`, `index`, `n`, `first` or `last`, because the
grammar sets those beside each record.

## The run strip

At the estate home as it opens: no capability, no run yet, and the live channel connecting.
*Run it* is disabled, and hovering or focusing it says *Open a capability first*. Every control that
cannot act says why, from `runs.why`.

![The run strip as the estate home opens](strip-opening.png)

Following the newest run the live channel carried, which the estate look draws whole. *Pause*,
*Step* and *Live* say why they cannot act: the clock is not playing, it is at the run's end, and the
console already follows the newest run.

![The run strip following the newest run](strip-following.png)

On a capability, with the run paused part-way. The track is the run's own clock. Each tick is one
of the capability's operations, placed where it started and coloured by its state (passed, under
way, failed or not reached). Each tick links to that operation's level, the gold line is the
clock, and a range input over the track keeps it usable from the keyboard.

![The run strip paused part-way through a run](strip-paused.png)

The strip keeps everything the current one has: both ways to start a run, the scenario choice
(shown only when a capability declares more than one), mode, Replay, Pause, Step, seek, speed,
Return to live, the live channel's state and the theme. Speed offers the replay rates the estate's
flow policy declares (`replayRates`), by their own names, and none where the policy declares none. It adds the held run as a chip that opens
its Runs level, and the run's steps on the track. The objective composer keeps its field, dictation
state, microphone, *Run* button and status line. A status names the run it started, or the API
host's refusal code.

## The Runs level

The run held, beneath the capability's circuit. It has these sections:

- its state, ID and capability;
- what limits the report;
- its facts as tiles;
- what it was asked and answered;
- each provider call, with a link to that provider's level;
- the executions in the run, where it invoked other capabilities;
- where its time went: phases above, operations and provider calls below, untimed intervals hatched, and the clock's place;
- each timed step, with a link to its level;
- the testimony counts;
- this capability's runs.

![The Runs level of request-capability-from-objective-v3](runs-level.png)

This render is truthful to its evidence. The capture has no run read beside it, so admission,
completion and evidence-kept read *Not read yet*. The run API retains no input, so *Asked* is *Not
published*. The capability's list says why the retained runs could not be listed, and offers to read
them again.

## The estate home

The newest run's estate, with the run strip following it:

![The estate home](estate-home.png)

Beneath the circuit are the runs across the estate, newest first by day. The list holds the live
channel's runs and the caller's 50 newest retained runs, and offers *Show earlier runs* because the
identity database holds more. Each row shows its time, state, capability, short ID, exit, where it
came from, and what opening it does (Replay, Follow, Show or Open). The catalogue card is the way to
the catalogue.

![Runs across the estate](estate-home-list.png)

## Evidence these renders use

Every value comes from retained API evidence. Nothing in them is typed:

- the observer captures and scenario reads in [`docs/replay-timing-fidelity/`](../replay-timing-fidelity/)
  and [`docs/ui-landing-acceptance/`](../ui-landing-acceptance/). They supply the run, its report
  and the live rows.
- the caller's retained run list, read once with `GET /sfx/v1/retained-runs?limit=50` (`retained-run-list.v1`)
  from the staging API host on 2026-12-03 through the `sfx login` session. It supplies the 50 retained rows.

The adapters built each document in Node from that evidence. A scratch harness then drew the
pages in the desktop app's console (sandboxed Electron), in the run strip's and the lens's places,
beside the real circuit, and photographed them. The harness is not part of either client and was
not kept. It set only the client's own state:

- the clock paused at 58% of the run, to show a part-way state;
- the policy's `normal` rate selected, which is today's default;
- signed in;
- dictation ready.

## What it replaced, and what it leaves out

| Before (code) | In the design |
|---|---|
| The run strip's start and playback groups (`explorer-shell.js consoleSlots`) | `run-strip` and `objective` |
| Observer panel (connection, run, flow basis) | The strip's mode, its held run and the live channel's state |
| Last run (`run-context.js report`) | `run-head`, the run's facts, *Asked and answered*, the providers it called |
| Where its time went and Execution steps (`timing`) | `timeline` |
| Capabilities it invoked | The executions in the run, as tiles |
| Runs across the estate (`renderRuns`) | `run-list`, on the Runs level and the estate home |
| Verification and testimony (`circuit-runtime.js` inventory) | The testimony counts |

**The owner's decisions** (approved 2026-12-03 as recommended):

1. **Testimony detail.** The current panel opens raw JSON lists: every cell and edge testimony, the
   unmatched and rejected testimony, the mapping and navigation findings, and the replay clock
   arithmetic. The page shows only their counts, and *Download evidence* carries the lists
   (`sfx-run-evidence-export.v1`). A list worth reading on the page can get its own block afterwards.
2. **Objective run panel.** The requested capabilities and the spoken summary player that follow
   an objective run on the universal capability are not designed yet. The strip's objective status
   covers admission and following. This panel is designed next, as its own block; until then it
   stays in code.
3. **Exchange timing.** A provider call whose exchange the records do not time apart from its
   operation now says so, instead of *Not captured*.
4. **Component panels.** The Observe input form (the Given level), Captured evidence and
   Declaration belong to component levels, not the Runs level, so they are outside this step.

## As built

- `pages/run-strip.json` is mounted in the strip's landmark before any read, and the `runs` and
  `estate` pages in persistent page hosts the lens shows at their levels (`run-surfaces.js`).
- One delegated handler acts on the `data-strip-*`, `data-objective-*`, `data-run-*` and
  `data-run-list-*` attributes the blocks carry. Each surface redraws from a fresh document only when
  its document changes, and the redraw patches the mounted nodes in place, keeping focus and typing.
- The strip and dock panels are gone from `explorer-shell.js`, and `run-context.js` keeps only the
  run snapshot and the component evidence panel.
- A strip or page that cannot be drawn says so where it stands; the circuit and the run clock go on.
- `run-surfaces.test.mjs` holds the documents to their contracts over retained evidence. The desktop
  check reads what each page shows against the console's words.

Three rules came from the live runs below:

- **A run ends when the run ends.** `request-capability-from-objective-v3` loops. Its scenario
  returns `LOOP` about 6.5 s into a run, and the run then goes on for about 20 s through the turn and
  finish scenarios and the capabilities they invoke. The strip and the Runs level now say *running*
  until the run's own end arrives. An execution the run reached, opened as a child, still ends when
  its scenario returns.
- **A run still going shows its clock so far.** The strip's track grows with the run, and Replay,
  Step and seek say *running* until it ends. The report notes a held replay only for an ended run.
- **A fact not yet known is left out, not drawn empty.** *Took* appears once the run has a duration.
  A record in a list slot may carry `when` or `unless`, as a block instance does
  (`workspace.schema.json` `records`).

## Live verification, 2026-12-03

Two runs of the objective *What's MSFT market price today?* were admitted through the strip's
objective composer, in the desktop app on the staging API host, signed in through the `sfx login`
session. A scratch harness drove the app and read the circuit with `observeCircuit`. It admitted
nothing else and wrote nothing else.

| | Run f27b10f9 (before the fixes) | Run 38f926d3 (after) |
|---|---|---|
| Admitted, ended (API host) | 23:08:04.9Z, 23:08:31.3Z | 23:17:17.7Z, 23:17:38.0Z |
| Strip while it ran | *completed* at the root's `LOOP`, about 15 s before the run ended; no clock | *running* with its clock so far, until the run's end |
| After it ended | Not observed; the harness stopped watching while the run went on | *completed*, *20.3 s of 20.3 s*, Replay enabled |
| Runs level | *Took* empty; *Replay held* for a run still going | *Took 20.283 s*; 11 executions, each opening its child |
| Replay at the policy's `normal` rate | Not reached | 20.4 s of clock in 20.5 s of wall time, ended in place |
| Child opened from its tile | `ask-system-one` drawn, dot placed | `resolve-equity-market-price-evidence-v2` drawn complete, 20.283 s |
| Route and dot cut from every part | Yes (23 of 23) | Yes |
| Frames while following, p50 / p95 / max | 16.7 / 16.8 / 50 ms | 16.7 / 16.8 / 50 ms; one 55 ms long task |
| Frames in replay | | 16.7 / 16.8 / 49.9 ms; no long task |
| Map blank while drawn | Never while following or replaying | Never while following or replaying |

The circuit's own drawing kept 60 frames a second throughout, and the map never lost its words
while a run was followed or replayed. Opening a child clears the map until the child's scenario read
returns (7.8 s in run 38f926d3).

The time a reader waits is the API host's. In run 38f926d3:
- admission took 4.2 s;
- the scenario reads took 5.2 to 7.7 s;
- the catalogue took 8.3 s;
- the details took 10.1 to 16.6 s;
- the run read took 1.7 to 5.1 s.

The kernel captured the first graph 6.0 s after admission. The run's event stream delivered its
first records to the console 8.5 s after that, and the run's exit 5.2 s after it happened. The
desktop host pipes the stream unbuffered, and the console applied each batch as it arrived.

Replaying the root shows its own scenario: the dot waits until the root's first operation, about
6 s in, passes through it, and rests at `LOOP` for the remaining 14 s. The work in between is in the
turn and finish scenarios and the executions they invoked, each opened from the strip's scenario
choice or the run's execution tiles.

## The trace stopped travelling, and the fix

After step 4 reached staging, the owner reported that the trace no longer travelled through the
circuit lighting each part as it connected.

**Cause.** Step 3 made the run clock place the dot. Its `place()` paused every SMIL clock in the
drawing and set it to the mark of the step under way, so the dot jumped from mark to mark, or stood
whole, and never travelled. The checks read the dot's place at each mark, not its travel, so none
failed. In the live runs above, "passes through it" was a jump.

**Fix** (`maintenance.js` `place`, `travel` and `clockAt`):
- The run clock still names the mark the dot is bound for. The dot now travels there along the
  route each frame, at the view's speed (in a replay, at least the replay's rate), lighting each
  part as it passes, then waits.
- A mark further than the view's `catch` time at that speed is reached within it. `catch` is a
  required field of each view's trace (`views.json`, 1 s in every view; `views.schema.json`).
- A seek, or a mark behind the dot, places it at once. A run, look or capability newly drawn starts
  the dot where its route starts. An ended run opened without a replay stands whole.
- A scenario that returned while its run goes on is drawn returned: the objective's root after
  `LOOP` no longer stays busy. The strip and the Runs level keep the run's own state.
- The objective composer's status said the chosen capability "opens as it starts", which nothing
  does. It now reads *Following run {run} on its circuit.*
- The desktop check samples a replay and fails unless the dot stands at four or more places on the
  route while it moves, with the parts it passed lit.

**Live run ebf2933f** (admitted 00:19:26Z on 2026-12-04, 18.671 s), driven as above, admitted
nothing else and wrote nothing else:
- *Following, wide look.* Admission took 2.5 s. The run's records reached the console about 10 s
  after admission, by which time the root had returned `LOOP`. The dot then travelled from the
  route's start through the input, operation and provider to `LOOP` in about a second, each part
  lit in turn.
- *Replay at the `normal` rate.* The dot waited at the route's start until the root's first
  operation, 7.1 s into the run clock. It travelled through the operation and provider to `LOOP`
  between 7.1 and 8.3 s (14 sampled states), and stood there until the clock ended at 18.8 s.
- *Estate look, replaying the same run from its retained reads* (reads only). The replay read its
  chips' scenarios for 4.7 s before its clock started, while the strip read *Replay 0 s*. From 7 s
  each chip's route travelled in turn as the run reached it, nine chips by 16.2 s, with every part
  it passed left lit.
- *Frames.* Following: p50 16.7 ms, p95 16.8 ms, max 50 ms. Replay: p50 16.7 ms, p95 16.8 ms,
  max 33.3 ms. No long task either way, and the map was never blank.
- Opening the chosen child (`resolve-equity-market-price-evidence-v2`) took 17.8 s, all of it the
  API host's reads.

Two behaviours remain as they were before step 3:
- The estate look draws the declaration alone until the kernel publishes the run's first graph,
  about 7 s in.
- A replay in the estate look does not say it is reading its chips before its clock starts.
