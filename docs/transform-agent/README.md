# Transform Agent in Project code

[Documentation index](../README.md) · [Project code contract](../sla/product-contract.md#project-code-independence) · [Coding agent guide](../implementation-skills/coding-agent/README.md)

## Before editing or resuming

Every tool Transform needs is a [deterministic SEJ project in Project code](../sla/product-contract.md#every-tool-is-an-sej-project-in-project-code).
A script may only check. No step of Transform, and nothing it saves or declares, may depend on one.

Start every repair with [canonical Gherkin in Project code](../sla/product-contract.md#canonical-gherkin-starts-every-repair).
The draft cases below guide authoring. Open the owning project's actual feature,
scope the failing case to its scenario and preserve that evidence before editing.

Apply the [checkpoint contract](../sla/product-contract.md#deterministic-transform-checkpoints)
and [resumption checks](../sla/authoring-sla.md#repair-and-resumption-evidence).
For example, the [candidate index](mp3-editor/candidate.json) records matching
original and prepared digests for `js/state.js` and `js/helpers.js`. One verified
copy of each can serve both roles. For a changed module such as `js/audio.js`,
retain both versions and the mapping between them. A missing prepared version
requires targeted recovery. Keep every unrelated verified operation.

## What a press does now

Since December 30, Transform starts on a repository that holds only code. Its first press works through seven stages:

1. **Reads the code by rule.** The page names each file while the estate's reader works on it. No model is asked.
2. **Names what no rule covers.** Each range is listed with its file, its lines and the reason.
3. **Writes the features.** There is one for each function that an event or an outside caller starts. Each says the code doesn't show who uses it or why.
4. **Keeps the candidate.** Its two documents are kept by digest and read back. The project then saves the index and the provider binding in one edit.
5. **Compiles each feature** into an unbound scaffold. A scaffold gives no credit for any step.
6. **Places each step.** The converted page opens out of sight, on the markup its scripts were named for. Each plain
   control is pressed twice. Where the code chooses between values, each value is tried from every state the page can
   reach. What changed, and what the code asked for, says what the action does. The published rule decides, and each step
   goes under the actions that run it. A step nobody can place is named with its file, its line and the reason.
7. **Runs Transform.** No second press is needed, and the next press uses what was saved.

The [Prepare a conversion candidate feature](../../live-circuit/circuit/agent/frontend/data/interface/prepare-conversion-candidate.v1.feature)
decides stages 1 to 4, and [Place every step of the code](../../live-circuit/circuit/agent/frontend/data/interface/place-code-steps.v1.feature) decides
stage 6. Each is a circuit with a project of its own in Project code. Neither is declared in the estate.

These presses were made in the signed-in app on staging:

| Repository | Files | Features written | Ranges no rule covers | Reading took | Transform's run |
| --- | --- | --- | --- | --- | --- |
| tiny-svg-editor at `fe49bb40` | 2 | 2 | 0 | 1 minute | [`f57104ca`](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=f57104ca-b3ba-6a64-3b6c-378a4d4475a1&capability=transform-agent&namespace=sidefx%3Acapabilities&at=observe&look=estate), `SCENARIO_EVIDENCE_REQUIRED`, 104 steps unassigned |
| fpa-score at `ab81f4d5` | 1 | 4 | 4 | 2 minutes | [`6dc02775`](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=6dc02775-fc61-6ea7-a74e-6c376fcc0171&capability=transform-agent&namespace=sidefx%3Acapabilities&at=observe&look=estate), `SCENARIO_EVIDENCE_REQUIRED`, 76 steps unassigned |
| mp3-editor at `a00e534f`, opened at `js/helpers.js` | 11 | 63 | listed by file and line | 12 minutes | [`9b7cea15`](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=9b7cea15-9191-3c31-c1ba-6e23cad658bf&capability=transform-agent&namespace=sidefx%3Acapabilities&at=observe&look=estate), `BINDING_EVIDENCE_REQUIRED`, 6,688 steps unassigned |

Those runs were made before stage 6 existed. With it, the same projects came to this:

| Repository | Steps placed | What each control does | Transform's run |
| --- | --- | --- | --- |
| tiny-svg-editor at `fe49bb40` | 104 of 104 | One button sets `fill` on the shape. The other changes `transform` again with each press | [`dc903558`](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=dc903558-179c-6e68-b5af-f6b034ae94db&capability=transform-agent&namespace=sidefx%3Acapabilities&at=observe&look=estate), `TRANSFORMED`, 3 scenario circuits |
| fpa-score at `ab81f4d5` | 125 of 125 | The dialog's event, two buttons and `visibilitychange` each choose what to do by the values they read | [`08691c4b`](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=08691c4b-e616-73bf-4bdd-e2f1756105bb&capability=transform-agent&namespace=sidefx%3Acapabilities&at=observe&look=estate), `TRANSFORMED`, 5 scenario circuits |
| fpa-score, before its markup was imported | 0 of 76 | Not decided. Each reason names a line | [`20f2b473`](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=20f2b473-23d2-ea9a-4824-4d88f1a80c1e&capability=transform-agent&namespace=sidefx%3Acapabilities&at=observe&look=estate), `SCENARIO_EVIDENCE_REQUIRED` |
| mp3-editor at `a00e534f` | 0 of 6,688 | Not decided. The page stops at an error as it opens, and no action has a named start | [`e03fdd57`](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=e03fdd57-78a4-ec82-cd38-5155791b59db&capability=transform-agent&namespace=sidefx%3Acapabilities&at=observe&look=estate), `BINDING_EVIDENCE_REQUIRED` |

tiny-svg-editor is the first repository to reach `TRANSFORMED` from its code alone. The press took 3 minutes.
Placing the steps took 52 seconds of that, and most of the rest was saving. A later press that finds the same decision
reads it and presses no control again.

fpa-score is the second. One press on a new import took 6 minutes. The steps were placed after 3 and a half minutes, and
Transform's own run took the rest. Three things had to change:

- **The import brings the markup.** `ReconnectModal.razor.js` looks up elements that `ReconnectModal.razor` declares, so
  that file now comes with it. Import the repository again to get this. An older project keeps what it has.
- **Names the page provides are read.** The code calls `Blazor`, which it never declares. The reader used to set those
  lines aside, so 4 ranges and 49 steps were missing. It now reads all 125 steps.
- **Each value is tried.** The page was tried 80 times over three rounds. No reload happened and `Blazor` was never
  called. Each case records what was asked for. The library's answers are true, false and an error.

**What stays open:**

- **The page's frame runs a small part of what a browser can.** It refuses storage, network calls, timers, canvas and
  audio, so mp3-editor can't open in it. A page that can't open can't be pressed.
- **Only markup named for a script is imported.** `ReconnectModal.razor` comes with `ReconnectModal.razor.js`. A page's
  `index.html` doesn't come with its `main.js`, so elements it declares are named as missing.
- **The page's own styles aren't loaded.** A button that a style would hide still counts as shown, and is tried.
- **A choice needs a rule.** An action that reads more of a library's answer than whether it is true stays open. So does
  one that chooses between more than four things.
- **Some steps have no rule that says whether they change the page.** Their actions stay open until
  [`reading.json`](../../live-circuit/circuit/agent/frontend/data/resolution/reading.json) has one.
- **A press shows what a control does, not why.** Each feature still says the code doesn't show who uses it or why.
- **The opening file has to do something.** The agent binds a repository only when its opening file runs code as it opens.
  `js/helpers.js` only shares functions, so the agent answered `BINDING_EVIDENCE_REQUIRED`.
- **A large repository is slow to read.** The published reader sets aside one uncovered range for each read, so a file with
  many of them is read many times. If the press is interrupted while it reads, the next one starts again.
- **Two reasons stop a press before anything is kept.** Either the reader can't read the file the project opens, or
  nothing starts the code. The page says which.

## Why mp3-editor stopped

**Start with [where Transform stops](mp3-editor/where-transform-stops/README.md), 2026-12-26.** It names the deciding step in
each recorded run and shows that Transform expects a feature it should be writing.

The [staging investigation recorded on 2026-12-25](mp3-editor/README.md) compared the saved
checkpoint with a fresh Transform on source `a00e534f`. Both runs bound the entry
and returned `UNTRANSFORMED` with `SCENARIO_EVIDENCE_REQUIRED`. The agent accepted
**0 of 6,894 operations**. The debugger's proposed links could not establish which
scenarios owned those operations.

The preview had two separate problems. The reader expected page metadata on the
`js/state.js` library. The page policy also rejected **2,599 provider calls**.
Those calls are a subset of the 6,894 operations. Fixing the loader alone would
leave the scenario evidence unresolved.

1. [Compare the two runs](mp3-editor/evidence.md) to see what the previous attempt
   established, what it missed and why the saved draft could not change the live result.
2. [Review the twelve engineering gaps](mp3-editor/engineering-gaps.md) and
   [trace the first repair](mp3-editor/repair-plan.md) through shared state and its consumers.
3. [Review the nine proposed SEJ projects](mp3-editor/project-code-capabilities.md)
   and [acceptance cases](mp3-editor/acceptance.md). Build each capability from its
   canonical feature in Project code. These are proposals awaiting implementation and proof.

## Where the first repair stands

The [first repair ticket](mp3-editor/first-repair.md) was reproduced on 2026-12-25 and has
a workable shape. It is not repaired. Its project now exists in Project code and keeps the
[feature](mp3-editor/resolve-project-module-exports.feature). The next stop is Bind providers, whose
tool does not yet fit its button and is not in the estate. The record names each stop and what it needs.

## The repair tools

Eight repair tools were built as Project code projects on 2026-12-26. The
[analysis and evidence](mp3-editor/repair-tools/README.md) records what each one answered live,
the page bug that stopped three of them, its fix and what is still unproved. None is declared in the estate.

**What still falls short.** The files of these eight projects were put together by a private script that called
Build's own functions, then saved in Project code. They were not made by pressing Build. Remaking them with SEJ tools
is open work, and no later project should follow that route.

## Inspect the recorded evidence

Open the [interactive guide](mp3-editor/index.html) from a checkout in a browser.
Search for `js-audio-ensure-audio-context` and follow `imported-1` to the shared
state export. GitHub shows the HTML source. The same records are available below
without running the viewer. The original staging trace links require sign-in.

| Question | Evidence |
| --- | --- |
| What changed between the two runs? | [Run IDs, results and revision digests](mp3-editor/run-comparison.csv) |
| Which candidate was inspected? | [Candidate index](mp3-editor/candidate.json), [conversion evidence](mp3-editor/conversion-evidence.json) and [source excerpts](mp3-editor/source-excerpts.txt) |
| Which operations passed through the reader? | [All 6,894 operations](mp3-editor/all-steps.csv) |
| Which calls did the policy reject? | [Original inventory](mp3-editor/unsupported.json) and [2,599 reconciled sites](mp3-editor/rejected-sites.csv) |
| Which cases still need proof? | [Scenario matrix](mp3-editor/scenario-matrix.csv), [event checks](mp3-editor/event-checks.csv) and [gap register](mp3-editor/engineering-gaps.csv) |
| How do I verify the files? | [SHA-256 checksums](mp3-editor/SHA256SUMS.txt) cover the 17 files in the recorded snapshot. Run `node docs/check-discovery.mjs` from the repository root. |

The snapshot preserves the investigation and its limits. The candidate index
identifies the 410-file archive without including it. For a subsequent repair, link the new
revision, its fresh run and the caller's outcome here so both observations remain available.
