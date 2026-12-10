# Run analysis: the record of its adoption

Dated record, from 2026-12-10. It is kept as each step lands. The current guide is
[the run analysis skill](../implementation-skills/run-analysis/README.md), and the
[product contract](../sla/product-contract.md) governs through its row *Run analysis*.

Run analysis is adopted from the sfx-website run analysis design at `dad04987`. The design was read once, as the
specification, and written into sfx-platform's own source. From then on those files are sfx-platform's, changed in
place. Nothing in sfx-platform reads, imports, links or pins sfx-website.

What the backend must add is [the request](../request-run-analysis-backends-2026-12-10.md).

## The steps

| Step | What | State |
| --- | --- | --- |
| 1 | The governing documents: the product contract's rows *One shell* and *Run analysis*, `AGENTS.md`, the skill, the SQL section of `docs/maintenance/README.md`, the request and this record | Done, 2026-12-10 |
| 2 | The place and the page's data: the place in the shell, the page mounted with its layout, contracts and data; SQL's modules moved to `live-circuit/circuit/sql/`; `scenes.json.gz` made from the design. Tests 1, 4 and 5 | In progress |
| 3 | The documents from the kept evidence: Explorer, Run, Check a claim, SQL Studio with the agent, Agent session, New run, Analyze, Compare and Evidence package. Tests 2 and 3 | |
| 4 | The needs, each made in order and its scene checked live | |
| 5 | The links: *Analyze* from Explorer, *Watch live in Explorer*, the coding agent's claim lines with `back` | |
| 6 | The owner's local proof, then one push on the owner's word | |

