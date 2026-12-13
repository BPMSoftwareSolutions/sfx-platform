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

The last recorded staging check found `frontend-parser-v1` absent and **0 of 25** matches
at generation 57. The [local Node qualification](parser/local-qualification.json) matched
all 25 expected answers. These results answer different questions. The first identifies
what staging served. The second tests the proposed program in isolation.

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

A successful inspection can report `ABSENT`. A locally calculated hash can check content
but cannot establish selection. The current `author-capability` action stores a capability
document. **The additional catalogue work is to admit and select the program dependency,
port, provider and binding with those readbacks.** The [plan generator](../../tools/frontend-kernel/parser/binding.mjs)
already models the order. It performs no registration. The catalogue authors the change
directly, respecting its [check against indirect estate authoring](../../live-circuit/circuit/api-catalogue/data/checks.json).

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

**Resuming after the child is active.** Today's `readerDraft` prepares both commands
from a baseline without the child. It rejects a baseline where the child already exists.
The proposed continuation should compare
the now-active child with the reviewed definition, reuse it when identical, and rebuild
the parent against that generation. A different child requires review. Reusing a stale
publication payload would lose the generation check.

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
