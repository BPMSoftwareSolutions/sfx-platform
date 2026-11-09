# Single selection and direct dispatch

Owner-executed estate amendment, 2026-11-09. Parent contract:
[objective turn control](../../../docs/sla/objective-turn-control.md).

In **sidefx**, execute these files in order:

1. [01-retain-sources.sql](01-retain-sources.sql) — retain the reviewed sources and complete workflow/feature. Existing execution stays selected.
2. [02-activate.sql](02-activate.sql) — install the amended controller and select its matching workflow together.
3. [03-readback.sql](03-readback.sql) — inspect the selected graph, exact module revisions and feature conformance.

Do not rerun earlier packets. Each file is independently repeatable. Activation
cannot discard the source retention already completed by file 01. Its module and
graph changes commit together because each consumes the other. Existing grants,
completed results, historical sources, scenario members and receipts remain.
The comparison of installed revisions belongs to installation, not requests.

```text
Original request
  -> deterministic catalogue ordering
  -> System One: select one capability
  -> DeepSeek: bounded arguments
  -> invoke selected capability directly
  -> consume its outcome, retain actual result, return
```

The front-door inference and eight associated operations are replaced by one
existing SQL-provider operation. The turn's `retain-intent` and `issue` operations
are removed. `decide` returns the dispatch envelope straight to `act`. No no-op
capability replaces either removed call. There are no added runtime checks,
confidence gates, retry policies or domain-specific branches.

Flight requests now use the same selector and registered flight capability as
other requests. The old routed scenario remains declared for compatibility;
the root no longer branches to it. The finish and summary scenarios are retained.
The actual-result and conversation writes remain. The result now carries the
original request for recovery if execution stops before conversation recording;
older dispatch-intent records remain readable.

[workflow.feature](inputs/workflow.feature) covers all preserved scenario members.
[workflow.dsl](inputs/workflow.dsl) is the four-scenario objective contribution;
the two unchanged summary scenarios are composed from the retained base document
into [workflow.json](inputs/workflow.json). The estate's existing compiler compiled
the contribution with no diagnostics. Activation uses the complete document and
the existing declaration, topology and feature writers.

The prior [native run](../../../docs/sla/agent-loop-verifications/2026-11-09-msft-latency/after-removal.md)
took 16.26 seconds inside native execution and 21.915 seconds from admission to
retained completion. The removed System One call and dispatch-intent call accounted
for 1.361 and 0.747 seconds; the removed surrounding operations have additional
cost. Those measurements do **not** establish a new end-to-end latency.

Acceptance requires a fresh ordinary online request to return its visible answer
in **less than 15 seconds**, with one initial System One selection, one bounded
argument call, one child invocation and no pre-dispatch artifact invocation.
Record admission, native return, retained completion and visible reply separately.
The old observations remain failures against the target. A repeated old outcome
is preservation evidence, not a fresh price or latency sample.

Local source checks and native read-only compilation are recorded under
`qualification/`. Installation, resumed OV3 execution and online latency remain
pending owner execution. No API host, runtime kernel or consumer changes are made.

Maintenance: `node tools/estate-engineering/single-selection/build.mjs`, then
`node --test tools/estate-engineering/single-selection/package.test.mjs`.
