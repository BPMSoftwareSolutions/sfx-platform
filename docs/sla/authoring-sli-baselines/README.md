# Authoring SLI baseline register

Actual measurements supporting the [authoring SLA](../authoring-sla.md), using the
[SLI definitions and repeatable analysis procedure](../authoring-slis.md).
An observation is not a new SLO target or an attainment claim.

| Baseline | Measured coverage | Principal findings |
| --- | --- | --- |
| [2026-11-08: retained drafts and linked builds](2026-11-08.md), [evidence and calculations](2026-11-08.json) | 40 retained drafts across 18 capability names, 2026-10-22 through 2026-11-07; four selected build flights on 2026-11-07 | Draft mean 61.7 s; build mean 88.0 s; final-draft-start to build-end mean 51.9 min, mostly an unclassified interval between stages. Full original-intent-to-qualified-authoring mean remains unmeasured. |
| [2026-11-08: financial capability family](../../analysis/financial-capability-authoring-2026-11-08/README.md), [SQL inspection](../../analysis/financial-capability-authoring-2026-11-08/sql-map.md) | 13 targets; 23 DSL registrations; seven original-source-linked declaration flights covering eight targets, 2026-10-22 through 2026-10-25; 93 retained operational runs | Declaration-flight mean 93.542479 s, median 83.444509 s. All 13 linked feature descriptions and embedded scenario revisions need reconciliation. Full authoring latency and qualified completeness attainment remain unmeasured; this cohort is not directly comparable to the draft/build cohort above. |
| [2026-11-08: objective-agent loop](../agent-loop-slis.md#actual-diagnostic-baseline), [retained fields and calculations](../agent-loop-baseline-2026-11-08.json) | One selected failed staging repair run; 16 recorded turns, incomplete per-turn binding and usage coverage | 96.117 s; 13 executed calls, two rejected repeats and one schema-resolution interruption. Host completed with exit zero; objective NOT_FULFILLED, pursuit NO_PROGRESS. Diagnostic controller debt, not window attainment or original-request latency. |

Append observations rather than overwriting history. Compare the same qualified population,
environment, authoring pattern and revisions, and state coverage changes. Failed attempts and
open obligations remain visible. Retained evidence and resumable work do not expire because
a later model session lacks their context.
