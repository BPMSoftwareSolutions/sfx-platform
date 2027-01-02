# Maintaining an estate capability

Use this guide when a caller gets the wrong result from an existing estate capability.
Start with what the caller tried to do. Finish when a fresh call to the selected
revision produces the promised result and the trace accounts for its effects.
If no capability owns the behavior yet, [create one from scratch](create-estate-capability.md).

[Worked example with staging receipts](store-credential-2026-12-30.md) ·
[Handoff checklist](#handoff-checklist) · [Recovery](#when-a-check-fails)

This is a working guide for people and agents. The [product contract](../sla/product-contract.md#canonical-gherkin-starts-every-repair),
[authoring SLA](../sla/authoring-sla.md#repair-and-resumption-evidence) and
[change admission contract](../sla/change-admission.md) govern.

## The path through SideFX

| Where | What to do | Evidence to carry forward |
| --- | --- | --- |
| Maintenance and Explorer | Find the failing visit and its caller. | Selected revision, run ID, event cursor and first incorrect result. |
| Project code | Open or import the capability. Select the owning scenario and save the regression. | Project, feature digest, scenario and reproducible case. |
| Project code | Debug, repair, compile, bind and test. Reopen the saved revision. | Compiler receipt, circuit digest, bindings, fixture results and coverage gaps. |
| Project code and Maintenance | Review the complete candidate and the last usable revision. | Expected base, candidate digest, affected consumers and recovery plan. |
| Maintenance | Publish the reviewed document. Activate it separately. | Two receipts and a fresh read of the selected revision. |
| Maintenance and the original caller | Replay safely, then exercise the real path with authorized, isolated input. | New run IDs, terminal result, provider effects and disclosure checks. |

The **estate database** owns declarations. The **identity database** keeps project
documents, runs and evidence. Keep the work there so another engineer can resume
from the project and run IDs. The signed-in app is the engineering workspace.
Use published reads and the installed CLI to corroborate what the screens show.

Before starting, identify the environment, namespace, capability, scenario and
principal. Establish which live probes, writes, publication, activation and recovery
actions the operator authorized. Reuse that authority within scope. Opening an
existing record is a read. Pressing **Run it**, even on a capability that reads
a declaration, admits a run. A documentation example grants no authority.

## 1. Trace the caller's failure

1. In [Maintenance](https://sidefx-web-staging.azurewebsites.net/circuit/maintenance),
   open **In the estate** and select the capability and scenario. Record the
   selected document digest, scenario revision, contracts and provider bindings.
   Keep the previous working revision available for recovery.
2. Open the reported run in [Explorer](https://sidefx-web-staging.azurewebsites.net/circuit/explorer).
   Match the input contract, calling operation, execution and visit. Follow each
   return to its caller. For repeated calls, keep each invocation separate.
3. Compare the input the caller supplied, the value the next provider expected
   and the answer it received. Work backward from the error to the first boundary
   where they differ. Record the cursor and the expected public result.
4. Pick a known working control. Change one factor at a time. For example, hold
   the reference and test data constant while changing only the request envelope.
   This distinguishes a shape mismatch from a broken provider.

**Protect the evidence.** For a classified request, inspect only safe metadata and
approved redacted views. Keep the value with the person. Use a nonsecret marker
and a dedicated test reference for an authorized reproduction. Preserve the
field names, nesting, types and failing condition. Label this a reproduction.
Only verified original input supports a claim of exact replay. If a trace contains
a real secret, stop copying it, restrict the incident details to the authorized
channel and notify the owner. Repairing a capability does not erase retained data.

## 2. Open the owning scenario in Project code

Use the [Coding agent](https://sidefx-web-staging.azurewebsites.net/circuit/agent)
and choose **Project code**. Pick the starting point that preserves the most evidence.

| What you have | What to open | What to verify |
| --- | --- | --- |
| A saved owning project | Reopen it and select its canonical `.feature`. | Compare the saved bytes, digest and scenario revision with the selected declaration. |
| A capability name | **New project → Estate capabilities**. Name the project, search, select the capability and press **Create**. | Check the selected capabilities, named dependencies, features, circuits, fixtures and reported gaps. |
| A safe run spanning several capabilities | **New project → A run**. Supply the retained run ID, name the project and press **Create**. | Check the origin in `scenarios/estate.json`, the visits actually reached and any unresolved calls. |

The [import scenarios](../../live-circuit/circuit/agent/frontend/data/interface/start-project.v1.feature)
describe what `convert-estate-capabilities` keeps. A saved import stays on its
recorded revisions. Reopening it does not update it to today's estate. Check
dynamic calls against the trace. If the estate has moved, compare the revisions
before deciding which work to carry forward.

Select the scenario that defines the caller's success. For a port without its
own scenario, start with the calling scenario. Keep correct Gherkin unchanged.
If the feature is absent, a template or inconsistent with the agreed behavior,
preserve the prior revision and restore the approved promise in Project code
before editing the implementation. Write each clause in the caller's words.

| Clause | Question to settle |
| --- | --- |
| Given | Which input, state and preconditions distinguish this case? |
| When | What does the caller do and which providers perform the work? |
| Then | What can the caller observe, which effect must occur and which effects are forbidden? |

Save the failing case against that scenario before changing a rule or binding.
Record where the expected answer came from. A working control, the governing
contract and the caller's independent observation can each settle different facts.

## 3. Debug and qualify the repair

For an imported capability with a safe retained trace, use **Run history** in
Project code. Open the matching run and choose **First failure**. Select
**Repair provider** to open the current declaration at the failing call. Compare that
revision with the recorded one. Use **Compare proposal** for a single
expression and **Back to trace** to return to the visit. Keep the proposed
rule in the owning project. **Save repair draft** should read back as
**Draft saved in project**. With verified input, **Rerun repair** exercises
the full saved scenario locally. Keep this result separate from the later
estate run. For an unavailable or sensitive capture, use the isolated fixture.

1. **Reproduce.** Open the fixture in **Circuit view**. Run it and use **Debug**
   to inspect the first differing input or return. Keep the failing evidence.
   In a fixture, mock provider data and execute the actual decisions through a
   kernel. Check whether an operation ran, was skipped or never returned.
2. **Repair the owner.** Change the smallest rule, contract or binding that
   explains the difference. Preserve compatible callers, unrelated declarations
   and the public result contract. Put validation before the first protected
   operation. A rejection label alone cannot establish that the next step stopped.
3. **Compile and bind.** Save the feature, press **Compile feature** and check
   the `compile-gherkin` receipt for the saved text. Inspect the generated SEJ.
   Use **Bind providers** and inspect the saved identities and digests. An estate
   port runs inside a capability. Check its declaring authority and leave any
   absent port contracts absent. Resolve missing or ambiguous bindings before use.
4. **Exercise the cases.** Run the original regression, the working control,
   invalid and boundary inputs, and the affected callers. Use **Run all fixtures**
   and **Check coverage**. Identify any unbounded values, uncovered outcomes or
   paths proved only with mocked data. A negative case proves a guard. Check
   the positive case against its required result and effects.
5. **Reopen.** Read the saved project in a fresh session. Compare the feature,
   circuit, fixture and binding revisions. Rerun the case. A compiler receipt
   can refer to the previous successful build after a failed edit.

For an imported circuit, **Run on the kernel** checks the saved digests and
invokes the selected estate capability by name. It cannot prove that unpublished
edits are live. Qualify the edited project separately. See the
[Project code guide](../implementation-skills/coding-agent/README.md#estate-capabilities-become-one-project-december-26-2026)
and [provider binding rules](../sla/product-contract.md#project-code-provider-bindings).

## 4. Review the exact document to be released

Read the current declaration again. In Maintenance, the estate reader
`read-declared-capability-document` takes the namespace, capability and scenario
identities. Match its document and digest against the selected operations and
the project baseline. Explain any discrepancy before writing. Preserve the last
known usable document, its digest and a control that proves what it can do.

If preparing the change needs a tool, build it as a
[deterministic SEJ project](../sla/product-contract.md#every-tool-is-an-sej-project-in-project-code).
Give it its own feature, fixtures and bindings. Have it check the source and base
digests, refuse an unexpected base and produce separate requests for review.
Prove and declare reusable tools under their own authority. A script may check
the results. Keep generation and handoffs reproducible from the saved projects.

Review the **actual publication document** beside the project circuit. Check
the root, terminal conditions, all routes, operation order, contracts and bindings.
Exercise any behavior introduced while preparing the document. For example, if
the project skips three steps on refusal, show how the estate will prevent those
same calls. Require an independent check of both the success and rejection paths.

Keep three digests distinct. The feature digest identifies the promise, the
generated circuit digest identifies its implementation, and the declaration
digest identifies the exact document to publish. Compare like with like.

## 5. Publish, then activate

When the project can be released with
[**Release**](../coding-agent/projects/README.md#release-a-project-to-the-estate), use it. It lists
the changes below without sending any, then sends them on two presses, **Publish** and **Activate**.
Each change is still one run with its own receipt, and it stops at the first that isn't applied.
Review the document first, as section 4 says. Use the steps below for a project it can't release yet,
such as a circuit that calls a provider.

For the estate document path used in the [worked example](store-credential-2026-12-30.md),
open **Maintenance → In the estate → `apply-declared-change` → Run it**.
Review the visible `contractId` (`declared-change.v1`), `changeKind` and
`payload` for **each** action. Use the reviewed project's generated payload
unchanged. The table describes this writer's supported requests for this repair.
Other declaration types can have different writers and receipts.

| Action | Change kind and payload contract | What to verify before continuing |
| --- | --- | --- |
| Publish the candidate | `content-artifact-change` with `content-artifact-change.v1` | The change is `COMMITTED`. The retained capability declaration has the reviewed content digest. Check that the active selection is still the expected base. |
| Activate the published document | `capability-authoring` with `capability-authoring-change.v1` | The document matches the published bytes. Inspect the separate `DECLARE_CAPABILITY_DOCUMENT` receipt, capability ID, document digest and counts. Read the selected root, contracts and bindings again. |
| Bind changed canonical text when needed | `model-declare-capability-feature` with `model-declare-capability-feature-change.v1` | Compare the returned feature text and digest with the saved project. Recheck the selected operations. Record this receipt independently. |

Before activating, check the environment, authorization, expected base, consumer
compatibility and recovery revision again. Stop on drift. A committed publication
proves persistence. Selection requires its own readback. A committed activation
still needs a fresh caller result.

## 6. Retest in Maintenance and through the caller

**Replay saved evidence.** For a safe recorded circuit, open **Explorer → Use run
evidence → Review run**. Check the parent, child visits and incomplete or duplicate
records. Choose **Apply run data** and wait for **Fixture changes saved**. Reload
and verify the same parent and child fixture identities. Use **Open in Maintenance**,
reload and choose **Run fixture** on a fresh trace. Inspect **One circuit** for
the current invocation and **In the estate** for the accumulated calls. Check
each required child and the final return. If a run cannot safely be imported,
keep the isolated regression in Project code and state the replay limitation.

**Exercise the selected capability.** In Maintenance select the target again,
check the revision, then use **Run it** with authorized test input. Verify the
new run ID. If the form cannot represent the request, record that gap. An empty
submission can test refusal but cannot prove a populated request.

**Repeat the original caller's action.** Use the same entry point, principal,
input form and relevant state. For a CLI caller, the [installed CLI](../../clients/api/README.md)
can submit an approved, isolated test case by naming the capability:
`sfx-api capability observe <capability> --input <input> --json`.
[The call needs no endpoint](../sla/product-contract.md#calling-a-capability-needs-no-endpoint),
so a failure is never answered by trying another host. For a parent capability, run the
parent and follow the child result back to it. Inspect four independent facts.

- **Result.** The caller received the expected terminal outcome and fields. An
  intermediate `READY` or a successful transport response is insufficient.
- **Effect.** The intended provider confirmed the change exactly as required.
  Check persisted state through a safe, authorized read where available. Distinguish
  a write receipt from an independently verified downstream use.
- **Absence.** For an invalid request, trace the stop and verify that no protected
  provider ran. For a nonsecret marker, check both the response and every retained
  event page for disclosure. Never use a real secret as a search term.
- **Compatibility.** Rerun the known working control and affected consumers.
  Compare their observable results, allowing for fresh IDs and timestamps.

## When a check fails

| Observation | Next action |
| --- | --- |
| Saved source, binding or selected base changed | Preserve both revisions. Reopen, compare and regenerate against the reviewed base. Repeat affected checks. |
| Submission timed out or a save lost its acknowledgment | Recover by run ID and read the result and selection before retrying. A repeat can duplicate a write. |
| A fixture passes but a live trace continues after rejection | Find the first unexpected call. Compare the compiled condition with the actual estate operation sequence. Add the case to release checks. |
| The activation breaks a proven path or exposes intermediate data | Stop live use and alert the operator. Under recovery authority, restore the reviewed prior revision. Read back the selection and rerun its control. Retain the failed candidate and evidence. |
| The document, operation list, feature panel or observed behavior disagree | Record each read with its identity and time. Inspect the selected root and fresh trace. Keep the discrepancy open. Avoid repeating a write to refresh a view. |

Restoring a declaration changes future calls. It does not reverse external writes
or remove past disclosures. Handle cleanup and credential rotation separately
with the responsible owner. After recovery, recheck the base and qualify a new
candidate before publishing again.

## Handoff checklist

Keep the record with the saved work. A second engineer should be able to open
the evidence without rerunning a write.

- [ ] Environment, namespace, capability, caller and scope of authority recorded.
- [ ] Project link, feature digest, scenario, failing run or isolated reproduction,
      cursor, control and expected outcome linked.
- [ ] First incorrect boundary identified. Changed and preserved behavior explained.
- [ ] Saved circuit and binding revisions, fixture results, coverage gaps and
      consumer checks recorded after reopen.
- [ ] Expected base, candidate and recovery digests recorded. Publication,
      activation, selected readback and any feature change have distinct receipts.
- [ ] Fresh Maintenance and caller evidence linked. Success, forbidden effects,
      disclosure and compatibility checked at their respective boundaries.
- [ ] Failed attempts, recovery, unverified paths and the next authorized action
      recorded. No confidential input copied into the handoff.

For the shared workflow see [Contract-driven development](../implementation-skills/contract-driven/README.md)
and the [Maintenance guide](../implementation-skills/maintenance/README.md).
