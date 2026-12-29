@capability:executive-report-ui
Feature: Generate an executive financial performance report
  As an executive
  I want to request a financial performance report by ticker
  So that I can review the analysis and follow each circuit that produced it.

  Background:
    Given the input executive-report-page-request.v1
      | field | type | what it is | schema |
      | ticker | string | The company's stock ticker. | {"type":"string","title":"Ticker","minLength":1,"maxLength":24,"pattern":"^[A-Za-z0-9.^=-]{1,24}$"} |
    When I press Generate report
    Then it ends at one of its outcomes in executive-report-page-result.v1
      | outcome | classification | what it means | decided by |
      | GENERATED | success | Your executive report is ready. | report.status is "GENERATED" |
      | PARTIAL | success | Your report is available without analyst commentary. | report.status is "PARTIAL" |
      | NOT_RETAINED | failure | The report could not be saved. | report.status is "NOT_RETAINED" |
    And it calls its providers
      | step | provider | kind | takes | spec | what it is asked for |
      | report | generate-executive-financial-report | capability | executive-financial-report-request.v3 | generate-executive-financial-report | Generate and retain the executive financial performance report for this ticker. |

  @scenario:ticker-input @providers:generate-executive-financial-report
  Scenario: Enter a ticker
    Given I built the executive report page
    When I press Run
    Then I see Ticker, Fixtures, Live and Generate report
    And Fixtures is selected until I choose Live

  @scenario:invalid-ticker @providers:generate-executive-financial-report
  Scenario: Correct a missing or invalid ticker
    Given Ticker is blank or invalid
    When I press Generate report
    Then I see how to correct Ticker before any circuit runs

  @scenario:fixture-report @providers:generate-executive-financial-report
  Scenario: Rehearse the report with recorded data
    Given I selected Fixtures and entered MSFT
    When I press Generate report
    Then I see the MSFT report from the recorded run
    And the report circuits run against their fixtures without a live request, save or delivery

  @scenario:unavailable-fixture @providers:generate-executive-financial-report
  Scenario: Keep a missing fixture separate from Live
    Given I selected Fixtures and entered a ticker without a recorded report
    When I press Generate report
    Then I see that no fixture matches the ticker
    And no live request starts

  @scenario:live-report @providers:generate-executive-financial-report
  Scenario: Request a fresh report
    Given I selected Live and entered a valid ticker
    When I press Generate report
    Then the report provider receives the trimmed uppercase ticker once
    And I see that the report uses live data

  @scenario:watch-children @providers:generate-executive-financial-report
  Scenario: Follow the report circuits
    Given I selected Fixtures or Live
    When I press Generate report
    Then I see each child call, scenario and return in execution order
    And I can inspect repeated calls separately while the report runs

  @scenario:generated @providers:generate-executive-financial-report
  Scenario: Review the executive report
    Given I entered MSFT as the ticker
    When I press Generate report
    Then I see that my executive report is ready
    And I can read the company, score, grade, sections and tables in the report
    And I see the save and delivery results

    Examples: the fixtures that prove it
      | fixture |
      | MSFT report |

  @scenario:validation-findings @providers:generate-executive-financial-report
  Scenario: Review validation findings
    Given the report has errors or warnings
    When I open Validation findings
    Then I see each failed check and its explanation

  @scenario:partial @providers:generate-executive-financial-report
  Scenario: Review a report without commentary
    Given I entered a ticker for which the analyst provides no commentary
    When I press Generate report
    Then I see that my report is available without analyst commentary

    Examples: the fixtures that prove it
      | fixture |
      | No commentary |

  @scenario:not-retained @providers:generate-executive-financial-report
  Scenario: See that the report could not be saved
    Given I entered a ticker and report storage is unavailable
    When I press Generate report
    Then I see that the report could not be saved

    Examples: the fixtures that prove it
      | fixture |
      | Storage unavailable |
