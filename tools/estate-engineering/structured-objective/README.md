# Structured-objective SQL amendment

Status: maintained owner-executed delivery under the
[objective-turn contract](../../../docs/sla/objective-turn-control.md) and
[authoring workloads](../../../docs/sla/authoring-workloads.md).

**Execute 01 through 07, in order, in the estate database `sidefx`.** Each file is
independent. The completed typed-loop and session-state packets are prerequisites;
do not reinstall them. Use 00 to identify an unfinished unit. Never wrap the packet
in an outer transaction.

| SQL | Contribution |
| --- | --- |
| [00-progress.sql](00-progress.sql) | Progress and next unfinished unit |
| [01-retain-contract.sql](01-retain-contract.sql) | Schema, feature addendum, prior revisions and sources |
| [02-install-validator.sql](02-install-validator.sql) | Strict candidate/provenance validator |
| [03-install-handoff.sql](03-install-handoff.sql) | Invariant and narrowing guard |
| [04-install-entry.sql](04-install-entry.sql) | Entry interpretation, review and recovery |
| [05-install-indicators.sql](05-install-indicators.sql) | Diagnostic SLI reader |
| [06-activate-controller.sql](06-activate-controller.sql) | Controller/profile advancement and entry role binding |
| [07-readback.sql](07-readback.sql) | Exact readback and preserved workflow conformance |
| [08-inspect-indicators.sql](08-inspect-indicators.sql) | Original conversation indicators after OV3 resumes |

All files target the estate. Existing model identities/providers are reused; no
identity schema, consumer, API host or kernel change is required. Unit 06 is one
atomic controller/profile contribution. A conflict preserves all earlier units.

```text
Existing System One routing
  -> System One: typed entry transition
  -> DeepSeek: schema-bound interpretation candidate
  -> deterministic validation; retain candidate
  -> System One: ADMIT / REVISE / RETAIN_CONTINUATION
  -> retain objective identity, digest, meaning and review
  -> System One: obligation, action and evidence references
  -> DeepSeek: selected arguments or reply only
  -> deterministic checks, retained intent, admitted dispatch
  -> retained observation and continuation
```

System One remains the first model and typed selector/reviewer. Its declared
interface has no text generation. DeepSeek handles language interpretation and
bounded downstream variation without control authority. Neither model grants
authority or independently declares fulfillment. The existing 0.8 confidence
policy is preserved; its calibration is not established by these tests.

The semantic contract contains outcome, obligations, acceptance, constraints,
unknowns, owner/request identity, original-request digests and source references.
Its schema is declared as `OBJECTIVE_CONTRACT_SCHEMA / sidefx:objective-control /
structured-objective.v1`. Exact source quotes establish provenance; System One
separately reviews semantic coverage. Neither alone proves correctness. The feature
addendum is source-addressed by the amendment/profile; the selected feature,
workflow and compiled graph remain unchanged.

Candidates and accepted meaning use existing dispatch-intent and turn artifacts.
Resume recovers the latest committed stage. Three rejected interpretation attempts
retain an open continuation; a third valid candidate still receives review. A changed
objective requires explicit forward amendment, preserving completed contributions.

Downstream receives accepted meaning, one selected obligation, fixed constraints
and source references. Raw objective/full original request are not fresh instructions;
large attachments remain referenced evidence. Per decision chain, unresolved fields
narrow from **obligation/action/arguments → arguments → none**. The guard preserves
fixed values and rejects expanded scope, undeclared invariants or dropped decisions
without resolution. Subsequent turns start new decision chains under the same meaning.

[qualification.json](qualification.json) records isolated SQL qualification:
adversarial checks, actual controller phases, complete three-turn retention/dispatch,
fresh invocation resume, replay and later-unit failure preservation. Models, artifact
writer and selected native checks are explicit fixture doubles. Local tests do not
prove live semantics, latency, fulfillment or SLO attainment.

The indicator reader rechecks first retained observations against their objective
and handoff chain. Its **3 → 1 → 0** metric counts unresolved decision fields, not
semantic entropy or confidence. Missing coverage stays uncovered. Identity attempt
inventory, actual model receipts, semantic assessment and delivery proof remain
necessary; empty observations are unevaluated.

After 07 passes, OV3 must resume [resume-input.json](resume-input.json), preserving
conversation `c70a85e0-72a4-4980-8cb7-f5f74b7fb640` and prior run
`7a864326-e5a4-ba35-896a-a8f98c777f8d`. Reconcile an unfinished prior run before
another execution of the same conversation; client timeout is not cancellation.
The exact original objective/principal are preserved. Native entry/review, accepted
meaning, System One selection, DeepSeek variation, narrowing and verification
outcome must be retained before closing the original debt.

```powershell
$env:NODE_OPTIONS = "--import=./tools/frontend-kernel/register.mjs"
node --import ./tools/frontend-kernel/register.mjs tools/estate-engineering/structured-objective/build.mjs
node --test tools/estate-engineering/structured-objective/package.test.mjs
node tools/estate-engineering/check-maintenance.mjs
```

Generation is offline. `prepare-tests.mjs` only writes input for the isolated
`SfxTypedLoopFixture`; never execute `contract-tests.sql` in the estate. Prior packet
bytes remain unchanged. After activation use this packet's current readback.
