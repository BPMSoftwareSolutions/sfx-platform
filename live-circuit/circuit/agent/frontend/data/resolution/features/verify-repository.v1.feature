@capability:verify-repository.v1
Feature: Verify the transformed circuits against the original code and computational fixtures
  As an engineer
  I want to verify every transformed circuit with computational fixtures and trace any component back to the original code with my team
  So that we can compare the inputs, operations, providers and outcomes with the exact implementation before publishing.

  Each scenario’s fixtures run through the kernel its bindings name, with every provider’s answer mocked and held to its contract. A fixture holds only by reaching the outcome it declares, and the handoff to each downstream consumer is checked too. In Project code, Fixtures hold counts the cases that reached their declared outcome in the estate verifier’s answer for this working revision. The tile and each scenario show the same results without running the fixtures again. The resolver’s own fixtures run in either declaration order. A fixture that misses is shown on its circuit, and nothing is published until it holds. Selecting a component opens the original code beside the circuit and the fixture result. Each review link identifies the source repository, immutable commit, file and line range. When several functions contribute, the team can inspect every location. A missing or changed source is identified without guessing a link. Validate the exact SEJ file contents and declared links for the working revision. Keep the imported source immutable and available for comparison. Changing an executable file invalidates the affected verification evidence. Keep the file explorer beside the assembly and the rules. Selecting a circuit or one of its components reveals its SEJ file in the sidebar. Comparing sources keeps the sidebar available.

  Background:
    Given the input scenario-verification-request.v1
      | field     | type   | what it is                                                       | schema                                              |
      | revision  | string | The transformed revision, by the digest of its circuits.         | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"} |
      | scenarios | string | The scenarios document to verify, by its digest.                 | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"} |
      | working   | string | The working project to verify, by its working-project.v1 digest. | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"} |
    When Run each fixture through its bound kernel, check downstream handoffs and trace the selected circuit component to its original source for team review.
    Then it ends at one of its outcomes in scenario-verification.v1
      | outcome    | classification | what it means                                                                                                      | decided by                    |
      | VERIFIED   | success        | Every fixture reached the outcome it declares through its kernel, and every handoff to a downstream consumer held. | verify.status is "VERIFIED"   |
      | UNVERIFIED | failure        | A fixture missed the outcome it declares: shown on its circuit, and nothing is published until it holds.           | verify.status is "UNVERIFIED" |
    And it calls its providers
      | step    | provider                    | kind       | takes                                                                                                | spec                        | what it is asked for                                                                                                    |
      | files   | sej-editor                  | module     | component-source.v1, circuit-selection.v1, scenario-verification.v1                                  | sej-editor                  | Open original files, edit and validate the working SEJ, follow declared calls and show the exact revision under review. |
      | verify  | verify-scenario             | platform   | scenario-verification-request.v1, project-observations.v1, project-resolution.v1, working-project.v1 | verify-scenario             | Run each scenario’s fixtures through its kernel to the outcome it declares.                                             |
      | observe | bound-kernel                | platform   | observation-request.v1                                                                               | bound-kernel                | Run the declared behavior through the kernel selected by its binding and record its effects.                            |
      | decide  | resolve-scenario-obligation | capability | project-observations.v1                                                                              | resolve-scenario-obligation | Run the rule’s own fixtures in either declaration order.                                                                |
      | inspect | ide-js                      | module     | feature-spec, component-source.v1, scenario-verification.v1, scenario-debug-result.v1                | ide-js                      | Keep the selected component, fixture outcome and original source in view together.                                      |
      | locate  | scenarios-js                | module     | circuit-selection.v1, scenario-verification.v1                                                       | scenarios-js                | Resolve every contributing source range and link to its file and lines at the original commit.                          |

  @scenario:verify @providers:verify-scenario
  Scenario: Verify the circuits
    Given the whole repository has been transformed
    When the engineer requests verification
    Then the verifier runs each fixture through its bound kernel

  @scenario:compare-source-files @providers:sej-editor
  Scenario: Compare executable steps with their origin
    Given a transformed operation has a source binding
    When the engineer opens its original implementation
    Then the project editor shows the corresponding source lines beside the SEJ

  @scenario:check-outcomes @providers:verify-scenario
  Scenario: Check the fixture results
    Given all fixtures have finished running
    When the verifier checks the results
    Then only cases that reached their declared outcome pass

  @scenario:inspect-fixtures @providers:verify-scenario,bound-kernel
  Scenario: Inspect the fixtures for a scenario
    Given a scenario has several cases
    When the verifier runs them through the bound kernel
    Then each result appears on that scenario’s circuit

  @scenario:inspect-effect @providers:bound-kernel
  Scenario: Inspect the effect of a fixture
    Given a fixture supplies the starting state
    When the bound kernel applies the event
    Then the circuit shows the resulting change

  @scenario:review-input @providers:ide-js,scenarios-js
  Scenario: Trace an input to the original code
    Given an input contributed to the observed result
    When the engineer selects that input in the circuit view
    Then the scenario reader shows where the code received it

  @scenario:review-provider @providers:ide-js,scenarios-js
  Scenario: Trace the provider’s implementation
    Given several functions contribute to a provider’s effect
    When the engineer selects the provider in the circuit view
    Then the scenario reader links each function to its original lines

  @scenario:review-outcome @providers:ide-js,scenarios-js
  Scenario: Check an outcome against the implementation
    Given a fixture reached a declared outcome
    When the engineer selects that outcome in the circuit view
    Then the scenario reader highlights the code that produced it

  @scenario:review-operation @providers:ide-js,scenarios-js
  Scenario: Share an operation’s source in team review
    Given the team is reviewing a fixture result
    When the engineer selects an operation in the circuit view
    Then the scenario reader links the original lines beside the result

  @scenario:verify-counterexample @providers:verify-scenario
  Scenario: Expose a failed handoff
    Given a provider has acknowledged an effect
    When the verifier finds that the consumer received a different result
    Then the circuit shows the failure

  @scenario:rules @providers:resolve-scenario-obligation
  Scenario: Check declaration order
    Given one candidate still lacks evidence
    When the resolver reverses the declaration order
    Then the missing evidence still prevents a unique match

  @scenario:verify-savings @providers:verify-scenario
  Scenario: Review the verification
    Given the agent has run the fixtures
    When the engineer opens the comparison
    Then the verifier’s recorded checks show the manual work avoided
