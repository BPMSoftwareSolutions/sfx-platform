# Maintained estate engineering delivery artifacts

Status: current operator guide, subordinate to
[the authoring workload contract](../../docs/sla/authoring-workloads.md).

The [modular packet](modular/README.md) contains SQL for the owner to execute in
the estate database. It is not a platform database client, API implementation,
kernel implementation or consumer runtime dependency. Its build tools only read
local source artifacts and generate/review text. No credentials belong here.

Maintain the source inputs and templates beside the generated scripts. See the
governing [workload catalogue](../../docs/sla/authoring-workloads.v1.json) for each
unit's contract, preservation rules and explicitly proposed performance budgets.

The [session-state repair](session-state-repair/README.md) is the maintained forward
amendment of the original typed-loop delivery. Its eight delivery units are registered
alongside the original twelve in the workload catalogue. It preserves completed
installation while addressing the failed operational completeness obligation.
The original failed run, affected workloads, SLO mappings, remaining proof and exact
continuation are recorded in the catalogue's `repairs` entry. A download is only a
distribution copy of these maintained artifacts.

The catalogue's `deliveryChains` entry makes the amendment part of the maintained
delivery. Reusing the original source contribution alone cannot represent the
current complete delivery. Reuse completed units and continue through the linked
amendment; retain both historical source revisions.

The [structured-objective amendment](structured-objective/README.md) follows the
completed storage repair. It adds retained semantic entry, typed review, narrowing
handoffs and diagnostic SLIs. Execute its 01–07 files in the estate; 00 reports
progress and 08 inspects the resumed conversation. Prior SQL packets remain unchanged.
Use the latest installed packet's readback; do not reinstall an older controller
to satisfy its historical hashes.

The [entry/recovery amendment](entry-recovery/README.md) follows the completed
structured-objective installation. Execute only its **01 → 02 → 03 → 04** in
`sidefx`; 00 is optional progress and 05 inspects post-resumption evidence.
It separates source provenance from workflow guidance and makes initial
interpretation/known validation retries deterministic. It preserves semantic review,
business admission and the same verification/MSFT conversations. Native closure
remains pending. Every unit follows the governing
[objective/route taxonomy](../../docs/sla/objective-routing-taxonomy.md).

Validate maintenance coverage and all packets locally, without API or SQL execution:

The [generic tool-selection amendment](two-turn-route/README.md) follows entry/recovery.
Its **01 → 02 → 03 → 04** retains, installs, activates and reads back the correction
in `sidefx`. It connects System One selection directly to the existing admitted
execution path, preserves completed work and keeps EV2 solely as a regression case.
The original verification and MSFT continuation identities are included. Native
acceptance remains open until owner installation and OV3's resumed evidence.

The [outcome-contract amendment](outcome-contract/README.md) follows that installation.
Execute its **01 → 02 → 03 → 04** in `sidefx`. It removes parent confidence voting,
consumes the invoked capability's declared outcome, and reuses retained successful
results without redispatch. Its units and original failed delivery remain linked in
the workload catalogue. The earlier selection packet is historical input to this
amendment; its result-review requirement is superseded by the owner's outcome rule.

The [state-revalidation removal](remove-state-revalidation/README.md) follows the
installed outcome-contract controller. Run only its **01 → 02** in `sidefx`.
It removes the added per-phase assertion calls and their key-list construction;
it adds no runtime check and preserves stored results. The earlier scripts remain
historical installation records, not instructions to reinstate those calls.

The [single-selection amendment](single-selection/README.md) follows that installed
removal. Run **01-retain-sources.sql → 02-activate.sql → 03-readback.sql** in
`sidefx`. It removes the extra front-door inference and pre-dispatch artifact
invocation, preserves results and historical recovery, and adds no request-time
checks. The generic selector remains the inference entry. The under-15-second
online target requires a fresh native observation after installation.

```powershell
node tools/estate-engineering/check-maintenance.mjs
node --test --test-concurrency=1 tools/estate-engineering/maintenance.test.mjs tools/estate-engineering/modular/packet.test.mjs tools/estate-engineering/session-state-repair/package.test.mjs tools/estate-engineering/structured-objective/package.test.mjs tools/estate-engineering/entry-recovery/package.test.mjs tools/estate-engineering/two-turn-route/package.test.mjs tools/estate-engineering/outcome-contract/package.test.mjs
```

The checker detects unregistered SQL delivery units, missing workload requirements,
changed delivered bytes, lost original-request linkage and unsupported closure.
It does not assess estate acceptance or publish an SLO observation. The storage
failure remains recorded, and operational completeness remains open until exact
installation readback and resumed OV3 execution supply the required evidence.
