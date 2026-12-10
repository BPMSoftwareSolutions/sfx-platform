# Run analysis: the record of its adoption

Dated record, from 2026-12-10. It is kept as each step lands. The current guide is
[the run analysis skill](../implementation-skills/run-analysis/README.md), and the
[product contract](../sla/product-contract.md) governs through its row *Run analysis*.

Run analysis is adopted from the sfx-website run analysis design at `dad04987`. The design was read once, as the
specification, and written into sfx-platform's own source. From then on those files are sfx-platform's, changed in
place. Nothing in sfx-platform reads, imports, links or pins sfx-website.

What the backend must add is [the request](../request-run-analysis-backends-2026-12-10.md).

## The steps

| Step | What | State |
| --- | --- | --- |
| 1 | The governing documents: the product contract's rows *One shell* and *Run analysis*, `AGENTS.md`, the skill, the SQL section of `docs/maintenance/README.md`, the request and this record | Done, 2026-12-10 |
| 2 | The place and the page's data: the place in the shell, the page mounted with its layout, contracts and data; SQL's modules moved to `live-circuit/circuit/sql/`; `scenes.json.gz` made from the design. Tests 1, 4 and 5 | In progress |
| 3 | The documents from the kept evidence: Explorer, Run, Check a claim, SQL Studio with the agent, Agent session, New run, Analyze, Compare and Evidence package. Tests 2 and 3 | |
| 4 | The needs, each made in order and its scene checked live | |
| 5 | The links: *Analyze* from Explorer, *Watch live in Explorer*, the coding agent's claim lines with `back` | |
| 6 | The owner's local proof, then one push on the owner's word | |

## Step 2, as it stands on 2026-12-10

**Done, in the working tree:**

- **The place.** `run-analysis` is a place of `shell/data/navigation.json`, after Explorer, at `/circuit/run-analysis`, needing a
  session. The page (`run-analysis.html`, `run-analysis.css`, `run-analysis/`) is served by `web-assets.mjs` from its registry,
  prepared by `deploy/frontend/prepare.mjs`, checked by `deploy/frontend/build.sh`, served the same by the desktop (which takes the
  web's asset map), and reserved in `reservedCircuitSlugs` with `sql`. `.github/workflows/frontend.yml` lists `run-analysis/**`.
- **The page.** `js/page.js` mounts the shell and the workspace before any read. Then it makes every read the state names, two in
  flight, each answer held to its contract. A code the catalogue gives for a command it does not publish is drawn as *Not available
  yet* with what follows. Any other refusal keeps its code and a way to read it again. The address is the active document, and the
  page's keys are read before the shell's (Ctrl+K stays the shell's palette).
- **The reads.** `clients/api/workspace.mjs` `runAnalysisRoute` forwards the seven new routes of the request to `/sfx/v1/...`, and
  refuses a parameter a read does not take (`RUN_ANALYSIS_READ_INVALID`). A grain's query leaves as the JSON object it is.
- **The look.** The design's stylesheet, value for value, under `@scope (.ra-surface)`. The surface is also a workbench surface
  (`wb-surface`), so circuit maintenance's tokens, controls and tones are `workbench.css`'s own, not copied.
- **The first document.** The Explorer, its object tree from `read-estate-sql-inventory` (`identity`), and the evidence inspector
  for a grid row and an object.
- **Tests 1 and 4.** `run-analysis/contracts.test.mjs` and `run-analysis/guard.test.mjs` pass. The guard was checked by planting a
  command, a word, a column and an unknown glyph in a module: it caught each one.
- **Test 5.** The API catalogue's tests pass with SQL's modules in `sql/` (engineering 27, scenes 12, consumer 14).

**Observed against staging**, on this checkout's web image served by its own gateway at a local origin, signed in with the saved
`sfx login` session, at 12:15Z. Reads only; no run admitted:

- `read-estate-sql-inventory` (`identity`) answers `sfx-identity`, 139 objects in 7 schemas. The tree draws them, a search finds
  them, and a picked object is drawn in the inspector as the inventory read it.
- `read-run-grain`, `find-run-request` and `read-run-claim` answer 404 `OPERATION_NOT_DECLARED`. The Explorer draws *Not available
  yet* where its grid would stand, its head and filters mounted and usable.
- Both themes at 1600 × 1000 and narrow (one pane at a time); a scope and grain change, the key Ctrl+Shift+H, and a deep link
  reopened on the same document.

**Departures from the design, recorded:**

- The design's `app.js`, `time.js`, `ui.js` and `shell.js` are kept as separate modules (`app.js`, `time.js`, `ui.js`,
  `views/frame.js`), with `views/absence.js` for a read not answered. The layout the plan names is otherwise kept.
- The design names a grain's default time field, an id column's door and a capability's version in code. They are data:
  `grains.json` `timeField`, and a column's `opens` and `version`.
- A catalogue command is called on by its role (`commands.json` catalogue `as`), never by its id in code.
- The object tree's types and glyphs are keyed by the database's own type codes (`U`, `V`, `P`, `FN`, `IF`, `TF`, `TR`), as
  `read-estate-sql-inventory` answers them. The design's proposed objects, its fixed agent session leaf and its simulation note
  are not drawn, because nothing reads them.
- The engineering reads' answers are held to the API catalogue's own contract (`engineering.schema.json`), named from
  `commands.json`, not copied.

**Still to do in step 2:** `scenes.json.gz` from the design, with the kept inventory in it for the guard; the consumer document
under the API catalogue's consumers; and the shell's parity recorded again in both apps with this place.

