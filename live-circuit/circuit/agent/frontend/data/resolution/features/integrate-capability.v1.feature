@capability:integrate-capability.v1
Feature: Call a capability from the engineer’s own code
  As an engineer
  I want to see a binding before it’s written and take it back out if I change my mind
  So that my project only ever holds lines I’ve seen.

  The binding generator writes the typed call a project needs in its own language: one file for the contract and one edit at each place the project uses it, every line credited to the rule that writes it. It writes nothing while a finding stands. A missing dependency is added by the engineer, and a missing authority is granted only by its owner. Generating again writes only what the project lacks, so no import stands twice. The call keeps the exact revision it was written for until the engineer moves it.

  Background:
    Given the input capability-binding-request.v1
      | field      | type   | what it is                               | schema                                                                                                |
      | project    | string | The project the call goes in, by its id. | {"type":"string","pattern":"^[A-Za-z0-9-]{1,80}$","maxLength":80}                                     |
      | language   | string | The language the call is written in.     | {"type":"string","pattern":"^[a-z][a-z0-9-]{0,39}$"}                                                  |
      | capability | string | The capability to call, by its identity. | {"type":"string","pattern":"^([a-z][a-z0-9.-]*:)?[a-z][a-z0-9.-]*/[a-z][a-z0-9.-]*$","maxLength":250} |
      | revision   | string | The exact revision to call, by digest.   | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}                                                   |
    When Show the typed call a project needs in its own language and write it once the engineer accepts it.
    Then it ends at one of its outcomes in capability-binding-result.v1
      | outcome | classification | what it means                                                                            | decided by               |
      | BOUND   | success        | The project calls exactly this revision, and every line written is one the engineer saw. | bind.status is "BOUND"   |
      | UNBOUND | failure        | A dependency, an authority or a contract stands in the way. The project is as it was.    | bind.status is "UNBOUND" |
    And it calls its providers
      | step   | provider                    | kind       | takes                                                                     | spec                        | what it is asked for                                                                              |
      | bind   | generate-capability-binding | module     | capability-binding-request.v1, capability-selection.v1                    | generate-capability-binding | Work out every line the project needs, name what stands in the way and write only what’s missing. |
      | follow | resolve-language-service    | capability | binding-change.v1                                                         | resolve-language-service    | Follow the symbol the engineer is on to where it’s defined.                                       |
      | edit   | native-project-js           | module     | native-source-context.v1, binding-change.v1, capability-binding-result.v1 | native-project-js           | Show the change before it’s written, insert it, take it back out and open what a symbol leads to. |

  @scenario:preview-binding @providers:generate-capability-binding,native-project-js
  Scenario: Preview the binding
    Given the engineer chose a capability for this project
    When the binding generator works out the lines it needs
    Then the code workspace shows them and what stands in the way, before writing any

  @scenario:recover-dependency @providers:generate-capability-binding,native-project-js
  Scenario: Add a missing dependency
    Given the project doesn’t declare the library the call needs
    When the engineer adds it and the binding generator works the change out again
    Then the code workspace shows its lines too

  @scenario:recover-access @providers:generate-capability-binding,native-project-js
  Scenario: Ask for a missing authority
    Given calling the capability needs an authority the project doesn’t hold
    When its owner grants it and the binding generator checks again
    Then the code workspace offers the change to insert

  @scenario:insert-binding @providers:native-project-js
  Scenario: Insert the call
    Given nothing is left in the way
    When the engineer inserts the change in the code workspace
    Then their own file makes the call, typed in their language

  @scenario:undo-binding @providers:native-project-js
  Scenario: Take it back out
    Given the engineer changes their mind
    When they undo the change in the code workspace
    Then every file is back to what it held before

  @scenario:regenerate-binding @providers:generate-capability-binding,native-project-js
  Scenario: Generate it again
    Given the engineer has put the change back
    When the binding generator runs a second time
    Then the code workspace shows nothing left to write and no import written twice

  @scenario:follow-definition @providers:resolve-language-service,native-project-js
  Scenario: Go to its definition
    Given their own file now makes the call
    When the language service follows it
    Then the code workspace opens the typed call at the line that makes it

  @scenario:follow-source @providers:resolve-language-service,native-project-js
  Scenario: Go to its source, contract and circuit
    Given the definition names the capability it calls
    When the language service follows it to the source and the contract
    Then the code workspace opens each one read-only and lights the circuit

  @scenario:compare-contract @providers:generate-capability-binding,native-project-js
  Scenario: See a newer contract
    Given a newer version of the capability is out
    When the binding generator compares its contract with the one this project calls
    Then the code workspace shows the field it adds

  @scenario:keep-version @providers:native-project-js
  Scenario: Stay on your version
    Given the engineer doesn’t need what the newer one adds
    When they stay on theirs in the code workspace
    Then the project goes on calling the same revision

  @scenario:bind-savings @providers:native-project-js
  Scenario: See what generating it saved
    Given each step of this was recorded
    When the engineer opens the comparison
    Then the code workspace counts the work that nobody did by hand
