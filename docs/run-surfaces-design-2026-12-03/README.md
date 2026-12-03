# Run surfaces design: the run strip, the Runs level and the estate home

**Proposal, 2026-12-03, for the owner's approval.** This is not current behavior. The clients still
draw these surfaces in code (`explorer-shell.js`, `run-context.js`, `maintenance.js`) until the
design is approved and built. It is step 4 of the live-circuit implementation review: each surface
is designed first, as blocks and words under sfx-platform's contracts, and then built from that
data. The [capability maintenance skill](../implementation-skills/capability-maintenance/README.md)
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

## What it replaces, and what it leaves out

| Today (code) | In the design |
|---|---|
| The run strip's start and playback groups (`explorer-shell.js consoleSlots`) | `run-strip` and `objective` |
| Observer panel (connection, run, flow basis) | The strip's mode, its held run and the live channel's state |
| Last run (`run-context.js report`) | `run-head`, the run's facts, *Asked and answered*, the providers it called |
| Where its time went and Execution steps (`timing`) | `timeline` |
| Capabilities it invoked | The executions in the run, as tiles |
| Runs across the estate (`renderRuns`) | `run-list`, on the Runs level and the estate home |
| Verification and testimony (`circuit-runtime.js` inventory) | The testimony counts |

**For the owner's decision:**

1. **Testimony detail.** The current panel opens raw JSON lists: every cell and edge testimony, the
   unmatched and rejected testimony, the mapping and navigation findings, and the replay clock
   arithmetic. The design shows only their counts. My recommendation is that *Download evidence*
   carries the lists. A list worth reading on the page can get its own block afterwards.
2. **Objective run panel.** The requested capabilities and the spoken summary player that follow
   an objective run on the universal capability are not designed yet. The strip's objective status
   covers admission and following. I would design this panel next, as its own block.
3. **Exchange timing.** A provider call whose exchange the records do not time apart from its
   operation now says so, instead of *Not captured*.
4. **Component panels.** The Observe input form (the Given level), Captured evidence and
   Declaration belong to component levels, not the Runs level, so they are outside this step.

## After approval

Building it means:

- mounting `pages/run-strip.json` in the strip's landmark before any read, and the `runs` and
  `estate` pages in the lens at their levels;
- each controller acting on the `data-strip-*`, `data-objective-*`, `data-run-*` and
  `data-run-list-*` attributes the blocks carry, and redrawing from a fresh document when its state
  changes;
- removing the strip and dock panels from `explorer-shell.js` and the DOM building from
  `run-context.js`;
- holding both clients to the pages through the desktop check, by reading what the page shows
  rather than typed words.
