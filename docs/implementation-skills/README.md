# SideFX implementation skills

These Markdown sources preserve the implementation guidance used by SideFX frontend work.
They belong in Git with their supporting contracts, so a fresh checkout does not depend
on a chat, a local plugin cache or an ignored design ZIP.

**Two rules cover every skill below.** A tool that does a step of the work is a
[deterministic SEJ project in Project code](../sla/product-contract.md#every-tool-is-an-sej-project-in-project-code), made by rule from
its canonical Gherkin. A script may only check.

A capability is called by name, and [the call needs no
endpoint](../sla/product-contract.md#calling-a-capability-needs-no-endpoint). No step of any
skill picks a host or asks for another sign-in to make a capability work.

| Skill | Use |
| --- | --- |
| [Contract-driven development](contract-driven/README.md) | Start with the governing contract. Use visible engineering probes, independent behavioral comparisons, declared changes and live verification after reload. |
| [Live-app inspection](live-app-inspection/SKILL.md) | Inspect the running desktop/web implementation before design or UI changes; record an honest before-state and qualify changes in the real app. |
| [Capability maintenance](capability-maintenance/README.md) | Preserve the five console views, compare the reference projections and adapt published scenario reads. Its estate look draws every capability a run executes, including nested children and grandchildren. |
| [Capability experience](capability-experience/README.md) | Build and keep the second way to watch a run: each capability it executed as the UI component its UI/UX contract describes, drawn by one data-driven engine at `/circuit/experience`, reached by the Experience view in the shell's trail, with its playback export tied out against the scenario circuits and the run's evidence. |
| [Maintenance and the API catalogue](maintenance/README.md) | Build and keep Maintenance and the API catalogue. Maintenance is one page with three ways in: In the estate, Ontology review and MCP catalogue. The API catalogue is drawn by the same engine from the circuit maintenance and API catalogue maintenance designs. Both draw only from published reads, admit runs only on the person's word and draw what no read carries as its absence. Every scene of both designs replays against the page's step. |
| [The coding agent](coding-agent/README.md) | Build and keep the coding agent at `/circuit/agent`: one conversation in the coding agent design's look, the person's conversations as the shell's list. Conversations live in the identity database and the API catalogue's capabilities manage them; the page keeps nothing of one, queries only by route, submits runs only on the person's word and draws a capability not yet published as its absence. |
| [SideFX Foundry](foundry/README.md) | Work on a repository at a pinned commit and inspect the evidence for reconstruction, parity and replacement in both clients. |
| [Formal verification](verification/README.md) | Build and keep Verify and Ledger, two views of Explorer at `/circuit/verification`: every obligation a capability carries, derived by rule from its SEJ or declared as a property, tied on the parts it concerns and standing at what the method that discharged it may claim, never one score. `js/verify.js` works out every disposition under the claim rules, and the ten scenes replay against `js/view.js`. |
| [The frontend kernel](frontend-kernel/README.md) | Build and keep the frontend kernel, `node-page`. It runs the console's converted files as SEJ in the page, in both apps, over `sej/js/sej.js`, with host providers for what only a browser can do. It is part of the SFX platform, not the SDA kernel. The estate detects mechanics and writes SEJ by rule. Convert in use-case order with approval by pattern. A file leaves only when parity holds in a real browser and its fixtures reach every outcome, and its importers then reach its sources through stand-ins. Frontend kernel is a view of the coding agent's place. |
| [Run analysis](run-analysis/README.md) | Build and keep Run analysis at `/circuit/run-analysis`: every kept run read the way an engineer reads a database, in nine documents (Explorer, Run, Check a claim, SQL Studio, Agent session, New run, Analyze, Compare, Evidence package). Its SQL is the API catalogue's one workspace (`live-circuit/circuit/sql/`), and its run views are Maintenance's drawing and the console's evidence model. Its spec reveals, findings, strips, fixture runs, the repair agent's dock and splitters are the shared SEJ engine's (`live-circuit/circuit/sej/`); it keeps only the dock's adapter. It reads only by route, admits only on the person's word and asks no model what happened. Its seven scenes replay against the page's step. |

The Estate Execution Topology and flight experience skills were retired with the Estate
workspace on 2026-12-03. The ontology maintenance skill was retired with its eleven screens
on 2026-12-07, when Maintenance's Ontology review replaced them. They are
[historical records](../README.md#historical-records).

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
