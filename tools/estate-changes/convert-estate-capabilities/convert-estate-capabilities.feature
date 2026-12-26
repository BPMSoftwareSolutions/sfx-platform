@capability:convert-estate-capabilities
Feature: Convert estate capabilities into one project
  As an engineer
  I want several estate capabilities converted into one Project code project
  So that I can read, run and change them together, with their Gherkin and all the SEJ the kernel runs.

  Background:
    Given the input convert-estate-capabilities-request.v1
      | field        | type  | what it is                                                                          | schema |
      | capabilities | array | The capabilities chosen together, each with the revision that was chosen, if known. | {"type":"array","minItems":1,"maxItems":25,"items":{"type":"object","additionalProperties":false,"required":["namespaceId","capabilityId"],"properties":{"namespaceId":{"type":"string","minLength":1,"maxLength":400},"capabilityId":{"type":"string","minLength":1,"maxLength":400},"definitionDigest":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}}}} |
    When Convert the capabilities chosen, and every capability they call, into the files of one project
    Then it ends at one of its outcomes in convert-estate-capabilities-result.v1
      | outcome          | classification | what it means                                                                                                     | decided by                       |
      | CONVERTED        | success        | The project holds the Gherkin and the SEJ of every capability chosen, and of every capability they call.          | read.status is "CONVERTED"       |
      | PARTLY_CONVERTED | failure        | The project holds what could be converted. Each gap names its capability and what is missing.                     | read.status is "PARTLY_CONVERTED"|
      | NOT_CONVERTED    | failure        | None of the capabilities chosen has SEJ to convert. Each gap says why.                                            | read.status is "NOT_CONVERTED"   |
    And it calls its providers
      | step | provider | kind      | takes        | spec | what it is asked for                                                                                   |
      | read | sql      | statement | capabilities |      | Read each capability's revision, Gherkin, SEJ and fixtures from the estate, and lay them out as files. |

  @scenario:convert-several @providers:sql
  Scenario: Convert several capabilities into one project
    Given I choose several capabilities in the estate
    When I convert them
    Then one project holds them all
    And each one's canonical Gherkin is in the project, word for word
    And each one's SEJ is in the project, exactly as the kernel runs it
    And each one's fixtures are in the project

  @scenario:bring-what-they-call @providers:sql
  Scenario: Bring the capabilities they call
    Given a capability I choose calls another by name
    When I convert it
    Then the capability it calls is in the project too
    And the project says which capability calls it

  @scenario:keep-revisions @providers:sql
  Scenario: Keep the revision of each capability
    Given each capability has a revision in the estate
    When I convert them
    Then the project names the revision of each one, and the digest of its SEJ
    And a capability that changed after I chose it is named as changed

  @scenario:name-missing-gherkin @providers:sql
  Scenario: Name a capability whose Gherkin does not match
    Given a capability has no canonical Gherkin, or its Gherkin describes something else or an earlier revision
    When I convert it
    Then its SEJ is still in the project
    And its gap says what is wrong with its Gherkin
    And nothing is written in place of the Gherkin

  @scenario:name-open-calls @providers:sql
  Scenario: Name a call that is chosen while running
    Given a step chooses which capability to call while it runs
    When I convert its capability
    Then its gap says the call is chosen while running
    And no capability is guessed

  @scenario:nothing-to-convert @providers:sql
  Scenario: Nothing to convert
    Given none of the capabilities I choose has a scenario to run
    When I convert them
    Then no project is made
    And each one's gap says why
