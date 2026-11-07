> **Reference vocabulary.** These are naming terms. They do not define product obligations;
> the [product contract](sla/product-contract.md) and [platform SLA](sla/product-sla.md) govern current behavior.

## The naming hierarchy

| Term                                        | Meaning                                                 |
| ------------------------------------------- | ------------------------------------------------------- |
| Scenario-Driven Architecture (SDA)          | The architectural paradigm                              |
| Capability Circuit Architecture (CCA)       | The architectural style                                 |
| Integrated Capability Circuit (ICC)         | The governed executable capability                      |
| Canonical Scenario Circuit Blueprint (CSCB) | The authoritative diagram structure                     |
| Live Scenario Circuit                       | The blueprint with observed execution evidence overlaid |

## Why this name fits

Looking at your diagram, it has a very specific visual grammar:

- Capability boundary — the enclosing semantic authority.
- GIVEN / INPUT — admitted conditions and data.
- WHEN / EVENT — the responsibility being executed.
- THEN / OUTCOME — the promised experience and dispositions.
- Execution circuit — ordered operations, typed connections, and junctions.
- Provider altitude — independently resolved providers above the execution path.
- Observation / telemetry — execution evidence illuminating the declared circuit.

This is much more specific than a workflow diagram, flowchart, or architecture diagram.

The defining feature is that the same structure represents both the declared design and its observed execution, without requiring a second diagram.

## I would formalize two terms

1\. Canonical Scenario Circuit Blueprint (CSCB)

The structural specification and visual grammar. This is the template that every scenario must preserve, whether it represents authentication, provider inspection, database execution, or a physical effect.

2\. Live Scenario Circuit Blueprint (LSCB)

The same canonical blueprint with live or recorded execution testimony projected onto its cells and connections.

The distinction matters:

```
CANONICAL SCENARIO CIRCUIT BLUEPRINT
              +
       EXECUTION TESTIMONY
              =
   LIVE SCENARIO CIRCUIT BLUEPRINT
```

And I'd give the template a stable projection identity:

`sidefx-scenario-circuit-blueprint.v1`

That way, PowerPoint slides, the Circuit Explorer, training materials, and provider drilldowns all reference one declared diagram grammar.

My favorite part of this name: we're not calling it a UI diagram. We're naming the architectural structure that the UI is responsible for faithfully revealing.

The UI can change. The provider can change. The presentation technology can change.

The Canonical Scenario Circuit Blueprint remains the design.