@capability:select-capability-for-objective @status:proposed-for-review
Feature: Pick what meets the objective, and stop when it's met
  As the coding agent's turn
  I want the candidates chosen whose answers meet the first unmet obligation
  So that the turn stops once the objective is met, and says why it passed each other over

  Choose the candidates whose answers meet the objective's first unmet obligation, say why each other was passed over, and check every obligation every turn so the turn stops once the objective is fulfilled.

  Background:
    Given the input select-capability-for-objective-request.v1
      | field      | type   | what it is                                                                              | schema                                                                        |
      | objective  | object | The objective, with each obligation and whether it is met                               | {"type":"object"}                                                             |
      | candidates | array  | Each candidate capability, whether its evidence is read, and the obligations it answers | {"type":"array","items":{"type":"object","required":["id","read","answers"]}} |
    When fulfillment is checked, the candidates are chosen and the rest passed over
    Then it ends at one of its outcomes in select-capability-for-objective-result.v1
      | outcome         | classification | what it means                                                    | decided by |
      | INVALID_REQUEST | failure        | The objective has no obligations, so fulfillment is never asked. |            |
      | FULFILLED       | success        | Every obligation is met, so the turn stops.                      |            |
      | SELECTED        | success        | An obligation is unmet and the chosen candidates answer it.      |            |
      | NO_CANDIDATE    | failure        | An obligation is unmet and no candidate answers it.              |            |
    And it calls its providers
      | step  | provider              | kind       | takes     | spec                  | what it is asked for                                              |
      | close | establish-fulfillment | capability | objective | establish-fulfillment | whether the objective is met, and the first obligation that isn't |

  @scenario:selected @status:proposed-for-review
  Scenario: The candidates that answer the open obligation are chosen
    Given the difference not yet drawn, and the lease and lock analyses answering it
    When fulfillment is checked and the candidates weighed
    Then it ends SELECTED

    Examples: the fixtures that prove it
      | fixture                                       |
      | One obligation open, two candidates answer it |

  @scenario:fulfilled @status:proposed-for-review
  Scenario: A met objective stops the turn
    Given every obligation met
    When fulfillment is checked
    Then it ends FULFILLED

    Examples: the fixtures that prove it
      | fixture              |
      | Every obligation met |

  @scenario:no-candidate @status:proposed-for-review
  Scenario: No candidate that answers it is said
    Given the difference not drawn, and only the index analysis left
    When fulfillment is checked and the candidates weighed
    Then it ends NO_CANDIDATE

    Examples: the fixtures that prove it
      | fixture                                  |
      | No candidate answers the open obligation |

  @scenario:invalid-request @status:proposed-for-review
  Scenario: An objective with no obligations asks fulfillment nothing
    Given an objective with no obligations in it
    When the objective is read
    Then fulfillment is never asked
    And it ends INVALID_REQUEST

    Examples: the fixtures that prove it
      | fixture                          |
      | An objective with no obligations |
