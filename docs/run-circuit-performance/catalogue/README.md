# Circuit drawing rollout, December 10

This is a dated implementation record. The [proposal](../README.md) gives the baseline and targets.

## Catalogue and estate

The API catalogue page admitted the estate SQL and the publisher. The API host and SDA runtime kernel remain unchanged.
The estate owns the projection. The shared platform adapter checks the response before either app draws it.

* [New command inputs](forms.mjs) derive the request model binding from the active catalogue.
* [Map output](map-output.sql) preserves the existing result set and allows the scenario procedure to take the map through an output parameter. Apply once against the reviewed definitions. The catalogue SQL command captures results itself, so a second nested INSERT EXEC fails.
* [Estate installation](install.sql) creates the procedures and keeps successful parts for ten minutes. It checks both source hashes before extracting the eight sets from the reviewed details reader. A later source edit selects the full reader. Review the extraction again before updating either hash.
* [Qualification](qualify.sql) reads one selection twice using output parameters. Check the public routes separately to establish authorization, persistence across requests and drawing equality.

A cold drawing can return layout before its words. Only that miss needs a separate kept-details request. The page checks the model and change stamp once per turn. Any tracked estate change or covered procedure or view edit invalidates reuse across turns. This conservative rule can discard unaffected capabilities. No additional tables were enrolled in change tracking. A version conflict rebuilds the chip with the original reads. Session checks remain on every request.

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
