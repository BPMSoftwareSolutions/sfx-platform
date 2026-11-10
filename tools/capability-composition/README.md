# Capability composition

Status: estate change package, qualified in an estate copy on 2026-11-09. The owner installed the nine
procedures in the live estate on 2026-11-09 between 23:36 and 23:39Z. The capabilities are not declared yet,
and the clone is not built. The [runbook](RUNBOOK.md) lists what is left. Subordinate to the
[authoring SLA](../../docs/sla/authoring-sla.md) and the
[objective and route taxonomy](../../docs/sla/objective-routing-taxonomy.md).

This package composes capabilities without inference. Nine `analysis.capability_composition_*` procedures
each own one altitude or one composition step. Each takes a JSON request contract and returns a typed outcome
contract. The package's own nine capabilities are declared from DSL that the package assembled.

Everything here is estate database work, delivered through the estate's admitted build route:
`apply-engineering-change`, `apply-declared-change`, flights. The SFX platform holds only the source,
the generators and the qualification script. It has no database client and no connection string.

## Why

On 2026-11-07, every request that built a capability followed the same chain:

1. `draft-capability-from-spec` returned `ready: true`.
2. `plan-capability-flight` returned `CONFORMANT`.
3. Approval cleared the plan.
4. `fly-flight-plan` returned `COMPLETE`, after four steps: install the procedure, prove its digest,
   declare the capability, prove the document.
5. `read-flight-closure` returned `PROMISE_CLOSED`.

The one step that used inference was the draft. That step also failed 16 times in 25 between 2026-10-28
and 2026-11-08. This package replaces the model at that step with deterministic composition. The remaining
steps are unchanged.

## Altitudes and their contracts

| Procedure (capability) | Altitude | Request contract | Outcome contract and variants |
| --- | --- | --- | --- |
| `capability_composition_feature` (`compose-capability-feature`) | feature | `capability-feature-request.v1` | `capability-feature.v1` COMPOSED / REFUSED |
| `capability_composition_contracts` (`compose-capability-contracts`) | contract | `capability-contracts-request.v1` | `capability-contracts.v1` COMPOSED / REFUSED |
| `capability_composition_mechanic` (`compose-capability-mechanic`) | execution | `capability-mechanic-request.v1` | `capability-mechanic.v1` COMPOSED / REFUSED |
| `capability_composition_proof` (`compose-capability-proof`) | evidence | `capability-proof-request.v1` | `capability-proof.v1` COMPOSED / REFUSED |
| `capability_composition_assemble` (`compose-capability-candidate`) | all, plus the invariant scenario and binding | `capability-composition-request.v1` | `capability-candidate.v1` COMPOSED / REFUSED |
| `capability_composition_decompose` (`decompose-capability`) | reads a declared capability back into altitudes | `capability-decompose-request.v1` | `capability-composition.v1` DECOMPOSED / REFUSED |
| `capability_composition_clone` (`compose-capability-clone`) | identity map across all altitudes | `capability-clone-request.v1` | `capability-candidate.v1` COMPOSED / REFUSED, with fidelity |
| `capability_composition_scaffold` (`compose-capability-scaffold`) | executable scaffold | `capability-scaffold-request.v1` | `capability-candidate.v1` COMPOSED / REFUSED |
| `capability_composition_draft` (`compose-capability-draft`) | handoff to `plan-capability-flight` | `capability-composition-draft-request.v1` | `capability-composition-draft.v1` RECORDABLE / REFUSED |

Each outcome declares its variants and a required `status` discriminator. Today's
`analysis.objective_outcome_contract_v1` can therefore identify success or failure from the contract. That is
not true of the 2026-11-07 capabilities, which declare one `RETURNED` outcome with no discriminator.

## Invariants the procedures enforce

- **Invariant scaffold** (`sql-procedure-capability-scaffold.v1`). The scenario and binding altitudes are not
  variation. There is one root terminal scenario with four operations: `.vault`, `.credential`, `.open` and
  `.compute`. Three ports bind fixed infrastructure: `sfx-vault-host-read-port.v1`,
  `sfx-estate-credential-port.v1` and `sfx-vault-reference-open-port.v1`. One statement port runs the mechanic
  procedure. Every proven SQL capability, including the drafter's own template `csharp-widest-vertical-path`,
  has exactly this shape. The procedures emit the scaffold; they never ask for it.
- **Variation lives in four typed altitude documents**: feature, contracts, mechanic and proof. Every
  diagnostic names its altitude. Customizing one altitude and assembling again shows exactly which change broke
  the candidate.
- **Executable scaffold.** A new capability starts as a mechanic that returns its declared outcome contract
  and success variant. Its proof is that outcome envelope. It is buildable and callable before any logic is
  written.
- **Outcome ownership.** A mechanic must name the outcome contract id it returns
  (`MECHANIC_OUTCOME_CONTRACT_NOT_RETURNED`). An outcome contract cannot recognize a result that does not
  carry it.
- **Composition is read-only.** Executability is proven by the engineering-revision preflight, which applies
  the change and rolls it back. `compose-capability-draft` refuses a draft without that preflight receipt for
  the exact source digest.
- **Fidelity is computed, not asserted.** A clone is `COMPOSED` only if three things hold:
  - The source's retained DSL is compiled under the identity map.
  - The clone's DSL is compiled.
  - The two canonical documents are equal for feature, contracts, scenario, binding and the whole document.
- **Writer rules apply before delivery.** The checks are ASCII only, exactly one procedure object, the
  port parameters, no refused token and the 131,072-character limit. These are the rules
  `analysis.engineering_change_apply` itself applies.

Procedures run inside the estate with `@emit=0` and read `@result`, because T-SQL does not allow nested
`INSERT ... EXEC`. A capability port calls them with the default `@emit=1` and reads the `value` row.

## Files

| File | Purpose |
| --- | --- |
| `procedures/01..09-*.sql` | The maintained procedure sources. The build installs these bytes, trimmed. |
| `capabilities.json` | Feature, contracts, variants and first-call proof for the nine capabilities. |
| `build.mjs` | Offline. Writes each capability's assemble request and the source digests. |
| `plan.mjs` | Offline. Writes the exact live inputs into `delivery/`: 9 retentions, 9 preflights, the promise, a 36-step build plan, the review, report, approve, fly and closure inputs, the first-call inputs, the clone request and the parity inputs. |
| `build/` | The build manifest and the nine assembled candidates (DSL, procedure, proof) that `plan.mjs` reads. |
| `delivery/` | The generated live inputs, used by the [runbook](RUNBOOK.md). |
| `clone-inputs.mjs`, `check.mjs` | Offline. Build each next clone input from saved outputs, and check outputs against expectations. |
| `RUNBOOK.md` | Where the work stands and the owner's remaining steps. |
| `qualification/bind-check.sql` | Read-only, live. Whether today's outcome contract binds the declared capabilities. |
| `qualification/qualify.sql` | 22 cases for an estate copy. Writes nothing. |
| `qualification/sandbox-run-2026-11-09.json` | Its result: 22 of 22 passed in `sidefx-v75-working`. |
| `qualification/clone-candidate-sandbox.json` | The composed clone of `csharp-widest-vertical-path`. Every altitude is `EQUIVALENT`. |
| `qualification/predicted-after-digests.json` | Post-install definition digests measured in the copy. The live preflight is authoritative. |

## Qualification, 2026-11-09 (estate copy, not live)

The estate copy is `sidefx-v75-working`, estate model 34. It has the same compiler revision as live.

- 22 of 22 `qualify.sql` cases pass. The six injected faults are each refused at their own altitude:
  - mechanic returns another contract
  - proof input off contract
  - variants without discriminator
  - two inquiries
  - open input contract
  - invalid capability id
- The composed procedure `analysis.compute_csharp_widest_vertical_path_composed` was installed in the copy.
  It returned the source's result on all five fixtures retained by flight `43bb1545`: 1, 3, 9, 0 and 0.
- The nine composition capabilities were assembled by the package itself. All are `COMPOSED` and
  `COMPILED`, and each first-call case passed against the installed procedures.

## Live delivery

The [runbook](RUNBOOK.md) is the procedure, with exact commands and expected results:

1. A build flight through the engineering-change writer installs and proves the nine procedures, declares
   them, and grants the reader EXECUTE.
2. Each capability gets a first call.
3. The clone goes through the proven draft route: `compose-capability-clone`, retain and preflight,
   `compose-capability-draft`, retain the draft, then `plan-capability-flight` for the build and for the first
   call.
4. Parity on the five fixtures.

To regenerate the inputs:

1. `node build.mjs <dir>`.
2. Assemble each request in an estate copy into `<dir>/candidates/`.
3. `node plan.mjs <dir> <after digests> delivery`.

Observed 2026-11-09 from 22:29:42Z: no run has a completion in the identity database. The runtime kernel
executes each run to `run.exited`, and its trace is retained. The estate-declared `complete-run-evidence`, which
writes `evidence.complete_run`, has retained nothing since 19:19:12Z. The API host only projects what is
retained. Small root outcomes can still be read from the trace, in the root scenario testimony's
`outcomeShape`. Separately, the installed CLI does not stop at `--timeout` on a live stream. The
[runbook](RUNBOOK.md#before-you-start) records both.
