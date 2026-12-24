@capability:build-software.v1
Feature: Build software from a new SEJ project
  As an engineer
  I want to build software myself from a new SEJ project and its canonical features: a command line, a user interface, an API or an agent
  So that every behavior of the software is a verified scenario circuit from its first line, and nothing is written outside its features and SEJ.

  Software of every kind is built the same way, an agent included, and no model writes any of it: the engineer writes each feature and what its SEJ leaves open and names its fixtures, and every tool that helps works by rule. A new project starts empty: a manifest and its folders, with no code. The engineer types each canonical feature first, painted as typed, and the Gherkin compiler checks it at every keystroke, refusing at the first line it can’t read. Each time it compiles, it writes the circuit in SEJ: the input as its given, a step per provider row and its outcomes, leaving open what the feature doesn’t settle. A change to the feature updates the SEJ in place, every expression already written kept, so the two never drift; while it is refused, the SEJ stays as it last compiled. The binder binds each provider by its port, under the kernel its profile names. The project editor completes each open request field from the bound ports’ contracts. The engineer writes each outcome’s condition, and the circuit is drawn from the SEJ. The coverage verifier tries every condition at its inputs’ boundaries and names any input no outcome reaches, for the engineer to settle in the feature. The fixture generator tries each value a decision reads at its boundaries, on the providers’ recorded answers or a real run, and keeps a fixture for each path to an outcome, nearest its boundaries, for the engineer to name. Only provider answers are mocked, and the runner runs each through its kernels: a refused payload, an unanswered call or a missed outcome is a failure. The engineer debugs as in any IDE, with breakpoints and conditions the kernel evaluates, repairs from the same completions, and every fixture runs again. The assembler writes the entry the interface declares and a manifest of every file by digest, and answers BUILT only when every fixture and every input reaches an outcome on those digests. A change after a build leaves the project unbuilt until it is assembled again.

  Background:
    Given the input software-build-request.v1
      | field     | type   | what it is                                                                                      | schema                                                                                                       |
      | project   | string | The new project’s identity, as identity issues it.                                              | {"type":"string","pattern":"^[A-Za-z0-9-]{1,80}$","maxLength":80}                                            |
      | interface | string | How its user reaches the software: a command line, a user interface, an API or an agent’s turn. | {"type":"string","enum":["cli","ui","api","agent"]}                                                          |
      | features  | array  | Its canonical features, each .feature file by its digest in cloud storage.                      | {"type":"array","minItems":1,"uniqueItems":true,"items":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}} |
    When Build the software from its canonical features: scaffold each circuit in SEJ, bind every provider under its kernel, complete and write what the scaffold leaves open, cover every input with an outcome, keep the SEJ in step with every change to the feature, test and debug every outcome on its fixtures and assemble the entry its interface declares.
    Then it ends at one of its outcomes in software-build-result.v1
      | outcome | classification | what it means                                                                                                                                                                                        | decided by |
      | BUILT   | success        | Every fixture of every feature reaches its outcome through its kernels, every input reaches an outcome, and the manifest names the entry and every file by digest.                                   |            |
      | UNBUILT | failure        | A fixture missed its outcome, a contract caught it, an input reaches no outcome, a provider has no kernel, or the project changed since it was built. Name which, and keep the last build as it was. |            |
    And it calls its providers
      | step     | provider                | kind       | takes                                                                                                                        | spec                    | what it is asked for                                                                                                                                                                 |
      | create   | sej-editor              | module     | sej-source, feature-spec, circuit-selection.v1, scenario-run.v1, debug-pause.v1, software-manifest.v1, fixture-generation.v1 | sej-editor              | Create the empty project, paint each feature as it is typed, complete each open field from the bound ports’ contracts and show every file the build writes, by digest.               |
      | compile  | compile-gherkin         | capability | working-project.v1                                                                                                           | compile-gherkin         | Validate each feature’s Gherkin as it is typed, refusing at the first line it can’t read, and write its SEJ scaffold by rule, every expression already written kept in step with it. |
      | draw     | ide-js                  | module     | sej-source, feature-spec, scenario-run.v1                                                                                    | ide-js                  | Draw each circuit from its SEJ, the kernel above each provider, and send Assemble as its request.                                                                                    |
      | bind     | bind-provider-port      | capability | sej-source                                                                                                                   | bind-provider-port      | Bind each provider by its port, under the kernel its profile names.                                                                                                                  |
      | run      | run-scenario-circuit    | platform   | working-project.v1, sej-source, debug-session.v1, software-manifest.v1, fixture-generation.v1                                | run-scenario-circuit    | Run every fixture through its kernels, pause where the engineer debugs, and run the built software on the project’s own input.                                                       |
      | cover    | verify-circuit-coverage | capability | sej-source                                                                                                                   | verify-circuit-coverage | Try every outcome’s condition at the boundary values its inputs’ contracts admit, and name each input no outcome reaches.                                                            |
      | generate | generate-fixtures       | capability | sej-source, working-project.v1, scenario-run.v1                                                                              | generate-fixtures       | Try each value a decision reads at its boundaries, on the answers the providers recorded or a real run, and keep a fixture for each path to an outcome.                              |
      | assemble | assemble-software       | capability | software-build-request.v1, feature-spec, sej-source, scenario-run.v1, circuit-coverage.v1                                    | assemble-software       | Write the entry the interface declares and the manifest of every file by digest, and answer the build’s outcome.                                                                     |
      | display  | invocation-join         | module     | scenario-run.v1, run-output.v1, debug-pause.v1, software-build-result.v1                                                     | invocation-join         | Show each fixture’s outcome or the contract that caught it, and what the software’s user receives.                                                                                   |

  @scenario:new-project @providers:sej-editor
  Scenario: Start a new SEJ project
    Given an engineer has named a new project and chosen how its user reaches it
    When the engineer creates it in the project editor
    Then an empty SEJ project opens with only its manifest

  @scenario:write-feature @providers:sej-editor,compile-gherkin
  Scenario: Write the canonical feature first
    Given no feature is written yet
    When the engineer types a feature in the project editor
    Then the Gherkin compiler checks each line and writes the SEJ scaffold

  @scenario:scaffold-circuit @providers:sej-editor,compile-gherkin
  Scenario: Read the compiled scaffold
    Given the Gherkin compiler wrote the feature’s SEJ scaffold
    When the engineer opens its circuit
    Then the project editor shows the Gherkin compiler’s scaffold with every open expression marked

  @scenario:bind-providers @providers:bind-provider-port,ide-js
  Scenario: Bind every provider under its kernel
    Given every provider of the circuit is unbound
    When the engineer has the binder bind each provider by its port
    Then the circuit view shows the kernel above each provider

  @scenario:complete-requests @providers:sej-editor,ide-js
  Scenario: Complete each request from its contracts
    Given each bound port names what its step takes and answers
    When the engineer accepts the project editor’s completions for each open field
    Then the circuit view draws each request from earlier answers, by digest

  @scenario:write-conditions @providers:sej-editor,ide-js
  Scenario: Write each outcome’s condition
    Given each outcome’s condition is open
    When the engineer writes each condition in SEJ in the project editor
    Then the circuit view draws each outcome from the condition written

  @scenario:inspect-step @providers:ide-js
  Scenario: Reveal a step’s SEJ and its feature
    Given the circuit has bound steps
    When the engineer selects a step in the circuit view
    Then the circuit view shows its SEJ beside its piece of the feature

  @scenario:refuse-feature @providers:sej-editor,compile-gherkin
  Scenario: Refuse a scenario that names an undeclared provider
    Given the circuit compiles from the feature
    When the engineer names an undeclared provider in a scenario
    Then the project editor shows the Gherkin compiler’s refusal, the SEJ unchanged

  @scenario:update-feature @providers:compile-gherkin,bind-provider-port
  Scenario: Update the feature and its SEJ
    Given a scenario names a provider no row declares yet
    When the engineer writes its row
    Then the Gherkin compiler updates the SEJ in place and the binder binds the new step

  @scenario:keep-in-sync @providers:sej-editor,compile-gherkin
  Scenario: Keep the SEJ in step with its feature
    Given the new step leaves requests open
    When the engineer accepts the project editor’s completions for the new step
    Then the Gherkin compiler finds the feature and SEJ in sync

  @scenario:cover-outcomes @providers:verify-circuit-coverage,ide-js
  Scenario: Find the input no outcome reaches
    Given each outcome has its condition
    When the coverage verifier tries each condition on its inputs’ boundary values
    Then the circuit view shows the input no outcome reaches

  @scenario:settle-outcome @providers:compile-gherkin
  Scenario: Declare the outcome the feature left out
    Given an input reaches no outcome
    When the engineer declares the missing outcome in the feature
    Then the Gherkin compiler adds it to the SEJ with its condition open

  @scenario:close-coverage @providers:sej-editor,verify-circuit-coverage
  Scenario: Cover every input
    Given the new outcome’s condition is open
    When the engineer writes it in SEJ in the project editor
    Then the coverage verifier finds every input reaching one outcome

  @scenario:generate-fixtures @providers:generate-fixtures,sej-editor
  Scenario: Generate a fixture for every path
    Given each outcome has its condition and the providers’ answers are recorded
    When the fixture generator tries each condition’s boundaries on those answers
    Then the project editor shows a fixture per path for the engineer to name

  @scenario:run-fixtures @providers:run-scenario-circuit,invocation-join
  Scenario: Run every fixture through its kernels
    Given every outcome has a fixture
    When the scenario runner runs each fixture through its kernels
    Then the run overlay shows each outcome reached or the contract that caught it

  @scenario:debug-caught-fixture @providers:sej-editor,run-scenario-circuit
  Scenario: Debug the caught fixture
    Given a contract caught a fixture before its outcome
    When the engineer debugs it in the project editor
    Then the scenario runner pauses where it was caught, its request beside the contract

  @scenario:repair-circuit @providers:sej-editor,run-scenario-circuit
  Scenario: Repair what a contract caught
    Given a port’s contract refused a fixture’s request
    When the engineer accepts the project editor’s completion for the field that contract requires
    Then the scenario runner reruns every fixture to its outcome

  @scenario:pause-on-condition @providers:sej-editor,run-scenario-circuit
  Scenario: Pause where a condition holds
    Given every fixture reaches its outcome
    When the engineer debugs every fixture on a conditional breakpoint in the project editor
    Then the scenario runner pauses where the kernel finds it true

  @scenario:assemble-software @providers:assemble-software,sej-editor
  Scenario: Assemble the software
    Given all fixtures hold and every input is covered on the same digests
    When the engineer has the assembler write the entry its interface declares
    Then the project editor shows the manifest, every file named by its digest

  @scenario:run-software @providers:run-scenario-circuit,invocation-join
  Scenario: Run the built software
    Given the software is built
    When the scenario runner runs it on the project’s own input
    Then the run overlay shows what its user receives and its outcome

  @scenario:build-savings @providers:invocation-join
  Scenario: Review the build
    Given the build kept a record of each step
    When the engineer opens the comparison
    Then the run overlay counts the compiled expressions, bindings and fixture runs nobody did by hand
