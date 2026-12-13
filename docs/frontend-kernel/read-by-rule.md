# Reading JavaScript and writing SEJ through the catalogue

**Design proposal for `read-by-rule` · 2026-12-13**

A person asks the coding agent to convert one JavaScript file. The agent should be able to
show which rules recognized the code, which SEJ each rule wrote and what still needs an
answer. Another person should be able to open the same run and verify that explanation
against the same file and rules.

The design extends `read-code-into-circuit`. The API catalogue declares how it reads a file.
The estate database holds the declarations. The SDA runtime kernel executes the declared
Node operation. The identity database keeps the run and evidence. The SFX platform displays
the result and runs the converted SEJ through `node-page` in the browser and desktop.

The [product contract](../sla/product-contract.md#architecture-components-and-vocabulary)
governs those boundaries. The [original request](../request-frontend-kernel-backends-2026-12-12.md#read-by-rule-for-the-catalogue-and-the-estate)
defines the rule credits and sample files. The [adoption record](README.md#catalogue-evidence)
separates local results from staging evidence. The four changes below implement one shared
behavior without adding a service or changing an image.

## What the person sees

In **API catalogue → Consumers → Frontend kernel**, the person opens
**Mechanics detected by rule, and the SEJ written by rule** (`read-by-rule`).
The proposed review shows the active generation and the proposed changes together.
Each row links to the evidence behind its state. Opening the page reads existing evidence
only. The person chooses when to run a check, publish, activate or roll back.

| Change | What the review should show | Evidence that closes it |
| --- | --- | --- |
| 1. Select the parser | Library version, declared operation, port, provider and binding | The selected definitions match the reviewed program and the port resolves to that profile. |
| 2. Declare the syntax operation | The child command, its input and its three steps | A retained invocation through the binding returns the expected successful reading of measured bytes. |
| 3. Revise the reader | The existing path and the new frontend path side by side, with the selected mapping | The original requests keep their answers. A frontend request reaches the child and returns its complete answer. |
| 4. Prove and activate | Each file, writing revision, expected result and observed result | The active catalogue, activation receipt and selected authority agree on all 25 observations. |

## How a person verifies an outcome

**The frontend defines what a person must be able to verify.** The catalogue declares
the reads and evidence needed to support that review.
The same review belongs in both clients. If an essential field is missing, specify the
declaration that will supply it. Keep the field and its purpose visible in the design.

A model can implement a deterministic inspection with the wrong join, namespace or
filter. It can also write a test that repeats the same mistake. Show the claim beside
evidence obtained by a different path. The person must be able to open both sources,
see the comparison and reproduce the decision without trusting a model's explanation.

### Walk the recorded inspection

[Open the visual review of generation 57](read-by-rule-review.html). This design example
uses the [retained qualification](parser/local-qualification.json) and the
[staging record](README.md#outstanding-live-work). Here is the first row as the person
should see it.

| Subject | Read | Reported state | Independent evidence | Decision |
| --- | --- | --- | --- | --- |
| Provider `sidefx:providers/frontend-parser-v1` | `READ` | `ABSENT` | No complete selection for the same estate snapshot was retained with the inspection | **Unverified** |

1. **Check the subject.** Expand the row. Compare the requested kind, namespace and ID
   with the returned identity. Check the environment, catalogue generation and digest,
   estate snapshot, visibility scope and read time on both sides. Two reads of generation
   57 alone do not establish that the estate selection stayed the same.
2. **Check the selection.** Open the independently published list of selected provider
   identities for that namespace. Compare its count and digest with the receipt made
   when that selection took effect. Search across all pages for the exact key. See the
   matching rows, total, pages covered and any omissions. A partial, access-filtered,
   failed or stale read cannot establish absence.
3. **Check that the lookup works.** Pick a provider known to be selected from an
   independent selection receipt in the same scope. Inspect it through the same lookup.
   Compare its returned ID and definition digest with the receipt. An inspection that
   always returns `ABSENT` fails this control. A passing control alone cannot prove the
   target is absent.
4. **Follow the references.** Open the port's selected binding, profile, dependency and
   artifact identities. A binding that names a missing provider is a visible unresolved
   reference. A stored provider with no binding is a different finding. Neither is proof
   of a working parser.

### How the review decides

| Inspection claim | What the independent evidence shows | What the person sees and can do |
| --- | --- | --- |
| `ABSENT` | Complete selection excludes this exact key, the control passes and there are no conflicting references | **Confirmed absent in this selection.** Review creation against this snapshot. This says nothing about historical definitions. |
| `ABSENT` | A current provider definition exists for the key | **Conflict.** Open that definition beside the inspection and correct the lookup. Do not create a duplicate. |
| `DECLARED` | The control passes and the exact key and digest agree with the independent selection and the definition read back by digest | **Declaration confirmed.** Inspect binding and execution separately. |
| `DECLARED` | Complete selection excludes the key or returns another digest | **Conflict.** Show the differing key or digest and the two source records. |
| Either | The scope changed, the control failed or coverage is incomplete | **Unverified.** Name the missing check. Refresh only the affected reads against one snapshot. |

Keep a disagreement visible even if another check is missing. Show the status in words
as well as color. A person can inspect either record without admitting a run. A decision
that depends on the claim stays open until the comparison holds. Recheck the expected
selection on submission so a concurrent change cannot turn an old result into approval.

### Evidence the backend must provide

These are proposed read contracts. They can be delivered through existing or additional
catalogue declarations. The API host and SDA runtime kernel stay unchanged.

| What the person opens | What the published read must return |
| --- | --- |
| Inspection | Requested and returned identity, state, definition digest when present, read status, selection scope and a reference to the original response. Keep a missing result distinct from a reported absence. |
| Selected identities | A complete list for the estate snapshot, obtained independently of the inspection's lookup. Include kind, namespace, IDs, definition digests, page coverage and visibility scope. |
| Selection receipt | The selection event's own snapshot ID, record count and digest of the ordered identity list. Keep this evidence at selection time so the inspection cannot generate its own expected answer. |
| Resolution | Port, binding, provider entry, profile, program dependency, operation and artifact digests, each with its selected definition and revision. Show which link failed to resolve. |
| Observed behavior | Run ID and parent or child relationship, selected identities actually used, measured input and returned result, fixture ordinal when applicable, and links to retained evidence. Show only permitted fields and safe references for protected values. |

For the proposed selection receipt, sort the full keys by kind, namespace and ID.
Reject duplicate keys. Hash the canonical JSON array of those keys and their selected
definition digests. The review independently repeats that calculation over the returned
pages. A zero-row response alone never qualifies as a complete selection.

Show **expected**, **observed**, **first
difference** and **source** on each row. For a digest mismatch let the person expand
the differing fields of the underlying documents. Preserve the original evidence and
the comparison rule revision so a later correction can be explained.

### Apply the same check to all four decisions

| Decision | What to compare visually | False positive this catches |
| --- | --- | --- |
| Provider and port | Follow the reviewed port to the selected entry. Compare its dependency and artifact digests with the ones the run resolved. | The correct provider exists but a different profile or library runs. |
| Syntax operation | Select a detection. Highlight its exact span in the original attachment beside the syntax kind, rule and emitted form. Check the file digest and the child run's actual input. | A successful parse used different bytes or credited the wrong line. |
| Reader integration | Open the parent and child runs side by side. Compare their file, mapping, writing revision, sources, boundaries, trace and holes. Open an ordinary request to check its original path. | The parent returns a plausible cached answer or silently takes the ordinary path. |
| Activation | Expand the count into one row per required case. Compare the independently retained expectation, manifest input and observed receipt by command, ordinal, file and revision. Distinguish missing, mismatched and matched cases. | Repeated results, stale receipts or copied expectations make the total look complete. |

**Acceptance check for the review.** Use retained records to challenge both directions.
An always-absent lookup must fail on a known selection. An always-present lookup must fail
on a key independently shown to be outside that selection. A truncated list must lose
its confirmation. A changed binding must remain visible even when the parser gives the
expected answer. A missing observation cannot be filled by counting another case twice.
Exercise these comparisons locally against evidence. They never count toward live
qualification or require the person to introduce a fault in staging.

## How one request travels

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

The solid arrows trace a successful request. The dotted arrows show where the selected
declarations determine the answer. The agent can change the questions. It cannot replace
the program, supply a mapping or choose a provider.

## 1. Declare the dependency, port, provider and binding

**Decision.** Keep the library identity separate from the program that uses it.
The mapping selects a parser with fixed semantics. The provider also runs the detector
and writer, so a change to either must be visible even when Acorn stays at the same version.

| Declaration | What it selects |
| --- | --- |
| [`acorn-v1`](design/acorn-v1.json) | Acorn 8.19.2, its archive and `package/dist/acorn.js` member, their lengths and digests, and the module parsing options. Its `parse` operation names `frontend-parser-v1` as the Node realization. |
| [`DEPENDENCY frontend-parser-v1`](../../tools/frontend-kernel/parser/declaration.mjs) | The trusted Node program for `read`. Its digest covers the pinned parser, detector, writer and answer code. The individual module digests remain inspectable. |
| `frontend-parser-v1-port.v1` | The operation a command can request. The port names a Node implementation by dependency reference. |
| `PROVIDER frontend-parser-v1` | An observation profile for the port. It cites the selected program dependency by definition digest and operation ID. |
| [Binding](../../tools/frontend-kernel/parser/binding.mjs) | The provider entry cites the selected provider definition digest. The binding associates the port with the exact profile ID, profile digest and implementation reference. |

**How selection works.** The catalogue authors complete declarations and the estate stores
them through its persistence contract. The proposed authoring action takes the reviewed
definition, its address and the expected predecessor or expected absence. It returns a
receipt identifying the stored definition. Repeating an identical request should return
the same identity. A conflicting predecessor requires a fresh comparison.

1. Present the generated program dependency and port. Read the selected dependency by
   digest. Check its kind, namespace, ID, current revision and complete semantics.
2. Build the provider profile using that returned digest. After selection, inspect the
   provider and read its definition by digest. Compare its contents with the reviewed profile.
3. Produce the binding only after both comparisons pass. Verify the selected port and
   profile together through the child invocation in item 2.

Before proposing creation or replacement, [verify the claimed selection](#how-the-review-decides).
The [plan generator](../../tools/frontend-kernel/parser/binding.mjs) models the order of
the declarations. The catalogue authors the change directly, respecting its
[check against indirect estate authoring](../../live-circuit/circuit/api-catalogue/data/checks.json).

## 2. Declare the syntax operation

**Decision.** Give the parser one child command, `parse-frontend-syntax`. It receives a
request assembled by the parent reader. The submitting client supplies the attachment and
questions. Only the declared reads select the mapping, provider and trusted program.

| Step | Contract |
| --- | --- |
| `prepare` | Pass the `request` object from `parse-frontend-syntax-request.v1`. It carries the file name, source, byte count, digest, archive and member digests, mapping, authority, frontend questions and preparation status. |
| `read` | Resolve the selected Node provider. Require `READY` and matching artifact identities. Run the trusted program in memory. Acorn parses the submitted text as data. The detector and writer consume the syntax tree. |
| `answer` | Return the complete [`agent-occurrence.v1` answer](parser/answer.js) to the parent, including any named refusal. |

The [program](../../tools/frontend-kernel/parser/declaration.mjs) gives `node:vm` a fixed
script, disables dynamic string and WebAssembly code generation and limits evaluation to
ten seconds. It never evaluates the submitted file, installs a package or starts a child
process. A child **command** here is a declared invocation within a run.

**Proof.** Exercise the binding with a measured retained file. Compare the successful
answer with the file digest, parser version, authority and expected detections. Separately
check that a changed artifact, invalid syntax and an undeclared writing revision are
refused. These negative checks cannot satisfy a successful reading. A missing dependency
must be identifiable in the evidence so the person can return to the exact declaration.

## 3. Revise `read-code-into-circuit`

**Decision.** Preserve the existing command and its ordinary JavaScript and TypeScript
behavior. Select the frontend path only when the root `frontend` value is an object.
The [reader proposal](../../tools/frontend-kernel/reader.mjs) keeps the nine step names
and four invocation steps. It changes what the five transformations prepare or return.

### Select the rules once for the generation

Extend [`node-syntax-mappings.v1` revision 2](design/node-syntax-mappings.v1.r2.json)
with detection rules, plain reads, boundaries, writing templates, the parser reference
and the [model turn contract](../../live-circuit/circuit/agent/frontend/contracts/frontend-turn.schema.json).
The proposed authority revision is 3. **The authority revision selects the ruleset.
A writing revision selects behavior within that ruleset.** This proposal covers writing
revisions 1–3. Later locally qualified module rules need their own evidence when proposed.

The proposed `store-frontend-reading` command stores four records together through the
[passive storage contract](authority/README.md). They are the forward authority, the
`acorn-v1` declaration, the archive and its parser member. Compare all four returned
documents and digests. A stale authority or journal rolls back the write. These records
are separate from the provider registration in item 1.

Revise `read-declaration` and the frontend reader together so both resolve the same
authority. A lookup by the old digest still returns its historical definition. Unrelated
declarations keep the existing lookup. Until activation, stored candidate documents
cannot select themselves.

### Follow one file through the reader

| Existing step names | Frontend behavior | Evidence passed forward |
| --- | --- | --- |
| `check → measure` | [Decode the attachment](reading/measure.sql), check that the original bytes round-trip as UTF-8 and compare SHA-256 without normalizing line endings. | `MEASURED` with file, source, byte count and digest |
| `parse → parsed` | [Check the dependency](reading/dependency.sql) and hash the stored archive and member bytes. | `VERIFIED` with both artifact digests |
| `observe → observed` | [Select the mapping](reading/select.sql) by the generation's pin. Check the predecessor and parser reference. | `READY` with the mapping and authority identity |
| `name → named` | Merge only the frontend questions into the verified request and invoke `parse-frontend-syntax`. | The child's result |
| `answer` | Return the result unchanged. | `READ`, `WRITTEN` or `REFUSED` with its reason |

A failed check stays failed. Bytes that disagree with the submitted digest return `DIGEST_MISMATCH`.
A stale selection returns `MAPPINGS_NOT_DECLARED`. Neither path falls through to the
ordinary reader or substitutes an earlier answer.

**The clock example.** Supply the original `circuit/playback-clock.js` attachment as
`file.name`, `file.digest` and base64 `file.content`. The following requests illustrate how
the same input serves inspection, conversion and reproduction.

| Fields in `frontend` | Expected answer |
| --- | --- |
| `includeSource: false` alone | `READ` with 713 syntax nodes, 82 detections, 634 plain reads and no unresolved model questions. A node can have several detections. |
| Add `model` with established names, types and crash-only failures | `READ` also carries the default writing, 10 sources at writing revision 3. |
| Also specify `revision: 3` | `WRITTEN` carries the same writing as the default. |

The writing includes `sources`, `app`, `original`, `trace`, `holes` and revision `n`.
Every form has a rule, plain-read or model credit. The model cannot supply steps, views
or provider calls. The [agent loop](../../live-circuit/circuit/agent/js/frontend-loop.js)
checks the spec sentences separately. A hole remains visible until a rule can write it.
For the conversation's file view, request the source as well. The page checks its bytes
against the original file digest before displaying it.

**Try a visual check.** In [the example](read-by-rule-review.html), expand **Trace a file**.
On [line 58](../../live-circuit/circuit/retirement/playback-clock.js#L58), the optional
access ends at `?.at`. The `nullish` detection extends through `?? this.position`.
Follow its credit to `playback-clock-gap` → `next-1`. A test of truthiness would
incorrectly replace a frame time of zero. Check that the SEJ tests for a missing
value and preserves zero. A matching detection count could hide that error.

## 4. Prove the behavior and activate it

**Decision.** Establish `read-by-rule` from the active commands and observed answers.
The [consumer](../../live-circuit/circuit/api-catalogue/data/consumers/frontend-kernel.json)
binds the complete input and expected answer of every case by canonical digest.

### Order of work in the catalogue

1. **Prepare against the active generation.** Capture its digest, the selected predecessor,
   the provider inspection and the proposed program identity. Review the changes from
   items 1–3. The [catalogue guide](../implementation-skills/frontend-kernel/README.md#catalogue-preparation-and-admission)
   lists the generated documents and commands.
2. **Establish the prerequisites.** Complete provider selection, make the storage and
   syntax commands available through the catalogue, verify storage readback and exercise
   the child. Keep the ordinary reader in service. The [publisher](../../live-circuit/circuit/api-catalogue/js/publication.js)
   resolves invoked commands from the active generation, so the child must be active
   before staging the parent invocation.
3. **Refresh and stage the two reads.** Recheck the active generation, child definition
   and selected digests. Preserve existing invocations and append the child. Stage the
   revised `read-declaration` and `read-code-into-circuit` together. On the consumer,
   **Stage fixtures from JSON** compares and adds the 25 pairs. A stale pair rejects the
   import as a whole. Staging changes only the local draft.
4. **Publish, then activate.** The person reviews the candidate against its predecessor
   and chooses **Publish**. Verify the document writes, candidate digest and unchanged
   active pointer. The person then chooses **Activate** for that candidate. Require the
   activation receipt and read back the active generation before calling the behavior served.

**Resume from the reviewed change.** The person should see one review across generations.
After the child becomes active, compare it with the reviewed definition. If it matches,
reuse it and rebuild the parent against the new generation. Keep completed evidence
visible and reopen only the comparisons whose inputs changed. A different child requires
review. The [draft generator](../../tools/frontend-kernel/reader.mjs) currently expects
a baseline without the child. Supporting the second state is part of the proposed work.

### What the 25 cases prove

The [fixture builder](../../tools/frontend-kernel/catalogue.mjs) reads exact bytes from
Git revision `c9659083b4293666e7102d267c125a095b7d37e0`. Each fixture requests
`includeSource: false`. No expected SEJ is sent as input.

| Cases | Count | Required comparison |
| --- | ---: | --- |
| Other retained JavaScript files | 18 | Complete `READ` result for each original digest |
| Navigation and playback clock, default requests | 2 | Complete `READ` result including the same writing as explicit revision 3 |
| Navigation, revisions 1, 2 and 3 | 3 | Complete `WRITTEN` result for each revision |
| Playback clock, revisions 2 and 3 | 2 | Complete `WRITTEN` result for each revision |
| **Total** | **25** | **All in the same active generation** |

The [activation check](../../live-circuit/circuit/api-catalogue/js/publication.js) joins
each result to its manifest input by fixture ordinal and command. The receipt must name
the activation run, active digest and generation, report `ACTIVATED` and contain no failures.
The [consumer check](../../live-circuit/circuit/api-catalogue/js/consumer.js) matches the
observed input and answer digests. The [importer](../../tools/frontend-kernel/compose.mjs)
also checks the selected authority, parser, complete readings, source digests, call
boundaries, credits and holes at every revision.

A historical writing can match its expected result even when a later revision was needed
for browser parity. The 25 cases prove reproduction. Replacement still requires its own proof.

### Recovery and completion

| Finding | Next action |
| --- | --- |
| The active digest or selected predecessor changed | Read the new basis, compare it with the draft and rebuild affected declarations. |
| An observation differs or is missing | Keep the need open. Locate the first difference by file, revision and step. Correct the declaration or shared rule and repeat the affected check before the full activation proof. |
| A newly active generation regresses a proven path | The person can choose **Roll back** in the catalogue. Read back the selected generation and its receipt before resuming. |

After 25 of 25 match, verify the receipt and selected authority with `catalogue.mjs verify`.
Open a real conversation reading for each pilot in both clients. The [file page](../../live-circuit/circuit/agent/js/frontend-reading.js)
checks its own run, original source digest and selected mapping. It never displays an
activation fixture as a conversation result.

## What repeats for the next file

For a file covered by the selected rules, reuse the same declarations. Read that file,
resolve its questions and compare its generated SEJ with the original on real examples.
Run the 25 catalogue cases when qualifying the shared revision. Each file needs only its own proof.
If a new syntax shape needs a rule, qualify the shared revision separately and keep the
original file active while other [file conversions](sej-authoring.md#generate-sej-from-one-javascript-file)
continue.

Migration requires real browser parity, every outcome reached through the kernel and
approval of the pattern. Its only tracked changes are the adjacent `<name>.sej.json`
with its schema reference and proof, and the unchanged JavaScript moved under
`retirement/` at the same relative path.
