@capability:establish-fulfillment @status:proposed-for-review
Feature: Establish fulfillment
  As the selection capability
  I want every obligation of the objective checked, every turn
  So that the turn stops once the objective is met

  Check every obligation of an objective, every turn, and say whether the objective is met and which obligation is the first that is not.

  Background:
    Given the input establish-fulfillment-request.v1
      | field     | type   | what it is                                                | schema                                       |
      | objective | object | The objective, with each obligation and whether it is met | {"type":"object","required":["obligations"]} |
    When each obligation is checked, and the first that isn't met is named
    Then it ends at one of its outcomes in establish-fulfillment-result.v1
      | outcome | classification | what it means                                 | decided by |
      | ALL_MET | success        | Every obligation is met.                      |            |
      | UNMET   | success        | An obligation is not met; the first is named. |            |

  @scenario:unmet @status:proposed-for-review
  Scenario: An open obligation is named
    Given the question asked, the difference not drawn and the answer not cited
    When each obligation is checked
    Then it ends UNMET

    Examples: the fixtures that prove it
      | fixture                    |
      | Two obligations still open |

  @scenario:all-met @status:proposed-for-review
  Scenario: Every obligation met ends the turn
    Given all three obligations met
    When each obligation is checked
    Then it ends ALL_MET

    Examples: the fixtures that prove it
      | fixture              |
      | Every obligation met |
