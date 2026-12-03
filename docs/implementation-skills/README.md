# SideFX implementation skills

These Markdown sources preserve the implementation guidance used by SideFX frontend work.
They belong in Git with their supporting contracts, so a fresh checkout does not depend
on a chat, a local plugin cache or an ignored design ZIP.

| Skill | Use |
| --- | --- |
| [Live-app inspection](live-app-inspection/SKILL.md) | Inspect the running desktop/web implementation before design or UI changes; record an honest before-state and qualify changes in the real app. |
| [Capability maintenance](capability-maintenance/README.md) | Preserve the five console views, compare the reference projections and adapt published scenario reads. |
| [Estate Execution Topology](../estate-execution-topology-handoff/estate-execution-topology-implementation/SKILL.md) | Implement estate topology, execution identity, nested evidence, coverage and replay. |
| [Flight experience](../flight-experience-handoff/flight-experience-implementation/SKILL.md) | Implement saved-plan review, human Record, preloaded circuits, flight monitoring and intended/observed/claimed evaluation. |

The [flight requirements](../flight-experience-handoff/frontend-requirements.md) include
the backend reconciliation and acceptance boundary. The [flight handoff](../flight-experience-handoff/README.md)
links its machine-readable contracts and PM intake.

## Repository source and estate registration

A committed SKILL.md is durable implementation documentation. It is not proof that the
estate has registered the skill, assigned a revision or pinned it to a specialization/task.
Use the owner registration/readback workflow before reporting those states.

For PM intake, supply the Markdown body as proposed `skill_md`, actual registered
`capabilityRef` bindings where verified, concrete capability gaps where absent, owners,
dependencies and separate before-state/after-state evidence. Preserve the distinction
between a prepared request and a successful owner write.

The Computer Use plugin provides environment-specific API instructions outside this
repository. The repo-owned live-app inspection skill records the SideFX workflow and
acceptance requirements without copying or pinning that plugin's changing APIs.
Agents should load the installed tool's instructions when using it.

## Maintenance

Edit these repository sources when the implementation workflow changes. Update adjacent
contracts and their Markdown requirements together. Keep original dated design proposals
distinguishable from installed behavior and deployment evidence.

Use ignored `artifacts/` for generated slides, images and preview packages. Those files
may supplement the skills, but must not contain the only copy of required implementation
guidance. Keep the index and links in AGENTS.md and README.md current.
