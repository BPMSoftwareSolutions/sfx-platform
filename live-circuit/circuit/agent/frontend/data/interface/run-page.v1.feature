@capability:run-page.v1
Feature: Run an SEJ project in Project code
  As an engineer
  I want Run in the same place in every project
  So that I can give the circuit my input and see its response without running fixtures.

  Run opens the saved page entry in Live preview. Opening a project checks the manifest without starting the application. A built page can draw a view or ask for input to its bound estate capability. A transformed page links its current SEJ to the saved module boundaries and runs on the frontend kernel. Fixtures keep their own results.

  Background:
    Given the input software-manifest.v1
      | field   | type   | what it is                       | schema                         |
      | project | string | The project the engineer opened. | {"type":"string","pattern":"^[A-Za-z0-9-]{1,80}$","maxLength":80} |
      | interface | string | How its user reaches the software. | {"type":"string","enum":["cli","ui","api","agent"]} |
      | entry | object | The assembled page entry. | {"type":"object","additionalProperties":false,"required":["kind","circuit","takes","answers"],"properties":{"kind":{"enum":["command","page","endpoint","turn"]},"circuit":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"},"takes":{"type":"string","pattern":"^[a-z][a-z0-9-]*(\\.v\\d+)?$"},"answers":{"type":"string","pattern":"^[a-z][a-z0-9-]*(\\.v\\d+)?$"},"kernel":{"type":"string","pattern":"^[a-z][a-z0-9-]*$"}}} |
      | files | array | The files Build kept by digest. | {"type":"array","minItems":4,"items":{"type":"object","additionalProperties":false,"required":["path","kind","digest","at"],"properties":{"path":{"type":"string","pattern":"^(features\|circuits\|bindings\|fixtures\|providers\|database)/[A-Za-z0-9._-]+$"},"kind":{"enum":["feature","circuit","binding","fixtures"]},"digest":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"},"at":{"type":"string","pattern":"^projects/[A-Za-z0-9-]{1,80}/[a-z0-9.-]+/[0-9a-f]{64}\\.json$"}}}} |
      | kernels | array | The bound providers. | {"type":"array","minItems":1,"items":{"type":"object","additionalProperties":false,"required":["provider","kernel"],"properties":{"provider":{"type":"string","pattern":"^[a-z][a-z0-9-]*$"},"kernel":{"type":"string","pattern":"^[a-z][a-z0-9-]*$"},"through":{"const":"generic-capability-invocation"}}}} |
    When the engineer presses Run in Project code
    Then it ends at one of its outcomes in page-run.v1
      | outcome     | classification | what it means                                      | decided by |
      | SHOWN       | success        | Live preview shows the page and its outcome.       | display.status is "SHOWN" |
      | UNAVAILABLE | failure        | The page could not open and the engineer sees why. | display.status is "UNAVAILABLE" |
    And it calls its providers
      | step    | provider             | kind     | takes                | spec                 | what it is asked for                              |
      | open    | ide-js               | module   | software-manifest.v1 | ide-js               | Check the files and show Run for a current build. |
      | run     | run-scenario-circuit | platform | software-manifest.v1 | run-scenario-circuit | Run the entry on its own input.                   |
      | display | invocation-join      | module   | run-output.v1        | invocation-join      | Show the page and the outcome beside the circuit. |
      | inspect | sej-editor           | module   | run-output.v1        | sej-editor           | Show the selected definition and source lines.    |
      | compare | convert-estate-capabilities | capability | convert-estate-capabilities-request.v1 | convert-estate-capabilities | Read the estate's current SEJ for what the project keeps, so a change is named before a run. |
      | port | estate-circuits | platform | software-manifest.v1 | /workspace/circuits | Read the bound provider's current revision and contracts. |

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

  @scenario:arrange-live @providers:ide-js,invocation-join
  Scenario: Watch the same run from the file and the circuit window
    Given Live preview and the project circuit are open
    When the engineer arranges the windows or selects a tab
    Then the chosen tab comes to the front
    And each other window group keeps its selected tab while I use Live preview
    And Circuit and Circuit view show the calls and outcome of the same run
    And the application keeps its input and result without a new provider call
    And a different circuit shows no activity from that run

  @scenario:watch-interactions @providers:ide-js,invocation-join
  Scenario: Watch the live circuit while using a transformed page
    Given the saved page links match the transformed SEJ
    When I press Run and interact with Live preview
    Then Live circuit lights the operations I reach and counts repeated calls
    And the observation shows the last callback and its result
    And Stop returns me to Assembly

  @scenario:watch-assembly @providers:ide-js,invocation-join
  Scenario: Watch all the integrated circuits while using the page
    Given the transformed page is running in Live preview
    When I select Integrated circuits
    Then I see every scenario and its declared calls
    And the active circuit lights up as I use the page
    And I can open a circuit and return to Integrated circuits without restarting the page
    And Active circuit follows the next interaction

  @scenario:inspect-live @providers:ide-js,invocation-join,sej-editor
  Scenario: Inspect an operation without stopping Live preview
    Given a circuit is open in Live circuit
    When I select a part or an operation count
    Then I see its SEJ JSON and can open Original source where the revision proves the lines
    And an observed operation shows its callback, result and reached steps
    And my selection stays in place while I use the application
    And I can select a reached step to read its SEJ JSON and open Project source
    And Project source identifies the whole callback when the step has no separate line range

  @scenario:step-live @providers:ide-js,invocation-join
  Scenario: Step through recent hits in a circuit
    Given I am inspecting an observed operation
    When I choose Previous hit or Next hit
    Then I see the adjacent recorded hit in this circuit
    And Latest hit catches up with the running application
    And Active circuit resumes following the application without replaying any input

  @scenario:build-page-files @providers:ide-js,run-scenario-circuit,estate-circuits
  Scenario: Build a new page from declarations
    Given I have a new user interface project
    When I choose Build from files and supply the feature, binding and fixtures
    Then Build checks the estate declaration and assembles the covered circuit only when every fixture holds

  @scenario:ask-input @providers:run-scenario-circuit
  Scenario: Enter the inputs the project declares
    Given the project binds an estate capability
    When I press Run
    Then Live preview shows its input fields, the provider and the request
    And the circuit waits for me to submit

  @scenario:show-result @providers:run-scenario-circuit,invocation-join,estate-circuits
  Scenario: Read a result from the provider
    Given the request and binding match the published declaration
    When I submit the form
    Then Circuit view follows the call to the bound provider
    And Live preview shows the declared fields of the outcome the circuit reached
    And I can submit again without running fixtures

  @scenario:clear-result @providers:run-scenario-circuit,invocation-join
  Scenario: Clear an old result
    Given I changed a field
    When I submit the form and the provider cannot confirm the answer
    Then Live preview shows the failure and lets me try again
    And the previous result is gone

  @scenario:stale-binding @providers:ide-js,estate-circuits
  Scenario: Decline a changed provider
    Given the estate provider has changed since the project was assembled
    When I submit the form
    Then Live preview explains that the binding needs review and starts no run

  @scenario:run-converted @providers:ide-js,convert-estate-capabilities,run-scenario-circuit
  Scenario: Run a converted capability through the kernel
    Given my project keeps a converted capability and the estate still has the same SEJ
    When I enter its input and press Run on the kernel
    Then the kernel runs that capability by name
    And I see its run, the outcome it reached and its answer

  @scenario:converted-moved-on @providers:ide-js,convert-estate-capabilities
  Scenario: Start no run when the estate has moved on
    Given the estate's SEJ differs from my project's, for the capability or one it calls
    When I press Run on the kernel
    Then the page names each capability that changed
    And it starts no run

  @scenario:build-beside-estate @providers:ide-js
  Scenario: Build the project's own page beside converted capabilities
    Given my project keeps converted estate capabilities
    When I press Build in the project toolbar
    Then Build opens to author the project's own feature, circuit and page
    And Estate capabilities returns me to the converted circuits and the local debugger
    And each face keeps its open files while the other is in front

  @scenario:reopen-beside-estate @providers:ide-js
  Scenario: Reopen a converted project that keeps a page
    Given my converted project keeps Build's manifest and files
    When I open the project
    Then it opens in Build with Run beside Window
    And the estate capabilities stay in the project, one press away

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

  @scenario:project-run @providers:ide-js
  Scenario: Find Run in every project
    Given I open an SEJ project of any interface or origin
    When I switch between the feature, the circuit and the SEJ
    Then Run stays beside Window in the project toolbar
    And opening the project starts no run

  @scenario:run-request @providers:ide-js,run-scenario-circuit,invocation-join
  Scenario: Send my own request to a circuit
    Given my saved circuit has a canonical feature and declared inputs
    When I press Run
    Then I can edit the request beside the circuit
    And I see the providers the request can call
    And no provider runs before I submit

  @scenario:watch-request @providers:run-scenario-circuit,invocation-join,sej-editor
  Scenario: Watch the circuit answer my request
    Given I have entered a valid request
    When I press Send request
    Then the circuit lights the input and each operation it reaches
    And I see each live provider run and the outcome
    And I can read the response and change the request without running fixtures

  @scenario:explain-run @providers:ide-js,run-scenario-circuit
  Scenario: Understand why my request cannot run
    Given my entry, binding or input is missing or invalid
    When I try to run it
    Then I see what needs fixing and how to proceed
    And no old response or fixture answer stands in for the result

  @scenario:provider-input @providers:run-scenario-circuit,invocation-join,estate-circuits
  Scenario: Send each provider the fields its input declares
    Given a circuit step asks a provider for a document by capabilityId
    When I press Send request
    Then the provider receives capabilityId where its contract expects it
    And the run evidence shows the request wrapped only when its input declares a wrapper
    And a response missing a required field identifies the provider and field

  @scenario:provider-answer @providers:run-scenario-circuit,invocation-join
  Scenario: Read a provider's record of another run
    Given a provider answers with another run's record, which holds that run's output
    When I press Send request
    Then the circuit reads every field of the record
    And the outcome comes from the provider's own status
