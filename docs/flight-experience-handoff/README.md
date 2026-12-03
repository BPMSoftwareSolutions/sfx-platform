# Flight experience implementation handoff

> **Historical — Estate workspace retired (2026-12-03).** The separate Estate workspace at
> `/circuit/estate` and its flight screens were removed. Explorer's [capability console](../implementation-skills/capability-maintenance/README.md),
> whose estate look draws a run and every nested execution, is the only estate observability
> surface ([product contract](../sla/product-contract.md#invariants-enforcement-and-evidence)).
> Retained as a design record, not current behavior.

This directory is the durable source for implementing flight plan review, recording,
whole-flight monitoring and evaluation in the existing SideFX Estate workspace.

- [Implementation skill](flight-experience-implementation/SKILL.md)
- [Frontend requirements and backend reconciliation](frontend-requirements.md)
- [Screen and read/write contracts](flight-design-contract.json)
- [Proposed PM tasks and verification requirements](pm-intake.json)
- [Shared live-app inspection skill](../implementation-skills/live-app-inspection/SKILL.md)
- [Implemented consumer, verification and remaining owner integration](../flight-service-integration.md)

The JSON files preserve the 2026-10-18 design proposal. Their logical R01–R10/W01–W08
identifiers are not installed capabilityRefs or endpoint names. The 2026-10-19 backend
reconciliation in the requirements records the later owner evidence and the remaining
host/UI boundary. Keep deployed readiness separate from schema installation.

The earlier copy under `artifacts/flight-experience-design-2026-10-18/handoff` is a
design snapshot. Use this directory for ongoing skill and contract maintenance.
Asset paths in the design JSON resolve against
`artifacts/flight-experience-design-2026-10-18/`, not this directory. The
13-slide deck, selected image assets and ZIP are optional visual references in that
ignored folder; the workflow and acceptance requirements are retained here in Markdown.

The PM intake remains proposed and unlogged. Null capabilityRefs and empty skill pins
are intentional until the owners map/register them and verify readback. Committing this
directory does not register a skill or create project tasks.
