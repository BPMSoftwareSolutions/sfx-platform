# Authoring service level indicators

**Status:** measurement definitions supporting the [authoring SLA](authoring-sla.md).
The [objective declarations](authoring-objectives.v1.json) retain authority over targets.
These definitions do not activate proposed performance targets or claim installed automation.

Historical observations are useful before a target exists. An SLI reports what happened;
an SLO sets the required result. Start with retained estate evidence and keep its qualification
visible. The [baseline register](authoring-sli-baselines/README.md) contains actual measurements,
source identities, coverage and reproducible calculation rules.

The [agent-loop indicators](agent-loop-slis.md) specialize these rules for typed
control, progress handling, repeated discovery, inference roles, fulfillment and
frontier intervention. Their [observed baseline](agent-loop-baseline-2026-11-08.json)
records the failure behind the current controller debt; it is not window attainment.

## What “completely authored” measures

The primary duration is the elapsed time from admission of the original canonical authoring
unit to the first evidence-backed qualification of all applicable authoring obligations at the
delivered revisions. Link request, scope/promise, feature, scenario, draft revisions, bindings,
flights, readbacks and completeness assessment. A successful model response, compiled draft,
installed procedure or closed build promise is a stage endpoint, not a substitute for that
qualification. Original feature fulfillment and audience delivery remain separately measured.

Revisions, retries, resumes and forward repairs retain the original unit and start time.
Do not reset the clock at the final successful draft. Preserve the first readiness claim,
including a failed completeness result, and separately record time to qualified repair.
Historical success is assessed against its recorded obligations; it cannot silently establish
compliance with a later completeness profile.

| Indicator | Start → end or calculation | Required qualification |
| --- | --- | --- |
| Full authoring elapsed time | Original admitted authoring unit → first complete exact-revision qualification | Both endpoints and the canonical lineage join; all applicable obligations verified |
| Original request fulfillment time | Original admitted request → evidenced promised outcome delivered to its audience | Acceptance and delivery evidence; build closure alone is insufficient |
| Draft attempt duration | Draft `startedAt` → `recordedAt` | Exact draft identity/digest, ready status, compile result, provider and diagnostics; failed attempts retained |
| Build flight duration | Flight execution start → end | Exact flight, promise, plan revision, expected/actual steps and closure result |
| Time between stages | Prior stage retained → next stage started | Report the interval even if its cause is unclassified; do not label it human wait without evidence |
| Completion within budget | Qualified by deadline / all admitted units whose deadline is due | Predeclared budget/profile, including failed and overdue open units; target activation remains separate |
| First-publication completeness | Complete first claims / all first publication/readiness claims | Existing `AUT-AUTHORING-COMPLETENESS` counting and coverage rules |
| Rework and recovery | Attempts, failure reasons and elapsed interruption → successful continuation | Original unit retained; distinguish new scope/revision from retry and resumed work |
| Compute efficiency | Model usage, calls, attempts and spend per qualified unit | Include failed work; unknown token/cost data is unknown, never zero; wall-clock duration is not model compute |
| Evidence coverage | Joined, timed and qualified units / enumerated eligible population | Also report enumeration coverage, unjoined records, missing endpoints, open/cancelled units and source gaps |

Means and percentiles describe completed durations only when explicitly labelled as such.
Publish their sample size alongside failures, open-unit ages and censored observations from
the same admitted cohort. A completed-only mean must not become the service completion rate.
If the admitted population or joins are unavailable, publish stage diagnostics and identify
the missing join; do not invent an end-to-end average or mark authoring blocked.

## Repeatable historical analysis

1. Read the retained checkpoint and evidence register. Fix the source, environment, owner scope,
   time window, original-unit population and profile/revision before inspecting outcomes.
2. Reuse catalogue, change history, owned artifacts, retained drafts, flight execution reports,
   closure and conversation records. A change-ledger row is not necessarily a unique authoring
   unit. A capability name groups observations but does not establish revision lineage.
3. Project each record into bounded facts: stable identities, references/digests, timestamps,
   stage/status, expected/actual results, diagnostics and available usage. Keep raw source
   references. Process large histories in bounded batches with checkpointed coverage.
4. Use System One for bounded evidence selection, pattern classification and likely causes.
   Its assessment guides investigation; it cannot supply missing timestamps, acceptance or
   authority. Give further reasoning only selected facts and their unresolved questions.
5. Calculate time differences and aggregates deterministically. Reject negative or malformed
   intervals. Record timestamp precision/timezone, percentile method, deduplication keys,
   missing data and selection bias. Never sum overlapping wall-clock intervals as compute.
6. Retain the immutable observation and analysis, update this visible baseline register, and
   append the next bounded evidence-producing action to the durable conversation/checkpoint.
   Later analysis references the prior baseline instead of restarting discovery.

The baseline records exact source digests and run/flight identities. A reader can recover
the retained source through existing estate capabilities; an analysis report is not itself
new execution authority. Known-good retained evidence is sufficient for analysis when a live
trace decoder is unavailable. Do not repeatedly call a failing decoder to recover facts
already available in draft or flight records.

## Continuous improvement

Compare equivalent source/environment/profile and authoring-pattern cohorts over successive
windows: reuse or promotion, composition, new implementation and repair. Keep uncertain pattern
classification explicit; do not infer product acceptance from a name. Separate model/provider
revisions and document any change in coverage before attributing a trend to an improvement.

Choose the next improvement from observed elapsed time, rework and failure concentration.
Retain its expected effect, affected invariant, baseline cohort and follow-up observation.
Check that saved time did not reduce completeness, boundary integrity or progress preservation.
Human review remains visible and attributed; only evidenced pauses allowed by the governing
profile adjust deadline calculations. Optional report production does not gate authoring.

The estate owns authoring identities, classifications, qualification and future measurement
workflow/model bindings. Identity owns model/role evidence. The consumer may display the
published facts generically. This documentation adds no consumer, host or kernel policy.
