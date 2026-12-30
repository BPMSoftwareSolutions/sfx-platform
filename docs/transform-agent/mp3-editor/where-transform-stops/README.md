# Where Transform stops on mp3-editor

Dated record, December 26, 2026, staging, source `a00e534f`. Subordinate to [`docs/sla/`](../../../sla/product-contract.md#transform-writes-the-features-from-the-code).

[Transform index](../../README.md) · [mp3-editor investigation](../README.md) · [Repair plan](../repair-plan.md)

**Transform expects a feature it should be writing.** It then checks for decisions that nothing in it makes.
Today it can't turn legacy code into an SEJ project.

**What changed on December 30.** Transform now reads the code and writes the features itself, so items 1 and 2 of
[what has to change](#what-has-to-change) are done. [What a press does now](../../README.md#what-a-press-does-now) has the
runs. Item 4 is done for a page its frame can run: tiny-svg-editor reached `TRANSFORMED` with all 104 steps placed.
mp3-editor is still open, and each step that isn't placed is named with the reason.

## What the platform recorded

These values were read back from staging with the estate's own reads (`read-run-trace-chunks`, `read-run-output`,
`read-run-state`), with the CLI's `run --events`, or seen in Explorer. No script worked any of them out.

| What was sent | Run | Where it was decided | What the run recorded |
| --- | --- | --- | --- |
| What the Transform button sends | [`7ace4796`](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=7ace4796-e8ba-b2cb-f856-7118eed4e197&capability=transform-agent&namespace=sidefx%3Acapabilities&at=observe&look=estate) | `transform-propose-project-scenarios.bind`, event 941 | It chose `transform-bind-feature-obligation`, called at event 943. `transform-check-project-decisions` was never called. The output is `UNTRANSFORMED`, `SCENARIO_EVIDENCE_REQUIRED`, with 0 of 6,894 steps claimed. |
| The same request, plus the one decision kept in the project | [`8893647c`](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=8893647c-a658-1cb0-f53d-249dbf246f78&capability=transform-agent&namespace=sidefx%3Acapabilities&at=observe&look=estate) | `transform-account-project-steps.account`, event 4126 | It called `transform-check-project-decisions` at event 943. Event 4126 is `{"status":"UNASSIGNED","code":"UNACCOUNTED_STEPS"}`. The output at event 5030 is `UNTRANSFORMED`, `UNACCOUNTED_STEPS`. |
| Only the repository and the commit, which is all the [canonical feature](../../../../live-circuit/circuit/agent/frontend/data/resolution/features/transform-repository.v1.feature) asks for | [`8c71a866`](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=8c71a866-831a-6fe9-afc6-0bff93a0662f&capability=transform-agent&namespace=sidefx%3Acapabilities&at=observe&look=estate) | `transform-agent.propose`, event 98 | It failed with `REQUEST_NAMED_INVOCATION_CAPABILITY_ID_MISSING:executionTarget`. The step before it, `transform-agent.read` at event 96, passed the request on unchanged. The run ended `failed` at event 106 with no output, so it reached none of its outcomes. |

The second and third runs were started from the CLI to test one thing each. Neither was a press of the Transform button.

## Where the code expects a feature

| Place | What it does |
| --- | --- |
| `project-verbs.js`, `candidateInput` | Stops with `Missing or changed feature` when the conversion holds no feature file. No run starts. |
| `transform-feature.js`, `prepareTransformFeatures` | Stops with `Canonical Gherkin required for this revision` when it is handed no feature. |
| `transform-agent.read` | Doesn't read code. Its declared rule only checks a reading the page sends in `payload.reading`. Without one, the next step has nothing to call. |
| `transform-agent` and the four capabilities it called in run `7ace4796` | Their declared operations contain no Gherkin. No step writes a feature. |

The original repository holds no `.feature` file at this commit. The `features/mp3-editor.feature` in the request was
added to the conversion. It covers the whole app in one file, and the compiler refuses it at line 110.

## What is hard-coded

- **The page always says the code is not admitted.** `candidateInput` writes `admitted: false` and sends no decision, even
  though the project keeps one in `scenarios/decisions/initialize.json`.
- **The zero is written down, not counted.** With no decision, the accounting rule answers `claimed: 0` as a constant.
- **A changed input has no way forward.** When the binding, the request or a provider has changed since a saved partial
  checkpoint, Resume Transform stops with an error and offers no new run.

## Why the evidence was hard to follow

- **Explorer tells two stories about one run.** For run `7ace4796` it shows
  [`transform-agent` as failed](explorer-transform-agent.png), with the last step in red. It shows
  [`transform-propose-project-scenarios` as completed](explorer-propose-project-scenarios.png), with every step in green.
  Neither view marks event 941.
- **The accounting answer leaves out its count.** Event 4126 names no number of steps, no open circuit and no failed check.
- **Values inside a step can be wrong.** In run `8893647c`, events 3800 to 3972 record five different named values under
  one identical digest. Use a step's own record. Don't use a record whose cell id contains `:expression`.

## Worked out by a script, not recorded by a run

Use these to plan. Never report them as run evidence.

- The declared rules, given each run's exact input, produce the digest the run recorded for 15 of 15 steps in `7ace4796`
  and 27 of 27 in `8893647c`. The input was accepted only because its digest equals the one at event 1.
- In `8893647c` the one check that failed is "every step placed", with 302 of 6,894 placed.
- The 57 actions Transform found reach 1,385 steps. With the opening they reach 1,578, all in `js/main.js`. Nothing in the
  other files is reached, because the page drops the name of a function called from another file. Following those names
  and the handlers they set up reaches 6,618 steps.

**Correction.** Earlier reports said run `f1953cf4` recorded 302 steps claimed and 57 actions open. That run answered
`RESOLVED` for one decision and recorded no count. Both figures came from a script.

## What has to change

1. **Read the code first.** Done December 30. Transform starts from the code alone and never asks for a feature.
2. **Write the features.** Done December 30. It works out each action a person can take and writes one canonical feature for it. What it
   can't work out stays listed, with the reason.
3. **Compile and scaffold.** The Gherkin compiler turns each feature into its circuit by rule.
4. **Bind and account.** Done December 30 for a page its frame can run. The deterministic tools bind the providers. The accounting counts what is placed and names what is open.
5. **Show the stopping point.** The run records the check that failed, and Explorer marks the step that decided the result.

Two parts exist as Project code projects and are not connected to Transform: Work Out An Action and Write Canonical
Feature. Work Out An Action fully works out 6 of mp3-editor's 67 actions today.

Don't save finished features into a project ahead of time for Transform to find. That repeats the same mistake.
