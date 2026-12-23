# Fulfillment: Project code

Computed by `node tools/fulfillment/fulfillment.mjs project-code` from the experience contract (`live-circuit/circuit/agent/frontend/data/resolution/experience-contract.json`), its write-ups, its contracts, the design replay (`docs/coverage/scenario-resolution.evidence.json`, 73 scenarios held when collected) and the kept results of the suites it ran. The rules are [rules.json](../../tools/fulfillment/rules.json); [the README](README.md) says how a level is reached. Nothing here is typed: change the evidence and run the gate again.

Evidence collected at `b62eaeca` with 3 paths changed in the working tree (`docs/README.md`, `docs/frontend-kernel/contract-traceability-2026-12-22.md`, `tools/fulfillment/`). Suite `consumer-fixtures`: 162 ok, 0 failed, 1 todo.

## The experience: UNPROVEN

Fulfilled means every node the experience depends on reached OBSERVED. It isn't: scene transform › scenario transform/transform › consumer transformation-agent › clause transformation-agent/then/0: no case.

| Scene | Level | Write-up | Scenarios | Held by |
|---|---|---|---|---|
| transform | UNPROVEN | HOLDS | 20 UNPROVEN | scenario transform/transform › consumer transformation-agent › clause transformation-agent/then/0: no case |
| verify | UNPROVEN | HOLDS | 12 UNPROVEN | scenario verify/verify › consumer verify-scenario › clause verify-scenario/then/1: no case |
| publish | UNPROVEN | HOLDS | 10 UNPROVEN | scenario publish/inspect-project-files › consumer sej-editor › clause sej-editor/then/0: no case |
| execute | UNPROVEN | HOLDS | 17 UNPROVEN | scenario execute/execute › consumer run-scenario-circuit › clause run-scenario-circuit/then/3: no case |
| debug | UNPROVEN | HOLDS | 14 UNPROVEN | scenario debug/reproduce-issue › consumer run-scenario-circuit › clause run-scenario-circuit/then/3: no case |

## What holds the scenarios down

Each node whose own evidence sets a scenario’s level, with the scenarios it holds there. Raising one raises every scenario it holds to the next node down.

| Node | Level | Why | Scenarios held |
|---|---|---|---|
| clause sej-editor/then/0 | UNPROVEN | no case | 16 |
| clause ide-js/then/0 | UNPROVEN | no case | 14 |
| clause run-scenario-circuit/then/3 | UNPROVEN | no case | 8 |
| clause verify-scenario/then/1 | UNPROVEN | no case | 6 |
| clause resolve-scenario-obligation/then/0 | UNPROVEN | no case | 5 |
| clause publish-project-scenarios/then/1 | UNPROVEN | no case | 4 |
| clause invocation-join/then/0 | UNPROVEN | no case | 3 |
| clause transformation-agent/then/0 | UNPROVEN | no case | 3 |
| clause bind-feature-obligation/then/0 | UNPROVEN | no case | 2 |
| clause console-layout-js/then/0 | UNPROVEN | no case | 2 |
| clause declare-feature-obligation/then/0 | UNPROVEN | no case | 2 |
| clause scenarios-js/then/3 | UNPROVEN | no case | 2 |
| clause bound-kernel/then/0 | UNPROVEN | only refusals reach it, and a refusal proves only the refusal | 1 |
| clause inference-model/then/0 | UNPROVEN | no case | 1 |
| clause propose-project-scenarios/then/0 | UNPROVEN | no case | 1 |
| clause read-code-into-circuit/then/0 | UNPROVEN | no case | 1 |
| clause retain-scenario-identity/then/0 | UNPROVEN | no case | 1 |
| clause wording-model/then/0 | UNPROVEN | only refusals reach it, and a refusal proves only the refusal | 1 |

## Scenarios (73)

A scenario’s own evidence is the design replay until an acceptance run walks it; its level is the lowest of that and its providers.

| Scenario | Own | Level | Held by |
|---|---|---|---|
| transform/transform | DESIGN_REPLAY | UNPROVEN | consumer transformation-agent › clause transformation-agent/then/0: no case |
| transform/browse-projects | DESIGN_REPLAY | UNPROVEN | consumer sej-editor › clause sej-editor/then/0: no case |
| transform/open-circuit-file | DESIGN_REPLAY | UNPROVEN | consumer sej-editor › clause sej-editor/then/0: no case |
| transform/follow-file-call | DESIGN_REPLAY | UNPROVEN | consumer sej-editor › clause sej-editor/then/0: no case |
| transform/read-behavior | DESIGN_REPLAY | UNPROVEN | consumer read-code-into-circuit › clause read-code-into-circuit/then/0: no case |
| transform/track-circuit | DESIGN_REPLAY | UNPROVEN | consumer sej-editor › clause sej-editor/then/0: no case |
| transform/hide-explorer | DESIGN_REPLAY | UNPROVEN | consumer sej-editor › clause sej-editor/then/0: no case |
| transform/restore-explorer | DESIGN_REPLAY | UNPROVEN | consumer sej-editor › clause sej-editor/then/0: no case |
| transform/decompose | DESIGN_REPLAY | UNPROVEN | consumer propose-project-scenarios › clause propose-project-scenarios/then/0: no case |
| transform/infer | DESIGN_REPLAY | UNPROVEN | consumer inference-model › clause inference-model/then/0: no case |
| transform/exception | DESIGN_REPLAY | UNPROVEN | consumer resolve-scenario-obligation › clause resolve-scenario-obligation/then/0: no case |
| transform/compare-alternatives | DESIGN_REPLAY | UNPROVEN | consumer resolve-scenario-obligation › clause resolve-scenario-obligation/then/0: no case |
| transform/retain-decision | DESIGN_REPLAY | UNPROVEN | consumer retain-scenario-identity › clause retain-scenario-identity/then/0: no case |
| transform/account-for-steps | DESIGN_REPLAY | UNPROVEN | consumer bind-feature-obligation › clause bind-feature-obligation/then/0: no case |
| transform/inspect-assembly | DESIGN_REPLAY | UNPROVEN | consumer console-layout-js › clause console-layout-js/then/0: no case |
| transform/inspect-responsibility | DESIGN_REPLAY | UNPROVEN | consumer ide-js › clause ide-js/then/0: no case |
| transform/check-default | DESIGN_REPLAY | UNPROVEN | consumer resolve-scenario-obligation › clause resolve-scenario-obligation/then/0: no case |
| transform/distinguish-alternatives | DESIGN_REPLAY | UNPROVEN | consumer resolve-scenario-obligation › clause resolve-scenario-obligation/then/0: no case |
| transform/word-scenarios | DESIGN_REPLAY | UNPROVEN | consumer wording-model › clause wording-model/then/0: only refusals reach it, and a refusal proves only the refusal |
| transform/transform-savings | DESIGN_REPLAY | UNPROVEN | consumer console-layout-js › clause console-layout-js/then/0: no case |
| verify/verify | DESIGN_REPLAY | UNPROVEN | consumer verify-scenario › clause verify-scenario/then/1: no case |
| verify/compare-source-files | DESIGN_REPLAY | UNPROVEN | consumer sej-editor › clause sej-editor/then/0: no case |
| verify/check-outcomes | DESIGN_REPLAY | UNPROVEN | consumer verify-scenario › clause verify-scenario/then/1: no case |
| verify/inspect-fixtures | DESIGN_REPLAY | UNPROVEN | consumer verify-scenario › clause verify-scenario/then/1: no case |
| verify/inspect-effect | DESIGN_REPLAY | UNPROVEN | consumer bound-kernel › clause bound-kernel/then/0: only refusals reach it, and a refusal proves only the refusal |
| verify/review-input | DESIGN_REPLAY | UNPROVEN | consumer ide-js › clause ide-js/then/0: no case |
| verify/review-provider | DESIGN_REPLAY | UNPROVEN | consumer ide-js › clause ide-js/then/0: no case |
| verify/review-outcome | DESIGN_REPLAY | UNPROVEN | consumer ide-js › clause ide-js/then/0: no case |
| verify/review-operation | DESIGN_REPLAY | UNPROVEN | consumer ide-js › clause ide-js/then/0: no case |
| verify/verify-counterexample | DESIGN_REPLAY | UNPROVEN | consumer verify-scenario › clause verify-scenario/then/1: no case |
| verify/rules | DESIGN_REPLAY | UNPROVEN | consumer resolve-scenario-obligation › clause resolve-scenario-obligation/then/0: no case |
| verify/verify-savings | DESIGN_REPLAY | UNPROVEN | consumer verify-scenario › clause verify-scenario/then/1: no case |
| publish/inspect-project-files | DESIGN_REPLAY | UNPROVEN | consumer sej-editor › clause sej-editor/then/0: no case |
| publish/publish | DESIGN_REPLAY | UNPROVEN | consumer publish-project-scenarios › clause publish-project-scenarios/then/1: no case |
| publish/persist-features | DESIGN_REPLAY | UNPROVEN | consumer declare-feature-obligation › clause declare-feature-obligation/then/0: no case |
| publish/inspect-publication | DESIGN_REPLAY | UNPROVEN | consumer publish-project-scenarios › clause publish-project-scenarios/then/1: no case |
| publish/inspect-spec | DESIGN_REPLAY | UNPROVEN | consumer declare-feature-obligation › clause declare-feature-obligation/then/0: no case |
| publish/moved | DESIGN_REPLAY | UNPROVEN | consumer bind-feature-obligation › clause bind-feature-obligation/then/0: no case |
| publish/compare-bindings | DESIGN_REPLAY | UNPROVEN | consumer scenarios-js › clause scenarios-js/then/3: no case |
| publish/follow-binding | DESIGN_REPLAY | UNPROVEN | consumer scenarios-js › clause scenarios-js/then/3: no case |
| publish/publish-binding | DESIGN_REPLAY | UNPROVEN | consumer publish-project-scenarios › clause publish-project-scenarios/then/1: no case |
| publish/publish-savings | DESIGN_REPLAY | UNPROVEN | consumer publish-project-scenarios › clause publish-project-scenarios/then/1: no case |
| execute/execute | DESIGN_REPLAY | UNPROVEN | consumer run-scenario-circuit › clause run-scenario-circuit/then/3: no case |
| execute/run-file | DESIGN_REPLAY | UNPROVEN | consumer sej-editor › clause sej-editor/then/0: no case |
| execute/execute-providers | DESIGN_REPLAY | UNPROVEN | consumer run-scenario-circuit › clause run-scenario-circuit/then/3: no case |
| execute/check-delivery | DESIGN_REPLAY | UNPROVEN | consumer run-scenario-circuit › clause run-scenario-circuit/then/3: no case |
| execute/inspect-output | DESIGN_REPLAY | UNPROVEN | consumer invocation-join › clause invocation-join/then/0: no case |
| execute/inspect-visits | DESIGN_REPLAY | UNPROVEN | consumer ide-js › clause ide-js/then/0: no case |
| execute/inspect-supplier | DESIGN_REPLAY | UNPROVEN | consumer invocation-join › clause invocation-join/then/0: no case |
| execute/trace-handoff | DESIGN_REPLAY | UNPROVEN | consumer run-scenario-circuit › clause run-scenario-circuit/then/3: no case |
| execute/inspect-kernel | DESIGN_REPLAY | UNPROVEN | consumer ide-js › clause ide-js/then/0: no case |
| execute/inspect-refusal | DESIGN_REPLAY | UNPROVEN | consumer run-scenario-circuit › clause run-scenario-circuit/then/3: no case |
| execute/run-fixture | DESIGN_REPLAY | UNPROVEN | consumer ide-js › clause ide-js/then/0: no case |
| execute/edit-fixture | DESIGN_REPLAY | UNPROVEN | consumer ide-js › clause ide-js/then/0: no case |
| execute/invalid-fixture | DESIGN_REPLAY | UNPROVEN | consumer ide-js › clause ide-js/then/0: no case |
| execute/reset-fixture | DESIGN_REPLAY | UNPROVEN | consumer ide-js › clause ide-js/then/0: no case |
| execute/run-integrated | DESIGN_REPLAY | UNPROVEN | consumer run-scenario-circuit › clause run-scenario-circuit/then/3: no case |
| execute/compare-fixtures | DESIGN_REPLAY | UNPROVEN | consumer ide-js › clause ide-js/then/0: no case |
| execute/review-execution | DESIGN_REPLAY | UNPROVEN | consumer invocation-join › clause invocation-join/then/0: no case |
| debug/reproduce-issue | DESIGN_REPLAY | UNPROVEN | consumer run-scenario-circuit › clause run-scenario-circuit/then/3: no case |
| debug/locate-divergence | DESIGN_REPLAY | UNPROVEN | consumer ide-js › clause ide-js/then/0: no case |
| debug/propose-fix | DESIGN_REPLAY | UNPROVEN | consumer transformation-agent › clause transformation-agent/then/0: no case |
| debug/inspect-sej | DESIGN_REPLAY | UNPROVEN | consumer sej-editor › clause sej-editor/then/0: no case |
| debug/assist-edit | DESIGN_REPLAY | UNPROVEN | consumer sej-editor › clause sej-editor/then/0: no case |
| debug/edit-sej | DESIGN_REPLAY | UNPROVEN | consumer sej-editor › clause sej-editor/then/0: no case |
| debug/apply-fix | DESIGN_REPLAY | UNPROVEN | consumer transformation-agent › clause transformation-agent/then/0: no case |
| debug/retry-failure | DESIGN_REPLAY | UNPROVEN | consumer run-scenario-circuit › clause run-scenario-circuit/then/3: no case |
| debug/verify-fix | DESIGN_REPLAY | UNPROVEN | consumer verify-scenario › clause verify-scenario/then/1: no case |
| debug/pause-file | DESIGN_REPLAY | UNPROVEN | consumer sej-editor › clause sej-editor/then/0: no case |
| debug/step-into | DESIGN_REPLAY | UNPROVEN | consumer sej-editor › clause sej-editor/then/0: no case |
| debug/step-over | DESIGN_REPLAY | UNPROVEN | consumer sej-editor › clause sej-editor/then/0: no case |
| debug/step-out | DESIGN_REPLAY | UNPROVEN | consumer sej-editor › clause sej-editor/then/0: no case |
| debug/review-debugging | DESIGN_REPLAY | UNPROVEN | consumer ide-js › clause ide-js/then/0: no case |

## Consumers (19)

| Consumer | Clauses | Handoffs into it | Level | Held by |
|---|---|---|---|---|
| transformation-agent | 11 UNPROVEN, 8 COMPUTATIONAL | 12 UNPROVEN | UNPROVEN | clause transformation-agent/then/0: no case |
| inference-model | 5 UNPROVEN, 3 COMPUTATIONAL | 5 UNPROVEN | UNPROVEN | clause inference-model/then/0: no case |
| wording-model | 4 UNPROVEN | 1 UNPROVEN | UNPROVEN | clause wording-model/then/0: only refusals reach it, and a refusal proves only the refusal |
| read-code-into-circuit | 5 UNPROVEN | 1 UNPROVEN | UNPROVEN | clause read-code-into-circuit/then/0: no case |
| bound-kernel | 2 UNPROVEN, 1 COMPUTATIONAL | 5 UNPROVEN | UNPROVEN | clause bound-kernel/then/0: only refusals reach it, and a refusal proves only the refusal |
| propose-project-scenarios | 5 UNPROVEN, 1 COMPUTATIONAL | 7 UNPROVEN | UNPROVEN | clause propose-project-scenarios/then/0: no case |
| resolve-scenario-obligation | 6 UNPROVEN | 5 UNPROVEN | UNPROVEN | clause resolve-scenario-obligation/then/0: no case |
| bind-feature-obligation | 3 UNPROVEN | 2 UNPROVEN | UNPROVEN | clause bind-feature-obligation/then/0: no case |
| verify-scenario | 3 UNPROVEN, 5 COMPUTATIONAL | 8 UNPROVEN | UNPROVEN | clause verify-scenario/then/1: no case |
| retain-scenario-identity | 3 UNPROVEN | 3 UNPROVEN | UNPROVEN | clause retain-scenario-identity/then/0: no case |
| declare-feature-obligation | 4 UNPROVEN | 3 UNPROVEN | UNPROVEN | clause declare-feature-obligation/then/0: no case |
| publish-project-scenarios | 3 UNPROVEN, 2 COMPUTATIONAL | 6 UNPROVEN | UNPROVEN | clause publish-project-scenarios/then/1: no case |
| run-scenario-circuit | 6 UNPROVEN, 8 COMPUTATIONAL | 6 UNPROVEN | UNPROVEN | clause run-scenario-circuit/then/3: no case |
| scenarios-js | 1 UNPROVEN, 6 COMPUTATIONAL | 8 UNPROVEN | UNPROVEN | clause scenarios-js/then/3: no case |
| scenarios-sej-js | 3 UNPROVEN | 4 UNPROVEN | UNPROVEN | clause scenarios-sej-js/then/0: no case |
| console-layout-js | 6 UNPROVEN | 4 UNPROVEN | UNPROVEN | clause console-layout-js/then/0: no case |
| ide-js | 15 UNPROVEN | 8 UNPROVEN | UNPROVEN | clause ide-js/then/0: no case |
| invocation-join | 4 UNPROVEN, 4 COMPUTATIONAL | 4 UNPROVEN | UNPROVEN | clause invocation-join/then/0: no case |
| sej-editor | 8 UNPROVEN | 11 UNPROVEN | UNPROVEN | clause sej-editor/then/0: no case |

## Clauses (135)

A then clause is reached only by a case that ends in its scene’s success. A never clause is also reached by a declared refusal that carries its reason. An open case (todo or failed) leaves its clause unproven.

| Clause | Says | Level | Why |
|---|---|---|---|
| transformation-agent/then/0 | Transform calls the catalogue’s capabilities in order and hands back every behavior as a scenario of a canonical feature, resolved by rule on what the bound kernel observed at that revision, each circuit runnable through the kernels its bindings name; Verify is what proves the fixtures | UNPROVEN | no case |
| transformation-agent/then/1 | TRANSFORMED is answered only when every step is claimed, every operation is bound and every provider stands under a kernel; otherwise the turn ends on EXCEPTION with the one choice no case can decide, or goes on until it holds | COMPUTATIONAL | 1 case reaches it |
| transformation-agent/then/2 | Verify and Publish hand the request to the verifier and the publisher, and the turn ends on their outcome as they wrote it | UNPROVEN | only refusals reach it, and a refusal proves only the refusal |
| transformation-agent/then/3 | each turn ends on its scene’s outcome contract, held to that contract’s schema with its contract id as its producer wrote it | UNPROVEN | only refusals reach it, and a refusal proves only the refusal |
| transformation-agent/then/4 | every classified value is redacted by its declaration’s x-redact before a model reads it, and a classification never refuses the transformation | UNPROVEN | no case |
| transformation-agent/then/5 | a default is drafted only after the evidence and the resolver’s independent result both confirm it | UNPROVEN | no case |
| transformation-agent/then/6 | show the cause, the smallest supported change and every affected consumer in scenario-repair.v1, apply the reviewed change only to an isolated working revision, and keep the original input, source, evidence and expectation | UNPROVEN | no case |
| transformation-agent/never/0 | publish or declare anything without the engineer’s approval of the pattern | COMPUTATIONAL | 1 case reaches it |
| transformation-agent/never/1 | make a choice the evidence leaves open | UNPROVEN | no case |
| transformation-agent/never/2 | count a refusal to run a fixture, an unanswered call or a missed outcome as a pass | COMPUTATIONAL | 1 case reaches it |
| transformation-agent/never/3 | write SEJ by hand: the reader and the writer write it by rule | UNPROVEN | no case |
| transformation-agent/never/4 | see a secret’s value, or a classified value before it’s redacted | COMPUTATIONAL | 1 case reaches it |
| transformation-agent/never/5 | cap, sample or skip a file, a language or a behavior of the repository | UNPROVEN | no case |
| transformation-agent/never/6 | leave the engineer a step to claim, a binding to supply, a candidate to admit or a scenario to accept one by one | UNPROVEN | no case |
| transformation-agent/never/7 | ask the engineer or the owner what a feature file already answers | UNPROVEN | no case |
| transformation-agent/never/8 | accept an inference that selects no default or supports it with no case that tells the alternatives apart | COMPUTATIONAL | 3 cases reach it |
| transformation-agent/never/9 | silence a failure by changing the expected behavior, bypassing a check or publishing an unverified repair | COMPUTATIONAL | 2 cases reach it |
| transformation-agent/never/10 | set a turn’s contract id over the one its producer wrote, or end a turn on a status its scene doesn’t declare | COMPUTATIONAL | 1 case reaches it |
| transformation-agent/never/11 | run Execute: a run request goes from the circuit view straight to the scenario runner | COMPUTATIONAL | 1 case reaches it |
| inference-model/then/0 | propose at least two distinct candidate obligations in six facets with distinguishing computational fixtures | UNPROVEN | no case |
| inference-model/then/1 | choose one candidate as the default and give a short explanation grounded in the code and the observed effects | UNPROVEN | no case |
| inference-model/then/2 | state every candidate’s predicted effect for each case beside the observed effect, including cases that cannot distinguish the candidates | UNPROVEN | no case |
| inference-model/then/3 | show a case for each alternative where the default predicts the observation and the alternative does not | UNPROVEN | no case |
| inference-model/never/0 | leave the default to the resolver, use candidate order or confidence as evidence, or authorize its own choice | COMPUTATIONAL | 1 case reaches it |
| inference-model/never/1 | declare, admit or publish anything | COMPUTATIONAL | 1 case reaches it |
| inference-model/never/2 | see a classified value before it’s redacted | COMPUTATIONAL | 2 cases reach it |
| inference-model/never/3 | cap the candidates or the scenarios | UNPROVEN | its refusals carry no reason |
| wording-model/then/0 | every word of the label is a word of the project’s own vocabulary (its identifiers split into words, its strings and its comments), of the feature it labels, or a plain word the wording contract lists | UNPROVEN | only refusals reach it, and a refusal proves only the refusal |
| wording-model/then/1 | the meaning’s digest is the same with the wording on or off | UNPROVEN | no case |
| wording-model/never/0 | change an identity, a boundary, a binding or an outcome | UNPROVEN | its refusals carry no reason |
| wording-model/never/1 | word a scenario the rule hasn’t settled | UNPROVEN | its refusals carry no reason |
| read-code-into-circuit/then/0 | every file of the commit is read: code into SEJ by rule from its syntax tree, in every language a reading profile covers, and every other file inventoried as data the circuits read | UNPROVEN | no case |
| read-code-into-circuit/then/1 | a construct no rule writes is a hole listed for the model, read there until parity makes it a rule, and the inventory is complete only when no file is left unread | UNPROVEN | no case |
| read-code-into-circuit/then/2 | every public behavior’s trigger, reach, effects and reads are answered by rule in project-facts.v1, with the original lines of every circuit it writes | UNPROVEN | no case |
| read-code-into-circuit/never/0 | ask a model to read a whole file or the repository | UNPROVEN | no case |
| read-code-into-circuit/never/1 | cap the files, the characters or the languages it reads | UNPROVEN | no case |
| bound-kernel/then/0 | the setup, the probe before, the event and the probe after are recorded apart, every completion copied before the probe after reads | UNPROVEN | only refusals reach it, and a refusal proves only the refusal |
| bound-kernel/then/1 | what each case did is kept under the revision it ran at, by that revision’s digest, and read again only for a revision with the same digest | UNPROVEN | only refusals reach it, and a refusal proves only the refusal |
| bound-kernel/never/0 | relabel evidence for a revision with another digest, or answer one revision from another’s evidence | COMPUTATIONAL | 2 cases reach it |
| propose-project-scenarios/then/0 | every public behavior is observed on its cases through the bound kernel before the rule runs | UNPROVEN | no case |
| propose-project-scenarios/then/1 | the scenarios document is written from the rule’s answers, every step accounted for by the operation it serves | UNPROVEN | no case |
| propose-project-scenarios/then/2 | a behavior no declaration explains goes to inference, and is never left unresolved | UNPROVEN | no case |
| propose-project-scenarios/then/3 | a default becomes a draft only after independent confirmation on all cases | UNPROVEN | no case |
| propose-project-scenarios/never/0 | decide a disposition itself: the rule decides | UNPROVEN | its refusals carry no reason |
| propose-project-scenarios/never/1 | let a model’s answer change a disposition | COMPUTATIONAL | 1 case reaches it |
| resolve-scenario-obligation/then/0 | one complete match is proposed, and anything else is answered by its disposition | UNPROVEN | no case |
| resolve-scenario-obligation/then/1 | the answer is the same in either order of declarations | UNPROVEN | no case |
| resolve-scenario-obligation/then/2 | an accepted identity is kept while the evidence it was accepted on still holds | UNPROVEN | no case |
| resolve-scenario-obligation/never/0 | pick between declarations that both fit | UNPROVEN | its refusals carry no reason |
| resolve-scenario-obligation/never/1 | answer differently for another order of declarations | UNPROVEN | its refusals carry no reason |
| resolve-scenario-obligation/never/2 | answer with a score in place of a disposition and the evidence for each verdict | UNPROVEN | no case |
| bind-feature-obligation/then/0 | each operation is bound to ranges by content: a circuit, the digest of its steps and their count | UNPROVEN | no case |
| bind-feature-obligation/then/1 | a range whose content moved is followed to the one circuit that holds it; none, or more than one, is a range that doesn’t hold | UNPROVEN | no case |
| bind-feature-obligation/never/0 | bind or follow by a function’s or a step’s name or position | UNPROVEN | no case |
| verify-scenario/then/0 | each fixture reaches the outcome it declares, or fails on its circuit | COMPUTATIONAL | 1 case reaches it |
| verify-scenario/then/1 | only a provider’s answer is mocked, never the kernel | UNPROVEN | no case |
| verify-scenario/then/2 | every handoff to a downstream consumer is checked, and the resolver’s own fixtures run in either order of declarations | UNPROVEN | only refusals reach it, and a refusal proves only the refusal |
| verify-scenario/then/3 | VERIFIED is answered only when every case and handoff holds, bound to the working SEJ digest; a changed buffer invalidates the checks it affects | UNPROVEN | only refusals reach it, and a refusal proves only the refusal |
| verify-scenario/then/4 | for a repair, check the original failure, every affected consumer and the regressions on the working revision, and answer ISSUE_OPEN until they all hold | COMPUTATIONAL | 1 case reaches it |
| verify-scenario/never/0 | count a refusal to run a fixture or an unanswered call as a pass | COMPUTATIONAL | 2 cases reach it |
| verify-scenario/never/1 | mock the kernel, or run a case on a kernel its binding doesn’t name | COMPUTATIONAL | 1 case reaches it |
| verify-scenario/never/2 | count an unreproduced issue, a changed expectation or a missing downstream check as a verified fix | COMPUTATIONAL | 9 cases reach it |
| retain-scenario-identity/then/0 | the identity is kept by project, action and revision with the evidence it was accepted on | UNPROVEN | no case |
| retain-scenario-identity/then/1 | a later revision’s contradiction is answered, never put in its place silently | UNPROVEN | no case |
| retain-scenario-identity/never/0 | replace an accepted identity silently | UNPROVEN | no case |
| declare-feature-obligation/then/0 | the catalogue declares each one in six facets from its spec, through its own authoring | UNPROVEN | no case |
| declare-feature-obligation/then/1 | the estate stores it as given, against its digest | UNPROVEN | no case |
| declare-feature-obligation/never/0 | declare without the engineer’s approval | UNPROVEN | no case |
| declare-feature-obligation/never/1 | author through the estate’s own writers, declared-change kinds or builder | UNPROVEN | no case |
| publish-project-scenarios/then/0 | the verified canonical features, their scenario circuits and the scenarios document are persisted in cloud storage by digest, with the reviewed file manifest; the import stays by reference | COMPUTATIONAL | 1 case reaches it |
| publish-project-scenarios/then/1 | a revision whose meaning is unchanged stores only its new binding | UNPROVEN | no case |
| publish-project-scenarios/then/2 | PUBLISHED is answered only when every stored digest read back matches | UNPROVEN | no case |
| publish-project-scenarios/never/0 | publish a scenario with a fixture that misses its outcome, or a revision whose verification is stale | COMPUTATIONAL | 6 cases reach it |
| publish-project-scenarios/never/1 | store again what’s already stored by its digest | UNPROVEN | no case |
| run-scenario-circuit/then/0 | each provider runs through the kernel its binding names, and every visit is kept with the call it came through, what it answered and the steps the kernel ran | COMPUTATIONAL | 1 case reaches it |
| run-scenario-circuit/then/1 | a UI run supplies the rendered application state and any returned artifact, and a CLI run the actual command, standard output, standard error and exit status, with the revision, circuit, input, root visit and invocation identity | COMPUTATIONAL | 1 case reaches it |
| run-scenario-circuit/then/2 | run every case independently through all reached kernels and internal calls, supplying only declared external answers in fixture mode and isolating every external effect | COMPUTATIONAL | 1 case reaches it |
| run-scenario-circuit/then/3 | emit ordered application frames or terminal events and provider visits as they occur, keyed by fixture, input revision and invocation | UNPROVEN | no case |
| run-scenario-circuit/then/4 | compare the actual outcome, returned values and prevented effects with the original expectation, keep every result and continue the set | UNPROVEN | no case |
| run-scenario-circuit/then/5 | reproduce a failure in isolation and repeat the unchanged input on the working revision, keeping both results with their revision digests | UNPROVEN | no case |
| run-scenario-circuit/then/6 | run the exact edited SEJ in isolation, or pause on a reached operation and expose its frame, inputs, provider and return to the debugger | UNPROVEN | no case |
| run-scenario-circuit/never/0 | substitute a controlled answer in project mode, mock an internal call or a kernel in fixture mode, or count a trial as verification | UNPROVEN | 1 case open: project-mode-controlled-answer |
| run-scenario-circuit/never/1 | run a step on a kernel its binding doesn’t name | COMPUTATIONAL | 1 case reaches it |
| run-scenario-circuit/never/2 | let a fixture’s verdict, a replayed run or a publication record stand in for the new run | COMPUTATIONAL | 1 case reaches it |
| run-scenario-circuit/never/3 | report a missing binding, an unanswered call or a stopped run as success, or accept input its request contract refuses | COMPUTATIONAL | 27 cases reach it |
| run-scenario-circuit/never/4 | run stale source after an edit, mutate the project during a fixture or let a prior run supply the current result | COMPUTATIONAL | 3 cases reach it |
| run-scenario-circuit/never/5 | substitute a successful trace for evidence of what the user received | COMPUTATIONAL | 5 cases reach it |
| run-scenario-circuit/never/6 | show a sibling invocation as the active stack frame | UNPROVEN | no case |
| scenarios-js/then/0 | each bound range is found by its content and followed where it moved | COMPUTATIONAL | 4 cases reach it |
| scenarios-js/then/1 | every step is assigned to the operation it serves | COMPUTATIONAL | 1 case reaches it |
| scenarios-js/then/2 | the selected part is joined to its contributing ranges, each with the original repository, commit, path and exact lines from the reading | COMPUTATIONAL | 1 case reaches it |
| scenarios-js/then/3 | the first differing effect is traced to its operation, provider and pinned original source, and a local change is marked apart | UNPROVEN | no case |
| scenarios-js/never/0 | find a range by a step’s or a function’s name or position | COMPUTATIONAL | 2 cases reach it |
| scenarios-js/never/1 | invent locations for unbound parts or substitute a moving branch for the reviewed commit | COMPUTATIONAL | 1 case reaches it |
| scenarios-js/never/2 | link lines whose content it hasn’t checked against the commit the project was imported at | COMPUTATIONAL | 1 case reaches it |
| scenarios-sej-js/then/0 | each call is a typed connection from the operation that makes it to the feature that consumes it, typed by the callee’s input and product | UNPROVEN | no case |
| scenarios-sej-js/never/0 | draw a call no declaration makes | UNPROVEN | no case |
| scenarios-sej-js/never/1 | make an operation depend on the one before it | UNPROVEN | no case |
| console-layout-js/then/0 | it opens on the canonical features as chips, every call typed, each named by the wording model where the wording is on and by its own title where it is off | UNPROVEN | no case |
| console-layout-js/then/1 | no unresolved step and no unnamed circuit is drawn | UNPROVEN | no case |
| console-layout-js/then/2 | a chip selected is handed on as circuit-selection.v1 | UNPROVEN | no case |
| console-layout-js/never/0 | draw a function of the code as a circuit of its own | UNPROVEN | no case |
| console-layout-js/never/1 | draw a circuit no interpretation names | UNPROVEN | no case |
| console-layout-js/never/2 | leave a step after Transform that no scenario or member claims | UNPROVEN | no case |
| ide-js/then/0 | each verb the engineer presses is sent as its scene’s request contract, held to it before it is sent | UNPROVEN | no case |
| ide-js/then/1 | it drills down on the chip itself, to its cases, its operations, the code they’re bound to and the kernel that runs a step | UNPROVEN | no case |
| ide-js/then/2 | each part shows its SEJ and its piece of the spec | UNPROVEN | no case |
| ide-js/then/3 | pressing any part of a circuit (an operation, a provider, an input or an outcome) shows the original lines it came from, highlighted, with a permanent review link for each file the repository holds, keeping the circuit, the part and the case in view | UNPROVEN | no case |
| ide-js/then/4 | each run request carries the mode, the circuit’s digest, the fixture and the input’s digest; an invalid edit is refused at its field, and reset restores the original values | UNPROVEN | no case |
| ide-js/then/5 | the source change is shown for review before it is applied, and the original and working revisions stay apart | UNPROVEN | no case |
| ide-js/never/0 | list granular circuits beside the chip | UNPROVEN | no case |
| ide-js/never/1 | draw a scenario as anything but the ontology’s chip: no card, tile or stand-in, at any level | UNPROVEN | no case |
| ide-js/never/2 | open a function’s own mechanic circuit from any part of the chip | UNPROVEN | no case |
| ide-js/never/3 | make a level of a facet: a facet lights the parts of the chip it governs | UNPROVEN | no case |
| ide-js/never/4 | admit a run when a view opens or a part is pressed | UNPROVEN | no case |
| ide-js/never/5 | draw a step that isn’t a scenario of its scene’s feature, a caption the feature doesn’t write, or a clause the screen doesn’t show | UNPROVEN | no case |
| ide-js/never/6 | serve the design’s simulated data, or draw what the backend can’t serve yet as a refusal | UNPROVEN | no case |
| ide-js/never/7 | open a project’s own address on any screen but this experience, draw Transform disabled or call it unavailable, or keep the experience behind a replay or capture host | UNPROVEN | no case |
| ide-js/never/8 | alter a verified fixture, its expectation or the published circuit through a working copy | UNPROVEN | no case |
| invocation-join/then/0 | each visit lights the chip it reached on the same topology, held to the call it came through | UNPROVEN | no case |
| invocation-join/then/1 | the application state or terminal response stays beside its circuit as the engineer follows calls, a refusal or error showing the user-visible state and what it prevented | COMPUTATIONAL | 1 case reaches it |
| invocation-join/then/2 | show each active provider with the corresponding change in the application or terminal in real time, keep expected and observed results for each case, and show input errors in place of stale output | UNPROVEN | no case |
| invocation-join/then/3 | EXECUTED is answered only when the declared outcome reached the consumer and the output belongs to this run, revision, input and circuit; otherwise UNEXECUTED with its reason | COMPUTATIONAL | 1 case reaches it |
| invocation-join/then/4 | compare the same fixture before and after a repair and show the first divergence on the original path | UNPROVEN | no case |
| invocation-join/never/0 | move the topology for a run | UNPROVEN | no case |
| invocation-join/never/1 | keep an earlier output when the active run changes, or present a missing output as confirmed | COMPUTATIONAL | 2 cases reach it |
| invocation-join/never/2 | display late events from a superseded invocation or substitute a fixture expectation for observed output | COMPUTATIONAL | 3 cases reach it |
| sej-editor/then/0 | keep the original tree read-only; the transformed project owns one SEJ file per circuit, with references to features, fixtures and called files | UNPROVEN | no case |
| sej-editor/then/1 | validate edits, offer contextual completions and give every working buffer its digest in working-project.v1, so every run is of the actual working content | UNPROVEN | no case |
| sej-editor/then/2 | synchronize the line, request, response, stack and circuit position on step into, over, out and return | UNPROVEN | no case |
| sej-editor/then/3 | show the exact verified file manifest before publication, and the stored one after | UNPROVEN | no case |
| sej-editor/then/4 | keep the Explorer as a collapsible sidebar beside every view, reveal the selected circuit file without replacing the assembly, and restore the current selection with edits and paused frames kept | UNPROVEN | no case |
| sej-editor/never/0 | substitute an imported file or the last successful parse for invalid working SEJ | UNPROVEN | no case |
| sej-editor/never/1 | publish an unverified buffer, duplicate a shared circuit at each call site or persist an editor decoration as source | UNPROVEN | no case |
| sej-editor/never/2 | put the file explorer in a competing view or open an editor just to highlight a file | UNPROVEN | no case |

## Handoffs (103)

A handoff reaches what a case crossing it with the producer’s own product reaches, or structural validation where only its contract’s examples hold; then no higher than its producer.

| Producer | Contract | Consumer | Own | Level | Why |
|---|---|---|---|---|---|
| ide-js | repository-transformation-request.v1 | transformation-agent | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| ide-js | scenario-verification-request.v1 | transformation-agent | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| ide-js | scenario-publication-request.v1 | transformation-agent | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| ide-js | scenario-debug-request.v1 | transformation-agent | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| propose-project-scenarios | project-scenarios.v1 | transformation-agent | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| scenarios-js | component-source.v1 | transformation-agent | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| verify-scenario | scenario-verification.v1 | transformation-agent | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| publish-project-scenarios | published-scenarios.v1 | transformation-agent | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| run-scenario-circuit | scenario-run.v1 | transformation-agent | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| invocation-join | scenario-execution-result.v1 | transformation-agent | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| verify-scenario | scenario-debug-result.v1 | transformation-agent | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| sej-editor | working-project.v1 | transformation-agent | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| read-code-into-circuit | project-facts.v1 | inference-model | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| bound-kernel | project-observations.v1 | inference-model | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| read-code-into-circuit | sej-source | inference-model | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| bind-feature-obligation | feature-obligation.v1 | inference-model | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| declare-feature-obligation | feature-obligation.v1 | inference-model | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| resolve-scenario-obligation | project-resolution.v1 | wording-model | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| ide-js | repository-transformation-request.v1 | read-code-into-circuit | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| propose-project-scenarios | observation-request.v1 | bound-kernel | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| verify-scenario | observation-request.v1 | bound-kernel | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| read-code-into-circuit | sej-source | bound-kernel | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| bind-feature-obligation | feature-obligation.v1 | bound-kernel | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| declare-feature-obligation | feature-obligation.v1 | bound-kernel | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| read-code-into-circuit | project-facts.v1 | propose-project-scenarios | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| bound-kernel | project-observations.v1 | propose-project-scenarios | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| bind-feature-obligation | feature-obligation.v1 | propose-project-scenarios | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| declare-feature-obligation | feature-obligation.v1 | propose-project-scenarios | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| resolve-scenario-obligation | project-resolution.v1 | propose-project-scenarios | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| inference-model | scenario-inference.v1 | propose-project-scenarios | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| wording-model | scenario-wording.v1 | propose-project-scenarios | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| read-code-into-circuit | project-facts.v1 | resolve-scenario-obligation | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| bound-kernel | project-observations.v1 | resolve-scenario-obligation | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| bind-feature-obligation | feature-obligation.v1 | resolve-scenario-obligation | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| declare-feature-obligation | feature-obligation.v1 | resolve-scenario-obligation | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| retain-scenario-identity | accepted-identity.v1 | resolve-scenario-obligation | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| declare-feature-obligation | feature-obligation.v1 | bind-feature-obligation | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| read-code-into-circuit | sej-source | bind-feature-obligation | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| ide-js | scenario-verification-request.v1 | verify-scenario | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| propose-project-scenarios | project-scenarios.v1 | verify-scenario | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| bind-feature-obligation | feature-obligation.v1 | verify-scenario | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| declare-feature-obligation | feature-obligation.v1 | verify-scenario | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| bound-kernel | project-observations.v1 | verify-scenario | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| resolve-scenario-obligation | project-resolution.v1 | verify-scenario | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| transformation-agent | scenario-repair.v1 | verify-scenario | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| sej-editor | working-project.v1 | verify-scenario | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| resolve-scenario-obligation | project-resolution.v1 | retain-scenario-identity | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| ide-js | identity-choice.v1 | retain-scenario-identity | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| publish-project-scenarios | published-scenarios.v1 | retain-scenario-identity | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| ide-js | scenario-publication-request.v1 | declare-feature-obligation | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| propose-project-scenarios | project-scenarios.v1 | declare-feature-obligation | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| verify-scenario | scenario-verification.v1 | declare-feature-obligation | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| ide-js | scenario-publication-request.v1 | publish-project-scenarios | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| propose-project-scenarios | project-scenarios.v1 | publish-project-scenarios | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| verify-scenario | scenario-verification.v1 | publish-project-scenarios | COMPUTATIONAL | UNPROVEN | 2 unchanged cases cross it with verify-scenario's own product |
| bind-feature-obligation | feature-obligation.v1 | publish-project-scenarios | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| declare-feature-obligation | feature-obligation.v1 | publish-project-scenarios | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| sej-editor | working-project.v1 | publish-project-scenarios | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| ide-js | scenario-run-request.v1 | run-scenario-circuit | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| ide-js | scenario-debug-request.v1 | run-scenario-circuit | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| transformation-agent | scenario-repair.v1 | run-scenario-circuit | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| publish-project-scenarios | published-scenarios.v1 | run-scenario-circuit | COMPUTATIONAL | UNPROVEN | 2 unchanged cases cross it with publish-project-scenarios's own product |
| sej-editor | working-project.v1 | run-scenario-circuit | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| read-code-into-circuit | sej-source | run-scenario-circuit | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| propose-project-scenarios | project-scenarios.v1 | scenarios-js | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| read-code-into-circuit | sej-source | scenarios-js | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| bind-feature-obligation | feature-obligation.v1 | scenarios-js | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| declare-feature-obligation | feature-obligation.v1 | scenarios-js | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| console-layout-js | circuit-selection.v1 | scenarios-js | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| ide-js | circuit-selection.v1 | scenarios-js | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| verify-scenario | scenario-verification.v1 | scenarios-js | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| run-scenario-circuit | scenario-run.v1 | scenarios-js | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| bind-feature-obligation | feature-obligation.v1 | scenarios-sej-js | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| declare-feature-obligation | feature-obligation.v1 | scenarios-sej-js | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| propose-project-scenarios | project-scenarios.v1 | scenarios-sej-js | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| read-code-into-circuit | sej-source | scenarios-sej-js | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| scenarios-js | project-assembly.v1 | console-layout-js | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| scenarios-sej-js | project-assembly.v1 | console-layout-js | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| propose-project-scenarios | project-scenarios.v1 | console-layout-js | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| transformation-agent | repository-transformation-result.v1 | console-layout-js | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| propose-project-scenarios | project-scenarios.v1 | ide-js | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| read-code-into-circuit | sej-source | ide-js | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| declare-feature-obligation | feature-spec | ide-js | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| scenarios-js | component-source.v1 | ide-js | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| verify-scenario | scenario-verification.v1 | ide-js | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| run-scenario-circuit | scenario-run.v1 | ide-js | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| transformation-agent | scenario-repair.v1 | ide-js | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| verify-scenario | scenario-debug-result.v1 | ide-js | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| run-scenario-circuit | scenario-run.v1 | invocation-join | COMPUTATIONAL | UNPROVEN | 2 unchanged cases cross it with run-scenario-circuit's own product |
| run-scenario-circuit | run-output.v1 | invocation-join | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| scenarios-js | project-assembly.v1 | invocation-join | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| scenarios-sej-js | project-assembly.v1 | invocation-join | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| transformation-agent | repository-transformation-result.v1 | sej-editor | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| propose-project-scenarios | project-scenarios.v1 | sej-editor | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| read-code-into-circuit | sej-source | sej-editor | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| declare-feature-obligation | feature-spec | sej-editor | UNPROVEN | UNPROVEN | its contract has no example, and no unchanged case crosses it |
| scenarios-js | component-source.v1 | sej-editor | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| console-layout-js | circuit-selection.v1 | sej-editor | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| ide-js | circuit-selection.v1 | sej-editor | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| verify-scenario | scenario-verification.v1 | sej-editor | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| publish-project-scenarios | published-scenarios.v1 | sej-editor | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| run-scenario-circuit | scenario-run.v1 | sej-editor | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |
| transformation-agent | scenario-repair.v1 | sej-editor | STRUCTURAL | UNPROVEN | its contract's 1 example holds; no unchanged case crosses it |

## Levels

| Level | Means |
|---|---|
| MISSING | A contract, write-up or provider the experience names doesn't exist, or nothing produces what a consumer takes. |
| UNPROVEN | It exists, and no kept evidence reaches it. |
| DESIGN_REPLAY | The screens draw the design's kept evidence for it. Nothing in the product produced that evidence. |
| STRUCTURAL | What it hands is declared, and the declaration's own examples hold to it. |
| COMPUTATIONAL | The product's code computes it from controlled inputs: the design's kept state, or simulated providers or models. |
| INTEGRATION | The product's code computes it across its real boundaries, with only external data mocked. |
| OBSERVED | A run on staging or production reached it, read back by its id. |
