# Scratch-tool audit, 2026-11-07

The reviewed temporary agent folder was session `97860216-0407-45e5-9d2e-9c79e96a45e0` under
the user's Claude scratch directory. At inspection it contained ten files: four scripts, one PR
draft and five task outputs. These are source observations, not execution authority or acceptance
receipts. The scratch files and their active request store were left untouched.

| File | Purpose and disposition |
| --- | --- |
| `scratchpad/reconcile.mjs` | Snapshot-to-ref blob comparison. Replaced by PR #92's versioned tree-state collector and `check-change` binding. |
| `scratchpad/find-anywhere.mjs` | Searches all local and remote-tracking branch heads at matching paths. Covered by `reconcile.mjs --all-branches`, retaining full ref identities and pinned objects in the existing receipt. |
| `scratchpad/submit-ov3.mjs` | Sequential submission with locally retained keys and run IDs. Covered by the generic retained-request tool, with immutable inputs, append-only attempts and existing-run reads. |
| `scratchpad/retain-and-resubmit.mjs` | Extracts source, publishes private artifacts, validates domain receipt fields and submits tailored follow-ups. Generic source export and request retention belong in the repository tools. Artifact publication/verification and follow-up composition remain an estate workflow through existing declared capabilities. The hardcoded principal, paths, contracts and follow-up mapping are not reusable platform behavior. |
| `scratchpad/pr-supporting.md` | A supporting-record PR description, not an executable tool. Its scope-receipt obligation belongs to that candidate's estate assessment. It is not authority for another PR. |
| `tasks/b519fufv7.output` | Artifact-write and follow-up command logs. Evidence of reported command results, not independent artifact readback or intent fulfillment. |
| `tasks/btxw375qn.output` | Four objective-submission command results. Exit zero alone does not establish completion of their requested engineering work. |
| `tasks/bezza3s6p.output` | Failed Git revision/path arguments followed by termination. Supports using structured, pinned Git reads instead of shell-built ref/path expressions. |
| `tasks/bnnudn70i.output` | Partial branch-search output followed by termination. It cannot establish complete search coverage. |
| `tasks/bxtu2fxnc.output` | Search results over historical documentation and artifact copies. Investigation output, with no additional reusable executable implementation. |

## Findings carried into the shared tools

- All-branch discovery is an explicit read-only option; main is still an explicit comparison input.
  Symbolic aliases are excluded, local and remote names remain distinct, and no branch is fetched.
- Source export resolves the ref before reading bytes, eliminating the scratch script's race between
  `git show <moving-ref>:<path>` and its later commit lookup. Exact bytes, mode, blob, commit and content
  digest are retained locally. Uploading them is a separate declared request.
- A retained input cannot silently change beneath an existing idempotency key. Known run IDs cause
  reads, every attempt keeps its own evidence, and client exits are not labeled as fulfillment.
- Artifact-specific `COMMITTED`, `MINTED`/`EXISTING` and nested receipt-field rules from the scratch
  script are not installed as consumer decision logic. Their meaning and follow-up sequencing belong
  to the capability estate. The generic runner can transport the complete declared requests and
  preserve their receipts without interpreting those fields.

This change closes the reusable operator-tool gaps found in the folder. It does not assert that the
logged OV3 engineering requests have been fulfilled or that their artifact workflow is registered
canonically. Those outcomes require the estate's own retained evidence. No historical request was
replayed as part of this audit or qualification; tests use local fixtures.
