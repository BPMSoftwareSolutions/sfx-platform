# Estate Execution Topology implementation

> **Historical — Estate workspace retired (2026-12-03).** The separate Estate workspace at
> `/circuit/estate` and its flight screens were removed. Explorer's [capability console](../implementation-skills/capability-maintenance/README.md),
> whose estate look draws a run and every nested execution, is the only estate observability
> surface ([product contract](../sla/product-contract.md#invariants-enforcement-and-evidence)).
> Retained as a design record, not current behavior.

The seven screen areas are implemented at `/circuit/estate`, with an Estate link in
Capability Explorer. They use the original SFX logo, navy/cyan theme and the existing
canonical nested circuit renderer. Linear and Combined remain the defaults.

The same screens are now integrated into the desktop's **Estate** workspace tab.
See [desktop integration and qualification](../desktop-estate-execution.md) for
native navigation, authentication, package custody and the remaining owner service gap.

## Local review

```text
node tools/live-circuit/preview-estate.mjs --fixtures --port=8792
```

Open [the local review](http://localhost:8792/). Its identity and telemetry are explicitly
synthetic. The entry opens a retained interval; it does not execute any capability.
Select **Objective participant → fixture:parent** for the composed nested renderer,
or **Market evidence** for distinct concurrent instances. Some instance detail captures
are intentionally unavailable. Coverage and Intervals expose the gap/playback cases.

For actual hosted reads, use the existing `tools/live-circuit/start-explorer.mjs`
launcher and visit `/circuit/estate`. The approved projection endpoint is not configured
by this task. An unconfigured host reports `ESTATE_PROJECTION_NOT_CONFIGURED`; it does
not turn mockups or principal run history into estate data.

## Delivered

- Canonical topology with admitted structural links and separately evidenced calls.
- Distinct execution counts, consumer grouping and instance pagination.
- Recorded ingress and immediate parent/call-site provenance; separate session context.
- Read-only execution/cell/provider/receipt drill-down using existing scene and run APIs.
- Explicit source, authorization, unresolved identity, revision and missing-return states.
- Captured-time playback, no future admission/outcome display, resumable observation reads,
  and return navigation that preserves selection and interval.
- [Backend requirement/owner/acceptance map](frontend-requirements.md),
  [proposed projection contract](projection-contract.md), [PM intake metadata](pm-intake.json)
  and [implementation skill Markdown](estate-execution-topology-implementation/SKILL.md).

## Verification and limits

See [before-state evidence](evidence/before.json) and [after-state evidence](evidence/after.json).
The local checks cover the candidate UI/transport contract and reuse existing circuit
regressions. They do not qualify installed owner services, SDA conformance or a deployed
release. The task has not written tracker records, registered/pinned a skill, changed estate
meaning, changed identity schema, invoked a live capability or deployed anything.

Live estate projection, authenticated ingress/correlation coverage, resource-specific
invocation eligibility and owner writes/readback remain dependencies. Fresh independent
invocations from two surfaces, exact live concurrent/nested evidence and Sidney's observation
remain **pending**. No acceptance result is inferred from these synthetic screenshots.

The shared working tree already contained website/access/enrollment changes. Those edits
were preserved. This implementation adds narrow route/gate hooks to those files and fixes
the indentation of their existing website browser workflow step so the workflow parses.
It depends on that shared access-gate work; it is not a standalone cherry-pick over clean HEAD.
