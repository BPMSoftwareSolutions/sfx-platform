# Contract-driven development in SideFX

This is the shared working guide for people and agents using Codex, Claude Code,
OpenCode, GitHub Copilot, or another harness. The [product contract](../../sla/product-contract.md),
[authoring SLA](../../sla/authoring-sla.md) and [change admission contract](../../sla/change-admission.md)
govern. Start with [AGENTS.md](../../../AGENTS.md) and the [skill for the surface](../README.md).

Identify the applicable schema, declaration revisions and behavioral promises before
choosing a test. A schema defines valid forms. The original implementation supplies
independent observations for a conversion. For a new feature, derive expected results
from the approved requirements. A disagreement between the original and the intended
contract is a separate product decision. Preserve both observations.

Use the application as the engineering workspace. A second engineer should be able to
open the same run, examine the same evidence, repeat the checks and explain the result
without a chat transcript or a folder of scratch files.

### How an agent finds this guide

Every entry point leads to the [shared documentation index](../../README.md).
Follow the [discoverability invariant](../../sla/product-contract.md#documentation-discoverability)
when recording work. Link the guide, its governing contract and its evidence in the same change.
After staging, run `node docs/check-discovery.mjs` from the repository root.

| Environment | Entry point |
| --- | --- |
| Codex and OpenCode | Start at the repository [AGENTS.md](../../../AGENTS.md). |
| Claude Code | [CLAUDE.md](../../../CLAUDE.md) imports the same repository instructions. |
| GitHub Copilot | [Repository instructions](../../../.github/copilot-instructions.md) point to the same two documents. |
| Another harness or a human | Start at the [README](../../../README.md). Supply these instructions explicitly if the harness does not discover them. |

The harness needs a way to drive the signed-in app visibly, run repository checks,
inspect the selected revision and observe the delivery system. Use the controls and
permissions the operator provides. Keep one guide for the sequence across harnesses.

## Every tool is an SEJ project

When the work needs a tool, build it as a [deterministic SEJ project in Project code](../../sla/product-contract.md#every-tool-is-an-sej-project-in-project-code).
This includes a converter, a generator, a gatherer, a binder or a one-time fix.

1. Write the canonical Gherkin for what the tool does.
2. Compile its circuit, bind its providers and make its fixtures by rule. Where no rule yet writes a form, write it by
   hand, prove it on a fixture run, then write the rule that produces it and let the rule write it.
3. Declare it in the estate database once its fixtures hold. Prove it with a live run.

Use a script only to check work that is already done. If deleting the script would stop a step, or leave a saved
file or a declaration that nobody could make again, it is doing a tool's job. Build the project instead, or
report the gap. In the report say which tool did each step.

## Before the first edit

When the caller needs a new estate capability, start with
[New software in Project code](../../maintenance/create-estate-capability.md).
The guide includes a complete feature, decision table and first-release checks.
The [MongoDB Document Store release](../../maintenance/mongodb-document-store-2026-12-30.md)
traces those checks to saved projects, `author-provider` receipts and live storage effects.

For every repair, first open the [canonical Gherkin in Project code](../../sla/product-contract.md#canonical-gherkin-starts-every-repair).
Reuse the owning scenario when it already states the promise. Restore missing Gherkin
or establish an approved change in the project before touching its implementation.
An agent without IDE access can inspect evidence and report the next step. It cannot
replace this authoring path with a local implementation.

For Transform, [retain a checkpoint](../../sla/product-contract.md#deterministic-transform-checkpoints)
before handing work to another session. Apply the [independent resume checks](../../sla/authoring-sla.md#repair-and-resumption-evidence)
before claiming the handoff works.

1. Turn the request into an observable success in the canonical feature spec. Name the
   caller, input contract, expected public result, success variant, child obligations,
   failure behavior and what must survive a reload. Write down what would disprove success.
2. Check the working tree, target environment, selected identity and served revision.
   Preserve existing work. Distinguish an authorized live run from a read or fixture replay.
   Reuse the person's existing authorization within its scope. Do not create new side
   effects merely by opening a page. Leave secrets with the user.
3. Use the harness's **visible browser or desktop controls** to open the affected screen.
   Follow the [live-app inspection guide](../live-app-inspection/SKILL.md).
   Read the actual controls after each transition. Keep the operation observable and explain
   what is being checked, any material failure and the next action. A harness without
   interactive control can check retained evidence and run independent comparisons.
   Record exactly which live checks remain unverified until a harness with control performs them.
4. For a defect, reproduce it on the supplied run before creating another run. Record
   capability, namespace, scenario revision, run ID, event cursor, observed and expected
   outcomes and the first failing operation. For a new feature, choose the closest real
   retained behavior as a baseline. Record the missing behavior explicitly.

## Choose evidence for each contract obligation

Use a fixture when controlled inputs, provider data or a regression case help check
an obligation. Other evidence includes an independent implementation, an invariant,
a retained run and a comparison of the original with its proposed replacement.
Choose the order that exposes the risk. A fixture derived from a generated program
can check whether that program runs. Its own expected answer cannot establish
agreement with the original. For a conversion follow the
[SEJ comparison process](../frontend-kernel/README.md#compare-a-conversion-with-its-original).

Start with the intended public contract and the person's input. Make the desired result
independently checkable. Describe what each real provider would receive and return.
Use an isolated draft, the declaration's fixture facilities or a repository test to exercise
the proposed behavior. Keep proposed data out of shipped clients. If a step has no
declaration yet, record the failing expectation and the missing step. A design exercise
cannot establish that the live feature works.

| Question | Evidence to prepare before implementation |
| --- | --- |
| What should the caller receive? | A concrete success variant and independently derived result checks. |
| What varies between requests? | Different objectives, routes, provider responses, loops, optional and repeated children. Select by declaration and invocation identity. |
| What must be safe? | A denied or classified case, missing evidence, stale declarations, wrong invocations and a tampered answer. Check explicit failure and absence of protected values. |
| What must persist? | Saved additions, edits and removals on every affected board. Check the same principal after reload and in a fresh reader. |
| What would fool a shallow check? | An opening scenario match, an extractor summary without the source bytes, a successful parent with a failed child, or a previously saved fixture from another run. |

When using a fixture, run it through the shared SEJ engine and a kernel.
Mock provider **data**. Execute the actual steps, conditionals, loops, transforms and
child dispatches. A fixture run makes no live provider calls. Confirm the intended failure
before the change, or document the precise missing surface. A refusal or negative case
can verify a guard. Only declared success proves the capability.

## Investigate in the running application

| Screen | Use it for |
| --- | --- |
| [Coding agent](https://sidefx-web-staging.azurewebsites.net/circuit/agent) | Inspect the original file, saved SEJ, rule credit and gaps. Follow the [frontend kernel guide](../frontend-kernel/README.md#compare-a-conversion-with-its-original) for independent comparison. |
| [Explorer](https://sidefx-web-staging.azurewebsites.net/circuit/explorer) | Follow the exact run. Use **In the estate** to see calls join. Inspect the failing visit and its immediate producer and consumer. |
| [Run analysis](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis) | Reconcile admission, trace, child identities, completion and retained result. Read its [guide](../run-analysis/README.md) first. |
| [Maintenance](https://sidefx-web-staging.azurewebsites.net/circuit/maintenance) | Open the declared capability, inspect its revision, exercise a saved fixture on a clean trace and compare both fixture views. |
| [API catalogue](https://sidefx-web-staging.azurewebsites.net/circuit/api-catalogue) | Inspect published routes, active revisions, bindings, providers, publication receipts and recovery versions. Read the [Maintenance guide](../maintenance/README.md) first. |
| [API catalogue → SQL](https://sidefx-web-staging.azurewebsites.net/circuit/api-catalogue?view=sql) | Select **Estate SQL** for declarations and **Identity SQL** for runs and retained evidence. Check the selected database before F5. |

Start with narrow, read-only questions. Is the trace complete? Which revision was selected?
Which operation supplied this answer? Does the retained byte count match the transport?
Compare input, answer, caller envelope and terminal result at their own boundaries. A digest
can verify bytes but cannot reconstruct them. Distinguish a missing capture from a failed
join and a genuine provider failure.

For a SQL probe, first inspect the selected object's schema and parameters in Object
Explorer. Use a scoped query that returns only IDs, counts, states, lengths and hashes.
For multi-statement batches declare the result columns first when the engineering screen
needs them. Read the result or the exact error. A timeout leaves the outcome unknown.
Read back the state before retrying a write. Use a retained run or a repeatable probe
to test one hypothesis at a time. Check the real provider identity after an operator
probe, since their permissions may differ.

Keep investigations in the app and in memory. Query tabs are transient. Keep reusable
checks, declaration sources and tests in the repository. Keep every tool that does a step
as an SEJ project in Project code. Keep authoritative revisions
in the estate and runs and evidence in the identity database. Do not depend on scratch
directories, private scripts, exports, screenshots, direct database connections, API
keys or access to a different agent's machine. The signed-in CLI and published reads
can independently check the visible workflow. Never copy a secret or classified value
into a prompt, log, fixture or commit.

### Calling a capability needs no endpoint

On the command line, sign in with `sfx login`. Then call a capability by name, and
the estate resolves its declaration, its providers and its credentials:

```sh
sfx-api capability observe <capability> --input <input> --json
```

- Never pass an endpoint, set one in the environment or call another host to make a
  capability work. Never ask the person to sign in somewhere else for it.
- Ask for a command-line sign-in only when `sfx-api whoami`, with no endpoint, says there
  is no session.
- The desktop has a sign-in of its own. It asks for a URL, a username and a password.
  `sfx login` asks only for a username and a password. Don't mistake one for the other.
- When a call fails in either client, name the capability, the run and the first step that
  failed. Compare it with a run that worked and repair that cause.
- Some checks in this repository compare the command-line session's address with a fixed
  one and stop. That is a fault in the check. Repair it there, and keep the session you have.

The [rule](../../sla/product-contract.md#calling-a-capability-needs-no-endpoint) governs every guide.

## Change the smallest owning declaration

For an existing estate capability, follow the [estate capability lifecycle](../../maintenance/estate-capability-lifecycle.md)
for the Project code steps, separate receipts, recovery checks and fresh caller verification.
The [Store Credential record](../../maintenance/store-credential-2026-12-30.md)
shows a single capability changed through an existing estate writer in Maintenance.

1. Fix the first incorrect boundary. Keep working steps and preserve the original run.
   For an agentic network, bind each child to its exact invoking cell, execution,
   scenario visit and revision. Do not key behavior to a ticker, prompt, fixed call
   count, provider order shared across runs, or a specific run ID.
2. Use declarations for new commands, routes, fixtures, capture rules, revised steps
   and performance fixes. Keep the API host and SDA runtime kernel stable. Share client
   rendering and verification through the common engine. Implement consumer changes
   only where the consumer owns the behavior.
3. Check the proposed revision, current digest, full candidate, rollback revision and
   tests. Use the API catalogue's publication workflow for commands. For estate
   declaration batches use the reviewed writer through **API catalogue → SQL**.
   Validate the database, expected prior revision, transaction and candidate digests.
   Keep every prior revision needed for recovery.
4. **Publish**. Read the receipt and confirm the candidate is stored. **Activate**
   separately when its consumers can read it. Compare the selected and published
   digests for every affected declaration in a new read. A successful SQL message
   alone is insufficient. Keep a compatible reader deployed before switching a wire
   format. Retain old readers for saved evidence.
5. If activation breaks a proven path, use the guarded rollback for that change,
   verify the restored selection and keep the unsuccessful run. Correct the cause
   and repeat publication and activation against the current basis. Preserve earlier
   completed work. Do not grant extra access solely to pass an operator probe.

## Deliver and prove the live path

- Run focused tests, compatibility checks and applicable packaging and desktop checks.
  Inspect the diff. Check the new cases actually exercise the changed code. Never wait
  for a pipeline that the chosen delivery path does not start.
- For a frontend change, push the reviewed paths through the repository's release flow.
  Identify the **Frontend image** run by commit SHA. Watch it to a terminal state.
  Compare the running app's **Web · release** with that commit. A green build and an
  older served revision leave deployment unverified. Separate publishing declarations,
  deploying the web app and qualifying desktop in the report.
- With authorization, run the same objective in the visible app. Follow the new run
  ID to completion. Let the retained trace finish writing. Confirm the parent, the
  actual number of child executions and all success obligations. A second objective
  or an older saved run helps detect request-specific behavior.
- For circuit replay in Explorer, select **Use run evidence → Review run**. Confirm the ID, all visits,
  skipped and incomplete counts and any duplicates. **Apply run data** and wait for
  **Fixture changes saved**. Reload. Confirm the same parent, child records and revision.
- For those saved fixtures use **Open in Maintenance**, reload and check the selected fixture identity. Start
  **Run fixture** with a clean trace. Use **One circuit** for the current invocation and
  **In the estate** for the accumulating graph. Check the provider steps, returns,
  terminal expectation and each child's success. Verify every saved occurrence with
  a fresh reader. Count intermediate scenario matches separately.
- Compare the original failing invariant directly. For large answers compare the
  replayed bytes, decoded text, original length, digest and repeat count. An extracted
  summary can produce a plausible report with none of the original transport bytes.
  For a latency change state exactly what the measurement includes.

### Follow the exact frontend deployment

For this repository a push to `main` that touches a path selected by the
[frontend workflow](../../../.github/workflows/frontend.yml) starts the deployment.
For documentation-only changes validate locally and push directly to `main`.
Do not dispatch a workflow just to deliver documentation. The deployed application
may therefore have a different revision from the latest documentation.

After a frontend push, use PowerShell to identify the run for that commit. Allow
for registration time. If it is absent, check delivery status before acting again.

```powershell
$revision = git rev-parse HEAD
gh run list --branch main --commit $revision --json databaseId,headSha,name,status,conclusion
```

Match **Frontend image** and the complete SHA. Run `gh run watch <databaseId> --exit-status`
for that entry. Open the staging app in the visible browser, refresh and inspect
**Web · release**. Follow the release link to resolve a shortened SHA. If the release
rolled back or a later push superseded it, identify what is actually serving before
testing. A declaration-only activation is verified by its own selected readback.

## Repeatable oversized-answer check

The collector and five port declarations are in
[tools/fixture-drafts](../../../tools/fixture-drafts/). The generator prints a batch
to review. It has no database connection. For a pending change use the phase appropriate
to the currently selected revision. Never reapply a historical activation as a test.
Use the [collector instructions](../../maintenance/README.md#inspecting-a-scenario-circuit-2026-12-13) for the guarded phases.
The [transport probe](../../../tools/fixture-drafts/chunk-probe.sql) exercises the
provider handoff, answer count, exclusion and cleanup. Run it in Estate SQL.
A real provider invocation and replay must also pass.

For an already saved run, substitute the retained ID in this read-only PowerShell check.
Run it from the repository root, signed in on the command line as a person who can read that run.

```powershell
$runId = '<retained run ID>'
node --import ./tools/frontend-kernel/register.mjs tools/fixture-drafts/verify.mjs $runId --batch --oversized
```

Use `--oversized` for runs containing HTTP bodies over the old 256 KiB limit. It fails
if no such answer was exercised. Use `--batch` alone to check other retained runs.
Inspect the returned counts and the process exit code. Neither command admits a run.

### Worked example from staging on 2026-12-15

The OV3 evaluation needed to retain complete public answers past the old HTTP,
answer count and aggregate size cutoffs. The first collector passed an operator
probe but a live HTTP port lacked permission to execute it. The guarded rollback
restored the previous selection. The revised port transferred its answer on its
own SQL connection. The objective applied the exclusions and packed the answer.
No additional grant was needed. The probe then checked 1,920,022 bytes in 40 chunks,
131 entries, classification exclusion and cleanup.

The first replay still accepted an extracted summary. Checking the returned body
length exposed that gap. The [corrected frontend deployment](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/49559944963)
served revision `373420f3`. The reader checked the complete HTTP return, child and
caller and preserved the old reader for historical evidence.

| Check | Observed evidence |
| --- | --- |
| [AVGO in Explorer](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=request-capability-from-objective-v3&run=11c0a251-d5ae-4052-bf83-d6a7a41ba3b4&look=estate&at=observe&n=1&namespace=sidefx%3Acapabilities) | 92 retained entries representing 6,259,041 bytes before compression. Zero exclusions in this run. |
| Apply and reload | 40 saved and 40 restored visits across 17 scenarios. Zero incomplete or skipped. |
| [Clean fixture in Maintenance](https://sidefx-web-staging.azurewebsites.net/circuit/maintenance?open=request-capability-from-objective-v3&namespace=sidefx%3Acapabilities&scenario=request-capability-from-objective-v3&view=fixtures&fixture=sha256%3Afd6b3f1b7c8cb339c4591335ea5362fff742b74a83a0e8874301ba9d3229f913&look=estate) | 15 circuits and 38 successful executions including the parent. Two additional intermediate scenario matches. Expected and observed `RETURNED`. |
| Independent `--batch --oversized` read | Four exact HTTP bodies of 1,153,792, 1,183,587, 1,203,902 and 1,221,941 bytes. Each matched both base64 bytes and recorded SHA-256. |

These counts describe that run only. Discover the actual graph for every new
objective. Saved fixture links require the account that saved them. For another
account with access to the run, review and apply its evidence under that account
when authorized.

## What to leave for the next agent

Record the environment, baseline failure, expected behavior, change and governing
decision, active digests or their readback, served commit, deployment result, live
run and saved fixture links, reload counts, verified executions, negative checks,
remaining limitations and recovery path. Distinguish planned, tested locally,
published, active, served and verified. Link to durable evidence. Keep source values
in the protected product surfaces.

Every harness follows the same observable sequence. If a control or permission is
missing, report the exact step and its effect. Continue independent work. Never
substitute a local mock, a previous run, or an operator-only success for the user's
actual path.
