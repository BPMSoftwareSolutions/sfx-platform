@capability:view-project-file.v1
Feature: Read a project file as SEJ JSON or as a circuit
  As an engineer
  I want to switch views in the same editor tab
  So that I can trace any circuit component back to the file I am working on.

  Background:
    Given the input project-file.v1
      | field | type   | what it is            | schema                          |
      | path  | string | The selected file.    | {"type":"string","minLength":1} |
      | text  | string | Its current contents. | {"type":"string"}               |
    When the engineer opens the file in Project code
    Then it ends at one of its outcomes in project-file-view.v1
      | outcome    | classification | what it means                                    | decided by |
      | SHOWN      | success        | The selected view shows the current file.        |            |
      | NEEDS_EDIT | failure        | The editor shows the error beside the SEJ JSON.  |            |
    And it calls its providers
      | step | provider   | kind   | takes           | spec       | what it is asked for                           |
      | read | sej-editor | module | project-file.v1 | sej-editor | Keep the text, selection and scroll position.   |
      | draw | ide-js     | module | project-file.v1 | ide-js     | Draw the current circuit in the same tab.       |
      | run  | run-scenario-circuit | platform | project-file.v1 | run-scenario-circuit | Run the working file with the selected fixture. |

  @scenario:open-project @providers:sej-editor,ide-js
  Scenario: Open any project in Project code
    Given the project has a built or transformed circuit
    When the engineer opens the project
    Then Explorer offers every SEJ file in the project
    And a saved build opens its SEJ JSON beside the circuit with its feature in another tab
    And the saved operations are present in the compiled circuit
    And the first circuit supports the same source navigation as Circuit
    And a field with more than one allowed type keeps its declared types
    And opening the project runs no fixture

  @scenario:recompile-project @providers:sej-editor,ide-js
  Scenario: Keep every operation when the feature compiles again
    Given a saved circuit has provider calls and local operations
    When the engineer reopens the project or edits its feature
    Then each operation keeps its name, expression and place among the calls
    And an incompatible edit names the affected operation and keeps the last compiled circuit
    And the editor shows the same circuit that Build uses

  @scenario:revise-fixture @providers:sej-editor,ide-js
  Scenario: Correct a fixture after changing the feature
    Given a fixture expects an outcome the circuit no longer reaches
    When I run the fixtures
    Then the failed fixture stays in the project
    And Debug shows the expected and reached outcomes
    And I can choose Edit fixture to update its input, answers or expected outcome
    And Keep checks the revised fixture with the other cases before assembly

  @scenario:debug-file @providers:sej-editor,run-scenario-circuit
  Scenario: Step through a transformed file
    Given Verify returned the fixture input and provider answers for this revision
    When I set a breakpoint and press Debug file
    Then the editor pauses at the breakpoint and Circuit shows my progress
    And I can step through the file or continue to the outcome
    And Run fixture and Debug every fixture use the same recorded data
    And missing fixture data tells me to press Verify

  @scenario:open-source @providers:sej-editor
  Scenario: Open a project before it has circuits
    Given the project has no circuit
    When the engineer opens the project
    Then Explorer shows the original files when available
    And an empty project says it has no files

  @scenario:inspect-declaration @providers:sej-editor,ide-js
  Scenario: Inspect a rule or an estate declaration
    Given the project contains a rule or an estate declaration
    When the engineer chooses Circuit in that file
    Then the editor shows the declared operations and their provider bindings
    And each selection opens the owning declaration in SEJ JSON
    And the file stays outside the build

  @scenario:scroll-file @providers:sej-editor
  Scenario: Scroll the main editor
    Given the file extends beyond the editor
    When the engineer scrolls the file
    Then the colored text and line numbers follow the input
    And the line numbers stay on the left as the text scrolls sideways

  @scenario:view-circuit @providers:sej-editor,ide-js
  Scenario: Read the circuit behind SEJ JSON
    Given a circuit file is open in SEJ JSON
    When the engineer chooses Circuit
    Then the same tab shows the circuit from the working file
    And no fixture runs

  @scenario:return-json @providers:sej-editor
  Scenario: Return to the working file
    Given the editor shows the circuit
    When the engineer chooses SEJ JSON
    Then the editor keeps the edits, selection and scroll position

  @scenario:locate-operation @providers:sej-editor,ide-js
  Scenario: Find an operation in the transformed file
    Given the editor shows the transformed circuit
    When the engineer selects an operation
    Then SEJ JSON opens at that step

  @scenario:locate-component @providers:sej-editor,ide-js
  Scenario: Find a circuit component in the current file
    Given the editor shows a built or transformed circuit
    When the engineer selects a component
    Then SEJ JSON highlights its declaration in the current file
    And a derived component shows the path to the declaration it comes from
    And Circuit keeps the component selected
    And the whole circuit stays in view until the engineer pans or zooms

  @scenario:follow-uses @providers:sej-editor,ide-js
  Scenario: Visit every use of a shared component
    Given several steps use the selected component
    When the engineer chooses Next use or Previous use
    Then SEJ JSON highlights that use and shows its position among the uses
    And the selected fixture and the paused run stay in place

  @scenario:explore-sej @providers:sej-editor,ide-js
  Scenario: Reach all SEJ from Explorer
    Given the project has SEJ files
    When the engineer expands a file in Explorer
    Then Explorer shows its Input, Event, Providers and Outcomes
    And each selection opens its declaration in the file
    And each local provider file opens by its project path

  @scenario:invalid-file @providers:sej-editor
  Scenario: Correct an invalid edit
    Given the working file has an error
    When the editor checks the edit
    Then SEJ JSON stays open with the error and Circuit is unavailable
