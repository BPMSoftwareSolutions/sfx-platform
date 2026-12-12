@capability:show-behavioral-parity @status:proposed-for-review
Feature: Show behavioral parity
  As a coding agent proposing a change
  I want the codebase's own tests run on the code as it was and as replaced
  So that the change is handed over with proof that every test ends alike

  Run the codebase's own tests on the code as it was and as replaced, set each test's two ends side by side, and show behavioral parity only when every test ends alike.

  Background:
    Given the input show-behavioral-parity-request.v1
      | field      | type   | what it is                               | schema                                                                    |
      | repository | string | The repository the code came from        | {"type":"string","minLength":1}                                           |
      | folder     | string | The folder the replaced code is in       | {"type":"string","minLength":1}                                           |
      | base       | string | The commit the code is read at           | {"type":"string","pattern":"^[0-9a-f]{7,40}$"}                            |
      | tests      | array  | The codebase's own tests, by their names | {"type":"array","minItems":1,"items":{"type":"object","required":["id"]}} |
    When the tests run on both, and each test's two ends are set side by side
    Then it ends at one of its outcomes in show-behavioral-parity-result.v1
      | outcome | classification | what it means                                                | decided by |
      | PARITY  | success        | Every test ends alike on the code as it was and as replaced. |            |
      | DIFFERS | success        | A test ends differently on the replaced code.                |            |
    And it calls its providers
      | step     | provider       | kind       | takes                                                      | spec           | what it is asked for                           |
      | was      | run-in-sandbox | capability | repository, folder, commit, language, network, code, tests | run-in-sandbox | the codebase's tests run on the code as it was |
      | replaced | run-in-sandbox | capability | repository, folder, commit, language, network, code, tests | run-in-sandbox | the same tests run on the code as replaced     |

  @scenario:parity @status:proposed-for-review
  Scenario: Every test ends alike
    Given the live circuit's six tests at its base commit
    When they run on the code as it was and as replaced
    Then it ends PARITY

    Examples: the fixtures that prove it
      | fixture                                                 |
      | The live circuit's six tests, every one passing on both |

  @scenario:differs @status:proposed-for-review
  Scenario: A test that ends differently is named
    Given the same tests with one failing on the replaced code
    When they run on the code as it was and as replaced
    Then it ends DIFFERS

    Examples: the fixtures that prove it
      | fixture                                              |
      | The same tests with one failing on the replaced code |
