# GCP integration

This folder holds the plan for integrating SideFX with Google Cloud and the material the plan was
built from. Only [`docs/sla/`](../sla/README.md) governs. Everything here is a proposal, a direction
the plan applies, or a dated record.

## The plan

| Document | What it is |
| --- | --- |
| [Implementation plan](implementation-plan.md) | **Proposal, fourth revision, 2026-11-11.** What the MVP has to make dependable and what it will demonstrate: the journey, the promised experience, the invariants, the service expectations and the three demonstrations. Start here. |
| [Realization](realization.md) | **Proposal, 2026-11-11.** How the MVP is realized: what each Google Cloud service is for, the provider and its boundary, the route, the delivery, observation and evaluation, what comes after the MVP, and the decision ledger. This is the part that is free to change. |

## The owner's directions

The plan applies all three. Its [coverage table](implementation-plan.md#coverage-of-the-directions)
shows where each element went.

| Document | What it set |
| --- | --- |
| [The shift](gcp-integration-shift.md) | Organize the work around SideFX's real use cases and let infrastructure serve them. |
| [The preferred experience](gcp-integration-preferred-experience.md) | Make the user's experience dependable, and prove the loop from need to governed improvement with a real user. |
| [The MVP strategy](gcp-integration-mvp.md) | One architectural argument: each Google Cloud service supports a specific part of the user's promise, and the MVP tests both the delivery and the rationale. |

## Records

| Document | What it is |
| --- | --- |
| [Catalogue baseline](catalogue-baseline-2026-11-11.json) | Dated record, 2026-11-11. The identity of each live declaration the plan builds on, from published reads that admitted no run. |
| [First plan](first-plan-2026-11-11.md) | Superseded on 2026-11-11. The plan as first written, organized by infrastructure phase. Kept because the realization defers several of its designs and links to them. |

Each demonstration closes with a dated record in this folder: run identifiers, plan revisions and
digests, closures, image digests, verifications, the objectives' counts, and what stayed unverified.
None exists yet.

## Source material

These were copied in from outside this repository as inputs to the plan. None is a SideFX
specification, and none describes this repository's current behavior. Where one disagrees with
`docs/sla/`, `docs/sla/` is right. The first plan's table
[Where the discussion and the product contract differ](first-plan-2026-11-11.md#where-the-discussion-and-the-product-contract-differ)
records each difference that mattered.

| Document | Date | What it is | How the plan uses it |
| --- | --- | --- | --- |
| [Design discussion](../gcp-integration-discussion.md) | 2026-11-11 | A proposed build specification for Google Cloud skills in SideFX. Its capability names are proposals, and it states that no Google Cloud deployment was verified. | Its invariants and experiments. Its organizing idea, a provider-readiness subsystem, was replaced by the directions above. |
| [Intent as Data](03-Intent-as-Data-Kelsey-Hightower-Kubernetes-and-the-SDA-Platform.md) | 2026-08-11 | A discussion draft that reads an interview about infrastructure as data against SDA's own documents. | The boundary between what Kubernetes owns (physical state) and what a declaration owns (meaning and proof). |
| [Architecture decision rubric](19-sidefx-architecture-decision-rubric.md) | 2026-09-11 | A draft working aid for accounting for architectural decisions. By its own words it is a proposed method, not admitted policy. | The smallest-complete-path starting constraint and the [decision ledger](realization.md#decision-ledger). |
| [The achieved architecture](27-architecture-achieved.md) | 2026-09-18 | A record of another repository's state on that date. Its relative links point to documents that are not here, and its vocabulary predates the five architecture components. | The rule that adding a mechanic is a kernel change while binding one is data, and the practice of proving a change through the real command surface. |
