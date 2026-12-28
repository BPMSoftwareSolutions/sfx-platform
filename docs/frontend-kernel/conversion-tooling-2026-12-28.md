# What deterministic tools make conversion to SEJ simple and cheap, 2026-12-28

An analysis for the owner and the engineers working on the frontend kernel. It answers one
question: which deterministic SEJ projects must exist before converting a console file to SEJ
is cheap to run and simple to finish. It names the tools, their inputs and outcomes, what
already exists, and the order to build them in.

**Claim levels.** Every claim below is marked. *source* — read from the repository at
`ecff53d6`. *run* — observed in a run against staging today. *measured* — computed over the
repository's own files. No claim here rests on a conversion being replayed structurally.

---

## 1. The finding that reframes the question

**Conversion is already cheap. Finishing a conversion is impossible.** *(source, run)*

A file's stage is decided by one line, `tools/frontend-kernel/migration.mjs:66`:

```js
if (!row.read) return ['read', 'Read the current file through read-code-into-circuit.'];
```

and `row.read` is set at `migration.mjs:238`:

```js
const reading = kept().reading[file];
row.read = reading?.digest === row.digest;
```

`kept()` is `tools/frontend-kernel/compose.mjs:37` — it reads
`docs/frontend-kernel/design/scenes.json.gz`, a committed binary blob.

That blob holds **20 reading entries, every one of them `circuit/*`, and none at all under
`agent/`** *(measured)*. The conversions driven today all landed in the product, as kept
conversions in the identity database. None of them appears in the blob. By the chain's own
reckoning every one of them still sits at stage `read`:

```
Files: 296   Stages: {"prove":24,"host":6,"read":262,"write":4}
```

*(run: `node tools/frontend-kernel/migrate.mjs status`, today)*

So the product converts a file into the identity database, the repository installs a file from a
gzipped blob, and **nothing writes from the first into the second**. Searching the repository
finds only consumers of that blob — `compose.mjs:37`, `ide-evidence.mjs:21`,
`writing/history.mjs:19`, `sources.mjs`, `tools/coverage/capture.mjs:50` — and no producer.

This is the whole shape of the problem. Conversion itself costs about two minutes of wall clock
per file and needs one press. Everything after it is a script chain fed by an artifact nobody
can regenerate. Building better conversion tooling before closing this gap would make a fast
thing faster and change nothing about whether a file can ever leave.

---

## 2. What a conversion costs today

*(run, measured)*

Driven today through the Files screen, in the `agent/` folder: four files, then nineteen leaves —
eighteen converted whole, one partial. Thirty-five upper-layer modules are in flight as this is
written. Observed cost is **40 seconds to 2 minutes per file**, one press each, with no
attention needed between files.

The conversion itself is therefore not the expense. The expense sits in three model calls on the
path, ranked by cost:

| # | Call | What it is asked | Load-bearing? | Cost shape |
|---|---|---|---|---|
| 1 | `inferMeaning` → `ask-model` (`agent/js/infer-meaning.js:64-93`) | Name every step, give the circuit a title and purpose, partition steps into groups | **No** for the executable SEJ — `check` (`:44-58`) admits only `title, purpose, steps, groups, requests`, and the result goes to `doc.inspection`, read only by the drawing | **One run per source, serial, up to 2 attempts.** Dozens of serial model runs for one console file |
| 2 | `ask-model` dock round (`agent/js/frontend-loop.js:259-322`) | `names`, `types`, `feature`, `failures`, `holes` as one JSON turn | **Yes** — `names` become outcome ids, `types` become `given[].type`, `failures[].when` is an evaluated SEJ expression, `feature` is the spec | Loops until two consecutive replies agree by digest (`:232-244`). Unbounded rounds |
| 3 | `ask-system-one` (`agent/js/convert-module.js:29-68`) | One typed choice per untyped input | **Narrowly** — `checkedTypes` (`:94-117`) sets only `g.type` and throws `WRITING_CHANGED` if anything else moved | One batched run per file, capped at 24 questions / 16,000 characters (`surface.json:222-223`) |

Two things about this table matter more than its ordering.

**Call 1 is the dominant per-file cost and the least load-bearing.** It cannot change the SEJ. But
without it `convertedCircuitHtml` returns "Interpretation pending" (`agent/js/frontend.js:865`),
so the converted file cannot be looked at. It is cheap to replace: `reader.json:34-53` already
maps every credit to a stem and `:55-70` every host action to a verb, so the naming vocabulary
exists; and `groups` is pure arithmetic over the 40/8 bounds and the step order — it should never
have been asked of a model at all.

**Call 3 asks for what the file already states.** `originalsOf`
(`frontend-loop.js:52-59`) prepends the comment standing above each span, so the model is already
being shown `@param {string} path` and asked which type the input is. Every console file carries
`// @ts-check`. A rule reading the annotation answers the question without a model. Meanwhile
`verify-circuit-coverage` reads `g.schema`, never `g.type` (`sej/js/coverage.js:50`), so these
answers buy coverage nothing.

**Also observed:** the dock's `round` capability is declared
`"status": "proposed-for-review"` (`agent/frontend/data/surface.json`, `.dock.round`), and the
panel reads "Not available yet: the agent converts a file here once its conversion rounds are
served" (`surface.json:451`) *(run)*. So call 2 is not served today. The rule path is the only
path, which is why it is the one that converted every file today.

---

## 3. What separates a whole conversion from a partial one

*(measured, with a pre-registered test)*

Of twenty files whose outcome is known, nineteen converted whole and one went partial
(`agent/js/project.js`, 3 of 21 functions, 98 places left as code).

Three hypotheses were tested and **ruled out**:

- **Not size.** `resolution.js` is 34,865 bytes and converted whole; `project.js` is 33,995 and
  did not.
- **Not construct family.** A thirty-family census over both sets found no family
  over-represented in the partial by more than 2.2×, and nothing absent from the whole set.
  The profiles are the same shape; the partial is simply denser.
- **Not host effects.** `project.js` touches two host globals; `scenarios.js` touches
  twenty-six and converted whole.

One variable separates them perfectly. Across all nineteen whole conversions: **zero re-export
clauses, zero bindingless side-effect imports, zero namespace imports.** `project.js` has one
re-export clause (`export { uiOf, isOpen };`, line 143) and one side-effect import
(`import '../../kernel/js/operators.js';`, line 24).

This is consistent with the mapping authority's own `observe` section, where every `import`
entry carries a `module` plus a default or named binding, and `export` is modifier-based
`through` variable and function declarations — neither form covers a re-export clause or an
import that binds nothing.

**A prediction was recorded before the thirty-five-file run reported**, so this can be settled
rather than argued: seven partials — `frontend.js`, `ide.js`, `inspect.js`, `page.js`,
`project-files.js`, `scenario-evidence.js`, `transform-checkpoint.js` — and twenty-eight whole.
The run's result is in §7.

If it holds, this is **a rules revision, not a tool**: three import and export forms to add to
`node-syntax-mappings`.

---

## 4. The steps that are scripts today

*(source)*

AGENTS.md: *"A script may only check. No step, hand-off, fixture value, saved project or
declaration may depend on one."* Measured against that, the install chain depends on scripts at
eleven of its thirteen stages. Three sit on the critical path: `writing/prepare.mjs` performs
seven stages at once, `migrate.mjs prove` issues the receipt that admits an install, and
`retire.mjs` performs the install.

Two are worth naming on their own.

**A person's approval is a command-line flag.** `writing/prepare.mjs:23`:

```js
const approved = options.includes('--approved');
```

and at `:75`, `if (approved) doc.boundary.approval = signature;`. The governing skill says "A
proof cannot grant approval" (`docs/implementation-skills/frontend-kernel/README.md:296`) — but
nothing else records the person's word either. Until this is a declared tool, no install in the
chain is legitimately authorized.

**The inventory listing has no producer.** `live-circuit/circuit/kernel/data/inventory.json`
decides what the Files screen offers and what every repository-side tool iterates
(`migration.mjs:21-22,38-44`; `writing/modules.mjs:134-146`; `writing/graph.mjs:129-130`). It has
two commits in its history, both hand-landed. It was refreshed today, 181 → 296 entries, **by a
private script** — which is exactly the gap AGENTS.md names. Before that refresh 115 files had no
row and could not be converted at all. That fix currently rests on something nobody can re-run.

These are genuinely checks and may stay scripts: `migrate.mjs status/check/next/diff`,
`validate-sej.mjs`, `retire.mjs checkDelta`, `migration.mjs verifyOutcomes`,
`writing/modules.mjs --inventory`, `writing/graph.mjs`, the `kernel/*.test.mjs` suites and the
caller replays.

---

## 5. The tools to build

| # | Tool | Purpose | Input | Outcomes | Exists? |
|---|---|---|---|---|---|
| **0** | **`keep-reading-evidence`** | Make a kept conversion the repository's reading evidence — the missing bridge of §1 | `{ path, digest, conversion id }` | `KEPT` · `DIGEST_MOVED` · `NOT_CONVERTED` | **No.** A committed `.gz` with no producer |
| 1 | `list-console-files` | List the circuit tree as the inventory | tree + previous listing | `LISTED` · `BOTH_COPIES` · `ENTRY_LOST` · `UNREADABLE` | **No.** A private script |
| 2 | `name-circuit-steps` | Name every step, title and partition the circuit, by rule | written source, trace, `reader.json` stems and host verbs, the 40/8 bounds | `NAMED` · `UNNAMEABLE_STEP` · `OVER_BOUNDS` | **No.** `inferMeaning` asks a model per source |
| 3 | `type-inputs-by-rule` | Type every input by backward constraint over the SEJ already written | written SEJ, operand-type table, host request contracts, JSDoc, import closure | `TYPED` · `POLYMORPHIC` (abstain) · `NO_EVIDENCE` | **No.** The forward typer exists at `sej/js/expression.js:150-164`; the operand table is the one piece of new data |
| 4 | `approve-conversion-pattern` | Record the person's word on original, writing and boundary | `{ path, original, writing, boundary, pattern }` | `APPROVED` · `DIGESTS_DIFFER` · `WITHDRAWN` | **No.** A `--approved` flag |
| 5 | `read-frontend-import-graph` | The static import graph, cycles, bootstrap closure, verified export bindings | `{ paths[], targets[] }` | `GRAPH` · `CYCLIC` · `BOOTSTRAP` · `UNRESOLVED` | No. `writing/graph.mjs` is the pure logic to port |
| 6 | `prepare-conversion-candidate` | Build the candidate SEJ document from observed calls | `{ path, digest, calls[], links[] }` | `PREPARED` · `HOLES_REMAIN` · `NO_OBSERVED_CALLS` · `CYCLIC_IMPORT` · `KERNEL_BOOTSTRAP` · `NOT_KEPT` | No. `prepare.mjs` + `candidate.mjs` |
| 7 | `author-circuit-fixtures` | Choose and prove a fixture for every source and outcome | `{ module, revision, examples[], cases[] }` | `COVERED` · `OUTCOME_UNREACHED` · `FIXTURE_FAILED` · `CASE_WITHOUT_BASE` | Partly — `verify-circuit-coverage` *checks* coverage; nothing *authors* fixtures |
| 8 | `prove-converted-file` | Issue the receipt that admits an install | `{ path, fingerprint inputs, pattern }` | `PROVEN` · `CHECKS_MISSING` · `INPUTS_CHANGED` · `CHECK_FAILED` | No. `migrate.mjs prove` writes it |
| 9 | `install-converted-file` | Add the `.sej.json`, move the original to `retirement/` | `{ path, document, proof, approval, base tree }` | `INSTALLED` · `NOT_QUALIFIED` · `UNPROVED_DOCUMENT` · `ORIGINAL_CHANGED` · `TREE_CHANGED` · `ROLLED_BACK` | No. `retire.mjs` / `advance.mjs` |
| 10 | `compare-original-and-sej` | Drive original and SEJ side by side on each example | `{ path, original digest, revision, examples[] }` | `MATCHED` · `DIFFERENT` · `INCOMPLETE` · `PROFILE_STALE` | No. **Needs a declared browser-drive host provider** |

`verify-circuit-coverage` is the canonical shape to copy
(`docs/coding-agent/verify-circuit-coverage/command.mjs`): steps read by rule, leaves on
`sej-expression-language-v1`, a published child, a fixture twin, and two outcomes that are both
answers rather than refusals.

### Two rules, not tools

- **Import and export forms** — re-export clauses, bindingless imports, namespace imports (§3).
- **Crash-only failure outcomes** — the branches ending in an uncaught throw. The reader already
  has the syntax tree and writes every other `when`. Closing this removes the one place a model
  writes an expression the kernel evaluates.

---

## 6. Build order

**First, `keep-reading-evidence` (#0).** Nothing else changes an outcome until a kept conversion
can reach the repository. Today's conversions are, by the chain's own count, zero progress. Every
other tool on this list operates on files that this one has to admit first.

**Second, `list-console-files` (#1).** Four consumers depend on the listing and every remaining
tool takes a path from it. It is the cheapest in the set — a directory read and two set
comparisons, no browser, no provider the estate does not already declare — and it closes a
demonstrated product failure that currently rests on an unrepeatable script.

**Third, `name-circuit-steps` (#2) and `type-inputs-by-rule` (#3), in parallel.** These are the
two that make conversion *cheap*. #2 removes N serial model runs per file and replaces them with
a vocabulary that already exists. #3 is the cheapest to build of any tool here: the forward typer
exists, the host request contracts are already typed in `kernel/data/kernel.json`, and the JSDoc
is already being sent to the model. Only the operand-type table is new.

**Fourth, `approve-conversion-pattern` (#4).** Small, dependency-free, and until it exists every
install is authorized by a boolean.

**Fifth, `read-frontend-import-graph` (#5) then `prepare-conversion-candidate` (#6)**, in that
order — #6 must depend on #5's answer, and a step may not depend on a script. Together they
retire `prepare.mjs`, which performs seven of thirteen stages: the largest single reduction in
script surface. This is also where the queue lands, with 262 files at `read`.

**Then `author-circuit-fixtures` (#7), `prove-converted-file` (#8), `install-converted-file`
(#9)**, in that order. #9 last on purpose: its only job is to refuse what #7 and #8 have not
answered, so building it early would hard-code dependence on receipts that scripts still write.

**On its own track, `compare-original-and-sej` (#10).** It needs a browser-drive host provider
that does not exist, and for the `values` pattern it is not needed at all — `candidate.mjs:189-194`
synthesizes the parity revision from recorded calls, which is how 22 of the 24 retired files got
there. Whether synthesized parity counts as parity for the view and script patterns is the one
question in this analysis that no case in the repository decides.

---

## 7. The thirty-five-file run

Reserved for the result of the run in flight, against the prediction recorded in §3.

---

## 8. Unknowns, marked

- **Whether `read-code-into-circuit` calls a model internally.** The consumer declaration
  (`api-catalogue/data/consumers/coding-agent.json:4485-4491`) carries
  `"template": "answer-from-capability", "target": "ask-model"`, the same field that names
  `sql-database-reader` and `run-in-sandbox` for neighbouring entries, and `validSources` admits a
  `model` credit (`frontend-loop.js:392`). The capability body is in the estate. If the reader has
  an internal model step, closing §2's three calls does not make conversion deterministic. **This
  is one read against the estate and should be settled before any of §5 is built.**
- **Whether the reader reads JSDoc `@param` at all today.** The served `conversion` profile names
  TypeScript handling for `.ts`/`.mts` only. The reader's body is in the estate.
- **Whether synthesized parity is parity** for the view and script patterns (§6).
- **Whether implementing and proving a host provider** counts as a tool step or as platform code.
  Treated here as code.
- **Whether a producer for `scenes.json.gz` exists outside this repository.** Only consumers were
  found within it.

## 9. One inconsistency to resolve

The product contract says the model "names outcomes, types inputs, writes spec sentences,
**declares crash-only failures** and reads nodes no rule writes"
(`docs/sla/product-contract.md`, Frontend kernel row). The implementation skill says "A reply
that writes an operator, a provider call, **a step's `when`** or a view field is turned back by
the harness" (`docs/implementation-skills/frontend-kernel/README.md:44`).

The schema declares a crash-only failure *as* a `when`:
`frontend-turn.schema.json` `$defs.failures.items.properties.when` is `{"$ref": "#/$defs/sej"}`.
And `preflight` (`frontend-loop.js:121-128`) enforces the contract's reading, not the skill's: it
forbids an `op` outright in `names`, `types` and `feature`, but permits one in `failures` and
`holes` so long as it is in the file's own operator vocabulary.

So the harness is deliberate and the two documents disagree about it. Either the skill's sentence
needs the exception written in, or the schema needs the `when` taken out and the reader taught to
write it (§5, second rule). This is a decision, not a defect.
