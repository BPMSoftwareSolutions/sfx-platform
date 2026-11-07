# Qualification of the original baseline

The nine original v1 JSON records are preserved unchanged under `v1/`. Each v2 ledger projection
links to the original bytes and their SHA-256. Version 1.1 qualification was recorded on
2026-11-07; it is not a new live test or retroactive v1.0 attainment claim.

| Evidence | Disposition | Reason |
| --- | --- | --- |
| Three retired composite releases | Out of scope | Different release surface from the governed standalone frontend; one record also inferred an exact time from a date. |
| Demo `say-hello-world` view and browser run | Out of scope | Demo capabilities are excluded from release acceptance. |
| Operational CLI run `890c91f6-d6c9-966d-203b-e7c3ae8729d4` | Eligible | The retained cutover narrative names the operational invocation, committed receipt and independent read of 99 events with zero gaps. Split from the mixed demo aggregate. |
| Standalone frontend cutover release | Eligible | Retained governed hostname, revision, image digest and protected-page boundary. |
| Installer aggregate | Unverified | Native metadata/hashes do not by themselves establish independent delivered-byte and signature receipts for each counted entry. |
| Session aggregate | Unverified | Cookie custody/logout evidence does not establish every expiry/replacement/private-view criterion in the objective. |
| Explicit-failure aggregate | Unverified | The cited narrative records HTTP 501 without establishing the named refusal or rendered unavailable state. |

The tracker exposes all withheld records and reasons. They are neither successful samples nor
dependency exclusions. A later independent qualification adds a correction with evidence and a
new recording time; it does not edit the original bytes or earlier results.
