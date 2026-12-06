The screens now read only the three backends sfx-api published, and it works on staging. The docs are pushed to main as `a1b3ddc` (`[skip ci]`). The code change is in the working tree for you to commit, as you did with `29211bb`. Pushing it to main will start the frontend deploy.

**What changed in the code**
- The shared client adapter ([workspace.mjs](clients/api/workspace.mjs)) now forwards `/workspace/ontology/declarations`, `/workspace/ontology/declarations/<id>` and `/workspace/ontology/topology`. Answers get the same checks as the estate's own catalogue and details reads. It no longer forwards `/workspace/estate-execution/topology`, which only these screens used.
- The page reads its routes from one list (`READS` in [ontology-review.js](live-circuit/circuit/ontology-review.js)), and the surface's words name the new routes.
- The review now records which route its catalogue was read from. The saved reads from 2026-12-05 still say `/circuits`, so the comparison against the design still holds.
- Tests were written first and failed before the change. Gateway tests cover the three forwards, a refusal keeping its code, and the old topology route being closed. One new ontology test checks the recorded route.

**Tests**
- The ontology tests pass, 115 of 115, and the desktop check passes in both themes.
- In the wider client suites, 361 of 364 pass and 2 are skipped. The one failure is the same existing experience-stream test.
- The desktop's `verify`, `projects` and `auth` checks pass. Its CLI and signing checks didn't run here: they need Node 22.12 and `pwsh`, which this machine doesn't have.

**Live on staging** (desktop, your `sfx login` session, read-only)
- Opening read only the declarations (4.0 s) and the topology (5.1 s); Findings showed 862 entries.
- One declaration read on its own (7.9 s).
- `sfx-sqlserver-read-port.v1` was still refused with 422 and its code, and the screen said why.
- All 11 screens drew with no page errors.
- The new routes returned the same answers as the old ones: all 862 catalogue entries, and one declaration differing only in `readAt`.

**Docs**
- [integration-status.md](docs/ontology-maintenance/integration-status.md) is no longer a copy of my earlier message. It is now a status note listing each open item and who it waits on, so you can hand it back to sfx-api.
- The dated record, the backends request and the implementation guide now name the new routes and today's results.

**Your decision: the details repair.** Until you choose, the 8 declarations keep failing with 422. sfx-api's two options trade off like this:
- **Raise the limit in `analysis.engineering_change_apply`.** This is the smaller change, but it loosens the estate's oversight cap for every change.
- **Apply a change in segments.** This keeps the cap, but needs new work in the estate's change process.

Which is right depends on why the cap is 131,072 characters, and the record doesn't say.

**Still open with sfx-api**
- **Reading the whole catalogue in one call:** sfx-api offered to build it as a run the person starts with Run checks. That fits the platform's rule, because it's an explicit action.
- **Earlier reviews for Quality trends:** sfx-api offered to keep each run's output as the history. The trends screen reads that list when it opens, so the list must be a read, not a run.
- **Change sets:** you and the other owners first need to decide where drafts are kept, and whether submitting one is a request in the estate's lifecycle.