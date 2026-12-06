# SideFX implementation skills

These Markdown sources preserve the implementation guidance used by SideFX frontend work.
They belong in Git with their supporting contracts, so a fresh checkout does not depend
on a chat, a local plugin cache or an ignored design ZIP.

| Skill | Use |
| --- | --- |
| [Live-app inspection](live-app-inspection/SKILL.md) | Inspect the running desktop/web implementation before design or UI changes; record an honest before-state and qualify changes in the real app. |
| [Capability maintenance](capability-maintenance/README.md) | Preserve the five console views, compare the reference projections and adapt published scenario reads. Its estate look draws every capability a run executes, including nested children and grandchildren. |
| [Capability experience](capability-experience/README.md) | Build and keep the second way to watch a run: each capability it executed as the UI component its UI/UX contract describes, drawn by one data-driven engine at `/circuit/experience`, reached by the Experience view in the shell's trail, with its playback export tied out against the scenario circuits and the run's evidence. |
| [Ontology maintenance](ontology-maintenance/README.md) | Build and keep the eleven screens that review the estate's declarations as one ontology at `/circuit/ontology/<screen>`. They draw only from published reads, and read the sample only when the person runs the checks. The review is tied out against the design's documents laid out from the same reads. |

The Estate Execution Topology and flight experience skills were retired with the Estate
workspace on 2026-12-03. They are [historical records](../README.md#historical-records).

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
