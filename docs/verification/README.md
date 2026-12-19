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
| 4a. Verification wherever a circuit is drawn | Deployed at e844af8c: Verify beside every Fixtures control, the verifier in the engine ([below](#step-4a-verification-wherever-a-circuit-is-drawn)). Seen live in both apps in the API catalogue, the console and Maintenance. Faces claim nothing until their providers' contracts are carried. 23 of the frontend kernel's 24 documents proved again |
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

## Step 4a, verification wherever a circuit is drawn

**What moved into the engine.** The verifier, its reader and its claim rules are now the shared engine's:
`live-circuit/circuit/sej/js/verify.js`, `sej/js/verify-reader.js` and `sej/data/dispositions.json` (contract
`sej/contracts/dispositions.schema.json`). Explorer's views import them from there and keep no copy.

**What is added.**
- `sej/data/verify.json` (contract `sej/contracts/verify.schema.json`) holds three things:
  - the rules any drawn circuit's obligations are derived by: a face for each provider call; the outcomes exclusive, where they
    select on one value; and its examples;
  - the predicates the exclusive decision reads as ending at true or false;
  - the strip's words.
- `sej/js/verify-circuit.js` reads a circuit as its Fixtures reads it (`inspectionOf`). The circuit becomes one capability of the
  one verifier (world `circuit`).
  - On opening, the verifier derives the obligations, ties each on its parts and works out the decisions. No example runs.
  - On Run, each example is checked as Fixtures checks it (`verifyFixture`).
- `sej/js/inspect.js` draws Verify beside every Fixtures control (`fixtureSvg`, `fixtureButton`), and Verify opens in the same strip
  over the circuit's pane. The Fixtures strips that the console and Maintenance's deck keep mounted carry Verify as their last
  action (`keepVerify`). It stays there as the strip draws its actions again, so it takes no row of its own, and it opens under the
  strip's row. So Verify reaches every circuit a page lets a person inspect: Maintenance and its ontology review, the API
  catalogue's lifecycle, run analysis, the coding agent's boards, the frontend kernel's IDE, the Foundry, the console and
  Explorer's own views. The catalogue's read-by-rule review draws no Fixtures, so it draws no Verify either.
- Below 1150 px, a place's views show their glyphs alone, except the one shown, as the rail shows its icons there. Each keeps its
  name for a reader and its explanation on hover and focus. With four views, Explorer's trail took two lines in an
  1100 × 800 window. That pushed the console's camera under its status line, and the desktop console check
  (`desktop/test/maintenance-desktop.mjs`) failed, as it did again when Verify took a row of its own. The parity recordings are
  taken at 1440 px, so no recorded cell changes.

**Where the verifier now claims less.** Read over real SEJ, the design's verifier claimed more than it read. Each rule below is
held by `sej/verify.test.mjs` over the nine SEJ sources the API catalogue keeps, and the design's ten scenes replay unchanged:
- A face claims nothing when:
  - the circuit carries no request contract for its provider;
  - its request is composed in some other way than by fields;
  - it passes a field whose type the SEJ doesn't state.
  An integer is admitted where a number is wanted.
- The exclusive decision reads a predicate (`every`, `some`, `equals` and the others the evaluator answers only true or false) as
  ending at either. Over any other value it can't read, it claims nothing, unless two outcomes share a guard. Before this,
  `establish-fulfillment` stood at COUNTEREXAMPLE because its `met` is an `every`. That result was the verifier's own error. The
  circuit now stands at PROVED.
- The examples method holds only examples that end in the success they expect. An example that ends at a declared failure, or one
  that can't run here, claims nothing. A refusal is never a pass (the [authoring SLA](../sla/authoring-sla.md#authoring-invariants)).

**What it finds on the catalogue's kept SEJ** (decisions on opening; examples after Run):

| Circuit | Faces | Exclusive | Examples |
|---|---|---|---|
| `compare-kernel-evidence` | 1, no contract carried | not derived | none claimed: 1 success, 1 declared failure |
| `compose-declaration` | 1, no contract carried | not derived | none claimed: 1 success, 2 declared failures |
| `derive-circuit-group` | 1, no contract carried | not derived | FIXTURE_PASSED, 2 of 2 |
| `establish-fulfillment` | none | PROVED | FIXTURE_PASSED, 2 of 2 |
| `run-in-sandbox` | 2, composed | not derived | none claimed: 3 successes, 3 declared failures |
| `select-capability-for-objective` | 1 PROVED | not derived | none claimed: 2 successes, 2 declared failures |
| `show-behavioral-parity` | 2, no contract carried | not derived | FIXTURE_PASSED, 2 of 2 |
| `sql-database-writer` | 1, no contract carried | not derived | FIXTURE_PASSED, 1 of 1 |
| `verify-application-behavior` | 2, no contract carried | not derived | none claimed: 1 success, 1 declared failure |

**The frontend kernel's documents.** The engine's modules are shared, so all 24 migration documents went back to be proved.
`migrate.mjs prove` passed for 23 of them, with their client checks, and each receipt is sealed into its document's `proof`. Those
23 stand retired again. `circuit/place.js` stays at prove. Its scenario expects the Providers note and the “Get the desktop app”
link, and commit 66c7ac71 (December 18, drawing Providers in the web app as the desktop draws it) took both away. Its document needs
its scenario recorded again. That is not done here.

**Deployed.** e844af8c is served on sidefx-web-staging (`x-sfx-frontend-revision`), by a Frontend image run that passed.

**Seen in the apps** (staging, the person's own session, only GET reads, nothing admitted). The first three rows were seen in both
apps: on the desktop from this checkout, and in the web app at release e844af8. The others were seen on the desktop.

| Place | What Verify shows |
|---|---|
| API catalogue, Lifecycle (`capability-lifecycle`, generation 49) | 12 obligations. Its faces claim nothing: the called capabilities' request contracts are not in its SEJ |
| Explorer's console (run 4ff4d3c9, `list-public-source-repositories`) | Verify is the Fixtures strip's last action. 2 faces, nothing claimed, because the `sda-embodiment-plan-port.v1` and `generic-capability-invocation.v1` contracts are not carried |
| Maintenance, from run analysis's run 4ff4d3c9 | Verify on each chip. `http-exchange-public`: 3 faces, nothing claimed, because the `sda-embodiment-plan-port.v1` and `sfx-http-exchange-port.v1` contracts are not carried. The first chip's circuit is not read yet |
| The coding agent's board (“Laid out describe-numbers r1”) | The SEJ isn't read. Fixtures has no view either: the program revision's source isn't in the page |
| Run analysis | No circuit drawn: staging's `/workspace/circuits/<capability>` answers `CELL_EXECUTION_FAILED` |
| Frontend kernel | `run-surfaces.js` is “Interpretation pending”, so no circuit. Project's code view draws no circuit |
| Foundry | Not seen: it needs Connect GitHub, which runs capabilities |

**Not yet done.**
- Verify claims nothing on a face until the circuit carries its provider's request contract. On estate and catalogue circuits,
  those are the published contracts of ports and of the capabilities called. That need goes to step 5.
- The coding agent's board, run analysis, the frontend kernel and the Foundry draw no circuit Verify can read live yet, for the
  reasons above.
- `circuit/place.js`'s document, above.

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
