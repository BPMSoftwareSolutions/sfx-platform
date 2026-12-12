@capability:verify-application-behavior @status:proposed-for-review
Feature: Hold a service against its circuit group
  As a coding agent holding a service to its circuits
  I want the service and its circuit group run on the same examples and their answers compared
  So that I know the circuits answer as the service does, or where they part

  Run a repository as its own application and its circuit group on the same examples, compare each example's two answers by structural equality, and say whether every example agrees, or where they part.

  Background:
    Given the input verify-application-behavior-request.v1
      | field    | type   | what it is                                                        | schema                                                                                     |
      | file     | string | The repository's archive, by its name                             | {"type":"string","pattern":"^[A-Za-z0-9_.-]+$"}                                            |
      | sha256   | string | The archive's digest, which holds it to exactly this code         | {"type":"string","pattern":"^[0-9a-f]{64}$"}                                               |
      | circuit  | string | The circuit group's way in to hold it against                     | {"type":"string","minLength":1}                                                            |
      | examples | array  | Each example, its request and the answer every outside call gives | {"type":"array","minItems":1,"items":{"type":"object","required":["id","args","answers"]}} |
    When the service and the circuit group each run every example, and each pair of answers is compared
    Then it ends at one of its outcomes in verify-application-behavior-result.v1
      | outcome | classification | what it means                                                             | decided by |
      | SAME    | success        | Every example answered alike from the service and from the circuit group. |            |
      | DIFFERS | failure        | At least one example parts, and which ones is kept.                       |            |
    And it calls its providers
      | step    | provider                 | kind       | takes                                                       | spec                     | what it is asked for                                                                          |
      | service | run-in-sandbox           | capability | file, sha256, language, export, network, database, examples | run-in-sandbox           | the repository run as its own application on each example, its database seeded and no network |
      | group   | verify-provider-scenario | capability | capability, scenarios                                       | verify-provider-scenario | the circuit group run on the same examples                                                    |

  @scenario:same @status:proposed-for-review
  Scenario: Every example answers alike
    Given the warehouse service and place order on eight examples
    When each example runs on both
    Then it ends SAME

    Examples: the fixtures that prove it
      | fixture                                     |
      | The warehouse service on its eight examples |

  @scenario:differs @status:proposed-for-review
  Scenario: An example that parts is kept
    Given the same eight examples with one answer parting
    When each example runs on both
    Then it ends DIFFERS

    Examples: the fixtures that prove it
      | fixture                                   |
      | The same examples with one answer parting |
