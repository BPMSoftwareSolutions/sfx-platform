@capability:replay-estate-run
Feature: Replay a recorded run in Explorer
  As an engineer
  I want to watch the original circuit and each provider it called
  So that I can explain the result without running anything again.

  Background:
    Given the input replay-estate-run-request.v1
      | field | type | what it is | schema |
      | run | string | The retained run I opened. | {"type":"string","minLength":1} |
    When I open Run evidence in Explorer
    Then it ends at one of its outcomes in replay-estate-run-result.v1
      | outcome | classification | what it means |
      | REPLAYED | success | I can follow the recorded calls and returns. |
      | INCOMPLETE | failure | I see which evidence is missing or conflicts. |
    And it calls its providers
      | step | provider | kind | takes | spec | what it is asked for |
      | read | run-context | platform | run | run-context | Read the completion and all event pages for this run. |
      | trace | nested-execution | platform | read | nested-execution | Match each invocation and return to its execution and caller. |
      | show | console-scene | platform | read, trace | console-scene | Draw the root and its calls at the selected time. |

  @scenario:root-status @providers:run-context,nested-execution
  Scenario: See the result of the run I opened
    Given the retained run completed with exit code zero
    When I open Run evidence
    Then the run strip and the run details both say completed
    And the outcome belongs to the root execution
    And a missing replay mapping keeps the recorded status visible

  @scenario:replay-children @providers:run-context,nested-execution,console-scene
  Scenario: Replay every recorded call in the estate
    Given run 4d0c7618-1fac-1dec-928d-1d5790bfa7a1 returned COMPILED
    When I press Replay in the estate
    Then I see compile-gherkin start first
    And lines calls sql-database-reader and returns READ
    And generated calls generate-expressions-from-gherkin and returns GENERATED
    And the clock returns to compile-gherkin and ends at COMPILED
    And I see three executions linked by their two calls
    And each chip shows its own recorded outcome only after it returns
    And I can pause and seek without starting another run

  @scenario:complete-history @providers:run-context,nested-execution
  Scenario: Follow a call across event pages
    Given the run has more events than fit on one page
    When I open the run by its ID
    Then the history includes each retained cursor once through the exit
    And a child graph cannot replace the root graph
    And two calls to one provider remain separate executions

  @scenario:missing-evidence @providers:run-context,nested-execution,console-scene
  Scenario: Know what the record cannot prove
    Given an event is missing or its call cannot be matched to a caller
    When I inspect the run
    Then I see the gap separately from the run result
    And a declaration alone never lights a call
    And a failed run stays failed even when a provider succeeded
