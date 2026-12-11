# Circuit drawing rollout, December 10

This is a dated implementation record. The [proposal](../README.md) gives the baseline and targets.

## Catalogue and estate

The API catalogue page admitted the estate SQL and the publisher. The API host and SDA runtime kernel remain unchanged.
The estate owns the projection. The shared platform adapter checks the response before either app draws it.

* [New command inputs](forms.mjs) derive the request model binding from the active catalogue.
* [Map output](map-output.sql) preserves the existing result set and allows the scenario procedure to take the map through an output parameter. Apply once against the reviewed definitions. The catalogue SQL command captures results itself, so a second nested INSERT EXEC fails.
* [Estate installation](install.sql) creates the procedures and keeps successful parts for ten minutes. It checks both source hashes before extracting the eight sets from the reviewed details reader. A later source edit selects the full reader. Review the extraction again before updating either hash.
* [Qualification](qualify.sql) reads one selection twice using output parameters. Check the public routes separately to establish authorization, persistence across requests and drawing equality.

The final installation asks for the eight sets in the drawing request, including on a cold read. If words alone fail and the transaction remains usable, the page can draw layout and ask kept-details separately. The page checks the model and change stamp once per turn. Any tracked estate change or covered procedure or view edit invalidates reuse across turns. This conservative rule can discard unaffected capabilities. No additional tables were enrolled in change tracking. On a version conflict the final client uses a complete newer drawing outside the old cache. An incomplete one falls back to the original reads. Session checks remain on every request.

## Timing evidence

The estate resource sample in run `086736af` had 181 of 240 observations at or above 95% CPU. The first batch of that run failed during SQL result capture. The independent resource batch succeeded. In `9f649609`, the cached details document plan averaged 10.89 s elapsed and 4.76 s CPU over 2,186 calls. Those are cumulative plan counters.

In identity run `a13b7b74`, session resolution averaged 6.1 ms over 75,621 calls. Staging and completing output averaged about 11 ms each. Those observations give little reason to relax session checks or change completion semantics.

The [four additional runs](../finish-sample.sql) were measured by `f06de24d-618d-442f-3f77-39ced2eae295`. All times below are milliseconds after the retained exit event. Stream visibility was unknown for these historical runs.

| Run | Records | Last receipt | Last index | Completion |
| --- | ---: | ---: | ---: | ---: |
| 1ff23d6a | 1,316 | 26,711 | 26,729 | 28,837 |
| 043b1c26 | 1,444 | 15,631 | 15,646 | 16,514 |
| 1f487388 | 1,444 | 38,817 | 38,824 | 40,355 |
| 2006dfa4 | 1,316 | 21,946 | 21,966 | 23,279 |
| be1b709e | 1,316 | 14,378 | 14,398 | 15,206 |

Most elapsed time preceded the final receipt. These timestamps cannot identify the cost of transport or queuing. Indexing stayed on the existing path.

## Publication

The page published generation 47 in `4db9f55d-f5b3-7ea7-9d31-06a655eef706` and activated it in
`a258cf0e-25bc-05b3-92f8-fd6f3f2142fc`. All 66 publisher fixtures passed. The active catalogue
read matched `sha256:41af74ee5f10c1a35d3cfe43dd456e012bab9c041167d9bba8ec3bc2615e7c22`.
An unsigned version read returned 401. The new routes also need direct checks beyond the inherited fixtures.

The initial installation was `04c6b408-73d2-b5f5-9c12-8ff4ba2d0414`. The map change in
`be9e727e-156f-6161-0dab-4266727e836e` was confirmed by reading both definitions after the combined check timed out.
Run `04171683-7ef7-a2ec-3856-776385d0d4ed` installed the narrower details reader.
A signed ask-model drawing, kept-details and second drawing all passed the adapter. The two answers
carrying details shared the exact read time across requests. The first drawing took 26.96 s, details
12.66 s and the repeat 11.69 s under load.

Five interleaved requests each gave medians of 13.38 s for an undeclared path, 10.11 s for session
and 11.09 s for the version read. The version read does estate work. These samples cannot isolate
the cost of a literal catalogue response or establish a percentile target.

## Narrower scenario read

The initial scenario projection discarded the rendered slides after building them. Run
`a61eb249-fa9d-2233-7196-7b3a697839a8` installed the shorter path. It keeps the original selection,
snapshot, observation map and field captions, then projects provider ports directly. Its
`providerPortsDigest` covers that projection. The full reader still supplies its original
`presentationDigest` when the reviewed source has changed. The first extraction attempt rejected
a mismatched definition hash. Reading the source as UTF-8 and checking the SQL Server hashes in
`9024584e-65da-e90d-a58e-9213b7a0715a` resolved it.

## Estate work under load

The [first counters](../evidence-2026-12-10/measure-af21.json) and
[statement offsets](../evidence-2026-12-10/measure-8c3.json) cover about eleven minutes.
The same cached statement in `analysis.capability_execution_declaration` ran 1,007 more times
and used about 142 additional CPU seconds. Its offset identifies the update projecting effective
port semantics. The graph source calls this function, so adding both costs would double count work.
The counters cover all sessions. Neither row counts nor packet counters identify bytes per delivery.
The steady inbound traffic remains unattributed.

The [index script](../projection-indexes.sql) checks leading keys before adding indexes for namespace,
declared ID and definition kind. The existing latest-definition index already covers that ordering.
The [wait query](../query-waits.sql) separates the original and narrower readers.

## First live attempts

* [Web turn](../evidence-2026-12-10/turn-web-live.json) on `f4fcff2` drew all eight layouts.
  Three capabilities still reported failed reads. The first version request returned HTTP 503.
* [Windows desktop turn](../evidence-2026-12-10/turn-d3.json) ran in Electron from checkout
  `55ecbc3`. Four of eight chips had readable layouts. A placeholder also contains an SVG, so
  the verification tool checks the unread class. The checkout version string belongs to package.json.
* [Publication evidence](../evidence-2026-12-10/activation-47.json),
  [request timings](../evidence-2026-12-10/floor-47.json) and
  [finish timings](../evidence-2026-12-10/measure-f06d.json) are separate from the UI observations.

The second client revision retries a busy projection GET once through the same request queue.
The [web deployment](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/48594896695)
succeeded. A first Windows installer at 0.2.138 and its extracted executable both had valid
BPM Software Solutions signatures. The first live attempts do not establish the proposed targets.

To reproduce the checks, use the saved staging login and run from the repository root.
The replay only reads retained evidence. With `--qualify`, it counts extra attempts on transient
failures separately. Omit that option when measuring normal client behavior.

```sh
node tools/live-circuit/replay-run-circuits.mjs 1ff23d6a-8c80-7abf-a16a-e3cfb409da11 --project --compare --qualify --progress
node tools/live-circuit/verify-run-speed.mjs web --conversation CONVERSATION_ID web.json
node tools/live-circuit/verify-run-speed.mjs desktop --conversation CONVERSATION_ID desktop.json PATH_TO_SIGNED_APP
```

Replacing `--conversation CONVERSATION_ID` with `--admit` sends a new reference turn.

## Follow-up checks

The index admission `fb406547-8427-24f1-a9ed-0bbf23b2feff` returned an unavailable result.
A separate inventory in `ad5a5361-07e0-0c89-6678-b937fc403aa1` verified all three new indexes.
Do not infer rollback from an unavailable receipt.

The [reopened hosted turn](../evidence-2026-12-10/web-reopened.json) on 55ecbc3 finished with
eight readable layouts and no pending or refused details. Several reads fell back to the original
routes. The [empty-set repair](empty-sets.sql), admitted in
`a3d114b8-32f3-a266-d40f-1a63c0ec151d`, lets the narrower reader retain an empty result.
The previously failing http-exchange details request then returned READ.

The [desktop release](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/48594928353)
published 0.2.139 from 55ecbc3 after the Windows, Linux and both macOS jobs passed.
The Windows installer matched the catalogue SHA-256. Authenticode verified the installer and
the extracted SideFX.exe as BPM Software Solutions LLC. The signed app was opened with an
isolated profile. This check left the user's installed copy in place.

## Final drawing comparison

Catalogue SQL run `0c0a4f6d-2e6e-1511-ad4a-18d861c9a17c` installed both final procedure batches.
An absent array now stays empty. A successful cold drawing includes its words. The layout can still
be served separately when the words fail. Generation 48 retained all three published commands.

The [paired replay](../evidence-2026-12-10/comparison.json) used retained run `1ff23d6a`.
All three passes produced byte-identical SVG before the Explorer link was added. Bytes count
serialized circuit responses including the version check. They exclude run data and HTTP framing.

| Pass | Capability reads | Version reads | Bytes | Elapsed |
| --- | ---: | ---: | ---: | ---: |
| Original | 18 | 0 | 3,897,793 | 492.6 s |
| Empty page cache | 8 | 1 | 214,005 | 155.2 s |
| Same page | 0 | 1 | 170 | 76.6 s |

The first projected pass cut circuit response bytes by 94.5%. Estate entries may already have been
warm. Each pass also requested the run and events. The original comparison retried three busy reads. Timing includes the waits in each pass. This
single sequential comparison cannot establish a latency percentile or isolate a speedup under equal load.

The first signed desktop attempt drew eight layouts but a busy response left one set of words
unavailable. The [successful repeat](../evidence-2026-12-10/signed-reopened.json) on 0.2.139
reopened the same turn as the browser, with eight drawings and one version read. The final frame
arrived 122.3 s after verification of the session. Startup time is excluded.

[Later procedure counters](../evidence-2026-12-10/cost-after.json) include 256 resource samples.
Every sample was at least 95% CPU, averaging 99.56%, with data IO averaging 0.026%.
The new details document averaged 0.82 s elapsed over 54 calls. The original averaged 11.86 s
over 2,246 calls. Plan lifetimes and inputs differ. The [change inventory](../evidence-2026-12-10/changes.json)
found 66 changed keys in source.content_object between versions 7304 and 7370. The stamp deliberately
invalidates across this change because a content object can supply a declaration.

[Query Store waits](../evidence-2026-12-10/waits.json) put CPU first on the original details
reader. The three largest plan totals were 602, 577 and 414 seconds. These are summed waits
in overlapping reporting intervals across callers. They cannot be assigned to a single turn.

## Scope of the changes

The shared version is conservative. A change invalidates every selection, including unaffected
ones. There is no per-capability change list or whole-run drawing route. The version read served
as the signed control in the request timings. A literal-only control and an isolated concurrency
sweep remain unmeasured. Session frequency and revocation behavior are unchanged.

The signed stored output of `1ff23d6a` was 1,654 serialized bytes. A smaller answer would still
pay for a signed request and wait for stored completion. Both clients continue to use the existing
output read. No change shortened the interval before the last trace receipt. Further work there
needs evidence separating transport, queuing and receipt processing, including stream visibility.

## Opening a circuit from the coding agent

[Frontend deployment](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/48601559649)
shipped `ddb1941`. Each chip has an Explorer link alongside the existing Maintenance action.
It follows the execution shown on the chip. A nested link preserves the child identity and the
namespace and scenario supplied by the invocation. The whole-run link remains available.

The [hosted check](../evidence-2026-12-10/links-web.json) reopened `534ed8d6`. Eight drawings
and one version request succeeded. The last frame was at 112.2 s. The check followed the
ask-system-one link, compared all five query values after navigation and counted 52 Explorer
nodes. Opening the link admitted no run. The last two reads in the report belong to Explorer.

Run the verification commands above with `--explorer` to follow a nested link after the drawing
finishes, or `--link-only` to check navigation while the drawing loads. The desktop check also
accepts `--minimize`. Elapsed times start after session verification. Startup reloads, when needed,
are recorded separately.

The [signed desktop check](../evidence-2026-12-10/links-desktop.json) on 0.2.140 reached all
eight drawings in 117.1 s after session verification. Explorer preserved the same five values
and had 51 nodes when sampled. Node counts were sampled as the destination loaded. They are
a rendering check, not an equality test. The [release](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/48601558959)
promoted the tested Windows installer with SHA-256
`89cf38fe055c018376324533547386270e3c5e34d0bafe3b01fb49f7d72ef12d`.

## Live version changes

New turns on [web](../evidence-2026-12-10/before-recovery-fresh-web.json) and
[desktop](../evidence-2026-12-10/before-recovery-fresh-desktop.json) exposed a race.
Several selections can await the same request as more executions arrive. Only the selection
that issued the request saw the instruction to rebuild. Another could retain
`CIRCUIT_PROJECTION_CHANGED`. These files capture the affected frames.

Revision `1e92cd3` handles the rejection in each waiting selection. It can use a complete newer
drawing without storing it under the earlier version. If that drawing lacks the scenarios now
needed, the original reads rebuild the chip. The person can also retry a partially refused
drawing. That action clears the turn's failed reads and checks the version again.

## Hourly traffic check

The [second sample](../evidence-2026-12-10/hourly.json) followed the first by 60 min 57 s.
Matching the statement hash and plan creation time gave 4,867 additional executions and rows
for `0xD9E68203075C14FF`. The [object inventory](../evidence-2026-12-10/sources.json) links
that statement to `analysis.capability_graph_source`. A statement inside that function ran
4,871 more times. These counts overlap.

A separate [semantic definition query](../evidence-2026-12-10/semantic.json) named MECHANIC
and selected definition JSON. The sampled plan returned 74,824 rows in 376 executions, exactly
199 per call. The 199 current definitions occupied 174,192 bytes of SQL JSON storage. Its original
plan disappeared from the second sample, so multiplying by an assumed hourly rate would be
misleading. The connection population also changed from 29 to 28 and cumulative packets written
fell. These observations identify repeated declaration work. They cannot attribute the historical
2 GB per hour to a particular caller or measure bytes on the wire. That part of phase 3 remains open.

## Verification after recovery changed

The [hosted deployment](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/48605876475)
served revision `1e92cd3`. The [fresh browser turn](../evidence-2026-12-10/final-web.json)
reached its final frame at 196.9 s from submission. A drawing returned HTTP 409. The client
recovered automatically, including the original scenario and details reads. All eight layouts
had their words and none reported a read failure. Following ask-system-one opened the correct
child in Explorer. The run outcomes, including unmatched outcomes, are separate from read success.

The client suite passed 185 tests. An additional check within the retained drawing test holds
the first selection open until the repeated invocation arrives. Both waiters use the same request,
the resulting SVG matches the original and no original request is needed for a complete replacement.
A separate assertion covers the incomplete replacement fallback.

The [desktop release](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/48605875942)
published 0.2.141 from the same revision after all four native jobs passed. Authenticode verified
the Windows installer and extracted executable. The published installer SHA-256 matched the
tested artifact, `c3dba5bf3c3a3b6926b17223df70878cbab17c1587955d235205be7245b9e9c0`.
The [fresh Windows turn](../evidence-2026-12-10/final-desktop.json) reached its final frame
at 147.7 s. Its version check and eleven drawing reads succeeded as the live selection grew.
Both final checks verified all eight link destinations against chip and run identity, followed
one nested link and observed 52 nodes with all five requested values preserved. Neither needed
the retry button. Each timing is one staging observation from submission, excluding sign-in.
