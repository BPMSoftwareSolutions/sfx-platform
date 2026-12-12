@capability:run-executed @status:proposed-for-review
Feature: Whether a run executed a capability
  As a page that lists runs for one capability
  I want one answer to whether a run executed it
  So that every client narrows a list of runs the same way

  Say whether the run's own capability is the one asked about, or the capabilities it ran include it.

  Background:
    Given the input run-executed-request.v1
      | field        | type   | what it is                                 | schema |
      | row          | object | The run's row, as a list of runs holds it. |        |
      | capabilityId | string | The capability asked about.                |        |
    When the row's own capability, then the capabilities it ran, are tested against the one asked about
    Then it ends at one of its outcomes in run-executed-result.v1
      | outcome      | classification | what it means              | decided by                 |
      | EXECUTED     | success        | The run executed it.       | executed.executed is true  |
      | NOT_EXECUTED | success        | The run didn't execute it. | executed.executed is false |

  @scenario:executed @status:proposed-for-review
  Scenario: A capability the run executed
    Given a run whose capabilities are x and y
    When it is asked whether the run executed y
    Then it did
    And it ends EXECUTED

  @scenario:no-capabilities @status:proposed-for-review
  Scenario: A row with no capabilities
    Given a run joined part-way, whose row names no capabilities
    When it is asked whether the run executed x
    Then it didn't
    And it ends NOT_EXECUTED
