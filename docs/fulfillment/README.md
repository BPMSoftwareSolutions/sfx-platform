# Fulfillment

A current guide. The fulfillment gate computes how far each obligation of an experience is fulfilled.
It works from the evidence the product's suites produce, and no verdict in it is typed. It replaces the
hand-set statuses of the [contract traceability record](../frontend-kernel/contract-traceability-2026-12-22.md) as the current
measure. That record stays as the audit it was.

**Fulfillment is transitive across the ontology.** A node reaches no higher than its own evidence and
no higher than anything it depends on:

```
experience  ← its scenes
scene       ← its write-up (the .feature file), its input and outcome contracts, its scenarios
scenario    ← its own evidence, its providers
consumer    ← its then and never clauses, every handoff into it
handoff     ← its own evidence (producer → contract → consumer), its producer
clause      ← the cases that reach it
```

Every node is derived from the experience contract. Its levels are computed by the rules in
[`tools/fulfillment/rules.json`](../../tools/fulfillment/rules.json). Cycles settle at the lowest level around them.

## Levels

| Level | Means |
|---|---|
| MISSING | A contract, write-up or provider the experience names doesn't exist, or nothing produces what a consumer takes. |
| UNPROVEN | It exists, and no kept evidence reaches it. |
| DESIGN_REPLAY | The screens draw the design's kept evidence for it. Nothing in the product produced that evidence. |
| STRUCTURAL | What it hands is declared, and the declaration's own examples hold to it. |
| COMPUTATIONAL | The product's code computes it from controlled inputs: the design's kept state, or simulated providers or models. |
| INTEGRATION | The product's code computes it across its real boundaries, with only external data mocked. |
| OBSERVED | A run on staging or production reached it, read back by its id. |

The experience is fulfilled only when everything it depends on reached OBSERVED.

## The rules

- **A case reaches no higher than its subject allows.** Each fixture subject lists what it injects. A
  subject that injects internal state reaches at most COMPUTATIONAL: the design's kept state, simulated
  providers and models written by the test all count as internal state. A subject that mocks only
  external data reaches INTEGRATION. Today every subject in `consumer-bases.mjs` injects the design's state.
- **A then clause is reached only by its scene's success.** A refusal proves only the refusal
  ([authoring SLA](../sla/authoring-sla.md#authoring-invariants), "Fixtures prove a success").
- **A never clause is protective.** A declared refusal that carries its reason also reaches it. The
  subject ends at the refusal, so nothing it prevents ran. A code the subject throws is its own reason.
  A failure outcome needs the fixture's `reason`.
- **An open case leaves its clause unproven.** A todo or failed case does this even beside cases that pass.
- **Only an unchanged case crosses a handoff.** A case crosses a handoff with the producer's own product
  only when it changes nothing, and only for the handoffs its subject's rules name. Without such a case, a
  handoff reaches STRUCTURAL at most, where its contract's examples hold.
- **The replay is a scenario's ceiling.** A scenario drawn by the design replay has DESIGN_REPLAY as its own
  evidence. It goes no higher until an acceptance run walks it. No replay is credited as execution.
- **Missing stays missing.** A contract nothing declares or produces is MISSING, and so is everything that
  depends on it, whether or not the screens draw it.

## Running it

```
node tools/fulfillment/fulfillment.mjs project-code            run the suites, keep the ledger, render the matrix
node tools/fulfillment/fulfillment.mjs project-code --verify   compute from the kept ledger, running nothing
node --test tools/fulfillment/fulfillment.test.mjs             the rules held to their cases, and every plan's ledger current
```

The gate also reads the design replay's own record, which each machine makes for itself and Git ignores. Where it isn't there, or a scene
changed since, make it first:

```
SFX_COVERAGE=scenario-resolution node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/resolution.test.mjs
node --import ./tools/frontend-kernel/register.mjs tools/coverage/coverage.mjs scenario-resolution
```

The second command exits 1 until the plan's captures are taken too. The record is written all the same.

The command prints the levels by kind. It exits 1 on a finding:
- a failed case;
- a case with no fixture, or a fixture with no result;
- a fixture file, the experience or the replay's ledger changed after the ledger was kept;
- a rendering that isn't current.

A level below fulfilled is what the gate measures. It is never a finding.

```
docs/fulfillment/
  <plan>.ledger.json   each case's result as its suite reported it, the scenarios the replay held, and the digests of what was read
  <plan>.md            the matrix rendered from the computed levels
tools/fulfillment/
  fulfillment.mjs      compute(), causeOf(), render(), verify() and the command
  rules.json           the levels, what each subject injects and crosses, each plan's sources
  cases.json           the rules held to small models, by merge patch on a base
  contracts/           rules, ledger and cases schemas
```

## What it can't see yet

- **Code tests aren't evidence here.** Tests that aren't data, such as `propose.test.mjs` and
  `resolution.test.mjs`, don't count. A check counts once it is a fixture.
- **Undeclared shapes aren't detected.** The gate can't see a field a consumer reads that its contract
  doesn't declare. Today `project-experience.js` reads five fields that `repository-transformation-result.v1` doesn't carry. These
  surface only as a handoff that no unchanged case crosses. The dated record lists the ones found by audit.
- **Nothing reaches OBSERVED.** The gate collects no retained runs yet, so OBSERVED stays out of reach.
- **The ledger isn't tied to the code.** It is held to the fixture files and the experience, not to the
  code under test. Collect it again after a code change.

## Plans

- [Project code](project-code.md): the five scenes of the coding agent's Project code (Transform, Verify,
  Publish, Execute and Debug), from `live-circuit/circuit/agent/frontend/data/resolution/experience-contract.json`.
