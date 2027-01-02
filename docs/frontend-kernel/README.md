# What the frontend kernel runs and how we checked it

**Adoption record · December 12–13, 2026**

See the [integration register](../integration-status.md) for current results, remaining
files and live acceptance. The dated sections below describe their own revisions.

For a browser project's source files, browser sandbox, reader release procedure
and SVG checks, see [Running a page project](page-project.md).

The console uses SEJ for navigation and replay in both the browser and desktop.
The owner approved the switch to SEJ for replay. The original JavaScript files are in
[retirement](../../live-circuit/circuit/retirement/) so the team can still compare the
two implementations.

**The browser tests and the catalogue checks answer different questions.** In local
browser tests, the converted files behaved like the originals on every example at the
selected revisions. On staging, catalogue generation 57 supplied none of the 25 results
needed to verify the proposed reader. Its only reader case expected a refusal.

To see what the coding agent's `page.js` depends on, and which scenario and contracts each line is bound to,
read its [traceability record](agent-page-traceability-2026-12-28.md) (December 28).
For the decisions its parts can share as SEJ, and the order to make them in, read the
[shared objects proposal](agent-page-shared-objects-2026-12-29.md) (December 29).

To check a file yourself, [open the comparison page](#the-bench). To see why a
successful inspection can leave a question open, [review the provider example](read-by-rule.md#walk-the-recorded-inspection).

## Adoption status

This table follows the integration plan, with the step its revision of December 13 added.
The counts describe that plan and the checks recorded here. For an individual file, use the
[lifecycle guide](../implementation-skills/frontend-kernel/README.md#one-file-at-a-time).

| Step | What happened | Where to check or continue |
| --- | --- | --- |
| 1. Rules for conversion | The [product contract](../sla/product-contract.md), agent notes, [implementation guide](../implementation-skills/frontend-kernel/README.md) and [request](../request-frontend-kernel-backends-2026-12-12.md) describe who writes the SEJ and who approves retirement. | The *Frontend kernel* row of the product contract governs each migration. |
| 2. Run the SEJ | The comparison page ran 14 sources. The browser examples matched at the selected revisions. Both runners passed all 19 fixtures. | [See the comparisons by revision](#browser-parity-and-fixtures). |
| 3. Review a file | Both saved scenes replayed through the Files, file and Kernel screens and the shared agent dock. | Check the published readings in both clients. |
| 4. Read by rule | The team prepared the mapping, dependency, 25 expected cases, activation check and conversation view. | [Verify the provider and reader](#the-converter-on-staging), then regenerate the sources, select revision 3 for navigation, repeat the browser comparison and check both clients. |
| 5. Ask the model | The [one-file conversion](sej-authoring.md#generate-sej-from-one-javascript-file) used a local reader and staging `ask-model`. [Both sequences of model replies](#model-rounds-on-2026-12-13) replayed successfully. | After step 4, use the live dock to convert the clock. Inspect each run and the correction in Run Analysis. |
| 6. Replace the pilots | The console uses 10 clock sources and 4 navigation sources. [Local checks](#the-first-console-import) exercised the callers in Chromium and Electron. | Catalogue activation and the live conversation have their own checks. |
| 7. Owner review | The owner approved the replay change. The wider review remains open. | Show the local proof and obtain the owner's decision on pushing the work. |
| 8. Open a document as a circuit | Every converted file's document opens in the Frontend kernel view, checked by the code the boot uses. [What it shows and what loading found](#a-document-opens-as-a-circuit). | Open Files, then any file in the state *SEJ document*. |
| 9. Convert the remaining files | The plan listed 179 more files after the two pilots. It put page startup first, including exported functions and the address and keep providers. | The [migration tool](../../tools/frontend-kernel/migrate.mjs) checks one file or the inventory in use-case order. |

## The engineer's own language, adopted January 1, 2027

**Adoption record · January 1, 2027.** Kept as each step lands. [Issue 102](https://github.com/BPMSoftwareSolutions/sfx-platform/issues/102)
asks that developers adopt SideFX in the language they know. The design was read once, as the specification, and is written
into this repository's own source. No file here reads, links or pins it. [Work in your own language](own-language.md) is the
current guide.

| Step | What happened | Where to check or continue |
| --- | --- | --- |
| 1. The workspace and its nine scenes | Each scene has one canonical feature, its 82 steps are that feature's scenarios, and each replays from kept evidence with the nine scenes before it. | [Evidence](../coverage/scenario-resolution.evidence.json): 230 of 230 steps hold across the eighteen scenes, and 162 web pictures were taken with no console error and nothing admitted. |
| 2. A project of the engineer's own | New project offers each language. The project is made, opened, typed in, saved and reopened at Project code's own address, with no example in it. This was checked in a browser with the workspace's reads controlled. Nobody has done it signed in yet. | `native-project.test.mjs`, then the owner's walk |
| 3. What must never happen | The checks found two faults, and both are mended. A binding could be written while a finding stood, and a rule could be stored without its approval. Neither was offered on screen. | `native-project.test.mjs` |
| 4. The providers | `native-project-js` is served. The other twelve aren't built or published, so no step that needs one runs in a project of the engineer's own. | [Needs](../request-scenario-resolution-backends-2026-12-21.md) |
| 5. The live walk | Not started. It waits on step 4. | The owner |

The coverage gate is not complete. Its 126 desktop pictures weren't taken: the window they need is 12 points taller
than that Mac leaves between its menu bar and its Dock. With the Dock hidden they can be taken. Two of its rules also fail on scenes that stood before this work. The assembly and rules
panels have no handle on their edge, and a provider that runs on all four kernels is drawn with four wires where the rule
expects one.

## Repository transformation, adopted December 22

**Adoption record · December 22, 2026.** Kept as each step lands.

On December 22 the owner put the engineer's experience upstream of everything
([Scenario-Driven Architecture](../scenario-driven-architecture.md)) and revised the scenario resolution
design around it. An engineer presses five verbs in Project code (Transform, Verify, Publish, Execute and
Debug), and the coding agent does the work behind each. The five scenes are views of one service,
`repository-transformation`, each with one canonical `.feature` file whose scenarios are its steps, and
every consumer downstream of it, the agent and its models included, holds a consumer contract. The design
was read once, as the specification, at its commit of December 22, and is written into this repository's
own source. No file here reads, links or pins it. It supersedes the December 21 adoption below, which is
kept as evidence of what was built, never as precedent.

What it changes from December 21:

- Transform is the engineer's one request. The agent converts, observes, binds, resolves, infers, accounts
  and words in that turn, and nothing is left for the engineer to claim, bind, admit or accept one by one.
  Only a choice no case can decide comes back, once.
- For a behavior no declaration explains, the inference model proposes competing responsibilities, selects
  a default and justifies it with the cases that tell them apart. The resolver confirms it independently,
  and only Publish declares it.
- The drill-down goes from OA6 to OA8. No press reaches a function's own mechanic circuit (OA7).
- Verify runs every case through its kernel, Publish stores the features and circuits in cloud storage by
  digest, Execute runs a published circuit with the application or terminal beside it, and Debug proves a
  reviewed repair on a working revision.
- Any part of a verified circuit opens its original lines at the imported commit.
- The editor holds the imported repository and the executable SEJ project side by side, with the Explorer
  sidebar.

[What Project code does](project-scenarios.md) and [the needs, each with what meets it](../request-scenario-resolution-backends-2026-12-21.md)
are written. The *Repository transformation* row of the [product contract](../sla/product-contract.md) governs.

| Step | What happened | Where to check or continue |
| --- | --- | --- |
| 0. The three plans first | The shared SEJ engine, the coding agent and the frontend kernel plans were adopted under their own plans before December 21, each with its coverage map. | Their open items stay in the [integration register](../integration-status.md). |
| 1. The governing documents | The [governing principle](../scenario-driven-architecture.md) heads `AGENTS.md`. The product contract (its *Frontend kernel* row corrected, the *Repository transformation* row in place of December 21's), the agent notes, [Project code](project-scenarios.md), [OA2 and OA7](../observation-altitudes.md#oa2--circuit-assembly) and the [request](../request-scenario-resolution-backends-2026-12-21.md) say what the plan says. | Documentation only. |
| 2. The contracts and the views, from the kept evidence | All five scenes passed against the [map](../coverage/scenario-resolution.json) with the frontend kernel profiles. The gate checked 70 web and desktop captures. | [Replay the scenes and check the captures](project-scenarios.md#check-the-saved-screens). |
| 3. The agent and its commands | [Test 3](../../tools/frontend-kernel/page/propose.test.mjs) exercises the five turns locally and follows Transform through the project edits and reload. Generation 102 still selects the grouped proposal and lacks the agent. | [The command and its twin](project-scenarios.md#the-agents-proposal) need catalogue declarations, governed model recordings, publication and activation. |
| 4. The scenario reader and the page kernel | Local checks exercise content binding, source ranges, declared calls and parent visits in [run-scenario-circuit](../../live-circuit/circuit/kernel/js/run-scenario-circuit.js). | Verify each with current project reads and evidence. |
| 5. The needs | The selected catalogue and the local work are recorded separately. | [Status by need](../request-scenario-resolution-backends-2026-12-21.md). |
| 6. The live verification | The read-only address walk checks a GitHub import in both clients and the deployed web app. | The owner's five-verb walk still needs the catalogue commands. |
| 7. The owner's local proof | Waits on the steps above. | Then one push, on the owner's word. |

```text
scenario-resolution: 72/72 beats held, 15/15 screens captured, 0 findings
scenario-resolution: complete
```

### Decision 23, adopted later on December 22

**Adoption record · December 22, 2026.** The design answered the
[experience contract audit](experience-contract-audit-2026-12-22.md) the same day. Every contract a consumer names
has its schema, and each scene ends on its own outcome. The design was read once, as the specification, and written
into this repository's own source. No file here reads, links or pins it.

What it changes:

- **One schema per contract.** The 29 contracts the experience names each have one file,
  `agent/frontend/contracts/flow/<id>.schema.json`, in the agent's registry. A versioned contract requires its
  own `contractId`. The rules that matched a name to some other schema (`sej/js/contract-identities.js`) are retired.
- **Each scene ends on its own outcome.** A scene's request is exactly its feature's input, and its statuses are
  exactly its feature's outcomes. A turn hands on its producer's outcome as written, and never sets a `contractId`
  over the producer's.
- **Execute is no agent turn.** The circuit view sends `scenario-run-request.v1` to `run-scenario-circuit`, and
  `agent/js/invocation-join.js` answers `scenario-execution-result.v1`.
- **Debug proposes, then proves.** The repair is `scenario-repair.v1`, proposed and then applied. The outcome is
  `scenario-debug-result.v1`.
- **Ranges are found by content.** A range is `{circuit, content, steps}`. It holds in its own circuit, has moved
  when exactly one other circuit holds it, and is otherwise stale. An operation whose bound range no longer holds says
  it's broken.
- **Evidence answers only its own revision's digest.** Nothing is carried from an earlier revision.
- **Classified values are redacted, never refused.** A value reaches a model only through its `x-redact`, as a
  digest or masked. A secret still refuses.
- **The words are the project's.** Every word of a scenario's label is the project's own, its feature's, or on the
  `plain` list.
- **The flow is checked per scene.** A consumer serves exactly the scenarios whose captions name it. Each provider
  row is of its consumer's kind, and every provider stands on a path from the scene's input to its outcome.
  [Test 6](../../live-circuit/circuit/agent/frontend/resolution-flow.test.mjs) holds every named contract, every
  request and outcome and every record the agent computes to its flow schema.
- **The board's fixture run is retired.** Project code's scenario board no longer runs fixtures in its preview, and
  its driver (`tools/frontend-kernel/page/project-scenarios.mjs`) is retired. Verify runs every case through its kernel.

| Step | What happened | Where to check or continue |
| --- | --- | --- |
| 1. The contracts | The features, the experience contract, the needs, the coverage map and the 29 flow contracts are adopted. The kept evidence holds its digests. | [Settled by decision 23](experience-contract-audit-2026-12-22.md#settled-by-the-designs-decision-23-2026-12-22) |
| 2. The consumers | The agent's turns, the proposal, publication, the scenario runner, the invocation join and the scenario reader are held to fixtures of their consumer contracts. Fifteen never clauses have no fixture yet. The fixtures inject every model's, kernel's and store's answer, so they prove the local code, not the providers. | `tools/frontend-kernel/page/fixtures/consumers/`, and the [traceability matrix](contract-traceability-2026-12-22.md) |
| 3. The page | Transform sends the project's repository and commit, held to its request contract. A project whose import no longer stands has no commit, and the dock says so. No other verb sends a request yet. | [Project code](project-scenarios.md) |
| 4. The catalogue forms | None is published. The propose, publish and reader forms aren't yet in the form their consumer contracts name. The bind, declare and retain commands have no declaration anywhere yet, and the transformation agent isn't bound. | Authoring the three commands is work still to do. Publishing and binding wait on the owner's word. |

The gate replays the design's kept evidence through the views. It proves that the screens draw that evidence, not
that anything produces it. The [traceability matrix](contract-traceability-2026-12-22.md) shows what is produced.

```text
scenario-resolution: 73/73 beats held, 15/15 screens captured, 0 findings
scenario-resolution: complete
```

## Deterministic scenario resolution, adopted December 21

**Adoption record · December 21, 2026.** Superseded on December 22 by the record above; kept as evidence.

After the team's review of Project code, the owner adopted the design that resolves a converted project's
scenarios by rule and opens Project code on its circuit assembly (OA2). Every scenario and declared member
is the ontology's canonical chip (`console-layout.js` `wideView` on `estateGrid`), and every level beneath
it is a drill-down on the chip's own parts. `propose-project-scenarios` runs `resolve-scenario-obligation`
through the kernel, and a model only words labels. The design was read once, as the specification, and
written into this repository's own source. No file here reads, links or pins it.

The review named three deviations that the adopted design addresses. The
[staging comparison](scenario-resolution-audit.md) found all three still present on December 21.

- Project code built its own HTML scenario card. Every scenario becomes the canonical chip.
- The scenario reader fed each operation the one before it. Each operation's dependency becomes what its
  binding declares.
- The proposal asked a model which events belong together, capped at four scenarios each tied to an event
  port. The resolver answers each action at an explicit disposition, and nothing caps the scenarios.

[What Project code does](project-scenarios.md) and [the needs, each with what meets it](../request-scenario-resolution-backends-2026-12-21.md)
are written. The *Deterministic scenario resolution* row of the [product contract](../sla/product-contract.md) governs.

| Step | What happened | Where to check or continue |
| --- | --- | --- |
| 1. The governing documents | The product contract (its *Frontend kernel* row corrected, the *Deterministic scenario resolution* row added), the agent notes, [project scenarios](project-scenarios.md), [OA2](../observation-altitudes.md#oa2--circuit-assembly) and the [request](../request-scenario-resolution-backends-2026-12-21.md) say what the plan says. | Documentation only. |
| 2. The contracts and the views, from the kept evidence | The contracts and resolver fixtures held offline. Project code lost both view addresses. The canonical chip and stylesheet checks failed. | Connect Assembly and Rules to the page and replay through both clients. Tests 1, 2, 4 and 5 remain open. |
| 3. The command | At generation 102 the model still grouped up to four scenarios. | Check derive, resolve, word and answer in the selected proposal and its twin. Test 3 remains open. |
| 4. The scenario reader and the page kernel | The page reader rejected the resolution documents on all 15 project screens. | [Repeat the comparison](scenario-resolution-audit.md#reproduce-the-checks). Check declared calls, content binding, unassigned steps, evidence by digest and parent visits. |
| 5. The needs | The selected catalogue did not list the four requested resolver, declaration, binding and retention capabilities. | Track all 14 needs in the [request](../request-scenario-resolution-backends-2026-12-21.md). |
| 6. The live verification | Read-only inspection reached the existing Event and provider drill-down. No scene was verified end to end. | The owner's walkthrough remains open. |
| 7. The owner's local proof | Waits on the steps above. | Then one push, on the owner's word. |

The December 21 coverage gate counted hooks in the standalone replay. The scene run itself failed.
The [comparison](scenario-resolution-audit.md) records the checkout and the limits of this evidence.

```text
node --import ./tools/frontend-kernel/register.mjs tools/coverage/coverage.mjs scenario-resolution
scenario-resolution: 66/66 beats held, 0/17 screens captured, 89 findings (run 3, capture 80, panel 4, kernels 1, style 1)
scenario-resolution: not complete
```

## What a reviewer saw

### Agent review of the local design example

On December 13, a coding agent used Playwright to open the [review example](read-by-rule-review.html)
in Chromium and operate the controls. The agent visually inspected the screenshots
at two widths, 1,280 pixels in the light theme and 375 pixels in the dark theme.

| What the agent did | What appeared on the screen | What the agent could verify |
| --- | --- | --- |
| Opened the provider inspection | The page showed `READ` and `ABSENT`. The provider was marked **Unverified**. Under **Independent selection**, the agent saw **Evidence missing**. | The page explained that the provider list was missing. Whether the provider existed remained open. |
| Expanded **Trace a file** | The page highlighted the expression on line 58 of the clock and showed `playback-clock-gap` → `next-1`. The wide view put them side by side. The narrow view stacked them. | The agent saw the narrow layout split `?.at` across lines. After the layout adjustment, the operator stayed together in both views. |
| Expanded **Reconcile activation** | The example showed 25 matching local answers and 0 of 25 required matches for generation 57. | The two results were distinguishable on screen. The agent opened a saved example without contacting staging. |

A separate programmatic comparison checked the highlighted expression against the
[retired clock](../../live-circuit/circuit/retirement/playback-clock.js#L58) and the
step against the [installed SEJ](../../live-circuit/circuit/playback-clock.sej.json).
The example displays a translation. The [console replay tests](#the-first-console-import)
exercised the running clock.

### What the earlier replay showed

In a separate browser walkthrough, selecting the drawing effect in navigation highlighted
19 lines. Selecting fallback in the clock highlighted three. Both selections matched
the recorded reading in dark and light themes. The earlier record identifies the
observations but does not say who performed that walkthrough.

The earlier [coverage check](../coverage/README.md) covered the saved replay
in both clients and themes. It includes 23 screens and 98 clean captures. All six panel
checks included restoring the panel's size after a reload. The record counts the
screens the tool captured. It leaves open which ones a reviewer inspected.

## What was run

The two original files under `live-circuit/circuit/` matched the digests recorded when
the reader examined them.

| File | SHA-256 |
| --- | --- |
| `navigation.js` | `a4906fcf06124cf93d609eb24b9192c682c46c8f15a83497b560e2436a877c2e` |
| `playback-clock.js` | `c3d0997c76ccd0cdd0e6f2a7965a7f53797e1f1f6dabb05c3cd3778b6f2a313b` |

Each scene shows selected parts of the SEJ that the writer generated. The replay applies
the saved edits with `applySejEdits` and checks the executable content against the
writer's digest. The writer supplies state, ports, views and the way the original file
was called. The module data records the model's contribution, examples, controls and cases.

| File | Detections | Rule credits | Plain read credits | Model credits | Sources | Fixtures |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Navigation | 102 | 110 | 33 | 14 | 4 | 6 |
| Playback clock | 82 | 215 | 283 | 15 | 10 | 13 |

A detection is a pattern the reader recognized in the code. A credit records who or
what wrote a form in an edit. Plain reads translate simple syntax directly. Of 39
scene beats, 14 include edits computed from the generated SEJ. The writer left no
unresolved code in either pilot.

The reading test counts the forms each edit selected at its writing revision,
including corrections. A form can appear in several edits. Adding up the final
trace alone would miss earlier changes and could count repeated forms twice.
The test also checks the traces from the active catalogue when available.

### Browser parity and fixtures

Browser parity means the original and the SEJ behaved the same way in every example
tested. `tools/frontend-kernel/parity.mjs` compared markup, outputs, timers and faults
at 124 steps in headless Chromium. The first differences showed which rules needed work.

| File | Writing revision | Examples | Steps | What the comparison showed |
| --- | ---: | ---: | ---: | --- |
| Navigation | 1 | 3 | 20 | All three examples first differed at step 2. |
| Navigation | 2 | 3 | 20 | All matched after `entries` preserved declaration order. |
| Navigation | 3 | 3 | 20 | All matched again when the writer regenerated the file. |
| Playback clock | 2 | 2 | 32 | Speed first differed at step 2. Stepping first differed at step 7. |
| Playback clock | 3 | 2 | 32 | All matched after fraction arithmetic preserved browser time. |

When a comparison differs, revise the shared rule, regenerate every file and rerun
the comparison. Keep the generated SEJ intact.

The saved scenes select navigation revision 2 (`8e4094c6…`) and clock revision 3
(`aa31e7e1…`). Navigation revision 3 (`7fe6c3a4…`) has a separate result.
`kernel/manifest.json` identifies each pilot candidate by digest, call boundary,
original file and browser comparison. Each installed SEJ document carries its own
references. The loader stops if a source changes or proof is missing.

Both `fixtureRun` and the shared engine's `fixtureRunOf` ran all 19 fixtures. Each
reached its declared outcome. Together they covered every outcome in the two files.
The interpreter now completes all the port calls a turn started before it returns.
Queued callers await `raise`. The clock uses `raiseSync` in the same interpreter.

These results establish which examples matched and which outcomes the fixtures reached.
Approval to replace a file is a separate decision.

### Catalogue evidence

On December 12, staging returned catalogue generation 57. The following records
identify what the agent could check.

| Record | What it showed |
| --- | --- |
| Active catalogue | `sha256:e0e3763fa0ee1dbadfe635b92c2c2cce2adc3e4a87d2cc68ce3a8ac0668b9040` |
| `read-code-into-circuit` declaration | `sha256:332ada52ed0c7cb73fdc6dd1642bbe401ea3bebd1539c9550f5f6b71cfa4daae` listed one fixture. |
| Reader run `1775cdaf-0440-aceb-896b-5157d2f7c894` | `READ` returned program constructs and calls. The answer lacked the generated SEJ by revision and the trace of who wrote each form. |
| Activation run `5c49695e-2adb-9b63-8e1f-13fb2177c85d` | On web release `599d4d7` the [consumer](../../live-circuit/circuit/api-catalogue/data/consumers/frontend-kernel.json) and the verifier found **0 of 25** required matches. The one reader case expected `AGENT_CODE_INVALID`, a refusal. |

**What happened in the catalogue UI.** On web release `93a411c`, the Consumers file
picker accepted all 25 fixtures. After the parser file changed and the authority and
observation digests were refreshed, the reviewer staged the 25 cases again on `e43407f`.
The Changes view showed one local edit to the fixtures of `read-code-into-circuit`
and no refusal. The reviewer saw the draft. There was no publication or activation.
Publishing the fixtures alone would still use the old reader.

The [catalogue guide](../implementation-skills/frontend-kernel/README.md#catalogue-preparation-and-admission)
explains how to regenerate the list and stage it again.

### Step 4 preparation

The [`read-by-rule` design](read-by-rule.md) describes how a reviewer could trace one
file from the parser to the generated SEJ. The [original request](../request-frontend-kernel-backends-2026-12-12.md)
assigns the reading rules to the estate and API catalogue. The platform owns the
remaining frontend work.

#### Which rules and files did the team use?

- **Rules.** In [declaration run `6f9ae005-6f14-a461-5f96-82efd5cc30fc`](design/node-syntax-mappings.v1.r2.json),
  `read-declaration` returned revision 2 of `node-syntax-mappings.v1`. The selected digest
  was `sha256:d1306432667dc1e57f4c92afddcdc8916b9742d4d91d211f35a16d6818b86b9d`.
  The proposed revision preserves the TypeScript mappings. It adds frontend detection,
  plain reads, call boundaries, three writing revisions and the model's question contract.
  Hashing the canonical JSON lets us compare proposals. Only the definition read back
  from the estate establishes which digest the estate selected.
- **Parser.** The [dependency proposal](design/acorn-v1.json) specifies Acorn 8.19.2.
  The archive's SHA-512 matched the [registry record](https://registry.npmjs.org/acorn/8.19.2).
  The program checks the SHA-256 digests of the archive and `package/dist/acorn.js`
  in memory. The UMD file lets Node run a fixed script and pass the JavaScript under
  review to Acorn as data. Neither client loads that program.
- **Files.** The 20 original inputs match Git revision `c9659083b4293666e7102d267c125a095b7d37e0`.
  By the time of the comparison, `console-blocks.js`, `console-data.js` and
  `console-documents.js` had changed in the checkout. The [preparation tool](../../tools/frontend-kernel/catalogue.mjs)
  checks the original byte count and digest before creating each attachment.

The 25 cases include 20 default reads and five requests for specific writing revisions.
The default reads for both pilots include the generated SEJ. The consumer lists each
file and revision and compares the digests of the complete inputs and answers against
the activation results. It carries neither the files nor the expected answers.

#### Local qualification of the reader

The local test called the generated [Node program](../../tools/frontend-kernel/parser/declaration.mjs)
directly, using the unchanged Node provider resolver at
`d7727c36dab2a2fb961868c225432981bf6f2bef`. It supplied the original bytes and
proposed mapping in memory, outside the browser and desktop. The program combines
Acorn with the [detector](reading/detect.js), [writer](writing/lower.js) and
[answer code](parser/answer.js).

| What the test checked | What it observed |
| --- | --- |
| Complete answers | All 25 matched, including after the mapping was put into canonical order. |
| Optional source text | All 20 returned files matched the original digests. |
| Invalid inputs | The program rejected a changed artifact digest, an undeclared revision and a model reply that supplied steps. |

The [local record](parser/local-qualification.json) keeps digests and counts. This test
did not execute the SQL, register a provider, cross a language boundary or activate a
catalogue generation.

The comparisons exposed two defects. The writer missed a recursive call inside a
nested listener. It now follows calls across those closures while looking for local
bindings only in their own scope. Names and credits also depended on JSON property
order. The templates now visit operands in expression order, including the receiver
before the callback binding. With those fixes the candidate reproduced all three
writing revisions.

#### The converter on staging

For the current declaration and a retained run, see the
[December 16 parser check](#parser-check-on-december-16-2026).

On December 13 we read every provider the estate holds: 224, complete and not cut short. `frontend-parser-v1`
wasn't one of them, and known providers such as `cpython-statistics-v1` were. So its absence was real, and it was
declared by the route the [authoring SLA](../sla/authoring-sla.md) admits for a missing dependency: its dependency,
port, provider, label and binding, each through `apply-declared-change`. The catalogue check
`authors-through-estate-writers` is about a catalogue command that calls an estate writer. It does not cover
declaring a provider.

The program was declared twice that day. The second version also follows a file's links and writes whole modules.
It answers all 25 pinned cases exactly as the first one does.

**Still open.** The 25 cases are not yet observations in an active generation. That needs the stored authority and
the revised `read-declaration` and `read-code-into-circuit`, as [the order of work](read-by-rule.md#order-of-work-in-the-catalogue) says.

### Model rounds on 2026-12-13

The CLI sent the questions to staging through the signed-in user's `ask-model`
operation. The JavaScript and the reader stayed local. The
[read-only replay commands](sej-authoring.md#verify-model-runs) list the runs in order.
Each replay checked the question digest, the receipt and the IDs of the preceding runs.

| File | Writing revision | What the agent received and checked |
| --- | ---: | --- |
| `circuit/experience-fill.js` | 22 | The first reply was invalid JSON. The agent sent back the failed `contract` check. Two matching valid replies produced one source. The replacement matched 15 recorded calls, and the fixture passed through both runners. |
| `circuit/playback-clock.js` | 3 | Two matching replies supplied feature descriptions for 10 sources. Names, input types and checks for crashes were already established. The executable digest matched the installed file. All 13 fixtures passed through both runners. |

Two earlier clock replies omitted the closing brace of the outer object. The agent
rejected both. For an already verified translation, the question now lists the two
empty arrays before the nested feature description. The agent validates every reply,
even after a successful HTTP request, and never repairs the model's JSON.

The CLI runs establish what the model returned. The live dock still needs a conversation
that uses the selected mapping. Only a local test checked that the agent rejects a model
attempt to write an executable form. The live review should show the rejected reply,
the failed check and the next question in Run Analysis.

## How the console uses the converted files

### The first console import

The owner approved using SEJ for replay and keeping the original clock for comparison.
Both clients share [the caller](../../live-circuit/circuit/circuit-runtime.js), which
uses revision 3 of `playback-clock.js`. The comparison page can load the retired clock.
The console never falls back to it.

**What the browser test did.** `node tools/frontend-kernel/replay.mjs` drove the
console in Chromium and ran the original clock outside the page. It paused, stepped,
sought forward and back, changed speed, resumed, checked a timer tick and went to the
end. At each action it compared playback state, including position, rate and the
receipts processed so far. The page requested one clock document containing ten
sources. It made no request for the retired implementation.

| Retained run | Frames | Receipts | Actions matched |
| --- | ---: | ---: | ---: |
| Replay timing fidelity | 1,898 | 1,875 | 8 of 8 |
| UI landing acceptance | 626 | 613 | 8 of 8 |

The Electron test used the console's run strip to check continuous motion, pause,
step, seek and return to live. These were local client checks. They establish no
deployment or catalogue activation.

**What the code checks covered.** The replacement matched the original across 32
actions in two examples, including callbacks, timer cancellation, errors and the
getter. Separate checks covered silent rate restoration, immediate reads after a
step, resetting before applying receipts, invalid numbers and isolation between clocks.

[Boot](../../live-circuit/circuit/kernel/js/boot.js) checks the sources, call boundary,
browser result, kernel and host code, and provider profiles before constructing the
[stand-in](../../live-circuit/circuit/kernel/js/stand-in.js). The stand-in gives existing
callers the same interface. Each clock keeps only offsets and frame indexes in its own
state. The console keeps the 4 MB capture and applies the original records by index.
The kernel discards intermediate steps when a turn finishes on this path.

At the port, non-finite numbers become JSON null so the source can select its declared
failure. The clock's call boundary recognizes one trailing callback. A method with
several callbacks would need the writer to map their parameters in order.

### Navigation and file retirement

The console uses four navigation sources at revision 2. The full detail view mounts in
a page region. The inspector uses the same view's top-level `nav` element through
`embody`, supplying only the navigation data and the selected ID. This preserves the
old `relatedLinks` behavior without duplicating the link logic. The original view in
retirement still resolves its relative import of `dom.js` to the active helper shared
with other callers.

`node tools/frontend-kernel/navigation.mjs` compared 20 detail actions, 157 standalone
calls and 418 clicked link targets with the original. A separate page loaded only
the SEJ implementation. Its three complete details and 34 inspector panels matched,
and the page made no request to the retirement folder.

Navigation also matched in browser tests at revision 3. The console still uses revision 2
pending the catalogue check. The [clock](../../live-circuit/circuit/playback-clock.sej.json)
and [navigation](../../live-circuit/circuit/navigation.sej.json) documents carry the
approved caller bindings and proof. The evidence here covers the exports those two
pilots use in the console. Each additional module needs its own caller checks.

### Migration invariant

A migration adds one adjacent SEJ document with its `$schema` reference and proof.
It moves the JavaScript unchanged to the same relative path under `retirement/`.
Callers, tests, asset maps, manifests and documentation stay untouched. If the loader
or writer needs a change, qualify that shared work separately.

Both clients use the shared asset map to resolve the original JavaScript address to
the named exports in the SEJ document. The loader creates the import connections in
memory. It verifies the document, sources, original file, browser result, kernel and
providers before use.

The [SEJ authoring guide](sej-authoring.md) covers the [repository schema](../../.sej.schema.json).
Migration tests rehearse each move in a temporary Git tree with the original and its
real caller. `node tools/frontend-kernel/migrate.mjs diff <file> <base>` compares the
whole change with the tree just before that move. Rechecks write to ignored artifacts.
The earlier separate receipts and approval list remain historical records.

## A document opens as a circuit

In the browser and desktop, open **Coding agent** and select **Frontend kernel** in the
conversation header. The link keeps the open conversation. From **Files** you can

- choose **A view becomes SEJ** for Navigation or **Time becomes SEJ** for Playback clock.
  Under **Try it**, use one control and compare the original and SEJ side by side.
- choose **Open an SEJ document** to find a converted file across all folders, or open
  its name in the folder table. Each document also has an address such as
  [workbench/js/graph-of](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=doc&doc=workbench/js/graph-of).
- follow **Read by rule** to compare the selected case with the active catalogue's
  activation receipt. Check the generation, case, request and answer. A missing
  observation leaves the case unverified. Reproducing an expected refusal does
  not establish that a command can perform the requested work.

The comparison pages use the registered files and retained parity examples. Detection
counts require a verified reading for the current conversation. **Not read yet** leaves
the count unknown. Saved design scenes run in the test suite only.

| On the screen | Where it comes from |
| --- | --- |
| Check the source on its circuit | Select a fixture to run it through `node-page`. Select a numbered comparison to see Expected and Observed on the circuit. The heading distinguishes a match, a difference, a waiting check and an expected failure. |
| Checked as it loads | Seven checks, each worked out again in the page: seal, boundary, sources, parity, original, approved and schema. `boot.js` works them out with the same code (`kernel/js/loads.js`). |
| The module | Its kind, a button for each port and each view, the files that call it and what proved it. |
| The circuit | A part pressed shows its SEJ, its spec and who wrote it, and lights the lines it was read from in the original. |
| Ask agent to create fixtures | The circuit’s steps and the function’s own lines go to `ask-model`. The draft is added to the picker for you to run. See [below](#a-fixture-for-a-converted-circuit). |
| Verification evidence | The writer, parity examples and fixtures. A fixture with inputs kept by reference shows its expected outcome and says that no fixture ran locally. |

#### A fixture for a converted circuit

A circuit written by **Convert to SEJ** stands only in the page until it is kept. Through December 14, 2026,
**Ask agent to create fixtures** sent the Coding agent the circuit's name alone, so the agent found nothing and
saved the request. Even a correct fixture could not run, because a page controller's steps were held to the
request contract of a view. Both are fixed in the shared engine's `sej/js/fixture-author.js`, which every board
now uses (see [Asking the agent for a fixture, on every board](../maintenance/README.md#asking-the-agent-for-a-fixture-on-every-board-2026-12-14)):

- **What the agent decides.** It is given the circuit's steps and the function's numbered lines. It chooses an
  input, says what the page holds where a step asks for it, and reads off the code what the function returns.
- **What the page decides.** A value a step keeps, an object it makes and a field it wrote follow from the step
  itself, as `kernel/js/controller.js` answers them. If a function called since then may have changed one, the
  agent's answer stands. The page also puts each answer in its host's form. `createCircuitRuntime` has 73 host
  steps and asks the agent about six.
- **How a draft is checked before it is added.** The page runs it on its own answers and asks again, at most five
  times in all, naming every step with no answer or the step that cannot take what it was given. The agent is
  never told what the circuit answered, so a fixture that holds is a comparison and not an echo.
- **What it proves.** The circuit does what the agent read in the code, with the page's answers mocked. It is not
  parity with the file, which still needs observed calls.

**From December 14, 2026, the structure comes first.** Before the agent is asked, the page works the fixture out from the
circuit itself (`sej/js/from-structure.js fromWritten`). The page's own rules answer what they decide. Every other call
gives what later steps read of it. An operator's refusal names the kind of value it needed. All 99 circuits of
`circuit-runtime.js` reach a success this way and verify, and no model is asked. The agent is asked only where the
structure reaches no success, for example an input that must be a date. See
[Worked out from the circuit before any model is asked](../maintenance/README.md#worked-out-from-the-circuit-before-any-model-is-asked).

In the desktop app on December 14, 2026, the agent's drafts for six circuits of `circuit-runtime.js`, the first of
them `createCircuitRuntime`, and for the first circuits of `nested-execution.js` and `execution-cursor.js` ran to
**Verified**. Each took 5 to 13 seconds.

**What the agent saw on December 13, 2026.** In dark mode in Chrome on staging release
`b9b037c`, the agent opened [Coding agent](https://sidefx-web-staging.azurewebsites.net/circuit/agent)
and followed the new link to 24 documents among 181 files. On Footer revision 4,
`OPEN_DONE` took the display from seven matches and one waiting to eight matches.
Navigation revision 2 labeled `NOT_DRAWN` an expected failure even when all seven
comparisons matched. On Playback clock revision 3 the agent selected **Four times faster**
and **Step a frame**. Both panes showed 4× and frame 1 of 19. In the catalogue,
generation 57 showed zero of 25 cases matched, including no observation for
`workspace-reads.js`. These checks did not establish that the reader is ready.

**Earlier document checks.** All 24 documents standing in the build load with their seven checks holding. Every
fixture that carries its inputs runs in the page to the outcome it declares, the page scripts'
included, and no tie differs on any source. The slowest document takes 0.3 seconds to check. In
Chromium, at 1,600 pixels and 390 pixels and in both themes, the console stayed clean, a resized
panel kept its size after a reload, and opening a document admitted no run.

**Where the schema is held.** Holding all 24 documents to `.sej.schema.json` takes most of a second.
The asset resolver does it once, before it gives a document its seal, and the boot runs nothing
without one. No page load pays for it. Each packager records what it held, by digest, so a packaged
app starts in 0.2 seconds and still refuses a document that changed since.

**What differs from the design, and why.**

- *The pilots' writing stayed as it was.* On December 13 the design's own writer began naming steps
  in kebab case, which gives its two pilot files new digests. The plan asks no such change here, so
  the revised scenes play over the edits kept at the earlier revision. Each beat lands the same parts.
- *A name of the file's own never stops a board.* The design opens two documents and refuses a source
  whose input or step shares a name with a board's record. The platform opens every document, so the
  board's names win instead.
- *The tie open keeps clear of the circuit.* The design draws it in a band of one height, where long
  digests covered the circuit. Here the band grows to hold them.
- *On a phone the board stacks*, and the open file's name scrolls in its own bar. Before this change
  that name stretched the file page past the screen.

**The coverage gate**, on December 13, from the state the checks above describe:

```
frontend-kernel/navigation: 21/21 beats held, 4/4 screens captured
frontend-kernel/playback-clock: 18/18 beats held, 4/4 screens captured
frontend-kernel/load: 15/15 beats held, 5/5 screens captured
screens of no scene: 10/10 captured
frontend-kernel: 54/54 beats held, 23/23 screens captured, 0 findings
frontend-kernel: complete
```

**On staging**, at release `93d1796`, both documents the scene opens loaded with their seven checks
holding, and both footer fixtures ran to their outcomes with every tie holding. Files took about 5
seconds to open there, cached or not: the page asks for nearly 300 files each time.

### Convert a file from the list

Every JavaScript file in **Files** that is still code has a **Convert to SEJ** button, and opens to show its code.
The app sends the file with the files it links to. The catalogue command `parse-frontend-syntax` measures each one,
reads them as data by the rules it declares, and writes the SEJ. The page then shows each source on its circuit, who
wrote every part, and every place the rules left as code, grouped by kind. Pressing a kind marks its lines. A linked file
in the inventory opens from its missing imports. Even a reading with no sources leaves line inspection and retry available.
The original file stays in place. Only a press on **Convert to SEJ** or **Convert again** starts this work.

**What the schema decides.** Convert checks each draft and linked source with the `source` profile of
[.sej.schema.json](../../.sej.schema.json), using the same validator that loads installed files. It checks operator
operands, unique names and named calls before any model request and again after typing. The validator is loaded
once and the schema digest is part of the reuse check. Full document and candidate checks belong to migration.
The [shared source schema](../../live-circuit/circuit/sej/contracts/sej-source.schema.json) also governs the agent's
feature-spec authoring flow. A declared input type or schema closes that
question. The SEJ schema accepts a string label for a type. The
[turn contract](../../live-circuit/circuit/agent/frontend/contracts/frontend-turn.schema.json) narrows the labels
to the six accepted by the writer. The engine's `takesOf` checks what the resulting circuit takes as input.
Schema validation cannot determine whether an unsupported call has the right behavior.

**What TypeSafe does.** The first reading supplies the circuits and their source locations. While those are available to
inspect, the client can ask the catalogue's `ask-system-one` for missing input types. There is one batch per reading,
up to 24 questions and 16,000 source characters. Each question offers the six input types the reader accepts and an
explicit unknown. The model sees the credited source excerpts and adjacent comments. Examples, observed values and
unresolved code listings stay out of the question. A private excerpt stops the batch. A refusal, unknown or failed
check leaves the affected inputs as written by rule. No general model is used as a fallback.

The client asks the same reader revision to apply the proposed types and checks the returned writing, including the
entire trace. Only the requested type annotations and their credits may change. This checks the scope of a suggestion.
Only a run can check behavior. **Convert again** reads the active rules and reuses the last checked suggestions in
memory when the file, links, mapping authority, policy and writing still match. Run links open the underlying evidence.
The separate feature-spec authoring and approval workflow keeps its own model contract.

**When an export is incomplete.** Proposed revision 29 reads closed local arrow expressions in the same pass if no export
could be written. They get source locations and traces without becoming ports. For older readings the client can ask
the reader about top-level functions it found without effects, by appending an export list to a temporary in-memory
copy. The second copy has its own digest and no linked attachments. Only self-contained expression sources are shown.
Neither path counts local functions as completed exports or removes gaps in the original.

**Controller check, December 13.** Staging run `b80ec9ea-cffa-c63f-69b2-179d2b278dc1` read `circuit/circuit-runtime.js`
with revision 27. Its one export returned a stateful controller. It left 55 calls, 20 imports from 12 modules, two
constructors, two try statements and an async function unresolved. The independent reading recovered `glyphsOf`.
System One run `9c90b00e-2905-a952-1ece-78e2cb9a5bea` chose object for `slide`, and reader run
`292bd631-705e-8323-bfc7-f2c2a6e46a78` credited only that type. Four retained slides matched through `node-page`.
The local revision 29 proposal also read `endOf` with a restricted `findLast` rule. System One run
`db0c323a-3c6f-9360-bfd2-9177a44cad84` answered both questions in a single batch. Revision 29 left 79 gaps.

**Controller proposal, revision 30.** The active catalogue read at generation 63 selected revision 28.
The [proposed rule](writing/controller.js) recognizes a factory returning methods with shared state. It gives the
factory, functions, methods and callbacks individual ports. It records each named import against the measured file
that exports it. A missing module, undeclared operation or unsupported statement keeps the ordinary reader's gaps.
Convert checks the app, exported shape and trace with the corresponding definitions in the SEJ schema, and checks
that the ports cover the sources and that the binding digests match the attachments. A callback contributes its own
lines to the type review. System One run `4a628fe2-5a40-1ebd-067f-655dbe397484` supplied 13 types in 24 questions
and left 11 open. Another 57 inputs fell outside that batch. No choice supplied an executable form.

The [controller check](../../tools/frontend-kernel/writing/controller.test.mjs) reads the controller with its links,
then loads the original and generated ports in separate pages. The [qualification adapter](../../live-circuit/circuit/kernel/js/controller.js)
keeps references inside the page and lets `node-page` run the sources. The page still supplies 21 imports from
12 modules. A suspended port resumes with its earlier provider answers so a cancellation cannot repeat a side effect.
Both capture sets together reach 99 ports. Replaying observed calls through both fixture paths checks 99 returns
and two rejections. The rejections are negative checks. The controller remains in JavaScript pending catalogue
activation, qualification of the shared installation boundary and approval of the migration.

**Whole modules, revision 31** (served by catalogue generation 68@4d18be7d, activated December 14 by run 9ab0269b). Some
modules have no complete export the plain rules can write. Two examples:
- `console-data.js` exports a `Map` its top-level statements fill;
- `console-blocks.js` has callbacks that change locals outside them.

Revision 31 reads such a module whole:
- Its top-level statements become one port, `initialize`, which runs once as the module loads.
- Each export becomes a port. Named imports bind to the measured files that export them.
- Locals that a callback or loop body changes are held in cells.
- Patterns are read by key and by place, and loops become ports.
- The page applies operators as the language does.

The [page adapter](../../live-circuit/circuit/kernel/js/controller.js) runs the initializer and hands each export to
its importers, so a `Map` stays a `Map`. It refuses `eval`, `Function`, a timer given text, `on*` attributes and every
HTML setter. Every step is credited to a rule ([module-controller.test.mjs](../../tools/frontend-kernel/writing/module-controller.test.mjs)).
In Chromium, 1,546 calls answered and drew the same as the JavaScript.

Convert to SEJ, pressed in both apps against staging, said:
- `console-data.js`: "Converted whole: 1 of 1 functions, nothing left as code", with 25 circuits;
- `console-blocks.js`: "11 of 11", with 49 circuits.

Each of the 74 boards' Fixtures ran on `node-page` and verified RETURNED, in the desktop and on sidefx-web-staging.
Every fixture was worked out from its circuit's structure, with no model asked, except one web board. That board,
`child`, asked the agent because the search's 1.5 s clock had run out before its first try. The search now always makes
its first 16 tries, and the clock bounds only the tries after them. The same circuit therefore gets the same fixture,
however busy the page is.

**Kept conversions** (catalogue generation 70@252035da, activated December 14 by run bf9a8e02). A conversion
lasts beyond the page. When Convert to SEJ finishes, the page keeps what it drew. When the file opens again, in either
app or on another device, the page reads it back and draws it: "The conversion you kept 2026-12-14 21:16 UTC. Convert
again to read the file as it is now." Nothing about this is a run the page admits:
- `keep-sej-conversion` is `POST /sej-conversions`, sent once a conversion finishes. Its body is the file's path and
  the document, gzip-compressed, in base64.
- `read-sej-conversion` is `GET /sej-conversions?path=`, asked when a file's screen opens. It answers the kept document,
  or `kept: null`.

Both are routes, so each runs as the caller and in the C# language, as every route does. The host binds the caller's
principal (`$caller.principalId`), and the page never sends one. Each person's file has one object in the platform's
bucket, `gs://sidefx-514513-sfx-staging-sej`, named `conversions/<principalId>/<path>.json.gz`. Each keep replaces it,
and the bucket's versioning keeps the replaced copy. Before anything is sent, each command's first step refuses:
- a missing or malformed principal;
- a path that is not segments of `[A-Za-z0-9._@-]`, that has a `.` or `..` segment, or that is longer than 400 characters;
- content over 8 MiB.

The workspace adapter and both apps forward only this POST body besides a run's admission.

The bytes go through two providers declared in the estate, `sej-object-put-v1` and `sej-object-get-v1`. Each is a
program of the language's own types (`System.Net.Http`), run by the kernel's declared-provider runner, and nothing was
added to the kernel or its image ([objects.mjs](../../tools/frontend-kernel/keeping/objects.mjs)). Each program asks
the metadata server for the kernel's workload-identity token inside the call, and sends it only to
`storage.googleapis.com`: every address is a literal of the program followed by the bucket and a name. The programs
answer the status Cloud Storage gave and, for a read, the bytes. The token never appears in an answer or in a run's
evidence. In the bucket, that identity holds `roles/storage.objectUser`, which lets it replace an object, and nothing
outside the bucket.

The estate chains committed both providers:

| Provider | Dependency | Port | Provider | Label | Runner binding |
| --- | --- | --- | --- | --- | --- |
| `sej-object-put-v1`, `sha256:55218669…` | `5f9d88b7` | `9fc999c1` | `5c8e853a` | `a06c41b0` | `ae94d524` |
| `sej-object-get-v1`, `sha256:7a911b2d…` | `ff1a9886` | `c4ccad12` | `aa4cd892` | `ab4d28e9` | `329ff74a` |

Before the chains ran, both programs ran through a copy of the kernel's own C# runner, `DeclaredProviderResolver`,
unchanged, against a stub of the metadata server and Cloud Storage. They kept, replaced and read back the gzip bytes
exactly. A name holding nothing answered 404, and content that is not base64 bound no constructor, so nothing was sent.
The commands were declared, and the run-era `keep-frontend-conversion` and `read-frontend-conversions` retired, in
the web app's API catalogue. Its two fixtures prove a success. The keep fixture keeps a real rules revision 31
conversion of `sej/js/model.js` under the zero principal. The read fixture reads it back byte for byte. The keep runs
first, because activation runs fixtures in catalogue order.

The first design kept each conversion as a run, through two Node providers, and failed on staging. A run's input
carries no principal, so the name could not be the person's. Routes run only in C#, so the read could not reach a
Node provider. Those providers stay declared in the estate, and no command names them.

In the desktop, Convert to SEJ on `console-data.js` said "Kept 2026-12-14 21:16 UTC" and named
`conversions/565de6d4-…/console-data.js.json.gz`. A fresh launch then opened the file with its 25 circuits and
nothing converted again. [keeping.test.mjs](../../tools/frontend-kernel/keeping/keeping.test.mjs) holds both commands'
steps, refusals and answers, and what the programs may reach and answer.

**What the rules reach today.** On December 13 all 157 remaining files were read without an error. Two convert whole, and
281 of their 1,097 functions do. Most of what is left is calls, and most of those are to a function in another file that
still holds something left as code. Two revisions changed only how files link, and took the places left from 10,226 to
7,691. Revision 25 links each function by itself, whatever else its file still holds. Revision 26 links through files that
link to each other: `icon`, which 23 files call in 369 places, had been converted all along and was passed over.

**How we checked what they write.** We ran the repository's tests on the original files and recorded each call to a
function the rules had written whole, then replayed the calls through the SEJ. Of 3,549 calls to 57 functions, five
functions answered wrongly. Each came from a general fault, and [rules revision 23](writing/values.js) corrects them:

| What the code does | What the rules wrote | Now |
| --- | --- | --- |
| `id + '.'` | A number addition, because the kind of `id` isn't shown | Joins when either side is text |
| `if (list)` on an empty list | False, as SEJ counts it | True, as JavaScript counts it |
| `s.conv?.turns.at(-1)` with no `conv` | Looked for a list that isn't there | Stops where the code stops |
| `profiles?.[id]` with no `id` | Refused the missing key | Finds nothing |
| A callback that fills a list declared outside it | Lost the list without saying so | Stays code, and is listed |

All 3,546 calls to the 56 functions still written now match. No test calls the other converted functions, so they
are unproven. [These tests](../../tools/frontend-kernel/writing/linked.test.mjs) hold each case.

### A project of new code reads as circuits

The design's next screen is an IDE: a project's JavaScript on one side, its circuit on the other, redrawn as the code
changes. Its first project, *Stock lookup*, is two files that keep state, draw a panel and ask a store's inventory.
Rules revision 24 reads it. A class is its own machine: each method is a port on the state it keeps, and the method
that draws is its view. A file beside it is read in place, each line credited to its own file. A call of a package's
operation is a step that requires the provider the project names for it, or stays marked at its line where none is named.

On December 13 we put each of the scene's four drafts through these rules, with nothing left as code, and ran the
fixtures the project has at that point through the frontend kernel:

| Draft | Twelve units | No units | Lookup unavailable | The last one | What it can reach |
| --- | --- | --- | --- | --- | --- |
| As the agent first writes it | 12 available | 0 available | **0 available**, where you asked for no answer | | Reads the inventory |
| After the fix | 12 available | 0 available | No answer from the store. Try again. | | Reads the inventory |
| With the words for the last one | 12 available | 0 available | No answer from the store. Try again. | | **Also reserves a unit** |
| With the reservation taken out | 12 available | 0 available | No answer from the store. Try again. | 1 available, the last one | Reads the inventory |

Each draft was read in about a tenth of a second. This was run here, not in a client: the IDE's screen isn't built yet.

### The project IDE, from the kept evidence

**Record of December 13–14, 2026. The editor it describes was removed on December 29, 2026.** Project code opens
every project in its workspace, and where one can't be opened it says why
([workspace-unopened](../../live-circuit/circuit/agent/frontend/data/interface/work-in-project.v1.feature)). The files
named below without a link, `ide-evidence.mjs`, `kernel/preview.html`, `kernel/js/embodied.js` and
`preview.test.mjs` among them, were removed with it. Its two scenes and their evidence stay kept in the
[coverage map](../coverage/frontend-kernel.json), and no replay claims the app draws them.

Decision 15 of the plan, at design revision `ae360ff6`. Project is the view's screen at
`/circuit/agent?frontend=project&project=<id>`: a project's files and source, its circuit on the board, its running UI and
the pane of checks, each leading to the other two, with the agent in the shell's dock. [`agent/js/ide.js`](../../live-circuit/circuit/agent/js/ide.js)
is the design's `js/ide.js`, and [`agent/js/project.js`](../../live-circuit/circuit/agent/js/project.js) its `js/project.js`
without the design's reader: a draft's circuits are what the reading answered for exactly its files, kept by their digest.

**Where the readings come from.** `tools/frontend-kernel/ide-evidence.mjs` takes the design's two
projects and scenes once, plays both scenes through the view's own step, draws every screen, and has every draft a screen asks
for read by the program `parse-frontend-syntax` runs. That took rules revision 27: a project's entry that fills its first
parameter reads as a view with the files beside it in place; every form names its file, span and the press it was written for;
every import is listed with what it brings; and a value's step is named in kebab case, as the design's are. Both scenes reach 11
drafts, and every one reads whole.

**What the replay shows** (`agent/frontend/scenes.test.mjs`, 12 tests):

| Scene | Beats | Ends at | Fixtures | Found |
| --- | ---: | --- | --- | --- |
| `stock`, Ask for it, see it run | 22 | Revision 4, the receipt covering the draft | 4 of 4 end where they should | nothing; *Only reads* holds |
| `click`, Click it, trace the click | 14 | Revision 13 | 3 of 3 end where they should | nothing |

Every beat is played on a clean screen, and after each one the view draws exactly what it offers. Every fixture also runs through
`kernel/js/kernel.js` itself to the same state and the same page. A press traced to what it drew opens at one line, and each of
the four views given the whole screen leaves the others out of reach and comes back as it was.

**The preview's frame** (December 13). A revision runs in `kernel/preview.html`,
a sandboxed frame the page keeps over the preview pane. The page posts the revision's app and sources, each provider's profile,
the fixture's answers and the presses made (`ide.js` `previewRun`). The frame runs them on `node-page` (`createKernel`) and draws
what the run drew with the kernel's own drawer (`kernel/js/embodied.js`),
the same one the IDE's pane uses. A press is the browser's own. Its default is prevented, and only its target (`ui:<name>`) goes
back to the page. `preview.test.mjs` (Test 10, 5 tests) holds
this over every view tree the kept runs draw: no excluded element or attribute is drawn, a link goes nowhere, the frame reaches
no module the kernel doesn't, and no line of a project's code reaches it.

**Project, live** (December 13, in both apps). Project is a view of Frontend kernel. With no project chosen it lists the
person's coding agent projects (`list-agent-conversations`), and each opens at its address. A project's draft is what it holds,
plus every `edit` line of its conversations folded over that in order:
- What it holds is the repository its record names, read from that run's output.
- What it declares about itself (entry, intent, operations, examples, fixtures, live grant) is its own `project.json` among its
  files. Each member is held to the project contract.

Opening admits nothing. Project reads its files as they stand (`read-agent-project`, catalogue generation 67) and no earlier
version of one. New project opens as soon as its run is admitted. Files are written in the editor, added from this device or
dropped in; each change stays on this device until the project's conversation keeps it, and all that was written is kept in
one run (`send-agent-message` as an `edit`, generation 64).

**A run is told by the circuit that answered it** (December 14). The run is worked out in the kernel's own order: an act is
run, the page is drawn, then each event it raised is run. So a field that is typed in leads to the method that checked it,
with how it ended and what the page then says. The page stays the person's while they type: what they enter is answered in it
at once, its circuit plays beside it, and what is typed where the page hides it is hidden wherever the run is shown.
[`inputs.test.mjs`](../../tools/frontend-kernel/writing/inputs.test.mjs) holds the order and the state to the kernel's own.
The owner's Login project is the live check: three files, eleven fixtures, and each entry and press in both apps ran its own
circuit to the outcome it declares.

**The reader's program is held by its command** (generation 66). `frontend-parser-v1`'s entry stands in the binding every run
on the estate reads, so it holds a guard and the program's SHA-256. The program is in `parse-frontend-syntax`'s own step.
See the [performance record](../run-circuit-performance/verification-2026-12-14.md).

A release of the rules takes three steps, in this order:

1. **Change the provider first.** Its guard admits two programs: the one the active generation serves, and the one being
   released (`linkedReader({ admit })`). Activation runs the command's fixtures, and a guard that admits only the
   served program refuses the new one.
2. **Revise the command in the API catalogue page.** In Revise its steps, put in the new program
   (`linkedReader().step`) and the rules it declares. Each fixture expects a whole answer, so restate every fixture
   with its served input and the answer the new revision gives it (the editor's `cases`).
3. **Publish, then activate.** The program that is going out stays admitted, so a rollback still reads.

Revision 31 was released this way on December 14. The answers the program here gives the served fixtures held both
ways:
- at revision 30, they equalled the fixtures' expected answers;
- at revision 31, they equalled what staging's candidate answered.

**Still open.** `source-links`, `reachable-properties`, `fallback-finding` and `page-expectation` are worked out in the page
from the reading (`project.js` `provenOf`, `hopsOf`). They are not yet declared in the catalogue's answer. Run live waits for a
capability that runs one revision. No command archives a project.

### The first conversions on staging

Catalogue generation 58 serves `parse-frontend-syntax`, activated on December 13 by run
`8399e891-9a8d-4526-9f01-9a3d00fb27d2` with both of its fixtures passing. The desktop app from this checkout then
converted four files through it, signed in as the owner, with nothing answered locally:

| File | Files it links to | Press to drawn | What came back |
| --- | ---: | ---: | --- |
| `circuit/execution-cursor.js` | 0 | 38 s | 3 of 3 functions |
| `sej/model.js` | 0 | 25 s | 5 of 5 functions |
| `workbench/runs.js` | 0 | 23 s | 6 of 10 functions, 26 places left |
| `agent/page.js` | 76 | 33 s | 111 places left |

The same program takes under a second here for the first three, and two to six seconds for the last. Size hardly changes
the time on staging, so nearly all of it is the run's own overhead.

### Every source carries its spec

Every source of the 24 converted files now carries its feature spec. Navigation and the clock had theirs. The other
22 files, with 67 sources, were asked on December 13, once the owner had decided that the model may read each
function's own lines and comment. Before that it saw only names, and it guessed: `esc`, which makes text safe to
stand in HTML, became “a completed escape result”.

A spec was kept only when two replies agreed, every check passed, and a reader had compared each sentence with the
code and with the runs that prove it. Five files were sent back with what was wrong, and login and website twice.
The conversations are kept, so each result can be replayed without asking the model again.

The fifteen libraries also needed their inputs typed, which wrote them again at rules revision 22 and ran their
retained calls on both sides again. For the seven page files only the spec was added, so nothing they run changed.

### Wide circuits

The earlier walkthrough found the playback clock's tick circuit, about 4,200 pixels wide,
drawn small on its board. The December 16 [readability report](circuit-readability.md)
shows the same problem on first opening a saved link to `createCircuitRuntime` in
`circuit/circuit-runtime.js`. The saved conversion has no interpretation. The inspector
shows **Interpretation pending** beside the source and retained line credits. A named
circuit requires an interpretation and must meet the [coherence checks](circuit-readability.md#what-qualifies-a-circuit).
A wide circuit opens as named purposes, with a direct way back to **All purposes**.

## The bench

To compare the original with its SEJ, open `/circuit/kernel/parity.html` in either client.
Add `?module=<id>&example=<n>` to choose an example. The page uses the input saved with
that browser result.

- For a view, try the same control on both sides and compare what appears.
- For a state machine, follow the replay step by step. Compare each side's state,
  outputs and timers.

For a local comparison, run `node tools/frontend-kernel/parity.mjs --serve`.
It starts the page at `http://127.0.0.1:4791` and prints the address of each example.

## What sfx-platform keeps beyond the design

The implementation and tests use this repository's code and saved evidence. No other
checkout is required. The following details explain where the platform implements
decisions the original plan left open.

### Documents and checks

| Where | What it does |
| --- | --- |
| `kernel/registry.json` and `web-assets.mjs` | The registry lists the documents and contracts the clients serve. It has its own contract. Individual sources omit `$schema`. The registry checks each one against `sej-source`. The enclosing SEJ document carries the schema reference. |
| `kernel/data/vectors.json` and `kernel/kernel.test.mjs` | The document and contract define the requested cases. The test compares each result with JavaScript's own answer. |
| `sej/contracts/kernels.schema.json` | The schema accepts host provider profiles alongside the estate's profiles. The shared engine's `fixtureRunOf` identifies the profile used for a call as `node-page/<host>`. |
| Inventory and module contracts | The date uses a pattern because the validator lacks `format` support. The module's `copy` field identifies the console's own file. |
| `tools/frontend-kernel/compose.mjs` | The source, parity and fixture tools share the same preparation code with the tests. |
| Scene contract | The contract includes `action` and `sej-edit` inline because the validator follows references only within a single contract. |

### What appears on screen

- **File view.** `dock.unavailable` explains why the agent cannot start a conversion.
  `parity.sources` shows the number of sources. `parting` selects how to highlight a
  difference for each kind of original file.
- **Conversation.** `dock.read` describes the reading. `replace.reply` and `replace.checked`
  describe the reply and the checks. The page renders `reading` and `forms` lines like
  a `did` line. Replaying a scene admits no run, so those lines have no live run ID
  or reference to a code part, SEJ part or proposal stored by a run.
- **Try it.** The file view embeds `kernel/live.html` and `kernel/js/live.js` in a
  frame and forwards the controls you press. `live.frameLoad` sets the wait for that
  page to load. The design calls this `player.frameLoad`. A failed read displays an
  error in the frame and stops. Removing the frame during a read raises no error.
- **Layout.** The view places `#fk.app` inside `.wb-surface` and `.fk-app` so scoped
  styles apply to their descendants. The shared `sej/js/splitter.js` keeps the full
  handle inside the panel. It follows scrolling on both axes so the handle stays visible.

### How to interpret the saved replay

`docs/frontend-kernel/design/scenes.json.gz` contains 209,187 compressed bytes
and 1,998,478 bytes of JSON. The clients never serve this archive. It contains the three
scenes, the modules' examples, rules for detection, plain reads, writing and boundaries,
each saved writing revision, the origin of each form in each edit and the needs associated
with each beat.

Across the 20 files, the reader examined 52,184 syntax nodes. It reported 6,121
detections, read 46,168 nodes directly and left three for the model. One node can
produce several detections, so adding those counts gives a misleading total.

The capture tool uses `agent/frontend/replay.mjs` to reach the same beat as the
scene test and `agent/frontend-capture.js` to draw it. Neither file ships in the clients.
The drawing marks each provider with the assigned kernel and how the call reaches it
(`data-kernel` and `data-through`). The capture tool reads those marks from the drawing.
The coverage check uses the design's kernel rule, contracts and verifier at the revision
specified by the plan. The contract check covers both the kernel and the view.

## The kernels in every circuit

The SFX platform runs converted files in the page through `node-page`. It follows the
SDA runtime kernel's Node rules without calling or changing that kernel. The proposed
estate reader has a separate job. It runs the declared Node operation that translates
the original file.

`sej/data/kernels.json` lists `node-page` and profiles for its fourteen hosts alongside
Node, C# and Python. The design also listed Java. This implementation requires only the
languages and profiles in the platform's document.

## Inspection and reader review on December 16, 2026

The three integration plans use the design at sfx-website
`3777b5bbb6937ad6e2e04c0520b61705231b2d1b` and the supplied working copies
of the plans and coverage maps. The design's recorded example contains 144
circuits and 3,823 steps. Decision 16 lists 3,820. The inspection tests count the
steps in the record itself. Design examples are for replay only.

The signed-in file view and the saved conversion read identified reader revision 39
for `run-analysis/js/app.js`. Run `1275ca8e-7faf-1756-317b-889e66596a54`
read source `sha256:0fe0488665bb8949fca1d7f8258eaf077cd99b15d99bf65401ad39458b44381a`.
This writing has 145 circuits. Its trace credits line 605 to `global-25`
in `run-analysis-app-read` under the controller-binding rule. It supplies
line numbers only. Exact highlighting requires a matching source reading and
valid retained spans. Changing the writing invalidates the review address.

To compare the original with the same saved SEJ, run this from the platform root.

```powershell
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/verification/verify.mjs run-analysis/app.js --saved 1275ca8e-7faf-1756-317b-889e66596a54
```

The SEJ digest was `sha256:06cf101c57f388acdc70e42171f4c5ec3cbe65d0e59539ae57cc50476ffa96d8`.
The first comparison found five differences. The [page adapter](../../live-circuit/circuit/kernel/js/controller.js)
turned `NaN` into `null` between steps. It now preserves non-finite numbers.
Repeating the comparison in Chrome with the same original, SEJ and inputs
matched `time/malformed-start`, `time/malformed-end`, `time/malformed-both`,
`time/skipped-hour` and `select/nonnumeric-size`. The entire comparison had
zero differences and zero unavailable cases. The adapter digest was
`sha256:89fc8997eee826c3ef9f56408dee555cea3ffa1da0353cc1155594bf08442a12`.

**Coverage is incomplete. Keep the original in service.** The comparison reached
all 145 circuits, every named outcome and 4,136 of 4,214 steps. It exercised both
directions for 1,490 of 1,606 guards. That leaves 78 unreached steps and 116
guards with incomplete coverage.

The coverage tool exposed another difference. Revision 115 of
`tools/coverage/style-translations.mjs` returned empty objects for all 12 regular
expressions. Applying the table to `#lc-dialog .guide` left it unchanged. The
original returns `.stage.v-lifecycle .lc-dialog .lc-guide`. The original module
is back in service until a rule can write the nested patterns with their flags
and pass the selector tests. The Lifecycle check covers 422 declarations.

### Boundary writing adopted on December 16, 2026

The platform took the frontend plan, its coverage map, the inspection and meaning contracts,
the words and the stylesheet from sfx-website `d5f1aa61` (plan items 21–24). The kept
evidence gained the design's pair `modules`. That writing is the same original at boundary
revision 2, with the accepted request builder written once as
`run-analysis-app-export-page-request`. `export-answered` and `reads-of` each replace
their 12-step run with one call under the site's guard. A test-only script reproduced
that record from the design's writer: 145 circuits, no holes and writing
`sha256:1e11f07cbaa3d8d3984410dd85c8ecaccc537135e0300a3a3ff4e9efa7272316`. The three
moved circuits match the bases in the design's meaning. Nothing in sfx-platform runs that
writer. [Decomposition tests](../../live-circuit/circuit/agent/frontend/decomposition.test.mjs)
check the record independently against the checked writing. The saved conversion has no
boundary pair, so it draws **Write it** as not available yet until the catalogue need
`boundary-writing` is met. The [integration register](../integration-status.md#saved-scene-coverage)
records the coverage results and the captures still to retake.

### Parser check on December 16, 2026

**Staging has the frontend parser.** The signed-in catalogue reported `READ`
and `DECLARED` for `PROVIDER sidefx:providers/frontend-parser-v1`. The
[read-only check](../../tools/frontend-kernel/parser/inspection.mjs) used the
selected staging CLI session from 19:49 to 19:50 UTC. Independent catalogue
search in estate model 34 and inspection agreed on the exact keys and digests
for the parser and the control `ask-model`. The stored bytes matched the
published digests for both providers, the port and the dependency.

| Selected object | Revision | SHA-256 |
| --- | ---: | --- |
| `sidefx:providers/frontend-parser-v1` | 17 | `7103cc38df8348bbbc63b03b4e0b3b0f079d8045ba61763bc2cce61223bcc43e` |
| `sidefx:dependencies/frontend-parser-v1` | 17 | `2acaf78d9d7027da8bc94d846e6627c1563b3aedf5c17e5665786e797aa0391c` |
| `sidefx:platform-capabilities/frontend-parser-v1-port.v1` | 1 | `c83d6a926b12178f058a14fb313c55fa1ace7129d20dc27c67732c3cdc6c1d67` |
| `sidefx:providers/ask-model` | 1 | `90ee4a1ddfefe24364e27f141298c5f6d6a897cdcc4f963762bd24b8e2e5db48` |

Active catalogue generation 83 bound `parse-frontend-syntax.read` to that
port and profile. The locally verified reader at revision 39 matched the active
program and reproduced all 17 active parser cases. In the retained run below,
event 44 identifies profile `frontend-parser-v1` and records the read as
`completed` with outcome `WRITTEN`. The event does not pin a provider revision.

```powershell
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/catalogue.mjs inspect-parser 1275ca8e-7faf-1756-317b-889e66596a54
```

The catalogue's **Unverified** badge still applies to the full selection
review. The filtered searches establish presence. They cannot reconstruct
the independent list and receipt for the [generation 57 inspection](read-by-rule.md#walk-the-recorded-inspection).
