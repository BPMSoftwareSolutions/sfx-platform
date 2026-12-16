# How the coding agent turns JavaScript into SEJ

**Proposed design for `read-by-rule` · December 13, 2026**

A frame in a replay can start at time zero. If the coding agent converts the playback
clock to SEJ, how can you tell whether it preserved that zero or accidentally treated
it as a missing value?

You should be able to select the expression in the original file, see the rule that
translated it and follow that rule to the exact step in the SEJ. Someone else should
be able to open the same run and check your conclusion.

[Try the clock example](read-by-rule-review.html) or [see what the team has verified](README.md#catalogue-evidence).

## What you should be able to check

The review starts in **API catalogue → Consumers → Frontend kernel**. Open **Mechanics
detected by rule, and the SEJ written by rule** (`read-by-rule`). The design puts the
active catalogue and the proposed changes side by side. Each result opens the evidence
behind it.

| Your question | Where to look |
| --- | --- |
| Which parser will run? | Follow the port to the provider and compare the selected program and library versions with the ones you reviewed. |
| Did the parser read my file? | Compare the file's digital fingerprint, called a digest, with the digest of the bytes the parser received. Select a finding to highlight the original code. |
| How did that code become SEJ? | Follow a rule from the code to the form it wrote. Check what the model supplied and what the writer left unresolved. |
| What changed on activation? | Compare the expected and observed answers for all 25 cases in the active catalogue. |

Opening the review reads existing records. You decide when to run a check, publish a
change, activate it or roll it back. The browser and desktop should give you the same
evidence and the same choices.

### Follow a line of the playback clock

In the [visual review](read-by-rule-review.html), expand **Trace a file**. Look at
[line 58 of the original](../../live-circuit/circuit/retirement/playback-clock.js#L58).

```js
const next = this.timeline.frames[this.index]?.at ?? this.position;
```

The reader found two things on that line. The optional access ends at `?.at`. The
`nullish` rule covers the longer expression through `?? this.position`. It tells the
clock to use the current position if the frame time is missing.

Follow that rule to `playback-clock-gap` → `next-1`. If the SEJ simply asked whether
the time was truthy, it would discard zero. Check that the step tests for a missing
value and keeps zero. Both translations could give you the same count of detections.
Looking at the condition tells you which behavior you have.

### What did the reviewer actually see?

People and coding agents both verify the screen visually. The reviewer must look at
the rendered view or a capture of it. A test can find the right words in the page
even when a panel hides them.

Record who operated the controls and who looked at the result. If an agent reviews
a screenshot from an earlier run, identify that run and describe what the agent saw
in the image. If the record doesn't say who took the action, leave that part open.

For each check, the review should answer four questions.

- **Who checked what?** Identify the person, agent or automated test, the client, the
  screen and the date. Say whether this was a design example, a replay or a live session.
- **What did they do and see?** Name the control, the action and the visible result.
  If a test only compared values, say which values it compared.
- **What did they compare it with?** Link the screen or capture to the original file,
  the selected revision and the independent record that supports the conclusion.
- **What remains open?** Name the part that couldn't be seen, the missing evidence or
  the disagreement. Keep the owner's approval separate from the reviewer's finding.

For example, in the [local review](README.md#agent-review-of-the-local-design-example)
the agent saw **Unverified** beside the provider and **Evidence missing** under
**Independent selection**. That verifies how the page explained the uncertainty.
To establish whether the provider exists, the agent needs the independent records below.

## How to tell whether a result is reliable

A model can write a lookup that searches the wrong namespace every time. It can also
write a test that repeats the mistake. You need a way to check the answer independently.

**The frontend defines what you need to see.** If a published read omits evidence you
need, the design calls for the catalogue to supply it. Keep the missing evidence visible
and explain which decision depends on it.

### Walk the recorded inspection

The [December 16 check](README.md#parser-check-on-december-16-2026) found the
provider on staging and identified its profile in a retained run. The example
below concerns an earlier selection.

The [staging record](README.md#the-converter-on-staging) for catalogue generation 57 says the
inspection completed and reported `ABSENT`. Should you create the provider?

**There isn't enough evidence to decide.** The [saved record](parser/local-qualification.json)
contains the inspection's answer. It lacks a complete, independent list of the providers
selected at the time. Here's how the proposed review would show the result.

| Provider | Did the inspection answer? | What did it report? | Can we confirm it? |
| --- | --- | --- | --- |
| `sidefx:providers/frontend-parser-v1` | Yes · `READ` | `ABSENT` | **Unverified.** The provider list for this snapshot is missing. |

To check the claim, open both records in the review.

1. **Are you looking at the same provider?** Compare the requested kind, namespace and
   ID with the returned values. Check the environment, catalogue generation and digest,
   estate snapshot, access scope and read times. The estate selection can change while
   the catalogue stays at generation 57.
2. **Is the list complete?** Compare the number of entries and the list digest with the
   receipt recorded when the selection took effect. Check every page for the exact key.
   A missing page, a filter that hides entries or an outdated list leaves the question open.
3. **Can the lookup find a provider you know is there?** Choose another provider from
   an independent selection receipt for the same scope. Run the same lookup and compare
   its ID and definition digest with the receipt. This catches a lookup that always
   returns `ABSENT`. A successful lookup answers this question about the other provider only.
4. **What points to this provider?** Follow the port to its binding, profile, dependency
   and artifacts. A binding can point to a missing provider. A provider can also exist
   without a binding. You still need a run to show which program the port calls.

### How the review decides

| Inspection | Independent check | What you can conclude |
| --- | --- | --- |
| `ABSENT` | The complete selection excludes this key, the known provider check passed and no references conflict. | **Confirmed absent in this selection.** You can review a proposal to create it. Earlier definitions may exist. |
| `ABSENT` | The selection contains a current definition for this key. | **Conflict.** Compare the definition with the lookup before creating anything. |
| `DECLARED` | The known provider check passed. The selected key and digest match the definition retrieved by digest. | **Declaration confirmed.** Check the binding and the run separately. |
| `DECLARED` | The complete selection excludes this key or gives a different digest. | **Conflict.** Open both records at the first difference. |
| Either | The scope changed, the known provider check failed or the evidence is incomplete. | **Unverified.** Refresh the affected reads against one snapshot. |

Show each result in words as well as color. Keep a conflict visible even when another
check is incomplete. Leave decisions that depend on the claim open until the comparison
succeeds. When someone submits a change, check the selection again in case it changed
during the review.

### Evidence the backend must provide

The following read contracts describe what the review needs. The catalogue can meet
them by extending a declaration or adding one.

| Record | What it must show |
| --- | --- |
| Inspection | Requested and returned identities, read status, reported state, definition digest when available, scope and a link to the original response. Distinguish a missing response from a reported absence. |
| Selected providers | All identities selected for the same estate snapshot, obtained independently of the lookup. Include kind, namespace, ID, definition digest, page coverage and access scope. |
| Selection receipt | The snapshot ID, count and digest of the ordered list recorded when the selection took effect. This gives the reviewer an expectation that predates the inspection. |
| Binding and dependencies | The port, binding, provider entry, profile, program dependency, operation and artifact digests. Show each selected definition and revision, including where resolution failed. |
| Run evidence | Parent and child run IDs, the definitions actually used, measured input, result, fixture position when applicable and links to the saved evidence. Show only permitted fields and safe references to protected values. |

To check completeness, sort the keys by kind, namespace and ID. Reject duplicates.
Hash the canonical JSON array of keys and their selected definition digests. The review
repeats this calculation over all returned pages and compares the result with the
selection receipt. An empty response alone proves nothing about the selection.

For each comparison, show **Expected**, **Observed**, **First difference** and **Source**.
If two digests differ, let the reviewer expand the fields that changed. Keep the original
evidence and the revision of the comparison rule so someone can explain a later correction.

### How to test the review itself

Use saved evidence to check whether the review catches these mistakes. These local
tests require no changes to staging and do not count toward activation.

| What could go wrong? | What the review must reveal |
| --- | --- |
| A lookup always reports the same state. | Test a known selection and a key independently shown to be outside it. One of the two must expose the error. |
| The last page of providers is missing. | The review withdraws confirmation and identifies the gap in coverage. |
| The right provider exists but another profile or library ran. | The selected binding or artifact digest differs from the run's, even if the parser returned the expected answer. |
| The parser used the wrong bytes or credited the wrong line. | The file digests or highlighted source spans disagree with the child run's input and the rule's output. |
| The parent reused an earlier answer or took the ordinary path. | Compare the parent and child runs by file, mapping, writing revision, sources, call boundaries, credits and unresolved code. Check an ordinary request separately. |
| An activation reused a result, copied an expectation or cited an older receipt. | Match each case to a distinct observation by generation, command, position, file and revision. Mark missing results separately from mismatches. |

## How one request travels

The coding agent submits the attachment and questions to `read-code-into-circuit`.
The API catalogue defines the steps. The estate database stores the declarations,
and the SDA runtime kernel runs the declared Node operation. The identity database
keeps the run and its evidence. The SFX platform displays the result and runs the
converted SEJ through `node-page` in the browser and desktop.

```mermaid
flowchart TD
    A["Coding agent · file attachment and questions"] --> B["read-code-into-circuit"]
    B -->|"No frontend object"| C["Existing reader"]
    B -->|"Frontend object"| D["Measure original bytes"]
    D --> E["Verify Acorn archive and member"]
    E --> F["Read the selected Node mapping"]
    F --> G["parse-frontend-syntax"]
    G -->|"frontend-parser-v1-port.v1"| H["Bound Node provider · read"]
    H --> I["Reading, optional SEJ and form credits"]
    I --> J["Coding agent · inspect the retained run"]
    K["Estate declarations"] -.-> E
    K -.-> F
    K -.-> H
```

Solid arrows follow a successful request. Dotted arrows show which decisions the
declarations control. The agent can change the questions. It cannot supply its own
mapping, replace the program or choose the provider.

The [product contract](../sla/product-contract.md#architecture-components-and-vocabulary)
defines these responsibilities. The [original request](../request-frontend-kernel-backends-2026-12-12.md#read-by-rule-for-the-catalogue-and-the-estate)
specifies how to credit each form and which files to test. The four decisions below
use the existing API host and SDA runtime kernel without changing either image.

## 1. Declare the dependency, port, provider and binding

Which version of the parser ran? Knowing the Acorn version answers only part of that
question. The program also detects patterns and writes SEJ. Its behavior can change
even if Acorn stays the same.

The catalogue therefore identifies the library and the program separately. A **port**
names the operation a command needs. A **provider** implements it. The **binding** tells
the runtime kernel which provider to use for that port.

| Declaration | What to check |
| --- | --- |
| [`acorn-v1`](design/acorn-v1.json) | Acorn 8.19.2, its parsing options and the lengths and digests of the archive and `package/dist/acorn.js`. The declaration names `frontend-parser-v1` to perform `parse` in Node. |
| [`DEPENDENCY frontend-parser-v1`](../../tools/frontend-kernel/parser/declaration.mjs) | The program that performs `read`. Its digest covers the parser, detector, writer and answer code. You can inspect each module's digest. |
| `frontend-parser-v1-port.v1` | The port refers to the Node implementation through the program dependency. |
| `PROVIDER frontend-parser-v1` | The provider profile identifies the port, the selected dependency's definition digest and the operation ID. It classifies the operation as an observation. |
| [Binding](../../tools/frontend-kernel/parser/binding.mjs) | The provider entry identifies the selected provider definition by digest. The binding connects the port to the profile ID, profile digest and implementation reference. |

### How a change takes effect

Before creating or replacing a declaration, [verify what the estate has selected](#how-the-review-decides).
The catalogue prepares the complete definition, its address and the expected previous
definition or confirmed absence. The estate stores the definition through its persistence
contract and returns a receipt identifying it. Repeating the same request should return
the same identity. If the previous definition changed, review the difference first.

The [plan generator](../../tools/frontend-kernel/parser/binding.mjs) follows this order.

1. Review the program dependency and port. Retrieve the selected dependency by digest.
   Check its kind, namespace, ID, current revision and full contents.
2. Build the profile with the digest the estate returned. Once the estate selects the
   provider, inspect it and retrieve its definition by digest. Compare the definition
   with the profile you reviewed.
3. Create the binding only after both comparisons pass. Use the child command below
   to check which profile the port actually calls.

The dependency, port, provider and binding are declared through `apply-declared-change`, the route the
[authoring SLA](../sla/authoring-sla.md) admits. The catalogue's [authoring check](../../live-circuit/circuit/api-catalogue/data/checks.json)
rules out a catalogue command that calls an estate writer, which is a different thing.

## 2. Declare the syntax operation

The reader calls `parse-frontend-syntax` to parse one file. This child command keeps
the source under review separate from the program that processes it. The client sends
the attachment and its questions. The declarations determine which rules and program run.

| Step | What happens |
| --- | --- |
| `prepare` | Take `request` from `parse-frontend-syntax-request.v1`. It contains the file name, source, byte count and digest, both artifact digests, the mapping, its authority, the questions and the preparation status. |
| `read` | Require `READY` and matching artifact identities. Resolve the bound Node provider and run the trusted program in memory. Acorn parses the file as data. The detector and writer use the resulting syntax tree. |
| `answer` | Return the complete [`agent-occurrence.v1` answer](parser/answer.js) to the reader. If the command refused the request, preserve the reason. |

The [Node program](../../tools/frontend-kernel/parser/declaration.mjs) gives `node:vm`
a fixed script. It disables dynamic string and WebAssembly code generation and limits
evaluation to ten seconds. It never executes the submitted file, installs a package
or starts a child process. The child command runs within the declared invocation.

**How to verify it.** Use a saved file with a known digest. Open the child run and
compare the bytes it received, the parser version, the selected rules and the
detections with the expected values. If a dependency is missing, the evidence must
identify it. Test separately that the command refuses changed artifacts, invalid syntax
and unknown writing revisions. Those refusals cannot count as a successful reading.

## 3. Revise `read-code-into-circuit`

Existing JavaScript and TypeScript requests should keep working. The [proposed reader](../../tools/frontend-kernel/reader.mjs)
takes the new path only when `frontend` is an object at the root of the request. It
keeps all nine step names and all four calls. The other five steps change what they
prepare for each call or return to the client.

### Which revision matters?

The **authority revision** identifies the collection of rules the estate selected.
The **writing revision** identifies which version of those rules produced a particular
translation. You need both to reproduce a result.

The proposal extends [`node-syntax-mappings.v1` revision 2](design/node-syntax-mappings.v1.r2.json).
Authority revision 3 adds detection rules, direct translations for simple syntax,
module boundaries, writing templates, the parser reference and the
[model's question contract](../../live-circuit/circuit/agent/frontend/contracts/frontend-turn.schema.json).
It covers writing revisions 1–3. Later module rules tested locally need their own
evidence when proposed for the catalogue.

The proposed `store-frontend-reading` command stores four records together under the
[storage contract](authority/README.md). They are the new authority, the `acorn-v1`
declaration, the archive and the parser file inside it. Compare all four returned
documents and digests. A change to the expected authority or journal rolls back the
write. Registering the provider remains a separate step.

Revise `read-declaration` and the frontend reader together so both select the same
authority on activation. The old digest still retrieves its historical definition.
Unrelated lookups keep their existing behavior. Storing the proposal alone leaves
the current selection unchanged.

### Follow one file through the reader

| Steps | Check | Result passed to the next step |
| --- | --- | --- |
| `check → measure` | [Decode the attachment](reading/measure.sql). Verify that UTF-8 conversion preserves the original bytes and compare SHA-256 without changing line endings. | `MEASURED` with file, source, byte count and digest |
| `parse → parsed` | [Check the dependency](reading/dependency.sql) against the stored archive and parser file. | `VERIFIED` with both artifact digests |
| `observe → observed` | [Look up the rules](reading/select.sql) selected for this generation. Check the previous definition and parser reference. | `READY` with the mapping and authority |
| `name → named` | Add only the frontend questions to the verified request. Call `parse-frontend-syntax`. | The child's answer |
| `answer` | Return that answer unchanged. | `READ`, `WRITTEN` or `REFUSED` with the reason for refusal |

If the bytes disagree with the submitted digest, the reader returns `DIGEST_MISMATCH`.
A stale mapping returns `MAPPINGS_NOT_DECLARED`. In either case, the reader preserves
the failure. It cannot substitute a previous answer or switch to the ordinary path.

### What the clock request returns

The attachment for `circuit/playback-clock.js` carries `file.name`, `file.digest` and
base64 `file.content`. What comes back depends on what the agent asks for.

| Request in `frontend` | Expected result for the saved clock |
| --- | --- |
| Inspect the file with `includeSource: false`. | `READ` with 713 syntax nodes, 82 detections, 634 plain reads and no unresolved model questions. A single node can have several detections. |
| Add `model` with the established names, input types and failures seen only when the code crashed. | `READ` also returns the default SEJ, 10 sources at writing revision 3. |
| Also specify `revision: 3`. | `WRITTEN` returns the same SEJ as the default request. |

Look inside the result for the generated `sources`, their application and original
call boundaries (`app` and `original`), and the writing revision `n`. The `trace`
credits each form to a rule, a plain read or the model. A plain read translates a
syntax kind directly. The `holes` list shows what the rules could not translate.

The model cannot supply steps, views or provider calls. The [agent loop](../../live-circuit/circuit/agent/js/frontend-loop.js)
checks the proposed feature description separately. The file view also requests the
source and checks its digest before displaying it.

## 4. Prove the behavior and activate it

The catalogue can store a change before anyone uses it. To tell whether a change took
effect, compare the active generation with its activation receipt and the selected rules.

### Order of work in the catalogue

1. **Review the starting point.** Record the active catalogue digest, the selected
   previous definition, the provider inspection and the proposed program's identity.
   The [catalogue guide](../implementation-skills/frontend-kernel/README.md#catalogue-preparation-and-admission)
   lists the documents and commands for the first three decisions.
2. **Verify the child command.** Select the provider, make the storage and syntax
   commands available, compare the stored documents and run the child. The ordinary
   reader stays in service. The [publisher](../../live-circuit/circuit/api-catalogue/js/publication.js)
   looks up commands in the active generation, so the child must be active before the
   parent can call it.
3. **Stage the two reader changes.** Check the new generation, child definition and
   selected digests. Keep the existing calls and add the child. Stage `read-declaration`
   and `read-code-into-circuit` together. **Stage fixtures from JSON** checks all 25
   pairs before adding them to the local draft. One stale pair rejects the entire import.
4. **Publish, then activate.** When you choose **Publish**, check that the catalogue
   stored the reviewed documents and candidate digest and that the active generation
   stayed the same. Choose **Activate** for that candidate. Compare the activation
   receipt with a fresh read of the active generation.

You should be able to resume the same review after the child becomes active. Reuse it
if its definition matches, then rebuild the parent against that generation. Keep earlier
evidence visible and reopen only the comparisons whose inputs changed. If the child
differs, review the difference. The [draft generator](../../tools/frontend-kernel/reader.mjs)
currently expects the child to be absent. Resuming with an active child is proposed work.

### What the 25 cases prove

Can the reader reproduce the expected result for the same file and revision?
The [fixture builder](../../tools/frontend-kernel/catalogue.mjs) takes the original bytes
from Git revision `c9659083b4293666e7102d267c125a095b7d37e0`. Each request specifies
`includeSource: false` and omits the expected SEJ. The [consumer](../../live-circuit/circuit/api-catalogue/data/consumers/frontend-kernel.json)
identifies each complete input and expected answer by its canonical digest.

| Cases | Count | Required comparison |
| --- | ---: | --- |
| Other retained JavaScript files | 18 | Complete `READ` result for each original digest |
| Navigation and playback clock, default requests | 2 | Complete `READ` result including the same writing as explicit revision 3 |
| Navigation, revisions 1, 2 and 3 | 3 | Complete `WRITTEN` result for each revision |
| Playback clock, revisions 2 and 3 | 2 | Complete `WRITTEN` result for each revision |
| **Total** | **25** | **All in the same active generation** |

The [activation check](../../live-circuit/circuit/api-catalogue/js/publication.js) pairs
each result with the manifest input by command and fixture position. The receipt must
identify the run, active digest and generation, report `ACTIVATED` and list no failures.
The [consumer check](../../live-circuit/circuit/api-catalogue/js/consumer.js) compares
the observed input and answer digests with the expected pair. The [importer](../../tools/frontend-kernel/compose.mjs)
checks the selected authority, parser, full readings, source digests, call boundaries,
credits and unresolved code at every revision.

An earlier revision can reproduce a known browser error exactly. That satisfies the
reproduction check. Replacing the JavaScript requires a separate comparison in the browser.

### What to do when results differ

| Finding | Next action |
| --- | --- |
| The active catalogue or previous definition changed. | Read the new versions, compare them with the draft and rebuild the affected declarations. |
| An answer differs or is missing. | Leave the decision open. Find the first difference by file, revision and step. Correct the declaration or shared rule. Repeat the affected check before the full activation check. |
| A newly active generation breaks a previously verified path. | You can choose **Roll back**. Check the selected generation and its receipt before resuming. |

When all 25 cases match, run `catalogue.mjs verify` against the activation receipt
and selected authority. Open a real conversation for each pilot in both clients.
The [file page](../../live-circuit/circuit/agent/js/frontend-reading.js) checks the
conversation's own run, source digest and mapping. An activation fixture cannot supply
the conversation's result.

## What repeats for the next file

Use the selected rules to read the file, answer its questions and compare the SEJ
with the original on real examples. The 25 catalogue cases apply to the shared
revision. Each new file needs its own proof.

If the writer encounters syntax it cannot translate, keep that file active and qualify
the rule change separately. Other [conversions](sej-authoring.md#generate-sej-from-one-javascript-file)
can continue.

Before retirement, every browser example must match, fixtures must reach every outcome
through the kernel and the owner must approve the pattern. The migration adds the adjacent
`<name>.sej.json` with its schema reference and proof, and moves the original unchanged
under `retirement/` at the same relative path. Those are the only tracked changes.
