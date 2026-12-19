# Formal verification adoption, December 19, 2026

Dated engineering record, kept as each step lands. The [product contract](../sla/product-contract.md) governs. See the
[implementation guide](../implementation-skills/verification/README.md) and the
[needs](../request-verification-backends-2026-12-19.md). The adoption commits name the design revision they were read at.

Verification is two views of Explorer, Verify and Ledger, and the shared engine's wherever a circuit is drawn (the owner's two
decisions below). Its ten scenes are the acceptance: `concurrency`, `counterexample`, `coverage`, `equivalence`, `fulfillment`,
`idempotency`, `kernels`, `obligations`, `routing` and `trace`.

## Where the work stands

| Step | State |
|---|---|
| 0. The shared engine, the coding agent and the Foundry | In this repository. Their pages, modules and coverage evidence are present. Their own live acceptance stays open in their records |
| 1. The governing documents | Done on December 19. The owner's two decisions below are added to them |
| 2. The view and its data | Done on December 19: Verify and Ledger in Explorer's views, the page, its 16 contracts and 8 served documents. Tests 1 and 4 pass. The catalogue's consumer document moves to step 5, where each need is made |
| 3. The methods | Done on December 19. Test 3 passes over 100 method results, every capability at every state |
| 4. The two views and the replay | Tests 2 and 5 pass: 10 scenes, 94 beats, each ending on its saving. The local inspection runs in both apps. The design's stylesheet is carried, 568 of 568 declarations. Both apps' shell parity was recorded again (251 of 251 cells each). The captures are not yet shot |
| 4a. Verification wherever a circuit is drawn | Decided on December 19. Not started |
| 4b. The proof of the gain | Decided on December 19. The measurements below are designed, not yet run |
| 5. The needs | None served |
| 6. The live verification | Waits on `obligations-by-rule` and `bounded-exploration` |
| 7. The owner's local proof and one push | Waits on steps 2 to 6 |

## The owner's decisions, December 19

**Verification is reachable wherever a circuit is observable.** The owner: “formal verification/inspection should be
achievable anywhere a circuit is observable (coding agent, maintenance, frontend kernel, sidefx foundry, API catalogue, run
analysis, etc.)”. Every circuit is drawn by the shared engine's `drawCircuit`. Where a page lets a person inspect a circuit, the
engine draws Verify beside its Fixtures control. Pressed, Verify opens in place over the circuit's own pane, as Fixtures does:
- the obligations derived by rule from that circuit's own SEJ, each tied on the parts it concerns;
- the decisions that need no run, worked out;
- each method that runs a fixture or a point, waiting on the person's Run;
- the link to Explorer's Verify and Ledger, the whole views.

So the pure verifier (`verify.js` and `reader.js`), its claim rules and its derive rules move into the shared engine
(`live-circuit/circuit/sej/`). Explorer's two views and every other page import it from there and keep no copy. Opening Verify
admits no run, as opening any view doesn't.

**The gain is proved on real work, never simulated.** The owner: “we must prove that formal verification significantly improves
and accelerates our productivity to refactor code into SEJ and repair existing circuits in the estate.” The design's Saves tile
counts what a scene saved from its simulated runs, and it says it is simulated. The proof counts only retained, real work, in two
kinds:
- **Code turned into SEJ:**
  - a frontend kernel conversion (`docs/frontend-kernel/`, its kept writings, parity runs and rule revisions);
  - a coding agent's reading of a codebase;
  - the Foundry's writing of a method.
- **A circuit the estate keeps, repaired:** a Maintenance finding or an API catalogue revision, from finding to a verified
  fixture run. Read from the identity database's runs through published reads.

It is measured twice:
1. **Looking back, at work done without verification.** Every difference that parity or a fixture run found after a writing or a
   repair landed is put to verification on that same kept revision, in memory, with no run admitted. Would a derived obligation or
   a method have found it first? If so, before which run, and what would it have spared: writings, rule revisions, parity rounds or
   admitted runs? Each answer comes from the kept revision and its runs, never from a judgement.
2. **Looking forward, at the next work done with verification in the loop.** Each measure is compared with what the kept history
   gives for the same measure:
   - for a conversion: the writings and parity rounds to parity, the kernel executions, the person's presses and the time taken;
   - for a repair: the runs admitted from finding to verified repair, the time taken, and whether it was opened again.

*Proposed targets, until the owner settles what “significantly” is:*
- **Conversions:** the median parity rounds to parity are at most half the baseline's.
- **Repairs:** the median runs admitted, and the median time, from finding to verified repair are each at most half the
  baseline's.
- **Correctness:** nothing gets worse. No repair is opened again, and no conversion's parity breaks later.

Each figure is counted from retained evidence. Each is reported only within groups qualified by source, environment and
revision, as the platform SLA reports attainment. Each is kept beside the runs it was counted from.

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
