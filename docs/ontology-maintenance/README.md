# Ontology maintenance: integration, kept evidence and live verification

Dated record, 2026-12-06. The
[implementation guide](../implementation-skills/ontology-maintenance/README.md) describes the
surface as it is built. The [product contract](../sla/product-contract.md) row *Ontology
maintenance* governs it.

## What was integrated

On 2026-12-06 the eleven ontology maintenance screens were built into sfx-platform's own source,
at `/circuit/ontology/<screen>`. The same page is served by the web gateway and the desktop.
Three inputs shaped them:

- **The [owner's review of 2026-12-05](../analysis/Review%20of%20the%20estate%20ontology.md).** It
  read the catalogue (862 entries), the estate topology and 62 declarations in full, and found the
  defects the checks now find. It is an input, not a specification.
- **sfx-website's design `designs/ontology-maintenance` at `1ddef256`.** It gave the look, the
  screens and a lay-out tool. The tool became the platform's engine (`ontology-review.js`).
  sfx-website was read at its pin and not changed.
- **sfx-api's directions 20–22 of 2026-12-05.** They make the screens' backends published host
  capabilities, with no ontology-specific API operation. The screens use the three reads the API
  host already publishes. The calls they still need are
  [requested from sfx-api](../request-ontology-maintenance-backends-2026-12-06.md).

The code is left uncommitted in the working tree for the owner. These documents are committed.

## Kept evidence

`evidence/2026-12-05/` keeps the API host's answers to the review's reads of 2026-12-05,
read from `api-staging.sidefx.io` with the `sfx login` session, GET only, one read in flight:

| File | What it keeps |
|---|---|
| `reads.json` | Every read: route, status, bytes, digest and milliseconds, and each refusal's body |
| `circuits.json.gz` | The catalogue, 862 entries (892,512 bytes) |
| `topology.json.gz` | The estate topology (105,702 bytes) |
| `details.json.gz` | The 62 declarations read in full, keyed by capability ID |
| `design/` | The design's documents laid out by its own tool from the same reads: the tie-out reference |

Of the 70 details reads, 62 answered `READ`. The other 8 were refused with 422
`CELL_EXECUTION_FAILED`. They are the declarations whose reading has no execution operation,
which sfx-api's `read-capability-details.feature` holds. Of 68 timed reads, the fastest took
3.2 s, the median 5.0 s, the 90th percentile 5.9 s and the slowest 19.9 s; together they took
361 s.

Only the tests read this evidence, through `live-circuit/circuit/ontology-kept.mjs`. Neither
client serves it.

## Verification

### Offline, 2026-12-06

- `node --test live-circuit/circuit/ontology-*.test.mjs`: 114 tests pass. The engine projected
  from the kept reads reproduces every document the design laid out from the same reads.
- `npm run verify:ontology` in `desktop/`: passes in sandboxed Electron over the kept reads, all
  eleven screens in both themes. Opening reads only the catalogue and the topology. Running the
  checks reads the sample in its order, at most two in flight. A fresh declaration address reads
  only that declaration. Nothing is written and the page raises nothing.
- The wider client suites (`live-circuit`, `clients/api`, `deploy/frontend`): 360 of 363 pass and
  2 are skipped. The one failure, *the estate subscription displays the final output even while
  its summary read is pending* (`experience-stream.test.mjs`), fails the same way with the
  ontology changes set aside.

## What is not built

- Change sets: drafting, validating and submitting.
- Review history beyond the held review.
- Keeping what a proposal field holds past the page.
- Reading the whole catalogue in one call, and the 8 declarations the details read refuses.

The [backends request](../request-ontology-maintenance-backends-2026-12-06.md) names the call each
needs.
