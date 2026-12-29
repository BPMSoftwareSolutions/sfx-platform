@capability:transform-repository.v1
Feature: Transform a repository into canonical features and monotonic scenario circuits
  As an engineer
  I want my AI agent to transform an entire repository of code into canonical features and monotonic scenario circuits
  So that every behavior and every step of the code is accounted for, with very little friction, and I never see unresolved steps or meaningless circuits.

  Press Transform on the import or its saved Assembly to watch the project’s bound estate agent run live. Keep the prior Assembly until the new result is checked and saved. The SideFX agent reads the code by rule, finds every public behavior and observes it, and separates the responsibilities it finds into scenarios of canonical features. A behavior no declaration explains goes to inference, which must propose alternatives and justify a default the resolver confirms. Each scenario runs forward from its input through its providers to one declared outcome, and every step is accounted for by the feature it serves. Only a choice no case can decide comes back to the engineer, once. The canonical feature defines the behavior. Start with the original repository in a file explorer. Keep it read-only for comparison. After transformation, the SEJ files are the executable source of truth. Give each scenario circuit one addressable SEJ file. Show the transformed project beside the import, with canonical feature files, fixture data, bindings and declared calls. A caller and all its consumers refer to the same file. Internal implementation sources remain subordinate to their scenario. Keep the file explorer available as a collapsible sidebar across the editor, assembly, rules, verification, execution and debugging. Show it by default. Selecting a circuit reveals and highlights its SEJ file without replacing the assembly or taking focus from it. Track changes while the sidebar is hidden. Restore the current selection on reopening. Preserve open tabs, edits, the active run and paused frames.

  Background:
    Given the input repository-transformation-request.v1
      | field      | type   | what it is                                                                                                                     | schema                                                              |
      | repository | string | The repository to transform, as its owner and name on its host.                                                                | {"type":"string","pattern":"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$"}     |
      | revision   | string | The exact commit to transform, by its full hash, or the stored import’s digest where that commit no longer stands on its host. | {"type":"string","pattern":"^([0-9a-f]{40}\|sha256:[0-9a-f]{64})$"} |
    When Transform every behavior of the repository into scenarios of canonical features, and account for every step of its code.
    Then it ends at one of its outcomes in repository-transformation-result.v1
      | outcome       | classification | what it means                                                                                                                                              | decided by                     |
      | TRANSFORMED   | success        | Every behavior of the revision is a scenario of a canonical feature, each scenario is a monotonic circuit to one outcome, and every step is accounted for. | turn.status is "TRANSFORMED"   |
      | EXCEPTION     |                | Only what no case can decide comes back: a choice, once, with the evidence on both sides.                                                                  | turn.status is "EXCEPTION"     |
      | UNTRANSFORMED | failure        | No choice is open, yet steps are left unplaced: the turn names each one, never reporting them as transformed.                                              | turn.status is "UNTRANSFORMED" |
    And it calls its providers
      | step      | provider                    | kind       | takes                                                                                                                                | spec                        | what it is asked for                                                                                                                |
      | turn      | transformation-agent        | agent      | repository-transformation-request.v1, project-scenarios.v1, component-source.v1, working-project.v1                                  | transformation-agent        | Take the engineer’s request, call the catalogue’s capabilities in order and bring back only a choice no case can decide.            |
      | files     | sej-editor                  | module     | repository-transformation-result.v1, project-scenarios.v1, sej-source, component-source.v1, circuit-selection.v1, scenario-repair.v1 | sej-editor                  | Open original files, edit and validate the working SEJ, follow declared calls and show the exact revision under review.             |
      | read      | read-code-into-circuit      | capability | repository-transformation-request.v1                                                                                                 | read-code-into-circuit      | Read the code into SEJ by rule: every circuit, step and public behavior.                                                            |
      | observe   | bound-kernel                | platform   | observation-request.v1, sej-source, feature-obligation.v1                                                                            | bound-kernel                | Run the declared behavior through the kernel selected by its binding and record its effects.                                        |
      | decompose | propose-project-scenarios   | capability | project-facts.v1, project-observations.v1, feature-obligation.v1, project-resolution.v1, scenario-inference.v1, scenario-wording.v1  | propose-project-scenarios   | Write the scenarios document from the rule’s answers, every step accounted for, and send what no declaration explains to inference. |
      | infer     | inference-model             | model      | project-facts.v1, project-observations.v1, sej-source, feature-obligation.v1                                                         | inference-model             | Propose the alternatives for a behavior no declaration explains, select a default and justify it case by case.                      |
      | decide    | resolve-scenario-obligation | capability | project-facts.v1, project-observations.v1, feature-obligation.v1, accepted-identity.v1                                               | resolve-scenario-obligation | Decide by rule which declared or inferred feature each behavior serves.                                                             |
      | word      | wording-model               | model      | project-resolution.v1                                                                                                                | wording-model               | Name each scenario and step for the work it does.                                                                                   |
      | bind      | bind-feature-obligation     | capability | sej-source                                                                                                                           | bind-feature-obligation     | Bind each feature’s operations to the code that carries them out.                                                                   |
      | keep      | retain-scenario-identity    | capability | project-resolution.v1, identity-choice.v1                                                                                            | retain-scenario-identity    | Keep the engineer’s choice while the evidence behind it holds.                                                                      |
      | assign    | scenarios-js                | module     | project-scenarios.v1, sej-source, feature-obligation.v1, circuit-selection.v1                                                        | scenarios-js                | Check each bound range by its content and assign every step to the operation it serves.                                             |
      | connect   | scenarios-sej-js            | module     | feature-obligation.v1, project-scenarios.v1, sej-source                                                                              | scenarios-sej-js            | Draw each declared call as a typed connection from the operation that makes it to the feature that consumes it.                     |
      | assemble  | console-layout-js           | module     | project-assembly.v1, project-scenarios.v1, repository-transformation-result.v1                                                       | console-layout-js           | Open the transformed project on its canonical features as chips, every call typed.                                                  |
      | inspect   | ide-js                      | module     | project-scenarios.v1, sej-source, feature-spec, component-source.v1, scenario-repair.v1                                              | ide-js                      | Drill down on a chip to its operations and the code each one is bound to.                                                           |

  @scenario:transform @providers:transformation-agent
  Scenario: Transform the repository
    Given the engineer has selected a repository revision
    When the engineer asks for a transformation
    Then the SideFX agent starts with the entire repository

  @scenario:browse-projects @providers:sej-editor
  Scenario: Compare the imported and transformed projects
    Given the repository has been transformed
    When the engineer opens the original code
    Then the project editor shows both file trees and the original source

  @scenario:open-circuit-file @providers:sej-editor
  Scenario: Inspect the executable source of truth
    Given each circuit has its own SEJ file
    When the engineer opens a circuit from the transformed project
    Then the project editor shows its executable steps and linked feature

  @scenario:follow-file-call @providers:sej-editor
  Scenario: Follow a declared call in the explorer
    Given a circuit calls another circuit
    When the engineer follows that call in the tree
    Then the project editor opens the target file and identifies the caller

  @scenario:read-behavior @providers:read-code-into-circuit,bound-kernel
  Scenario: Observe the repository’s behavior
    Given a repository revision is ready
    When the code reader finds each public behavior
    Then the bound kernel records its effects

  @scenario:track-circuit @providers:sej-editor
  Scenario: Find the selected circuit in the project
    Given the explorer is visible beside the assembly
    When the engineer selects a circuit
    Then the project editor highlights its SEJ file and keeps the circuit in view

  @scenario:hide-explorer @providers:sej-editor
  Scenario: Make more room for the circuit
    Given a circuit is selected
    When the engineer hides the explorer
    Then the project editor gives the same circuit more room

  @scenario:restore-explorer @providers:sej-editor
  Scenario: Return to the selected file
    Given the explorer is hidden
    When the engineer restores the sidebar
    Then the project editor reveals the current circuit’s SEJ file

  @scenario:decompose @providers:propose-project-scenarios
  Scenario: Separate responsibilities
    Given several behaviors share an implementation
    When scenario discovery separates their responsibilities
    Then each circuit runs forward to one declared outcome

  @scenario:infer @providers:inference-model,resolve-scenario-obligation
  Scenario: Explain a new behavior
    Given no feature explains a behavior
    When the inference model proposes alternatives and justifies a default
    Then the resolver confirms the choice against every case

  @scenario:exception @providers:resolve-scenario-obligation,transformation-agent
  Scenario: Escalate a choice the evidence cannot settle
    Given several responsibilities could explain one behavior
    When the resolver finds no case that distinguishes them
    Then the SideFX agent asks the engineer to decide

  @scenario:compare-alternatives @providers:resolve-scenario-obligation
  Scenario: Compare the remaining alternatives
    Given the same observation supports competing explanations
    When the resolver compares the outcomes across cases
    Then the engineer sees which alternatives still fit

  @scenario:retain-decision @providers:retain-scenario-identity
  Scenario: Retain the engineer’s decision
    Given the evidence leaves a choice to the engineer
    When the engineer chooses the intended responsibility
    Then the identity service keeps that choice while the evidence holds

  @scenario:account-for-steps @providers:bind-feature-obligation,scenarios-js
  Scenario: Account for every step
    Given each responsibility has a name
    When the binding service connects operations to code
    Then the scenario reader assigns every step to a feature

  @scenario:inspect-assembly @providers:console-layout-js,scenarios-sej-js
  Scenario: Follow the connections
    Given every behavior has a feature
    When the engineer opens the assembly
    Then the declared calls connect each provider to its consumer

  @scenario:inspect-responsibility @providers:ide-js
  Scenario: Trace one responsibility across the code
    Given one responsibility spans several parts of the repository
    When the engineer opens the circuit view
    Then each operation leads to the code that fulfills it

  @scenario:check-default @providers:resolve-scenario-obligation
  Scenario: Check the model’s recommendation
    Given the model has justified a default among alternatives
    When the resolver compares their predictions with the observations
    Then only the supported explanation remains

  @scenario:distinguish-alternatives @providers:resolve-scenario-obligation
  Scenario: Inspect the distinguishing case
    Given competing explanations predict different outcomes
    When the resolver checks the distinguishing case
    Then the observed effect shows which prediction holds

  @scenario:word-scenarios @providers:wording-model,console-layout-js
  Scenario: Compare the names with the meaning
    Given the resolver has settled every scenario
    When the engineer turns off the wording model’s names
    Then the assembly shows each feature’s own title with the same meaning digest

  @scenario:transform-savings @providers:console-layout-js
  Scenario: Review the transformation
    Given every step now serves a feature
    When the engineer opens the comparison
    Then the assembly shows how many decisions the agent handled
