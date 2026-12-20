# Formal verification

The [illustrated user manual and engineering handbook](../../../output/pdf/sidefx-formal-verification.pdf)
walks through Verify and Ledger on web release `2eb1ecc`. It includes worked conversion and repair cases
and a fillable review sheet on page 20.

The [7-minute, 29-second screen recording (MP4)](../../../output/video/sidefx-formal-verification.mp4)
has 15 chapters, synthetic narration, selectable English captions and a
[separate caption file (SRT)](../../../output/video/sidefx-formal-verification.srt).
The footer identifies the source throughout. The recording trims pauses and adjusts playback speed
to follow the controls, so use the run's own clock for event timing.

| Start | Follow the workflow | Evidence and scope |
| --- | --- | --- |
| 00:00 | Switch from Experience to Live circuit. Replay the turn scenario, pause, zoom, drag and step through the highlighted paths. | Explorer playing [retained run `321bffd5`](../../capability-experience/evidence/321bffd5/) in an isolated web client. |
| 00:59 | In Verify, expand the drawing, derive an obligation and select its numbered chip. | The recording switches to `arrange-agent-conversation` in signed-in staging on web release `2eb1ecc`. |
| 01:30 | Open the dock, select Run Fixtures and inspect individual results. | Local check with mocked provider answers at inspection digest prefix `620575afef8d`. Cases 3 and 4 failed. Cases 1, 2 and 5 passed. |
| 02:03 | Open Saves, switch to Ledger and select the capability card to return to Verify. | The same staging inspection retains the failed obligation. |
| 02:24 | Replay Experience and follow the child capability as its sources and results appear. | Explorer playing the same retained run as the opening chapter. |
| 03:13 | Work through ten design scenarios, including a counterexample, conversion parity, concurrent orders and trace review. | These interactions use the isolated design workspace. Its simulated results and counts cannot establish live behavior or savings. |

For the repair procedure and review worksheet, see handbook pages 18 and 20. The recording ends
without applying a repair or starting a fresh Maintenance trace.

Read the [contract-driven workflow](../contract-driven/README.md) and the [product contract](../../sla/product-contract.md).
Verification is two views of Explorer, Verify and Ledger, drawn by `live-circuit/circuit/verification.html` at
`/circuit/verification` and `/circuit/ledger` in both clients. The [record](../../verification/README.md) says what has landed and what has been
verified. The [needs](../../request-verification-backends-2026-12-19.md) say what each beat waits on.

## Feature

This section describes the intended design. For a drawn circuit, the [current rules](../../../live-circuit/circuit/sej/data/verify.json)
derive provider faces, exclusive outcomes and examples. The full views share the current inspection in memory.
See the [adoption record](../../verification/README.md#published-inspection-december-20) for the limits of live inspection.

As an engineer I can open any capability in Explorer and see exactly what has been established about it, how it was established
and what remains unknown, without collapsing any of it into one score.

* Explorer's view bar has Verify and Ledger after its own views. With a capability open, the bar switches to the verification page
  and back. The trail reads Explorer, the capability and the view. The agent's dock is the shell's one dock, beside both views.
  Nothing of Explorer's own views changes to fit them.
* Verification is the shared engine's wherever a circuit is drawn. Every circuit a page lets a person inspect (in the coding agent,
  Maintenance, the frontend kernel, the Foundry, the API catalogue, Run analysis and the console) carries Verify beside its
  Fixtures control, drawn by `drawCircuit`. Pressed, Verify opens in place over the circuit's pane:
  - the obligations derived by rule from that circuit's own SEJ, tied on its parts;
  - the decisions that need no run;
  - the methods that run, each on the person's Run;
  - the link to Explorer's Verify and Ledger.

  The pure verifier and its rules live in the shared engine, and no page keeps a copy.
* Its gain is proved on real work. Turning code into SEJ and repairing the estate's circuits are measured from retained evidence
  in two ways. Looking back: what verification would have caught earlier in the work already done. Looking forward: the next work,
  done with verification in the loop. Never a simulated saving. The [record](../../verification/README.md#the-owners-decisions-december-19)
  holds the measures and the proposed targets. `tools/verification/gain.mjs` measures the look back over the frontend kernel's
  installed conversions, and with `--newest`, what a writing at today's rules would bring. Its reports are kept in
  `docs/verification/gain/` and held by `tools/verification/gain.test.mjs` ([what they found](../../verification/README.md#repeat-diagnostics-and-productivity-december-20)).
* A capability's obligations come two ways. Four rules derive them from its SEJ with nothing run: every provider call is a contract
  face, every value step that reads an answer is total over what the answer's contract admits, the outcomes are exclusive, and every
  declared example ends where it expects. Others are declared as properties over a run, a schedule or the records a business keeps,
  each with its altitude and the methods that discharge it. Each obligation carries the parts its tie ends on. Derive obligations is
  the first press on Verify.
* A method discharges an obligation: decide over the declaration, run every fixture, run every point of a bounded domain, ask a
  prover, run every kernel, explore every interleaving, read the estate's trace, invoke each reading, reconcile with the records. A
  run gives a disposition only through the claim rules: what it gives when it holds, and what when it fails. There are eight
  dispositions: `PROVED`, `BOUNDED_VERIFIED`, `FIXTURE_PASSED`, `OBSERVED_CONFORMANT`, `COUNTEREXAMPLE`, `ASSUMPTION_REQUIRED`,
  `NOT_OBSERVABLE` and `STALE`. An obligation with several current results stands at the strongest its rank gives, and every result
  stays one press away. A fixture that passes is `FIXTURE_PASSED`, never `PROVED`. A record not yet kept is `NOT_OBSERVABLE`, never
  a pass.
* Every result is kept with the digest of what it covers: the SEJ of the parts its tie ends on, each provider contract it read, each
  kernel's pin. When any of them changes, the result is `STALE` until a method runs again. Verify what's stale or new runs only
  those. A current result is never run again, and what that spares the person is counted. A prover's receipt counts only for
  exactly what it was asked, by digest.
* A point, answer or schedule that breaks an obligation is followed through eight steps on the same screen: kept, made a fixture
  that expects what the obligation requires, run through the capability's kernel with its run lit on the circuit, the deciding
  part's SEJ revealed with its value, run downstream through every capability that binds this one, repaired as an SEJ edit,
  reverified, and kept with the capability's examples. The fixture is held to the shared engine's contract and run by
  `fixtureRunOf`. It holds only by reaching the outcome it declares.
* What a result calls for is an act the person presses beside it. An act that changes a capability is an SEJ edit under circuit
  maintenance's contract, applied by `applySejEdits`. The SEJ strip shows each source it changed, before against after. The circuit
  is drawn again from the SEJ, never the other way round. Every repair is authored through the API capability catalogue and stored
  by the estate by digest.
* Each obligation is a tie numbered on the parts it ends on. Pressed, it opens over them: each end outlined, expected and observed
  in callouts numbered as the tie is, a line between, the verdict at the foot. Callouts are drawn in the drawing's own units, so
  they zoom and move with the circuit, and the camera frames the ends with what opened over them. A method's board stands beneath
  the circuit. Its cells light as the run reaches them, and a cell pressed opens its tie.
* Above Verify, eight facets (intent, properties, proofs, fixtures, observed, dependencies, counterexamples and fulfillment) are
  tiles counted from the obligations and their dispositions, never typed. Ledger draws every capability under verification as its
  own circuit, every obligation by altitude (`expression`, `scenario`, `circuit`, `provider`, `kernel`, `runtime` and `business`),
  each a chip at its disposition, with a tally per disposition. Pressing a capability opens its verification.
* Every circuit stands its runtime kernels over its providers, wired once, from circuit maintenance's kernels. The kernels' board
  shows one example in Node, Python, Java and C#, each at the revision it has pinned.
* Pressing any part, cell, tie, tile, chip, act or loop step shows in the sidebar the record it is drawn from, at its exact pointer,
  with the process that produced it and where it is read from. Pressed again, it lets go. The agent's turns are a headline filled
  from the data's facts, with the evidence they rest on as blocks of data, never prose.
* Every scene ends on the Saves tile: every check the scene's runs made beside the presses it took, each count worked out from the
  runs it kept, the records one press away. On the live page each count is read from the real runs.
  In Verify and Ledger, use the same inspection digest and the same actions. Count each derived obligation once, each distinct
  completed check once and the current checks explicitly spared by a selective pass. A failed comparison is work done and
  remains a failure. An unread or incomplete check contributes nothing. A repeat press remains visible even when a current
  result is reused. Reading, refreshing and changing views do no work. Show the count beside actual work presses with the
  underlying digests, ordinals and states. Never put fixture inputs, provider answers or credentials in these records.
* Keep a separate history for the path from source to parity and from finding to verified repair. Every attempt needs a
  stable identity and start, even if refused, interrupted or superseded. Preserve the run references and terminal evidence
  separately from the latest usable document. Reload must not turn an unfinished attempt into success. Distinguish missing
  history from zero work. Qualify comparisons by source, environment, revision and scope. Report later regressions and
  reopened repairs. The tile's units are checks and presses. Only independently observed elapsed times support a speed claim.
* Opening a view, pressing a part, a tie or a cell admits no run, starts no job and polls nothing. Only a method run, an invocation
  or a repair admits one, through the existing admission. What the catalogue does not yet publish is drawn as not available yet.

## Implementation

```
live-circuit/circuit/
  verification.html                  the page Explorer's view bar switches to
  sej/
    js/verify.js                     obligations, methods, results and dispositions, pure
    js/verify-reader.js              reads an estate declaration into SEJ by rule
    js/verify-circuit.js             in-place strip and pinned inspection links
    data/verify.json                 rules for a drawn circuit
    data/dispositions.json           claim rules and ranking
  verification/
    js/live.js                       reads and checks the selected inspection
    js/view.js                       the state and the two views: initial, begin, apply, seek, targets, gainOf
    js/attempts.js                   per-device references to starts, admissions and outcomes
    js/camera.js                     the camera over the circuit, the board and the ledger
    verification.css                 the page's styles, under the page's scope
    contracts/                       subject, obligations, providers, receipts, evidence, edits,
                                     rules, acts, scene, surface, look, uses, needs and fit
    data/                            surface, look, fit, glyphs, uses, needs and rules
    scenes.test.mjs  contracts.test.mjs  methods.test.mjs  guard.test.mjs
  shell/data/navigation.json         Verify and Ledger in Explorer's view bar
  web-assets.mjs                     every module and file the page serves
  api-catalogue/data/consumers/verification.json   its needs
docs/verification/design/            the design's inputs, kept for the replay and the local inspection, never served
docs/coverage/formal-verification.json   the coverage map
```

`verify.js` is run by the page and by the catalogue's verifier alike. It holds no verdict: a disposition is what a method's run
gives under the claim rules in `sej/data/dispositions.json`. `verify-reader.js` reads its patterns from
`verification/data/rules.json`, and every form it writes is credited to the rule that wrote it.

The served data is the surface's own: its words, look, fitted boxes, glyph roles, use cases, needs, claim rules and reading
rules. The design's scenes, its subject and its declared obligations, acts, provider models, kernel observations, invocations,
store records, solver receipts, the pickup hold's SEJ and its edits are simulation. Following the product contract's projection
fidelity, they are kept as design evidence in `docs/verification/design/`, which the replay and the local inspection read and
neither client serves. The estate's declaration of `governed-formal-verification` and its delivery evidence are read from the
estate by identity and digest on the live page. The pickup check is the coding agent's capability, and `approve()` is the
Foundry's writing of its Java.

The circuit, the shell, the dock, the splitter, the camera's framing, the layout, the drawing, the lights and the SEJ strip are the
shared engine's (`live-circuit/circuit/sej/` and `live-circuit/circuit/workbench/`). Code in colour is the coding agent's. The page
draws none of them itself. Its four panels are declared in `data/look.json`: the dock (`--fv-dock`), the sidebar's evidence
(`--fv-ev`), the circuit (`--fv-circ`) and the method's board (`--fv-method`). Each is resized by the one splitter, hidden and
brought back, and keeps its size. Every box `verification.css` gives a fixed size is declared in `data/fit.json`.

## Checking the shipped routes and the retained measures

The shared strip opens on the source, world and kernel the board displays. Keep these together when adapting
a new board. Pass only the subject and digest in a link. The two Explorer views must check the pinned reading
before drawing results. An intermediate scenario, unread contract, empty domain or unexecuted example supplies
no success. A new window or reload has no local results.

The commands below use the repository loader. The client check runs the actual web and desktop routes in isolation,
with a retained catalogue read. It blocks writes. The comparison checks use the original and the actual SEJ.

```powershell
node --import ./tools/frontend-kernel/register.mjs tools/verification/clients.mjs
node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/verification/live.test.mjs live-circuit/circuit/sej/verify.test.mjs tools/verification/gain.test.mjs tools/verification/retrospective.test.mjs
node --import ./tools/frontend-kernel/register.mjs tools/verification/retrospective.mjs
```

When refreshing the measurements, run the two complete comparisons first with the same checkout and environment.
The rewrite reads the pinned parser archive. It installs no candidate.

```powershell
node --import ./tools/frontend-kernel/register.mjs tools/verification/gain.mjs --keep
node --import ./tools/frontend-kernel/register.mjs tools/verification/gain.mjs --newest --keep
node --import ./tools/frontend-kernel/register.mjs tools/verification/retrospective.mjs --keep
node --import ./tools/frontend-kernel/register.mjs tools/verification/recheck.mjs --keep
```

Report missing inputs, incomplete writings, failures and differing values separately. The focused comparison
times known cases only. A repaired circuit requires the original failure and a successful verification of the
repair at its revision. For circuit replay this includes saved parent and child fixtures, reloaded in Maintenance
and replayed on a fresh trace under the person's authority.

### Attempt history and paired measurements

In Verify, open **Attempt history on this device**. The web and desktop clients keep separate indexes for
the verified workspace and signed-in identity. The index holds references only. Follow an admitted run in
Run analysis for its actual outcome. Signing out, working before session verification, or losing device
storage can leave gaps. Only the current inspection contributes to Saves. A reload clears the verdict.

Local writing, comparison, proof and repair tools record metadata under
`~/.sfx/verification/YYYY-MM/`. Match each `.start.json` with the `.end.json` of the same ID. Preserve
starts without an end as unresolved. Never infer success from a missing record or a newer writing.
Run `node tools/verification/attempt-log.mjs 2026-12` to check a UTC month. Omitting the month selects
the current one. The report counts starts, open attempts and terminal states without printing subject
names. Missing history and inconsistent pairs produce a nonzero exit.

Use the signed-in staging workspace for the history and repair reads. The history command takes a fixed
cutoff, reads all pages for the five selected commands in the user's scope and reports the availability of
requests and worker attempts separately. Add `--keep` to retain a new compressed metadata snapshot under
`docs/verification/gain/history/`. The comparison commands below leave the original reports intact.

```powershell
node --import ./tools/frontend-kernel/register.mjs --test tools/verification/history.test.mjs live-circuit/circuit/verification/attempts.test.mjs
node --import ./tools/frontend-kernel/register.mjs tools/verification/history.mjs
node --import ./tools/frontend-kernel/register.mjs tools/verification/paired.mjs
node --import ./tools/frontend-kernel/register.mjs tools/verification/repair.mjs
```

For the conversion comparison, require the same first difference and the full ordered recheck in both arms.
For the catalogue comparison, reproduce the earlier refusal, the corrected answer and the rejection of a
changed answer. Treat repetitions of that operation as one repair. Keep local timings separate from
elapsed engineering time and the number of admitted runs. See the [measured scope](../../verification/README.md#measured-work-in-verify-december-20).

## Tests

None types an expected word, value, selector or count. Run them with the SEJ resolver:
`node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/verification/*.test.mjs`.

1. `contracts.test.mjs`: every file registered once and served from `web-assets.mjs`; every document holds its contract; every SEJ
   source and edit holds the shared SEJ contracts.
2. `scenes.test.mjs`: every scene replayed beat by beat against `view.js`; each target a beat names drawn on the screen the state
   before it; the agent's words naming only facts the data gives; each scene ending at its `ends`, with no obligation of its
   capability failing, stale or unrun, and on a saving greater than nothing.
3. `methods.test.mjs`: every obligation of every capability at every state has a disposition from a method's run, never more than
   that method may claim; every fixture reaches the outcome it declares; each act's SEJ edit applies and the obligation it repairs
   holds after it; a result whose covered digest moves is `STALE`; the declaration read by rule leaves no hole.
4. `guard.test.mjs`: no module names as a literal anything the data holds, and every glyph the data names is in the console's sprite.
5. The shared panel and fit checks hold the page's panels and fitted boxes with the shell's.

With `SFX_COVERAGE=formal-verification`, the replay, the contracts test, the capture tool and the stylesheet check write their
evidence. `node --import ./tools/frontend-kernel/register.mjs tools/coverage/coverage.mjs formal-verification` exits 0 only when
every item of the map is evidenced. Its last lines go into the record.

## Checking

Open the local inspection in both apps first. It answers everything from the kept design evidence, holds workspace reads and
blocks outgoing actions. Play `obligations` from Derive to every obligation discharged, then `counterexample` through its loop.

The live verification is the owner's, in both apps against staging, as each method's need is served: derive and discharge the pickup
check, keep a counterexample, decide the estate's own declaration and tie out its delivery, run every kernel, every interleaving and
the records, then land a revision and see only what it covered run again. A disposition stronger than its method may claim, a
fixture that passes by being refused, a result that stays current after what it covers changes, a run admitted by opening a view,
a repair that changes the circuit without an SEJ edit, or a saving that counts anything no run kept is a failure. Mend it where it
arose and run the step again.
