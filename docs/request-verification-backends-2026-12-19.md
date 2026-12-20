# Formal verification needs, 2026-12-19

Dated request. The [product contract](sla/product-contract.md) governs. Every need below is met by a capability declared,
published and activated from the API catalogue page, by a declaration the estate already holds, or by sfx-platform's own
page. Nothing here asks for a change to the API host, the SDA runtime kernel or their images. The
[record](verification/README.md) tracks what is served and what has been verified.

Explorer hosts Verify at `/circuit/verification` and Ledger at `/circuit/ledger`. The shared engine can inspect a
selected declaration and run its admitted local example checks. The method's claim rules govern each disposition.
The remaining design beats are available in the isolated inspection. The full walkthrough requires the declarations below.

## Staging readback, December 20

The signed-in API catalogue and its published index reported generation 93,
`sha256:528cbb0c90720ff4fcd246ff9bf84b92e7b1be0280779147703b3919d676fe50`. None of the 86 command IDs
matched this request's catalogue operation names. Explorer separately resolved the estate's
`governed-formal-verification` scenario in both clients. No run was admitted. Its presence does not establish that
any particular decision or exploration completed.

The [history read](verification/README.md#measured-work-in-verify-december-20) found 1,183 runs for
five commands. For each command, the published request and worker attempt reads returned
`RUN_GRAIN_NOT_HELD`. The device index cannot fill those gaps for other clients. For the productivity
comparison, the declarations need to retain and expose the following through the existing admission
and published reads, with the same access scope as the underlying work.

* Carry one work ID from the source or original finding through every attempt and the final comparison
  or verified repair. Retain distinct request, admission, run and retry identities, including refusals,
  interruptions and superseded revisions. Never require an extra run merely to open an inspection.
* Bind each attempt to the source and candidate digests, input set, environment, method, timestamps
  and result references. Identify which verification evidence was available before the decision.
* Keep the original failure, parent and child fixtures, subsequent trace, outcome and later regressions
  together. Return explicit coverage and gaps so an incomplete history cannot become a zero count.

The [consumer](../live-circuit/circuit/api-catalogue/data/consumers/verification.json) links each need to its
use cases and beats. A requirement stays open until independently evidenced. It cannot publish or activate a
declaration. The [implementation record](verification/README.md#published-inspection-december-20) describes
the available client checks and the remaining live acceptance.

## The names

*Met by* is the id a capability is declared, published, bound and asked for under, everywhere. The coverage gate holds this
table to it. A name is no authority to run, publish, activate or change anything.

| Need | Met by | Served by | What it is |
|---|---|---|---|
| `verification-place` | The view's own page | sfx-platform | Verify and Ledger, two views of Explorer for a capability opened there |
| `obligations-by-rule` | `derive-verification-obligations` | API capability catalogue | A capability's obligations derived by rule from its SEJ and its declaration, each at the altitude it concerns |
| `decision-methods` | `governed-formal-verification` | estate | Contract faces, exclusive outcomes, routes, reachability and cycles decided over a declaration, its scenarios each a verifier |
| `bounded-exploration` | `explore-bounded-domain` | API capability catalogue | Every point of an obligation's declared domains run through the kernel, every point that breaks it kept |
| `solver-proof` | `prove-with-solver` | API capability catalogue | The obligation written as a solver query from its SEJ, the solver's receipt kept by digest beside it |
| `counterexample-fixture` | `materialize-counterexample-fixture` | API capability catalogue | A counterexample made a fixture, run through the kernel and downstream, and kept once the repair holds |
| `interleavings` | `explore-interleavings` | API capability catalogue | Every schedule of overlapping instances over one store, each retry run again, the store held to its properties |
| `repairs-authored` | `compose-declaration` | API capability catalogue | Each repair an act makes authored through the catalogue and stored by the estate by digest |
| `kernel-conformance` | `compare-kernel-evidence`, `pin-kernel-revision` | API capability catalogue | One example run in every kernel at its pinned revision and compared, and a pin moved |
| `execution-trace` | `read-run-evidence`, `assess-verification-evidence` | API capability catalogue | What the estate executed, read by statement and digest and tied out against the declaration |
| `unseen-readings` | The view's own page | sfx-platform | Each reading no run has shown invoked once, as a governed run admitted through the existing admission |
| `business-fulfillment` | `establish-fulfillment`, `reconcile-effect` | API capability catalogue | A run reconciled with the records the business keeps, a record not yet kept left unobserved |
| `parity` | `compare-original-and-circuit`, `learn-reading-rule` | API capability catalogue | Every case on the original code and on its circuit, and the rule a difference teaches |
| `verification-coverage` | `evaluate-verification-coverage` | API capability catalogue | Every obligation at its own disposition, each result by digest, only what is stale or new run again |
| `scene-saving` | The view's own page | sfx-platform | What each verification saves the person, worked out from the runs it kept, the records one press away |

### The ten the intent proposed

Reconciled with what the estate and the catalogue already hold, seven of the intent's ten are met by what is already there and
three are new. Use the names in *Met by*, never the intent's.

| The intent's name | Met by | Why |
|---|---|---|
| `verify-expression-properties`, `verify-scenario-contract`, `verify-circuit-topology`, `verify-data-flow` | `governed-formal-verification` | The estate already declares it, and its scenarios decide semantics, totality, satisfiability, predicates, witnesses, compatibility, coverage and cycles |
| `verify-kernel-conformance` | `compare-kernel-evidence`, `pin-kernel-revision` | Already a need of the capability foundation |
| `verify-execution-trace` | `read-run-evidence`, `assess-verification-evidence` | They read what the trace reads |
| `verify-business-fulfillment` | `establish-fulfillment`, `reconcile-effect` | Already a need of the capability foundation |
| `derive-verification-obligations` | `derive-verification-obligations` | New |
| `materialize-counterexample-fixture` | `materialize-counterexample-fixture` | New |
| `evaluate-verification-coverage` | `evaluate-verification-coverage` | New |

Bounded exploration, interleavings and a solver's proof are the methods the estate's decision methods lack, so each is a catalogue
capability of its own. `parity` is the Foundry's need under the Foundry's names
([Foundry needs](request-foundry-backends-2026-12-16.md)): bind them and declare nothing twice.

## The scenes that wait on each need

| Need | Beats | Scenes |
|---|---:|---|
| `verification-place` | 2 | `obligations`, `coverage` |
| `obligations-by-rule` | 4 | `obligations`, `routing`, `equivalence`, `concurrency` |
| `decision-methods` | 4 | `obligations`, `routing` |
| `bounded-exploration` | 4 | `obligations`, `counterexample`, `routing` |
| `solver-proof` | 2 | `counterexample`, `coverage` |
| `counterexample-fixture` | 4 | `counterexample` |
| `interleavings` | 4 | `concurrency`, `idempotency` |
| `repairs-authored` | 5 | `obligations`, `counterexample`, `concurrency`, `idempotency`, `coverage` |
| `kernel-conformance` | 4 | `kernels` |
| `execution-trace` | 3 | `trace` |
| `unseen-readings` | 2 | `trace` |
| `business-fulfillment` | 4 | `fulfillment` |
| `parity` | 3 | `equivalence` |
| `verification-coverage` | 3 | `coverage` |
| `scene-saving` | 10 | every scene |

The live verification starts as soon as `obligations-by-rule` and `bounded-exploration` are served. Each later step starts
when its method's need is served.

## Where each name stands in this repository, December 19

This is what sfx-platform's own catalogue data names. It does not show what the selected catalogue publishes. That readback
is recorded here once it is taken from the API catalogue page.

| Met by | Named in this repository's catalogue data |
|---|---|
| `compose-declaration`, `compare-kernel-evidence`, `establish-fulfillment` | Lifecycle circuits and SEJ (`api-catalogue/data/lifecycle/`, `api-catalogue/data/sej/`), and the coding agent's consumer |
| `read-run-evidence`, `assess-verification-evidence`, `reconcile-effect` | Lifecycle circuits (`api-catalogue/data/lifecycle/circuits/`) |
| `compare-original-and-circuit`, `learn-reading-rule` | The Foundry consumer and Readiness (`api-catalogue/data/consumers/foundry.json`, `api-catalogue/data/readiness/`) |
| `governed-formal-verification` | Not named. The estate declares it. Its declaration is read from the estate by identity and digest |
| `derive-verification-obligations`, `explore-bounded-domain`, `prove-with-solver`, `materialize-counterexample-fixture`, `explore-interleavings`, `pin-kernel-revision`, `evaluate-verification-coverage` | Not named |

Each catalogue capability needs a reviewed declaration and complete fixture answers. A fixture holds only when it ends in the
capability's success. Each also needs a successful activation and a separate authorized live check. Opening a view, pressing a
part, a tie or a cell admits no run. Only a method run, an invocation or a repair does, through the existing admission.
