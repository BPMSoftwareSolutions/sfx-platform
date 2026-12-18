# Desktop Project Management

SideFX 0.2.0 adds Project Management to the existing Windows/Linux Electron shell. The original SFX artwork, navy/cyan styling and existing Circuit Explorer remain in place. Project navigation and task attempts retain mounted circuit sessions; changing authenticated connection clears them.

## Design and evidence basis

The implementation follows the 12-slide `artifacts/project-management-design-2026-10-13/output/SideFX-Desktop-IDE-Project-Management.pptx`, its ten screen images, and the supplied architecture review and newest 34-column tracker export. The newer export contains three projects and 23 tasks: eight DONE, four IN_PROGRESS, eight OPEN and three BLOCKED. These are snapshot counts, never constants in the UI. The live reader on October 13 returned nine DONE, three IN_PROGRESS, eight OPEN and three BLOCKED before verification records were added.

Projects supports portfolio, project overview/readiness, plan, task board/list, task contract/evidence, derived findings and their dependency impact, project creation with initial tasks, owning-run attempts, completion/open scope, reviewed changes/receipts and snapshot provenance. The API inventories add eleven project screens and map the twelfth slide to the existing Services screen. All 43 desktop screens have explicit implementation status.

## Existing authority and transport

Projects is drawn the same in the web app and the desktop, from `live-circuit/circuit/places/`.
After the API cutover, both report `PROJECT_READ_NOT_DECLARED` until the
API owner publishes the [project snapshot read](declared-workspace-reads.md).
Both open supplied snapshots and resolve a recorded run UUID by reading it; the web's
project service runs in the page and starts no reader run.
The run-based adapter below describes the desktop's legacy session path.

The fixed local adapter at `/api/desktop/projects` calls existing `/api/circuit/v1` capability transport under the current user session. Credentials remain in the main process. It never executes SQL, resolves an arbitrary writer from a response, bundles a kernel or changes another owner's declarations.

- `read-project-tracker` returns `project-tracker-result.v1` and the raw project/task fields. Counts derive from returned rows. Null/absent task actors remain unchanged; only a separately labeled `effective_actor` returned by the reader is displayed as effective responsibility. Approval dates unavailable in this reading do not establish approval history.
- `read-harness-authoring-state`, with `changeKind: project-tracking`, establishes the admitted registration and current `project-tracking-change.v1` schema. The desktop checks its adapter identity and validates the typed payload against the returned schema, refusing unsupported validation keywords.
- `apply-declared-change` receives a `declared-change.v1` envelope for `project-tracking`. Its registered adapter `model.install_project_tracking_change` invokes `model.apply_project_document` in the existing serializable writer transaction.
- Successful UI writes require an install-mode `declared-change-receipt.v1` with COMMITTED disposition and authority/parameter digests, followed by a fresh tracker read matching every edited field. A run exit code alone never means the write or task is accepted.

| Local route | Behavior |
| --- | --- |
| POST `/read` | Start tracker, catalog and writer-registration reads; retain source timestamp, owning run and inspection digest |
| GET `/jobs/{jobId}` | Observe current-session operation state, owning runs, errors, receipt and readback |
| POST `/review` | Validate project.create/update or task.create/update intent, retain field diff, inspection basis and declared envelope |
| POST `/submit` | Re-read project basis and writer authority, admit once per review, verify receipt and semantic readback |
| POST `/resolve-run` | Read a run UUID; other references return unresolved without submitting a run |
| POST `/attempt` | Invoke an exact declared task capability still present in the current catalog; preserve admission key and owning run |

The loopback cookie, Host/origin checks, JSON body limits, sandbox and native caller restrictions remain enforced. Reads/reviews/jobs are scoped to the authenticated connection. Snapshots expire after 30 minutes and reviews after 15 minutes. Project drafts preserve user edits across refresh and require explicit rebase onto the new reading.

## Boundaries established by inspecting the current contracts

The registered writer accepts typed upsert fields but **has no atomic expected-version or expected-digest parameter**. The desktop re-reads and compares the complete project/task basis immediately before admission, rejects an already stale draft, and requires acknowledgment of the remaining race window. Serializable execution does not close the gap between that read and write. The inspection digest is labeled as content evidence, never an estate revision. Atomic concurrency needs an owner-provided contract revision.

The existing writer does not expose an independent evaluation-receipt resolver or authorization for an owner approval decision. The desktop refuses new task DONE and keeps approval dates read-only. Runtime outcome, required outcome, completion disposition, evaluation, deferral attribution and approval remain separate. Project COMPLETED changes require completion evidence and explicitly reconciled open scope; task attempts do not automatically change task status or recorded evidence.

Findings are derived from tracker data, with `derived:` identities and no persisted issue claim. No issue create/assign/dispose authority was established. Capability references must exactly match current catalog IDs; prose and UNRESOLVED values do not become executable. Multiple references remain separate selections.

An `idempotency-key:` evidence reference is retained literally. The current run API has no established read-only resolver for it; the desktop reports that gap and never invents a UUID or starts a replacement execution. Historical `NO_MATCH` child evidence remains visible. Narrative/commit references establish provenance rather than runtime acceptance.

The writer defines no delete or clear operation. Empty existing fields are explicitly refused. Drafts, review state and attempt links are the Projects page's memory, kept through a sign-in of the same principal; receipts and snapshots can be exported, through native dialogs on the desktop and as browser downloads on the web. There is no durable desktop command-recovery service across app restarts. Unknown write outcomes retain their original run/key for inspection and are never automatically retried. Imported JSON/TSV snapshots grant no write authority. The reader currently limits portfolio reads to 100 projects; incomplete counts/coverage disable write preparation.

## Verification

`desktop/test/projects.mjs` exercises computed totals, duplicate SQL headers, null actors, dependency impact, canonical evidence limits, exact capability resolution, partial data, schema refusal, stale basis, changed writer authority, receipts/readback, uncertain admission and session isolation. `desktop/test/projects-desktop.mjs` operates real Electron controls with an intercepted fixture adapter, including no reader run on opening (the tracker is read only on **Refresh live**), a task attempt opening its run in a new window, conflict/rebase, initial OPEN task creation, native receipt export, snapshot import, a same-principal sign-in keeping the draft and another principal's sign-in clearing it. Fixture writes are explicitly distinguished from live estate writes.

`desktop/test/projects-live.mjs --write-verification` is an explicit opt-in manual test, excluded from CI. It creates a clearly named verification project with one OPEN task, verifies its actual writer receipt and readback, runs the task's read-only tracker capability through the desktop, then retires the project and verifies that the task remains OPEN. It leaves an audit record and must only be used with authorization.

Detailed local screenshots, run IDs and receipts are retained in ignored `desktop/.test-output/`; packages remain in ignored `desktop/dist/`. No SDA, identity or capability-owner repository was modified.

The authorized live Windows test passed on October 13. Project `desktop-projects-verification-20261013172644` was created with one OPEN task and then retired. Creation run `75f3833c-6eff-40ff-9b67-f2d370e009c6` and retirement run `07cbb0ec-5e41-45e0-94e7-fa35fbc016b9` both returned COMMITTED receipts. Their matching semantic readbacks were `92f6d1e8-ed2b-4d81-95e7-136f3d24e69f` and `ec21aaa2-2abc-46a5-b60d-976a624a71aa`. Task attempt `b8f5c4dc-55cc-41bc-9143-7592c327c7be` completed with exit 0 through the existing Explorer. The task remained OPEN after retirement, and its owning-run frame stayed mounted during project editing. The retired project and test task intentionally remain as the authorized audit record.

The final 0.2.0 packages passed these checks on October 13:

| Target | Observed result |
| --- | --- |
| Windows per-user NSIS installation | Upgraded at `%LOCALAPPDATA%/Programs/SideFX`; actual installed executable passed desktop isolation/import/export and complete Projects GUI checks |
| Ubuntu 22.04.3 under WSLg | Package-manager upgrade from 0.1.0 to 0.2.0; `/usr/bin/sidefx-desktop` passed the same desktop and Projects checks |
| AppImage | Actual FUSE launcher passed both suites with Chromium sandboxing enabled and no private library override |
| Connection transitions | Switching fixture identity cleared project state and task circuit sessions, then reloaded the primary Explorer; initialization installs Projects before asynchronous status/service reads |
| Package source custody | All 20 production source/resource files matched the verified working files in both Windows installed and Linux packaged ASAR archives; SHA-256 installer receipt saved as `desktop/dist/verification-0.2.0.json` |

The Windows installed app also read the real estate using its existing user session and confirmed the retired verification project. That reading contained four projects and 24 tasks, including the authorized test record. Linux fixture GUI qualification does not establish fresh Linux identity sign-in. Signing and automatic updates remain outside these development-package checks. The existing staging deployment paths and other owner repositories were unchanged.
