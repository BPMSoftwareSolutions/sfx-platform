@capability:assess-capital-intensity @status:proposed-for-review
Feature: A company is judged capital light or capital heavy from its latest statements
  As an analyst screening companies
  I want capital spending as a share of operating cash, from the company's own statements
  So that I can tell a business that funds itself from one that has to keep reinvesting

  It reads the company's latest annual statements and works out capital spending as a share of the cash its operations made, in whole basis points.

  Background:
    Given the input assess-capital-intensity-request.v1
      | field  | type   | what it is                 | schema |
      | ticker | string | The company, by its ticker |        |
    When its latest statements are read and capital spending is worked out as a share of operating cash
    Then it ends at one of its outcomes in assess-capital-intensity-result.v1
      | outcome       | classification | what it means                                                   | decided by |
      | CAPITAL_LIGHT | success        | Less than 40 percent of operating cash goes to capital spending |            |
      | CAPITAL_HEAVY | success        | 40 percent or more of operating cash goes to capital spending   |            |
    And it calls its providers
      | step            | provider                        | kind       | takes  | spec                            | what it is asked for                                        |
      | read-statements | read-yahoo-financial-statements | capability | ticker | read-yahoo-financial-statements | the company's balance sheet, income statement and cash flow |

  @scenario:light @status:proposed-for-review
  Scenario: A company that funds itself is capital light
    Given McDonald's latest annual statements
    When capital spending is worked out as a share of operating cash
    Then the share is 3034 basis points
    And it ends CAPITAL_LIGHT

  @slo:statements-read
  Scenario: its statements-read service level is met
    Given the service level:
      | SLI                                                          | SLO target | baseline | measures             |
      | p95 time of the statements read, from the call to its answer | under 8 s  | proposed | step:read-statements |
