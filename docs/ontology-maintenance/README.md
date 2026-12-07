# Ontology maintenance: integration, kept evidence and live verification

**Historical record.** The eleven screens this records were retired on 2026-12-07, and Maintenance's Ontology
review replaced them ([the integration](../maintenance/README.md)). The evidence kept here still backs the review's
tests.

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
  capabilities, with no ontology-specific API operation. The screens first read the estate's own
  reads. The same day sfx-api published their three backends, and the screens moved to them (see
  *On the published backends*). The calls they still need are
  [requested from sfx-api](../request-ontology-maintenance-backends-2026-12-06.md).

The owner committed the screens in `29211bb` and the move to the backends in `5b0e89e`. Both commit
messages carried the token that skips CI, so neither push ran the frontend deploy, and the web app
went without the screens. `72d0cf3` delivered them to the web app (see *In the web app*).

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

### Live, 2026-12-06

The desktop app ran with the `sfx login` session against `api-staging.sidefx.io`, from 13:56 to
14:07 UTC. It made GET reads only.

- **Opening.** The session was verified in 3.1 s. Opening the Ontology view read the catalogue
  (4.3 s) and the topology (3.6 s). The findings drew 862 entries and 0 sampled. The desktop's
  Explorer frame reads the catalogue too. A reproduction in the shell, which counted the ontology
  frame's reads apart, showed that the ontology frame reads each one once.
- **One declaration.** Opening Declarations read `admit-declared-contract` (7.5 s), and the address
  named it.
- **The sample.** Run checks read the 68 declarations of the sample in the order the checks name
  them, two at a time, in 621 s. 60 were read. The other 8 were refused with 422
  `CELL_EXECUTION_FAILED`: the same 8 as on 2026-12-05. A read took between 8.5 s and 39.9 s, with a
  median of 15.7 s. The Explorer frame read five scenarios of its own in that time.
- **The window was used while the script waited.** Between about 420 s and 495 s, six more
  declarations were opened, and each was read ahead of the rest of the sample, as ranked. The page
  was left on the Explorer screen, so the script found no findings tiles after the sample. The
  script's own flow was then reproduced twice over the kept reads with slow answers, in the shell
  and outside it. Both times the page stayed on Findings and drew 862 entries, 60 sampled and 226
  resolved.
- **Every screen.** All eleven drew afterwards, no read repeated, and the page raised no error.

At 14:22 UTC the same eight declarations were read three ways, through the desktop's session:

| How | Total | Each read |
|---|---|---|
| One at a time | 153.7 s | 14.8–26.8 s |
| Two at a time | 91.5 s | 18.9–30.1 s |
| One at a time, again | 137.6 s | 10.6–25.5 s |

Two at a time is about 1.6 times faster, so the surface keeps two reads in flight. A lone read took
two to five times as long as on 2026-12-05 (median 5.0 s). The host was slower that day; the surface
read the same way.

### On the published backends, 2026-12-06

Later that day sfx-api published the screens' three backends as host capabilities: catalog
generation 14, sfx-api `13ada6c`. Each passes the estate's answer through. The screens moved to
them:

- `READS` in `ontology-review.js` names the backends. The page reads each at the same path under
  `/workspace`.
- The adapter (`clients/api/workspace.mjs`) forwards `/workspace/ontology/declarations`,
  `/workspace/ontology/declarations/<id>` and `/workspace/ontology/topology`. It holds the first two to
  the contracts of the catalogue and details reads. It no longer forwards
  `/workspace/estate-execution/topology`, which only these screens read.
- The review records the route its catalogue was read from. The kept reads keep `GET /sfx/v1/circuits`,
  and live reads say `GET /sfx/v1/ontology/declarations`.
- The tests answer the backends' routes with the kept estate reads (`ontology-kept.mjs`).

**Offline.** The ontology suites pass, 115 of 115. `verify:ontology` passes in both themes. The
gateway test covers the three forwards, a refusal's code, and the closed topology route. The client
suites: 361 of 364 pass, 2 are skipped, and the experience-stream failure above remains. The desktop's
`verify`, `projects` and `auth` checks pass. Its CLI and signing checks need Node 22.12 and `pwsh`,
which the machine that ran them lacked.

**Live.** The desktop ran against `api-staging.sidefx.io` with the `sfx login` session, GET only:

- Opening the Ontology view read only the declarations (4.0 s) and the topology (5.1 s). The findings
  drew 862 entries.
- Declarations read one declaration through its backend (7.9 s).
- `sfx-sqlserver-read-port.v1`, opened by address, was refused with 422 through its backend (5.2 s).
  The explorer said the details reader refused it.
- Every screen drew and the page raised no error.
- Through the same session, the declarations matched `/circuits` entry for entry (862). One
  declaration, `admit-declared-contract`, matched `/circuits/{id}/details` apart from `readAt`.
- The caller's retained runs held no run of any of the three backends, before or 3 s after a fresh
  read of the declarations (`refresh=1`, 15:12:05 UTC). This covers the caller's reads only.

### In the web app, 2026-12-06

Until `72d0cf3`, sidefx-web-staging answered 404 at every ontology address. Its last frontend deploy
was `091340e`, because the pushes that carried the screens skipped CI. Building the delivery turned up
one defect the web app would have shown. The shared access policy (`access-policy.mjs`) accepted a
return address of only one segment after `/circuit/`. So the gateway's sign-in redirect, the login
page and the session guard all sent `/circuit/ontology/<screen>` back to Explorer. Tests were written
first:

- the gateway test signs out of each of the eleven screens and expects the return address to be that
  screen, with its settings;
- the prepare test expects the ontology page to carry the session guard;
- `build.sh` checks that the image serves the findings behind sign-in, with the page's module and
  registry as prepared.

The image checks were run against the prepared image locally, with Node serving the gateway in place
of Docker. Frontend run `47667494341` built, checked and published `72d0cf3`.

On sidefx-web-staging, with the owner's `sfx login` session as the gateway's session cookie, GET
reads only:

- Signed out, each screen redirects to sign-in and returns to itself; the backend reads answer 401.
  Every module and data file of the page is served.
- In both themes, opening read only the declarations (6.8 s, 862 entries) and the topology (5.5 s).
  The Explorer screen read one declaration, and the Declarations screen read one, which was refused
  with 422 as expected.
- All eleven screens drew under their titles. Nothing was written, and the ontology page made no
  failed request.
- Explorer's header links to the screens.

### Explanations inside the window, 2026-12-06

Checking the web app turned up a defect in both clients. The screens explain each control and figure on
hover or focus (`.om-pop`). Each explanation sat under what it explains and was only made invisible when
closed. Closed, it still took room, so every screen scrolled sideways: at 1440 px the findings were
1641 px wide. An explanation near the right edge, such as that of **Run checks**, opened past the
window, and the sections column cut off its own.

`fa9c769` makes `ontology.js` open an explanation while what it explains is pointed at or focused. It
opens below that, or above when the window has no room below, and always inside the window. A closed one
is not displayed. The desktop check failed first. It expects no screen and no sections column to scroll
sideways, and the **Run checks** explanation to open inside the window and close when the pointer
leaves.

- **Offline.** The ontology suites pass, 115 of 115, and `verify:ontology` passes in both themes. The
  client suites pass 362 of 365, with 2 skipped and the experience-stream failure above.
- **Web.** Frontend run `47668770415` published `fa9c769`. On sidefx-web-staging, signed in with the
  owner's session, GET reads only, at 1440 and 1100 px in both themes: no screen and no sections column
  scrolled sideways. The **Run checks** explanation opened inside the window (1058–1434 px at 1440 px)
  and closed when the pointer left. A section's explanation opened past the column, which ends at
  248 px, to 389 px. Nothing was written, and the page raised no error.

## What is not built

- Change sets: drafting, validating and submitting.
- Review history beyond the held review.
- Keeping what a proposal field holds past the page.
- Reading the whole catalogue in one call, and the 8 declarations the details read refuses.

The [backends request](../request-ontology-maintenance-backends-2026-12-06.md) names the call each
needs.
