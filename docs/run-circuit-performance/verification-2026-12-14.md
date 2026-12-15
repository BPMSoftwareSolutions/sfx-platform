# What every request reads, and what it needed to

Measured on staging on December 14, 2026 (UTC), from the databases' own records, each run's kept events, and the two apps
in visible windows. The changes in [What changed](#what-changed) touched neither the API host nor the kernel. The owner then
approved one API host release, recorded in [After host revision 17](#after-host-revision-17).

## What was slow

The estate database stood at 86 to 87% CPU on average, and at 99% or more for a quarter of the hour. Over four hours one
query ran 12,312 times: `analysis.capability_graph_source`, which answers a capability's whole graph. Each run of it took
1.2 s and read about 1.3 GB of pages. Four things made it so.

1. **Every run carried the code reader's program.** `run-declared-graph`'s binding, which every run reads, held each
   provider's entry whole. `frontend-parser-v1` was 561 KB of its 1,101 KB. Releases on December 13 had doubled the binding.
2. **Every request reads that binding again.** See [What is left](#what-is-left).
3. **Open pages asked all the time.** Each one checked its session every 15 seconds and followed the conversation stream
   every 10, also when it was behind another page.
4. **Screens read more than they drew.** Opening a project read the whole list, then every version of every file.

## What changed

| Change | Where | Before | After |
| --- | --- | --- | --- |
| The code reader's entry keeps a guard and the program's SHA-256; the command's own step holds the program | Catalogue generation 66, then five declared changes | Entry 548 KB, graph 1,136 KB, read in 1.24 s | Entry 2.8 KB, graph 564 KB, read in 0.68 s |
| The list and one conversation answer the same from less | Generation 67 | 53,700 and 6,700 pages | 9,200 and 5,000 pages |
| Project reads its files as they stand (`read-agent-project`) | Generation 67 | 60 KB | 25 KB |
| Everything written is kept in one run | Generation 64 | One run per file: 3 files in 234 s | 2 files in 31 s |
| The gateway compresses scripts, styles and documents | Web app | Coding agent page 6,202 KB | 1,117 KB |
| Project reads only what it draws | Both apps | 1,240 KB | 36 KB |
| A page behind another asks for nothing; one in view checks its session once a minute | Both apps | Every 15 s | Every 60 s |

What a person sees, in the web app:

| | Before | After |
| --- | --- | --- |
| Opening a project | 6.5 s at best, 36 s at worst | 1.9 s |
| A save, the run itself | 51 s | 18 s |
| Run circuit, reading changed code | 21 to 31 s | 15 to 20 s |
| Activating a generation | 15 to 18 min | 9 min |

In a save's 51 s, its own work took 0.7 s. The kernel then drew the run's whole observation
(`read-observation-projection`), which took 45 s. With the database less busy, the same phase takes 10.5 s.

`chain.mjs` in sfx-api's `tools/source_reading` now refuses a provider entry over 32 KB, and
[`held.mjs`](../../tools/frontend-kernel/parser/held.mjs) takes a program out of its entry. That order served generation 66's move. From
then on, a release changes the provider first, its guard admitting the outgoing and incoming programs, then publishes
and activates the command: see [the frontend kernel record](../frontend-kernel/README.md).

## After host revision 17

One lookup read the runner's graph again on every request. At the start of each request the deployed C# kernel asks
which catalogue generation is served (`host-catalog-revision`). It asks before it attaches its declaration cache, through a
small declared graph, and running that graph reads `run-declared-graph` from the estate. In a quiet 95 seconds in which
nothing was declared, 110 requests made 69 of these reads.

The kernel already has the setting that ends it. A configured capability at the declared-read port may carry its runner
(`runnerGraphSource`, rule D13), and SDA's `request-java-at-the-declared-read-port.md` says the other languages may carry it
too. The host's Java authority already did. Host revision 17, released on the owner's approval, carries the runner in the C#,
Node and Python authorities as well. The kernels, the bundle and the catalogue generation did not change.

The release's own measurement, around 30 warm requests each time (sfx-api `docs/gke-staging-2026-12-14/`):

| | Revision 16 | Revision 17 |
| --- | --- | --- |
| Reads of the runner's graph, for the reuse checks made | 66 for 87, and 66 for 95 | 3 for 82, and 0 for 79 |
| A warm request, p50 | 1.21 s | 0.76 to 0.83 s |
| A warm request, p95 | 1.47 to 1.54 s | 0.84 to 0.93 s |

The same screens in the web app, before the release and after it:

| | Before | After |
| --- | --- | --- |
| Opening Login | 1.9 s | 1.9 s |
| A save, until the page says Kept | 31 s | 12 s |
| Run circuit, reading changed code | 13 to 20 s | 6.5 to 7.7 s |
| Estate database CPU on average | 60% over 5 min | 17% over 10 min |

Every entry and press in Login ran its own circuit again. Each figure is one or two observations. The saves are not
alike: two files in the desktop app before, one file in the web app after.

## HTTP/2 for the web app

A page of the web app loads about 280 files, and a browser asks for only six at a time over HTTP/1.1. On December 14, with the
owner's approval, HTTP/2 was turned on for `sidefx-web-staging` (`az webapp config set --http20-enabled true`). It is a setting
of the Azure app, not of the image. A release changes only the image, so it stays on. It took effect within five minutes.

Three fresh loads each, in a visible browser, over HTTP/2 and with the browser told to use HTTP/1.1. The time is until the page
first draws, not until its data has arrived:

| Page | HTTP/1.1 | HTTP/2 |
| --- | --- | --- |
| Coding agent | 3.9 to 4.1 s | 2.5 to 3.0 s |
| Project code | 3.8 to 4.4 s | 2.4 to 2.5 s |

## API catalogue generation 72

The [staging catalogue](https://sidefx-web-staging.azurewebsites.net/circuit/api-catalogue?sel=gen%3A72%406623f437)
published and activated generation `72@6623f437` on December 14. Its two runs took **24.224 s less than
generation 71** and **0.650 s less than the median of generations 69–71**. Each generation had 72 commands
and 80 fixtures. The one smaller input saved bytes. This sample cannot establish a repeatable time saving.

Only fixture 78 of the catalogue changed. The last `parse-frontend-syntax` case kept the 12 modules its
controller binds directly and dropped 14 extra attachments. Activation no longer tests the presence of
those extra attachments. The case shrank from 1,611,629 to 1,356,323 bytes. The whole Publish command
shrank from 3,479,856 to 3,224,550 bytes (7.34%, compact UTF-8 JSON). All expected answers stayed intact.

Before publication, both inputs gave the same complete answer with the revision 32 reader. Removing
a required link failed the comparison. Publish reused all 72 command documents and preserved 45 routes.
Activate returned 80 matching observations. The three parser results were `WRITTEN` with 5, 10 and 99
sources and no holes. A fresh active read matched the candidate digest and the checked cases.

| Staging interval in seconds | 71 | 72 | Change |
| --- | ---: | ---: | ---: |
| Publish | 198.533 | 210.851 | +12.318 |
| Activate | 278.237 | 241.695 | −36.542 |
| **Both runs** | **476.770** | **452.546** | **−24.224** |
| Between runs | 100.685 | 26.633 | −74.052 |
| Publish admission through Activate completion | 577.455 | 479.179 | −98.276 |

Run times cover admission to retained completion. Most of the 98.276 s difference came from the
shorter interval between runs. The browser took 537.877 s from pressing Publish to receiving the
activation receipt for 72. The first automatic refresh then returned HTTP 502. A fresh page confirmed
72 was active 703.526 s after pressing Publish, including the wait before retrying the read. Neither
operation was repeated.

The fixture step fell from 96.025 to 79.578 s. Within it, the changed case took 2.235 s, down from
2.889 s. The other 79 invocations also sped up in aggregate, from 78.004 to 64.346 s. These invocation
times use the outer crossings in receipt order. They exclude work between invocations. Across both
runs, the seven steps `plan-reads`, `examine`, `compose`, `select-prepare`, `plan`, `judge` and `receipt`
rose from 228.831 to 233.351 s, still 51.6% of the total. These intervals are already in the run times.

The [local preflight](../implementation-skills/frontend-kernel/README.md) took 23.137 s in a separate
timed run against 72, including startup, staging reads, archive verification and checking the three
replacement cases. It checks the provider and dependency declarations alongside the active read.
If run in sequence, its cost nearly offsets the difference from 71. Run it while reviewing a parser
change to catch errors before paying for a failed release. No avoided retry was measured here.

| Generation | Publish run | Activate run |
| --- | --- | --- |
| 71 | `ce71beca-1262-68db-54d7-260de7c2d16f` | `3455722d-cb24-7151-6cd6-3180f7decfe8` |
| 72 | `b29bde4e-f276-3e77-f287-867a71d5c3e3` | `1cffdd79-9c6b-4f43-9a86-9b7b5f7a6aa5` |

## Opening the API catalogue

Measured on staging on the evening of December 14, Eastern time. In a fresh Chrome context
the old page mounted its frame at 2.947 s. The active read finished at 22.239 s. Only then
did the page request its first four publisher outputs, the last of which finished at 31.221 s.
The page drew its first controls and all 72 commands together at 32.117 s.

The [shared page](../../live-circuit/circuit/api-catalogue/js/page.js) now draws its controls
before requesting the catalogue. It starts the active read and retained-run list together.
The estate list, receipts and verified commands each update the view independently. Only the
latest four outputs are requested on an ordinary open. Older history is read in groups of
eight on request or to resolve a selected generation or a consumer's activation evidence.

| Deployed staging page | Controls | First generation | All 72 commands | Active GET duration |
| --- | ---: | ---: | ---: | ---: |
| Before, one open | 32.117 s | 32.117 s | 32.117 s | 19.218 s |
| `07dc5782`, first open measured after release | 8.207 s | 18.752 s | 27.878 s | 19.146 s |
| `07dc5782`, fresh browser | 2.691 s | 13.097 s | 22.148 s | 18.982 s |
| `07dc5782`, fresh browser | 2.634 s | 12.719 s | 20.964 s | 17.900 s |

The first three timings run from navigation to the corresponding elements appearing in
the DOM. The last column is the request duration within that interval. All four opens
used published reads and issued no writes. These are individual observations. The first
open after release spent longer loading the page itself, before it requested the catalogue.
To repeat one open with a signed-in staging operator, run
`node tools/live-circuit/catalogue-open.mjs` from the repository root.

**Remaining cost.** The operator's active read still retrieves the manifest and all 72
documents. The declaration requests each document by digest and the store reads them
sequentially. The timings cover the entire GET. They do not isolate time per document.
A possible next catalogue declaration would return an operator-only command list from
the manifest for browsing. Publish would still require the complete digest-verified read.

## What is left

**`evidence.run` had no index that leads with the person**, so each of the person's reads scanned it once, 4,196 pages.
`IX_evidence_run_principal_capability` was added later that day from the API catalogue's SQL page. Its effect has not been
measured.

**An older host still polls the same database.** `1faf4ea51db2`, at an Azure address, takes about 5% of the database's
capacity.
