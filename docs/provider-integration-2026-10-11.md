# Provider integration review — 2026-10-11

> **Dated record.** It describes what was observed or decided on its date, not current behavior.
> The [product contract](sla/product-contract.md) and [platform SLA](sla/product-sla.md) govern current behavior.

**Accepted on staging at 2026-10-11T22:38:57.691Z:**
[`38180417433`](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/38180417433),
platform `c38f94f`, release `composite-c38f94fcdc58-38180417433-1`.
All eight required gates passed with no omitted scope. Both real browser and
Windows CLI checked 86,400-second session expiry and revocation. Public health
matched the accepted release. The [durable receipt](provider-integration-2026-10-11-acceptance.json)
records the exact artifact IDs, source pins, evidence digests and live checks;
every retained evidence digest was recomputed from the downloaded artifacts.
Prior failures are retained below; the successful run does not establish the
underlying cause of the earlier post-restart callback timeout.

Reviewed provider target: `af6a13a0f9b80465e5d76d21b26b1354c59ffeb8`.
Deployed identity/UI source before this promotion:
`a33b4428ab74d5910f6ea69947bdda5122a7d33f`.
Promoted identity target (including verification/build corrections):
`d95a84a2dfffff4cb193ac9e4c8289f558997cea`.
Installed DAL policy migration: `41340ae`.

| Change | Finding and disposition |
| --- | --- |
| Production identity session request: 30 minutes → one day | Promote with the database policy prerequisite and restored Linux lockfile entries. |
| Removed `net8.0/linux-x64` lockfile sections | Candidate locked publish failed with NU1004. Restore the two provider lockfiles from the previously working pin; corrected Linux publish passes. |
| Composed return edges in `execution-cursor.js` and `traversal.js` | Byte-identical to the corresponding current platform files. No additional integration needed. Existing traversal verification passes against the retained accepted staging capture. |
| Split UI provider packages and consumption evidence | Separate packaging migration. The platform still selects the old aggregate region package and shell footer. Do not advance that pin without updating package identities, versions and digests. The hosted UI app remains stopped. |
| CLI input provider | Source unchanged relative to its own selected commit `86a30842f94c23f866e42eb312991c1c1f5efa88`; retain that pin. |
| DAL `c81bee7` | Identity compiled sources unchanged relative to selected `bcaae40c2447bd9454b6eea9e3e001f0fc61b25b`; retain runtime pin. Its identity lockfile also lost Linux entries, which must be reconciled before any future runtime pin advance. Install the new policy-only migration separately. |

## Verification before the deployment

- Live SQL initially reported a 1,800-second session cap and 900-second idle
  limit. The provider-only change could not produce a day-long session.
- DAL migration `004-one-day-sessions` rollback preflight passed. It verifies
  the 86,400-second cap, validity after 23 hours idle, rejection after 24 hours
  idle, absolute expiry and revocation. After rollback, the original policy and
  zero fixture principals were confirmed. Installation changed one policy row;
  reapplication changed zero. Receipts are in `sfx-dal/identity/verification/`.
- The real provider/DAL suite's new one-day issuance assertion failed before
  migration and passed afterward. All 10 live checks passed, including Argon2,
  rejection, concurrency, throttling, credential/version checks and permissions.
  Test principals, credentials, attempts and sessions were removed. Receipt:
  `sfx-providers/providers/cli-login/verification/one-day-sessions-live.json`.
- All 14 provider security checks passed. Corrected Linux self-contained publish
  with locked dependencies passed against the unchanged pinned DAL. Local SDK
  was 10.0.202; release CI independently builds using its pinned SDK 8.0.408.
- The provider repository's Node suite passed 242/242 with no skips, including
  the split regions, footer, drill-down, token set, hosted API and browser
  consumption checks. These are package checks, not evidence that staging has
  selected those new packages.
- Local full host/circuit integration stopped at HTTP 503 before provider
  dispatch (`stages=0`). It is not counted as successful integration evidence.
  No kernel, credential or estate configuration change was made for this check.

The remaining UI selection work is concrete: the four slots now have separate
`sfx-ui-explorer-region-{header,left-sidebar,middle,right-sidebar}` packages at
0.1.0; `sfx-ui-shell-footer` is 0.2.0; `sfx-ui-provider-drilldown` is 0.1.0;
`sfx-ui-runtime-token-set` is 0.1.1. Their browser entrypoints/assets must be
selected and consumed deliberately. Retaining the old packaged selection for
this identity promotion does not claim that package migration is complete.

## Release verification

The existing browser and Windows CLI acceptance gates now require a fresh
86,400-second session and preserve its expiry in the cookie/secure store.
They still verify revocation. This adds assertions to existing gates, not another
deployment lane. The automatic release's accepted receipt is the proof of the
hosted integration; local SQL/provider verification does not substitute for it.

Negative control against the previous staging image: real wrong-password
rejection passed, valid sign-in succeeded, and the new browser lifetime assertion
failed with `Issued browser session must have the release-configured lifetime`.
This proves the added check detects the still-deployed 30-minute host policy.
The harness revoked its session in cleanup. This local browser check used
Chromium 1228; the release uses its pinned browser tooling.

The first candidate release ([38177531340](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/38177531340))
passed the fresh one-day browser session/cookie assertion. Its later market-price
journey returned `REFUSED / NEEDS_INPUT`: the acceptance objective supplied neither
the required ticker symbol nor region. The candidate was rejected and rolled back.
The fixture now explicitly supplies `AVGO` and `US` to the same capability;
`RETURNED` remains required. This removes dependence on the model guessing missing
contract inputs, while the journey still depends on the live model and market data.
The corrected objective was executed on the restored staging release and returned
`RETURNED` in run `a52f271d-3e55-49b8-997a-2f18a5c5f5b9` at
`2026-10-11T21:54:08Z`, before submitting the follow-up release. An earlier probe
immediately after rollback lost its retained run (`RUN_NOT_FOUND`) and is not
counted as evidence of a completed execution.

The corrected release's first attempt passed the complete browser journey,
including the one-day session/cookie check, execution, SQL capture and revocation.
After the restart check passed, reauthentication in the durable-readback gate
returned HTTP 503, so the image rolled back. Service logs put
`resolve-identity-principal` at 15,067 ms against a 15-second exchange bound;
the acceptance account had no SQL authentication attempt in that post-restart
interval. This is consistent with a callback timeout; its underlying transport
or connection cause is not established. One unchanged release retry was requested;
no gate or expected outcome was removed. This failure remains part of the record.

The unchanged second attempt passed every runtime gate, including post-restart
readback and all 13 Windows CLI checks (one-day expiry included). Finalization
then fetched the first attempt's `staging-release` artifact by its duplicate name,
read that attempt's failed `durable` gate and refused acceptance. Its rollback
ownership check correctly refused to roll back the second attempt's image.

The workflow now passes the exact upload artifact IDs from the release/Windows
producer jobs into finalization; it never selects their evidence by name. This
also handles finish-only reruns. Old evidence remains retained. The pinned
download action supports artifact IDs; actionlint 1.7.12 passes both workflows
and rejects a deliberately missing evidence-producer reference.

The shared identity database policy is installed separately from the image.
An automatic image rollback does not undo it. The old host still requests only
30 minutes, bounded by its own request; existing sessions retain their original
absolute expiry. Idle timeout is now one day, including for existing unexpired
sessions. Attempt lifetime and throttling remain unchanged.
