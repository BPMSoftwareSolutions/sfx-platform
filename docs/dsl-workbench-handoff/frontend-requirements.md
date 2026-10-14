# DSL Workbench: frontend requirements for backend and PM

Prepared 2026-10-14 for project `capability-dsl`, task `dsl-workbench-verification`.

Status: frontend proposal for owner review and PM intake. These files do not register
capabilities, skills or task updates in the estate. Existing capabilities below are
supported by repository declarations; browser accessibility and live conformance
were not requalified for this handoff.

## Requested result

The Workbench displays a capability's DSL source, compiled document, deployed
document and circuit together. The user can invoke verification, inspect authoritative
verdicts, and follow separate before-state and after-state evidence from the task.
The CLI, Workbench and generated deck reference the same retained evidence.

Frontend supplies the screen requirements and implementation skill. Backend resolves
each requirement to an existing capability, a projection extension, or a new capability
with an explicit gap. PM records those bindings, owners, dependencies and skill pins.

## Capability requests

The requirement IDs below identify requested behavior, not installed capability IDs.
Suggested names are proposals. Prefer an existing declared capability when its contract
satisfies the requirement; this is not a request for one new capability per screen.

| Requirement / screen action | Existing basis or proposed binding | Required contract and owner response |
| --- | --- | --- |
| WB-01 Open Source / Document / Circuit | Proposed semantic read `read-capability-dsl-workbench`; backend may compose existing readers | Accept a capability reference and explicit revision selection. Return retained DSL source or a typed absence; source digest; compiled document and digest; deployed document and digest; specification/resolver reference; authoring receipt; circuit references; projection provenance; permitted actions. Distinguish original authoring source from a later re-expression. A digest alone does not provide retrievable source text. |
| WB-02 Compile a candidate for inspection | Reuse `compile-capability-dsl` | Existing input is `{source}`. Preserve `COMPILED` / `REFUSED`, `sourceDigest`, optional document/digest and diagnostics with code, line and message. Compilation does not deploy or replace the displayed historical compiled document. Qualify session-bound invocation and evidence correlation. |
| WB-03 Compare DSL against deployment | Reuse `assess-capability-dsl-parity` | Existing input is `{capabilityId, source}`. Preserve `PARITY`, `DRIFT`, `NOT_COMPILED`, `NO_DOCUMENT`, both document digests, difference count, member paths, diagnostics and normalization note. Current declaration compares the deployed document; historical comparison needs an explicit extension. Expose assessor/normalization identity and the compared revision basis through retained evidence. |
| WB-04 View verification obligations and run the selected suite | Reuse `read-capability-dsl-specification` for its declared vectors; backend to identify an existing verification launcher or propose `start-capability-verification` | Return versioned suite/probe references and coverage obligations. Invocation selects exact capability revision/digests, suite revision and before/after phase, with server-authorized actor and request correlation. Return run/receipt references and observable lifecycle. Declare side effects, refusal behavior and safe reconciliation; a UI must not execute migration scripts as probes. |
| WB-05 Follow a verification run and reopen its evidence | Backend to identify existing run/evidence projections or propose `read-capability-verification` | Read by retained run/evidence reference. Return lifecycle separately from verdict, per-probe results, scope/coverage, exact compared artifacts, timestamps, invocation identity, diagnostics, receipt references and availability. Distinguish pending, refused, incomplete and unavailable evidence from a verified result. Declare bounded paging/truncation and protected drill-down links. |
| WB-06 Inspect the live circuit, including descendants | Reuse platform circuit scene/observation services | Preserve root execution, immediate parent, call-site and child identities. Keep Linear and Combined defaults. A current declaration scene must be labelled as current when historical declaration recovery is unavailable. Opening child evidence must not start another execution. Qualify authenticated access to each referenced run. |
| WB-07 Attach before/after verification to the task | Backend to resolve the existing task writer/read projection; proposed fallback `record-task-verification-evidence` only if needed | Write task reference, phase, exact subject revision/digests and retained evidence reference under current authorization, concurrency and idempotency guards. Return a durable receipt and expose both links through a task read. Preserve earlier associations and report stale task revisions or unavailable evidence. Attaching evidence does not itself mark a task DONE. |

### Contract details that need a backend answer

- WB-01 must establish whether original DSL text is retained and readable. The authored
  write receipt demonstrates source and document digests, not by itself a source reader.
- WB-03 currently returns at most 50 difference entries. The frontend needs to know when
  `differenceCount` exceeds the returned list and how, if supported, to retrieve the rest.
- Version guards must prevent a verdict for one deployment from appearing on another.
  A result must identify what actually ran, even if the estate changes during the request.
- The current parity request does not accept revision or expected-digest fields. Do not
  add them in the browser and assume they are enforced. Backend must declare any extension.
- A verification launch can cause effects even when compilation and parity are reads.
  Declare probe effect scope and execution permission before exposing the launch action.
- Confirm the permitted way to recover an unknown launch/write response using a
  client-known correlation key; do not duplicate an execution just to obtain evidence.
- Circuit inspection and evidence access remain authenticated and resource-authorized.

## Implementation skill supplied by frontend

Proposed estate skill ID: `dsl-workbench-implementation`.

Proposed initial revision: `1`, subject to registration and owner assignment. There is no
installed revision or task pin asserted by this handoff.

Skill source: [dsl-workbench-implementation/SKILL.md](dsl-workbench-implementation/SKILL.md).
Use its Markdown body as the proposed estate `skill_md`; the YAML frontmatter supplies
the proposed name and description. PM records the actual assigned revision after readback.

The skill covers semantic service integration, source/document/circuit selection,
verification controls and diagnostics, separate before/after evidence, session handling,
accessibility, meaningful browser checks and fresh user-observed acceptance.

## PM intake

| Log item | Requested record |
| --- | --- |
| Existing task | `capability-dsl / dsl-workbench-verification` remains the cross-owner result: the Workbench renders and verifies a DSL-authored capability. |
| Frontend implementation owner | `sfx-platform`, with a concrete linked implementation task or assignment. Record the applicable presentation/provider owner if the delivery architecture delegates that component. |
| Backend contract owner | `sfx-embody` resolves WB-01 through WB-07. Route typed projection/DAL gaps to `sfx-dal`; request SDA changes only for demonstrated missing runtime behavior. |
| Capability bindings | Record actual declared IDs, their read/invoke/write roles, contract revisions, readiness and retained readback evidence. Do not put proposed names into `capabilityRef` as if installed. Multiple needs may map to one capability. |
| Skill binding | Register or resolve `dsl-workbench-implementation`, retain the Markdown, pin its actual revision in the task's `skillRefs`, and read the task back. Preserve applicable existing skills. |
| Dependencies | Existing authoring and parity tasks remain prerequisites. Add linked backend contract/projection work only for confirmed gaps; frontend integration and live acceptance depend on its readiness. |
| Verification definition | Resolve the required evidence and verdict contracts before screen integration. Final CLI/Workbench/deck agreement may remain the downstream acceptance of `dsl-verification-contract`. |
| Acceptance evidence | Record separate before-state and after-state references, subject revisions, verification scope, suite/assessor revision and final user observation. Use existing tracker fields/contracts; any missing shape requires an owner extension. |

Do not invent WSJF estimates, claim a registered skill pin, or mark backend requirements
implemented from this document. PM can log the request immediately and track resolution.

## Acceptance the frontend will demonstrate

1. Open a DSL-authored capability and identify its source, compiled and deployed digests.
   If original source or historical content is unavailable, the screen says so.
2. Invoke a declared verification operation from the Workbench; follow the fresh run,
   its nested circuit and actual verdict. A terminated run alone never implies success.
3. Inspect a parity result, a known drift with member paths, invalid-source diagnostics,
   and the undeployed-document result. Show normalization scope and known DSL v1 gaps.
4. Open the task's before-state evidence and after-state evidence separately, preserving
   their exact revisions and runs. Missing baseline evidence remains unavailable.
5. Read back the task evidence association after its confirmed write; retain both the
   association receipt and the referenced verification evidence.
6. Demonstrate denied access, session expiry, an unavailable evidence record and a stale
   revision without showing a successful verdict or fabricating a replacement run.
7. Check keyboard navigation, diagnostic focus and readable source/difference views.
   Sidney observes a fresh end-to-end Workbench flow. Automated checks, screenshots and
   replay support that acceptance; they do not establish user observation.

## Source basis

- `sfx-embody/docs/capability-dsl-plan.md`, task 7 and the shared-evidence direction.
- `sfx-embody/examples/json-authoring/create-capability-dsl.change.json`, Workbench task.
- `sfx-embody/sql/migrations/declare-capability-dsl-compile-read.sql`, compiler contracts.
- `sfx-embody/sql/migrations/declare-capability-dsl-parity-read.sql`, parity contracts.
- `sfx-embody/examples/json-authoring/close-dsl-author-invocation.change.json`, recorded
  authoring evidence; this handoff did not independently rerun those invocations.
- `sfx-platform/docs/semantic-agent-ide-direction.md`, ownership, immutable selection,
  current scene limitations and existing live nested execution behavior.
- User direction: frontend supplies needed capabilities and implementation skill Markdown
  for PM logging; each task needs distinct before-state and after-state verification.
