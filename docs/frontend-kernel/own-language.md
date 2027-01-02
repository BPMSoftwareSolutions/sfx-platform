# Work in your own language in Project code

[Governing principle](../scenario-driven-architecture.md) · [Product contract](../sla/product-contract.md) · [What Project code does](project-scenarios.md) · [Needs](../request-scenario-resolution-backends-2026-12-21.md) · [Projects](../coding-agent/projects/README.md)

**Current guide, January 1, 2027.** A developer who knows Java, C#, Node or Python starts in that language and calls
what the estate already does, without learning SideFX first.

## What works today

| You want to | Do this in Project code |
| --- | --- |
| Start a project in your language | Name it in **New project**, choose Java, C#, Node or Python, and press **Create**. It opens on its main file. |
| Edit it | Type in the file. What you type stays on this device, marked unsaved, through a reload and every change of file or window. |
| Save it | Press **Save**, or Ctrl+S (Cmd+S on a Mac). Only what you save is kept in the project. |
| Find it again | It stands under *In your own language* in your projects, with its language beside it. |
| See what a file says | Open it. Its namespace or package, everything it brings in and what the project depends on are read by the words of its own language, and an edit you haven't saved is read as it stands. |
| Go to where a name is defined | Follow it. You land on the file of the project that defines it, at the line it stands on. Nothing nothing defines is guessed: you're told it can't be resolved. |
| Find a capability | Press **Capability finder** and type what you need in plain words. Press a match to see what it takes, how it ends and what it calls. |
| Call it from your code | Press **Choose** on the match. You see every line before it's written. **Insert** writes them, and **Undo** takes them back. |

Everything else in the workspace says what it waits for when you press it. Nothing stands in for an answer that isn't
there: no example project, capability or run is ever shown in yours.

## What it still waits for

Each row is a provider that isn't served yet. The [needs record](../request-scenario-resolution-backends-2026-12-21.md)
says what each one is.

| To do this | This has to be served | By |
| --- | --- | --- |
| Open a repository of yours here. A GitHub repository opens in Transform today | `open-native-project`. Where opening a project ends is written and proven as [one circuit](../../live-circuit/circuit/agent/js/open-project-in-language.sej.json) from [its canonical feature](../../live-circuit/circuit/agent/frontend/data/interface/open-project-in-language.v1.feature), and `natResult` takes its answer since 2027-01-02: the project is open only once the language service has read its own main file, and a project the engineer started holds one file for each role its template names. The need reports unserved until a caller can reach the capability in the estate, because the experience contract kinds it a backend capability | API catalogue |
| Have the estate read your files, instead of the page's own kernel | `resolve-language-service`, already written and proven as [one circuit](../../live-circuit/circuit/agent/js/resolve-language-service.sej.json) from [its canonical feature](../../live-circuit/circuit/agent/frontend/data/interface/resolve-language-service.v1.feature). The page reads through it today on the frontend kernel, and the estate declares it since 2027-01-02 ([the record](../maintenance/resolve-language-service-2027-01-02.md)); the need reports unserved until a caller can reach it there, because the experience contract kinds it a backend capability | estate |
| Build your code | `build-native-project`. What a build is of and whether it holds is written and proven as [one circuit](../../live-circuit/circuit/agent/js/build-native-project.sej.json) from [its canonical feature](../../live-circuit/circuit/agent/frontend/data/interface/build-native-project.v1.feature), and `natDocs` takes its answer since 2027-01-02: the source as it stands under one digest, the capability revision the client calls, a build the source has moved past answered `STALE`, a binding that left something missing answered `BLOCKED`, and no call to build against answered `UNBOUND`. Its one unproven clause is the gap below | sfx-platform |
| Ask for one live run and approve it | `admit-capability-run`, written and proven as [one circuit](../../live-circuit/circuit/agent/js/admit-capability-run.sej.json) from [its canonical feature](../../live-circuit/circuit/agent/frontend/data/interface/admit-capability-run.v1.feature), and run by the page itself on the frontend kernel since 2027-01-02: **served**. What is still to come is the product's own admission (`POST /runs`), which is why the receipt says `simulated` | sfx-platform |
| Turn a rule in your code into a capability | `read-native-rule`. What the reading says is written and proven as [one circuit](../../live-circuit/circuit/agent/js/read-native-rule.sej.json) from [its canonical feature](../../live-circuit/circuit/agent/frontend/data/interface/read-native-rule.v1.feature), and `natDocs` and `natResult` take its answer since 2027-01-02: each branch read at its line and pointer, each left unread at the exact columns the reader stopped at with why, every line between the method's first and its last accounted for exactly once, and the contribute scene ending `UNREAD` while a branch is unread instead of the page writing `EXTRACTED` over it | API catalogue |
| Compare your method with the circuit read out of it | `compare-native-results`. What the comparison says is written and proven as [one circuit](../../live-circuit/circuit/agent/js/compare-native-results.sej.json) from [its canonical feature](../../live-circuit/circuit/agent/frontend/data/interface/compare-native-results.v1.feature), and `natDocs` takes its answer since 2027-01-02, `verifiedNow` with it: every case the circuit holds and every boundary no case holds covered, a case neither side answers never counted as a pass, and a comparison whose method or circuit has moved on answered `STALE`. Its one clause no success can reach is the gap below | API catalogue |
| Have an agent do the work while you watch | `guide-walkthrough`, with its page walker `walk-page`. What the agent does next is written and proven as [one circuit](../../live-circuit/circuit/agent/js/guide-walkthrough.sej.json) from [its canonical feature](../../live-circuit/circuit/agent/frontend/data/interface/guide-walkthrough.v1.feature), and `walkDocs` takes its answer since 2027-01-02: nothing named before the engineer says how much the agent does and approves what it may press, nothing named while a control holds the walk or after it is cancelled, a step wanting a hook the approved list leaves out answered `UNAPPROVED`, anything of the walkthrough's project already running live answered `OVERREACHED`, and the walkthrough `COMPLETE` only once every step of it is made. The walker it hands each step to is written and proven as [another circuit](../../live-circuit/circuit/agent/js/walk-page.sej.json) from [its own feature](../../live-circuit/circuit/agent/frontend/data/interface/walk-page.v1.feature) and run by the page itself on the frontend kernel since 2027-01-02: **served**. The need reports unserved until a caller can reach the agent in the active catalogue, because the experience contract kinds it a backend agent | sfx-platform |
| Record it and write a video | `record-walkthrough`, then `export-walkthrough-video`. What the recording holds is written and proven as [one circuit](../../live-circuit/circuit/agent/js/hold-recording.sej.json) from [its canonical feature](../../live-circuit/circuit/agent/frontend/data/interface/hold-recording.v1.feature), and what the video is written as as [another](../../live-circuit/circuit/agent/js/export-walkthrough-video.sej.json) from [its own](../../live-circuit/circuit/agent/frontend/data/interface/export-walkthrough-video.v1.feature), which `walkDocs` takes the answer of since 2027-01-02: every file these settings write and no other, each by its own digest, frames at the full size the export names, narration spoken only where there are captions to speak from, a chapter with nothing to say answered `UNCAPTIONED`, and anything sent anywhere answered `SENT`. The browser's own capture is the kernel's `capture` host, declared and written below since 2027-01-02; the press that calls it is what the recording still waits for | sfx-platform |

A file can't be added, renamed or deleted in this workspace yet. No scenario covers it.

### The line a binding finding does not carry

`build-native-project`’s contract says an error “names its file and line”. The circuit names the file: a finding of
`binding-change.v1` carries `in`, where what is missing is missing from, and for a `place` finding the lines to add by
hand. It carries no line number, so nothing the page is handed says at which line. That clause therefore has no fixture,
and the gate reports it UNPROVEN with no case — not a guard the subject is missing, but a field the contract does not
declare.

Closing it is one more member on that finding, declared where `binding-change.v1` is generated, and then one fixture
here. Nothing else changes: the circuit already names the file, and the rule that picks the first finding would pick its
line with it.

### The clause only a parting can show

`compare-native-results`’s contract says that where the two part, the case, both answers and the condition’s pointer are
named. The release scene has one success, `PUBLISHED`, and it is reached only once the engineer has kept the boundary as
a case, put the method right and verified again — which is to say only once the two agree everywhere. So no case that
ends in that success carries a parting for the clause to be read off, and the gate reports it UNPROVEN with “only
refusals reach it, and a refusal proves only the refusal”.

That report is right, and it is not a missing guard. `comparerOf` checks the naming on every case it runs — both answers
present and a pointer that resolves in the circuit — and the fixture at `find-mismatch` reaches the parting itself,
ending `PARTED` with the boundary named. What a refusal cannot do is stand in for a success, and nothing here pretends
otherwise. The clause closes when the experience gives the release scene a success the engineer reaches while a parting
still stands, or when the design moves the clause to a scene that has one.

### The screen capture behind the recording

`hold-recording.v1` decides everything a recording holds: which chapters were made and at what second, what was masked
before the first frame, where the capture broke off, how long it is, and whether a field the engineer may not unmask is
bare — in which case no frame is captured at all. Its six outcomes are proven on fixtures whose inputs are the design's
own walkthrough and recording data, and `native-walk.js` writes no recording of its own any more.

What it cannot do is capture a screen. That is an effect only a browser can drive, so it is a **declared dependency with
a declared port**, and since 2027-01-02 the kernel declares it:

| What it is | Where it stands |
| --- | --- |
| The dependency | `capture`, the sixteenth host the [kernel declares](../../live-circuit/circuit/kernel/data/kernel.json), with its own request and answer contracts |
| Its operations | `ask` the person for a source and read their answer, `start`, read whether sharing `stands`, and `stop`. Primitives only: none of them says what a recording holds |
| Its host | [`kernel/js/capture.js`](../../live-circuit/circuit/kernel/js/capture.js), the browser's own `getDisplayMedia`, `MediaRecorder` and a track's `ended` event, reached through [`kernel/js/hosts.js`](../../live-circuit/circuit/kernel/js/hosts.js) |
| Its profile | `node-page/capture` in [`sej/data/kernels.json`](../../live-circuit/circuit/sej/data/kernels.json), pinned at the digest of the hosts module it loads |

**What was captured never leaves the browser.** The answer carries the capture's digest, how long it ran and how many
bytes it came to — never a frame, never the stream. A model or an agent reading the answer reads facts about the
capture and nothing of the person's screen. The capture itself stays under the id `ask` gave it.

**The host decides nothing.** `capture.test.mjs` holds it to that: every answer is held to the host's own declared
contract, and no answer carries a status, a chapter, a mask, a break or a `simulated`. A refusal says the browser
answered and allowed nothing, so the same capture can be asked for again; sharing the person stops from the browser's
own bar stops standing at the second it ended, and nothing starts after it; stopping says how long it ran and the
digest of what the browser wrote. What each of those means for a recording is `hold-recording.v1`'s to say.

**Both clients.** The web path is the browser's own. In the desktop client the same module runs, and
`setDisplayMediaRequestHandler` hands the request to the operating system's own picker
(`desktop/src/main.mjs`), so the person chooses the screen or window and the client chooses nothing. Only one of the
app's own pages may ask, and never for audio (`permissions.mjs`, `capturesScreen`; `desktop/test/verify.mjs`).
`display-capture` stays denied in the permission handler, because Electron asks the display-media handler instead.

#### What the recording still waits for

The host is built and proven; the recording window does not yet call it. The window's presses are a synchronous
reducer (`native-walk.js` `natWalk`), and a host is awaited, so `rec-ask` and `rec-start` still take the browser's
answer from the design's own `denies` and `interrupts`, and `recordingOf` still hands `hold-recording.v1`
`simulated: true`. What closes it is a step of `work-in-project.v1` for those three presses — the page's press path is
already a circuit answered asynchronously (`project-place.js`) — and until that step is written `needs.json` keeps
listing `record-walkthrough` as unbuilt and `recording.v1` keeps saying `simulated`.

## Find a capability and call it

**The finder reads four places at once:** this project's circuits, your other projects whose names hold your words, the API
catalogue and the estate. Reading starts no run. A match shows where it stands, its revision, what it takes, how it ends
and what it calls.

- A place that can't be read is named with its code. The finder then never says that nothing exists.
- Two capabilities with one name are two matches. The one you can call comes first.
- No read says yet which access a capability asks for. The match says the API decides when it's called.
- A circuit that stands only in a project can't be called. Publish it first.

**The call is written by rule, with no model.** Insert adds two files, and the lines your own file needs:

| What is written | What it holds |
| --- | --- |
| A file for the capability | Its inputs, its outcomes and the exact revision you chose |
| A file that sends the call, once for each project | The request to the API. It holds no address and no token |
| Lines in your own file | The import, the inputs your message lacks, the call and a branch for each outcome |

The two new files are kept at once. Your own file stays unsaved until you press **Save**. Writing the call again adds
nothing. In Java, the library that reads the answer is named first, and one press adds it to `pom.xml`.

**Your application says where the API is and who is calling,** in two settings: `SFX_API_ENDPOINT` and `SFX_API_TOKEN`.
The first is a deployment setting of your application. It isn't a choice of host for each call, and
[a failed call is never fixed by changing it](../sla/product-contract.md#calling-a-capability-needs-no-endpoint).
Each call reads the capability's contract first. If its revision has changed since you chose it, the call stops before
anything is sent. Running your application makes a real call each time.

### What has been proved

| What | How |
| --- | --- |
| The call in each language answers, names another outcome, names a failed run and stops when the revision has moved | Compiled and run against a local API that answers in the real shapes. Java and C# ran in their own images with warnings as errors. The test below runs Node and Python again each time |
| Four calls in one project, two to capabilities of one name | Compiled or loaded in all four languages |
| [The rules that write the call](../../live-circuit/circuit/agent/frontend/data/interface/generate-capability-binding.v1.feature) | 14 kept runs, at least one for each of its 10 scenarios |
| [The rules that find a capability](../../live-circuit/circuit/agent/frontend/data/interface/find-capability.v1.feature) | 3 kept runs for 4 of its 11 scenarios. The other 7 need a signed-in search |

**A signed-in search on staging, and a real call to it, haven't been run yet.**

## The nine scenes

Each scene has one canonical feature, and each step of the scene is one of its scenarios.

| Scene | Feature |
| --- | --- |
| `start` | [Open a project in the engineer’s own language](../../live-circuit/circuit/agent/frontend/data/resolution/features/open-native-project.v1.feature) |
| `discover` | [Find a capability from the code that needs it](../../live-circuit/circuit/agent/frontend/data/resolution/features/discover-capability.v1.feature) |
| `integrate` | [Call a capability from the engineer’s own code](../../live-circuit/circuit/agent/frontend/data/resolution/features/integrate-capability.v1.feature) |
| `run` | [Build, run and debug the application that calls a capability](../../live-circuit/circuit/agent/frontend/data/resolution/features/run-native-client.v1.feature) |
| `contribute` | [Turn a rule in the engineer’s own code into a capability](../../live-circuit/circuit/agent/frontend/data/resolution/features/contribute-native-rule.v1.feature) |
| `release` | [Verify a rule against the engineer’s code and publish it](../../live-circuit/circuit/agent/frontend/data/resolution/features/publish-native-rule.v1.feature) |
| `reuse` | [Use a published capability in another project](../../live-circuit/circuit/agent/frontend/data/resolution/features/reuse-capability.v1.feature) |
| `direct` | [Watch an agent do the work and direct it](../../live-circuit/circuit/agent/frontend/data/resolution/features/direct-walkthrough.v1.feature) |
| `record` | [Record a walkthrough and review it](../../live-circuit/circuit/agent/frontend/data/resolution/features/record-walkthrough.v1.feature) |

## What always holds

- **Nothing live happens by itself.** A case runs on the answers its providers recorded. A live run and a publication are
  each asked for apart, and approved apart by the signed-in engineer for one exact revision. An agent can't approve either.
- **No line reaches your code unseen.** The change is shown file by file first. It can't be written while something stands in
  its way, and undo gives back every byte.
- **A rule the reader can't read is named at its exact characters.** It is never guessed, and never given to a model.
- **A comparison is for the revision it ran on.** Change the method, the circuit or a case, and Publish is blocked until
  you verify again.
- **You stay in charge of a walkthrough.** It presses only what you approved and reads a field back before it saves it.
  Paused, cancelled or taken over, it keeps the steps it finished and takes back a half-made one.
- **A classified value is never in a recording,** its captions, its narration or its files.

## Where it is written

| Part | File |
| --- | --- |
| The state and every rule of the workspace | [`js/native.js`](../../live-circuit/circuit/agent/js/native.js) |
| The walkthrough and its recording | [`js/native-walk.js`](../../live-circuit/circuit/agent/js/native-walk.js) |
| How it is drawn | [`js/native-draw.js`](../../live-circuit/circuit/agent/js/native-draw.js) |
| A project of the engineer's own: made, opened and kept | [`js/native-project.js`](../../live-circuit/circuit/agent/js/native-project.js) |
| What the finder reads | [`js/native-search.js`](../../live-circuit/circuit/agent/js/native-search.js) |
| What a file says, read by its language's own words | [`resolve-language-service.v1.feature`](../../live-circuit/circuit/agent/frontend/data/interface/resolve-language-service.v1.feature), the circuit [`js/resolve-language-service.sej.json`](../../live-circuit/circuit/agent/js/resolve-language-service.sej.json) written from it |
| Words, keys and languages | [`native.json`](../../live-circuit/circuit/agent/frontend/data/resolution/native.json) |
| Each language's first files and how a call is written in it | [`native/`](../../live-circuit/circuit/agent/frontend/data/resolution/native/) |

A new language is a template, a binding and a row in `native.json` — including the `service` row the language service reads a file by:
the word a namespace is declared with, the words an import and a definition begin with, whether its imports are quoted, and the block its
manifest keeps its dependencies in. No code changes. Every control answers to a fixed name:
`data-t="nat:…"` for a press and `data-form="nat-…"` for a field. People, keys and the page walker all use the same ones.

## Check it

~~~sh
node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/native-project.test.mjs
node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/circuits.test.mjs
node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/page/consumer-fixtures.test.mjs
~~~

The first holds what the workspace must never do, and makes, types in, saves and reopens a project in each language. The second runs
the language service's nine fixtures on the frontend kernel, one for each of Java, C#, Node and Python, an unsaved edit, two names
followed, a name nothing defines and a file the project lacks. The third reads a file of the design's own Java, C#, Node and Python
projects through the page itself, holding the request it hands the service and the reading it takes back to their flow contracts. It finds a
capability and calls it in each one. The nine
scenes replay with the others in `resolution.test.mjs`, from kept evidence that no client is served. **A replay proves the
screens and the rules. It doesn't prove a provider.** Of everything the scenes show, only the `place-order` circuit's runs
are recorded from a real kernel. The live walk is the owner's, and can start once the providers above are served.
