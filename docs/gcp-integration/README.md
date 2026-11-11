# GCP integration

This folder holds the plan for integrating SideFX with Google Cloud and the material the plan was
built from. Only [`docs/sla/`](../sla/README.md) governs. Everything here is a proposal, a direction
the plan applies, or a dated record.

| Document | What it is |
| --- | --- |
| [Implementation plan](implementation-plan.md) | **Proposal, third revision, 2026-11-11.** One user journey, its promised experience, the service expectations, and the three demonstrations that define the MVP. Start here. |
| [The preferred experience](gcp-integration-preferred-experience.md) | Direction, 2026-11-11. The experience the owner wants: make the user's experience dependable, and prove the loop from need to governed improvement with a real user. The plan applies it. |
| [The shift](gcp-integration-shift.md) | Direction, 2026-11-11. Organize the work around SideFX's real use cases and let infrastructure serve them. The plan applies it. |
| [Catalogue baseline](catalogue-baseline-2026-11-11.json) | Dated record, 2026-11-11. The identity of each live declaration the plan builds on, from published reads that admitted no run. |
| [First plan](first-plan-2026-11-11.md) | Superseded on 2026-11-11. The plan as first written, organized by infrastructure phase. Kept because the current plan defers several of its designs and links to them. |

## Source material

These were copied in from outside this repository as inputs to the plan. None is a SideFX
specification, and none describes this repository's current behavior. Where one disagrees with
`docs/sla/`, `docs/sla/` is right. The first plan's table
[Where the discussion and the product contract differ](first-plan-2026-11-11.md#where-the-discussion-and-the-product-contract-differ)
records each difference that mattered.

| Document | Date | What it is | How the plan uses it |
| --- | --- | --- | --- |
| [Design discussion](../gcp-integration-discussion.md) | 2026-11-11 | A proposed build specification for Google Cloud skills in SideFX. Its capability names are proposals, and it states that no Google Cloud deployment was verified. | Its invariants and experiments. Its organizing idea, a provider-readiness subsystem, was replaced by the two directions above. |
| [Intent as Data](03-Intent-as-Data-Kelsey-Hightower-Kubernetes-and-the-SDA-Platform.md) | 2026-08-11 | A discussion draft that reads an interview about infrastructure as data against SDA's own documents. | The boundary between what Kubernetes owns (physical state) and what a declaration owns (meaning and proof). |
| [Architecture decision rubric](19-sidefx-architecture-decision-rubric.md) | 2026-09-11 | A draft working aid for accounting for architectural decisions. By its own words it is a proposed method, not admitted policy. | The smallest-complete-path starting constraint and the [decision ledger](implementation-plan.md#decision-ledger). |
| [The achieved architecture](27-architecture-achieved.md) | 2026-09-18 | A record of another repository's state on that date. Its relative links point to documents that are not here, and its vocabulary predates the five architecture components. | The rule that adding a mechanic is a kernel change while binding one is data, and the practice of proving a change through the real command surface. |

## Records

Each demonstration closes with a dated record in this folder: run identifiers, plan revisions and
digests, closures, image digests, verifications, the objectives' counts, and what stayed unverified.
None exists yet.
