@capability:view-project-file.v1
Feature: Read a project file as SEJ JSON or as a circuit
  As an engineer
  I want to switch views in the same editor tab
  So that I can trace an operation back to the file I am working on.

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

  @scenario:invalid-file @providers:sej-editor
  Scenario: Correct an invalid edit
    Given the working file has an error
    When the editor checks the edit
    Then SEJ JSON stays open with the error and Circuit is unavailable
