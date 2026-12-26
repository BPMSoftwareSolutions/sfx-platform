# The eight repair tools: what works, and the evidence

[Transform Agent](../../README.md) · [Repair plan](../repair-plan.md) · [Documentation index](../../../README.md)

Recorded on 2026-12-26 from the signed-in web app on staging, release `e0a4a34a`. This is a dated record. It changes no requirement.

## Result

All eight tools exist as projects in Project code. Every saved file matches what was sent (98 of 98), and the page reports every fixture holding (132 of 132).

Live, with one loaded input each:

- **Four give the expected answer:** Validate Provider Handoff, Qualify Capability Revision, Prepare Transform Evidence and Resume Transform.
- **Three are stopped by one bug in the page:** Diagnose Run Failure, Compare Repair Results and Replay Provider Call. With that one line changed in the tester's browser, all three answer correctly.
- **One was not run to the end:** Publish Capability Repair writes to the estate, so the test session refused the write.

None of the tools is declared in the estate, and mp3-editor itself is not repaired.

> **Do not press Send request on a loaded example in Publish Capability Repair.** The first example reaches the real `apply-declared-change` call on staging.

## Each tool, live

Each project was opened from the project list. **Run**, **Load input** and **Send request** were then pressed as an engineer would.

| Tool | Fixtures | Input sent | Page showed | Provider runs |
| --- | --- | --- | --- | --- |
| Validate Provider Handoff | 8 of 8 | The null request at cursor 776 of run `5e6f372f` | `HANDOFF_BROKEN`, as expected | `2b1edd50` `8dee74cb` |
| Qualify Capability Revision | 17 of 17 | A small worked example, new to the estate | `QUALIFIED`, as expected | `4b479b0f` |
| Prepare Transform Evidence | 16 of 16 | mp3-editor's `js/helpers.js`, with no reviewed decisions | `DECISIONS_MISSING`, as expected | `33c46b01` |
| Resume Transform | 13 of 13 | Run `5e6f372f` with its kept events | `RESUME`, as expected | `9d40f8f9` `5576977f` `2ad4bc2c` |
| Diagnose Run Failure | 21 of 21 | Run `5e6f372f`, broken first at cursor 776 | `EVIDENCE_INCOMPLETE`, **wrong** | `de7e3a73` |
| Compare Repair Results | 17 of 17 | Run `5e6f372f` and a stand-in repaired run | Unexpected response, **stopped** | `7bc5b9e9` |
| Replay Provider Call | 13 of 13 | The call at cursor 1001, as recorded | Unexpected response, **stopped** | `62f37824` |
| Publish Capability Repair | 27 of 27 | A recorded declaration to publish | Failed to fetch: the session refused the write | `f9449b6a` `5a6c8ec8` |

![Validate Provider Handoff showing HANDOFF_BROKEN after two live provider calls](validate-live.png)

## The page bug

A provider's answer can have a member called `output`. The page takes that member for a wrapper and throws the rest away. `read-run-evidence` answers with the run's record and puts the run's own result in `output`, so the three tools receive `{"status":"UNTRANSFORMED","code":null}` and never see the run.

The line is [runs.js:171](../../../../live-circuit/circuit/workbench/js/runs.js#L171):

```js
const output = body && Object.hasOwn(body, 'output') ? body.output : body;
```

A wrapper names the run that was just started. Checking for that separates the two cases:

```js
const output = body && Object.hasOwn(body, 'output') && body.runId === runId ? body.output : body;
```

The second line was served to the test browser only. The saved projects, inputs and providers were the same.

| Tool | Page as served | One line changed | Is that right? |
| --- | --- | --- | --- |
| Diagnose Run Failure | `EVIDENCE_INCOMPLETE` | `BROKEN_CONTRACT_FOUND` at cursor 776 | Yes. The raw trace has its first null request there. |
| Compare Repair Results | Stopped | `RESULT_MISSING` | Yes. The stand-in repaired run does not exist. |
| Replay Provider Call | Stopped | `EVIDENCE_INCOMPLETE` | Yes. The run kept that input only as a digest. |

As served:

![Diagnose Run Failure showing EVIDENCE_INCOMPLETE](diagnose-as-served.png)

With the one line changed:

![Diagnose Run Failure showing BROKEN_CONTRACT_FOUND](diagnose-one-line-changed.png)

**Status:** not fixed. Nothing in the repository or on staging was changed to show this. A fix needs its own test, because other pages that start runs use this function too.

## Two earlier failures, both closed

| Failure | Cause | Evidence |
| --- | --- | --- |
| Validate stopped with "Unexpected response" in run `84563848` | The page wrapped a request the provider reads plain, so the provider found no capability id. Fixed in `e0a4a34a`. | The wrapped request's digest equals the input digest the run recorded. The page now sends the plain fields. |
| Diagnose answered `RUN_NOT_FOUND` using run `e67b629d` | The tool's examples carried a placeholder person id. Its fixtures still held. | The run answered `NOT_FOUND`. The examples in Diagnose and Resume were corrected and saved again. |

The second one shows the limit of fixtures: they can all hold while a live call fails.

## How the claims were checked

| Check | Result |
| --- | --- |
| Can the fixture count fail? One expected outcome was changed in the test browser only. | The page said **7 of 8** and named the case: "Expected HANDOFF_COMPLETE · Reached HANDOFF_BROKEN" ([screenshot](wrong-fixture-7-of-8.png)). |
| Did the page receive what the providers answered? All 21 provider runs were read again from the run store with the CLI. | 21 of 21 identical. |
| Are the live answers right? The expected values were worked out in plain code from the raw trace, contracts and provider answers, without using any tool's circuit. | 13 of 13 hold. |

Three of those 13 checks missed on their first run because they looked in the wrong place. Two expected the whole step answer to be null, but only its `dispatchRequest` is. One counted a capability the estate lists as `resolved: false`. The checks were corrected; no tool was changed.

[evidence.json](evidence.json) holds the full run ids, requests, answer digests, saved file digests and every check with its expected and found values. Person and session ids are masked.

## What this does not prove

- **The fixtures' expected outcomes were written with the rules they test.** They show each tool does what was intended. The independent checks cover one input for each of seven tools. Publish has none.
- **Qualify has only passed a small example.** A real project fails today, because Project code's bindings do not keep each provider's digest.
- **Diagnose does not read the trace itself.** The caller supplies the calls and accepted outcomes. From the trace alone it answers `EVIDENCE_INCOMPLETE`.
- **Replay's own replay step has never run live.** It depends on `run-declared-graph`, whose answer shape was inferred. It can only replay a scenario's first operation.
- **Compare has no real repaired run to compare yet.**
- **Resume needs a record per stage,** and Transform does not write one yet. This input was assembled from the run.
- **Publish has no rollback,** and two people publishing at once are not kept apart.
- **The desktop app was not checked.**
- **The decision steps were written outside the app.** Project code has no control for adding one. The code reader turned each plain function into SEJ, and the projects now hold everything they need. The [repair rule](../../../sla/product-contract.md#canonical-gherkin-starts-every-repair) requires that step to be possible in the IDE.

## Declaring a tool in the estate

An earlier report said nothing turns a project's SEJ into the document the estate installs. That was too strong. Three routes to that document exist:

- `compile-capability-dsl` compiles DSL text of up to 65,536 characters.
- `author-capability-in-estate-database` takes a feature, contracts, providers and a flow.
- The workbench composes one from a circuit drawn there ([declaration.js](../../../../live-circuit/circuit/workbench/js/declaration.js)).

No step was found that takes a Project code `.sej.json` directly, and none of these has been tried on one of the tools. Try the existing routes before building anything new.

## Next steps

1. Fix the page bug with a test, then send the same three inputs again on staging.
2. Add a control in Project code for a decision step.
3. Try one tool, Validate Provider Handoff, through an existing route to an estate document. Installing it needs the owner's word.
4. Use Diagnose and Validate on the real mp3-editor failure and repair the null requests at cursors 776, 1090, 1594 and 2266.

## Check it yourself

1. Sign in to staging and open **Coding agent**, then **Project code**.
2. Open Validate Provider Handoff. Select **Fixtures** on the circuit and read the count under **Scenario run**.
3. Press **Run**, choose the first case under **Load input**, then press **Send request**.
4. Compare the outcome and provider answers with [evidence.json](evidence.json). Each new call gets its own run id.
5. Repeat with Diagnose Run Failure. Until the page bug is fixed, it shows `EVIDENCE_INCOMPLETE`.

| Project | Id |
| --- | --- |
| Diagnose Run Failure | `dffcf3ca-c917-b4e0-0963-af5f567c9ad8` |
| Validate Provider Handoff | `8de28223-4b73-c799-abe8-8c777c416c2b` |
| Replay Provider Call | `8e5f14a5-80be-01c6-5aa3-d41166ddc8b0` |
| Compare Repair Results | `f758ac06-63a5-91e9-ced1-f42197743273` |
| Prepare Transform Evidence | `c0609d71-f9bd-be60-0410-4135360d7abc` |
| Qualify Capability Revision | `a8478822-7988-a2c9-1931-969766ec299c` |
| Publish Capability Repair | `c1af5db0-b8c4-a6f2-1d93-ca2ffb0c1db8` |
| Resume Transform | `b844fd24-4043-1ba6-ad51-26fe8b708dbf` |
