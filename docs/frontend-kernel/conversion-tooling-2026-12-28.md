# What deterministic tools make conversion to SEJ simple and cheap, 2026-12-28

An analysis for the owner and the engineers working on the frontend kernel. It answers one
question: which deterministic SEJ projects must exist before converting a console file to SEJ
is cheap to run and simple to finish.

The owner's constraint governs it: **a tool that relies on inference is disqualified.** So every
existing tool below is classified, and the model's actual share of what gets written is measured
rather than argued.

**Claim levels.** *source* — read from the repository at `60692f0c`. *run* — read from the live
product (staging) today. *measured* — computed over the repository's own files. *reported* —
taken from a dated record in `docs/`, not re-verified here. No claim rests on a conversion being
replayed structurally.

---

## 1. Three findings, all measured

### 1.0 What is left as code is the dependency closure, not missing syntax rules

*(run — the product's own hole record, 8 partial files, 4,394 places; §7.2)*

**88.3% is CALLS and NAMES FROM OTHER FILES. 0.8% is an unmatched node kind.** So no amount of new
syntax rules moves this. Every one of the 19 leaf files converted whole; the upper layers that
call into them did not. **Conversion order is the largest available lever, and it costs nothing.**


### 1.1 The model's share of written SEJ is 0.9%, and it does exactly two jobs

*(measured, over all 22 installed `.sej.json` conversions)*

Every form the reader writes is credited to its source — `by: rule | read | plain | model`
(`agent/js/frontend-loop.js:392`). Counting every credit in every installed conversion:

| credit | count |
|---|---|
| `rule` | 12,073 |
| `plain` | 1,605 |
| **`model`** | **119** |

**0.9%.** Six of the twenty-two files carry no model credit at all. And every model-written form
is one of exactly two kinds:

- **`name` — 40.** Outcome ids.
- **`type:<field>` — 71.** Input types.
- 8 unattributed.

**Not one is an operator, a step, a provider, a view field or a `when`.** The fence described in
the governing documents holds in the artifacts.

So the distance between today's path and a deterministic one is **two jobs and 111 forms**:
name an outcome by rule, and type an input by rule. Close those and the model's share of written
SEJ is zero. Nothing else needs replacing.

### 1.2 Conversion is already cheap. Finishing a conversion is impossible

*(source, run)*

A file's stage is decided at `tools/frontend-kernel/migration.mjs:66` from `row.read`, set at
`:238` as `kept().reading[file].digest === row.digest`. `kept()` (`compose.mjs:37`) reads
`docs/frontend-kernel/design/scenes.json.gz` — a committed binary blob.

That blob holds **20 reading entries, every one `circuit/*`, none under `agent/`**
*(measured)*. Every conversion driven today landed in the identity database through
`keep-sej-conversion`. None appears in the blob:

```
Files: 296   Stages: {"prove":24,"host":6,"read":262,"write":4}
```

*(run: `node tools/frontend-kernel/migrate.mjs status`, today)*

The product converts into the identity database; the repository installs from a gzipped blob;
nothing writes from the first into the second. The repository holds only consumers of that blob
and no producer. **Today's conversions moved the chain by zero.**

---

## 2. What a conversion costs today

*(run, measured)*

Driven through the Files screen in the `agent/` folder: four files, then nineteen leaves —
eighteen whole, one partial — with thirty-five upper-layer modules in flight as this is written.
**40 seconds to 2 minutes 40 seconds per file**, one press each, no attention in between.

The three model calls on the path, ranked by cost:

| # | Call | Asked for | Reaches the SEJ? | Cost shape |
|---|---|---|---|---|
| 1 | `inferMeaning` → `ask-model` (`agent/js/infer-meaning.js:64-93`) | step names, title, purpose, groups | **No.** `check` (`:44-58`) admits only `title, purpose, steps, groups, requests`; the result goes to `doc.inspection`. **It contributes none of §1.1's 119 credits** | **One run per source, serial, 2 attempts.** Dozens per console file — the dominant per-file cost |
| 2 | `ask-model` dock round (`agent/js/frontend-loop.js:259-322`) | `names`, `types`, `feature`, `failures`, `holes` | Yes — this is where §1.1's 119 credits came from | Loops until two replies agree by digest (`:232-244`). **Not served today**: `surface.json` `.dock.round.status` is `proposed-for-review`, and the panel reads "Not available yet…" (`:451`) |
| 3 | `ask-system-one` (`agent/js/convert-module.js:29-68`) | one typed choice per untyped input | Yes, narrowly — `checkedTypes` (`:94-117`) sets only `g.type` and throws `WRITING_CHANGED` if anything else moved | One batched run per file, capped at 24 questions / 16,000 characters |

Two observations that decide where effort goes.

**Call 1 is the biggest cost and touches nothing executable.** But without it
`convertedCircuitHtml` returns "Interpretation pending" (`agent/js/frontend.js:865`), so the
converted file cannot be inspected. It is cheap to replace: `reader.json:34-53` already maps every
credit to a stem and `:55-70` every host action to a verb, and `groups` is pure arithmetic over
the 40/8 bounds and the step order.

**Call 3 asks for what the file already states.** `originalsOf` (`frontend-loop.js:52-59`)
prepends the comment above each span, so the model is already shown `@param {string} path` and
asked which type the input is. Every console file carries `// @ts-check`. Meanwhile
`verify-circuit-coverage` reads `g.schema`, never `g.type` (`sej/js/coverage.js:50`), so these
answers buy coverage nothing.

---

## 3. What separates a whole conversion from a partial one

*(measured, with a pre-registered test)*

Of twenty files whose outcome is known, nineteen converted whole and one went partial
(`agent/js/project.js`, 3 of 21 functions, 98 places left as code).

Three hypotheses tested and **ruled out**: **not size** (`resolution.js` is 34,865 bytes and
converted whole; `project.js` is 33,995 and did not); **not construct family** (a thirty-family
census found nothing over-represented in the partial past 2.2× and nothing absent from the whole
set); **not host effects** (`project.js` touches two host globals, `scenarios.js` touches
twenty-six and converted whole).

One variable separates them perfectly. All nineteen whole conversions have **zero re-export
clauses, zero bindingless side-effect imports, zero namespace imports.** `project.js` has one
re-export clause (line 143) and one side-effect import (line 24). This matches the mapping
authority's `observe` section, where every `import` entry carries a binding and `export` is
modifier-based through variable and function declarations — neither covers a re-export clause or
an import that binds nothing.

**A prediction was recorded before the thirty-five-file run reported**: seven partials —
`frontend.js`, `ide.js`, `inspect.js`, `page.js`, `project-files.js`, `scenario-evidence.js`,
`transform-checkpoint.js` — and twenty-eight whole.

> **It was refuted at n=32: 4 right, 3 missed, 2 false. See §7.1.** The separation above is real
> at n=20 but is a correlate, not the rule. §7.2 establishes the actual cause from the product's
> own hole record, and it is not syntax. Read §3 only as the record of a hypothesis that was
> tested and did not hold; the import and export forms are worth adding to `node-syntax-mappings`
> anyway, but they account for 8 of 4,394 places, not for the residue.

---

## 4. What already exists

This is the part the first draft of this analysis got wrong. It read the repository and concluded
that most of the jobs had no tool. **The tools are Project code projects; their bodies are in the
identity database, not here.** Read live from staging today:

### 4.1 Project code projects that already do the work

*(run — each read from `/circuit/agent?frontend=project&project=<id>`)*

| Project | In | Outcomes | Providers | Fixtures |
|---|---|---|---|---|
| **Extract File Mechanics** | `path, digest, source, text, links, left, held, most` | `EXTRACTED · LEFT · NOT_READ` | `sql-database-reader`, `extract-file-mechanics` | 5, incl. "Resume from a stale attachment", "Preserve line numbers across a multiline range" |
| **Resume Source Extraction** | `repository, revision, mode` | `EXTRACTED · PARTIAL · NOT_EXTRACTED` | `read-public-source-repository-v2`, `project-store-v2`, `read-public-source-file-v2`, `sql-database-reader`, `extract-file-mechanics` | — (15 operations incl. `inventory`, `coverage`, `restore`) |
| **Resolve Project Module Exports** | `project, digest, libraries, target` | `LINKED · GRAPH_UNAVAILABLE · EXPORT_MISSING · STALE_IMPORT · ORDER_UNPROVED · TARGET_UNSUPPORTED` | `project-store` | — |
| **Check Against Original** | `action, extraction, circuit, fixtures, ends, original, observed, explained` | `SAME · DIFFERS · NOT_RUN` | `verify-scenario-fixtures` | — |
| **Prepare File Mechanics Revision** | `revision, feature, circuit, bindings, fixtures, runs` | `DOCUMENT_READY · UNAVAILABLE` | `read-declared-capability-document` | — |
| **Repair Source Ranges** | `repository, revision, mode, cases` | `INSPECTED · REPAIRED · EXTRACTED · UNRESOLVED · MISMATCH` | `project-store-v2`, `sql-database-reader`, `extract-file-mechanics` | 8 |
| **Audit Source Extraction** | `repository, baseline, revision` | `ACCOUNTED · IN_PROGRESS · MISMATCH` | `project-store-v2` | — |
| **Account For Steps** | `source, extraction, actions, work, meanings, features, circuits, bindings, fixtures, comparisons` | `TRANSFORMED · EXCEPTION · UNTRANSFORMED` | `read-public-source-repository` | — |
| **Qualify Capability Revision** | `revision, feature, circuit, bindings, fixtures, runs` | `QUALIFIED · FAULTS_FOUND · BASE_STALE · ESTATE_NOT_READ` | `resolve-capability-references`, `read-declared-identities` | **19** |
| **Prepare Project Release** | `prepared` | `READY · REFUSED` | — | 2 |
| **Bind Feature Obligation** | `project, since, revision, evidenceRevision, obligation, requested, action, trigger, binding, ranges` | `BOUND · UNBOUND` | `AuthorityTransformation` | 2 |
| **Retain Scenario Identity** | `project, revision, evidence, choice, prior, action, candidates` | `ACCEPTED · CHOICE_REQUIRED` | `AuthorityTransformation` | 2 |
| **Run Converted Capability** | `capabilityId, authorityGraph, input` | `RAN · DID_NOT_RUN` | `run-declared-graph` | — |
| **Assemble Software** | `contractId, payload` | `BUILT · UNBUILT` | — | 3 |
| **Propose Project Scenarios** | `requestId, project, revision, entry, files, sej` | `PROPOSED` | `AuthorityTransformation`, `bind-feature-obligation`, `resolve-scenario-obligation`, **`ask-model`** | 1 |

**Not one of these names a model provider except `Propose Project Scenarios`.** On the owner's
rule, every other row is qualified.

Two of the 93 projects are **empty placeholders**, not tools: *Extract Code Mechanics v3* and
*Settle Action Meaning* both read "This project has no files yet" at revision `44136fa3`
*(run)*. *Extract Code Mechanics* `8e12232b` is the one to fix; its Gherkin edit is currently
refused by the "recompilation never silently drops an operation" rule
(`agent/js/build.js` ~1288), with no control to confirm a deliberate replacement — a question
already put to the owner *(reported)*.

### 4.2 Declared capabilities, model-free

*(source — each states its own determinism contract)*

`verify-circuit-coverage` ("No model is asked and nothing is written",
`command.mjs:91`), **`generate-fixtures`** (Build's provider table,
`build-software.v1.feature:28`, over `sej/js/paths.js`: "by rule… with no model and no sampling,
so the same circuit and the same database always give the same fixtures"), `compile-gherkin`,
`bind-provider-port`, `assemble-software`, `project-sej-expression`,
`read-expression-into-sej`, `verify-expression-projection`, `apply-circuit-edit`,
`cpython-written-steps-v1`, `sej-expression-language-v1`, `project-store`,
`keep-workspace-layout`, `author-capability`, `store-declaration`, `read-declaration`,
`search-catalogue`, `resolve-scenario-obligation`, `keep-sej-conversion` /
`read-sej-conversion`.

### 4.3 The canonical shape for a new tool

*(source, `docs/coding-agent/verify-circuit-coverage/command.mjs`)*

Command plus a **fixture twin**; own steps read from `form.mjs` by rule, never hand-written;
leaves as programs on `sej-expression-language-v1` pinned by digest; a **published child** doing
the kernel work; the twin mocking exactly one step, so each fixture is a real kernel run with only
its data mocked; **every fixture ending in a success outcome** (`FIXTURE_NOT_SUCCESS` otherwise);
both outcomes answers, never refusals; and a `meaning` string closing with "No model is asked and
nothing is written" — the field to grep when auditing a tool.

---

## 5. Transform is not the route, and why

*(source, reported)*

Transform's job looks adjacent, so it was checked properly. Three facts settle it.

**Transform requires a canonical feature; it does not write one.**
`agent/js/transform-feature.js:74` throws `'Canonical Gherkin required for this revision'`, and
`project-verbs.js:237` refuses on `'Missing or changed feature'`. No console file has a canonical
feature, so Transform stops at its first step. The dated record says so plainly: "Transform
expects a feature it should be writing" *(reported,
`docs/transform-agent/.../where-transform-stops/README.md`)*.

**Routing console conversion through Transform would maximize model calls, not remove them.**
Transform resolves behaviors against *estate declarations*. A console file has none, so every
action returns `NO_MATCH`, which is the exact condition gating the `infer` step. On mp3-editor it
answered `UNTRANSFORMED` with 0 of 6,894 steps claimed *(reported)*.

**Transform is the only one of the nine canonical features that declares a model provider**, and
it declares two — `inference-model` and `wording-model` *(reported)*. Live, its decomposer's
operations are `derive, observe, account, bind, resolve, **infer**, **word**, answer` with
`ask-model` among its providers *(run)*. So `Propose Project Scenarios` is disqualified as a
whole, while six of its eight steps are not.

**What does carry over:** the reader and its mapping authority; the `sej-source` contract; the
`account` step-placement rule; `verify-circuit-coverage`; `generate-fixtures`; the
content-addressed binding; the `by:` provenance tag that made §1.1 measurable; and the
wording-off pattern (`wording-model` is off by default and provably cosmetic).

---

## 6. The tools to build

Revised against §4. Most of what the first draft proposed already exists.

| # | Need | Status |
|---|---|---|
| **0** | **Make a kept conversion the repository's reading evidence** | **BUILD.** Nothing does this. §1.2 |
| **1** | **Name an outcome by rule** | **BUILD.** 40 of the 119 model credits. For throw-backed outcomes `original.throws` already supplies the mapping; only the success name is free |
| **2** | **Type an input by rule** | **BUILD.** 71 of the 119. Cheapest in the set: the forward typer exists (`sej/js/expression.js:150-164`), `kernel/data/kernel.json` types every host request field, the JSDoc is already in the prompt. Only the operand-type table is new |
| **3** | **Name and partition circuit steps by rule** | **BUILD.** Removes the dominant per-file cost (§2 call 1). `reader.json` holds the vocabulary; `groups` is arithmetic |
| **4** | **Record the person's approval against digests** | **BUILD**, unless *Prepare Project Release* (`READY · REFUSED`) already covers it — check first. Today it is `options.includes('--approved')` (`writing/prepare.mjs:23,75`), against the skill's own "A proof cannot grant approval" (`README.md:296`) |
| 5 | List the circuit tree as an inventory | **CHECK FIRST** — *Resume Source Extraction* has an `inventory` operation. Otherwise build: the listing has two hand-landed commits and was refreshed today by a private script |
| 6 | Static import graph with export bindings | **EXISTS** — *Resolve Project Module Exports*, with richer outcomes than proposed |
| 7 | Candidate SEJ document from observed calls | **EXISTS, probably** — *Prepare File Mechanics Revision* (`DOCUMENT_READY · UNAVAILABLE`) |
| 8 | Author fixtures covering every outcome | **EXISTS** — `generate-fixtures`, "no model and no sampling" |
| 9 | Compare an original and its SEJ | **EXISTS** — *Check Against Original* (`SAME · DIFFERS · NOT_RUN`). **No browser host provider needed**, contrary to the first draft |
| 10 | Issue a proof receipt | **CHECK FIRST** — *Qualify Capability Revision* (`QUALIFIED · FAULTS_FOUND · BASE_STALE · ESTATE_NOT_READ`, 19 fixtures) may already be it |
| 11 | Install the file (`.sej.json` + move original) | **BUILD.** `retire.mjs` / `advance.mjs` are scripts; no project found |

### Two rules, not tools

- **Crash-only failure outcomes** — the branches ending in an uncaught throw. Closing this removes
  the one place a model writes an expression the kernel evaluates (§9).
- **Import and export forms** — re-export clauses, bindingless imports, namespace imports (§3).
  Worth adding, but §7.2 measures them at 8 of 4,394 places. Do not expect them to move the residue.

### Build order

**Before anything, change the order of conversion, which costs nothing.** §7.3: every one of the
19 leaves converted whole, 88.3% of the upper layers' residue is calls into them, and conversion
order is the largest available lever on the residue. Convert bottom up, and run *Resolve Project
Module Exports* on a partial file before building anything aimed at holes.

Then: **0 first**, and not close — until a kept conversion reaches the repository, nothing else
changes an outcome. **Then 1 and 2 together**, the whole of the model's measured share, with 2 the
cheapest tool in the set. **Then 3**, which removes the dominant per-file cost. **Then 4**, because
until it exists every install is authorized by a boolean. **Then 11**, last, because its only job
is to refuse what 8, 9 and 10 have not answered.

Two serving defects found on the way are already fixed (§7): `agent/invocation-join.js` and the shared
engine's `adapter.js`, `fit.js` and `glyph-guard.js` were listed in the kernel inventory but absent from
the served route table, so each answered `FILE_UNREADABLE`.

Before building 5, 7 and 10, open the projects named and read their scenarios — three of the
first draft's eleven tools already existed, and these are the remaining candidates.

---

## 7. The thirty-five-file run, and what it settled

*(run, measured)*

Thirty-five upper-layer `agent/js` modules, one press each: **25 whole, 7 partial, 2 failed, 1
unreadable.** Wall clock 6 s to 193 s for a file that answers; `build.js` at 157,943 bytes
converted **50 of 50 functions whole in 193 s**.

Three of those answers were not read by the first driver, whose match pattern covered only
"Converted whole", "Not converted" and "N of N functions converted whole". It logged them as
"(no result in 5 min)". They had all finished, and re-reading each in the app gives *(run)*:

| file | answer |
|---|---|
| `page.js` | 444 places left as code — **partial** |
| `editor.js` (39.0 KB) | **Conversion failed · no complete circuits · 97 gaps · 4 unresolved links** |
| `inspect.js` (139.6 KB) | **Conversion failed · no complete circuits · 239 gaps · 9 unresolved links** |

`editor.js` takes over 9 minutes to answer, against 193 s for a file four times its size, so
conversion time does not follow size.

**"Unresolved links" is the product's own name for the cause §7.2 measures.** A failed conversion
reports them separately from gaps, and these two files are the only ones in the batch to fail
outright.

One defect, now fixed: **`agent/invocation-join.js` answered `FILE_UNREADABLE` in 6 s** because the
kernel inventory listed it but the served route table did not (`web-assets.mjs`). With the route
added (`35908d26`) it converts **whole, 3 of 3 functions, nothing left as code** *(run, release
`04bbf7d`)*. An audit of all six folders' route tables against their inventories then found the
same gap for the shared engine's `adapter.js`, `fit.js` and `glyph-guard.js`, fixed in `04bbf7d0`;
all six folders are now clean.

### 7.1 The prediction was refuted

The §3 hypothesis predicted seven partials from import and export forms. Scored against the 32
files that converted whole or partly:

| | count | files |
|---|---|---|
| predicted partial **and** partial | 4 | `frontend.js`, `ide.js`, `project-files.js`, `page.js` |
| predicted whole **but** partial | 3 | `page-provider.js`, `request-debug.js`, `resolution-view.js` |
| predicted partial **but** whole | 2 | `scenario-evidence.js`, `transform-checkpoint.js` |
| predicted whole **and** whole | 23 | |

Base rate of partial was 22%, so there is signal, but the perfect separation seen at n=20 did not
survive at n=32. **Treat §3 as a correlate, not the rule.**

Two further files, `editor.js` and `inspect.js`, failed outright — a third outcome the hypothesis
did not contemplate at all. `editor.js` was predicted whole and reached no complete circuit, which
counts as a further miss; `inspect.js` was predicted partial and also failed. So on the full 34,
the hypothesis is right on 4 and wrong on 6. Two further hypotheses were tested and
also failed: DOM density (`application.js` has the highest and converted whole; `page-provider.js`
has none and converted 0 of 16) and file size (`build.js` is the largest and converted whole).

### 7.2 What actually defeats the reader, from the product's own record

The console already groups each partial conversion's residue "by the kind of code". Collected
across all eight partial files — 4,394 places *(run)*:

| kind | places | share |
|---|---|---|
| **CALLS** | 3,463 | **78.8%** |
| **NAMES FROM OTHER FILES** | 415 | **9.4%** |
| VALUES SET UP AS THE FILE STARTS | 114 | 2.6% |
| FUNCTIONS | 70 | 1.6% |
| THE REST OF A LIST | 60 | 1.4% |
| ERRORS RAISED | 60 | 1.4% |
| TRY AND CATCH | 51 | 1.2% |
| NAMES THE RULES COULD NOT PLACE · SWITCHES | 27 each | 0.6% |
| STATEMENTS RUN AS THE FILE STARTS | 23 | 0.5% |
| WAITING FOR AN ANSWER | 21 | 0.5% |
| LOOPS UNTIL A CONDITION | 14 | 0.3% |
| everything else, incl. every raw node kind | ≤13 each | |

**The dependency closure is 88.3% of everything left as code. Unmatched node kinds — the actual
rule gaps — are 0.8%** (35 places: `LITERAL` 13, `IFSTATEMENT` 8, `IMPORTDECLARATION` 6, and
single figures of `IMPORTDEFAULTSPECIFIER`, `IMPORTNAMESPACESPECIFIER`, `OBJECTEXPRESSION`,
`PROPERTY`, `BREAKSTATEMENT`, `BINARYEXPRESSION`).

So **conversion is not held back by missing syntax rules.** It is held back by calls into modules
whose ports are not resolved. `page-provider.js` is the clean case: no DOM, no re-export clause,
26 KB, and 0 of 16 functions — because it is a thin adapter whose every line calls out.

### 7.3 The consequence: order, not rules

Imported local names track the outcome as a gradient *(measured)*:

| group | files | median local imports | median imported names |
|---|---|---|---|
| leaves, all whole | 19 | 1 | **2** |
| whole | 25 | 7 | **13** |
| partial | 8 | 13 | **39.5** |

With crossings — `project-experience.js` imports 77 names and converted whole, `page-provider.js`
imports 11 and did not — so it is not a threshold either. What decides it is how much of a file's
work passes through its imports, which is exactly what the CALLS count measures.

Two things follow, and they are the practical answer to the owner's question:

1. **Convert in dependency order, bottom up.** Every one of the 19 leaves converted whole. The
   upper layers did not, and 88% of their residue is calls into those layers. Conversion order is
   the single largest lever on the residue, and it costs nothing to apply.
2. **The tool that closes the residue already exists.** Resolving a module's imports to verified
   export bindings is *Resolve Project Module Exports* (§4.1), whose outcomes already name the
   failure modes this residue is made of — `EXPORT_MISSING`, `STALE_IMPORT`, `ORDER_UNPROVED`.
   Before building anything for the holes, run it on a partial file and see what it answers.

---

## 8. The disqualification, stated plainly

Under the owner's rule, **`read-code-into-circuit` is disqualified as declared.** Its consumer
entry carries `"template": "answer-from-capability", "target": "ask-model"`
(`api-catalogue/data/consumers/coding-agent.json`, verbatim) — the same field that names
`sql-database-reader` for its neighbors. It is the reader that converted every file today, and
Transform's `read` row is the same command. Everything downstream inherits that.

**But §1.1 bounds it.** The reader's model step is the fallback for nodes no rule writes, and
measured across every installed conversion it wrote 119 forms out of 13,797 — all of them an
outcome name or an input type, none of them executable mechanics. Closing tools 1 and 2 drives it
to zero. The disqualification is real and the distance is short.

Also disqualified and **not** worth pursuing for this purpose: `read-repository-into-circuits` and
`derive-circuit-group` (an `ask-model` provider step), `sej/js/fixture-author.js` and
`sej/js/from-structure.js` (both ask a model) *(reported)*.

---

## 9. Unknowns and one decision

- **Whether `read-code-into-circuit`'s model step is load-bearing or only the no-rule fallback.**
  §1.1 says fallback, from the artifacts; the body is in the estate. **One read settles it, and it
  gates the order above.**
- **Whether the reader reads JSDoc `@param` today.** The served `conversion` profile names
  TypeScript handling for `.ts`/`.mts` only. Decides how much of tool 2 is already there.
- **Whether `generate-fixtures` and `verify-circuit-coverage` are published and activated.**
  `verify-circuit-coverage`'s own source says "Nothing here is published or run".
- **Whether *Resume Source Extraction*'s `inventory` step covers the console tree** (tool 5), and
  whether *Qualify Capability Revision* covers the proof receipt (tool 10).
- **Whether a producer for `scenes.json.gz` exists outside this repository.** Only consumers found.
- **Whether synthesized parity counts as parity** for the view and script patterns.

**One decision, not a defect.** The product contract lets the model "declare crash-only failures";
the implementation skill turns back any reply writing "a step's `when`"
(`docs/implementation-skills/frontend-kernel/README.md:44`); and the schema declares a crash-only
failure *as* a `when` (`frontend-turn.schema.json` `$defs.failures.items.properties.when` is
`{"$ref": "#/$defs/sej"}`). `preflight` (`frontend-loop.js:121-128`) implements the contract's
reading, not the skill's: it forbids an `op` outright in `names`, `types` and `feature`, but
permits one in `failures` and `holes` within the file's own operator vocabulary. Either the
skill's sentence needs the exception written in, or the schema needs the `when` taken out and the
reader taught to write it.

---

## 10. The attempt to land one file, and the one tool that blocks every route

Written after §1–§9, by trying to carry a single file all the way to a committed `.sej.json`.
It did not land. The reason is specific, measured, and it reorders §6.

### 10.1 What is already finished

Twenty-four files are fully migrated: each has its `<name>.sej.json` installed and its original
under `live-circuit/circuit/retirement/`. Their stage read `prove` only because the proof receipt
lives in the gitignored `artifacts/frontend-kernel/proofs/`, so a fresh checkout reports work that
is already done as outstanding.

Proving them restored the receipts. `migrate.mjs status` moved from
`{"prove":24,"host":6,"read":262,"write":4}` to `{"retired":23,"host":6,"read":262,"prove":1,"write":4}`,
and `tools/frontend-kernel/migration.test.mjs` went from **2 pass / 6 fail to 8 pass / 0 fail** —
all six failures were this and nothing else (`expected: 'retired', actual: 'prove'`).

The one still at `prove` is `circuit/place.js`: its prove drives a browser and times out at
`page.waitForFunction` after 10 s ("Draw Providers and the desktop link"). That is the harness, not
the conversion.

### 10.2 `prepare.mjs` has two gates, and nothing clears both

Every route through `writing/prepare.mjs` — the pure path, `--turn` and `--model` alike — asserts
`Missing calls` (`writing/candidate.mjs:115`). The pure path additionally requires zero holes
(`prepare.mjs:63-64`). So a file is preparable only if it reads **whole** *and* has **recorded calls**.

**Whole:** of 272 remaining files, exactly **two** read with no holes — `circuit/execution-cursor.js`
and `sej/model.js`. `sej/model.js` is a startup import, which `prepare.mjs` refuses outright
(`prepare.mjs:29`). That leaves one candidate.

**Recorded calls:** `circuit/execution-cursor.js` has none. I ran the recorder over sixteen test
files that reach `traversal.js` — the console, shell, maintenance, estate-export, api-catalogue and
frontend-kernel writing suites — and journalled **zero** rows. No Node test in the repository calls
`executionCursor`, `executionCursors` or `scenarioCaller`. The only program that does,
`live-circuit/circuit/verify-live-flow.mjs`, passes a scene deck measured at **3,644 nodes, depth 9,
213 KB** against the recorder's cap of **256 nodes and depth 7** (`record.mjs:31-32`), so
`recordExport` drops every row silently.

The recorder itself is sound: pointed at `api-catalogue/js/art.js` over three api-catalogue suites
it journalled **56 calls** first try. It works for small arguments and only for those.

### 10.3 Gap count is the wrong metric

`modules.mjs --inventory` ranks candidates by `nearest`, fewest gaps first. Each of the top three
fails for a different reason, and none for its gap count:

| File | Gaps | Why it cannot go next |
|---|---|---|
| `api-catalogue/start.js` | 1 | **No exports at all.** A page entry: one top-level `import().catch()`. Unrecordable by construction |
| `api-catalogue/art.js` | 2 | Both holes are the same call, `btn`, from `workbench/js/lens.js` — cyclic, 147 gaps, 20 unresolved dependencies. Calls record fine (56); the callee is a hub |
| `agent/js/relations.js` | 3 | `String.replace(regex, string)` ×2 and `Object.create(null)` — genuine shared rule gaps, not closure. But zero calls journalled from four agent suites |

The gating metric is **zero holes × recordable calls**. Ranking by gaps points at files that can
never be first.

### 10.4 Revision skew is not the cause of the product/repo disagreement

The product converted `agent/js/invocation-join.js` whole on 2026-12-28 — "3 of 3 functions, nothing
left as code". The local reader finds **26 holes** in the same file. Reading it at each candidate
revision settles the cause:

| File | rev 39 | rev 40 | rev 41 |
|---|---|---|---|
| `agent/invocation-join.js` | 31 | 31 | 26 |
| `sej/fit.js` | 15 | 15 | 15 |
| `agent/relations.js` | 3 | 3 | 3 |
| `circuit/execution-cursor.js` | 0 | 0 | 0 |

Revision skew moves one file by five holes and nothing else. **The product's "converted whole" and
the repository's hole count are not the same measurement.** `sej/fit.js` (15) and
`sej/glyph-guard.js` (25) were also converted by the product. Until this is reconciled, a conversion
count from the product is not evidence that a file can be migrated, and §7's twenty-five "whole"
files should not be read as twenty-five files ready to install.

### 10.5 The tool that blocks every route

A large input is already meant to be kept **by reference**: `tools/frontend-kernel/retained.mjs`
resolves a `$retainedInput` digest against offline evidence under
`docs/<slug>/evidence/**/<name>.json[.gz]`, `bindInputs` swaps matching values for references, and
`prepare.mjs:44` reads `row.retained` from each journal row to drive it.

**Nothing produces those rows.** `record.mjs`'s `journal()` writes `{test, file, export, args, result}`
and never `retained`; its only response to an oversized argument is to drop the call. So the consumer
exists and the producer does not, and that single absence is why the one file that reads whole
cannot be prepared.

This is deterministic work — a digest and a pointer, no inference, nothing for a model to decide:
when an argument exceeds the snapshot caps, write its digest and the evidence path instead of
dropping the row. It is not a cap increase; raising the cap to 3,644 nodes would inline a 213 KB
deck into every fixture.

### 10.6 Revised build order

Insert ahead of everything in §6:

> **12 — Record a large input as a reference to retained evidence.** **BUILD, first.** Until it
> exists, `prepare.mjs` refuses every file in the repository, so no other tool on the list can
> change an outcome. The consumer is written (`retained.mjs`); only the producer is missing.

Then **0** (a kept conversion as reading evidence), which §10.4 now makes more urgent, not less:
before a kept conversion can be trusted as evidence, the product's measure and the repository's
must be shown to be the same measure. Then 1, 2, 3, 4, 11 as §6 has them.

Two rules are worth adding on their own account, from §10.3: `String.replace` with a regex and a
string, and `Object.create(null)`. Both appear throughout the console, and both are the kind of gap
§7.2 counts in the 0.8% — real, shared, and cheap to close by a revision of the rules.

### 10.7 The producer is built, and it uncovered a second wall

Tool 12 of §10.6 now exists. `record.mjs` takes a `retained` option per export: an argument position
mapped to the committed evidence that argument must equal.

```json
"targets": { "execution-cursor.js": { "executionCursors": {
  "retained": { "0": { "file": "docs/replay-timing-fidelity/scene.json", "keys": [] } } } } }
```

A pinned argument is kept whole instead of dropped for its size, the recorder checks it against the
named evidence and writes the row only when it matches exactly, and the row carries the reference
that `prepare.mjs` already feeds to `bindInputs`. Nothing is inferred: the config names the evidence
and the recorder verifies it. `tools/frontend-kernel/record.test.mjs` proves all four parts,
including the control — with no pin the deck is dropped and no row is written, with the pin the row
is written and `resolveInputs` returns exactly what was recorded.

Two design points are worth stating. The size caps give way for a pinned argument but every
structural check stays, so only plain JSON is ever kept. The secret heuristics are dropped for it,
because the value must equal a file already committed under `docs/` — three `opaque` matches and six
strings over 1,500 characters in this deck are all embedded base64 SVG artwork, and re-auditing
reviewed, committed content is not the recorder's job. `retained.mjs`'s accepted path now also
admits a file beside its record (`docs/<slug>/<name>.json`), since this deck predates the
`docs/<slug>/evidence/` convention and is what the acceptance programs already run against.

**The deck was not the only thing blocking `circuit/execution-cursor.js`.** With the pin working,
argument 1 fails: `run` is **17,092 nodes, depth 10, 1.2 MB**, and it holds three `Map`s —
`run.graphs`, `run.cells`, `run.edges`. A Map is not JSON and cannot become a fixture input, and a
reference cannot stand in for it either, because `run` is derived state built by `applyRecord`, not
committed evidence. So the one file that reads whole still cannot be journalled, for a reason the
size cap was hiding.

That reorders the work again. Pinning unblocks any export whose large arguments are documents;
it does nothing for an export that takes a live index. The next question is not another tool but a
measurement: across the 272 files, how many exports take only documents and values, and how many
take a `Map`, a DOM host or other live state. That number decides whether the remaining conversion
is a tooling problem or a boundary problem.

**Cost of the change, as the system reported it.** `migration.mjs:117` folds `record.mjs`'s digest
into the proof fingerprint for any document proved on recorded values, so changing the recorder
staled 15 of the 24 receipts. All 15 re-proved unchanged, which is the evidence that the new option
does not disturb the installed set. Expect the same bill for every future recorder change.

### 10.8 The local residue was an artifact of one read mode

§10.3 said `api-catalogue/art.js`'s two holes were the call to `btn` in a cyclic 147-gap hub. That
was wrong, and the file's own report said so: its `unresolved` list is empty, so `btn`'s circuit was
supplied. A bench that feeds the writer a source and reports its holes
(`linkedReader` over the real dependency sources) settles it. Every argument shape in those two calls
converts whole on its own — plain literals, a template literal, an object literal, a template with a
nested conditional, a template with a nested call, a four-argument call to a five-parameter function,
and a nullish default inside a template. So does `art.js` itself: **whole, 9 sources, no holes**, at
closure depths 1, 2, 3 and 6 alike, with 3 links or 55.

The discriminator is the **read mode**, with the same reader, the same files and the same links:

| File | single read | `every: true` batch |
|---|---|---|
| `api-catalogue/art.js` (55 links) | **WHOLE** | 2 holes |
| `agent/relations.js` (0 links) | **WHOLE** | 3 holes |
| `agent/invocation-join.js` (18 links) | **WHOLE** | 26 holes |
| `sej/fit.js` (0 links) | **WHOLE** | 15 holes |

`agent/relations.js` has no links at all and still differs, so this is not link resolution: the
batch mode itself returns a worse answer. `graph.read(id)` takes its answer from the graph's one
`every: true` call (`writing/graph.mjs:236`, with `frontend` undefined), so everything built on it
inherits the batch's holes — including `modules.mjs --inventory`, which is where §1.0, §7.2 and
§10.2's counts came from, and `prepare.mjs`'s pure path. `generate.mjs` never did: it reads through
`graph.write(file, frontend)`, a single read.

**This settles §10.4.** The product's "converted whole" was right and the repository's hole count was
the artifact. `agent/invocation-join.js`, `sej/fit.js` and `sej/glyph-guard.js` — 26, 15 and 25 holes
by the inventory — all read whole as single reads, as do `circuit/dom.js`, `agent/kept.js`,
`sql/sql-grid.js` and `api-catalogue/catalogue-of.js`. Revision skew was never the explanation and
neither were missing syntax rules: the three `agent/relations.js` gaps I was about to write rules for
(`String.replace`, `Object.create(null)`) do not exist in a single read.

`prepare.mjs` now reads as `generate.mjs` does. This changes only which answer the holes gate sees;
`migrate.mjs prove` still admits a document, and parity against the original on real fixtures is
still what decides. `art.js` now passes the holes gate.

### 10.9 What actually blocks installation: fixture capture, not the writer

With the read mode fixed, `art.js` stops at the next gate — `candidate.mjs:122`, every export needs
an observed call. Of its six, only `rowTile` records: the other five take `D`, the page's data. The
same wall stands everywhere tried. `sej/js/glyph-guard.js` and `sej/js/fit.js` read whole and
journal nothing across six suites, because their arguments are source text. `circuit/execution-cursor.js`
reads whole and journals nothing because `run` holds three `Map`s (§10.7).

So the frontier is not the writer and not the rules. **The writer can already convert these files.
What cannot be captured is their inputs.** The recorder keeps a small plain-JSON argument, or one
that equals a file already committed under `docs/` (§10.7). A console function typically takes
neither: it takes page data, a run, a deck or a file's source.

The tool this names is one step beyond §10.7's pin: **capture a recorded input into committed
evidence and reference it** — write the value to `docs/<slug>/evidence/<id>/<digest>.json`,
content-addressed so identical inputs share one file, and emit the same `{file, keys}` reference the
pin emits. Deterministic, nothing inferred. Two things must be decided before building it, and
neither is a tooling question: whether captured runtime data may be committed to `docs/` at all, and
what happens when the secret heuristics refuse a capture — they must stay on for content not yet in
the repository, and they refuse ordinary identifiers and embedded artwork.

### 10.10 The frontier, measured, and capture built

A single read of every file in the graph, the same mode `generate.mjs` uses:

| | files |
|---|---|
| **Read whole** | **249** (234 with exports) |
| Partial | 189, holding 9,964 holes |
| Skipped (startup import or cycle) | 62 |
| Errors | 0 |

500 files, 915 seconds. The inventory's figure for the same writer was **one** fully written file.
So roughly half the console is already writable by rule, and §1.0's "88.3% of what is left as code is
the dependency closure" describes the batch read's holes, not the writer's.

Capture (§10.9) is built and tested. An export may name argument positions to capture; the config
names an evidence folder under `docs/<slug>/evidence/`, which must already exist, because committing
runtime data is the author's decision and not the recorder's. The value is written content-addressed
as `<digest>.json`, identical inputs share one file, and the row carries the same reference a pin
carries. The secret heuristics stay **on** for a capture and off for a pin: a pin names a file already
committed, a capture is about to write one. `record.test.mjs` holds both outcomes — a large
scan-clean value is captured and round-trips through `bindInputs`/`resolveInputs`; the scene deck,
whose three opaque matches and six long strings are embedded base64 artwork, is refused and writes
neither a row nor a file.

**`api-catalogue/art.js` still did not land, and capture is not why.** Across all sixteen
api-catalogue suites it journals 235 rows for exactly one of its six exports. `artOf`, `picSvg`,
`picHtml`, `artWord` and `picChoices` are never called through the instrumented binding by any of
them, so there is nothing to capture. That is a gap in what the suites exercise, not in the writer,
the rules, the reader or the recorder.

So the gate has moved three times tonight and now sits here: **every export needs an observed call,
and the repository's tests do not call most exports of most files.** The next measurement is which of
the 249 whole-reading files have every export reached by some existing test. That number, not
another tool, decides what can be installed now.

Changing the recorder staled the 15 value-proved receipts a second time; all 15 re-proved unchanged.
