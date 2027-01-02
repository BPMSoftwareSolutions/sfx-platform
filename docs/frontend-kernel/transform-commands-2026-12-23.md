# Transform's commands and the page's outcome reader, 2026-12-23

A dated work plan. It isn't current behavior until each step is built and verified. The
[product contract](../sla/product-contract.md) (*Repository transformation*) and the
[authoring SLA](../sla/authoring-sla.md) govern it, under the [governing principle](../scenario-driven-architecture.md).
The experience contract
([`experience-contract.json`](../../live-circuit/circuit/agent/frontend/data/resolution/experience-contract.json)) and its
canonical feature
([`transform-repository.v1.feature`](../../live-circuit/circuit/agent/frontend/data/resolution/features/transform-repository.v1.feature))
settle every question below that they answer.

## What it delivers

An engineer opens a project's address in Project code and presses Transform. SideFX's agent runs one turn and the page
draws its outcome. The first project is `BPMSoftwareSolutions/tiny-svg-editor` at `fe49bb40`.

Three pieces of work get there:

1. Declare `transformation-agent` and the three commands it needs that the catalogue lacks: `resolve-scenario-obligation`,
   `bind-feature-obligation` and `retain-scenario-identity`.
2. Revise `propose-project-scenarios` to its eight steps.
3. Make the page accept an outcome that holds `repository-transformation-result.v1`.

Nothing here changes the API host, the SDA runtime kernel or their images. Every command is declared, published and
activated from the API catalogue page.

## The coding agent works today

The coding agent (`/circuit/agent`) runs in both clients, and its conversation commands are in the API catalogue.
Conversations are kept in the identity database.

- Each message is a run of `request-capability-from-objective-v3`, the estate's declared agent. It asks the model through
  `ask-system-one` and `ask-model`. On 2026-12-10 a message answered *FULFILLED* in 77 s on web staging (run `be1b709e`)
  ([record](../coding-agent/README.md#a-first-message-deployed-2026-12-10)).
- A message that starts with a code file is sent as `read-code-into-circuit`, and its circuit is drawn in the conversation.

Transform is a turn of this agent. The work is declaring the commands the turn calls, not building an agent.

## Where it stands

Transform's gate ([`project-experience.js:245`](../../live-circuit/circuit/agent/js/project-experience.js#L245)) sends
nothing until all six commands below are selected and the selected `propose-project-scenarios` has exactly the eight steps
`proposalSteps` names ([`:90`](../../live-circuit/circuit/agent/js/project-experience.js#L90)). Until then the page names
the missing commands.

The catalogue read is generation 102, `sha256:e025ae74…`. It comes from the read-only check on 2026-12-22 and the index
read on 2026-12-23. With the CLI signed in, run
`node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/page/transformation-catalogue.mjs` to read it
again.

| Command | Its step in Transform | Generation 102 | Source in this repository | Work |
| --- | --- | --- | --- | --- |
| `read-code-into-circuit` | read | Selected, `sha256:332ada52…`, 1 fixture | — | None for this path |
| `propose-project-scenarios` | decompose | Selected with three steps (derive, ask, answer), `sha256:98a8aa61…`, 0 fixtures; its twin `-fixture` at `170fa3a2` | [`propose-project-scenarios/form.mjs`](../coding-agent/propose-project-scenarios/form.mjs), eight steps | Revise |
| `resolve-scenario-obligation` | decide | Absent | The rule set's SEJ, `data/sej/resolve-scenario-obligation.json` in the kept design evidence ([`design/resolution.json.gz`](design/resolution.json.gz)), compiled by [`resolverCommand`](../../tools/frontend-kernel/page/transformation-commands.mjs#L48) | Publish |
| `bind-feature-obligation` | bind | Absent | None. Tests stand in with the design's supplied bindings | Write, prove, publish |
| `retain-scenario-identity` | keep | Absent | None. Tests stand in with a local `retain` | Write, prove, publish |
| `transformation-agent` | turn | Absent | [`transformation-agent/form.mjs`](../coding-agent/transformation-agent/form.mjs) | Compile, prove, publish |

## What was proven locally on 2026-12-23

- **The reading.** The real files of `tiny-svg-editor` at `fe49bb40` (`src/index.ts` `sha256:eb567981…`, `src/main.js`
  `sha256:1ecd5738…`) were read through the linked reader. The reader wrote 31 circuits, each identical to the kept
  reading. Their digest, `sha256:fa4cba86…`, is revision 1's.
- **The observations for that digest.** They are kept for 14 actions.
  - Real: the cases room, full and drag. The qualification pressed every control on them through sfx-platform's page kernel
    at `6f74cd01`, with no model. Its summary is `sha256:bb9d6a00…`.
  - Simulated, and marked so in the data: at revision 1, the selected and edge cases (restyle and move), the save flow's
    cases, and the cases of the features the agent infers. Every case at revisions 2 and 4 is simulated too.

A real Transform can't stand on simulated evidence. The first live turn uses only the real cases. A case with simulated
evidence counts once the bound kernel observes it for real, and that observer work is outside this plan.

## 1. Declare the commands

### How each command is built

Each command is compiled the way `run-objective-scenarios` is
([`tools/readiness/commands.mjs`](../../tools/readiness/commands.mjs)):

- its own steps are transformation ports (`sda-authority-transformation-port.v1`);
- a call to another catalogue command is an invocation port (`generic-capability-invocation.v1`);
- its twin, `<id>-fixture`, replaces each read with mocked data (`sda-embodiment-plan-port.v1`). Its fixtures then run
  through a kernel with only their data mocked.

No SEJ is written by hand. The reader reads a form's code into SEJ by rule, and `expressionOf` lowers it into port
expressions, the way it lowers the resolver today. Each command is added to `formsOf`
([`publish-source.mjs:31`](../../tools/foundry/publish-source.mjs#L31)), so the publisher can send it.

A fixture holds only when it ends in the success it declares. A refusal, an unanswered call or a missed outcome is never a
pass. Each command holds its consumer contract in the experience contract: what it consumes, what it produces, and
each `never` clause proven by a fixture.

### `resolve-scenario-obligation`

- It decides by rule which declared or inferred feature each behavior serves.
- It consumes `project-facts.v1`, `project-observations.v1`, `feature-obligation.v1` and `accepted-identity.v1`. It produces
  `project-resolution.v1`.
- `resolverCommand` already compiles it to one port, `resolve`. Its 17 fixtures each hold, and between them they reach every
  disposition: PROPOSED, NO_PROFILE, INCOMPLETE, AMBIGUOUS, NO_MATCH, STALE, RETAINED, CONFLICT and INVALID_RULESET.
- Still to do: add the fixture for `never/2`, which the
  [audit](contract-traceability-2026-12-22/transform.md) lists as unproven.

### `bind-feature-obligation`

- It binds each feature's operations to the code that carries them out.
- It consumes `feature-obligation.v1` and `sej-source`, and produces `feature-obligation.v1`.
- A binding is a range found by its content: a circuit, the digest of its steps, and how many steps
  ([`resolution.js`](../../live-circuit/circuit/agent/js/resolution.js)). A scenario's fixtures prove the binding at the
  revision it was made at.
- `propose-project-scenarios` calls it only for a declaration whose binding no longer holds. Revision 1's bindings all hold,
  so the first turn doesn't call it. The gate still requires it.
- Still to do: write the form, its consumer fixture file (none exists yet), and the fixture for `never/0`.

### `retain-scenario-identity`

- It keeps the engineer's choice while the evidence behind that choice holds.
- It consumes `project-resolution.v1`, `identity-choice.v1` and `published-scenarios.v1`, and produces
  `accepted-identity.v1`.
- The choice comes from the act `choose-obligation`, on AMBIGUOUS
  ([`acts.json`](../../live-circuit/circuit/agent/frontend/data/resolution/acts.json)). Publish keeps identities through it
  too.
- No code yet builds `identity-choice.v1` or reads `accepted-identity.v1`.
- Still to do: write the form, with fixtures for every disposition a kept identity can reach. The page sends the choice as
  `identity-choice.v1` and keeps it as a project edit.

### `transformation-agent`

- It takes the engineer's request, calls the catalogue's commands in order, and brings back only a choice no case can
  decide.
- Its pattern is `request-capability-from-objective-v3`, the declared agent that runs every coding agent message today.
- Its steps follow `transform` in its form
  ([`form.mjs:98-122`](../coding-agent/transformation-agent/form.mjs#L98)):
  1. hold the request to `repository-transformation-request.v1`;
  2. invoke `read-code-into-circuit`, which answers `project-facts.v1` and `sej-source`;
  3. invoke `propose-project-scenarios`;
  4. check that the revision is still current;
  5. answer `repository-transformation-result.v1`.
- It answers TRANSFORMED only when every step is claimed, every operation is bound and every provider stands under a
  kernel. Otherwise it answers EXCEPTION with the one choice.
- Its form hands the page an undeclared shape through `services.hand`
  ([`form.mjs:112`](../coding-agent/transformation-agent/form.mjs#L112)). That goes; the products travel as section 3
  decides.
- Its consumer fixtures `transform-base` (EXCEPTION) and `transform-without-competitor` (TRANSFORMED) hold today. The
  `never` clauses 1, 3, 5, 6 and 7 are still unproven.

### What a live turn reads

Each input comes through a declared read of its owner, never from the design's kept data.

| Input | Contract | Today, in local runs | In a live turn |
| --- | --- | --- | --- |
| The reading | `project-facts.v1`, `sej-source` | The linked reader, or the kept reading | `read-code-into-circuit`'s output |
| The observations | `project-observations.v1` | The design's kept data, by digest | Evidence the identity database keeps, by digest. Revision 1's real room, full and drag measurements are kept there first |
| The declarations | `feature-obligation.v1` | The design's adopted obligations | The estate's declarations |
| Accepted identities | `accepted-identity.v1` | None | What `retain-scenario-identity` kept |
| Model answers | `scenario-inference.v1`, `scenario-wording.v1` | Test-only replies, marked simulated, never published | `ask-model`, with every classified value redacted |

## 2. Revise `propose-project-scenarios` to eight steps

The selected command has three steps (derive, ask and answer), so the gate names it as missing
([`project-experience.js:257`](../../live-circuit/circuit/agent/js/project-experience.js#L257)). The form's eight steps
([`form.mjs:345`](../coding-agent/propose-project-scenarios/form.mjs#L345)) are these:

| Step | What it does | What it calls | What it holds |
| --- | --- | --- | --- |
| derive | Checks the request against the reading: the revision's digest, the resolver's digest, the entry and the index | — | `project-facts.v1` |
| observe | Reads the observations kept for the same digest. Only where none are kept does it ask the bound kernel, once per kernel | The bound kernel | `observation-request.v1` → `project-observations.v1` |
| bind | Binds each declaration whose binding doesn't hold | `bind-feature-obligation` | `feature-obligation.v1` |
| resolve | Runs the resolver on every action, and refuses any that goes unanswered | `resolve-scenario-obligation` | `project-resolution.v1` |
| infer | For a behavior no declaration explains, asks the inference model. The resolver checks the default it selects | `ask-model` | `scenario-inference.v1` |
| account | Writes the scenarios document, with every step claimed | — | `project-scenarios.v1` |
| word | Names each scenario, when wording is on | `ask-model` | `scenario-wording.v1` |
| answer | Answers the command's result | — | its result contract |

- The form runs the resolver in-process today. In the command, `resolve` invokes the published resolver by digest.
- It's published through *Revise its steps*
  (`node --import ./tools/frontend-kernel/register.mjs tools/foundry/publish-source.mjs revise propose-project-scenarios`),
  starting from the served steps. Its twin, `propose-project-scenarios-fixture`, is revised with it.
- The publisher refuses both until the eight-step declaration and fresh governed recordings exist
  ([`publish-source.mjs:112`](../../tools/foundry/publish-source.mjs#L112)). Those recordings are real `ask-model` answers,
  for infer and word, on revision 1. The consumer fixtures' replies are test-only and never enter a publication.
- It invokes `bind-feature-obligation` and `resolve-scenario-obligation`, so both are published first.

## 3. The page accepts its contract

### What's wrong

`transformationOf` ([`project-experience.js:97`](../../live-circuit/circuit/agent/js/project-experience.js#L97)) reads
`output`, `reading`, `sources`, `circuits` and `inputRevision`. `repository-transformation-result.v1` forbids all five
(`additionalProperties: false`). An outcome that holds its contract is therefore refused as STALE_REVISION. The page
passes its tests only because a test merges the undeclared hand-back into the outcome
([`propose.test.mjs:28-34`](../../tools/frontend-kernel/page/propose.test.mjs#L28)). `savedTransformation` reads the same
way.

### What's settled

The page holds the run's output to `repository-transformation-result.v1`, exactly as its producer wrote it. Decision 23 and
the agent's consumer contract (`then/3`) settle this. What doesn't hold is refused as that contract's failure. On
EXCEPTION the page draws the outcome's `exception`: the question, the candidates, and each case with what was observed
and what each candidate predicts.

### The one decision it waits on

The audit records this as open upstream: how the products reach the page. The products are the circuits (`sej-source`)
and the scenarios document (`project-scenarios.v1`). The outcome names them only by digest, in `revision` and
`scenarios`.

- **Recommended:** the agent keeps the products as the project's files, in the conversation that holds the project. That
  means one SEJ file per circuit, plus the scenarios document. The sej-editor's contract already says the transformed
  project owns one SEJ file per circuit, and the page already reads a project's files. The page checks the files against
  the outcome: the digest of the circuits must equal `revision`, and the document's digest must equal `scenarios`. Today
  the page keeps three files itself after a Transform: `scenarios/resolution.json`, `scenarios/inference.json` and
  `scenarios/scenarios.json`. Under this choice the agent keeps them, and the page reads them.
- **Alternative:** the page reads each product from the child run that produced it, held to that child's own contract.

### Tests first

These tests are data: JSON fixtures under
[`tools/frontend-kernel/page/fixtures/consumers/`](../../tools/frontend-kernel/page/fixtures/consumers/) and a thin
runner. They start red and stay red until the page aligns.

- The page accepts an outcome that holds its contract, with its products carried as decided, and draws the assembly.
- The page refuses an outcome with any member the contract doesn't allow.
- `transform-outcome-undeclared` changes from PARTIAL to proven, and `propose.test.mjs` no longer merges a hand-back.

## Order of work

1. Prove the whole chain locally, through the kernel, on `tiny-svg-editor`. It uses the real reading, the real
   observations for its digest, the real resolver and recorded model answers as data mocks. The outcome is held to its
   contract. This run decides what the first live turn's outcome is.
2. Fix the page's outcome reader (section 3) once the products' carrier is decided. Its tests go red first.
3. Compile each command and its twin. Run each draft's fixtures, then Verify, in the API catalogue page, where the
   engineer can watch.
4. Publish one command per generation, each command before any command that calls it:
   1. `resolve-scenario-obligation`;
   2. `bind-feature-obligation`;
   3. `retain-scenario-identity`;
   4. the revised `propose-project-scenarios`;
   5. `transformation-agent`.

   Activate each one separately, and read the selection back.
5. Keep revision 1's real observations as evidence in the identity database. Then press Transform on `tiny-svg-editor`'s
   address, in both clients, and keep the run.

## Acceptance

- Each command's fixtures reach their success through a kernel, and each twin answers as its command does.
- Each draft passed Verify in the catalogue page before it was published.
- Each activation was read back. The selected `propose-project-scenarios` has exactly `proposalSteps`.
- Given an outcome that holds its contract, the page draws it; given one that doesn't, the page refuses it by that
  contract. Both hold in both clients.
- Transform on `tiny-svg-editor` at `fe49bb40` ends on TRANSFORMED or EXCEPTION, held to its contract. The run is kept
  and drawn in both clients. No simulated evidence or test-only model answer is used.
- When served files change, `node --test deploy/frontend/*.test.mjs` and
  `node --test live-circuit/circuit/shell-parity.test.mjs` pass before the commit.

## Outside this plan

- Verify, Publish (`declare-feature-obligation`, `publish-project-scenarios`), Execute and Debug.
- Observing the cases whose evidence is simulated today.
