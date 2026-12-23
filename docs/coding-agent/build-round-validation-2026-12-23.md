# Validating the Build round, 2026-12-23

Dated record. It checks one session's report on the Build round against the repositories. The report covered
platform commits `51dae2e1` and `d4cdcff7`, adopted from sfx-website `802be68e`. It describes what was true at those
commits on 2026-12-23. Only [`docs/sla/`](../sla/) governs. Where this record names a decision, the decision is
still the owner's.

**Method.** Six read-only reviewers each took one part of the report, with no access to the others' conclusions:

- Build;
- the live page and the catalogue;
- the written commands;
- the SDA kernel and Java;
- the design defect and what was adopted;
- the tests.

They read sfx-platform at `d4cdcff7`, sfx-website at `802be68e` and `c1530750` (read with `git show` only), the SDA
repository's language kernels and sfx-api. Each load-bearing finding below was checked again by hand. Nothing was
published, run on staging or walked in either app. Another session edited four files in the checkout while this ran
(`transformation-agent/form.mjs`, `contract-examples.json`, `scenario-verification.v1.schema.json` and
`propose.test.mjs`). The tests were read against the clean tree.

## Since then: `260a9c18`, the same evening

The owner's commit `260a9c18` settled three of the findings below. The rest of this record describes `d4cdcff7` as
written.

- **Java is a kernel language (decision 5).** AGENTS.md and the
  [product contract](../sla/product-contract.md#architecture-components-and-vocabulary) now say Node, Python, C# and
  Java, "the four languages the deployed image delivers". `sej/data/kernels.json` follows.
- **Project documents live in identity (decision 2).** The product contract records it as the owner's decision of
  2026-12-23, under [the invariant](../sla/product-contract.md#project-documents-in-identity). The script findings,
  the non-idempotent apply and the CI_AS prefix comparison, were made at `d4cdcff7`.
- **The platform's `kept()` is fixed (decision 4).**
  - `sej/js/expression.js` now wraps with `BigInt.asIntN`.
  - The adopted profiles are Node, Java, C# and Python, with Java and C# at 64 bits.
  - `sej/expression.test.mjs` holds `kept(3)` at 3 and the 4250 case.
  - `read-expression-into-sej` reads the file from disk, so it takes the fix once its pinned digest and kept states
    are worked out again.
  - The design at `c1530750` still carries the defect.
- **Prove has begun to be adopted.** The commit adds the Prove feature, `prove.json`, `resolution-prove.schema.json`
  and the `end-to-end-proof`, `kernel-comparison` and `program-admission` flow contracts. Item 8 below and the adoption
  gaps under [Found beyond the report](#found-beyond-the-report) describe `d4cdcff7`.

## What changes for the next round

1. **Build works at the level of its rules, not on the page yet.**
   - The replay, the live project and its reopening are proved by pure functions with test-supplied ports.
   - The page never calls `buildProject` or `reopenProject`. Only `build-live.test.mjs` does.
   - On reopen the page loses the feature and the SEJ.
   - A live project can't reach BUILT through its presses, because Execute is never served live.
2. **The `build-project` document does not hold to the design's `build-project` schema.**
   - It fails `build-project.draft.schema.json` (unchanged from `802be68e` to `c1530750`) in 9 places for the replay
     and 10 for a live project.
   - The platform keeps no pinned copy of the schema, and no test validates the document.
3. **Publishing the written commands would make nothing reachable from a live press.**
   - The page's request rule refuses all four presses that would use them: one with `REQUEST_UNDECLARED`, three with
     `REQUEST_UNWRITTEN`.
   - The request documents and feature rows have to be fixed first. Until then, publication buys no live behaviour.
4. **Two of the five commands are not ready to publish.**
   - `keep-workspace-layout` cannot be read into SEJ: it has form holes, so its SEJ tests are todo.
   - 5 of `read-expression-into-sej`'s 8 fixtures end in a refusal.
   - Six commands remain unwritten, not five: bind and compile are two commands.
5. **The `kept()` defect is in the platform too, not only in the design.**
   - The platform's `sej/js/expression.js` and the unpublished `read-expression-into-sej` carry the same code.
   - It is latent only because the platform's Java profile is 32-bit.
   - Adopting the design's 64-bit profiles, which is the next round, makes it live.
6. **Java already runs on the staging image.**
   - sfx-api's image and configuration deliver a Java kernel, and SDA's obligation covers four languages.
   - What lags is sfx-platform's governing text: AGENTS.md, the product contract and `sej/data/kernels.json`.
7. **Decision 1 is already half taken.**
   - `frontend-parser-v1` and `sej-expression-language-v1` already run platform rule code as declared Node programs
     pinned by digest.
   - What is open is how far that extends, and at what granularity.
8. **Pin the design at `c1530750`, not `802be68e`.**
   - The new `expression.js` came from `802be68e`'s parents `872cf94f` and `b16dc0cf`.
   - `802be68e`'s own engine change (`js/editor.js`) was not adopted.

## Verdicts

| Claim in the report | Verdict | Where it stands |
|---|---|---|
| All 21 Build beats give the same SEJ, digests and runs as the stored example | Holds, narrower | SEJ and features match from the engineer's edits. The binder's 7 of 34 edits match by construction. Digests and runs are worked out again by the code under test, not compared with stored records. |
| A live project goes empty → BUILT, takes an Edit, reopens | Rule level only | True of pure functions with test-supplied ports and direct presses. The page calls neither function and loses the feature and SEJ on reopen. |
| Build keeps the design's `build-project` shape | Refuted | Fails the design's schema; no pinned copy, no test. |
| New SEJ project opens Build at its address | Not verified | The code path exists and its pieces are tested. The page path is untested and unwalked. |
| A Build manifest is not mistaken for the Frontend kernel's declaration | Holds, as a function | `buildProjectOf` (`project-experience.js:49`) tells them apart. Its three page call sites are untested. |
| The page reads the active catalogue index on open and before a press would wait | Holds | A published GET (`/workspace/host-catalog/index`), allowed on open by `product-contract.md:315`. No polling, and no run on open. |
| A served press sends a request checked against its contract | Holds, narrower | `requestOf` (`served.js:84-94`) sends one document only. A row that takes several is refused. sfx-api declares none of these commands yet. |
| A refusal shows its code and never counts as a pass | Holds | `answerHeld` in `served.js`. Only the function is tested, not the page path. |
| A differing answer is shown beside the page's own | Holds | Labelled Observed and Expected. The expectation is the rule computed from what the engineer typed, so it is not synthetic data. Equality is canonical, so a timestamp or run id in an answer stalls the press. |
| Five commands are written, not published | Files written; two not ready | See [the written commands](#the-written-commands). No sign of publication in either repository. |
| Only `802be68e`'s engine changes were adopted | Mostly holds | `802be68e`'s own `editor.js` was not adopted. The seven Edit flow schemas already match design HEAD in structure. |
| Five more commands remain | Six remain | `verify-circuit-coverage`, `apply-circuit-edit`, `project-sej-expression`, `assemble-software`, `compile-gherkin`, `bind-provider-port`. |
| The binder binds nothing on a live project | Holds | `declaredPorts = D.ports ?? []` (`build.js:85`), and nothing on the page sets `D.ports`. |
| Tests: 342 of 343, consumer fixtures 4 known failures, workbench 30 alone | See [Tests](#tests) | |

## Build

**The replay.**
- The build scene has 21 beats. The test allows one of them to go uncompared (`build-live.test.mjs:135`).
- At the end all 34 stored edits are present and equal:
  - 20 completions and 1 repair are worked out by rule.
  - 6 conditions and fixtures are what the scene types, equal at every beat.
  - The 7 bind edits are the circular part. The test's ports are built from the stored bind edits themselves
    (`resolution-design.mjs:148-149`), and `bindingsOf` copies them back.
- The reference side calls `completionsOf`, the rule under test, to decide which stored completions are due at a beat.
- The design's `build.json` stores no digests and no run records. The test makes "theirs" by running the same
  `buildFiles` and `runOf` over the stored edits. That proves SEJ and features equal, not equality with kept evidence.

**The live project.**
- The test supplies its own `PORTS` and calls `buildPress` directly, so it bypasses the served gate.
- The page saves no Build file but the first manifest (`page.js:994`).
- On reopen the page types the name and presses the interface again. The feature and the SEJ are gone.
- The Edit test checks that a change applies, never that one is refused.

**The document.** Against the design's `build-project.draft.schema.json`:
- `project` is null on a live start;
- `features` and `stages[].edits` are written inline, where the schema wants file paths;
- `implementations` is empty, where the schema needs at least one;
- `extra` is a member the schema does not allow;
- `about` is null.

What the document resembles is the shape the design's `bundle.mjs` builds in memory, plus `extra`.

## The live page and the catalogue

The served gate is built correctly: an explicit refusal, no polling, runs admitted only on a press. What it can serve
today is nothing:

| Press | Capability | What `requestOf` answers | Why |
|---|---|---|---|
| Create | `project-store` | `REQUEST_UNDECLARED` | No feature row names `project-store` |
| Save layout | `keep-workspace-layout` | `REQUEST_UNWRITTEN` `workspace-arrangement.v1` | The page never holds that document; outside Build `heldDocs` is empty |
| Read an expression | `read-expression-into-sej` | `REQUEST_UNWRITTEN` | The row takes several documents and the rule sends one |
| Verify an expression | `verify-expression-projection` | `REQUEST_UNWRITTEN` | The same |
| Assemble, apply edit | `assemble-software`, `apply-circuit-edit` | Sent only the scene's request | The other documents the row takes are left out |
| Execute, Run fixtures, Debug | `run-scenario-circuit` | Always waits | Kind platform; `D.runs` is always empty (`project-experience.js:58-67`) |

`foldAnswer` drops an earlier agreeing record when a second consumer disagrees.

## The written commands

| Command | State | Notes |
|---|---|---|
| `project-store` | Complete, with a twin | The twin's 3 fixtures end KEPT, REUSED and FOUND. It does not hold a document to its kind's contract, which the design's `store` need asks for. A consumer need is also called `project-store` (`consumers/coding-agent.json`), and coverage's `need:project-store` refers to that need. |
| `keep-workspace-layout` | Not publishable | `FORM_HOLES: canonical(arrangement)`, `sha256(text)` wait on a reader rule. Its two SEJ tests are todo. It has no SEJ and no twin fixtures. |
| `cpython-written-steps-v1` | Written | 5 fixtures. Their expected values come from `value-graph.mjs`, a JavaScript emulation of the kernel. It imports the kernel's internal mechanic provider module, which was checked against the local SDA source, not the staging image. It writes no file, starts no process and installs nothing. |
| `read-expression-into-sej` | Written | 8 fixtures: 3 successes (unchanged, one edit, by rule) and 5 refusals. Under the [authoring SLA](../sla/authoring-sla.md#authoring-invariants) a refusal proves only the refusal. It embeds `expression.js` verbatim, with the `kept()` defect. |
| `verify-expression-projection` | Written | 5 fixtures, 2 answering `holds:false`. |

None of the fixtures has run on a real kernel. The fixture payloads are large: the read about 293 KB, the
verification about 222 KB and the evaluator about 183 KB.

**`identity.sql`.**
- It holds 1 table (`evidence.project_document`), 2 procedures (keep and read) and a read-back.
- It is a plain CREATE script, so a second or partial apply fails.
- The prefix test `LEFT(digest,7)=N'sha256:'` compares under the database default, CI_AS. A digest starting `SHA256:`
  is written, then refused by the answer with `DIGEST_MISMATCH`.
- `HAS_PERMS_BY_NAME` checks the principal running `execute-estate-sql`, which need not be the reader's.
- The decision to keep project documents in identity is recorded only in code comments
  (`project-store/form.mjs:1-4`). The design's needs say cloud storage, and the
  [product contract](../sla/product-contract.md) gives identity "identity, runs and evidence".

**The publishing order.** Read from the forms, children come before parents, so the order holds where it speaks. It
leaves out three things:

- **The two estate providers are estate changes, not catalogue publications.** They are `sej-expression-language-v1`
  and `cpython-written-steps-v1`, the second requested since
  [2026-12-19](../request-readiness-backends-2026-12-19.md). Each is five estate changes through
  `apply-declared-change`: dependency, port, provider, label and runner binding.
- **`keep-workspace-layout` and the twins are missing.** One capability per generation is about seven generations.
- **`project-store` does not need to come before the evaluator.**

## Tests

**Every suite needs the frontend kernel's loader:** `node --import ./tools/frontend-kernel/register.mjs --test <files>`.
Migrated modules such as `agent/js/links.js`, `agent/js/parts.js` and `sej/js/draw.js` are now `.sej.json`. Without
the loader, 11 of the 17 files in the guide's command stop with `ERR_MODULE_NOT_FOUND`. The guide's command left the
loader out and has been corrected. The report named no suite and no command.

The runs below were made in the live tree and in a clean `git archive d4cdcff7` copy, with the same results. No run
wrote into the tree.

| Run | Tests | Pass | Skip / todo | Fail |
|---|---|---|---|---|
| The guide's set: `agent/*.test.mjs`, `shell.test.mjs`, `shell-parity.test.mjs` | 234 | 234 | 0 | 0 |
| `agent/frontend/*.test.mjs` | 193 | 192 | 1 skip | 0 |
| `sej/*.test.mjs` | 85 | 85 | 0 | 0 |
| `tools/frontend-kernel/page/consumer-fixtures.test.mjs` | 230 | 225 | 1 todo | 4 |
| `tools/frontend-kernel/page/*.test.mjs`, the rest | 47 | 47 | 0 | 0 |
| `live-circuit/circuit/workbench/*.test.mjs` | 158 | 158 | 0 | 0 |
| `docs/coding-agent/*/*.test.mjs` | 13 | 11 | 2 todo | 0 |
| `deploy/frontend/prepare.test.mjs` | 4 | 4 | 0 | 0 |

- **"342 of 343, 1 skipped": no natural set gives 343.**
  - What it stands for holds: nothing fails outside the consumer fixtures.
  - The skip is `reading.test.mjs`'s comparison with the kept evidence, which runs only with `SFX_FRONTEND_READING`
    set.
- **"Only the 4 known failures" holds at HEAD.** They are exactly the ones the guide lists:
  - `transform-without-competitor` ends UNTRANSFORMED.
  - `verify-rule-refused`, `verify-twin-refused` and `publish-rule-refused` throw `SCENARIO_VERIFICATION_INVALID`.
  - The todo lists 29 never-clauses with no proving fixture. These include all of `compile-gherkin`,
    `bind-provider-port` and `assemble-software`.
- **"30 workbench tests pass alone": the 30 can't be identified.** No file has 30 tests. The whole workbench suite
  passes, so whichever were meant pass too. The mid-save explanation can't be checked after the fact.
- **Two of the 13 command tests are todo,** and both are `keep-workspace-layout`'s SEJ.

### What testing costs

**The suites cost minutes.** A change to Build or the shared engine is checked by suites that take minutes each.
That is reason enough to fix them.

| Suite | Wall time |
|---|---|
| Workbench | 261 s |
| The guide's set | 198 s (490 s while other runs shared the machine) |
| `agent/frontend` | 153 s |
| Consumer fixtures | 50–65 s |
| `tools/frontend-kernel/page`, the rest | 29–44 s |
| `sej` | 8 s |
| `docs/coding-agent` | 6 s |

The slowest tests, and what their code shows:

| Test | Time | Why |
|---|---|---|
| `workbench/code-in-colour`, every screen of every scene | 218 s | It replays every workbench design scene and renders the whole screen, view and dock, before every act. |
| `workbench/live-shape`, every scene on the live page's data | 181 s | It does the same full replay with a full render per act. With `scenes.test.mjs` the same scenes are replayed in three files, and each file unzips and rebuilds `workbench.json.gz` itself. |
| `agent/repository`, a reading read from its run once | 143 s | Each open triggers up to 8 full `render()` calls. `offered(r.html(), k)` renders the unchanged page again for each key, at each of three levels. |
| `agent/frontend/resolution`, every scene beat by beat | 138 s | 8 scenes, 126 beats and 224 acts in one test. `targets()` renders the whole shell and scans it with a regex 3–5 times per act. `visualFindings` runs twice per beat because its message is built eagerly (`resolution.test.mjs:199`). |
| `agent/repository`, each repository line opens | 46 s | It builds a fresh reader for every line. |
| `workbench/morph` | 30 s | It launches a real Chromium through Playwright. |
| `page/expression-commands`, kept states | 25 s | `keptStates()` replays the language scene from its start for every consumer fixture, with nothing shared. |
| `agent/reuse` | 23 s | The same three-level open as `repository`. |

Loading the agent modules adds about 6 s to every test process. The loader turns each `.sej.json` module back into a
library.

**The costs come from four kinds of waste:**
- **The same work repeated.** One scene is replayed in several files, one bundle unzipped once per file, and one
  replay started over from the beginning for every fixture.
- **Full renders where a state would do.** A whole screen is rendered to find a target, or to check one key, at every
  act.
- **Checks run twice.** An eager message evaluates the same check a second time.
- **Real browsers in unit suites.**

None of these costs buys any evidence. A replay that kept each beat's state once and shared it would answer the same
assertions. A model that answered targets and keys without rendering HTML would too. The same goes for one bundle read
per process and a lazily built message.

## The decisions the report asked for

### 1. Declared Node programs for the rule code

The report's three reasons, checked against the SDA kernel:

- **"No text operators" is too broad.** The evaluator has `format`, `join`, `trim`, `lower-case`, `sha256`,
  `json-stringify`, `length` and `matches`. Node's are at
  `languages/typescript/runtimes/node/semantic-transformation-evaluator.mjs:472-495`; C# has the same set. None
  takes a text apart: there is no slice, split, index or capture, and `matches` only answers true or false. The
  session's own `read-expression-into-sej/language.mjs:7-8` says it precisely. "The kernel can't" also treats SEJ's
  built-in operators as a limit, which the owner has rejected. The remedy, a language step with a declared dependency,
  is the right route.
- **"Refuses a call without a program" holds in all five kernels.** `call` and `document-select` refuse with
  `SEJ_PROGRAM_REQUIRED`. A program comes only from the kernel's install, "never by invocation data", so a declared
  catalogue step can never use `call`.
- **"Refuses cycles" holds in all five kernels.** It is `SEJ_REFERENCE_CYCLE` inside a program and
  `PROJECTED_CAPABILITY_APPLICATION_CYCLE` between capabilities. The profile limits are depth 64 and 20,000 nodes.
  Recursive descent of the kind `expression.js` uses can't be written in the built-in operators.
- **A reason the report leaves out.** `coverage.js` evaluates SEJ held as data. It walks expressions of any depth and
  evaluates each outcome's `when` on tried inputs. The session already routes that through
  `cpython-written-steps-v1`.

**The precedent is real and already live.**
- `frontend-parser-v1` is an estate dependency (an Acorn tarball and a trusted bundle, each with its SHA-256) behind a
  port, a provider, a label and a binding on `run-declared-graph`.
- Its guard checks the digest of a program carried in the step's configuration, then runs it in `node:vm` with code
  generation disabled.
- Its bundle includes the platform's own rule code: `detect.js`, `lower.js` and `answer.js`.
- `read-expression-into-sej` already runs `expression.js` the same way, through `sej-expression-language-v1`.

**For:** the page and the capability run the same bytes, pinned by digest. Nothing is written twice, no model writes
anything and no SEJ is written by hand.

**Against:**
- A whole command becomes one step, so Verify and Fixtures see only its input and output. That sits uneasily with
  "SEJ creates the circuit" and with the design's Prove scene, which takes the kernel's pinned profile as the boundary.
- A program held in a provider entry is what caused the
  [2026-12-14 CPU incident](../run-circuit-performance/verification-2026-12-14.md). Each new guard on
  `run-declared-graph`'s binding is read by every run.
- Each rule change is a two-generation release, the guard first and then the command. That is heavy for a 91 KB
  `build.js` that changes every round.

**What is actually open.** It is not whether to use declared programs, but where the boundary sits. One choice makes
each command one opaque program. The other makes each command a circuit whose leaves only, the text splitting and the
recursion, are declared program steps. AGENTS.md's "implementation granularity never sets architectural granularity"
bears on this choice.

### 2. `identity.sql`

The count is right. Before applying it, three things are the owner's:

- whether project documents belong in identity, against the design's cloud storage;
- if they do, recording that in the product contract rather than in code comments;
- whether to accept a non-idempotent script with the CI_AS prefix edge.

### 3. The publishing order

The order is consistent but incomplete, as described [above](#the-written-commands). It also comes too early:
publication makes nothing reachable until the page's requests are fixed.

### 4. The `kept()` defect

**Confirmed.**
- The design's `designs/circuit-maintenance/js/expression.js:630-634` (same file at `802be68e` and `c1530750`) does:

  ```js
  const span = 2 ** N.bits, half = span / 2;
  return ((((v + half) % span) + span) % span) - half;
  ```

- At 64 bits, `v + 2**63` rounds to a step of 2048, so small values are lost:
  - `kept(3)`, `kept(1)`, `kept(-3)` and `kept(3000)` are all 0;
  - `priceCents*quantity+500` with 1250 and 3 gives 4096 in Java and C#, against 4250 in Node and Python.
- Replaying the design's language scene with that draft and Compare gives `holds:false` on all 6 fixtures. A correct
  integer edit in Java or C# could never be applied.
- **Why the scene misses it.** The scene does type that integer draft, but never presses Compare on it. Compare is
  pressed only on `quantity() * 1.0 / limit() > 1`, where the `1.0` makes the nodes non-integer, and on
  `quantity() > limit()`, which has no arithmetic.
- **The platform carries the same function**, at `live-circuit/circuit/sej/js/expression.js` (`kept`, near line 364),
  from design revision `a438aaf9`.
  - It is latent because `languages/java.json` has `bits: 32` and there is no C# profile.
  - It goes live when the design's 64-bit profiles from `872cf94f` are adopted.
  - `read-expression-into-sej/language.mjs` embeds the same file.

The correct behaviour is two's-complement wrapping, for example `Number(BigInt.asIntN(N.bits, BigInt(v)))`, which
leaves `kept(3)` at 3. To be exact beyond 2^53 the integer operation itself has to run in BigInt. The design fix is the
owner's. The platform copy and the command need the same fix before or with the adoption.

Separately, the design's native model treats a null answer as 0 ("No such item" gives 500), where Java would throw.

### 5. Java as a kernel

**The premise does not hold.**
- **The staging image runs a Java kernel.**
  - sfx-api's `README.md:4`: "The deployed v6 image runs C#, Node, Python and Java".
  - `deploy/Dockerfile` adds Temurin 17 and `kernel-java.tar`.
  - `sfx-api.config.json` gives `java` one worker.
  - `features/host-facade.feature` holds the four-language release.
  - Java is last in run-language preference, and the hosted profile `sfx-api-hosted-csharp.v1` promises no Java.
- **SDA counts Java as an obligation language:** C#, Node, Python and Java, with Go also checked. SDA commit
  `1c6010dc` reports Java at 1,833 conformance vectors without failure. That was not reproduced here.
- **What lags is sfx-platform's governing text.** AGENTS.md and the
  [product contract](../sla/product-contract.md#architecture-components-and-vocabulary) say Node, Python and C#, and
  `sej/data/kernels.json` lists those three and `node-page`.

The question is therefore not whether Java is to become a kernel language. It is whether the product contract is
amended to the four languages the image delivers, or whether Prove is held to three. The amendment needs the owner's
word, because `docs/sla/` governs.

## Found beyond the report

- **node-page's `call` has no cycle refusal** (`sej/js/sej.js:188` resolves the target and evaluates it). The frontend
  kernel follows the SDA Node kernel's law by design, and that law refuses cycles.
- **node-page carries operators SDA lacks:** `replace`, `slice`, `matches-all`, `to-text`, `sort`, `fold`,
  `iterate`, `entries`, `json-text` and `locale-sort`, in `agent/js/operators.js` and `kernel/js/operators.js`.
  The design records them as the unmet need `sej-text-time-order`.
- **The adoption gaps beyond Prove:**
  - `expression.js` and the `language-profile` schema are still at `a438aaf9`;
  - there is no Node or C# profile;
  - `language.json`, the scene and language schemas, `uses`, `windows`, `surface` and `experience-contract` are still
    at `c48a5514`;
  - `software-manifest` is not adopted.
- **Only two Edit contract changes remain:** the resolution-language schema drops `model`, and the Prove contracts
  (`end-to-end-proof`, `kernel-comparison` and `program-admission`) have to be added.

## What generalizes

- **Say the level a claim holds at.** The levels are:
  1. the rule, as a pure function;
  2. the test, with supplied data;
  3. the page, through its presses;
  4. served, by the catalogue's answers;
  5. walked, in both apps on staging.

  Most of this round's "done" claims stood at levels 1 and 2. They read as level 3.
- **A replay is only as independent as its inputs.** Trace every input on the "ours" side. Anything derived from the
  stored side is circular. Working out "theirs" with the code under test compares the code with itself.
- **A shape named after a contract needs a pinned copy and a test.** Otherwise the name is an intention.
- **Written is not reachable.** Trace from the press: a feature row names the capability, the page holds every
  document the row takes, and the run's kind can be served. The publishing order matters only after that.
- **Written is not publishable.** Form holes, todo tests and fixtures that are mostly refusals each hold a command
  back. Count generations with the twins and the estate chains included.
- **Check a decision's premise against what is deployed.** The Java question dissolved on reading sfx-api's image.
- **A design defect travels into copies.** Look for the same code in the platform and in anything that embeds it
  before calling it someone else's fix.
- **Record the tree with every test run when sessions share a checkout.** Four files changed under this review.

## Not checked

- Staging: the served revision, the active catalogue, gen 85's index read and the shape of the host's answers.
- Either app walked through its buttons.
- The SDA conformance numbers.
- Java or C# compiled or run.
- `kernel-check.py` run on the Python rules.
- Whether `execute-estate-sql` splits batches on `GO`.
- Whether node-page's missing cycle refusal is intended.
