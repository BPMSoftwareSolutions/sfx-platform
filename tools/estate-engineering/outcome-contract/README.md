# Outcome-contract consumption repair

Maintained owner-operated estate SQL under the [authoring SLA](../../../docs/sla/authoring-sla.md)
and [outcome-success requirement](../../../docs/sla/objective-turn-control.md#outcome-contracts-determine-success).

In **estate database `sidefx`**, execute these separately, in order:

1. [01-retain-contract.sql](01-retain-contract.sql)
2. [02-install-outcome-contract.sql](02-install-outcome-contract.sql)
3. [03-activate-controller.sql](03-activate-controller.sql)
4. [04-readback.sql](04-readback.sql)

Expected final status: `EXACT_READBACK_PASSED_OV3_RESUME_PENDING`.
No identity database script is required. Earlier packets remain installed and their
files are unchanged. A later unit failure preserves completed earlier units; rerun
only the corrected unit. Exact replay adds no installation effects. Optional
[00-progress.sql](00-progress.sql) reads progress; [05-inspect-evidence.sql](05-inspect-evidence.sql)
reads the original conversations after resumption.

System One selects a capability. DeepSeek supplies schema-bound arguments. The
capability executes. Its declared outcome determines success. A capability may be
a simple operation, a composed workflow or model orchestration: the parent consumes
the same outcome boundary. `ATOMIC_TOOL_REQUEST` is the retained historical name
for one delegation covering the entire objective; it does not restrict the child's
internal complexity.

The repair pins the selected capability/scenario/contract versions, schema digest
and declared outcome variants before invocation. A single-outcome contract succeeds
when that contract is returned. Multiple variants use the declared discriminator
and scenario classification. Native invocation remains responsible for full schema
conformance. The SQL boundary check is not a replacement JSON Schema engine.

Successful whole-request outcomes are retained and returned immediately. No
post-result System One selection, confidence gate or DeepSeek reply call occurs.
The reply carries the exact structured result, preserving price/as-of/source or
artifact references without invented wording. Artifact delivery requirements belong
inside the selected capability's outcome contract; the parent adds no HTML-specific
verifier. A component's success only closes the scope delegated to it. Multi-obligation
work preserves remaining obligations. Non-success and missing/ambiguous contract
evidence remain typed observations; no model vote manufactures success.

The added selection-confidence thresholds are removed from the controller and generic
selector. Membership, source/identity, exact revision, input admission, effect
reconciliation and result retention remain enforced. Existing structured-entry
semantic review is outside this packet's scope.

The exact MSFT result is already retained. After installation, resume
[msft-resume-input.json](msft-resume-input.json); the fixed return path consumes that
result without calling the business capability again. Its market timestamp remains
unchanged; this is recovery of the original request, not a new current-price query.
[verification-resume-input.json](verification-resume-input.json) preserves the separate verification request.
Its earlier oversized projection remains a separate unresolved defect.

[qualification.json](qualification.json) distinguishes actual isolated SQL execution
from fixture model/tool responses. Native fulfillment and SLO attainment remain
unproved until owner installation and OV3 resumption. Local checks:

```powershell
$env:NODE_OPTIONS = "--import=./tools/frontend-kernel/register.mjs"
node --import ./tools/frontend-kernel/register.mjs tools/estate-engineering/outcome-contract/build.mjs
node --test tools/estate-engineering/outcome-contract/package.test.mjs
node tools/estate-engineering/check-maintenance.mjs
```

`prepare-tests.mjs` generates tests only for the existing isolated
`SfxTypedLoopFixture`. Never execute fixture or regression SQL against the estate.
