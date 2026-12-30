# The objects the coding agent's page.js can share as SEJ

**Proposal · December 29, 2026.** The page address, the read answer and the held document are built. The other twelve are proposed. Each becomes real when its `.feature` file is written.

[`page.js`](../../live-circuit/circuit/retirement/agent/js/page.js) [runs whole from SEJ](agent-page-traceability-2026-12-28.md#converting-it), circuit for function as its code was written. Many of its parts decide the same things, each in its own words. This record names those decisions, so each is written once as its own SEJ and every later part calls it.

There are fifteen. Of the 290 parts the page had when they were counted, 231 need at least one.

## What counts as one

A shared object settles one question that someone can see the answer to. It has:

- a canonical feature, written first, with one scenario for each outcome;
- a request contract and an outcome contract;
- SEJ compiled from the feature by rule, with no JavaScript behind it;
- no effect of its own. It works out an answer. Reading, keeping and drawing stay with the kernel's providers.

The page address is the first, and the pattern for the rest: [its feature](../../live-circuit/circuit/agent/frontend/data/interface/read-page-address.v1.feature), [its contract](../../live-circuit/circuit/agent/frontend/data/interface/read-page-address.v1.contract.json) and [its SEJ](../../live-circuit/circuit/agent/js/address.sej.json).

Two more follow it:

| Object | Feature | SEJ | How the page asks |
| --- | --- | --- | --- |
| Read answer | [Show what a read answered, or say why it can’t](../../live-circuit/circuit/agent/frontend/data/interface/read-answer.v1.feature) | [`read-answer.sej.json`](../../live-circuit/circuit/agent/js/read-answer.sej.json) | `readFrom(path, contract)` gives the settled answer. `fetched` gives the document, or throws the answer's code. |
| Held document | [Hold a document to its contract](../../live-circuit/circuit/agent/frontend/data/interface/hold-document.v1.feature) | [`held-document.sej.json`](../../live-circuit/circuit/agent/js/held-document.sej.json) | `held(contract, document)`, and [`contract-holding.js`](../../live-circuit/circuit/agent/js/contract-holding.js) for a request, an answer or an outcome |

## The fifteen

Parts and features say how much of `page.js` needs the object. They were counted by searching each part for the code that does this work, so read them as sizes, not as a proof. The outcomes are proposals: the feature settles them.

| Object | The question it settles | Outcomes | Parts | Features | Starts from |
| --- | --- | --- | ---: | ---: | --- |
| **Page address** | What does this address open? | A view, a conversation, a project, a review request, nothing named | 17 | 8 | Reading is built. Writing an address for what is shown is not. |
| **Read answer** | What came back from a read? | Answered, not published, refused, departs from its contract, unreachable | 56 | 16 | Built. Commands and runs still settle their own answers. |
| **Held document** | Does this document hold to its contract? | Holds, departs, not checked | 44 | 14 | Built. [`contract-check.js`](../../live-circuit/circuit/contract-check.js) still finds what departs. |
| **Followed run** | Where does this run stand? | Running, ended, refused, end not confirmed | 38 | 18 | `run-evidence.v1`, `agent-occurrence.v1` |
| **Latest request** | Is this answer still the one being waited for? | Wanted, replaced by a newer one, left behind | 14 | 8 | The turn counters and `fk.D !== D` checks |
| **Command readiness** | Can this be pressed now? | Ready, waits for named commands, answer differs from the rule | 12 | 5 | `needs.json`, `host-catalog-list.v1`, `project-place.v1` |
| **Project revision** | Is this still the project I opened? | The same, moved on, holds unsaved changes, being saved | 22 | 7 | `agent-project-code.v1`, `confirmSnapshot` |
| **Save result** | Was my change kept? | Kept and read back, not kept, not confirmed, project moved on | 29 | 10 | `agent-occurrence.v1`, `keepVerified` |
| **Provider binding** | What does this step call? | Bound, not bound, not published, contract differs | 24 | 13 | `editBinding`, `bindBuildPorts` |
| **Fixture result** | Did this case reach its outcome? | Passed, failed, not run, out of date | 16 | 6 | `scenario-run.v1`, `project-attempts.v1` |
| **Selection** | Which part of the circuit is this line, and which line is this part? | Found, not proven, nothing selected | 46 | 13 | `circuit-selection.v1` |
| **Press** | What did this control ask for? | The action and what it acts on, or nothing | 94 | 18 | The `data-t` words |
| **Kept on this device** | What did this device keep for me here? | Restored, nothing kept, can't be read | 20 | 6 | `keptScreen`, `keptDraft`, `unkeptOf` |
| **Checkpoint** | Where does this work resume? | Resumes at a named step, starts again, no longer matches | 11 | 7 | [`transform-checkpoint.js`](../../live-circuit/circuit/agent/js/transform-checkpoint.js) |
| **The agent's place** | Where does the agent open? | In the workspace, in the shell's panel, closed | 14 | 12 | `dock` in [`opening.sej.json`](../../live-circuit/circuit/agent/js/opening.sej.json) |

**Press is data more than rules.** Most of its 94 parts compare one word with a list. A table of words, each with its action, replaces them.

**Command readiness is partly decided already.** [`served.js`](../../live-circuit/circuit/agent/js/served.js) works it out without reading or drawing anything. Its rules move into the feature.

## What already has an owner

Call these. Don't write them again.

| Object | Owner | What is left |
| --- | --- | --- |
| Window arrangement | The shared engine's `sej/js/windows.js`, from `windows.json`. What an engineer's move comes to is [`arrange-workspace.sej.json`](../../live-circuit/circuit/agent/js/arrange-workspace.sej.json) | Nothing |
| A run of a project | Run page's own circuit, [`run-page.sej.json`](../../live-circuit/circuit/agent/js/run-page.sej.json), asked by `pageRun` in [`page-provider.js`](../../live-circuit/circuit/agent/js/page-provider.js) | Report replays still end in the page |
| A project being started | Start a project's own circuit, [`start-project.sej.json`](../../live-circuit/circuit/agent/js/start-project.sej.json), asked by `createProject` in [`project-start.js`](../../live-circuit/circuit/agent/js/project-start.js) | Nothing |
| A press on a project’s file | View a project file’s own circuit, [`view-project-file.sej.json`](../../live-circuit/circuit/agent/js/view-project-file.sej.json), asked by `press` in [`project-file-presses.js`](../../live-circuit/circuit/agent/js/project-file-presses.js) | `frontendRead` still opens the project |
| Theme | The shell. Six pages each copy it onto their own surfaces. | The shell could do it for them |
| File digest | [`sha256.sej.json`](../../live-circuit/circuit/api-catalogue/js/sha256.sej.json) | It takes text only. The page also digests a file's bytes, so it can't replace `digestOf` yet. |
| Playback clock | [`playback-clock.sej.json`](../../live-circuit/circuit/playback-clock.sej.json) | Check that it fits the page's step and hold times |

## What the objects need from the browser

The [frontend kernel's declaration](../../live-circuit/circuit/kernel/data/kernel.json) already names a provider for each effect, so no new kind is needed. Some are not written yet in [`hosts.js`](../../live-circuit/circuit/kernel/js/hosts.js):

| Effect | Port | State |
| --- | --- | --- |
| Read an operation | `exchange` | Written, for two operations. The page's reads are not among them. |
| Read or change the address | `address` | Written |
| Wait | `timer`, `clock` | Written |
| Keep something on this device | `keep` | Declared, not written |
| Follow a run | `stream` | Declared, not written |

## What the estate has

The December 8 [list of the estate's capabilities](../maintenance/evidence/2026-12-08/api-catalogue-engineering/estate-capability-ids.json) was searched by name, with the neighbouring repositories. The live estate was not queried, so check it before declaring any of these.

- **Closest matches:** `sda-schema-contract-admission.v1` for a held document, `open-api-run-stream` and `read-run-state` for a followed run, `construct-port-provider-binding` and `analysis-read-provider-bindings` for a provider binding.
- **No match by name:** the page address, what a device keeps, the latest request and the theme.

## What isn't worth sharing

- **Changing the page's state.** That is the kernel's own work when it raises an event.
- **Drawing, focus, scroll position and frames.** They are effects, and belong to providers.
- **A review request, a download, a reload.** One place each.

## The order

1. **Read answer**, with **Held document**. Built. They need nothing else, and 80 parts use them. Run analysis and the API catalogue each write the same thing for themselves, and can use these.
2. **Project revision** and **Save result**. Today each save in the page follows its own rules, and two windows can save over each other. One rule for both comes before the [save that names its revision](agent-page-traceability-2026-12-28.md#frontend-and-backend).
3. **Latest request** and **Followed run**. The `stream` provider has to be written first.
4. **Command readiness**, **Provider binding**, **Fixture result** and **Checkpoint**. They carry Build, Transform and Verify.
5. **Selection**, **Kept on this device**, **The agent's place**, and the writing half of **Page address**.
6. **Press** last. Its table names what the others do.

## How the page address was checked

| Check | Result |
| --- | --- |
| Its 13 cases, run on the frontend kernel | All reach their outcome |
| 2,400 addresses, against what `page.js` read before | No difference, once an empty name counts as no name |
| The page before and after on 10 addresses, each with nothing kept, a kept screen, and the panel left open | 9 are the same. The tenth has an empty `conversation=`, which now names nothing, so the list of conversations opens. |
| The page's opening in Chromium | 9 of 9 |

## How the read answer and the held document were checked

| Check | Result |
| --- | --- |
| Their 24 cases, run on the frontend kernel | All reach their outcome |
| 4,000 answers and 3,000 documents, against what `page.js` and `contract-holding.js` decided before | No difference |
| The page before and after in a browser, with the list, a conversation, its live stream and a project's code each answered ten ways | All 40 draw the same |

Some reads say more than they did:

- A read of the estate or of a run names the API's own code, not `ESTATE_READ_FAILED` or `RUN_NOT_READ`.
- A read that nothing answers is `API_UNREACHABLE` everywhere.
- An answer that departs from its contract is named in the browser's console, with the places and no value.
- A conversion kept under another contract says `ANSWER_DEPARTS_FROM_CONTRACT`, not `HTTP_200`.

[The live check](agent-page-traceability-2026-12-28.md#how-the-page-was-checked) covers opening the page. No approval is recorded for the page's SEJ, unlike the 24 files converted before it.
