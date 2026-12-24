# One shell for both apps, 2026-12-06, amended 2026-12-07 and 2026-12-08

Dated record. The [product contract](../sla/product-contract.md) governs; its **One shell** invariant is the rule this
record evidences.

The web app and the desktop app draw every page inside one shell, built to the sfx-website design
`designs/sfx-platform-web-desktop-application-parity` at pin `566d6a7f`. That repository is the design reference
only; nothing here changes it.

On 2026-12-07 Maintenance and the API catalogue joined the shell as places of the one navigation, built to the
circuit maintenance and API catalogue maintenance designs ([the integration](../maintenance/README.md)). Maintenance's
Ontology review replaced the ontology's eleven screens. The check then observed four pages.

On 2026-12-08 the coding agent joined the shell as a place, built to the coding agent design
([the integration](../coding-agent/README.md)). Its conversations are the place's **list** beside the rail, a new
block (`pp-list`) where other places keep their sections. The check then observed five pages: the coding agent was
the fifth, with its list as a cell.

On 2026-12-10 Run analysis joined the shell as a place after Explorer, built to the run analysis design
([the record](../run-analysis/README.md)). The check then observed six pages. Run analysis opened on all history.

On 2026-12-17 [SideFX Foundry](../foundry/README.md) joined after Coding agent. Its Estate view is the seventh
observed page. The signed-in local gateway and desktop each held all 251 cells against staging.

On 2026-12-24 the coding agent's list began to fold beside the work, written first as a Gherkin feature for UX to
evaluate ([`fold-place-list.v1.feature`](../../live-circuit/circuit/shell/data/features/fold-place-list.v1.feature)).
It stands open while nothing is chosen. It folds to a tab on the rail's edge while a project or conversation is open,
and the page takes its width. Pressing the tab slides the list out beside the page, with nothing covered. Choosing
another item, or pressing in the page, folds it again. Pinned, it stays open, and the pin is kept on the device. Only
the coding agent's list folds. The list's tab and pin are a new cell, `fold`: 252 cells per app.

## What was built

The design gave four steps. Each is done in both apps.

1. **One navigation.** [`navigation.json`](../../live-circuit/circuit/shell/data/navigation.json) is the one
   contracted navigation document. [`shell.js`](../../live-circuit/circuit/shell.js) draws both apps' shells from it
   with one set of block types (`shell/data/blocks/pp-*.json`): the bar, the rail, the sections, the trail, the
   status bar, the palette, the keyboard shortcuts and the sign-in sheet. A place has sections, views or a list
   (`pp-list`, the coding agent's conversations), never two of them. Each app's shell document
   (`shell/data/shells/web.json`, `desktop.json`) names only what that app adds.
2. **No page draws its own bar or section panel.** The ontology's own bar and left navigation and the console's own
   bar are gone. The experience switch is now the trail's two views of Explorer, **Live circuit** and **Experience**.
   The run strip stays under the trail. The bar's theme replaces the strip's Light/dark button, and the experience's
   Export row stands at the head of the run.
3. **What each app adds.**
   - The desktop opens each page at its address in its own sandboxed window, served from the web's own file list.
     It adds Back and Forward through the window's history, Copy link (an `sfx://` link), `sfx://` links that open
     the page in the running app, and the application menu (File, Edit, View, Go, Window, Help). Each window's title
     follows its page, and the theme is kept across launches.
   - The web adds the rail, the palette, the status bar and the sign-in sheet at the shell's own places, the other
     places served at their addresses.
4. **Every shell fact is marked and recorded.** Each fact carries a `data-pp-*` mark. One recorder,
   [`parity-record.mjs`](../../tools/live-circuit/README.md), records each app's seven pages (Explorer, a run's
   experience, Maintenance's Ontology review, the API catalogue, the coding agent, Foundry and Run analysis) under the observed contract into [`observed/`](observed/). The check
   ([`shell-parity.test.mjs`](../../live-circuit/circuit/shell-parity.test.mjs)) holds each recording to what the
   navigation and the blocks expect: 252 cells per app, 504 in all, the agent's dock and the list's fold among them (opened by the recorder
   with its keys, its name, its panel and the bar's Agent). The frontend image build and the desktop's
   offline verify fail when a cell does not hold.

## The recordings

Agent in the bar and the dock (2026-12-11) added twelve cells an app. The observed contract
(`shell/contracts/observed.schema.json`) names the dock's fact, `dock`, from the same day. The web app's deploy to
sidefx-web-staging is the frontend build this check holds, so it was first recorded from this checkout's web image at
`f22a8a5`, on its own gateway against api-staging (16:50Z): 210 hold, 0 do not. That let `615b7d6` deploy, and the
deployed app was recorded.

The list's fold (2026-12-24) added one cell an app, `fold`, read from the list's tab and pin. Both apps were first
recorded from this checkout at `b49be70f` with the fold uncommitted, the web from its own image on its own gateway
against api-staging (15:31Z): 252 hold, 0 do not. That let `bc6a708` deploy, and the deployed app was recorded.

| App | Read | Cells |
| --- | --- | --- |
| Web | sidefx-web-staging release `bc6a708`, 2026-12-24 15:38Z, signed in with the saved `sfx login` session, palette open, and signed out | 252 hold, 0 do not |
| Desktop | desktop 0.2.3 from this checkout at `b49be70f` (the fold uncommitted), 2026-12-24 15:30Z, the same session, palette open, and signed out | 252 hold, 0 do not |

Three desktop recordings before these found twelve cells not holding: on the experience and the five pages after
it, the signed-out window drew no sign-in sheet. The same twelve failed with the shell as committed, so the fold did
not cause them. Opened side by side by a probe that launches the two windows as the recorder does, all seven pages
showed the sheet, and the recording made again held. The recordings of 2026-12-10 below found the same thing.

Agent in the bar and the dock (2026-12-11) recorded:

| App | Read | Cells |
| --- | --- | --- |
| Web | sidefx-web-staging release `615b7d6`, 2026-12-11 16:57Z, signed in with the saved `sfx login` session, palette open, and signed out | 210 hold, 0 do not |
| Desktop | desktop 0.2.3 from this checkout at `f22a8a5` (another session's Maintenance surface data uncommitted, no shell mark among it), 2026-12-11 16:51Z, the same session, palette open, and signed out | 210 hold, 0 do not |

Before Agent and the dock, sidefx-web-staging release `770a30c`, with the coding agent's projects in the list
(2026-12-10 13:40Z), and the desktop at `22027dc` (13:50Z) were recorded: 198 of 198 cells held in each.

A first desktop recording at 13:48Z found twelve cells not holding: the signed-out window drew all six pages signed
in, with no sign-in sheet, while another session's desktop app ran beside it. Made again at 13:50Z, every cell held.
A first recording at 12:26Z had found six such cells, on the fourth to sixth pages. Opened signed out on their own, in
either order, every page showed the sheet, and the recording made again held.

Before the coding agent's projects were drawn in the list, this checkout's web image at `1d9af71`, on its own gateway
(12:22Z), and the desktop at `6d23f30` (12:29Z) were recorded: 198 of 198 cells held in each.

Before Run analysis, sidefx-web-staging release `8a81d3d` (2026-12-08 20:55Z) and the desktop at `3e3e79a` (20:49Z)
were recorded: 161 of 161 cells held in each. Before it was deployed, the web app was recorded from this checkout at
`3e3e79a`, on its own gateway against api-staging: 161 hold, 0 do not. Before the coding agent, sidefx-web-staging release `84bb5a0` and the desktop at `84bb5a0` were recorded on
2026-12-07: 125 of 125 cells held in each.

Both recordings made reads only. The recorder refuses any request other than a GET, apart from the web's own
session read.

To record again after the shell changes, run `node tools/live-circuit/parity-record.mjs web [origin]` against the
deployed app, or a local gateway, and `node tools/live-circuit/parity-record.mjs desktop`. Commit both recordings
with the change. A shell change that moves a cell fails the build until its recordings show it holds.

## Kept from before, in both apps

The design did not draw everything the apps did. These stay:

- the experience's playback export and its PDF;
- the console's exports;
- Ontology review's **Run checks**;
- the console's camera and full screen in every look;
- the objective composer;
- the return to the page after sign-in.

The desktop's Electron acceptance tests drive each at the page's address: the shell, the experience, the console,
Projects, sign-in and the macOS runtime. The ontology's Electron test was retired with its screens: Maintenance and
the API catalogue are recorded in both apps by the parity check, and every scene of both designs replays against
the page's step.

Porting those tests found where the page-per-window desktop did less than the old one. Each is now the shell's or
the desktop's:

- The sheet makes the page beneath it inert and keeps keyboard focus.
- It takes one sign-in at a time.
- A refused sign-in returns the person to the emptied password.
- A read the workspace refused re-checks the session before asking for credentials, so a service refusal does not
  loop.
- A sign-out whose server revocation was not confirmed says so.
- A page holding a local draft (Providers, Build, Projects) keeps it through a sign-in of the same principal. When
  a session is verified for another principal, every desktop window loads its page again.
- Projects reads the tracker only when the person asks. Its reader is a capability run, and opening a page admits
  none.
- Inside the shell, the console's camera fits each circuit to the room the shell's page pane leaves, scrollbars
  apart. The canvas's floor is 240 px, and a closed explanation no longer widens the page.

## Differences that remain

- **Services needs a session** in the navigation, so signed out the sign-in sheet stands over it on the desktop.
  The old desktop showed it signed out.
- **Copy link on the desktop copies the page's `sfx://` link.** The desktop shell document says it copies the web
  address, but no published mapping from a workspace API host to its web host exists to build one.
- **The desktop's tabs are windows.** A page opened in a new tab opens in a new window, not in a tab strip in the
  title bar.
- **Projects keeps its own navigation** (Portfolio, All tasks, Issues, Changes, Snapshot) inside the place, beside
  the shell's sections.
