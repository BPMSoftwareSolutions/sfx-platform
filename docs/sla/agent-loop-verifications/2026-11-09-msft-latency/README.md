# Native MSFT lookup latency and added state revalidation

**Status:** dated evidence, 2026-11-09. Two completed requests, not window attainment.
Owner expectation: a simple online price question is answered in less than 15 seconds.

Subsequent observation: the [post-removal run and call map](after-removal.md)
completed in 21.91 seconds and explains the remaining calls before EV2. The two
original slow observations below remain unchanged.

Both runs asked `What's MSFT's market price today?`, completed one objective turn,
invoked `resolve-equity-market-price-evidence-v2` once and returned `ANSWERED`.

| Measured interval | First run | Second run |
| --- | ---: | ---: |
| Admission to retained completion | 130.10 s | 92.81 s |
| Native run start to exit | 124.54 s | 90.03 s |
| Estate control cells | 109.57 s | 76.51 s |
| Two System One calls and one DeepSeek call, including their invocation overhead | 5.11 s | 4.18 s |
| Price capability, including its nested calls | 1.35 s | 1.97 s |
| Persistence and fixed no-op invocations | 1.81 s | 1.95 s |
| Remaining admission/startup, inter-cell and finishing intervals | 12.27 s | 8.20 s |

Runs: `9acf3f2d-b1f7-583a-6d13-a29ec06bb072` and
`6077a3f9-e508-31e6-27e6-319c1bfa8119` (the screenshot).
The table's category timings are disjoint root mechanic cells; nested HTTP timings
must not be added again. Browser rendering time was not captured.

## Why the circuit contains those capabilities

- `ask-system-one` twice: the front door ranks routes/tools/memory; the turn selector
  binds the capability and whole-request coverage. Both chose the price route.
- `ask-model` once: DeepSeek supplied the bounded MSFT/US arguments.
- `http-exchange` four times: the two System One calls, DeepSeek and one price-provider call.
- `resolve-equity-market-price-evidence-v2` once: the business capability.
- `skip-provider-exchange` twice: unused provider branches inside that capability;
  these are not two more quote requests.
- `apply-declared-change` three times: dispatch intent, actual turn result and final
  conversation retention. These are content writes, not feature engineering.
- `read-dsl-authoring-fingerprint` once: the existing fixed no-op target for a finish
  phase with nothing to remember. Its duration is included above.

The screenshot was partial. Its pending outcomes and invocation counts are not the
completed-run totals. The complete traces each contain 1,159 events and report no
gaps. The two executions have the same call structure, with no selection retry loop.

## Dominant cost and ownership

`analysis.objective_loop_state_assert_v1` is an estate stored procedure introduced
in the session-state repair. The controller invokes it twice per phase. It is not
a model, agent, capability chosen by System One, or MSFT business rule.

The [SQL counter snapshot](sql-metrics.json) records 20 controller executions totaling
182.85 seconds and 40 nested state assertions totaling 180.09 seconds, with
48,915,656 logical reads in the assertion. These are overlapping cached aggregate
timings, not 362.94 seconds of additional latency or independent per-run profiles.

The [cached plan and installed procedure](state-plan.json) show the assertion's
correlated `COUNT_BIG` was transformed into a content-table scan and hash join.
The scan estimates 51,556 rows and evaluates content integrity before joining to
the small session reference set. A unique index on `content_digest` exists. The
plan does not use it to seek just those referenced payloads. Row counts are
estimates; the logical-read counters and elapsed times are actual cached counters.

This identifies the repeated state assertion as the dominant controller cost.
The first run spent 33.06 seconds more in estate control cells; both used the same
path. The evidence does not establish whether cache warmth, contention or service
capacity caused that variation. Do not attribute it to a more difficult question.

**Owner correction:** remove the added per-phase validation, not optimize the scan
or add another validation policy. The [maintained removal](../../../../tools/estate-engineering/remove-state-revalidation/README.md)
deletes the two calls and their key-list construction while preserving stored work.
It has not been installed or qualified online in this record.

Both runs miss the owner's target. Eliminating this dominant cost alone does not
prove end-to-end delivery under 15 seconds: inference, persistence, admission and
completion time remain measured work. The returned reply is also raw JSON; this
latency investigation does not claim to restore the intended prose UX.

## Reproduce

Run [recent.sql](queries/recent.sql) on identity and
[sql-metrics.sql](queries/sql-metrics.sql) / [state-plan.sql](queries/state-plan.sql)
on the estate through the declared reader or the owner's SQL tooling. They are
read-only. [readback-runs.json](readback-runs.json) identifies these actual reads.
Metrics and plans are time-dependent snapshots.

`node docs/sla/agent-loop-verifications/2026-11-09-msft-latency/analyze.mjs`
recomputes [findings.json](findings.json) from the retained projected native
[events](events.json), [run rows](recent-runs.json) and SQL counter snapshot.
[provenance.json](provenance.json) hashes the private original CLI envelopes;
HTTP headers and unrelated payloads are excluded from the committed projection.
