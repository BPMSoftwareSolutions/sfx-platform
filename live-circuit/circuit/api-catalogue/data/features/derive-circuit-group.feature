@capability:derive-circuit-group @status:proposed-for-review
Feature: Derive the circuit group
  As a coding agent reading a repository
  I want every way in found with what it reaches, and the circuit group they form derived
  So that code that more than one way in reaches is declared once

  Read a repository by the profiles its build names, find every way in and what each reaches, and derive the circuit group they form, with a member that more than one way in reaches declared once.

  Background:
    Given the input derive-circuit-group-request.v1
      | field      | type   | what it is                                              | schema                                                                                          |
      | zip        | string | The repository, as the archive it was attached in       | {"type":"string","pattern":"^[A-Za-z0-9_.-]+\\.zip$"}                                           |
      | profiles   | array  | The reading profiles its build names                    | {"type":"array","minItems":1,"items":{"enum":["java","spring","javascript","python","csharp"]}} |
      | credential | string | The model provider's credential, by its vault reference | {"type":"string","pattern":"^vault:[a-z-]+$"}                                                   |
    When the repository is read by its profiles, and the ways in are grouped by what they share
    Then it ends at one of its outcomes in derive-circuit-group-result.v1
      | outcome  | classification | what it means                                                                                                    | decided by |
      | GROUPED  | success        | Some code is reached by more than one way in, so it is declared once and every circuit that reaches it binds it. |            |
      | SEPARATE | success        | No code is shared between the ways in, so each circuit stands alone.                                             |            |
    And it calls its providers
      | step | provider  | kind       | takes                              | spec      | what it is asked for                                              |
      | read | ask-model | capability | archive, profiles, credential, ask | ask-model | every file read by the profiles, each way in with what it reaches |

  @scenario:grouped @status:proposed-for-review
  Scenario: Shared code is declared once
    Given the warehouse service read by its Java and Spring profiles
    When the ways in are grouped by what they reach
    Then it ends GROUPED

    Examples: the fixtures that prove it
      | fixture                                       |
      | The warehouse service read by Java and Spring |

  @scenario:separate @status:proposed-for-review
  Scenario: Ways in that share nothing stand alone
    Given the same archive read by Java alone, its one way in reaching nothing shared
    When the ways in are grouped by what they reach
    Then it ends SEPARATE

    Examples: the fixtures that prove it
      | fixture                                  |
      | The warehouse service read by Java alone |
