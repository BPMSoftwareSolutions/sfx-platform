# Does every obligation of Project code's experience contract have a downstream contract? (2026-12-22)

Dated record. It audits Project code's experience contract, the service `repository-transformation`, at commit
`2586ead0`. Every line number below refers to that commit. This record changes nothing: it says what holds, what
doesn't, and what must be decided before the gaps can be closed.

> Later the same day, after the design's decision 23, [contract traceability](contract-traceability-2026-12-22.md)
> traced every scenario of the five scenes to the code that fulfills it, the proof and the live status, at `abe67219`.

The owner asked for it: "ensure we have downstream contracts that fulfill every obligation in our upstream
experience contracts", and then "make sure all of this important research is fully documented so that my team can
review".

- [What was audited](#what-was-audited)
- [How](#how)
- [Summary](#summary)
- [Decisions needed](#decisions-needed)
- [The contracts, one row each](#the-contracts-one-row-each)
- [The consumers, clause by clause](#the-consumers-clause-by-clause)
- [Upstream corrections for the experience contract's owner](#upstream-corrections-for-the-experience-contracts-owner)
- [Checks to add](#checks-to-add)
- [Proposed order of work](#proposed-order-of-work)
- [Not verified](#not-verified)

## What was audited

The [experience contract](../../live-circuit/circuit/agent/frontend/data/resolution/experience-contract.json) is the
first upstream contract ([governing principle](../scenario-driven-architecture.md)). It declares:

- five scenes: Transform, Verify, Publish, Execute and Debug, each with an input contract, an outcome contract, its
  providers and its scenarios;
- 72 scenarios, in five canonical [feature files](../../live-circuit/circuit/agent/frontend/data/resolution/features/);
- 19 consumers. Each consumer contract names the contracts it consumes and produces, the scenarios it serves, its
  Given, When and Then, what it may never do, and how it is proven
  ([consumer contract schema](../../live-circuit/circuit/sej/contracts/consumer-contract.schema.json)).

An obligation is any of those clauses, and any contract id a consumer names. It is fulfilled when something
downstream implements it and a check in this repository holds it.

## How

Seven read-only audits, each its own slice:

| Slice | Covers |
|---|---|
| A | The request and result contracts: the five scene inputs, the outcome, verification, publication, runs, debug, repair and the working project |
| B | The resolution chain's contracts: facts, observations, resolution, wording, inference, accepted identity, feature obligation, assembly, scenarios, component source, SEJ source and feature spec |
| C | The agent and its models: `transformation-agent`, `inference-model`, `wording-model` |
| D | The seven catalogue capabilities |
| E | The platform: `bound-kernel`, `verify-scenario`, `run-scenario-circuit` |
| F | The micro-frontend modules: `scenarios-js`, `scenarios-sej-js`, `console-layout-js`, `ide-js`, `invocation-join`, `sej-editor` |
| G | The structure of the experience contract itself: scenarios, providers and the contract flow |

Each obligation got one status:

- **HELD**: implemented, and a repository test or guard holds it.
- **PARTIAL**: implemented but unchecked; or checked only by replaying the kept design evidence
  ([`docs/frontend-kernel/design/resolution.json.gz`](design/resolution.json.gz)); or held for only part of the clause.
- **MISSING**: not implemented, or a test asserts the opposite.

No live, staging or catalogue read was made, no run was admitted and no file was changed. These tests ran and passed:

| Test | Result |
|---|---|
| [`tools/frontend-kernel/page/propose.test.mjs`](../../tools/frontend-kernel/page/propose.test.mjs) | 16/16 |
| [`agent/frontend/resolution-contracts.test.mjs`](../../live-circuit/circuit/agent/frontend/resolution-contracts.test.mjs) | 7/7 |
| [`agent/frontend/resolution.test.mjs`](../../live-circuit/circuit/agent/frontend/resolution.test.mjs) | 9/9 |
| [`agent/frontend/resolution-guard.test.mjs`](../../live-circuit/circuit/agent/frontend/resolution-guard.test.mjs) | 3/3 |
| [`tools/frontend-kernel/page/scenarios.test.mjs`](../../tools/frontend-kernel/page/scenarios.test.mjs) | 19/19 |
| `node tools/coverage/coverage.mjs scenario-resolution --verify` | 72/72 beats, complete |

So every test passes while most of what follows is PARTIAL or MISSING. The tests check the design replay and the
shape of the contract, not what is downstream of it.

The audits' probe scripts were scratch and are not kept. Each check they ran is listed under
[Checks to add](#checks-to-add), so it can be written as a repository test.

Seven findings were re-checked by hand at their file and line:

- the turn's contract id override;
- the evidence relabelling;
- ranges resolved by name;
- origins kept per file;
- review parts left empty;
- the 40-file cap;
- the `bound-kernel` clauses.

Re-check any other finding at its file and line before acting on it.

### Where the files are

Paths in the tables are short. Unless shown otherwise, a module is under `live-circuit/circuit/agent/js/`.

| Short name | File |
|---|---|
| `experience-contract.json` | [live-circuit/circuit/agent/frontend/data/resolution/experience-contract.json](../../live-circuit/circuit/agent/frontend/data/resolution/experience-contract.json) |
| `needs.json` | [live-circuit/circuit/agent/frontend/data/resolution/needs.json](../../live-circuit/circuit/agent/frontend/data/resolution/needs.json) |
| `agent/form.mjs` | [docs/coding-agent/transformation-agent/form.mjs](../coding-agent/transformation-agent/form.mjs) |
| `propose/form.mjs` | [docs/coding-agent/propose-project-scenarios/form.mjs](../coding-agent/propose-project-scenarios/form.mjs) |
| `publish/form.mjs` | [docs/coding-agent/publish-project-scenarios/form.mjs](../coding-agent/publish-project-scenarios/form.mjs) |
| `resolution.js`, `resolution-view.js`, `resolution-trials.js`, `scenarios.js`, `project-experience.js`, `project-files.js`, `editor.js`, `ide.js`, `page.js` | [live-circuit/circuit/agent/js/](../../live-circuit/circuit/agent/js/) |
| `console-layout.js` | [live-circuit/circuit/console-layout.js](../../live-circuit/circuit/console-layout.js) |
| `run-scenario-circuit.js`, `project-page.js` | [live-circuit/circuit/kernel/js/](../../live-circuit/circuit/kernel/js/) |
| `from-sej.js`, `ask-model.js` | [live-circuit/circuit/sej/js/](../../live-circuit/circuit/sej/js/) |
| `propose.test.mjs`, `scenarios.test.mjs` | [tools/frontend-kernel/page/](../../tools/frontend-kernel/page/) |
| `resolution.test.mjs`, `resolution-contracts.test.mjs`, `resolution-guard.test.mjs` | [live-circuit/circuit/agent/frontend/](../../live-circuit/circuit/agent/frontend/) |
| `resolution-*.schema.json`, `project-scenarios.schema.json`, `component-source.schema.json`, `propose-project-scenarios-*.schema.json` | [live-circuit/circuit/agent/frontend/contracts/](../../live-circuit/circuit/agent/frontend/contracts/) |

## Summary

As a document, the experience contract is complete. Its five feature files match it scenario for scenario, every
scenario is served by a consumer, and every provider is a consumer. Downstream of it, the picture is different:

1. **Most named contracts have no schema.** The consumers hand each other 24 contract ids. 3 are held by a schema, 18
   are partly held and 3 are not held at all ([table](#the-contracts-one-row-each)). Nothing maps a contract id to its
   schema, so the contract test checks the flow by name only (`resolution-contracts.test.mjs:101-123`).
2. **Two tests assert behaviour a consumer contract forbids.**
   - `bound-kernel` must never "relabel evidence for a revision with another digest". Two places do:
     - `evidenceAt` falls back to the latest observed revision, whatever its digest (`resolution.js:194`).
     - Observations are carried forward under a new revision's id (`resolution.js:183`).

     A probe found a revision answering 49 of 49 cases from another revision's evidence.
     `propose.test.mjs:286-287` asserts that a moved revision verifies on that evidence. The kept design evidence
     carries its sets forward the same way (each set's `from`), so this needs a decision, not just a fix.
   - `scenarios-js` must never "resolve a range by its name". `scenarios.js:26-35` resolves ranges by step name, and
     `scenarios.test.mjs:65-100` asserts it. The earlier IDE uses it (`ide.js:551`).
3. **A turn's contract id can be overridden, and no turn's output is held to a contract.** `turn()` returns
   `{ contractId: form.output, ...answer }` (`agent/form.mjs:159`), so the answer's own id wins. Verify answers
   `scenario-verification.v1` and a verified fix answers `scenario-repair.v1`, though every scene's outcome contract
   is `repository-transformation-result.v1`. `turn()` checks the request against the feature's input fields
   (`agent/form.mjs:154-157`), but never checks the answer.
4. **No catalogue capability is published in a form that meets its consumer contract.**
   - `bind-feature-obligation`, `declare-feature-obligation` and `retain-scenario-identity` have no declaration in
     this repository. Test stubs stand in for them.
   - `resolve-scenario-obligation` has SEJ, a compiled form and 17 fixtures, all run offline only.
   - The agent itself is absent from catalogue generation 102
     ([request record](../request-scenario-resolution-backends-2026-12-21.md)).
5. **On a real project's address, only Transform reaches anything.** Verify, Publish, Execute, Debug, a run and
   integrate each name their need and run nothing (`resolution-view.js:185-192`). Every platform and module clause about
   runs therefore holds only on the design replay.
6. **On a real project, no part of a circuit opens its original lines.** A probe of a real Transform turn drew 213
   parts and 0 line ranges. Origins are kept per file, not per circuit (`project-experience.js:49`), and the review's
   parts are empty (`project-experience.js:70`). AGENTS.md requires any part of a circuit to open the lines it came
   from.
7. **The agent caps what it reads**, against "never cap, sample or skip a behavior of the repository":
   - at most 40 files (`propose-project-scenarios-request.schema.json:31`);
   - at most 200 000 characters (`docs/coding-agent/propose-project-scenarios/question.json:5`);
   - only `.js`, `.mjs`, `.ts` and `.mts` files (`scenarios.js:117`).
8. **Classified values are refused, not redacted.** Any `x-classification` on an in-scope declaration, even `public`,
   fails Transform with `PROPOSAL_HOLDS_CREDENTIAL`. `redacted()` in `ask-model.js` is never called.
9. **The agent reports TRANSFORMED without verifying anything** (`agent/form.mjs:35`). Its contract says it "hands
   back every behavior as a verified scenario of a canonical feature".
10. **The experience contract has inconsistencies of its own** that only its owner can correct: provider kinds,
    captions against provider tables, `serves` against captions, and a flow that reaches each outcome only through the
    agent's one direct step ([upstream corrections](#upstream-corrections-for-the-experience-contracts-owner)).

## Decisions needed

Each item is a question nothing written settles yet. Each says who decides.

### For the experience contract's owner

These change the adopted experience contract, its feature files or its coverage map. This repository keeps them
exactly as the design wrote them, so they are corrected there first.

1. **`scenario-run-request.v1`.** `ide-js` must "supply the mode, circuit digest, fixture identity and input revision"
   (`experience-contract.json:2495`). The feature's input has only `circuit`, `input` and `mode`
   (`execute-scenario-circuit.v1.feature:10-13`). The request check refuses extra fields. Which is right?
2. **`scenario-repair.v1`.** Is it the *proposed* repair, as its consumers read it (cause, smallest change, affected
   consumers; `experience-contract.json:1807`)? Or is it the *verified* outcome, as the agent emits it after
   verification (`agent/form.mjs:139`)? What are its fields?
3. **The outcome of Verify, Publish, Execute and Debug.** Every feature ends in `repository-transformation-result.v1`.
   Does each scene nest its own result in that wrapper, as Publish nests `published-scenarios.v1`? Or does each end in
   its own contract?
4. **Evidence across revisions.** The kept design evidence carries an earlier revision's observations into a later one.
   `bound-kernel` must never relabel evidence for another digest. Which holds?
5. **Captions and `serves`.** 45 consumer–scenario pairs are served without being named in the scenario's caption.
   Must every serving consumer be named? Then either `serves` or the captions change.
6. **Provider kinds.** The feature-spec's provider kind has no `agent` or `module`
   (`sej/contracts/feature-spec.schema.json:228-234`), so 13 provider rows give the wrong kind.
7. **The contract flow.** Does a consumer fire on any one input or on all of them? Must each scene reach its outcome
   without the agent's direct step? Without it, Verify and Publish have no path from their input to their outcome.
8. **Consumer contracts that differ from what the code does:**
   - The agent runs Execute, but its contract serves no Execute scenario and consumes no `scenario-run-request.v1`.
   - `publish-project-scenarios` takes `publication-request.v1`, but its contract doesn't consume it.
   - `run-scenario-circuit` reads none of the `scenario-verification.v1`, `scenario-debug-request.v1`,
     `scenario-repair.v1` and `working-project.v1` its contract consumes.
   - `wording-model` serves `infer` and `distinguish-alternatives`, but plays no part in either.
   - `inference-model` is handed source SEJ and the obligations in scope, but declares only facts and observations.
   - `bound-kernel` is handed the reading, not `feature-obligation.v1`.
9. **`publication-request.v1`.** The estate's `publication-lifecycle` capability already uses this id for another
   shape (`docs/sla/authoring-evidence.v1.json:104,176`). Rename one?
10. **The coverage map's section 21** lists 18 consumers and leaves out `sej-editor`
    (`docs/coverage/scenario-resolution.json:5237`).

### For this repository

11. **`working-project.v1`.** No code names it. Is it the project manifest plus its working buffers, each by its
    working digest (`project-files.js:52-87`)?
12. **`scenario-inference.v1`.** Three shapes carry the id:
    - `resolution-inference.schema.json` at its top level, which requires `simulated: true`, so a real reply can't
      hold it;
    - its `#/$defs/response`;
    - the kept record in `propose-project-scenarios-result.schema.json`.

    Which one is the contract?
13. **`project-scenarios.v1`.** The schema with this id (`project-scenarios.schema.json`) is the old shape. The agent's
    real output fails it and holds `resolution-document.schema.json` instead. Should the id move to that shape, and the
    old reader retire (`ide.js:538,551`, `scenarios.js:63`)?
14. **`project-facts.v1`.** `needs.json` says the reader capability produces it. In the code, the page works it out
    (`resolution.js:99-175`). Which?
15. **`accepted-identity.v1`.** Must it carry the evidence it was accepted on, so "kept while the evidence holds" can be
    checked?
16. **`project-observations.v1`.** The field names for the setup, the probe before, the event and the probe after are
    written nowhere.
17. **Reading a repository of any size.** How does the agent read a whole repository without a cap on files,
    characters or languages?
18. **"The project's own language."** `wording-model` must label in it. Nothing defines it in a checkable way.
19. **`repository` in the Transform request.** Is it the project id, which the page sends (`project-experience.js:185`),
    or the repository's name?
20. **`authorization` in the publication request.** What does it hold? The test sends `'reviewed'`.

### For the catalogue

These are declared, published and activated from the API catalogue page, only on the owner's word:

21. `bind-feature-obligation`, `declare-feature-obligation` and `retain-scenario-identity`: none is declared.
22. `resolve-scenario-obligation`: needs a repository-owned SEJ source. Its source path in `ruleset.json:4` is no
    repository file; the SEJ is kept only inside the design evidence.
23. `propose-project-scenarios`: the eight-step form has no catalogue form. Generation 102 selects the three-step
    version.
24. `publish-project-scenarios`: a local form only.
25. `read-code-into-circuit`: reads one file. The contract asks for a whole repository and `project-facts.v1`.
26. `transformation-agent`: absent from generation 102.

## The contracts, one row each

Producers and consumers are as the experience contract names them. "Held by" is the code or test that holds a value to
the contract.

| Contract | Producers → consumers | Schema in this repository | Held by | Status | What's missing, and the source to derive it from |
|---|---|---|---|---|---|
| `repository-transformation-request.v1` | the engineer (Transform's input) → transformation-agent, read-code-into-circuit | none | The request check built from the feature's input fields (`agent/form.mjs:154-157`); `propose.test.mjs:193-198` | PARTIAL | A schema. Source: Transform's `input.fields` (`experience-contract.json:57-75`). See decision 19. |
| `repository-transformation-result.v1` | transformation-agent, console-layout-js, ide-js, invocation-join, sej-editor → the engineer (every scene's outcome) | none | The page checks `contractId` and TRANSFORMED/EXCEPTION (`project-experience.js:92`) | PARTIAL | A schema for `{contractId, status, output, inputRevision, reading, sources, circuits}` (`agent/form.mjs:35`). The override at `agent/form.mjs:159`. See decision 3. |
| `scenario-verification-request.v1` | the engineer (Verify's input) → transformation-agent | none | The request check; `propose.test.mjs:167-170` | PARTIAL | The page never sends it. Source: Verify's `input.fields` (`experience-contract.json:483-500`). |
| `scenario-verification.v1` | verify-scenario → transformation-agent, declare-, publish-project-scenarios, run-scenario-circuit, ide-js, sej-editor | none | Read by `publish/form.mjs:101-103`; `propose.test.mjs:228-236` | PARTIAL | The shape is only in code (`agent/form.mjs:69-88`); the agent, not a verifier, produces it. Source: `experience-contract.json:2120-2123`. |
| `publication-request.v1` | the engineer (Publish's input) → transformation-agent | none | The request check; `publish/form.mjs:101-104` | PARTIAL | A schema. Source: Publish's `input.fields` (`experience-contract.json:778-800`). See decisions 9 and 20. |
| `published-scenarios.v1` | publish-project-scenarios → transformation-agent, run-scenario-circuit | none | Read back by `readPublished` (`publish/form.mjs:73-95`); `propose.test.mjs:254-265` | PARTIAL | The shape is only in code (`publish/form.mjs:136`). Source: `experience-contract.json:2234-2236`. |
| `scenario-run-request.v1` | ide-js → run-scenario-circuit | none | The request check; `run-scenario-circuit.js:64-65` | PARTIAL | No page code builds it. See decision 1. |
| `scenario-run.v1` | run-scenario-circuit → transformation-agent, invocation-join, sej-editor | none | `propose.test.mjs:348-366` | PARTIAL | No schema and no `contractId`. Each call's answer is not kept (`run-scenario-circuit.js:30`); events are not keyed by fixture or input revision (`:19,32,51`). Source: `experience-contract.json:2294-2298`. |
| `scenario-debug-request.v1` | the engineer (Debug's input) → transformation-agent, run-scenario-circuit | none | The request check; `propose.test.mjs:303,317` | PARTIAL | The page never sends it. `evidence` is an opaque string. Source: Debug's `input.fields` (`experience-contract.json:1425-1450`). |
| `scenario-repair.v1` | transformation-agent → verify-scenario, run-scenario-circuit, ide-js | none | `propose.test.mjs:318-325` | PARTIAL | See decision 2. Cause, change and affected consumers are not in what is emitted. |
| `working-project.v1` | sej-editor → transformation-agent, verify-scenario, publish-project-scenarios, run-scenario-circuit | none | none: no code names it | **MISSING** | See decision 11. |
| `run-output.v1` | run-scenario-circuit → invocation-join | `resolution-run-output.schema.json#/$defs/output` (registered, `agent/registry.json:160`) | `run-scenario-circuit.js:6-8,69-71`; `resolution.test.mjs:340` | HELD (producer side) | The schema never names the id. On a real project there are no records to draw (`project-experience.js:66`). |
| `project-facts.v1` | read-code-into-circuit → inference-model, propose-, resolve-scenario-obligation | none by id; nearest is `resolution-resolution.schema.json#/$defs/facts` | Only inside the resolution record (`propose/form.mjs:208`) | PARTIAL | A per-action facts contract: trigger, circuits reached, effect classes, reads, whether the inventory is complete, revision digest. Source: `needs.json` `facts`. See decision 14. |
| `project-observations.v1` | bound-kernel → inference-model, propose-, resolve-scenario-obligation, verify-scenario | none by id; nearest is `resolution-evidence.schema.json` `sets[].by` | Checked ad hoc (`propose/form.mjs:92-94`) | PARTIAL | No producer: `project-page.js:76-85` keeps before, after and completed and drops the setup (`:80`), and `services.observe` has no implementation. Source: `needs.json` `observe`. See decision 16. |
| `project-resolution.v1` | resolve-scenario-obligation → wording-model, propose-, retain-scenario-identity | `resolution-resolution.schema.json` | `propose/form.mjs:208`; `scenarios.js:153-155`; `propose.test.mjs:77`; `resolution-contracts.test.mjs:89` | HELD | `contractId` is a pattern, not a constant. |
| `scenario-wording.v1` | wording-model → propose-project-scenarios | none by id; `resolution-wording.schema.json` is the design's simulated shape | Each label checked (`propose/form.mjs:221`); `propose.test.mjs:138-151` | PARTIAL | A schema for the reply `{<obligation>: {label}}`. Source: `propose/form.mjs:213-223`. |
| `scenario-inference.v1` | inference-model → propose-project-scenarios | three candidates (decision 12) | `propose/form.mjs:150`; `resolution.js:36-61`; `propose.test.mjs:204-235` | PARTIAL | A schema with this id for the reply `{recommendation, obligations}` (`propose/form.mjs:42-44`). |
| `accepted-identity.v1` | retain-scenario-identity → resolve-scenario-obligation | none; only `facts.accepted`, a string | The retain receipt is checked ad hoc (`publish/form.mjs:123-124`) | **MISSING** | Source: `needs.json` `retain` ("by project, action and revision"). See decision 15. |
| `feature-obligation.v1` | declare-, bind-feature-obligation → bound-kernel, propose-, resolve-scenario-obligation, bind-, verify-scenario, publish-, scenarios-sej-js | none by id; the shape is in `resolution-obligations.schema.json` (`obligations.items`, `supplied.items`) | `propose/form.mjs:114,119,161`; `project-experience.js:106-108` | PARTIAL | A schema with this id. Declare returns only `{revision, obligation, digest}` (`publish/form.mjs:114-116`). |
| `project-assembly.v1` | scenarios-js, scenarios-sej-js → console-layout-js, invocation-join | none; `resolution-assembly.schema.json` is the member list, not this | `resolution.test.mjs:346-369` counts chips only | **MISSING** | The real producer is `resolution.js:363-375` (`{doc, edges, open, broken, calls, kinds}`). Source: `needs.json` `assembly` and `declared-calls`. |
| `project-scenarios.v1` | propose-project-scenarios → transformation-agent, verify-scenario, declare-, publish-, scenarios-js, console-layout-js, ide-js, sej-editor | `project-scenarios.schema.json` (old shape; the real output fails it) and `resolution-document.schema.json` (the real output holds it) | `propose/form.mjs:207,223`; `propose.test.mjs:76,92` | PARTIAL | See decision 13. Source: `needs.json` `digests`. |
| `component-source.v1` | scenarios-js → transformation-agent, ide-js, sej-editor | `component-source.schema.json` (registered, `agent/registry.json:144`) | `propose.test.mjs:113-114,127-131` | HELD | Callers at runtime don't check it again (`agent/form.mjs:124`). |
| `sej-source` | read-code-into-circuit → bound-kernel, bind-, run-scenario-circuit, scenarios-js, scenarios-sej-js, ide-js, sej-editor | `sej/contracts/sej-source.schema.json` | Only the resolver's own source is held (`tools/frontend-kernel/page/resolution-design.mjs:162`) | PARTIAL | The agent's sources and `scenarioSej`'s circuits are never held to it. A probe found they would hold: 31 of 31 and 11 of 11. |
| `feature-spec` | declare-feature-obligation → ide-js, sej-editor | `sej/contracts/feature-spec.schema.json` | Each drafted spec (`tools/frontend-kernel/page/resolution-design.mjs:159-160`) | PARTIAL | Its producer is not declared (decision 21). |

## The consumers, clause by clause

### The agent and its models

26 clauses held, 18 partly held, 2 missing.

**transformation-agent** (proven by the agent loop)

| Kind | Clause | Implemented at | Held by | Status | What's needed |
|---|---|---|---|---|---|
| then | calls the catalogue's capabilities in order; each behavior a verified scenario | `project-experience.js:180,184`; `propose/form.mjs:235-244`; `agent/form.mjs:22-36` | `propose.test.mjs:416,477-489,78-79` | PARTIAL | TRANSFORMED is issued without verification (summary item 9). |
| then | only a choice no case can decide comes back | `propose/form.mjs:199-202`; `agent/form.mjs:35` | `propose.test.mjs:80,83,196,463-466` | HELD | |
| then | each default checked against the evidence and the resolver before drafting | `propose/form.mjs:163-173`; `resolution.js:36-61` | `propose.test.mjs:220-235` | HELD | |
| then | cause, smallest change, affected consumers; repair applied only to an isolated working revision; originals kept | `agent/form.mjs:108-139` | `propose.test.mjs:295-325`; `resolution.test.mjs:180-181` (replay) | PARTIAL | No affected-consumers list and no change-size check. `approved` is self-reported by an injected service (`agent/form.mjs:127`). The isolation guard is untested. |
| never | publish or declare without the engineer's approval of the pattern | `publish/form.mjs:100-104` | `propose.test.mjs:250-253` | HELD | |
| never | make a choice the evidence leaves open | `propose/form.mjs:199-202`; `resolution.js:58` | `propose.test.mjs:80,443` | HELD | |
| never | count a refusal, an unanswered call or a missed outcome as a pass | `agent/form.mjs:52,74,102-104` | `propose.test.mjs:364-366` (Execute only) | PARTIAL | Verify with a refused run, an unanswered call and a missed outcome is untested. |
| never | write SEJ by hand | `agent/form.mjs:29`; `project-experience.js:144-146` | `propose.test.mjs:460-462` | HELD | |
| never | see a secret's value, or a classified value before it's redacted | `propose/form.mjs:55,66` (model boundary only) | none | PARTIAL | Summary item 8. Nothing guards what the agent itself reads (`agent/form.mjs:23`). |
| never | cap, sample or skip a behavior | `propose/form.mjs:198,205-206` | `propose.test.mjs:138-144,78-79,200` | PARTIAL | Summary item 7; decision 17. |
| never | leave the engineer a step to claim, a binding to supply, a candidate to admit or a scenario to accept one by one | `propose/form.mjs:98-123`; `publish/form.mjs:113-116` | `propose.test.mjs:256,78` | HELD | |
| never | ask what a feature file already answers | by construction (`propose/form.mjs:199-202`) | none | PARTIAL | A test: a declaration whose case tells the candidates apart yields no choice. |
| never | accept an inference with no default, or none supported by a distinguishing case | schema; `resolution.js:40,44,55,58` | `propose.test.mjs:220-235` (wrong default only) | PARTIAL | Tests for a missing and for a non-distinguishing `tells`. |
| never | silence a failure by changing the expected behavior, bypassing a check or publishing an unverified repair | `agent/form.mjs:131-136` | `propose.test.mjs:318-320` (input change only) | PARTIAL | Test a changed expectation, and that a verified fix can't publish without Verify. |
| proven | each turn's output held to the contract it produces; each verb ends on its scene's state | `agent/form.mjs:152-157` (input only) | `propose.test.mjs:196,255,322,349` | PARTIAL | Summary item 3. `turn()` never checks that the status is one of the scene's outcomes; Publish failures throw instead of ending on an outcome. |
| serves | transform | `agent/form.mjs:22-36` | `propose.test.mjs:192-198,377-475` | HELD | |
| serves | read-behavior | `agent/form.mjs:23-25`; `propose/form.mjs:87-96` | observe is stubbed to fail (`propose.test.mjs:35`) | PARTIAL | The observe path never runs in a test. |
| serves | account-for-steps, exception | `propose/form.mjs:98-123,183-209` | `propose.test.mjs:78-79,200` | HELD | A binding mismatch is untested. |
| serves | retain-decision | none | none | **MISSING** | Publish retains only proposed rows (`publish/form.mjs:120-124`). The engineer's own choice never reaches `retain-scenario-identity`. |
| serves | verify, check-outcomes, publish | `agent/form.mjs:69-88`; `publish/form.mjs` | `propose.test.mjs:237-265` | HELD | |
| serves | moved | Verify and Publish turns | `propose.test.mjs:267-293` | PARTIAL | "A revision lands" exists only in the replay (`resolution-view.js:275-279`). |
| serves | propose-fix, apply-fix | `agent/form.mjs:108-139` | `propose.test.mjs:295-325` | PARTIAL | As the repair `then` row. |

**inference-model** (proven by the agent loop)

| Kind | Clause | Implemented at | Held by | Status | What's needed |
|---|---|---|---|---|---|
| then | at least two distinct candidates, the six facets, fixtures | `propose/form.mjs:42-44,150-154,164-167` | runtime only | PARTIAL | A test (one candidate is refused). |
| then | a default with a grounded explanation | schema; `resolution.js:40-42` | `propose.test.mjs:220-235` | PARTIAL | The rationale is only checked as non-blank. |
| then | every candidate's prediction for every case | `resolution.js:47-57` | `propose.test.mjs:204-235` | HELD | |
| then | a case that tells each alternative apart | `resolution.js:58` | `propose.test.mjs:220-235` | HELD | |
| never | leave the default to the resolver, or choose by order or confidence, or authorize its own choice | `propose/form.mjs:168-173` | `propose.test.mjs:210-213`; `resolution.test.mjs:94-106` (replay) | PARTIAL | A loop test with candidates reversed, and one with a confidence field. |
| never | declare, admit or publish | `propose/form.mjs:159,173` | `propose.test.mjs:212-213` | HELD | |
| never | see a classified value unredacted | `propose/form.mjs:55` | none | PARTIAL | As the agent's secret row. |
| never | cap candidates or scenarios | `propose/form.mjs:42-44` | `propose.test.mjs:138-144` | HELD | |
| proven | checked against source, revision and cases; the resolver in either order | `propose/form.mjs:144-179`; `resolution.js:41-48` | `propose.test.mjs:220-235` | PARTIAL | "Either order" holds only in the replay. |
| serves | infer, check-default | `propose/form.mjs:134-181` | `propose.test.mjs:204-235` | HELD | |
| serves | distinguish-alternatives | `resolution.js:55` | none | PARTIAL | A test. |

**wording-model** (proven by the agent loop)

| Kind | Clause | Implemented at | Held by | Status | What's needed |
|---|---|---|---|---|---|
| then | labels in the project's own language | an instruction only (`question.json:13`) | none | **MISSING** | Decision 18, then a guard and a test. |
| then | the meaning's digest is the same with wording on or off | `resolution.js:331`; `propose/form.mjs:219-223` | `propose.test.mjs:147-149,423` | HELD | |
| never | change an identity, boundary, binding or outcome | `propose/form.mjs:217-223` | `propose.test.mjs:149` | HELD | |
| never | word a scenario the rule hasn't settled | `propose/form.mjs:213-216` | none | PARTIAL | A test. |
| proven | each label held to the wording contract | `propose/form.mjs:221` | `propose.test.mjs:147-149,423` | HELD | Extra keys in the answer are ignored, not refused. |
| serves | infer, distinguish-alternatives | none | none | PARTIAL | Wording plays no part in either (decision 8). |

### The catalogue capabilities

| Capability | Declaration | Contracts match its consumer contract | Fixtures |
|---|---|---|---|
| read-code-into-circuit | In the catalogue only (receipt: `docs/maintenance/evidence/2026-12-11/fixture-twins/publish-receipt-adc3c110.json`). It reads one file. | No: the contract asks for a repository in and `sej-source` plus `project-facts.v1` out. | One, and it expects a refusal. 25 success digests are kept in `api-catalogue/data/consumers/frontend-kernel.json`; 0 of 25 matched at generation 83. |
| propose-project-scenarios | Local eight-step form (`propose/form.mjs`). No catalogue form for it; generation 102 selects a three-step version. | Partly: its request carries code and the SEJ index, not facts, observations or obligations. | None usable: `recorded.json` holds only the old grouped answer, which is refused. |
| resolve-scenario-obligation | SEJ only inside the design evidence; a catalogue form compiled by `tools/frontend-kernel/page/transformation-commands.mjs:48-70`; the live page has `resolver: null`. | No: it returns one action's disposition; the record is assembled by `resolution.js:341`. | 17, each equal to its offline run. 4 end in success (PROPOSED, RETAINED); 13 end in refusal or failure classes, which prove only those. None ran on a runtime kernel. |
| bind-feature-obligation | none | No | none |
| retain-scenario-identity | none | No | none of its own |
| declare-feature-obligation | none | No | none |
| publish-project-scenarios | Local form (`publish/form.mjs`); no catalogue command | Partly: its input `publication-request.v1` is not in its consumer contract | none in the catalogue |

Clause by clause:

| Capability | Kind | Clause | Implemented at | Held by | Status |
|---|---|---|---|---|---|
| read-code-into-circuit | then | every file read into SEJ by rule | `tools/frontend-kernel/reader.mjs` (one file) | `reading.test.mjs:309`; `read-by-rule.test.mjs:45` | PARTIAL: no repository-level reading |
| read-code-into-circuit | then | trigger, reach and effects by rule | `resolution.js:99-175` (the page, not the capability) | `propose.test.mjs:70` | PARTIAL |
| read-code-into-circuit | never | ask a model to read code | the reader has no model step | `propose.test.mjs:40` | PARTIAL: no guard on the declared reader |
| propose-project-scenarios | then | document from the rule, every step accounted for | `propose/form.mjs:183-209` | `propose.test.mjs:70-85,192-202` | HELD (local) |
| propose-project-scenarios | then | what nothing explains goes to inference, never left unresolved | `propose/form.mjs:134-181,197-202` | `propose.test.mjs:204-235` | PARTIAL: other behaviors come from caller-supplied `accounts`; INCOMPLETE throws instead of seeking evidence |
| propose-project-scenarios | then | a default drafted only after confirmation | `propose/form.mjs:163-173` | `propose.test.mjs:220-235` | HELD (local) |
| propose-project-scenarios | never | decide a disposition itself | `propose/form.mjs:125-132` (in-process resolver) | `propose.test.mjs:70-85` | PARTIAL: not run through the catalogue's resolver |
| propose-project-scenarios | never | a model changes a disposition | `propose/form.mjs:168,211-224` | `propose.test.mjs:138-151,204-218` | HELD |
| resolve-scenario-obligation | then / never | one complete match proposed, else a disposition; the same in either order; never pick between two that fit; never a score | the SEJ; `resolution-resolution.schema.json` | `resolution.test.mjs:87-101`; `propose.test.mjs:77` | HELD offline |
| bind-feature-obligation | then | bound to ranges by content; a moved range followed | `resolution.js:217-229` (the page checks a supplied binding) | `propose.test.mjs:87-104,267-293` | PARTIAL |
| bind-feature-obligation | never | bind by name or position | `resolution.js:211-215` finds range ends by step name | none | **MISSING** |
| retain-scenario-identity | then / never | kept while the evidence holds; a contradiction answered, never replaced silently | the resolver's `accepted` and CONFLICT branches | `resolution.test.mjs:87`; the `contradicted` fixture | PARTIAL: no store. Accepted at INCOMPLETE, STALE, INVALID_RULESET and NO_PROFILE are not covered. |
| declare-feature-obligation | then | six facets from the spec | none | `propose.test.mjs:256` counts calls only | **MISSING** |
| declare-feature-obligation | then | stored as given against its digest | `publish/form.mjs:116` | `propose.test.mjs:247-265` (stub) | PARTIAL |
| declare-feature-obligation | never | declare without approval | `publish/form.mjs:101-104` | `propose.test.mjs:250-253` | HELD (caller side) |
| declare-feature-obligation | never | author through anything but the estate's own writers | none | none | **MISSING** |
| declare-feature-obligation | proven | held to the obligation contract before it is stored | not checked before declare | none | PARTIAL |
| publish-project-scenarios | then | persisted in cloud storage by digest | `publish/form.mjs:33-57,131-135` | `propose.test.mjs:247-265` | PARTIAL: the only store is the test's map |
| publish-project-scenarios | then | an unchanged meaning stores only the binding | `publish/form.mjs:65-71` | `propose.test.mjs:267-293` | HELD (local) |
| publish-project-scenarios | then | manifest by digest, imports by reference, call targets | `publish/form.mjs:38-55,91-93` | `propose.test.mjs:327-376` | HELD (local); imports by reference not asserted |
| publish-project-scenarios | never | publish when a fixture misses its outcome; store again | `agent/form.mjs:69-88`; `storeOnce` | `propose.test.mjs:244,250-253,289-290` | HELD (local) |
| publish-project-scenarios | proven | every digest recomputed | `readPublished` (`publish/form.mjs:73-95`) | `propose.test.mjs:259-264` | HELD (local) |

### The platform

| Consumer | Kind | Clause | Implemented at | Held by | Status | What's needed |
|---|---|---|---|---|---|---|
| bound-kernel | then | the setup, the probe before, the event and the probe after recorded apart | `project-page.js:42-88` keeps before, after and completed; the setup is dropped (`:80`); after-probes are read before completions are copied (`:82-83`) | `scenarios.test.mjs:257-270` (before and after only) | **MISSING** | A `project-observations.v1` schema with the four parts and the digest; a runner that copies completions before probing. Source: `needs.json` `observe`, whose `replaces` names this defect. |
| bound-kernel | then | kept by the revision's digest, reused for the same digest | `propose/form.mjs:87-95`; `resolution.js:178,193` | none (observe never runs) | PARTIAL | An implementation of `services.observe`. |
| bound-kernel | never | relabel evidence for a revision with another digest | `resolution.js:183,194` do relabel | `propose.test.mjs:286-287` asserts it | **MISSING** | Summary item 2; decision 4. |
| bound-kernel | proven | each case held to the evidence contract | presence only (`propose/form.mjs:93`) | none | **MISSING** | A schema, checked there. |
| verify-scenario | then | each fixture reaches its outcome or fails on the circuit | `resolution-view.js:393-405`; `agent/form.mjs:74` | `propose.test.mjs:237-245` | PARTIAL | Answers come from kept design observations. |
| verify-scenario | then / never | only provider answers mocked, never the kernel | `from-sej.js:568` names the kernel as a label; `resolution-view.js:701-704` answers internal calls from recorded child visits | `propose.test.mjs:237` | PARTIAL | Execute callees as the agent's handoffs do (`agent/form.mjs:46-63`); refuse a kernel the engine can't realize. |
| verify-scenario | then | debug: the original failure, its consumers and regressions; the issue kept open | `agent/form.mjs:108-140` | `propose.test.mjs:295-326` (two outcomes) | PARTIAL | Tests for NOT_REPRODUCED, a changed expectation and CONSUMER_MISSING. |
| verify-scenario | then | bound to the working digest; invalidated when a buffer changes | `agent/form.mjs:72` | STALE_REVISION untested | PARTIAL | A test. |
| verify-scenario | never | a refusal or unanswered call counted as a pass | `from-sej.js:682`; `agent/form.mjs:74` | `sej/inspection.test.mjs:78`; `propose.test.mjs:244` | HELD | |
| verify-scenario | proven | runs through the binding's kernel | falls back to the ruleset's kernel (`resolution-view.js:532-536`); 5 of 13 design bindings name no kernel | none | PARTIAL | Require `binding.kernel`, or refuse an unbound kernel. |
| run-scenario-circuit | given / then | a published circuit by digest, plus input; the response carries revision, circuit, input, root and invocation identity | `run-scenario-circuit.js:59-60,67-70` | `propose.test.mjs:327-367` | HELD (unit) | |
| run-scenario-circuit | then | every visit kept with its call, its answer and the steps each kernel ran | `run-scenario-circuit.js:17,30-31`; answers live only in a local (`:36,42`) | `propose.test.mjs:359` (calls only) | PARTIAL | Keep answers and steps on each visit. |
| run-scenario-circuit | then | runs on the kernel its binding names | falls back to a default (`run-scenario-circuit.js:15`) | `propose.test.mjs:357-359` | PARTIAL | As verify-scenario's kernel row. |
| run-scenario-circuit | then | UI state and artifact; CLI command, streams and exit status | `run-scenario-circuit.js:8,69,71` | CLI only (`propose.test.mjs:345`) | PARTIAL | UI and FILE_MISMATCH tests. |
| run-scenario-circuit | then | each case independent; declared answers only; effects isolated | `agent/form.mjs:96-104`; the binding is handed on uncloned (`run-scenario-circuit.js:39`) | none | PARTIAL | Clone it; suite and isolation tests. |
| run-scenario-circuit | then | ordered frames and events keyed by fixture, input revision and invocation | run, revision and visit only (`run-scenario-circuit.js:19,32,51`) | none | PARTIAL | The keys and streamed frames, and a test. |
| run-scenario-circuit | then | outcome, returned values and prevented effects compared; all kept | outcome only (`agent/form.mjs:102`) | page replay only | PARTIAL | |
| run-scenario-circuit | then | reproduce, then repeat on the working revision | an injected service, not this runner (`agent/form.mjs:111-134`) | `propose.test.mjs:295-326` | PARTIAL | Route reproduction through the runner. |
| run-scenario-circuit | never | substitute a controlled answer in project mode | none | none | **MISSING** | A guard and a project-mode test. |
| run-scenario-circuit | never | mock an internal call; count a trial as verification; let a verdict, replay or record stand for the new run; let a trace stand for what the user received | `run-scenario-circuit.js:33-36,58,68-70` | `propose.test.mjs:355-366,440-444` | HELD (unit) | The page's trial reuses the recording's frame (`resolution-trials.js:56`). |
| run-scenario-circuit | never | report a missing binding, unanswered call or stopped run as success; accept invalid input | `run-scenario-circuit.js:14,16,41,47,50,65` | only UNEXECUTED is asserted | PARTIAL | Assert each reason; test invalid input. |
| run-scenario-circuit | proven | project, edited, invalid and integrated runs; isolation, order, supersession, reset | fixture mode and identity only | page replay (`resolution.test.mjs:258-287`) | PARTIAL | |

### The micro-frontend modules

Which file each consumer is:

| Consumer | File |
|---|---|
| scenarios-js | `scenarios.js`; content-following in `resolution.js` `boundOf` and `document`, and `resolution-view.js` `spansOf` |
| scenarios-sej-js | No module of its own. Realized by `resolution-view.js` `scenarioSej` (`:547-571`) and the assembly's edges (`resolution.js:366-369`). No feature names it as a provider. |
| console-layout-js | `console-layout.js` `projectChip` (`wideView`) and `projectAssembly` (`estateGrid`), called by `resolution-view.js` `assemblyBoard` |
| ide-js | `ide.js` only routes (`ideScreen` hands over to `resolution-view.js`), which draws the circuit view |
| invocation-join | No module of its own. Spread over `resolution.js` `trace`, `resolution-view.js` and `resolution-trials.js` |
| sej-editor | `project-files.js` and `editor.js` |

| Consumer | Kind | Clause | Implemented at | Held by | Status | What's needed |
|---|---|---|---|---|---|---|
| scenarios-js | then | each range checked by content and followed when moved | `resolution.js:217-229`; `scenarios.js:132-145` | `propose.test.mjs:267-293,103` | PARTIAL | A real project keeps one revision (`project-experience.js:46,62`). |
| scenarios-js | then | every step assigned | `resolution.js:282-339`; `scenarios.js:164` | `propose.test.mjs:78-79`; `resolution.test.mjs:237` | HELD | Its negative guards are untested. |
| scenarios-js | then | any part opens its repository, commit, path and exact lines | `resolution-view.js:579-638` | `resolution.test.mjs:119-136` (replay) | **MISSING on a real project** | Summary item 6: ranges per circuit from the reading. |
| scenarios-js | then | the first divergence names its operation, provider and source | `resolution-view.js:1085-1122` | `resolution.test.mjs:176-187` | PARTIAL | Replay only: Debug names its need on a real project. |
| scenarios-js | never | resolve a range by its name | `scenarios.js:26-35,63-89` do | `scenarios.test.mjs:65-100` asserts it | **MISSING** | Summary item 2. |
| scenarios-js | never | invent locations; link lines not checked against the import | `scenarios.js:179-181`; `resolution-view.js:590-604` | `propose.test.mjs:106-136`; `resolution.test.mjs:129-135` | HELD | |
| scenarios-sej-js | then / proven | a typed call from operation to feature, every declared call drawn | `resolution.js:366-369`; `console-layout.js:1908-1916` | `resolution.test.mjs:361-364` counts pins only | PARTIAL | Assert each call's input and product. |
| scenarios-sej-js | never | draw an undeclared call | `resolution.js:366` | `resolution.test.mjs:363` | HELD | |
| scenarios-sej-js | never | depend on the previous operation | `resolution-view.js:559-566` | `resolution-guard.test.mjs:83-101` (numeric paths only) | PARTIAL | `scenarios.js` `eventSourceOf` (`:201-213`) chains operations, and `scenarios.test.mjs:102-114` pins it. |
| console-layout-js | then | canonical chips, every call typed | `console-layout.js:1868-1919`; `resolution-view.js:822-841` | `resolution.test.mjs:365-366`; `propose.test.mjs:432-447` | PARTIAL | Typing unasserted. |
| console-layout-js | then / never | no unresolved step, unnamed circuit, function drawn as its own circuit, or unclaimed step | `resolution-view.js:843-856,1195-1198`; `scenarios.js:164-165` | `resolution.test.mjs:218,237,365,367`; `propose.test.mjs:78` | HELD | |
| console-layout-js | proven | drawn from its contract, every word from data | none | `resolution-guard.test.mjs:57-68` | PARTIAL | The guard's module list (`resolution-guard.test.mjs:15`) leaves out `console-layout.js`, `ide.js`, `scenarios.js` and `project-experience.js`. No `project-assembly.v1`. |
| ide-js | then | drill down: chip, cases, operations, code, kernel | `resolution-view.js:944-950,1210-1242` | `resolution.test.mjs:119-137` | PARTIAL | On a real project, one press is checked only for not throwing (`propose.test.mjs:452`). |
| ide-js | then | each part shows its SEJ and its piece of the spec | `resolution-view.js:1528-1537` | none | PARTIAL | The spec appears only for a declaration, never per part. |
| ide-js | then | original code highlighted, with a permalink; any part opens its lines | `resolution-view.js:579-690` | `resolution.test.mjs:119-136,183-195` | **MISSING on a real project** | Summary item 6. |
| ide-js | then | a run request carries mode, circuit digest, fixture identity and input revision | none | none | **MISSING** | The page composes no `scenario-run-request.v1` (decision 1). |
| ide-js | never | a granular list, anything but the chip, a mechanic circuit, a run admitted on open or press, simulated data, an unserved need shown as a refusal | `resolution-view.js:185-193,290-293`; `project-experience.js:64-67` | `resolution.test.mjs:218,365-367`; `propose.test.mjs:439-445,477-499`; `resolution-contracts.test.mjs:49-71` | HELD | |
| ide-js | never | a facet made into a level | `resolution-view.js:868-871,944-950` | none | PARTIAL | A test. |
| ide-js | never | the address on another screen; Transform disabled or called unavailable; the experience behind a replay | `page.js:797-819` | `propose.test.mjs:479`; `scenarios.test.mjs:221-228`; the address walk (`tools/frontend-kernel/page/project-address.mjs`) | PARTIAL | No node test covers the page's routing. A project not listed, or whose code can't be read, still falls back to the earlier IDE (`page.js:871,874`; `ide.js:1036`). |
| invocation-join | then (six clauses) | visits light chips; held to calls; output beside the circuit; refusal reasons kept; expected against observed; before and after a repair | `resolution-view.js:823-838,1014-1182`; `resolution.js:389-401` | `resolution.test.mjs:166-182,258-287,336-371`; `propose.test.mjs:327-367` | PARTIAL | Replay or recordings only: a real project has no runs, and Execute names its need. |
| invocation-join | never | the topology moved | `console-layout.js:1890-1919` | `resolution.test.mjs:368` | HELD | |
| invocation-join | never | stale or missing output shown as confirmed; late events from a superseded run; an expectation shown as observed | `resolution-view.js:1020-1029,1161`; `page.js:2258-2265` | `resolution.test.mjs:166-170,267,284` | PARTIAL | Tests for missing output and superseded events. |
| sej-editor | then | the import read-only; one SEJ file per circuit, with references | `project-files.js:47,60`; `editor.js:63` | `resolution.test.mjs:293-305` | PARTIAL | Read-only is untested. |
| sej-editor | then | validate, complete and run by working digest; stepping synced; the verified manifest shown before publish | `project-files.js:79-224`; `editor.js:97-138` | `resolution.test.mjs:306-333` | PARTIAL | Replay only: a run names its need on a real project. |
| sej-editor | then / never | Explorer collapsible and restored; never invalid SEJ substituted; never Explorer in a competing view | `resolution-view.js:1600-1615`; `project-files.js:91-102,234-238,282-284`; `editor.js:18-46` | `resolution.test.mjs:308-331` | HELD (replay) | |
| sej-editor | never | an unverified publish; a circuit duplicated per call; a decoration persisted | `resolution-view.js:433`; `project-files.js:54-70` | `resolution.test.mjs:294,327` | PARTIAL | Decoration persistence is untested. |
| sej-editor | proven | a repeated call followed, edited, rerun, trees compared | none | `resolution.test.mjs:316-329` | PARTIAL | The test follows the first call, not a repeated one. |

## Upstream corrections for the experience contract's owner

These are in the experience contract, its feature files or its coverage map. They are the decisions above, with the
evidence:

- **Provider kinds (13 rows).** Modules are listed as `platform`:
  - `sej-editor` in all five features;
  - `ide-js` in verify, execute and debug;
  - `scenarios-js` in verify and debug;
  - `invocation-join` in execute and debug.

  The agent is listed as `platform` at `debug-scenario-circuit.v1.feature:27`.
- **Captions against provider tables.**
  - Tagged in a caption but missing from the feature's provider table:
    - `transformation-agent` (`transform-repository.v1.feature:31,91`);
    - `console-layout-js` (`:115,139`);
    - `ide-js` (`:121`);
    - `scenarios-js` (`publish-repository.v1.feature:64,70`).
  - In a provider table but tagged by no scenario: `wording-model` (transform) and `retain-scenario-identity`
    (publish).
- **`serves` against captions.** 45 pairs are served without being tagged. Examples:
  - `wording-model`: `infer`, `distinguish-alternatives`;
  - `scenarios-sej-js`: five scenarios and no tag;
  - `ide-js`: nine pairs.

  `resolution-contracts.test.mjs:144` checks only one direction.
- **The flow.** Every scene reaches its outcome only through the agent's one direct step
  (`experience-contract.json:1762`). Without it:
  - Transform and Execute have paths of their own; Debug follows Execute's.
  - Verify and Publish have no path.
  - Providers off every input-to-outcome path:
    - Verify: `bound-kernel`, `resolve-scenario-obligation`, `scenarios-js`;
    - Publish: `retain-scenario-identity`, `scenarios-js`;
    - Execute: `ide-js`, which produces the scene's own input;
    - Debug: `scenarios-js`.
  - All five scenes share one outcome contract, so reaching it doesn't show which scene's outcome was produced.
- **Clauses.** The consumer schema's `steps` allows duplicates and a clause of only a space
  (`consumer-contract.schema.json:151-159`). None occurs today.
- **The coverage map's section 21** leaves out `sej-editor`. The gate counts beats, not consumers, so it still reports
  72 of 72.
- **The coverage map's experience digest** (`docs/coverage/scenario-resolution.json:129`) matches neither the served
  experience contract's digest nor the design's.

## Checks to add

Each check holds something nothing holds today. Several will be red until the work above is done.

1. Every contract id in `consumes`, `produces`, `input.contract` and `outcomeContract` resolves to a registered schema
   whose `contractId` is that id as a constant.
2. Each consumer's produced value is held to that schema where it is produced: the agent's `turn()`, the runner, the
   publisher and the page.
3. Each turn's `status` is one of its scene's outcomes, and its `contractId` is its scene's outcome contract.
4. Evidence is read only at the revision's own digest. Make `propose.test.mjs:286-287` red first (decision 4).
5. No range is resolved by name. Make `scenarios.test.mjs:65-100` red first.
6. On a real project's Transform turn, every drawn part opens at least one line range of the import.
7. Every `serves` pair is tagged in its scenario's caption, and every provider-table row is tagged (decision 5).
8. Every feature provider's kind equals its consumer's kind (decision 6).
9. Per scene, the input reaches the outcome among the consumers that serve it (decision 7).
10. The coverage map's consumer sections equal the experience contract's consumer ids.
11. The agent reads a repository with no cap on files, characters or languages (decision 17).
12. A classified value reaches a model redacted, never refused (summary item 8).
13. The resolution guard covers `console-layout.js`, `ide.js`, `scenarios.js` and `project-experience.js`.
14. The untested refusal paths named in the tables: Verify on a refused run, an unanswered call or a missed outcome;
    a missing or non-distinguishing `tells`; NOT_REPRODUCED, a changed expectation and CONSUMER_MISSING; STALE_REVISION;
    the runner's controlled answer in project mode and invalid input; a facet made into a level; missing output and
    superseded events.

## Proposed order of work

1. **Decide.** The experience contract's owner answers decisions 1–10. This repository answers 11–20.
2. **Write the contracts** this repository owns, each from the source named in its row. Register each, and add checks
   1 to 3. Fix the turn's id override.
3. **Fix the two forbidden behaviours.** Make their tests red first, then follow decision 4 for the evidence, and
   resolve ranges by content only.
4. **Real-project source review.** Keep line ranges per circuit from the reading, so any part opens its lines.
5. **Reading without a cap**, and redaction at the model boundary.
6. **The catalogue's capabilities** (decisions 21–26). Declare, publish and activate each from the API catalogue page,
   on the owner's word. Fixtures must end in success.
7. **The other verbs on a real project.** Verify, Publish, Execute and Debug send their requests once their
   capabilities are served.
8. **Add the remaining checks** from [Checks to add](#checks-to-add).

## Not verified

- No live, staging or catalogue read. The current selection of each capability, and whether anything outside this
  repository already serves bind, declare, retain, observe or cloud storage, are unknown.
- No live Transform, Verify, Publish, Execute or Debug. The address walk (`project-address.mjs`) was not run for this
  audit. It passed earlier the same day in both clients and on staging.
- No run of the resolver's fixtures on a runtime kernel. Only the in-process engine ran them.
- Whether the resolver's SEJ was written by rule.
- Only the tests listed under [How](#how) were run.
- Each audit cites its own file and line. Seven findings were re-checked by hand (see [How](#how)); re-check the
  others before acting on one.

## Settled by the design's decision 23 (2026-12-22)

Later the same day, the design answered this audit with decision 23: every contract a consumer names has its schema,
and each scene ends on its own outcome. The findings above stand as they were found. This section says what the design
now settles and how. It settles what the contracts say, not the code that must meet them. Each still needs its check
from [Checks to add](#checks-to-add), most of them in `agent/frontend/resolution-flow.test.mjs`.

The 29 flow contracts are adopted, one file per id, at `agent/frontend/contracts/flow/<id>.schema.json`. Each scene
ends on its own outcome contract:

| Scene | Request | Outcome | Producer | Statuses |
|---|---|---|---|---|
| Transform | `repository-transformation-request.v1` | `repository-transformation-result.v1` | `transformation-agent` | TRANSFORMED, EXCEPTION |
| Verify | `scenario-verification-request.v1` | `scenario-verification.v1` | `verify-scenario` | VERIFIED, UNVERIFIED |
| Publish | `scenario-publication-request.v1` | `published-scenarios.v1` | `publish-project-scenarios` | PUBLISHED |
| Execute | `scenario-run-request.v1` | `scenario-execution-result.v1` | `invocation-join` | EXECUTED, UNEXECUTED |
| Debug | `scenario-debug-request.v1` | `scenario-debug-result.v1` | `verify-scenario` | FIX_VERIFIED, ISSUE_OPEN |

**Findings:**

- **1.** Settled. Every id a consumer names resolves to its adopted schema, and each versioned one requires its own
  `contractId`.
- **2.** Settled both ways the audit found:
  - Evidence is read only at its revision's own digest. A revision with none of its own is observed, so carrying
    evidence forward is gone.
  - A range is found by its content `{circuit, content, steps}`, never by a step's or a function's name or position.
    Found in one other circuit, it has moved. Found in none or in several, it is `STALE`.

  Both tests the audit names turn red first, then hold the opposite.
- **3.** Settled. A turn ends on its scene's outcome as its producer wrote it, never sets a `contractId` over the
  producer's, and never ends on a status its scene doesn't declare.
- **4.** The forms are named, but none is published yet: decisions 21–26 below.
- **5.** Each verb now has its own request, outcome and producer. Execute is no agent turn. The verbs still run nothing
  on a real project until their capabilities are served.
- **6.** Decision 22 defines `component-source.v1`: each contributing range at the imported commit, found by content.
  A range that can't be proven says so and is never linked. The code is still to change.
- **7.** Settled. The reader reads every file of the commit, with no cap on files, characters or languages, and
  answers `project-facts.v1`.
- **8.** Settled. A classified value reaches a model only through its `x-redact`, as its digest or masked, and a
  classification never refuses the transformation.
- **9.** Settled. `TRANSFORMED` claims no verification. Verify proves the fixtures.
- **10.** Settled upstream:
  - The provider kinds now include `agent` and `module`.
  - Captions, `serves` and the provider table agree.

**Decisions for the experience contract's owner:**

- **1.** `scenario-run-request.v1` carries `circuit`, `mode`, `fixture`, `input` and `inputRevision`. `fixture` is left
  out on project input.
- **2.** `scenario-repair.v1` is the proposed repair, PROPOSED and then APPLIED. The verified outcome is
  `scenario-debug-result.v1`.
- **3.** Each scene ends on its own outcome, wrapped in none.
- **4.** Evidence is never carried across revisions.
- **5.** A consumer serves exactly the scenarios whose captions name it.
- **6.** Provider kinds include `agent` and `module`.
- **7.** A consumer fires on any one contract. Verify and Publish reach their outcomes without the agent's direct step.
- **8.** The consumer contracts were revised:
  - The agent serves no Execute scenario.
  - `publish-project-scenarios` consumes `scenario-publication-request.v1`.
  - `wording-model` serves only `word-scenarios`.
  - `inference-model` consumes the facts, the observations, the source SEJ and the obligations.
  - `bound-kernel` consumes `observation-request.v1`.
- **9.** The publication request is `scenario-publication-request.v1`. `publication-request.v1` stays the estate's.
- **10.** The adopted map lists all 19 consumers, `sej-editor` among them.

**Decisions for this repository:**

- **11.** `working-project.v1` is the SEJ manifest by path and digest, plus each working buffer with the digest it was
  opened from and its own.
- **12.** `scenario-inference.v1` is the inference schema's `$defs/response`, with its `contractId`. The simulation
  around it is no contract of a reply.
- **13.** `project-scenarios.v1` is the resolution document's shape with its `contractId` fixed. The old shape and its
  readers retire.
- **14.** `read-code-into-circuit` produces `project-facts.v1`. The page never works it out.
- **15.** `accepted-identity.v1` carries, by digest, the evidence it was accepted on.
- **16.** `project-observations.v1` keeps `setup`, `before`, `event` and `after` apart, with `change` and `request`.
- **17.** No cap, as finding 7 says.
- **18.** The project's own words are its identifiers split into words, its strings and its comments. A label also may
  use its feature's words and the design's plain words.
- **19.** `repository` is the owner and name on its host, never the project id, and `revision` is the full commit hash.
- **20.** `authorization` is the approved pattern's digest, who approved it and when.

**Decisions for the catalogue (21–26):** decided, not done. Each form is published whole from the API catalogue page,
on the owner's word:

- discovery has the whole eight-step form;
- publication goes beyond a local form;
- the reader reads the whole repository;
- `resolve-scenario-obligation`'s SEJ source becomes a file of this repository;
- bind, declare and retain are declared;
- `transformation-agent` is bound in the generation that serves Project code.

**Still open:**

- Transform's request needs a full commit hash. When a project's pinned import no longer stands, the page names the
  project by its code's digest, so it has no commit to send. The design doesn't say what is sent then.
- [Upstream corrections](#upstream-corrections-for-the-experience-contracts-owner) and
  [Checks to add](#checks-to-add) stand until each check holds.
