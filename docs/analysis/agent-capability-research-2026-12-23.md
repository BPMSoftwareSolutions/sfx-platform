# What Transform can build on, building an agent with Build, and how usable SEJ is, 2026-12-23

A dated record of a read-only research round run by agents. It describes sfx-platform at `f2cff7c7` (origin/main
when written), sfx-api at `16a1442` and the staging catalogue at generation 102. No agent made a live call. All
staging evidence comes from committed records.

It answers three questions:

1. What AI-agent capability exists today that Transform can reuse instead of building again?
2. How easy is it to build an AI agent from scratch with Build?
3. How easy is it to build software in SEJ, and in SEJ with code?

Each claim names its level:

- **staging:** a run or read on staging that a committed record keeps;
- **rule:** a local test or rule run in the checkout;
- **code:** read from the code;
- **design:** counted from the design's own data.

The ratings are the assessing agents' judgments on a scale of 1 to 5, from the evidence beside them.

## The answers

1. **Transform can reuse a live agent turn, but its own chain has never run on staging.**
   - Live today: OV3's turn, `ask-model`, generic invocation with lineage, fixture twins, `parse-frontend-syntax` and
     `propose-project-scenarios`.
   - Transform's four commands are missing from generation 102.
   - A first real Transform turn is 9 to 11 generations away.
2. **Building an agent with Build rates 1 of 5 today.**
   - No Build press reaches a live capability.
   - In the page's engine an agent can be built by rule, but only with hand-written guards and with fixtures added
     outside any press.
   - A build with no fixtures counts as BUILT.
   - With the open work done, it would rate about 3 of 5.
3. **SEJ rates 2 of 5, and SEJ with code 1.5 of 5.**
   - Conversion turns code into SEJ but never back.
   - A converted circuit is ten times its code's bytes, and most of its steps are numbered, not named.
   - Edit's language views read back 10 of the 1,221 slots in converted circuits.

## 1. What Transform can build on

### Live on staging

| Part | Evidence | Level | Reuse |
|---|---|---|---|
| OV3's turn. System One picks a tool, `ask-model` fills its arguments, and `generic-capability-invocation.v1` runs it. The tool's outcome contract decides. | Single-tool objectives ended FULFILLED: `ebf2933f` on 2026-12-04 (output kept), and on 2026-12-10 `be1b709e` (web, 77 s) and `2006dfa4` (desktop, 71 s) | staging | Transform's loop |
| `ask-model` | Run `20367348` | staging | As is, once it redacts (see below) |
| Generic invocation with nested lineage | `ce8ea59b`: 12 executions of 8 capabilities | staging | As is |
| Fixture twins | Generation 55, run `f761c6aa`; twin `1b00cb51` | staging | As is |
| `parse-frontend-syntax`, reader revision 40, generation 94 | Reads JavaScript and erasable TypeScript by rule: `b10eee5f` gave 3 circuits and `7cc259fe` gave 5, with 0 gaps. It refuses enums, namespaces and parameter properties. | staging | As is |
| `read-code-into-circuit` (`sha256:332ada52…`, unchanged from generation 55 to 102) | Reads one attached file per run. Its runs are JavaScript and Python only. Its one fixture expects a refusal. | staging | Adapt: its next revision reads a repository |
| `propose-project-scenarios`, generation 101, three steps | Admitted from Project code: `b29ca0e8` (desktop), `ccb8d4f7` (web) | staging | Adapt to the design's eight steps |
| GitHub import, conversations and projects in identity, the publisher, Verify on published commands | `fe49bb40`; generations 93 and 94 | staging | As is |

**No objective needing several calls has ended FULFILLED under the outcome contract.**

- `a142578f` stopped at iteration 31, NOT_FULFILLED.
- `bb42964f` and its resume `7e027bd6` ran to 64 turns, NOT_FULFILLED.
- Six runs of two to four calls, from 2026-10-30 to 2026-11-06, record FULFILLED in their own field. They predate the
  outcome contract.

### Written locally, not published

| Part | State | Level |
|---|---|---|
| `resolve-scenario-obligation` | Compiled by rule. Its 17 fixtures reach all 9 dispositions. It needs no new provider. It exists only in `docs/frontend-kernel/design/resolution.json.gz`. | rule |
| `project-store` and its twin | Written, with 3 fixtures: KEPT, REUSED and FOUND. `identity.sql` was corrected at `e7673804` and has not been applied. | rule |
| Consumer fixtures | 228 fixtures in 18 files. At `d4cdcff7`, 225 pass and 4 fail. `transform-without-competitor` ends UNTRANSFORMED. `verify-rule-refused`, `verify-twin-refused` and `publish-rule-refused` throw SCENARIO_VERIFICATION_INVALID. 29 never-clauses have no fixture, and Prove adds 6 more. | rule |
| `transformation-agent` | Its form refuses AGENT_UNASSEMBLED without a Build manifest digest, and checks only that the digest is well formed. Its contract's loop isn't implemented: the form throws UNACCOUNTED_STEPS. | code |

The model's replies in Transform's fixtures are simulated. The real cases (room, full, drag) concern `src/main.js`, a
file the import at `fe49bb40` doesn't hold.

### Not written

`bind-feature-obligation` and `retain-scenario-identity` are not written. Generation 102 also lacks
`declare-feature-obligation`.

### Where reuse saves building again

- **The agent loop.** Reuse OV3's transition recurrence. OV3 decides CONTINUE or STOP in an estate SQL procedure of
  about 103 KB. Write that decision as SEJ, not as a second loop.
- **Form lowering.** Three harnesses overlap: `compile.mjs`, `expressionOf` in `transformation-commands.mjs`, and
  `lowered-steps.mjs`. Keep one.
- **Reading a repository.** Extend `read-code-into-circuit`'s next revision with the unpublished 25-case
  `tools/frontend-kernel/reader.mjs` instead of writing a third reader.
- **Project facts** are made in two places (`factsOf`). **The resolver** should run as one instance.
- **The outcome check** already exists as `answerHeld` in `served.js`. **The observer** can be `runFixture` from
  `project-page.js`, adapted.
- **A turn's products** go to `project-store`, not into the conversation.

### A finding against the product contract

`read-code-into-circuit` sends the whole numbered file to `ask-model` (sfx-api `tools/agent_code.py:226-234`,
called at `:549`), and generation 55's declaration does the same. Neither of `ask-model`'s two statements redacts
anything. The [product contract](../sla/product-contract.md) says no classified input reaches a model unredacted (the
API catalogue's row). A file that holds a classified value or a secret literal would reach the model whole. Level:
code.

## 2. Building an agent with Build

**Today it rates 1 of 5.** On a live project, every press waits on something:

- **Create** waits on `project-store`, which isn't published. At `f2cff7c7` the request rule would also answer
  REQUEST_UNDECLARED, because no feature row names `project-store`.
- **Bind, Cover and Assemble** wait on capabilities not yet declared: `compile-gherkin`, `bind-provider-port`,
  `verify-circuit-coverage` and `assemble-software`.
- **Run fixtures, Debug and Run** wait because Build never calls `run-scenario-circuit`.
- **No module sets `D.ports`** except a test (`build-live.test.mjs:149`). The page never calls `buildProject` or
  `reopenProject`, and Execute is never served.

**An agent can be built offline in the page's engine.** One research agent built a small agent by the presses' rules.

- 5 unconditional steps came out, with 11 open expressions.
- 9 completions came by rule, and coverage tried 27 inputs.
- 0 of 2 fixtures held until 4 guards were written by hand, 417 characters in all.
- After 2 more fixtures were added outside any press, 4 of 4 held and the project was BUILT.
- Run replays recorded answers.

**The rules let a build pass without proof.** Level: code, checked at `f2cff7c7`.

- Build's verdict is `held === total && !gaps` (`agent/js/build.js:643`). A project with no fixtures is BUILT.
- Coverage answers `tried: 0` with no gaps when no input is bounded (`sej/js/coverage.js:95`).
- Edit applies a change when 0 of 0 fixtures hold.

**What an agent needs that Build lacks:**

- a guard or loop column in the providers table;
- `iterate` and `fold` beyond node-page, since a dependent loop runs live only as a `continues` recurrence;
- a redact operator in the kernel;
- a fixture for each scenario, not one for each outcome.

**The design's own count of the effort.** The design's Build scene builds `transformation-agent` in 21 beats, with
50 presses and 16 inputs. 14,274 of its 15,547 characters are pasted. Level: design.

**With the open work done, it would rate about 3 of 5.** The open work: publish the commands, wire the page to them,
and make the rules above require fixtures.

After this research, another session committed `4e7bd296` locally at 19:30. It changes what a served press sends.
Several documents are composed by the command's own request contract, and documents travel inline until
`project-store` is served. The findings above describe `f2cff7c7`.

## 3. How usable SEJ and SEJ with code are

**SEJ alone rates 2 of 5. SEJ with code rates 1.5 of 5.**

| Finding | Evidence | Level |
|---|---|---|
| Conversion goes one way | JavaScript and erasable TypeScript convert by `parse-frontend-syntax`, and Python by `read-code-into-circuit`. Nothing writes a circuit back as a file. Edit's language views show its expressions, one at a time. | staging, code |
| Edit's language views read Build's circuits, not converted ones | They read back 26 of 26 slots of a circuit Build made, and 10 of 1,221 slots of converted circuits | rule |
| Converted circuits are large | 48 converted documents: 2,783 lines of JavaScript became 2,736 steps and 54,208 nodes, 10.5 times the bytes. The 5-line `speed()` became 68 steps. | rule |
| Converted steps are numbered, not named | 2,527 of 2,736 step names are numbered. 22 of 113 sources exceed the 40-step bound. | rule |
| Conditions are long in SEJ | A condition in SEJ JSON is 5.3 to 5.8 times the length of the same condition in Java | rule |
| Code beside the circuit is gone | `65f480d9` superseded the Project IDE that showed code beside its circuit on 2026-12-22 | code |
| Four languages are loaded | `language.json` lists node, java, csharp and python. `resolution-design.mjs` (lines 166-175) loads each and checks it against the language-profile contract. | code |

At `f2cff7c7`, every test that loads the design bundle stops when it loads. The Prove schema names
`"format": "date"`, which the platform's contract check refuses. `4e7bd296` replaces it with a pattern.

## 4. What publishing costs

Transform's and Build's commands reach staging only through the API catalogue page: Publish, then a separate
Activate that reruns every fixture, then a read-back. Nothing recorded holds a press today. The catalogue went from
generation 20 on 2026-12-06 to generation 102 (`sha256:e025ae74…`) on 2026-12-21, the last one recorded.

| Publications | Generations |
|---|---|
| Transform's first real turn: the resolver, bind, retain, `project-store` and its twin, `propose-project-scenarios` at eight steps, `transformation-agent` and its twin | 9 to 11 |
| Build and Edit after that, plus 10 estate changes | 11 to 17 |
| Readiness | 3 |

**Each generation takes 8.5 to 11 minutes**, measured once a form is ready:

- Publish: 83 s.
- Activate: 405 to 536 s.
- Read-back: 25 to 28 s.

The recorded pace was slower: 24 minutes a generation on 2026-12-21, and about 40 on 2026-12-18. Transform's
generations take 1.5 to 2 hours at the measured pace and 3.5 to 7.5 hours at the recorded one. Neither count includes
writing the eight unwritten commands.

What would shorten it, as governing text allows:

1. **The change-set publisher.** sfx-api `223eb93` builds it, and its 97 tests pass locally. It is not delivered. It
   would turn the 23 to 31 generations into about 4 to 6, though each activation would still rerun every fixture.
   Delivery needs the owner's word.
2. **An activation plan that verifies at publish time.** It would bring Activate from 6 to 9 minutes down to an
   estimated 27 to 30 s.
3. **`resolve-scenario-obligation` published first.** It needs no new provider, and its 17 fixtures pass locally.

## 5. Questions for the owner

1. Will you deliver the change-set publisher (`host-catalog-change.v2`) to staging? Must the activation plan be
   proven locally first?
2. Which rule closes a lost publisher run, now that a run with no receipt withholds nothing?
3. May `identity.sql`, as committed at `e7673804`, be applied to sfx-identity-database, and when?
4. Which digest stands for the agent that `transformation-agent` requires: an assembly by `assemble-software`, or
   the declared agent's own?
5. Which row does a refused rule run get in `scenario-verification.v1`? Three red consumer fixtures wait on the
   answer.
6. How does the platform's rule code become catalogue capabilities: as a declared Node program, or as circuits with
   program leaves? The research found no recorded decision.
7. Do you give the word to publish and activate `resolve-scenario-obligation` as the first generation after 102?

## 6. How the research agents performed

On 2026-12-23 the owner asked that every agent run record its progress in 5-minute windows, so that performance can
be measured and repeated work handed to deterministic tools. A local tool made these figures afterwards from the
workflow transcripts.

| | Round 1 | Round 2, stopped |
|---|---|---|
| Wall clock | 124 min | 30 min |
| Agents | 20 | 5, of which 2 finished |
| Agent-minutes | 654 | 116 |
| Tool calls | 3,125 | 738 |
| Share of time the tools were busy | 22% | 18% |
| Output tokens | 2.7 M | 0.49 M |

**Most of the time went to reading and deciding.** The tools were busy about a fifth of it.

**Accuracy.** Each area's verifier held 76% (Build) to 100% (Transform) of its claims as stated. Round 2 fact-checked
round 1's first twelve headline claims: 6 held, and 6 were corrected. The corrections are folded into this record:

- OV3 has no FULFILLED run needing several calls under the outcome contract.
- OV3's history: 700 of 928 traced runs ended ANSWERED, and the v76 typed loop answered 0 of 11. Completions stopped
  on 2026-11-09 at 19:19:12Z and resumed on 2026-11-17 (`321bffd5`).
- `read-code-into-circuit` sends a file to a model unredacted.
- `read-code-into-circuit`'s declaration is unchanged since generation 55.
- `parse-frontend-syntax` refuses TypeScript that needs emitted JavaScript.
- The consumer fixtures can't run at `f2cff7c7`.

**Work the agents repeated, and the tool that would do it:**

| Repeated | How often | Tool |
|---|---|---|
| Ran `consumer-fixtures.test.mjs` | 21 times by 11 agents, 22.7 min | Test results kept per commit |
| Ran `resolution.test.mjs` | 5 times by 5 agents, 25.6 min | Test results kept per commit |
| Ran tests that fetched from the network | 25 runs by 12 agents | Tests offline by default |
| Opened `resolution.json.gz` by hand | 44 times by 11 agents | An extractor for the design archive |
| Read files one at a time with `git show` at a commit | 551 of round 2's 738 calls. Two copies of a tree took 229 s and 152 s. | A shared snapshot of the commit |
| Read `transformation-agent/form.mjs` | By 17 agents | An index from run ids, generations and digests to their records |

Three more tools would help:

- a census of the consumer fixtures;
- a ledger of each capability's status (declared, written, published, active) by generation;
- a checker that confirms a cited file and line still say what a claim quotes.

[Validating the Build round](../coding-agent/build-round-validation-2026-12-23.md#what-testing-costs) records what
the suites themselves cost.
