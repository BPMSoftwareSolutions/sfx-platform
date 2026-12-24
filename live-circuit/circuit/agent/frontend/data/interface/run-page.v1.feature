@capability:run-page.v1
Feature: Run a saved page in Project code
  As an engineer
  I want to open my built project and press Run
  So that I can use the application without running the fixtures again.

  Build's Run opens the saved page entry in Live preview. Opening a project checks the manifest without starting the application. Only the bound view provider can draw in the frame. Fixtures keep their own results.

  Background:
    Given the input software-manifest.v1
      | field   | type   | what it is                       | schema                         |
      | project | string | The project the engineer opened. | {"type":"string","minLength":1} |
      | entry   | object | The assembled page entry.        | {"type":"object"}              |
      | files   | array  | The files Build kept by digest.  | {"type":"array","minItems":1}  |
      | kernels | array  | The bound providers.             | {"type":"array"}               |
    When the engineer presses Run in Project code
    Then it ends at one of its outcomes in run-output.v1
      | outcome     | classification | what it means                                      | decided by |
      | SHOWN       | success        | Live preview shows the page and its outcome.       |            |
      | UNAVAILABLE | failure        | The page could not open and the engineer sees why. |            |
    And it calls its providers
      | step    | provider             | kind     | takes                | spec                 | what it is asked for                              |
      | open    | ide-js               | module   | software-manifest.v1 | ide-js               | Check the files and show Run for a current build. |
      | run     | run-scenario-circuit | platform | software-manifest.v1 | run-scenario-circuit | Run the entry on its own input.                   |
      | display | invocation-join      | module   | run-output.v1        | invocation-join      | Show the page and the outcome beside the circuit. |

  @scenario:reopen-page @providers:ide-js
  Scenario: Open a saved page
    Given the project files match the saved build
    When the engineer opens the project
    Then Run is available before any fixtures run

  @scenario:preview-page @providers:run-scenario-circuit,invocation-join
  Scenario: See the running application
    Given the engineer has opened the saved build
    When the engineer presses Run
    Then Live preview shows the application drawn by its bound provider
    And Scenario run shows the outcome

  @scenario:watch-page @providers:run-scenario-circuit,invocation-join
  Scenario: Watch the circuit execute beside the application
    Given the saved page is ready to run
    When the engineer presses Run
    Then Circuit view lights the input and each call as the page runs
    And Scenario run names the current step and provider
    And the circuit lights the outcome when the kernel returns it

  @scenario:changed-page @providers:ide-js
  Scenario: A changed build needs assembly
    Given a file has changed since assembly
    When the engineer opens the project
    Then Project code says to assemble it again

  @scenario:unsupported-page @providers:run-scenario-circuit,invocation-join
  Scenario: An unsupported binding cannot draw a page
    Given the entry needs a provider the preview cannot call
    When the engineer presses Run
    Then Live preview explains which binding it needs
