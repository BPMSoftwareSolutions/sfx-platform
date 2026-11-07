# Estate live-delivery failure — run 40418478341

> **Dated record.** It describes what was observed or decided on its date, not current behavior.
> The [product contract](sla/product-contract.md) and [platform SLA](sla/product-sla.md) govern current behavior.

The release failed in the browser gate, after the requested `staging-node-delivery` case passed on the deployed candidate. Rollback restored the previous accepted image.

## Request and result

The requested smoke proves that the installed consumer CLI, using its machine credential and unchanged staging origin, reaches the declared Node kernel, returns both semver outcomes, and reopens the resulting runs with the release's delivery provenance. C# is the control; Python has its separate explicit-target availability case.

All four cases passed on `composite-69741689aa27-40418478341-1`. This is proof of that deployed candidate, not a claim that the rolled-back endpoint still carries the fix. X14 remains open until a release is accepted.

## Evidence

[Actions run](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40418478341), critical release job 121907512290. The `staging-release` artifact contains `kernel-targets.json`, `browser/run.json`, `browser/capture.sse`, `browser/estate-samples.json`, `browser/failed.json` and `browser/run-attribution.json`. The finalization artifact contains `rollback.json`.

The committed [redacted evidence](evidence/estate-delivery-failure-40418478341.json) records source hashes, run identities, delivery timing, missing roots and rollback. It excludes credentials and capability inputs/outputs.

The browser run `dcaa365c-cb94-454b-930c-f041fbdbe076` completed with 2,514 events and 13 graphs. Sign-in and principal attribution passed. Estate rendered nine exact executions, with valid parent/child links. The last shared-feed event retained for this run was cursor 1,790, recorded by the API at 23:30:50.457Z and admitted by the observer at 23:31:23.648Z: **33,191 ms later**. The four later roots were absent from the rendered samples. No browser script errors were recorded.

This locates the observed delay before browser delivery: the observer's own `receivedAt` already lags the API's `recordedAt`. The platform bridge serializes one HTTP POST per event and did not consume response bodies. Concurrent executions share that queue. The browser verifier separately assumed completion on the run API implied completed delivery on the independent shared stream. Neither evidence proves a Node routing regression or a semantic capability failure.

## Repair

- Share one bounded, ordered batch publisher between the packaged and local API hosts. Flush immediately without a batching timer. Consume each acknowledgement and require its accepted count to match the batch. Bound queued bytes/events and record size; fail visibly on overflow, partial acknowledgement or uncertain delivery. Never retry an uncertain write.
- Preserve API event identity, payload, FIFO ordering and observer sequence assignment.
- In browser acceptance, select Invoked from the same live subscription and await the exact rendered run/root membership using DOM changes and a bounded deadline. Record missing roots on failure. Preserve the independent requirement that a nonterminal execution was visible before the run ended, exact instance counts, actual parent links, and no database activity reads.
- Keep the critical gate and rollback. No SDA, estate declaration, identity schema, signing or kernel pin changes.

## Verification

Local deterministic tests exercise a blocked acknowledgement followed by the incident-sized 2,514-event burst: 21 ordered requests, no concurrent writes, no missing events. Additional tests cover UTF-8 byte bounds, immutable queued payloads, partial/refused/uncertain acknowledgements, and visible overflow. Both real host entrypoints pass their concurrent-run bridge test. The affected offline transport, live projection, packaging and SSE gates pass.

Browser qualification and deployment results are recorded below when available. Synthetic transport tests are not a claim of deployed acceptance.

The local browser test passes with the real observer SSE and application UI, including delayed child delivery and a missing-child negative case. Local tooling was Playwright 1.63.0 with the already installed Chromium headless shell 1234; downloading its matched 1243 shell timed out. The release-pinned browser remains a required CI qualification. This local browser test uses synthetic producer/identity fixtures, not the staging estate.
