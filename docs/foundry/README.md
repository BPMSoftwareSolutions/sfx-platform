# SideFX Foundry integration, December 17, 2026

Dated engineering record. The [product contract](../sla/product-contract.md) governs.
See the [implementation guide](../implementation-skills/foundry/README.md) and
[catalogue needs](../request-foundry-backends-2026-12-16.md).

## Public repository walk on staging, December 18

This section updates the earlier integration checks below. The hosted client at
[`aae34eff`](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50384230699)
reopened the [public listing](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=ec3ba298-7b3a-e85d-cf83-2c5b10e0c426)
with 83 repositories in 10 language lanes. The granted listing's earlier failure in
`http-exchange` was `DECLARED_PROVIDER_TARGET_MISSING:voEntry`. Public listing uses
`http-exchange-public` without the vault. No granted read was qualified by this walk.

In Estate, selecting `tiny-svg-editor` and pressing **Work in it** opened Live circuit.
The [inventory run](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=1fdb520f-a73f-1d2a-2b35-1cac5299d5c5)
showed three executions of two capabilities. Work listed seven files at
[`fe49bb4`](https://github.com/BPMSoftwareSolutions/tiny-svg-editor/tree/fe49bb40c12d551e304fd48560f25be55365f81c).
Before the file route was selected, pressing `src/index.ts` named the missing operation
and offered **Read again**.

| Change | Publication | Activation | Selected generation |
| --- | --- | --- | --- |
| Public inventory fixture | [Publish](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d3d0e5aa-5c9b-d0a3-4817-bf3a9d60ff3b) | [Activate](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=df715c00-bf5c-7b24-bbc7-ed9f2902bdff) | `90@541464fa` |
| Public inventory | [Publish](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d1a676e7-4c54-d5bd-2a56-339cbebcacc5) | [Activate](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=86731b36-a5bf-b6ff-e882-2ca5fb87d994) | `91@dceef6cb` |
| Public file fixture | [Publish](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=1dc68110-602c-d142-a6f7-bf2822476208) | [Activate](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=a8905dfb-e0e7-f937-6ad3-7210059fe58c) | `92@714c0a1d` |
| Public file read | [Publish](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d8e95b42-8932-e398-4f0d-0e78ad4d8db5) | [Activate](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=2451dc91-f990-73db-fc8f-65c96d88c538) | `93@528cbb0c` |

Activation displayed its circuit before admission, then the run ID, event cursor and
observed operations. Staging returned HTTP 502 during receipt reads. The page showed
**Activation unconfirmed**. A fresh selected catalogue matched each published candidate.
For generations 90 and 92, the retained event streams ended with `ACTIVATED` and
`run.exited` at cursors 5583 and 5620 even when the output read had no receipt.
The generation 91 receipt reported 99 fixtures and zero failures. Generation 93
returned `ACTIVATED` with 100 fixtures and zero failures after the read recovered.
Its terminal cursor was 5609. The signed-in catalogue showed the selected digest
`sha256:528cbb0c90720ff4fcd246ff9bf84b92e7b1be0280779147703b3919d676fe50`
and the signed-in GET route. No activation was submitted twice.

The [second deployment](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50388035437)
served `e986813695bccb80f48a13c89a49da7d1a48bb42`. From an empty Estate, **List repositories**
showed the catalogue check immediately. The [new listing](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=04534d62-7053-f84b-450f-f869b5803cba)
showed the parent and `http-exchange-public` while running. All 83 names matched the earlier
list and every entry was public. The TypeScript and Java lanes opened with 28 and six
repositories. **Read repository** at the exact SHA produced a
[second inventory](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=49e5a22d-ab47-aaca-3db4-290fbae4e7a4).
Both sets of paths matched every blob in the recorded GitHub tree. In Repository,
`src/index.ts` appeared in Application code and `test/index.test.ts` in Tests.

At generation 93, **Read again** on the unpublished-file message opened the same
`src/index.ts` tab with 38 lines. Work and Inspect showed the same source. All seven
files opened in separate tabs. A second read through `GET /public-source-files`
verified each SHA-256 and recomputed each Git blob ID from the returned bytes. All
seven matched GitHub's blobs at the pinned commit. The source SHA-256 was
`eb56798122534f4c78c3ec5b8e8787cad39275f68b954020f28caa2936512539`.

Reloading the explicit SHA failed at `e9868136`. The request object's insertion
order put `commit` last, while the retained input digest uses canonical key order.
The regression in `sources.test.mjs` uses the input digest from the second inventory.
Both owner and repository still have to match, and a different commit is rejected.
After the [reload fix deployed](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50389808969),
`/healthz` served `f4d811fa8735fc26bdc9d6f0c19a79e92d6579ff`. Both the
[pinned snapshot](https://sidefx-web-staging.azurewebsites.net/circuit/estate-foundry?inventory=49e5a22d-ab47-aaca-3db4-290fbae4e7a4&view=work&file=3&listing=04534d62-7053-f84b-450f-f869b5803cba) and the
[HEAD snapshot](https://sidefx-web-staging.azurewebsites.net/circuit/estate-foundry?inventory=1fdb520f-a73f-1d2a-2b35-1cac5299d5c5&view=work&file=3&listing=ec3ba298-7b3a-e85d-cf83-2c5b10e0c426)
reopened with their original run IDs, seven files and the same 38 lines of source.
Returning to Estate showed both circuit links. The two latest listings and inventories
were still the same completed runs after reload.

The catalogue, Foundry and source command suites passed 220 checks before the reload
fix. All 38 Foundry and source command checks passed again after it. These checks
include local design replay. This staging walk covered the hosted browser only.

### Live limits by scene

The [catalogue checklist](https://sidefx-web-staging.azurewebsites.net/circuit/api-catalogue?consumer=foundry)
and the [GET-only check](../implementation-skills/foundry/README.md#checking-the-live-scenes)
expose prerequisites. The local design replay covers 84 steps across eleven scenes.
Its retained project and expected outcomes remain outside the served client.
All eleven detail panels opened on staging at generation 93 and showed **Not yet**.
The step counts totaled 84. The catalogue counted five of 32 needs served, including
the shell and the existing granted list command. It counts publication separately
from successful execution. No complete scene passed live acceptance.

| Scene | Steps | Limit on the live walk |
| --- | ---: | --- |
| Connect | 13 | The public list and language lanes work. The grant and the design's `sfx-springboot` repository are outside the public walk. |
| Open | 6 | The pinned repository opens. Editing, saving and reopening changes require `make-working-copy`. |
| Build | 10 | No isolated `run-project-task` for the project's build, failing tests, environment repair and retest. |
| Run | 5 | No current successful build or isolated consumer launch to inspect and restart. |
| Transform | 5 | No `read-code-into-circuit` result for the selection or original launch to compare. |
| Boundary | 3 | No generated composition to bind to the Node step and run. |
| Defect | 3 | No executed comparison to identify the wrong answer and its operation. |
| Unverified | 4 | No bound request, dropped answer or comparison history. |
| Resume | 5 | Snapshot reload cannot establish saved edits, build history or relaunch. |
| Reconstruct | 16 | No authorized design repository or `parse-java-syntax` and `read-java-into-sej` result. Modules had no retained reconstruction. |
| Replace | 14 | No `compare-original-and-circuit` or `commit-replacement` evidence. Replacement was excluded. |

The names in this table are the design's, taken on December 19
([the names](../request-readiness-backends-2026-12-19.md#the-names)). The walk looked for the six the platform had
proposed before them, and neither set was published.

Estate search returned no exact matches for `materialize-source-worktree`,
`execute-locked-project-task`, `read-typescript-selection`, `read-java-selection`,
`compare-isolated-methods` or `prepare-pinned-composition`. Explorer reported mismatched
fixture or operation revisions for `realize-node-execute-bounded-process` and
`materialize-authorized-file-batch`. The TypeScript port's detail read returned
`CELL_EXECUTION_FAILED`. None established an isolated working tree, a pinned dependency
lock or a runnable task. No project scripts were executed.

## What opens

Both clients mount `/circuit/estate-foundry` in the existing shell after Coding agent. The real page starts empty.
Estate can request a listing and then a repository at a full commit SHA or at its current head. On the person’s request
it asks the selected catalogue's list whether the command is published, passes a vault reference only, rejects incomplete
results and shows absent operations.
A file pressed in the explorer opens in Inspect's editor, read by `read-source-file` at the listing's commit.
Work, Inspect, Modules and Verify need retained project and conversion results for the selected revision.
The shell owns the dock and navigation. The explorer and workspace use the shared SEJ contracts.

For local inspection in PowerShell, start either command in its own terminal from the checkout.

```powershell
node --import ./tools/frontend-kernel/register.mjs tools/foundry/inspect.mjs web
node --import ./tools/frontend-kernel/register.mjs tools/foundry/inspect.mjs desktop
```

Keep the inspection window open. Alt+Right or the bottom badge advances a beat. Alt+Left goes back.
Connect starts empty. Reconstruct follows it. Select a line or a circuit part in Inspect to see its SEJ.
This window uses a local inspection session. It holds workspace reads and blocks outgoing actions.
Its retained listings, source, project, observations and writers stay outside both products’ served files.
The other six use cases without scenes await design acceptance.

## What was checked

* The signed-in desktop and the local web image against staging each held 251 shell cells on seven pages,
  including the palette and the signed-out state. The first desktop pass missed five signed-out sheets.
  The recorder now keeps the covered window painting and both recordings pass.
* Eleven scenes exercised 84 beats and 90 hooks. All 82 browser and 60 desktop captures were clean,
  with no admitted runs. The five handles resized their panels. All 14 adopted Foundry contracts held,
  including validation of the inputs for the generated sources. The writer checked 31 SEJ sources and
  27 feature specs against the shared contracts. All 960 design style declarations were carried.
  A long evidence record could scroll the conversation out of the dock. The two panes now scroll
  independently. The repeated captures check that the conversation remains visible when the dock opens.
* All 14 Foundry tests, 74 shared engine and catalogue checks, and 78 release, shell and coverage checks
  passed. The packaged browser test followed the setup link to the Foundry consumer and counted its
  28 needs. It also checked the vault reference against the request and rejected an invalid name.
  The unavailable-catalogue case used a local 503 response and verified that no run was submitted.
* The wider regression run passed 652 of 654 tests in 486 seconds. One failure caught names shared
  by new engine exports and coding agent functions. After the exports were renamed, the targeted
  check passed. The other failure remains in the coding agent scene replay. Its consumer has 15 use
  cases and its saved scenes have 14, missing `convert-files`. The consumer, scenes and replay test
  are byte-identical to those at `d844aaff`. The full suite has not been repeated.
* Connect used the retained listing of 157 repositories, 86 named. A live result must name every repository.
  The inspected tree at `8f0f340` placed all 1,481 files, with four ways in and 12 Host operations.
  The manual desktop walk verified the listing and file count. Computer Use reset before manual selection
  was confirmed. Automated selection captures were checked separately.
* The four original SVG launches ran in fresh offline Chromium pages using the digest-checked artifact.
  Each reproduced the retained result, ordered attribute changes, final attributes and console.
  The actual written SEJ was evaluated with the same inputs and fixture answers for three launches.
  Four comparisons agreed. The deliberately changed bound result returned true but changed the final
  attributes. The unanswered call remained unverified. The edited build had no matching SEJ case.
  No live remote call or build was exercised.
* The first Java writing credited 71 forms to rules, 59 to plain reads and one to the model, with no holes.
  Against the retained observations, `answer-breaks-contract` and `signed-out-before-admission` differed.
  Both reach the same catch. Its initial reading omitted the calls on lines 101 and 103.
  Revision two matched all 17 observations and reached all nine outcomes. The whole method and module
  boundaries agreed within each revision. The replacement head and digests were checked offline.
  No original Spring Boot application, Java provider, inference, test suite in the source repository or
  replacement ran. The source language does not add a conformant SDA language. These comparisons cannot
  establish live Java equivalence.

## Review of the sfx-springboot connection

The review asked for nothing hardcoded, live data from the codebase, and an editor that follows the file selected.

* The Inspect view under review, showing `WorkbenchService.java` lines 81 to 125, was the local inspection window.
  It replays the retained design bundle. The staging page starts empty and reaches source only through the
  source commands. None of them was published at generation 83.
* The retained tree came from `git ls-files` in a local checkout at `8f0f340`. The private repository's `main` is
  at `ef39c9c` (November 28), three commits ahead: 117 files added and five changed, 72 of them Java. The snapshot
  lists 1,481 paths. The head has 1,598, 500 of them Java. Text was kept for two files, `WorkbenchService.java` and
  `ConsumerPersistenceTest.java`. Both match their digests in the local checkout and are unchanged at the head.
* A file pressed in the explorer only selected it. The editor drew approve()'s lines from the converted file
  whichever file was selected. It now opens the pressed file in its own tab, and tabs switch and close.
  A pressed tab moves the explorer's selection and the sidebar with it. Each file's text comes from
  `read-source-file` at the listing's commit and is taken only when its digest holds. A file without text says
  why. Long files draw a page at a time, and painting is limited to texts within `look.editor.paint`.
  (Superseded 2026-12-19: the bound is retired and the editor paints the lines it draws. Every code file is in
  colour, TypeScript and the other languages a repository holds among them; see the
  [Foundry guide](../implementation-skills/foundry/README.md).)
* The design's `vault://github/...` reference failed Security's reference pattern, so Seal would have refused it.
  It is now `vault:github-<organization>`. A read without a commit takes the head the source answers.
* The editor counted a closing newline as a line, giving 180 for a 179-line file. Lines now end at their newline.
* All 22 Foundry tests passed, including five editor tests and three new source tests. The deploy gate's
  21 and 3 tests passed. In this checkout's web image and the desktop app, a visible walk pressed Inspect,
  a sibling Java file, the test file, three tabs, a close and a method line. The editor, tab, explorer row and
  sidebar followed every press. Neither client logged a console error. Coverage captures were not repeated.
* [Run 50111358969](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50111358969) deployed
  `b0a9687a` and staging's health read returned it. Signed in, the web page and this checkout's desktop reached
  Foundry from the rail. For `BPMSoftwareSolutions` they showed `vault:github-bpmsoftwaresolutions`. List said
  `list-source-repositories` is not published. Each made only GET reads, ending with the active catalogue, and
  logged no errors. Non-GET requests were blocked, and none was attempted. The installed desktop release was
  not checked.
* The three source commands and a fixture twin for each are written by `tools/foundry/source-commands.mjs`.
  Its test evaluates them on GitHub answers recorded for public repositories and holds them to the page's checks.
  Each calls the estate's `http-exchange` with the vault reference, sent as `Authorization: Bearer`. All six were
  staged in the live API catalogue twice, and the page found no refusal. Publishing them together sent the whole
  catalogue and failed at the host kernels' 195 s limit both times. Their publication waits for
  [a design that publishes capabilities in any number](../request-catalogue-publishing-design-2026-12-17.md).
* Sealing the GitHub token also waits. Security's Seal (`store-engineering-credential`) is not published. The
  estate's `store-credential` takes the value in its run input, which is retained.
* Open: publish and activate the three source commands and their twins. The person seals a read-only GitHub token as
  `vault:github-bpmsoftwaresolutions` and grants it. Then read the repository at its head in both clients and
  open files from it.

## Completion audit, December 17 evening

This audit checks the plan's *Done* list against the checkout and staging at generation 83. The plan in sfx-website is
unchanged since `2a42d1be`, the commit it was adopted at.

| Done item | Holds | What is open, and on whom |
|---|---|---|
| Everything the design draws, in both apps and themes, from real reads | Drawn from kept data in the inspection window | Staging starts empty. It reads nothing until the needs below are served |
| The coverage gate | 84/84 beats, 30/30 screens | 24 kernel findings: the map's kernel document lacks `node-page` (below) |
| Every page does what it did, and its tests pass | Foundry 22/22, API catalogue 174/174, Foundry tools 5/5 | The coding agent's replay fails 1 of 175 (below) |
| Tests 1 to 6 | Pass | |
| No SEJ written by hand | The guard and writer tests hold | |
| Every need in decision 8 served on staging | 1 of 29 (`foundry-place`) | 28 catalogue needs, through 9 proposed commands and 19 foundations (below) |
| The owner's live verification | Not started | The needs above |
| The governing documents | Product contract row, `AGENTS.md`, the skill and its index row, the request, this record | |
| The owner's local proof and word to push | Not given | The owner |

* **One make per need.** `consumer.test.mjs` failed because `read-source-file` met `github-source`, which
  `list-source-repositories` already meets. The file read is now its own need, `source-file-text`. It is seen at
  `connect#files` and `open#read`, in the consumer and in `data/needs.json`. That makes 29 needs, the design's 28 and this one.
  On December 19 the design made it part of `github-source`, which three capabilities now meet, each made once.
* **The Publishing tab on staging.** At `2e601ba2` it never drew, saying `HOST_CATALOG_RECEIPTS_UNREAD`, because the page
  stopped reading receipts before reaching a whole publication and an activation. The fix was checked in this checkout's
  desktop app against staging, then deployed at `edf30a64` and checked on the web page
  ([maintenance record](../maintenance/README.md#staging-at-2e601ba2-december-17)).
* **The source commands wait on the owner.** The tab lists four publisher runs with no receipt, the two failed Foundry
  publications adjacent and newest. While they stand, every Activate is blocked and Publish would send the whole
  catalogue. Which rule closes such a run is the owner's decision. The design's tab says "Read again closes each by its
  evidence", including time past the delivery limit. The page's `publisherGuard` never uses elapsed time. After that,
  the six declarations go one per generation, each activated before the next: the three commands and their twins.
  Then the person seals and grants the GitHub token. Security's Seal is not published at generation 83.
* **The rest are declared in Readiness.** The platform's six proposed commands gave way to the design's names on December 19
  ([the names](../request-readiness-backends-2026-12-19.md#the-names)). Twenty capabilities stand as SEJ in the API catalogue's Readiness
  tab and are published from there as one change set. None needs a change to the API host or the SDA kernel.
* **The coverage map's kernels.** The map lists four kernels, from circuit maintenance's kernel document. The transform's
  page providers stand under `node-page`, the frontend kernel the plan depends on, and the gate counts each as no kernel
  of the document. The map is generated from the designs' data. Its kernel document must name `node-page`, as the
  frontend kernel's map does, before the gate can pass. Re-recording against a revised map then needs the capture tool,
  which runs headless Chromium. That needs the owner's word.
* **The coding agent's replay** fails because `871d5fc2` (December 15) added the use case `convert-files` to its consumer,
  and no saved scene plays it. This is the coding agent plan's gap, not the Foundry's.

## Estate's List press, December 18

Pressing List with `BPMSoftwareSolutions` sat on "Reading…" for 42.7 s and 43.0 s on the deployed web page at `6839613b`.
The page read the whole active catalogue (`/workspace/host-catalog/active`, 6,217,520 bytes, 776,144 on the wire) in
42.5 s only to learn whether `list-source-repositories` is published, and said that it is not. The first file opened
would read it again.

At [`51bda20a`](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50339358863) both checks ask the
selected catalogue's list (`/workspace/host-catalog/index`, `host-catalog-list.v1`) and decide from its capability IDs.
Staging served `51bda20a` after the deployment. Each run below opened the page signed in, pressed Connect GitHub, typed
the organization and pressed List. Every non-GET request was refused and none was attempted.

| Surface | List press to answer | The one catalogue read |
| --- | --- | --- |
| Deployed web at `6839613b` (two runs) | 42.7 s, 43.0 s | active, 42.5 s, 6.2 MB |
| Deployed web at `51bda20a` (two runs) | 1.36 s, 1.37 s | index, 1.07 s and 1.09 s, 8,089 bytes (1,386 on the wire) |
| This checkout's desktop, its own staging session | 4.2 s | index, 4.1 s, 8,089 bytes |

The index read's own time is the catalogue's CAT-SLO-DISCOVER, still breached
([departure 1](../sla/capability-catalogue.md)). The Connect button is drawn 2.5 s to 2.7 s after navigation, from 223
files. The HTML answers at about 1.2 s. The last 51 files are the shared shell's and console's blocks, unchanged here.
In the local inspection window, the 95 recorded beats drew in 25 ms on average, the slowest in 93 ms. Presses on
explorer rows, the filter and the six views took 7 ms to 143 ms.

* The packaged page test drives an unanswered list, a list without the command and a list naming it. Each press
  sends one index GET and never the active read. The page admits exactly the list request only when the list names it.
  It was red against the old page and green after. All 22 Foundry tests and the deploy gate's 24 passed.
* Not verified: a List or Read press that reaches a published command, because none of the source commands is
  published at generation 85. The file read's check uses the same function, but no page test drives it. The installed
  desktop release was not checked.
* Repeat with `node --import ./tools/frontend-kernel/register.mjs tools/foundry/open.mjs`, or add `--desktop` for this
  checkout's desktop app. Both open a visible window. `SFX_SHOW_BROWSER=1` opens the window for any test that uses
  `webClient`.

## Coverage

```text
sej-engine: 431/431 beats held, 108/108 screens captured, 0 findings
sej-engine: complete
foundry: 84/84 beats held, 30/30 screens captured, 24 findings (kernel 24)
foundry: not complete
```

The supplied Foundry map omits `node-page`. The transform declares it for DOM operations and the
frontend kernel prerequisite includes it. The unmodified verifier reports three providers on each of
eight captures. The separate provider check compares their profiles, declared kernel and one wire each
with both the frontend kernel map and the platform's kernel document. All 24 bindings agree. This does
not clear the supplied map. A revised source map is needed for the gate to accept those bindings.
The shared gate reused existing scene and capture evidence for unchanged scenes, with new contract and
style checks. The style reports also identify 33 Foundry selectors and 133 shared selectors without a
matching drawing in the static scan.

```powershell
$env:NODE_OPTIONS = '--import=./tools/frontend-kernel/register.mjs'
$env:SFX_COVERAGE = 'foundry'
node --test (Get-ChildItem live-circuit/circuit/estate-foundry -Filter '*.test.mjs').FullName
node tools/coverage/styles.mjs foundry
node --import ./tools/frontend-kernel/register.mjs tools/coverage/capture.mjs foundry
node --import ./tools/frontend-kernel/register.mjs tools/coverage/coverage.mjs foundry
node tools/foundry/check-providers.mjs
Remove-Item Env:SFX_COVERAGE
```

## Release and open evidence

Two commits reached main independently during inspection. The [first frontend build](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50097017866)
at `946945e2` failed the publication path check before deployment. The corrected workflow includes
the Foundry directory and the build smoke test checks the page and registry. The
[second deployment](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50101870181)
succeeded. The staging health read returned `7524433d93b87981f0615160fbd3ab0fc9c47031`.
The signed-in [web page](https://sidefx-web-staging.azurewebsites.net/circuit/estate-foundry)
showed the shell entry, six views, empty estate and GitHub setup form. No listing was submitted.
The dock sizing correction, the direct consumer link and the change to show a vault reference only
for a valid organization were checked locally after that release. The hosted Foundry consumer panel
and an installed desktop release remain unverified. Docker Desktop’s Linux engine was unavailable
for a local container smoke check.

The signed-in API catalogue showed 77 commands in generation 83. Neither `list-source-repositories`
nor `read-source-repository` appeared. The consumer records proposed declarations. Publication, activation,
readback, live source grants, working copy and task evidence, live comparison and owner-authorized
replacement are outstanding. No push, grant, publication or live run was initiated by this inspection.
