# Objective-loop session storage repair

Status: owner-executed estate repair, **not installed in staging by this packet**.
Governing contracts: [typed objective control](../../../docs/sla/objective-turn-control.md)
and [forward authoring workloads](../../../docs/sla/authoring-workloads.md).

This is a maintained amendment of the original delivery, registered in the
[workload catalogue](../../../docs/sla/authoring-workloads.v1.json) as
`AUT-WORK-STATE-00` through `AUT-WORK-STATE-04`, including 02a–02c.
Its workload requirements, failed native run and unfinished operational proof remain
under the original Authoring Completeness obligation. Use the shared
[maintenance checker](../README.md) whenever either packet changes.

This repairs the native 1 MB session-context failure in verification run
`955d4235-38b1-74b7-f1d7-70dc21c76024`, event 186. It preserves the completed
`ov3-typed-loop-20261108.1` installation. **Do not rerun the original 00–07 packet.**

## Execute in the estate database

Select **`sidefx`**, then execute each complete file separately, in this order.
No SQLCMD mode, substitutions, local file paths or network access are required by
the delivery scripts. Do not wrap the files in one transaction.

| File | Completed contribution |
| --- | --- |
| [00-progress.sql](00-progress.sql) | Read current progress and the next unfinished unit. |
| [01-retain-repair.sql](01-retain-repair.sql) | Retain exact new sources, prior controller source, repair identity and original/resume requests. |
| [02-create-state-reference.sql](02-create-state-reference.sql) | Create and verify the private transactional reference table. |
| [02a-install-state-reader.sql](02a-install-state-reader.sql) | Install the content-backed frame reader. |
| [02b-install-state-writer.sql](02b-install-state-writer.sql) | Install the transactional frame writer. |
| [02c-install-state-validator.sql](02c-install-state-validator.sql) | Install reference-integrity validation. |
| [03-activate-controller-repair.sql](03-activate-controller-repair.sql) | Advance only controller storage access and its matching control profile together. |
| [04-readback.sql](04-readback.sql) | Independently verify exact modules, table schema, profile, preserved workflow/bindings and native feature conformance. |

Final expected status: `STORAGE_REPAIR_READBACK_VERIFIED_OV3_RESUME_PENDING`.
If one unit fails, its earlier successful units remain committed. Run 00 to see
where to continue. Matching replay reuses retained content and module definitions;
a different revision is reported for reconciliation, never overwritten blindly.

## Storage boundary

Session context holds one **16-byte random session identity**, independent of payload
size, number of fields and frame depth. A new private table,
`analysis.objective_loop_state_reference_v1`, maps that identity and frame key to
immutable bytes in the existing `source.content_object` store. State uses exact
UTF-16LE SQL `nvarchar` bytes; retained module sources continue to use UTF-8.
This is estate execution bookkeeping, not consumer state or model control authority.

Reference updates and content insertion participate in the same transaction.
The writer commits only its own transaction; caller transactions and `INSERT EXEC`
are supported. A failed caller transaction cannot leave a pointer to rolled-back
bytes or erase a previous committed reference. Clearing a frame removes only its
reference rows; committed payloads are not deleted. Missing or corrupt referenced
bytes fail explicitly. No payload truncation, model-context expansion, confidence
relaxation or generative control fallback is introduced.

These rows are a session cache, **not a replacement for durable request/turn/effect
receipts**. The nonce is lost when a SQL session ends. Cross-run resumption still
uses the existing original-request, retained-turn and dispatch-intent contracts.
Abandoned reference rows and retained payloads have no new automatic cleanup policy
in this repair; any future cleanup must honor evidence retention. No new public
capabilities, workflow graph, feature revision, model bindings, identity schema,
host code, kernel code or consumer runtime are installed.

## Preserved identity and pending OV3 continuation

- Repair: `ov3-session-state-20261108.1`.
- Workflow: `sha256:b8f3b868067f9e83bee6cdf7642601c0abe30dbf1de85021da681cbe0744f8a9`.
- Feature: `sha256:425f9e24ea8d7cdf1d99315c53b0de0d3e35f54342352e633748a089ee70ef7d`.
- Conversation: `c70a85e0-72a4-4980-8cb7-f5f74b7fb640`.
- Prior failed run: `955d4235-38b1-74b7-f1d7-70dc21c76024`.
- Reviewed delivery hashes and prior/new controller digests: [candidate.json](candidate.json)
  and [manifest.json](manifest.json).

[resume-input.json](resume-input.json) preserves the original objective and principal,
adds the original conversation and prior-run reference, and is retained by unit 01.
After the owner executes the repair, submit it through the installed CLI to
`request-capability-from-objective-v3` on the same API endpoint. It is a new execution
of the **same verification obligation**, linked to the failed execution; an ended
run is not relabeled or restarted. The original failure occurred before its first
tool dispatch, so there are no completed dispatched effects to repeat in this probe.
Do not set `pursuit: continue`, which expects the old SQL connection's live frame.

The next driver is the retained natural-language request to OV3. OV3 must read back
the installed revision and produce exact turn, model-role, selection, admission and
dispatch evidence. It must distinguish System One's in-loop selection from entry
routing; DeepSeek requests must contain bounded argument/reply tasks and no next-tool,
lifecycle or fulfillment authority. Keep declarations, observed execution and
unverified cases separate. A safe low-confidence rejection is not proof that a
DeepSeek variation call ran. Nothing is submitted automatically by these scripts.

## Qualification and maintenance

[qualification.json](qualification.json) records the isolated SQL checks and their
limits. Tests reproduce the original native session limit, pass 4,800,026 UTF-16LE
bytes through the repaired store, exercise the actual failed `turn-select` phase,
preserve the low-confidence rejection, test caller commit/rollback and session
isolation, and replay the delivery without duplicate module receipts.
Fixture model composition and feature-conformance boundaries are doubles; these
tests are not staging conformance, real model execution or SLO attainment.

Offline maintenance:

```powershell
node tools/estate-engineering/session-state-repair/build.mjs
node --test tools/estate-engineering/session-state-repair/package.test.mjs
```

`prepare-tests.mjs` emits SQL for an existing isolated fixture or parse-only check;
it does not connect to a database. `storage-tests.sql` is qualification material,
not an owner delivery step. The repository gains no database client dependency.
