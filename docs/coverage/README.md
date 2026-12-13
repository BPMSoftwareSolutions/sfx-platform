# Scene and screen coverage

A current guide. Five integration plans were written for this repository in sfx-website at `5172b181`, each with a coverage map. They cover the shared SEJ engine, API catalogue maintenance, the coding agent, run analysis and the capability experience. The frontend kernel plan at `a4bee991` introduced the rule that every provider a circuit draws stands under its runtime kernel. Platform commit `aa0003fe` adopted the revised frontend kernel map from `b88a5391`.

A map lists every scene, chapter and beat of the plan's designs, the hooks each beat acts on, every screen and each capture it needs (client, theme and width), every declared panel of each surface, and every contract and stylesheet the plan adopts. A plan is done only when its gate exits 0.

```
docs/coverage/
  coverage.schema.json  evidence.schema.json   the contracts, taken from the design with .draft dropped
  <plan>.json                                  each plan's map, taken byte for byte from the design at its plan's pin
  <plan>.evidence.json                         its ledger, written by the gate and never by hand
.coverage/<plan>/                              screenshots, console logs, run logs and each tool's piece (gitignored)
tools/coverage/
  coverage.mjs                                 the gate: collects the pieces into the ledger and verifies it
  evidence.mjs                                 the recorder each tool writes its piece with
  coverage.test.mjs                            every map and ledger held to its contract, and the verifier's findings
```

Each map is kept exactly as the design generated it, `$schema` included, so its digest stays the one its plan names. `coverage.test.mjs` holds each digest.

## Writing evidence

A tool writes evidence only when it runs with `SFX_COVERAGE=<plan>`. It asks `recorder({ id, tool, client })` from `tools/coverage/evidence.mjs` for a recorder. With no plan named it gets `null` and records nothing. When the process exits, the recorder writes the run's log and its piece, `.coverage/<plan>/pieces/<id>.json`. The piece holds the run (its tool, client, times, log by SHA-256, and whether the process exited 0) and every item the run evidenced:

| Evidence | Written by |
|---|---|
| A beat replayed through the page's own step, held, and each hook the map names found on the screen the state before it draws | The plan's scene replay test |
| A capture: the screenshot, the console log with errors and warnings counted, and every run the page admitted | The capture tool |
| A panel: its handle working, the variable its size is read from, and whether any rule fixes its size | The capture tool, on the first capture of a screen that draws the panel |
| A design contract, held by every document registered to the platform contract it became | The page's contracts test |
| A design stylesheet, carried value for value | The page's stylesheet check |

Each plan's replays, run for its ledger:

| Plan | Its replays |
|---|---|
| `sej-engine` | `live-circuit/circuit/workbench/scenes.test.mjs`, over the circuit maintenance design's bundle at the pin (`docs/maintenance/design/workbench.json.gz`) |
| `api-catalogue-maintenance` | `live-circuit/circuit/api-catalogue/scenes.test.mjs` and `live-circuit/circuit/api-catalogue/lifecycle.test.mjs` |
| `coding-agent` | `live-circuit/circuit/agent/scenes.test.mjs` |
| `run-analysis` | `live-circuit/circuit/run-analysis/scenes.test.mjs` |
| `capability-experience` | None: the plan has no scenes, only screens reached at an address |
| `frontend-kernel` | `live-circuit/circuit/agent/frontend/scenes.test.mjs`, over the kept evidence (`docs/frontend-kernel/design/scenes.json.gz`) |

```
SFX_COVERAGE=api-catalogue-maintenance node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/api-catalogue/scenes.test.mjs live-circuit/circuit/api-catalogue/lifecycle.test.mjs
node --import ./tools/frontend-kernel/register.mjs tools/coverage/coverage.mjs api-catalogue-maintenance
```

A replay names each beat as the map does, `<design>/<scene>/<chapter>/<beat>`, and each hook as the design's act names it (`hooksOf`). Where the kept evidence names the page's own targets in place of the design's, as the coding agent's does, the replay's test holds that the kept acts line up with the map's hooks one to one. A replay stops at a scene's first act the page can't do: the beats after it have no evidence, and the gate says so.

## The gate

Run from the repository root with the SEJ resolver. It supplies retired library exports to the gate,
capture tools and tests. Set `NODE_OPTIONS=--import=./tools/frontend-kernel/register.mjs` for a session
or use `--import` for a single command.

```
node --import ./tools/frontend-kernel/register.mjs tools/coverage/coverage.mjs <plan>            collect the pieces and verify the ledger
node --import ./tools/frontend-kernel/register.mjs tools/coverage/coverage.mjs <plan> --verify   verify the committed ledger as it stands
```

The gate holds the ledger to `evidence.schema.json` and verifies it against the map, reading every file it names from `.coverage/<plan>/` and checking its digest. The verifier is the design's, taken as this repository's own. The gate prints each scene's beats held and screens captured, then each finding, then the totals, and exits 1 until the plan is complete:

- every beat held, with every hook it names found;
- every capture shot, its console clean, and nothing admitted;
- every panel evidenced on a capture of its surface: handle working, sized by its own variable, no fixed size;
- every adopted contract held, and every stylesheet carried;
- every run passed, and every file the one its digest names;
- nothing in the ledger that the map does not name.

The gate's last lines go into the plan's dated record. For the shared engine, that record is [Maintenance's](../maintenance/README.md).

## What remains

The five plans are done when all five gates exit 0. Nothing else counts as done: a beat that stops, a replay run that fails, or a capture,
panel, contract or stylesheet with no evidence is open work, never a departure. The platform's rules still govern *how* each is held: a
design's simulated act stands in for the backend only on the design's estate in a replay, and the live page admits it through the API or
draws its absence (as the API catalogue's step already does, `D.liveCatalogue`).

The gates at `93d8fa9`, 2026-12-12:

| Plan | Beats held | Captures | Panels | Contracts | Stylesheets | Replay runs failing |
|---|---|---|---|---|---|---|
| `sej-engine` | 335 of 431 | 0 of 482 | 0 of 8 | 0 of 10 | 0 of 1 | 1 |
| `api-catalogue-maintenance` | 799 of 799 | 0 of 682 | 0 of 22 | 0 of 19 | 0 of 2 | 0 |
| `coding-agent` | 258 of 281 | 0 of 304 | 0 of 4 | 0 of 9 | 0 of 1 | 1 |
| `run-analysis` | 61 of 119 | 0 of 142 | 0 of 9 | 0 of 7 | 0 of 1 | 1 |
| `capability-experience` | no scenes | 0 of 400 | 0 of 5 | 0 of 7 | 0 of 1 | no evidence yet |

The sixth plan, `frontend-kernel`, at its own gate on 2026-12-13, over the map of its third scene: complete. 54 of 54 beats held, 98 of 98 captures clean, 6 of 6
panels, 11 of 11 contracts and 1 of 1 stylesheet, and every provider drawn stands under its runtime kernel, wired once.

The work, in order. Each item is done when its plan's gate reports no finding of that kind.

1. **Every beat held, and every replay run passing.**
   - **Maintenance** (`sej-engine`, 96 beats in six scenes). On the design's estate the design's acts stand in for the backend; on the
     live page they are admitted through the API, or drawn as not available yet.
     - `agent` (44): the agent view.
     - `kernels` (17): the kernels the estate keeps. The design's estate keeps a Java kernel; the live page's are the runtime kernel's
       Node, Python and C#.
     - `sej` (19): Run it works the capability's own steps on the design's estate; on the live page it admits the run and reads its
       evidence.
     - `sweep` (12): a read class settles by the person's read where the sweep is the design's, and is settled already where it is the
       page's own.
     - `repair-estate` (2) and `source` (2): Submit sends the change set, approved repairs included, to `author-capability`, and the
       change set names the needs the backend must meet by declarations.
   - **Run analysis** (58 beats): the blocker, agent, ssms and portable scenes.
   - **The coding agent** (23 beats): the repair scene, and 21 beats whose hooks the page answers without a drawn control.
2. **Every adopted contract held** (52). `node tools/coverage/contracts.mjs <plan>` writes, for each design contract its map lists,
   the platform contract it became (`BECAME` names the page that keeps each design's), held when its page registers it, it uses only
   keywords `contract-check.js` knows, and every document any page registers to it holds it. The count of documents is recorded as
   it is: a contract whose documents the page makes as it runs says 0. Held: `sej-engine` 10 of 10 (the engine now registers its
   graph and sweep contracts), `api-catalogue-maintenance` 19 of 19 (spec-audit registered), `coding-agent` 9 of 9,
   `capability-experience` 7 of 7, `run-analysis` 6 of 7. Open: Run analysis has no scene contract of its own yet.
3. **Every stylesheet carried** (6). `node tools/coverage/styles.mjs <plan>` writes, for each design stylesheet its map lists, whether
   every declaration stands in the platform's stylesheets value for value, under the page's scope, in both themes. It reads the design's
   stylesheets kept at the pin (`docs/coverage/design/styles.json.gz`, each held to the map's digest) and passes over only what can
   style nothing the platform serves, each named: a class no code of the pages wearing it draws, the dock the shell places, and the
   design's scene player, cursor, index and review pages. A size along a declared panel's dragged edge is carried only as no fixed size
   of its own (the panel's variable sizes it). Where the platform draws a design's surface in another form, `style-translations.mjs`
   names the selector each rule stands as; it never excuses a value. Carried: `circuit.css` 3,867 of 3,867 and `catalogue.css`
   2,003 of 2,003. Open: `lifecycle.css` (the `#lc` overlay the platform draws as the Lifecycle view), `coding-agent.css`,
   `run-analysis.css` and `experience.css`.
4. **Every capture shot** (2,010), its console clean and nothing admitted. `tools/coverage/capture.mjs` opens two clients:
   - the web app: this checkout's image (`deploy/frontend/prepare.mjs`) behind its own gateway over local HTTPS, its session answered as
     verified;
   - the desktop in Electron, as `desktop/test/experience-desktop.mjs` does.

   The workspace is held. A read waits unanswered, and anything else the page sends is recorded as admitted, which fails the capture. It
   reaches each screen in one of two ways:
   - **A screen of a scene:** the scene is played through the page's own step, as its replay test plays it. The page's capture module
     (`<page>/capture.js`, test source served from this checkout, never in the image) draws the state the beat leaves, as the page draws
     a state. The design's estate is served at `/circuit/__design__/<name>.json`, with any reads the beat answers, such as the coding
     agent's list of conversations.
   - **A screen of no scene:** the screen stands at its address, or where its surface takes it. The capability experience opens the
     run its reach names, and its reads are answered from that run's kept evidence (`experience-kept.mjs`); a read the evidence doesn't
     keep is held. The trail's switch is crossed as a person crosses it.

   Each theme is shot at each width the map names. An open dock is shot once the page has drawn into it. A failed run is run again for
   the screens it missed with `--only`. The gate still requires every run in the ledger to have passed, so each plan ends on one clean
   full run.
5. **Every panel evidenced** (53). On the first capture of each panel's surface, the capture tool runs these checks:
   - It scrolls the handle into the window's centre. A handle another panel covers is tried on a later capture.
   - It drags the handle and moves it by the arrow keys.
   - It hides the panel and brings it back, then reloads and finds its size kept.
   - It reads the variable the size follows, and any rule that fixes the size.

   A panel the shell holds is sized by the shell's variable (`tools/coverage/panels.mjs`): the dock is the shell's panel `agent`, and
   the coding agent's rail and list are the shell's rail and sections. Some panels are drawn on no screen, because a screen is its
   chapter's last beat. For each, the surface names where it is reached on its screen's capture (`reveal`), and the log says which way:
   - **At the design's own beat on the way to that screen:**
     - the catalogue's editor columns and diff;
     - the Lifecycle's outline and dock;
     - Run analysis's dock and calendar.
   - **After one press a person makes on the screen** (no beat draws these):
     - the Lifecycle's trial editor and its source;
     - Run analysis's waterfall labels.

   A reveal that stops drawing its panel, logs an error or admits anything fails the run.
6. **The gates exit 0.** Each plan's last gate lines go into its record, and the owner proves the plans locally and gives the word to
   push.
