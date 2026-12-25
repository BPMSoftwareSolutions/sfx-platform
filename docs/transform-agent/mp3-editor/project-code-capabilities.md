# Project code capability backlog

**Delivery contract.** Each of the nine proposed capabilities below must be created as an SEJ project in Project code. The names are proposed identities. This document supplies build specifications and acceptance cases. It creates no projects or estate revisions. Check the estate by behavior and contract before creating a duplicate. Repair matching existing SEJ capabilities in their owning Project code projects.

## Build each project the same way

1. Open [Project code](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project). Create a New software project for the provider, or open the owning project when revising an existing capability. Use a declared backend interface for reusable provider logic. An API interface here describes a caller contract and requires no new API catalogue route.
2. Start with one canonical `features/<id>.feature` for the experience. Name the request fields, event, provider calls, outcome variants and rule deciding each outcome. Use the proposed Given, When and Then clauses in the [acceptance plan](acceptance.md) as starting points. Inspect installed contracts before finalizing types and IDs.
3. Compile using `compile-gherkin`. Complete the generated operations in the SEJ editor by rule. Keep `circuits/<id>.sej.json`, inputs, event, providers, outcomes, compatible bindings and `fixtures/<id>.json` accessible in Explorer. Check the operating revision and how the project maps it to its estate declaration. Keep UI text and per-project policy in project data.
4. Bind declared dependencies through `bind-provider-port`. Keep the input contract, result contract, namespace, target and definition digest. Define success, invalid or stale input, missing evidence and an unavailable effect. Preserve the current project if qualification fails.
5. Run the positive case, a failure control, a changed revision and a second consumer. Exercise the current implementation with only provider data mocked. Verify coverage through `verify-circuit-coverage` and all applicable kernels. Debug at the first differing operation. Use `assemble-software` only when the build contract holds.
6. Save and reload the project, preserve every unrelated operation, qualify the revision and retain the proof. With authorization, publish the candidate to the estate, read it back, then activate separately. Confirm the selected declaration, Gherkin and fixture pins. Run the provider on the original case and then its caller. If the selected revision fails, return to the last qualified selection through the authorized rollback path and preserve the failure.

## Sequence the work

| Milestone | Projects and existing owners | First observable result |
| --- | --- | --- |
| 1. Exact failure and restart | 1, 2, 3, 8 and `resume-transform` | Reopen one rejected import with a verified fixture, skip a completed stage and invalidate stale evidence. |
| 2. One complete state edit | 4, 5 and 7 | Timeline and Add Clip agree after the same edit in the original and proposed application. |
| 3. Browser effects | 6, 5 and 7 | Every device effect has a compatible declared target or an explicit blocker. |
| 4. Admission and reuse | 9, the existing Transform providers and Verify Agent | A fresh Transform and Verify complete for the same revision. A second project uses the unchanged tools. |

**Keep the deterministic boundary explicit.** A capability uses only declared inputs and versioned rules. Read, compare, plan and validate have no external effects. Storage, activation, authorized device actions and live replay are separate declared calls. The owner performs each write using its existing authority and returns a receipt. No provider acquires a person's permissions just because it can generate a request. Use `ask-model` or `ask-system-one` only to propose competing responsibilities when the evidence leaves real ambiguity. Independent rules confirm candidates. A person resolves only an irreducible choice. No model generates executable mechanics, assigns a verdict or invents success evidence.

## Reuse and repair these capabilities first

| Capability or family | Current responsibility | Required change or check |
| --- | --- | --- |
| `diagnose-run-failure` | Locate a failing operation in a retained run. | Include the exact unsuccessful child, even under a completed parent, and distinguish a planned refusal from a failed obligation. Record execution ID and cursor. |
| `replay-provider-call` | Recover one invocation and its nested provider answers. | Validate completeness, revision and confidentiality. Keep recorded replay, changed-input comparison and fresh estate execution distinct. Test repeated invocations of the same provider. |
| `resume-transform` | A prior Project code draft evaluated event reuse. The retained qualification records 30 local decisions. | Extend only through reviewed contracts. Read an independent receipt, decide reuse, recompute, reject or reconcile, and have the caller perform the handoff. The draft alone does no save or dispatch. |
| `transform-derive-project-events` and `transform-bind-feature-obligation` | Derive triggers and check binding ranges. | Restore canonical feature alignment and fixture coverage. Check every relevant action and effect against the correct revision. Keep `BOUND` separate from scenario success. |
| `transform-check-project-decisions`, `transform-retain-scenario-identity`, `transform-resolve-action-set` and `transform-resolve-scenario-obligation` | Validate retained decisions and resolve competing responsibilities. | Tie decisions to cases and consumer identity. Invalidate only decisions whose supporting evidence changed. |
| `transform-account-project-steps` | Count unique placed steps from checked resolutions. | Preserve missing identities and reasons, distinguish shared uses, and reject unchecked totals. The empty-run partial branch is diagnostic. |
| `transform-propose-project-scenarios` and `transform-agent` | Run eight stages and deliver the project result. | Consume project-scoped evidence and receipts. Keep partial work, compare all pins, and issue a complete response only when all governing checks hold. |
| `verify-agent` and existing Build, Debug, Execute and Publish providers | Prove the assembly and its consumers. | Use the same estate-role contract across projects. Confirm the active definition before each press. Require actual fixture outcomes and unchanged unrelated operations. |

## New SEJ project briefs

The proposed request and result names follow `<id>-request.v1` and `<id>-result.v1` until reviewed against the estate. Treat these as proposed interfaces. Each result needs an outcome, the scope it answers, the evidence it used and precise missing items. Pass protected data by authorized reference.

### 1. Find every refused operation

**Project** `index-transform-refusals` · **Generated capability** `index-transform-refusals.sej.json`

**Inputs.** Candidate and source digests, module declarations, operation expressions, target profile and rule revision.

**Decision and output.** Resolve module and operation prerequisites independently. Emit sorted site keys, source ranges, provider, action, operand, failed rule and current disposition. Keep unresolved selectors as computed values.

**Positive case.** The archived snapshot yields 2,599 exact keys across ten modules and both missing library controllers. No duplicate or missing key.

**Failure control.** Hide one trace or change the policy digest. Report incomplete evidence and invalidate the affected assessment. Never use a stale total.

**Exit evidence.** A complete inventory includes every operation and reason. Completeness can succeed while the candidate still has blockers.

### 2. Replay the call I selected

**Project** `capture-repair-fixture` · **Generated capability** `capture-repair-fixture.sej.json`

**Inputs.** Run, namespace, execution and parent IDs, sequence cursor, selected declaration, authorized input, nested replies and independently derived expected variant.

**Decision and output.** Emit a fixture bundle for the selected invocation and its consumers. Preserve expected outcome and assertions separately. Keep references to protected content. Save only through the authorized project path.

**Positive case.** Two invocations call the same provider. Reopen the second call and reproduce its exact failure before editing.

**Failure control.** Missing reply, redacted required input, stale definition or absent expected outcome produces an explicit incomplete case. A diagnostic refusal never marks the repair passed.

**Exit evidence.** The same fixture reopens on a fresh reader with both the original result and the independently chosen success condition.

### 3. Check what I am about to build

**Project** `validate-repair-revision` · **Generated capability** `validate-repair-revision.sej.json`

**Inputs.** Base and candidate feature bytes and digests, scenario versions, compiled operations, schemas, fixture expectations and selected bindings.

**Decision and output.** Recompile by rule. Compare stable operation IDs, dependencies, outcomes and fixture expectations. Report field-level differences. Require an explicit feature change for intentional removals.

**Positive case.** A round trip retains all five Verify Agent operations. A complete fixture keeps its terminal outcome and all assertions.

**Failure control.** Reject binder revision 114677 paired with 114678, a missing operation, a missing expectation or a changed contract. Leave the last verified assembly selected.

**Exit evidence.** A matching revision is eligible for qualification. Build credit still requires independent execution evidence.

### 4. Open a project with shared library values

**Project** `resolve-project-module-exports` · **Generated capability** `resolve-project-module-exports.sej.json`

**Inputs.** Entry and module graph, export declarations, initializer SEJ, controller metadata, aliases, import digests and target semantics.

**Decision and output.** Classify entry, controller, pure function and value. Resolve each reference to its owning export by digest. Return a linkage plan with order, lifetime and narrow missing contracts.

**Positive case.** Resolve 13 state and 11 helper bindings. Two consumers observe one selection. A second project instance starts clean.

**Failure control.** Reject wrong digest, missing export, unproved initialization order, unsupported cycles or an unavailable shared-state mechanism.

**Exit evidence.** Every consumed export resolves uniquely and is representable through the selected target.

### 5. Repair a class of unsupported operations

**Project** `lower-page-operations` · **Generated capability** `lower-page-operations.sej.json`

**Inputs.** Pinned inventory, linkage plan, rule revision, typed receiver, expected effects, current declaration and target profile.

**Decision and output.** Apply a qualified transformation by rule. Compile the proposed feature or expression using declared mechanics. Emit a change set, old-to-new step mapping, affected consumers and residual refusal codes.

**Positive case.** Prove immutable constant expansion and supported data reads. Run the same inputs on the original and new expressions. Reapplying the rule produces no further edits.

**Failure control.** Reject an unknown receiver, changed evaluation order, unsatisfied precondition or dropped operation. Never map a DOM handle to an ordinary data object by name alone.

**Exit evidence.** The newly compiled revision passes the target check and the paired behavior checks. Each replaced identity has a retained successor or approved disposition.

### 6. Bind a browser effect to an available provider

**Project** `resolve-project-effect` · **Generated capability** `resolve-project-effect.sej.json`

**Inputs.** Effect semantics, caller and target, schemas, permission scope, candidate declarations, timing, cancellation and correlation requirements.

**Decision and output.** Check action, schema, execution location, authorization and result compatibility. Use bind-provider-port after review. Return a proposed binding and completion branches. Run no effect during selection.

**Positive case.** A supported target returns correlated success and failure. Cancellation and an older completion cannot overwrite the current edit.

**Failure control.** Reject missing device access, wrong input shape, an incompatible provider revision or an ambiguous side-effect receipt. Never replay a write to discover whether it already happened.

**Exit evidence.** An authorized test through the real endpoint demonstrates the intended effect and cleanup. Unavailable effects stay open.

### 7. Compare what the user experiences

**Project** `compare-scenario-behavior` · **Generated capability** `compare-scenario-behavior.sej.json`

**Inputs.** Canonical case and source identities, approved inputs, event sequence, original observations, SEJ observations, comparison rules and kernel identities.

**Decision and output.** Align observations by event and effect identity. Compare outcomes, state changes, negative effects, ordered calls and artifact metadata. Return equality, difference or missing evidence per obligation.

**Positive case.** Selection, clip order, normalized project JSON and audio frames match under predeclared comparison rules. Keep raw digests and a reason for any ignored field.

**Failure control.** Detect reordered clips, wrong channel, a missing callback, changed status, missing output or a comparison against the candidate itself.

**Exit evidence.** Every required observation is independently established for the current revision. A partial comparison remains visible.

### 8. Keep completed work after a provider fails

**Project** `record-transform-checkpoint` · **Generated capability** `record-transform-checkpoint.sej.json`

**Inputs.** Project and source revision, stage, dependency pins, verified result reference, execution and receipt identities, completed effects and pending work.

**Decision and output.** Build a versioned checkpoint with per-stage receipts, remaining identities and immutable artifact references. Return a conditional save request for the authorized project owner. Read back the digest before reporting a save.

**Positive case.** Fail after accounting, reload a fresh project reader and recover the exact preceding result. A repeated save with identical content has one effect.

**Failure control.** A concurrent edit, mismatched stored digest, missing receipt or unknown write result cannot advance the checkpoint. Preserve the prior revision.

**Exit evidence.** The authorized caller can read and independently verify the saved result. The resume decision is made separately.

### 9. Supply a reviewed proposal to accounting

**Project** `prepare-transform-evidence` · **Generated capability** `prepare-transform-evidence.sej.json`

**Inputs.** Verified project reading, canonical feature, complete source inventory, compatible ranges, trigger facts, rule revisions, decisions, case evidence and stable obligation identities.

**Decision and output.** Produce the input expected by the existing resolver and accountant. Link each candidate action to signed or retained observations, competing responsibilities and distinguishing cases. Preserve overlapping uses and report unclaimed steps.

**Positive case.** A fully reviewed project supplies checked action runs for every required decision. Multiple consumers of a helper do not inflate the unique step count.

**Failure control.** Reject an entry-only binding, unrelated case, missing range, invented disposition, aggregate-only coverage or stale reviewer choice. Preserve the candidate for repair.

**Exit evidence.** The existing account provider independently returns complete coverage. Only the parent can admit a valid transformation result.

## Checkpoint and repair invariants

| Saved identity | What must match before reuse |
| --- | --- |
| Project scope | Project ID, repository, commit, canonical source revision, candidate, entry, feature and prepared-source transformation record |
| Producer | Namespace, declaration digest, scenario and operation revision, ordered dependencies, target profile and mapping authority |
| Call | Original run, call and parent identities, input digest, cursor interval, successful result and independently read receipt |
| Work | Unique source and step keys, original and replacement ranges, decisions, scenario references, outstanding diagnostics and observed effects |
| Save | Prior checkpoint digest, expected project revision, new document digest, acknowledgment and superseded checkpoint |

**REUSE** applies only to confirmed output with matching inputs and producer. **RECOMPUTE** starts at the changed prerequisite and includes dependent work. **REJECT** isolates incomplete, untrusted or altered evidence. **RECONCILE** checks the authoritative receipt after an interrupted write before any retry. A proposed repair can run in isolation, but it cannot replace a verified result while evidence is missing.

The same requirements apply to people, models and harnesses. Use the app's declared reads, controls and evidence. A local skill, personal token, copied SQL batch or computer-specific launcher cannot be a required step in the finished experience.
