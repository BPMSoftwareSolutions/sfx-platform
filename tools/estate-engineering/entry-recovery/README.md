# Objective entry and recovery amendment

Status: maintained owner-executed estate SQL under the
[objective/route taxonomy](../../../docs/sla/objective-routing-taxonomy.md) and
[authoring workloads](../../../docs/sla/authoring-workloads.md).
Local qualification passed. The owner subsequently executed the packet; independent
native reads matched its nine relevant modules and selected profile. The
[resumed verification](../../../docs/sla/agent-loop-verifications/2026-11-08-entry-recovery-verification.md)
proved correction and semantic admission, then exposed a business-selection budget
rejection and MSFT lock timeouts. Overall operational qualification remains open.
The original `qualification.json` is the immutable pre-installation local record.
The packet retains the taxonomy as it was delivered on 2026-11-08 in
[inputs/taxonomy.md](inputs/taxonomy.md), and the build reads that copy, so a rebuild
reproduces the executed packet byte for byte after the governing taxonomy changes. The
governing taxonomy is still `docs/sla/`'s: the package test holds every invariant,
variant and route family the policy names to it.

Execute **only these four files, separately and in order, in estate database `sidefx`**.
No identity script is required. Do not wrap the packet in an outer transaction.

1. [01-retain-contract.sql](01-retain-contract.sql) — retain exact prior/new sources,
   taxonomy, feature addendum and repair identity.
2. [02-install-transition.sql](02-install-transition.sql) — install the deterministic
   entry/retry decision and source-quote diagnostic helper.
3. [03-activate-entry.sql](03-activate-entry.sql) — advance the compatible entry helper,
   controller and profile together; preserve schema, workflow, feature and model authority.
4. [04-readback.sql](04-readback.sql) — independently verify exact modules, dependencies,
   schema/roles/profile, selected workflow and feature conformance.

The final status is `EXACT_READBACK_PASSED_OV3_RESUME_PENDING`. This is installation
evidence, not fulfillment. [00-progress.sql](00-progress.sql) is optional;
[05-inspect-evidence.sql](05-inspect-evidence.sql) reads outcomes after OV3 resumes.
Neither launches work. Do not reinstall older packets. If one unit fails, preserve
its error and earlier completed units; retry only after resolving its exact condition.
Replay verifies matching work without duplicate change receipts. Conflicting revisions
are not overwritten. A failed activation cannot undo completed retention or helper work.

## Repair contract

The [native findings](../../../docs/sla/agent-loop-verifications/2026-11-08-entry-recovery-native/findings.json)
show provenance contamination, a .74 confidence-gated validation retry, and an MSFT
request stopped at .70 before interpretation despite ranking the existing price route.

Initial interpretation and freshly reproduced known validation corrections now use
deterministic estate transitions. The existing graph's generic dispatch uses its
already admitted fingerprint read for the fixed transport edge, with zero model calls
on that edge. The return must match the pending frame, turn, state and expected target;
a consumed return cannot dispatch twice. No API, kernel or consumer implementation changes.

DeepSeek receives `userSource.text`, separate attachment references, an explicitly
untrusted prior candidate and typed correction diagnostics. Workflow policy stays in
the system instruction. Only exact user-source substrings can satisfy `sourceQuote`.
The real failed candidate diagnoses `$.constraints[10].sourceQuote`; runtime SQL
contains no MSFT-specific or candidate-specific workaround.

The helper checks unchanged source/candidate and the existing three-attempt budget.
Unknown failure, exhausted budget or changed source/candidate cannot acquire a retry.
Semantic review and business admission remain enforced with their existing confidence
policy; calibration is still unproved. Deterministic receipts never fabricate System
One approval. Completed contracts, turns, source packets and effects stay retained.

## Original requests and qualification

After execution, [resume-input.json](resume-input.json) resumes the same verification:
conversation `c70a85e0-72a4-4980-8cb7-f5f74b7fb640`, last completed run
`ba4dac78-e442-6a1b-c79c-89c558efe77f`. Objective/principal are unchanged.
[msft-resume-input.json](msft-resume-input.json) retains the separate original MSFT
conversation `e80a7608-df81-4020-bbc9-9cd85711a06c`. Its original run ID is not yet
independently resolved: recover by conversation and reconcile active execution first;
never substitute the reader run ID. No data needs resubmitting.

Native proof must establish source-grounded accepted meaning, System One review/route
selection, bounded DeepSeek roles, deterministic admission, retained narrowing and
original fulfillment. MSFT additionally needs actual sourced/as-of price evidence with
appropriate market-session semantics. Passing entry does not prove price delivery.

[Qualification](qualification.json) retains 17 passed SQL check groups: actual failure
inputs, real amended procedures, explicit model/retention fixture doubles, the full
three-turn path, exact replay and preservation after conflict. No native success or
SLO attainment is claimed. The offline generator preserves prior packet bytes;
`prepare-tests.mjs` generates isolated fixture SQL and never connects to a database.

```powershell
$env:NODE_OPTIONS = "--import=./tools/frontend-kernel/register.mjs"
node tools/estate-engineering/check-maintenance.mjs
node --test --test-concurrency=1 tools/estate-engineering/maintenance.test.mjs tools/estate-engineering/entry-recovery/package.test.mjs
```
