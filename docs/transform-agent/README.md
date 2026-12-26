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
