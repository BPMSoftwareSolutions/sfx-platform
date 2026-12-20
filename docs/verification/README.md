# Formal verification adoption, December 19, 2026

Dated engineering record, kept as each step lands. The [product contract](../sla/product-contract.md) governs. See the
[implementation guide](../implementation-skills/verification/README.md) and the
[needs](../request-verification-backends-2026-12-19.md). The adoption commits name the design revision they were read at.

Verification is two views of Explorer, Verify and Ledger, and the shared engine's wherever a circuit is drawn (the owner's two
decisions below). Its ten scenes are the acceptance: `concurrency`, `counterexample`, `coverage`, `equivalence`, `fulfillment`,
`idempotency`, `kernels`, `obligations`, `routing` and `trace`.

## Where the work stands

| Step | State |
|---|---|
| 0. The shared engine, the coding agent and the Foundry | In this repository. Their pages, modules and coverage evidence are present. Their own live acceptance stays open in their records |
| 1. The governing documents | Done on December 19. The owner's two decisions below are added to them |
| 2. The view and its data | Done on December 19: Verify and Ledger in Explorer's views, the page, its 16 contracts and 8 served documents. Tests 1 and 4 pass. The catalogue's consumer document moves to step 5, where each need is made |
| 3. The methods | Done on December 19. Test 3 passes over 100 method results, every capability at every state |
| 4. The two views and the replay | 10 scenes, 94 beats, 22 screens and 108 captures in both clients. All 568 stylesheet declarations carried. Shell parity previously recorded at 251 of 251 cells per client |
| 4a. Verification wherever a circuit is drawn | Deployed at e844af8c: Verify beside every Fixtures control, the verifier in the engine ([below](#step-4a-verification-wherever-a-circuit-is-drawn)). Seen live in both apps in the API catalogue, the console and Maintenance. Faces claim nothing until their providers' contracts are carried. 23 of the frontend kernel's 24 documents proved again |
| 4b. The proof of the gain | [Paired local comparisons](#measured-work-in-verify-december-20) cover three refactorings and one catalogue repair. End-to-end engineering time and admissions are still unmeasured |
| 5. The needs | The catalogue consumer traces 15 needs across 10 cases. Readiness requires evidence for each method |
| 6. The live verification | Both clients opened the same published scenario. The owner's walkthrough still needs `obligations-by-rule` and `bounded-exploration` |
| 7. The owner's local proof and one push | Staging served `5bcf5bd4` with Saves. The catalogue link correction was checked in the signed-in desktop from source. The owner's walkthrough remains open |
| 8. The audit of December 20 | Unsound live claims fixed at `26c1f26b` ([below](#the-audit-of-december-20)). Bounded completeness, computed coverage, the T-SQL reading and the interleavings budget are still open. The catalogue methods wait on the owner |

## The audit of December 20

A read-only audit compared the verifier, its tests and its claims against three things: industry terms, mathematical soundness
and the engineering workflow. Nothing that runs live is a proof in the solver sense. The live methods are:
- a static check of each provider face;
- a static check of the outcome guards;
- example tests in the page's model of the kernel.

Two of these claimed more than they showed. The [implementation guide](../implementation-skills/verification/README.md#what-a-result-means)
now maps each term to the industry's and names the assumptions every claim rests on. The fixes landed at `26c1f26b`.

| # | Found | Now |
|---|---|---|
| D1 | A face stood at `PROVED` although an input the circuit admits breaks a nested requirement of the request. `select-capability-for-objective` was safe only because of a step guard that the decision never read | The face is decided by schema subsumption. Its search finds `objective = {}`, which the guard skips. Nothing claimed, `GUARDED` |
| D2 | A field passed under `additionalProperties: false` was `PROVED` | `COUNTEREXAMPLE`. The witness replays to `/extra is not a member it admits` |
| D3 | An `enum` with no `type` was `PROVED` for a literal outside it | `COUNTEREXAMPLE`, with a witness that replays |
| D4 | An optional input passed into a required field was `PROVED` | `COUNTEREXAMPLE`. The witness leaves the input out |
| D5 | Exclusivity gave a `COUNTEREXAMPLE` for a value no input reaches | A counterexample needs an input that reaches the value within the stated bound. Otherwise `UNREACHED_IN_BOUND` |
| D6 | `arrange-agent-conversation`'s examples 3 and 4 reached `RETURNED`, the outcome they expect, with a refusal as the answer. Both counted as failed, so the obligation stood at `COUNTEREXAMPLE`. The handbook, the recording and the sections below show that verdict | Nothing claimed, `EXPECTED_REFUSAL`. The attempt is recorded as checked, not different |
| D7 | A mocked answer that breaks its own contract made a `COUNTEREXAMPLE` | Nothing claimed, `INVALID_FIXTURE` |
| D8 | An incomplete fixture or an error in the check made a `COUNTEREXAMPLE` and recorded a different attempt | Nothing claimed, `NOT_RUN` or `ERROR` |
| D9 | A bounded domain's `complete` flag is set by hand. With the domain cut from eight readings to one, the result was still `PROVED` | Open. It affects the design only |

**What the tests now hold.**
- `sej/verify.test.mjs` keeps each probe above as a regression.
- Every `COUNTEREXAMPLE` from a decision or from examples carries a witness, and the test replays it through `fixtureRunOf`.
- A soundness oracle generates inputs at the edges of each input contract, independently of the verifier. For every `PROVED` face
  over the nine kept SEJ sources and four positive cases, no such input breaks the request.
- `verification/methods.test.mjs` requires a reason for every result that claims nothing, across every design capability at every
  state.
- `NOT_OBSERVABLE` is now inconclusive, not failing.

**The kept SEJ.** Only one result changed. `select-capability-for-objective`'s face moved from `PROVED` to Nothing claimed
(`GUARDED`). Every other row of the [step 4a table](#step-4a-verification-wherever-a-circuit-is-drawn) is unchanged.

**Checked before the push.**
- 34 verification tests and 94 tests in `sej/` and `tools/verification/` pass.
- Across the coding agent, the console, the Foundry, the API catalogue and Run analysis, 314 of 315 pass. The failure is test 9 of
  `api-catalogue/readiness.test.mjs`, which also fails on the untouched `9cea5405`.
- `tools/verification/clients.mjs` passes in visible web and desktop windows.
- The frontend build gate's tests, shell parity and prepare all pass.
- `migrate.mjs status` is unchanged: 23 documents retired, and `sej/draw.js` is still proven.

**Deployed and seen live.**
- Frontend image run 50654304175 passed. sidefx-web-staging serves `26c1f26b` (`x-sfx-frontend-revision`).
- `tools/verification/live.mjs` ran in a visible window in both clients: the web app at release 26c1f26, and the desktop from this
  checkout. Each was signed in with the person's own session and saw active generation 93. Both reached each screen by the
  person's path, and both gave the same results.
- No request other than a GET was sent, and no page error occurred.

| Seen | Web and desktop |
|---|---|
| API catalogue › `arrange-agent-conversation` › Open its circuit › Verify | 1 obligation, the examples. It claims nothing, for `EXPECTED_REFUSAL`: “3 of 5 end where they expect”, and fixtures 3 and 4 are named as `REFUSED · AGENT_REQUEST_INVALID` evidence. No COUNTEREXAMPLE |
| Open in Verify › Derive obligations › the examples › Run | The same digest, `sha256:620575af…`. 5 example chips: 3 green, 0 red |
| Ledger | It claims nothing, for `EXPECTED_REFUSAL`, in the inconclusive tone. No COUNTEREXAMPLE |
| API catalogue › Lifecycle › discover › `select-capability-for-objective` › Verify | 1 obligation, the examples. It claims nothing, for `DECLARED_FAILURE` (2 of 4 end where they expect). No face is derived here: its one provider, `establish-fulfillment`, is a scenario on the same screen, so it has no face of its own. The `GUARDED` face appears where the kept SEJ is read alone, as in the step 4a table |

In the catalogue strip, the reason's sentence was repeated: once in each check's line, and again as the closing line. The
result was right. The repetition is fixed below.

**The platform work that followed.** Each item was test-first: red before the change, then green.

| Item | Before | Now | Held by |
|---|---|---|---|
| D9, completeness | A domain's own `complete: true` gave `PROVED`, even with `routes` cut to 1 reading of 8 | Completeness is worked out from the contract of each field. The cut domain gives `BOUNDED_VERIFIED`, and so does a ninth enum value. `routes` and `reachable` stay `PROVED`, with `capabilityId` named as `fixed` | `methods.test.mjs` |
| Vacuity | Not checked | A property no point engages claims nothing (`VACUOUS`). The points board shows how many engage | `methods.test.mjs` |
| Covers | `covers`, `no-oversell` and `shelf` covered only `decide` and the outcomes | Their covers are worked out from what they read and include `read-store-inventory`'s request and answer. The tightened contract (r1 to r1t, r2 to r2t) now moves each to `STALE`. The receipt digest covers the same contracts | `methods.test.mjs` |
| Verifier version | Not in any digest | `verify.js` pins its own text. With the claim and derivation rules, that pin is in every result and every covered digest | `methods.test.mjs`, `tools/verification/pin-verifier.mjs` |
| T-SQL reading | An exact, case-sensitive lookup. An empty statement raised a TypeError | The reader works out SQL Server's answer for every value that reaches each route and reports where they differ. A route that differs claims nothing (`MODEL_DIFFERS`). An empty statement is refused by its scenario's name. The design's three routes read exactly | `sej/verify.test.mjs`, `methods.test.mjs` |
| Interleavings | No budget | 5,000 schedules unless a spec says otherwise, with distinct states counted. Past the budget, a property claims nothing (`BUDGET_EXCEEDED`); a violation found within it stands | `methods.test.mjs` |
| The strip's repeated reason | The closing line repeated what each example had said | The reason is said once | `sej/verify.test.mjs` |
| Verifier self-tests (item 15) | None | Renaming every step of the 9 kept circuits changes no result. Every seeded fault caught carries a witness. The catch rates are below | `sej/verify-self.test.mjs`, `tools/verification/mutants.mjs` |

**The mutation baseline**, over the 9 kept circuits, before any target is set. A fault is caught when some obligation fails where
the original's did not.

| Seeded fault | Caught | By |
|---|---|---|
| two outcomes' guards exchanged | 14 of 15 | examples. Missed: `sql-database-writer`'s REFUSED and ROLLED_BACK, which no example tells apart |
| a literal in an outcome's guard changed | 3 of 3 | examples |
| a step's guard removed | 3 of 3 | examples. The face also caught 1 |
| a comparison's sides exchanged | 1 of 1 | examples |
| a field a provider's request passes renamed | 1 of 9 | examples and the face, once. The other 8 pass unseen because those circuits do not carry their provider's request contract, which is the step 5 need |

Finding the metamorphic relation took one correction to the renaming. In `run-in-sandbox`, the step `tests` has the same name as
an input. Its own guard reads the input, and the later step `ran` reads the step. The renaming now follows that scope. The circuit
is correct as it stands, but the shared name is easy to misread.

**Checked.**
- 43 verification tests and 97 tests in `sej/` and `tools/verification/` pass.
- 343 of 344 pass across the agent inspection, console, Foundry scenes, API catalogue, Run analysis and Maintenance suites. The
  failure is readiness test 9, the same as before.
- The visible client check passes in both clients. The frontend build gate's tests, shell parity and prepare pass.
- `migrate.mjs status` shows no row that differs from HEAD without this change. On HEAD, all 24 documents already stand at
  `prove`, because `53339018` changed shared inputs. Proving them again belongs to that work.
- `bfe696e6` was deployed by Frontend image run 50659592629, which passed. Staging then served `49955cd9`, the next commit,
  which contains it.
- `tools/verification/live.mjs` passed again in both clients, with active generation 94, the same results as above and no write sent.
  - The strip now gives each reason once.
  - The catalogue now reads and verifies itself before it offers Open its circuit, and the check waits for that offer.
  - One web run met a single HTTP 502 on Explorer's read of the active catalogue. The page said so (“Could not verify the selected
    circuit (HTTP 502)”), and the next run passed.

**Still open.**
- Catalogue declarations, each on the owner's word:
  - kernel conformance from real kernel runs (`compare-kernel-evidence`);
  - a solver capability with receipts that can be checked (`prove-with-solver`);
  - a retained ledger (`evaluate-verification-coverage`).
- The owner's decisions:
  - the productivity targets;
  - whether the design's `kernels` scene should stand at `OBSERVED_CONFORMANT` while every design kernel runs the same page
    evaluator;
  - whether to record the handbook and the video again.

## Measured work in Verify, December 20

**What the person sees.** Verify and Ledger share the Saves tile for a single inspection. The first bar
counts the checks a person would have to perform individually, as [decision 14](../implementation-skills/verification/README.md#feature)
defines them. The second bar counts presses that did work. A check can identify a counterexample. Only a
verified success contributes to a pass. A repeat press on an unchanged check stays in the records without
adding to the number automated. Visiting Ledger, opening evidence and reloading earn nothing. The
independent packaged-client check on generation 55 derived one obligation and checked five examples in two
presses. Three succeeded. The other two reached the outcome they expect with a refusal, which claims nothing, and were
counted as failed until the [audit](#the-audit-of-december-20) corrected it. It inspected the six items and their evidence in each client,
reloaded, checked that the earlier verdict had cleared, then read the two attempt references back.

**Live acceptance.** [Frontend image 50637208071](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50637208071)
succeeded. The staging header matched `5bcf5bd4348d5507d7ab4a48ae3c3b2e4dbeb0d9`. Chrome required a new
sign-in. The signed-in desktop from source opened generation 93 of the staging API catalogue. The first
link from `author-capability` failed with `CIRCUIT_REVISION_MISMATCH`. The strip included unrelated dock
sources that the selected declaration did not carry. The correction limits a published command to its own
graph, keeping the document and fixtures on the board. A changed fixture set still fails the check.
The same link then opened in Verify. One press derived two obligations. Saves showed two checks and
one press. After reload the earlier count cleared and Attempt history still showed one checked attempt
with no open entry. No capability run, publication or activation was admitted.

**How much history exists.** [The signed-in staging snapshot](gain/history/2026-12-20T14-08-24.043Z.json.gz)
contains every run returned to this principal for the following five commands at its frozen cutoff.
These are individual runs. A single piece of work can have several runs. A completed run alone establishes
neither parity nor a repair.

| Command | Completed | Failed | Incomplete | Never executed |
|---|---:|---:|---:|---:|
| `parse-frontend-syntax` | 907 | 0 | 3 | 3 |
| `read-code-into-circuit` | 29 | 0 | 0 | 0 |
| `read-repository-into-circuits` | 0 | 0 | 0 | 0 |
| `author-capability` | 1 | 1 | 0 | 0 |
| `publish-host-capabilities` | 230 | 0 | 2 | 7 |

The published requests and attempts reads each answered `RUN_GRAIN_NOT_HELD` for these filters.
The 1,183 runs cannot recover rejected requests, worker retries, or unrecorded local parity failures.
The new device index supplements those reads with references to starts, admissions, interruptions and
terminal observations. It cannot issue a verdict. The identity database retains the actual admitted runs.
Device storage can be cleared or refused. There is no cross-device guarantee for pre-admission work.

The [local audit](../../tools/verification/attempt-log.mjs) for December found 12 comparison attempts,
228 checks across the two trials of one catalogue repair and 24 client proofs. All 264 starts had matching
ends. The 24 proofs include 23 checked documents and the
failed `circuit/place.js` proof. The retirement test uses the receipt qualified by the latest client check
when the embedded receipt predates it. It still rejects a different fingerprint. No installed SEJ changed.
The combined verification, conversion, admission and catalogue suite passed 123 tests. The design replay
passed all 94 beats with 64 clean web captures and 44 clean desktop captures.

### Paired comparison on real conversions

[The measured pairs](gain/paired.json) use the three files where the earlier comparison found a difference
that revision 39 closed. Each ordinary diagnosis followed the existing fixture order. Each verification-assisted
diagnosis tried the earlier witnesses first. Both stopped at the same first difference. Both then compared
the retired original to the replacement SEJ on **all 449 inputs**, including the earlier failures. Both
checked the exact ordered inputs and all differences against the separately retained full report.

| File | Inputs to first difference, ordinary / prior first | Full inputs per arm | Ordinary total | Prior first total |
|---|---:|---:|---:|---:|
| `experience-document.js` | 48 / 1 | 81 | 5.680 s | 3.361 s |
| `workbench/js/evidence-of.js` | 105 / 1 | 287 | 102.272 s | 92.275 s |
| `workbench/js/sweep-of.js` | 36 / 1 | 81 | 45.466 s | 22.480 s |
| Total | 189 / 3 | 449 | 153.418 s | 118.116 s |

Diagnosis plus the full comparison took **23.0% less time** across these pairs. Diagnosis went from
50.214 s to 0.713 s. The full checks actually took longer in the assisted arm, 117.403 s against
103.204 s. Ten other differences, including original failures and representation conventions, remain
visible. There was one pair per file with alternating order. Other checks ran on this machine during
part of the trial. These timings describe known issues on this checkout, with the writing authority
already loaded. They exclude discovering a new fault, changing the rules, human review and rollout.

### A repaired catalogue operation

The [original run](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=0c3b0ea7-cf38-56fa-a16d-e83a3b531570)
of `author-capability` failed at `AUTHORED_READBACK_DIFFERS` after storing the writer. The
[later run](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=5a68e763-a1d0-5474-9bc2-c56779694dac)
answered `UNCHANGED` at the exact digest reconstructed from the archived declaration. The repaired
operation is the catalogue's read-back check. The evidence says nothing about whether the SQL writer
can run in the estate. The historical runs contain no observed verification-assisted alternative.

The [comparison](gain/repair-comparison.json) evaluates the actual SEJ expressions from `b3e4af1c` and
`b95b0e56`. The store's reply is reconstructed locally from the writer text and published result.
The same reply reproduces the original refusal and then the entire recorded answer. The fixture also
rejects altered text. Each pair starts cold. The selective check can reuse only four unchanged pure
transformations on identical input. It always tests the changed answer again. It neither calls the
store nor reuses a provider verdict.

| Method, 30 repetitions per method with rotating order | Median pair | Median changed revision |
|---|---:|---:|
| Full | 2.208 ms | 1.161 ms |
| Canonical digest for reuse | 3.702 ms | 1.254 ms |
| Exact serialized inputs and expressions for reuse in memory | 1.979 ms | 0.483 ms |

[The initial trial](gain/repair.json) also showed the canonical digest overhead. Comparing the exact
serialized inputs and expressions reduced the median pair by **10.4%** and the median changed check by
**58.4%** against full replay. It was faster on 22 of 30 pairs. This is one repair repeated, with a local
provider fixture. No engineering time, live admissions, successful fresh estate replay or general
productivity improvement can be inferred from that sample. The proposed targets below remain open.

## Published inspection, December 20

The signed-in web client at `e844af8` left Verify blank when the shell restored the dock before the page existed.
[Frontend image 50630354981](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50630354981)
succeeded for `393d9f27702b89c2e5528239f95583fdf5ac4dec`. The staging revision header matched. The original
[Verify address](https://sidefx-web-staging.azurewebsites.net/circuit/verification?capability=governed-formal-verification)
then opened with the dock already open. In the signed-in desktop from source, the circuit's Verify strip opened
the same scenario in Explorer. Both clients derived one obligation for `sda-embodiment-plan-port.v1` and showed
it in Ledger at inspection digest `sha256:95ef5271dc531ac8f4b3ceb11e5992a556c9b7f7c29163e29c8c6d267e96698e`.
Its request contract was unread. The strip claimed nothing. No live run was admitted.

The full views share the in-place verifier. They can read an owned estate scenario, a verified catalogue command
or a registered frontend document. A pinned link checks the source, callees, examples, selected kernel and outcome
context. A missing revision or a mismatch leaves the subject unavailable. A historical run's step names alone
cannot establish which declaration ran. Drafts that exist only on the original board can be verified there.
Results are in memory for one inspection. The estate-wide retained ledger, verification agent, solver,
counterexample authoring and downstream repair remain open. No simulated savings are shown in these views.

`tools/verification/clients.mjs` exercised the actual packaged routes in both clients against generation 55,
with upstream reads isolated. It checked startup with an open dock, explicit fixture execution, a counterexample
in Ledger, clearing results on reload, refusal of a stale digest, and the installed playback clock.
The design replay is a separate check. Its coverage gate reported

```text
formal-verification: 94/94 beats held, 22/22 screens captured, 0 findings
formal-verification: complete
```

The local changes after `393d9f27` enable inspection on the frontend kernel's Project board and bind
Foundry's large and miniature circuits to the selected writing, its callees and its kernel. The verifier
leaves an empty exploration domain unclaimed. These changes have not been verified on staging.

The Project and Foundry suites passed all 64 tests. A further 95 tests passed across Coding agent
programs, Maintenance, API catalogue reader review and Run analysis. The checks include Verify's
target on a Maintenance draft before any estate capability is selected. The 17 measurement tests passed.
These replays do not establish live acceptance on each page.

The broader local suite returned 1,289 passes, one skip and two failures. Both failures reproduced
on the untouched starting revision `9712f56f`. The Coding agent's consumer replay lacks a
`convert-files` scene. API catalogue Readiness expected 11 passes on staged drafts and observed zero.

Of the 24 installed frontend documents, 23 passed their client checks again. The readback from
`tools/frontend-kernel/migrate.mjs status --json` left only `circuit/place.js` at `prove`. Its
“Draw Providers and the desktop link” step again timed out waiting for the removed controls.
These checks exercise the clients. The comparisons below assess behavior on identical inputs.

## Repeat diagnostics and productivity, December 20

The [installed comparison](gain/installed-conversions.json) supersedes the December 19 figures below.
The earlier tool retried explicit nulls as omitted arguments for the original alone. Both sides now receive
independent copies of the same argument vector, with missing arguments distinct from null. Each report binds
the ordered inputs by digest. The comparison is of returned JSON. It does not prove equivalence, effects or
performance outside the tested points.

| Comparison on Windows x64, Node 20.19.0 | Points | Different returned JSON beyond conventions | SEJ refused | Only original failed | Both failed | Convention differences |
|---|---:|---:|---:|---:|---:|---:|
| 16 installed library documents | 4,165 | 44 | 20 | 1,194 | 47 | 26 |
| [Revision 39 written in memory](gain/newest-rules.json), 14 complete writings | 2,838 | 40 | 20 | 4 | 25 | 17 |

Of the 64 differences and refusals, 62 were reached by varying a fixture, and two by the fixture itself.
The [paired comparison](gain/retrospective.json) accounts for four differences that disappeared on the same
inputs in `experience-document.js`, `evidence-of.js` and `sweep-of.js`. The remaining 40 include 38 in
`agent/js/parts.js` involving explicit nulls, including the kept `icon` and `guide` examples, and two missing
numeric fields in `graph-of.js`. The 20 refusals remain in `when.js`. The declared argument domain still
matters when deciding which findings warrant a rules change. Revision 39 left code in `explorer-shell.js`
(no measured points) and `run-of.js` (1,327 points, including 1,190 original failures). Those points are
untested on that revision. No decline in failures can be inferred from excluding them.

**Timed rechecks.** [The timing record](gain/recheck.json) covers all six files with differences or refusals.
For each, the old findings selected inputs before the new results were examined. A focused pass, two full
passes and a second focused pass ran the same candidate against the same original. Each focused pass rechecked
64 inputs and each full pass checked 1,352. Both located the same 60 remaining differences and refusals.
Total comparison time across two passes was 2.043 s focused and 230.886 s full. This is a local measure of
feedback on known issues. It excludes writing, discovery, human time, parity acceptance and deployment.
Keep the full pass to detect regressions outside the prior findings.

| File | Prior cases per pass | Full cases per pass | Focused ms, two passes | Full ms, two passes | Remaining findings per pass, both methods |
|---|---:|---:|---:|---:|---:|
| `agent/js/parts.js` | 38 | 139 | 25 | 30 | 38 |
| `experience-document.js` | 2 | 81 | 181 | 2,288 | 0 |
| `run-analysis/js/when.js` | 20 | 180 | 63 | 140 | 20 |
| `workbench/js/evidence-of.js` | 1 | 287 | 966 | 141,430 | 0 |
| `workbench/js/graph-of.js` | 2 | 584 | 219 | 34,463 | 2 |
| `workbench/js/sweep-of.js` | 1 | 81 | 589 | 52,535 | 0 |

The aggregate ratio of about 113 to 1 depends on this mix of files. `evidence-of.js` alone accounts for
61% of the full comparison time. The two passes measure repeatability on the same six files.

**Catalogue history.** The same generation 55 examples were put to generations 39 and 55 on the 13 changed
commands present in both. Twelve additions and one removal had no pair. Of 20 examples, nine already existed
with the same input and expectation. All 20 matched the retained activation receipt by command, ordinal,
input and outcome. Local verification gave 2 successes, 5 failures and 13 unrun before, then 3 successes,
2 failures and 15 unrun. Ordinal 37 added project creation. It was absent from the earlier fixtures.
Ordinals 44 and 45 could no longer run locally. No previously failing retained fixture was shown repaired.
A receipt matching an expected refusal still supplies no success.

**End-to-end productivity remains unproved.** Neither the reports nor the activation receipt retains matched work histories
for the proposed medians below. Keep the complete sequence of writings and parity attempts, or the original
finding and all admissions through a verified repair, with timestamps, case identity, source, environment,
revision and follow-up evidence. Compare against work of the same kind without verification. Keep reopened
repairs and later parity regressions visible. No elapsed engineering time, saved admissions or percentage gain
can be attributed to verification from these records.

## The owner's decisions, December 19

**Verification is reachable wherever a circuit is observable.** The owner: “formal verification/inspection should be
achievable anywhere a circuit is observable (coding agent, maintenance, frontend kernel, sidefx foundry, API catalogue, run
analysis, etc.)”. Every circuit is drawn by the shared engine's `drawCircuit`. Where a page lets a person inspect a circuit, the
engine draws Verify beside its Fixtures control. Pressed, Verify opens in place over the circuit's own pane, as Fixtures does:
- the obligations derived by rule from that circuit's own SEJ, each tied on the parts it concerns;
- the decisions that need no run, worked out;
- each method that runs a fixture or a point, waiting on the person's Run;
- the link to Explorer's Verify and Ledger, the whole views.

So the pure verifier (`verify.js` and `reader.js`), its claim rules and its derive rules move into the shared engine
(`live-circuit/circuit/sej/`). Explorer's two views and every other page import it from there and keep no copy. Opening Verify
admits no run, as opening any view doesn't.

**The gain is proved on real work, never simulated.** The owner: “we must prove that formal verification significantly improves
and accelerates our productivity to refactor code into SEJ and repair existing circuits in the estate.” The design's Saves tile
counts what a scene saved from its simulated runs, and it says it is simulated. The proof counts only retained, real work, in two
kinds:
- **Code turned into SEJ:**
  - a frontend kernel conversion (`docs/frontend-kernel/`, its kept writings, parity runs and rule revisions);
  - a coding agent's reading of a codebase;
  - the Foundry's writing of a method.
- **A circuit the estate keeps, repaired:** a Maintenance finding or an API catalogue revision, from finding to a verified
  fixture run. Read from the identity database's runs through published reads.

It is measured twice:
1. **Looking back, at work done without verification.** Every difference that parity or a fixture run found after a writing or a
   repair landed is put to verification on that same kept revision, in memory, with no run admitted. Would a derived obligation or
   a method have found it first? If so, before which run, and what would it have spared: writings, rule revisions, parity rounds or
   admitted runs? Each answer comes from the kept revision and its runs, never from a judgement.
2. **Looking forward, at the next work done with verification in the loop.** Each measure is compared with what the kept history
   gives for the same measure:
   - for a conversion: the writings and parity rounds to parity, the kernel executions, the person's presses and the time taken;
   - for a repair: the runs admitted from finding to verified repair, the time taken, and whether it was opened again.

*Proposed targets, until the owner settles what “significantly” is:*
- **Conversions:** the median parity rounds to parity are at most half the baseline's.
- **Repairs:** the median runs admitted, and the median time, from finding to verified repair are each at most half the
  baseline's.
- **Correctness:** nothing gets worse. No repair is opened again, and no conversion's parity breaks later.

Each figure is counted from retained evidence. Each is reported only within groups qualified by source, environment and
revision, as the platform SLA reports attainment. Each is kept beside the runs it was counted from.

## Step 4a, verification wherever a circuit is drawn

**What moved into the engine.** The verifier, its reader and its claim rules are now the shared engine's:
`live-circuit/circuit/sej/js/verify.js`, `sej/js/verify-reader.js` and `sej/data/dispositions.json` (contract
`sej/contracts/dispositions.schema.json`). Explorer's views import them from there and keep no copy.

**What is added.**
- `sej/data/verify.json` (contract `sej/contracts/verify.schema.json`) holds three things:
  - the rules any drawn circuit's obligations are derived by: a face for each provider call; the outcomes exclusive, where they
    select on one value; and its examples;
  - the predicates the exclusive decision reads as ending at true or false;
  - the strip's words.
- `sej/js/verify-circuit.js` reads a circuit as its Fixtures reads it (`inspectionOf`). The circuit becomes one capability of the
  one verifier (world `circuit`).
  - On opening, the verifier derives the obligations, ties each on its parts and works out the decisions. No example runs.
  - On Run, each example is checked as Fixtures checks it (`verifyFixture`).
- `sej/js/inspect.js` draws Verify beside every Fixtures control (`fixtureSvg`, `fixtureButton`), and Verify opens in the same strip
  over the circuit's pane. The Fixtures strips that the console and Maintenance's deck keep mounted carry Verify as their last
  action (`keepVerify`). It stays there as the strip draws its actions again, so it takes no row of its own, and it opens under the
  strip's row. So Verify reaches every circuit a page lets a person inspect: Maintenance and its ontology review, the API
  catalogue's lifecycle, run analysis, the coding agent's boards, the frontend kernel's IDE, the Foundry, the console and
  Explorer's own views. The catalogue's read-by-rule review draws no Fixtures, so it draws no Verify either.
- Below 1150 px, a place's views show their glyphs alone, except the one shown, as the rail shows its icons there. Each keeps its
  name for a reader and its explanation on hover and focus. With four views, Explorer's trail took two lines in an
  1100 × 800 window. That pushed the console's camera under its status line, and the desktop console check
  (`desktop/test/maintenance-desktop.mjs`) failed, as it did again when Verify took a row of its own. The parity recordings are
  taken at 1440 px, so no recorded cell changes.

**Where the verifier now claims less.** Read over real SEJ, the design's verifier claimed more than it read. Each rule below is
held by `sej/verify.test.mjs` over the nine SEJ sources the API catalogue keeps, and the design's ten scenes replay unchanged:
- A face claims nothing when:
  - the circuit carries no request contract for its provider;
  - its request is composed in some other way than by fields;
  - it passes a field whose type the SEJ doesn't state.
  An integer is admitted where a number is wanted.
- The exclusive decision reads a predicate (`every`, `some`, `equals` and the others the evaluator answers only true or false) as
  ending at either. Over any other value it can't read, it claims nothing, unless two outcomes share a guard. Before this,
  `establish-fulfillment` stood at COUNTEREXAMPLE because its `met` is an `every`. That result was the verifier's own error. The
  circuit now stands at PROVED.
- The examples method holds only examples that end in the success they expect. An example that ends at a declared failure, or one
  that can't run here, claims nothing. A refusal is never a pass (the [authoring SLA](../sla/authoring-sla.md#authoring-invariants)).

**What it finds on the catalogue's kept SEJ** (decisions on opening; examples after Run):

| Circuit | Faces | Exclusive | Examples |
|---|---|---|---|
| `compare-kernel-evidence` | 1, no contract carried | not derived | none claimed: 1 success, 1 declared failure |
| `compose-declaration` | 1, no contract carried | not derived | none claimed: 1 success, 2 declared failures |
| `derive-circuit-group` | 1, no contract carried | not derived | FIXTURE_PASSED, 2 of 2 |
| `establish-fulfillment` | none | PROVED | FIXTURE_PASSED, 2 of 2 |
| `run-in-sandbox` | 2, composed | not derived | none claimed: 3 successes, 3 declared failures |
| `select-capability-for-objective` | 1 PROVED until December 20. It now claims nothing (`GUARDED`, see [the audit](#the-audit-of-december-20)) | not derived | none claimed: 2 successes, 2 declared failures |
| `show-behavioral-parity` | 2, no contract carried | not derived | FIXTURE_PASSED, 2 of 2 |
| `sql-database-writer` | 1, no contract carried | not derived | FIXTURE_PASSED, 1 of 1 |
| `verify-application-behavior` | 2, no contract carried | not derived | none claimed: 1 success, 1 declared failure |

**The frontend kernel's documents.** The engine's modules are shared, so all 24 migration documents went back to be proved.
`migrate.mjs prove` passed for 23 of them, with their client checks, and each receipt is sealed into its document's `proof`. Those
23 stand retired again. `circuit/place.js` stays at prove. Its scenario expects the Providers note and the “Get the desktop app”
link, and commit 66c7ac71 (December 18, drawing Providers in the web app as the desktop draws it) took both away. Its document needs
its scenario recorded again. That is not done here.

**Deployed.** e844af8c is served on sidefx-web-staging (`x-sfx-frontend-revision`), by a Frontend image run that passed.

**Seen in the apps** (staging, the person's own session, only GET reads, nothing admitted). The first three rows were seen in both
apps: on the desktop from this checkout, and in the web app at release e844af8. The others were seen on the desktop.

| Place | What Verify shows |
|---|---|
| API catalogue, Lifecycle (`capability-lifecycle`, generation 49) | 12 obligations. Its faces claim nothing: the called capabilities' request contracts are not in its SEJ |
| Explorer's console (run 4ff4d3c9, `list-public-source-repositories`) | Verify is the Fixtures strip's last action. 2 faces, nothing claimed, because the `sda-embodiment-plan-port.v1` and `generic-capability-invocation.v1` contracts are not carried |
| Maintenance, from run analysis's run 4ff4d3c9 | Verify on each chip. `http-exchange-public`: 3 faces, nothing claimed, because the `sda-embodiment-plan-port.v1` and `sfx-http-exchange-port.v1` contracts are not carried. The first chip's circuit is not read yet |
| The coding agent's board (“Laid out describe-numbers r1”) | The SEJ isn't read. Fixtures has no view either: the program revision's source isn't in the page |
| Run analysis | No circuit drawn: staging's `/workspace/circuits/<capability>` answers `CELL_EXECUTION_FAILED` |
| Frontend kernel | `run-surfaces.js` is “Interpretation pending”, so no circuit. Project's code view draws no circuit |
| Foundry | Not seen: it needs Connect GitHub, which runs capabilities |

**Not yet done.**
- Verify claims nothing on a face until the circuit carries its provider's request contract. On estate and catalogue circuits,
  those are the published contracts of ports and of the capabilities called. That need goes to step 5.
- The coding agent's board, run analysis, the frontend kernel and the Foundry draw no circuit Verify can read live yet, for the
  reasons above.
- `circuit/place.js`'s document, above.

## Step 4b, the proof of the gain

Historical measurement, December 19. The [December 20 rerun](#repeat-diagnostics-and-productivity-december-20)
corrects its treatment of missing arguments. The original reports are in commit `9712f56f`.

**What is measured so far.** We looked back at code already turned into SEJ. `tools/verification/gain.mjs` checks every installed
library document of the frontend kernel, in memory. It admits no run and asks no host. Each document is loaded as both clients load
it, through the shared loader, and set beside its retired original. Both are then asked at every point one step from each kept
fixture. The steps follow `tools/verification/gain/rules.json`:
- an input is given another value of its kind, or a value derived from it;
- within a list or a record, to two levels, its first item is varied, or one field is left out or varied.

Each point where the two part is put in one class:
- **differs:** both answered, and the answers differ by more than an undefined held as null;
- **refused:** the original answered and the SEJ refused;
- **lenient:** the original failed and the SEJ answered (not a finding);
- **convention:** they differ only where the original held undefined, which a port's JSON holds as null (not a finding).

The report is kept at `docs/verification/gain/installed-conversions.json` under its contract. It names each document by its digest,
its original's digest and the rules' digest. `tools/verification/gain.test.mjs` fails when any of them changes. It also measures six
documents again and checks that they give back their kept entries.

**What it found.** The measure ran at checkout bb8567ab, on Node 20.19.0 on Windows, in 83 s in all. Each of the 16 documents passed
parity when it was installed, on 37 kept fixtures, one for each export. At the 4,165 points one step from those fixtures, five
documents part from their originals.

| Document | Export | The point | The original | The SEJ |
|---|---|---|---|---|
| `experience-document.js` | `select` | `sel.rows` an empty record | no rows: the record names no column | every row |
| `experience-document.js` | `select` | `sel.columns` an empty list | no columns | every column |
| `workbench/js/evidence-of.js` | `evidenceOf` | `output` an empty record | reads the kept run | “No kept run was read.” |
| `workbench/js/graph-of.js` | `graphOfReads` | `details.estateModelPk` missing | `read.model` null (`Number(undefined)` is NaN) | `read.model` 0 |
| `workbench/js/graph-of.js` | `graphOfReads` | `details.capabilityVersionPk` missing | `read.version` null | `read.version` 0 |
| `workbench/js/sweep-of.js` | `sweepOf` | `active.manifest` an empty record | `read.from` names `/workspace/host-catalog/active` | leaves it out |

- In four of the six, an empty list or record counts as false in the SEJ, but not in JavaScript. Rules revision 23 corrected that
  fault ([frontend kernel record](../frontend-kernel/README.md)), after these documents were written at revision 22.
- In `graph-of.js`, `Number()` of a missing value gives 0 instead of NaN.
- `run-analysis/js/when.js` refuses at 20 points where its original answers:
  - At 16 of them, `typedPart` and `steppedPart` are given a `part` that is not one of the `'h' | 'm' | 's'` their own JSDoc
    declares. The original changes nothing there.
  - At the other 4, `addDays`, `addMonths`, `weeksOf` and `steppedPart` are given 0.5 where a whole number is meant. Given 0.5 for
    `by`, the original `steppedPart` writes `… 0.5:00:00`.
- 21 points are lenient and 26 are convention. In one of the convention points, `agent/js/links.js` writes `open=null` where its
  original wrote `open=undefined`, so a person can see the difference in a link.

**What a writing at today's rules would bring.** `gain.mjs --newest` writes each document again with the newest rules, revision 39,
as the migration tools write it. It runs that SEJ on a kernel in this process, without the boot's checks, and measures it at the same
points. Nothing is installed. The report is kept at `docs/verification/gain/newest-rules.json` (63 s in all).
- `experience-document.js`, `evidence-of.js` and `sweep-of.js` agree with their originals at every point. Writing them again is
  their repair.
- `graph-of.js` still gives 0 for `Number()` of a missing value. The repair is a rules revision.
- `when.js` still refuses at the same 20 points.
- `run-of.js` would leave `resultOf` as code: the callback at line 59 sets `failedAt` and `code`, which are declared outside it.
  Revision 22 wrote it whole. By hand we checked 681 points where a step of a kept fixture fails, and the installed document agrees
  at all of them. That check is not kept, so we claim nothing from it. `explorer-shell.js` would leave code in 23 places.

**What these figures do not show.**
- They don't show whether any caller passes these values. Every difference above is reached only through a read's answer or a
  declaration, and no kept read shows such a value.
- The measure goes no deeper than two levels into an input. A run's `disposition` in `run-of.js` lies four levels down, so the
  measure does not reach it.
- They are not yet the productivity figure the owner asked for. The design's measures are writings and parity rounds, kernel
  executions, presses, time, and runs admitted. The kept history can't give rounds to parity, because a failed parity round isn't
  kept. Nor can it say whether verification would have found revision 23's faults first, because the December 13 recording of
  3,549 calls isn't kept.
- The estate's repairs, the second kind, are not yet looked back on. That needs the catalogue's generation history, read through
  published reads in the app.

**Looking forward, proposed for the owner.** The first piece of work with verification in the loop could repair the five findings:
1. write `experience-document.js`, `evidence-of.js` and `sweep-of.js` again at today's rules;
2. write a rules revision for `Number()` of a missing value, and write `graph-of.js` again at it;
3. settle whether `when.js` should refuse what its own types don't admit.

Each would be measured before parity runs and counted as the design counts it. The proposed targets compare rounds to parity with a
baseline that isn't kept. They need either a baseline counted from now on or another measure. That is the owner's to settle.

## Step 1, the governing documents

- The [product contract](../sla/product-contract.md#invariants-enforcement-and-evidence) has the Formal verification row after
  SideFX Foundry.
- [AGENTS.md](../../AGENTS.md) names `verification/`, `js/verify.js`, the claim rules and the replay.
- The [implementation guide](../implementation-skills/verification/README.md) is indexed in the
  [skill index](../implementation-skills/README.md).
- The [request](../request-verification-backends-2026-12-19.md) holds the fifteen needs, what meets each, and the ten
  capabilities the intent proposed, reconciled to seven already held and three new.

## What is served, and what is design evidence

Only the surface's own data is served: its words, look, fitted boxes, glyph roles, use cases, needs, claim rules and reading rules.
The design's scenes, subject, declared obligations, acts, provider models, kernel observations, invocations, store records, solver
receipts, the pickup hold's SEJ and its edits are its simulation. Under the product contract's projection fidelity no client ships
synthetic data, so they are kept as design evidence in `docs/verification/design/` for the replay and the local inspection, as
the Foundry's inputs are. This is the one place the adoption departs from the plan's file list, which put them in the page's
`data/`. The live page reads the estate's declaration of `governed-formal-verification` and its delivery evidence by identity and
digest, and keeps no copy.
