# Request: bring the estate's retained activity up to date

Dated record, 2026-12-03. Addressed to the estate owner. Not yet sent.

## What Explorer needs

Explorer's estate home lists runs across the estate, of every capability (the
[product contract](sla/product-contract.md#invariants-enforcement-and-evidence),
*One observability surface*). The list draws on two sources. The first is the
runs the API host's live channel has carried since the page opened. The second
is the estate's retained activity, read through the API host with
`GET /sfx/v1/estate-execution/activity?start&end&asOf`, one window of up to
24 hours. Runs older than the page reach the list only through that read.

## What the read returned

At 2026-12-03T18:30:31.616Z, for the 24 hours ending then, the read returned
`estate-activity-result.v1` with status `READ` and:

- `coverage.through` = `2026-11-26T01:44:24.7520000Z`, `coverage.complete` = `false`
- `counts.admittedInstances` = 0, `note` = "no matching observations"
- `missingNested` = 13 of `expectedNested` 13:
  `resolve-equity-market-price-evidence-v2` (12) and
  `generate-executive-financial-report` (1)

In the same window, a bounded read of the live channel (`/events?since=0&bound=20`)
held 11 runs of `request-capability-from-objective-v3`, the first seen at
2026-12-03T11:48:00Z and the last ending at 17:54:07Z. The retained activity counts
none of them; its coverage stops about a week earlier. The cause has not been established.
The activity facts come from the estate-declared
`capture-estate-live-observation-facts` (source `platform-hosted-execution-v1`).

## Request

Bring the retained activity's coverage forward to the present and keep it
current, so that a run older than the page appears in the estate home.

Until then, Explorer shows the coverage boundary and offers the 24 hours before
it. A run that is newer than the coverage and older than the page can still be
opened by its ID.
