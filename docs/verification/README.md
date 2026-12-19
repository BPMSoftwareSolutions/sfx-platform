# Formal verification adoption, December 19, 2026

Dated engineering record, kept as each step lands. The [product contract](../sla/product-contract.md) governs. See the
[implementation guide](../implementation-skills/verification/README.md) and the
[needs](../request-verification-backends-2026-12-19.md). The adoption commits name the design revision they were read at.

Verification is two views of Explorer, Verify and Ledger. Its ten scenes are the acceptance: `concurrency`, `counterexample`,
`coverage`, `equivalence`, `fulfillment`, `idempotency`, `kernels`, `obligations`, `routing` and `trace`.

## Where the work stands

| Step | State |
|---|---|
| 0. The shared engine, the coding agent and the Foundry | In this repository. Their pages, modules and coverage evidence are present. Their own live acceptance stays open in their records |
| 1. The governing documents | Done on December 19 |
| 2. The view and its data | Not started |
| 3. The methods | Not started |
| 4. The two views and the replay | Not started |
| 5. The needs | None served |
| 6. The live verification | Waits on `obligations-by-rule` and `bounded-exploration` |
| 7. The owner's local proof and one push | Waits on steps 2 to 6 |

## Step 1, the governing documents

- The [product contract](../sla/product-contract.md#invariants-enforcement-and-evidence) has the Formal verification row after
  SideFX Foundry.
- [AGENTS.md](../../AGENTS.md) names `verification/`, `js/verify.js`, the claim rules and the replay.
- The [implementation guide](../implementation-skills/verification/README.md) is indexed in the
  [skill index](../implementation-skills/README.md).
- The [request](../request-verification-backends-2026-12-19.md) holds the fifteen needs, what meets each, and the ten
  capabilities the intent proposed, reconciled to seven already held and three new.

## What is served, and what is design evidence

Only the surface's own data is served: its words, look, fitted boxes, glyph roles, use cases, needs, claim rules and reading rules.
The design's scenes, subject, declared obligations, acts, provider models, kernel observations, invocations, store records, solver
receipts, the pickup hold's SEJ and its edits are its simulation. Under the product contract's projection fidelity no client ships
synthetic data, so they are kept as design evidence in `docs/verification/design/` for the replay and the local inspection, as
the Foundry's inputs are. This is the one place the adoption departs from the plan's file list, which put them in the page's
`data/`. The live page reads the estate's declaration of `governed-formal-verification` and its delivery evidence by identity and
digest, and keeps no copy.
