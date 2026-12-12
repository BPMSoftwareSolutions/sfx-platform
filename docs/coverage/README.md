# Scene and screen coverage

A current guide. Five integration plans were written for this repository in sfx-website at `5172b181`, each with a coverage map: the shared SEJ engine, API catalogue maintenance, the coding agent, run analysis and the capability experience. A map lists every scene, chapter and beat of the plan's designs, the hooks each beat acts on, every screen and each capture it needs (client, theme and width), every declared panel of each surface, and every contract and stylesheet the plan adopts. A plan is done only when its gate exits 0.

```
docs/coverage/
  coverage.schema.json  evidence.schema.json   the contracts, taken from the design with .draft dropped
  <plan>.json                                  each plan's map, taken byte for byte from the design at 5172b181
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

## The gate

```
node tools/coverage/coverage.mjs <plan>            collect .coverage/<plan>/pieces/ into the ledger, then verify it
node tools/coverage/coverage.mjs <plan> --verify   verify the committed ledger as it stands
```

The gate holds the ledger to `evidence.schema.json` and verifies it against the map, reading every file it names from `.coverage/<plan>/` and checking its digest. The verifier is the design's, taken as this repository's own. The gate prints each scene's beats held and screens captured, then each finding, then the totals, and exits 1 until the plan is complete:

- every beat held, with every hook it names found;
- every capture shot, its console clean, and nothing admitted;
- every panel evidenced on a capture of its surface: handle working, sized by its own variable, no fixed size;
- every adopted contract held, and every stylesheet carried;
- every run passed, and every file the one its digest names;
- nothing in the ledger that the map does not name.

The gate's last lines go into the plan's dated record. For the shared engine, that record is [Maintenance's](../maintenance/README.md).
