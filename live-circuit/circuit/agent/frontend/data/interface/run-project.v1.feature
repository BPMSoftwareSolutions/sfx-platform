@capability:run-project.v1
Feature: Build and run the software from a source run
  As an engineer
  I want the scenarios and calls from my run in Project code
  So that I can develop a page against recorded data and send a fresh request when I am ready.

  Background:
    Given the input run-project-request.v1
      | field | type   | what it is                          | schema |
      | runId | string | The retained source run.            | {"type":"string","pattern":"^[A-Za-z0-9-]{8,80}$"} |
      | action | string | What the engineer chose to do.     | {"type":"string","enum":["open","fixtures","assemble","live"]} |
    When I work on a project made from a run
    Then it ends at one of its outcomes in run-project-result.v1
      | outcome | classification | what it means | decided by |
      | READY | success | The requested work completed. | |
      | BLOCKED | failure | The project says what is missing or failed. | |
    And it calls its providers
      | step | provider | kind | takes | spec | what it is asked for |
      | read | run-reads | module | run-project-request.v1 | run-reads | Read the source run and every page of its evidence. |
      | open | ide-js | module | run-project-request.v1 | ide-js | Open the project's saved SEJ and canonical features. |
      | replay | sej-editor | module | run-project-request.v1 | sej-editor | Generate and run the fixtures on the project's circuits. |
      | build | assemble-software | platform | assemble-software-request.v1 | assemble-software | Assemble the checked page. |
      | send | run-scenario-circuit | platform | run-project-request.v1 | run-scenario-circuit | Send the engineer's input to the selected entry. |

  @scenario:all-scenarios @providers:ide-js,run-reads
  Scenario: Find every scenario the run reached
    Given I created a project from a run
    When I open project.json in Estate capabilities
    Then I see each scenario visit in order with its capability and cursor
    And I can open its SEJ circuit and canonical feature

  @scenario:automatic-fixtures @providers:run-reads,sej-editor
  Scenario: Generate fixtures from the retained run
    Given a scenario ran more than once
    When I reopen the project
    Then each visit has its own fixture with its recorded input, provider answers and expected outcome
    And opening the project sends no live request

  @scenario:linked-replay @providers:sej-editor
  Scenario: Run the software against its fixtures
    Given the source run entered a scenario that continued to another scenario and called a child
    When I press Run fixtures in Estate capabilities
    Then the kernel follows each recorded transition once and runs the child on its caller's request
    And I see how many complete invocations reached their expected success
    And I can see which visit failed

  @scenario:incomplete-run @providers:run-reads,sej-editor
  Scenario: Account for missing evidence
    Given a visit lacks a matching SEJ circuit or a required answer
    When I press Run fixtures
    Then the project names the gap and cannot report a passing suite

  @scenario:assemble-page @providers:sej-editor,assemble-software
  Scenario: Build the page beside the source circuits
    Given I have bound my page to a converted capability
    When I press Assemble in Build
    Then the source run fixtures and the page fixtures must hold before assembly
    And I see why a blocked build stopped

  @scenario:import-page @providers:ide-js,sej-editor
  Scenario: Check the source run when building from files
    Given I am starting a UI in the project
    When I choose Build from files with a feature, binding and page fixtures
    Then a failed source run fixture also stops this build

  @scenario:live-input @providers:ide-js,run-scenario-circuit
  Scenario: Run with live data
    Given I open a converted entry or the source run's entry
    When I press Run live
    Then I can enter a fresh request for the named capability
    And only Send request uses the current matching estate revision and live providers
    And the live result stays separate from the recorded fixtures
    And editing the request clears the old result

  @scenario:working-circuit @providers:ide-js,run-scenario-circuit
  Scenario: Try the working UI circuit before the page is assembled
    Given I have compiled and bound my UI feature in Build
    When I press Run live
    Then Live preview opens a fresh request for the working circuit
    And Send request checks the input and the active provider binding before making a live call
    And the project still needs Assemble to build the page
